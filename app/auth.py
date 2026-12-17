import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps
from html import escape

import psycopg
from flask import (
    Blueprint,
    abort,
    current_app,
    flash,
    g,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from psycopg.errors import UniqueViolation
from werkzeug.security import check_password_hash, generate_password_hash

from app.email_service import EmailDeliveryError, send_email
from app.models import get_db_connection
from app.schema import initialize_schema

auth = Blueprint("auth", __name__)

SUPER_ADMIN = 0
ADMIN = 1
GENERAL_USER = 2
DORMANT_USER = 3
REPORT_REASONS = {"offensive", "terms_violation", "other"}
ADMIN_PAGE_SIZE = 25


def _dashboard_page(parameter):
    try:
        return max(int(request.args.get(parameter, "1")), 1)
    except (TypeError, ValueError):
        return 1


def _current_user():
    user_id = session.get("user_id")
    if user_id is None:
        return None

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, email, role, role_before_dormant
                FROM users
                WHERE id = %s
                """,
                (user_id,),
            )
            user = cur.fetchone()

    if user is None or user[2] == DORMANT_USER:
        session.clear()
        return None
    session["role"] = user[2]
    return user


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = _current_user()
        if user is None:
            return redirect(url_for("auth.login"))
        g.current_user = user
        return view(*args, **kwargs)

    return wrapped


def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = _current_user()
        if user is None:
            return redirect(url_for("auth.login"))
        if user[2] not in (SUPER_ADMIN, ADMIN):
            abort(403)
        g.current_user = user
        return view(*args, **kwargs)

    return wrapped


def super_admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = _current_user()
        if user is None:
            return redirect(url_for("auth.login"))
        if user[2] != SUPER_ADMIN:
            abort(403)
        g.current_user = user
        return view(*args, **kwargs)

    return wrapped


def _setup_is_complete():
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT to_regclass('app_setup')")
            if cur.fetchone()[0] is None:
                return False
            cur.execute(
                "SELECT completed_at FROM app_setup WHERE id = 1"
            )
            row = cur.fetchone()
            return row is not None and row[0] is not None


@auth.route("/setup", methods=["GET", "POST"])
def setup():
    setup_secret = current_app.config.get("SETUP_SECRET")
    if not setup_secret:
        abort(404)
    if _setup_is_complete():
        abort(404)

    if request.method == "POST":
        supplied_secret = request.form.get("setup_secret", "")
        if not hmac.compare_digest(supplied_secret, setup_secret):
            flash("The setup secret is not valid.", "error")
            return render_template("setup.html")

        email = current_app.config.get("OWNER_EMAIL", "").strip().lower()
        password = request.form.get("password", "")
        if not email or not password:
            flash("The owner email and password are required.", "error")
            return render_template("setup.html")

        password_hash = generate_password_hash(password)
        try:
            with get_db_connection() as conn:
                initialize_schema(conn)
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO app_setup (id)
                        VALUES (1)
                        ON CONFLICT (id) DO NOTHING
                        """
                    )
                    cur.execute(
                        "SELECT completed_at FROM app_setup "
                        "WHERE id = 1 FOR UPDATE"
                    )
                    if cur.fetchone()[0] is not None:
                        abort(404)

                    cur.execute(
                        """
                        SELECT id, email, password_hash
                        FROM users
                        WHERE LOWER(email) = %s
                        FOR UPDATE
                        """,
                        (email,),
                    )
                    existing_owner = cur.fetchone()

                    cur.execute(
                        "SELECT id, email FROM users WHERE role = %s",
                        (SUPER_ADMIN,),
                    )
                    existing_super_admin = cur.fetchone()
                    if (
                        existing_super_admin is not None
                        and existing_super_admin[1].lower() != email
                    ):
                        flash(
                            "A different super-admin already exists.",
                            "error",
                        )
                        return render_template("setup.html")

                    if existing_owner is not None:
                        user_id = existing_owner[0]
                        cur.execute(
                            "UPDATE users SET role = %s, password_hash = %s "
                            "WHERE id = %s",
                            (SUPER_ADMIN, password_hash, user_id),
                        )
                    else:
                        cur.execute(
                            """
                            INSERT INTO users (email, password_hash, role)
                            VALUES (%s, %s, %s)
                            RETURNING id
                            """,
                            (email, password_hash, SUPER_ADMIN),
                        )
                        user_id = cur.fetchone()[0]

                    cur.execute(
                        "UPDATE app_setup SET completed_at = CURRENT_TIMESTAMP "
                        "WHERE id = 1"
                    )
        except psycopg.Error:
            current_app.logger.exception("Initial database setup failed.")
            flash(
                "Database setup failed. Check the server logs and try again.",
                "error",
            )
            return render_template("setup.html")

        session.clear()
        session["user_id"] = user_id
        session["role"] = SUPER_ADMIN
        flash("Setup is complete.", "success")
        return redirect(url_for("auth.admin_dashboard"))

    return render_template("setup.html")


@auth.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not email or not password:
            flash("Email and password are required.", "error")
            return render_template("register.html")

        password_hash = generate_password_hash(password)
        account_exists = False

        try:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT 1 FROM users WHERE LOWER(email) = %s",
                        (email,),
                    )
                    account_exists = cur.fetchone() is not None
                    if not account_exists:
                        cur.execute(
                            """
                            INSERT INTO users (email, password_hash, role)
                            VALUES (%s, %s, %s)
                            ON CONFLICT DO NOTHING
                            RETURNING id
                            """,
                            (email, password_hash, GENERAL_USER),
                        )
                        account_exists = cur.fetchone() is None
        except UniqueViolation:
            account_exists = True

        if account_exists:
            flash(
                "An account with that email already exists. "
                "Try logging in instead.",
                "error",
            )
            return render_template("register.html")

        flash("Your account has been created. You can now log in.", "success")
        return render_template("register.html")
    return render_template("register.html")


@auth.route("/verify-email/<token>", methods=["GET", "POST"])
def verify_email(token):
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    if request.method == "GET":
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT 1
                    FROM pending_registrations
                    WHERE token_hash = %s
                      AND expires_at > CURRENT_TIMESTAMP
                    """,
                    (token_hash,),
                )
                if cur.fetchone() is None:
                    flash(
                        "This verification link is invalid or expired.",
                        "error",
                    )
                    return redirect(url_for("auth.register"))
        return render_template("verify_email.html")

    user_id = None
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT email, password_hash
                    FROM pending_registrations
                    WHERE token_hash = %s
                      AND expires_at > CURRENT_TIMESTAMP
                    FOR UPDATE
                    """,
                    (token_hash,),
                )
                pending = cur.fetchone()
                if pending is not None:
                    cur.execute(
                        """
                        INSERT INTO users (email, password_hash, role)
                        VALUES (%s, %s, %s)
                        ON CONFLICT DO NOTHING
                        RETURNING id
                        """,
                        (pending[0], pending[1], GENERAL_USER),
                    )
                    created_user = cur.fetchone()
                    cur.execute(
                        "DELETE FROM pending_registrations WHERE email = %s",
                        (pending[0],),
                    )
                    if created_user is not None:
                        user_id = created_user[0]
    except UniqueViolation:
        user_id = None

    if user_id is None:
        flash(
            "This verification link is invalid, expired, or already used.",
            "error",
        )
        return redirect(url_for("auth.register"))

    flash("Your email is confirmed. You can now log in.", "success")
    return redirect(url_for("auth.login"))


@auth.route("/cs", methods=["GET", "POST"])
@login_required
def cs():
    return render_template("cs.html")


@auth.route("/tetris", methods=["GET", "POST"])
@login_required
def tetris():
    user_id = g.current_user[0]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    COALESCE(MAX(score) FILTER (WHERE user_id = %s), 0),
                    COALESCE(MAX(score), 0)
                FROM game_sessions
                WHERE game = 'tetris' AND ended_at IS NOT NULL
                """,
                (user_id,),
            )
            personal_best, all_time_record = cur.fetchone()
    return render_template(
        "tetris.html",
        personal_best=personal_best,
        all_time_record=all_time_record,
    )


@auth.route("/game-sessions", methods=["POST"])
@login_required
def start_game_session():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify(error="Unknown game."), 400
    game = data.get("game")
    if not isinstance(game, str) or game not in {"tetris", "drivemy"}:
        return jsonify(error="Unknown game."), 400

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO game_sessions (user_id, game)
                VALUES (%s, %s)
                RETURNING id
                """,
                (g.current_user[0], game),
            )
            session_id = cur.fetchone()[0]
    return jsonify(session_id=session_id), 201


@auth.route("/game-sessions/<int:session_id>", methods=["PATCH"])
@login_required
def update_game_session(session_id):
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify(error="Invalid game session update."), 400
    score = data.get("score", 0)
    duration_seconds = data.get("duration_seconds", 0)
    ended = data.get("ended", False)
    if (
        isinstance(score, bool)
        or not isinstance(score, int)
        or score < 0
        or score > 9_223_372_036_854_775_807
        or isinstance(duration_seconds, bool)
        or not isinstance(duration_seconds, int)
        or duration_seconds < 0
        or not isinstance(ended, bool)
    ):
        return jsonify(error="Invalid game session update."), 400

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE game_sessions
                SET score = GREATEST(score, %s),
                    duration_seconds = GREATEST(
                        duration_seconds,
                        LEAST(
                            %s,
                            GREATEST(
                                0,
                                EXTRACT(EPOCH FROM (
                                    CURRENT_TIMESTAMP - started_at
                                ))::INTEGER
                            )
                        )
                    ),
                    ended_at = CASE
                        WHEN %s THEN CURRENT_TIMESTAMP
                        ELSE ended_at
                    END
                WHERE id = %s AND user_id = %s AND ended_at IS NULL
                RETURNING game
                """,
                (
                    score,
                    duration_seconds,
                    ended,
                    session_id,
                    g.current_user[0],
                ),
            )
            row = cur.fetchone()
            if row is None:
                return jsonify(error="Game session not found."), 404

            result = {"ok": True}
            if row[0] == "tetris":
                cur.execute(
                    """
                    SELECT
                        COALESCE(MAX(score) FILTER (WHERE user_id = %s), 0),
                        COALESCE(MAX(score), 0)
                    FROM game_sessions
                    WHERE game = 'tetris' AND ended_at IS NOT NULL
                    """,
                    (g.current_user[0],),
                )
                result["personal_best"], result["all_time_record"] = (
                    cur.fetchone()
                )
    return jsonify(result)


@auth.route("/drivemy")
@login_required
def drivemy():
    return render_template("drivemy.html")


@auth.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, password_hash, role
                    FROM users
                    WHERE LOWER(email) = %s
                    """,
                    (email,),
                )
                user = cur.fetchone()
        if (
            user
            and user[2] != DORMANT_USER
            and check_password_hash(user[1], password)
        ):
            session.clear()
            session["user_id"] = user[0]
            session["role"] = user[2]
            return redirect(url_for("auth.notes"))
        return render_template(
            "login.html", error="Invalid email or password."
        )
    return render_template("login.html")


@auth.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html")


@auth.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("auth.login"))


@auth.route("/notes")
@login_required
def notes():
    user_id, _, role, _ = g.current_user
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT notes.id, notes.title, notes.content, notes.user_id,
                       users.email, notes.created_at, notes.is_hidden
                FROM notes
                JOIN users ON users.id = notes.user_id
                WHERE (users.role <> %s OR %s IN (%s, %s))
                  AND (
                      notes.is_hidden = FALSE
                      OR notes.user_id = %s
                      OR %s IN (%s, %s)
                  )
                ORDER BY notes.updated_at DESC
                """,
                (
                    DORMANT_USER,
                    role,
                    SUPER_ADMIN,
                    ADMIN,
                    user_id,
                    role,
                    SUPER_ADMIN,
                    ADMIN,
                ),
            )
            note_rows = cur.fetchall()
    return render_template("notes.html", notes=note_rows)


@auth.route("/notes/create", methods=["GET", "POST"])
@login_required
def create_note():
    if request.method == "POST":
        title = request.form.get("title", "").strip()
        content = request.form.get("content", "")
        if not title or not content:
            flash("Title and content are required.", "error")
            return render_template("create_note.html")
        user_id = g.current_user[0]
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO notes (user_id, title, content)
                    VALUES (%s, %s, %s)
                    """,
                    (user_id, title, content),
                )
        return redirect(url_for("auth.notes"))
    return render_template("create_note.html")


@auth.route("/notes/edit/<int:note_id>", methods=["GET", "POST"])
@login_required
def edit_note(note_id):
    user_id = g.current_user[0]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if request.method == "POST":
                title = request.form.get("title", "").strip()
                content = request.form.get("content", "")
                if not title or not content:
                    flash("Title and content are required.", "error")
                    cur.execute(
                        """
                        SELECT id, title, content
                        FROM notes
                        WHERE id = %s AND user_id = %s
                        """,
                        (note_id, user_id),
                    )
                    note = cur.fetchone()
                    if note is None:
                        abort(404)
                    return render_template("edit_note.html", note=note)
                cur.execute(
                    """
                    UPDATE notes
                    SET title = %s,
                        content = %s,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = %s AND user_id = %s
                    """,
                    (title, content, note_id, user_id),
                )
                if cur.rowcount == 0:
                    abort(404)
                return redirect(url_for("auth.notes"))
            cur.execute(
                """
                SELECT id, title, content
                FROM notes
                WHERE id = %s AND user_id = %s
                """,
                (note_id, user_id),
            )
            note = cur.fetchone()
    if note is None:
        abort(404)
    return render_template("edit_note.html", note=note)


@auth.route("/notes/delete/<int:note_id>", methods=["POST"])
@login_required
def delete_note(note_id):
    user_id = g.current_user[0]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM notes
                WHERE id = %s AND user_id = %s
                """,
                (note_id, user_id),
            )
    return redirect(url_for("auth.notes"))


@auth.route("/notes/<int:note_id>/report", methods=["POST"])
@login_required
def report_note(note_id):
    user_id, _, role, _ = g.current_user
    reason = request.form.get("reason", "")
    details = request.form.get("details", "").strip()
    if reason not in REPORT_REASONS:
        abort(400)
    if len(details) > 2000:
        flash("Report details must be 2,000 characters or fewer.", "error")
        return redirect(url_for("auth.notes"))

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT notes.title, notes.content
                    FROM notes
                    JOIN users ON users.id = notes.user_id
                    WHERE notes.id = %s
                      AND notes.user_id <> %s
                      AND users.role <> %s
                      AND (
                          notes.is_hidden = FALSE
                          OR %s IN (%s, %s)
                      )
                    """,
                    (
                        note_id,
                        user_id,
                        DORMANT_USER,
                        role,
                        SUPER_ADMIN,
                        ADMIN,
                    ),
                )
                note = cur.fetchone()
                if note is None:
                    abort(404)

                cur.execute(
                    """
                    INSERT INTO note_reports
                        (note_id, reporter_user_id, note_title,
                         note_content, reason, details)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id
                    """,
                    (note_id, user_id, note[0], note[1], reason, details),
                )
                report_id = cur.fetchone()[0]
                cur.execute(
                    "SELECT email FROM users WHERE role IN (%s, %s)",
                    (SUPER_ADMIN, ADMIN),
                )
                admin_emails = [row[0] for row in cur.fetchall()]
    except UniqueViolation:
        flash("You have already reported this note.", "info")
        return redirect(url_for("auth.notes"))

    if not admin_emails:
        current_app.logger.error(
            "Report %s was saved but no admins are configured.", report_id
        )
        flash(
            "Your report was saved, but no admins are currently configured.",
            "warning",
        )
        return redirect(url_for("auth.notes"))

    safe_title = escape(note[0])
    safe_details = escape(details) or "No additional details."
    safe_content = escape(note[1] or "")
    public_base_url = current_app.config.get("PUBLIC_BASE_URL")
    admin_link = ""
    if public_base_url:
        admin_url = public_base_url.rstrip("/") + url_for(
            "auth.admin_dashboard"
        )
        admin_link = (
            f'<p><a href="{escape(admin_url, quote=True)}">'
            "Open the admin dashboard</a></p>"
        )
    report_body = (
        f"<p>Report #{report_id}: {escape(reason)}</p>"
        f"<p>Reported note: <strong>{safe_title}</strong></p>"
        f"<p>Details: {safe_details}</p>"
        f"<pre>{safe_content}</pre>"
        f"{admin_link}"
    )
    email_failed = False
    for admin_email in admin_emails:
        try:
            send_email(
                admin_email,
                f"Note report #{report_id}",
                report_body,
            )
        except EmailDeliveryError:
            email_failed = True
            current_app.logger.exception(
                "Could not send report %s notification to an admin.",
                report_id,
            )

    if email_failed:
        flash(
            "Your report was saved, but an admin email notification failed.",
            "warning",
        )
    else:
        flash("Your report has been sent to the admins.", "success")
    return redirect(url_for("auth.notes"))


@auth.route("/admin")
@admin_required
def admin_dashboard():
    users_search = request.args.get("users_search", "").strip()[:255]
    users_sort = request.args.get("users_sort", "created_desc")
    users_ordering = {
        "created_asc": "created_at ASC, id ASC",
        "created_desc": "created_at DESC, id DESC",
        "alpha_asc": "LOWER(email) ASC, id ASC",
        "alpha_desc": "LOWER(email) DESC, id DESC",
    }
    if users_sort not in users_ordering:
        users_sort = "created_desc"
    users_page = _dashboard_page("users_page")

    notes_search = request.args.get("notes_search", "").strip()[:255]
    notes_sort = request.args.get("notes_sort", "created_desc")
    notes_ordering = {
        "created_asc": "notes.created_at ASC, notes.id ASC",
        "created_desc": "notes.created_at DESC, notes.id DESC",
        "alpha_asc": "LOWER(notes.title) ASC, notes.id ASC",
        "alpha_desc": "LOWER(notes.title) DESC, notes.id DESC",
    }
    if notes_sort not in notes_ordering:
        notes_sort = "created_desc"
    notes_page = _dashboard_page("notes_page")

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user_filter = "WHERE email ILIKE %s" if users_search else ""
            user_parameters = (f"%{users_search}%",) if users_search else ()
            cur.execute(
                f"SELECT COUNT(*) FROM users {user_filter}",
                user_parameters,
            )
            users_total = cur.fetchone()[0]
            users_pages = max(
                (users_total + ADMIN_PAGE_SIZE - 1) // ADMIN_PAGE_SIZE,
                1,
            )
            users_page = min(users_page, users_pages)
            cur.execute(
                f"""
                SELECT id, email, role, role_before_dormant, created_at
                FROM users
                {user_filter}
                ORDER BY {users_ordering[users_sort]}
                LIMIT %s OFFSET %s
                """,
                user_parameters
                + (ADMIN_PAGE_SIZE, (users_page - 1) * ADMIN_PAGE_SIZE),
            )
            users = cur.fetchall()

            note_filter = (
                """
                    WHERE notes.title ILIKE %s
                       OR COALESCE(notes.content, '') ILIKE %s
                       OR users.email ILIKE %s
                """
                if notes_search
                else ""
            )
            note_pattern = f"%{notes_search}%"
            note_parameters = (
                (note_pattern, note_pattern, note_pattern)
                if notes_search
                else ()
            )
            cur.execute(
                f"""
                SELECT COUNT(*)
                FROM notes
                JOIN users ON users.id = notes.user_id
                {note_filter}
                """,
                note_parameters,
            )
            notes_total = cur.fetchone()[0]
            notes_pages = max(
                (notes_total + ADMIN_PAGE_SIZE - 1) // ADMIN_PAGE_SIZE,
                1,
            )
            notes_page = min(notes_page, notes_pages)
            cur.execute(
                f"""
                SELECT notes.id, notes.title, notes.content, notes.user_id,
                       users.email, notes.is_hidden, notes.created_at
                FROM notes
                JOIN users ON users.id = notes.user_id
                {note_filter}
                ORDER BY {notes_ordering[notes_sort]}
                LIMIT %s OFFSET %s
                """,
                note_parameters
                + (ADMIN_PAGE_SIZE, (notes_page - 1) * ADMIN_PAGE_SIZE),
            )
            note_rows = cur.fetchall()
            cur.execute(
                """
                SELECT reports.id, reports.note_id, reports.note_title,
                       reports.note_content, reports.reason, reports.details,
                       reports.status, reports.reported_at, users.email
                FROM note_reports AS reports
                LEFT JOIN users ON users.id = reports.reporter_user_id
                ORDER BY
                    CASE WHEN reports.status = 'pending' THEN 0 ELSE 1 END,
                    reports.reported_at DESC
                """
            )
            reports = cur.fetchall()
    return render_template(
        "admin_dashboard.html",
        users=users,
        notes=note_rows,
        reports=reports,
        users_search=users_search,
        users_sort=users_sort,
        users_page=users_page,
        users_pages=users_pages,
        users_total=users_total,
        notes_search=notes_search,
        notes_sort=notes_sort,
        notes_page=notes_page,
        notes_pages=notes_pages,
        notes_total=notes_total,
    )


@auth.route("/admin/invitations", methods=["POST"])
@super_admin_required
def invite_admin():
    email = request.form.get("email", "").strip().lower()
    if not email or len(email) > 255 or "@" not in email:
        flash("Enter a valid email address.", "error")
        return redirect(url_for("auth.admin_dashboard"))

    public_base_url = current_app.config.get("PUBLIC_BASE_URL")
    if not public_base_url:
        current_app.logger.error(
            "PUBLIC_BASE_URL is not configured; cannot create "
            "a safe admin invitation URL."
        )
        flash(
            "The invitation could not be sent because email links are "
            "not configured.",
            "error",
        )
        return redirect(url_for("auth.admin_dashboard"))

    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT 1 FROM users WHERE LOWER(email) = %s",
                (email,),
            )
            if cur.fetchone() is not None:
                flash(
                    "That email already has an account. You can promote "
                    "the account to admin from the user list.",
                    "error",
                )
                return redirect(url_for("auth.admin_dashboard"))
            cur.execute(
                """
                INSERT INTO admin_invitations
                    (email, token_hash, expires_at, created_by)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (email) DO UPDATE
                SET token_hash = EXCLUDED.token_hash,
                    expires_at = EXCLUDED.expires_at,
                    created_by = EXCLUDED.created_by,
                    created_at = CURRENT_TIMESTAMP
                """,
                (
                    email,
                    token_hash,
                    datetime.now(timezone.utc) + timedelta(hours=24),
                    g.current_user[0],
                ),
            )

    invitation_url = (
        public_base_url.rstrip("/")
        + url_for("auth.accept_admin_invitation", token=token)
    )
    try:
        send_email(
            email,
            "You are invited to administer Really Simple Notes",
            "<p>The site owner invited you to become an admin.</p>"
            "<p>Use this link to accept the invitation and create your "
            "password:</p>"
            f'<p><a href="{escape(invitation_url, quote=True)}">'
            "Accept invitation</a></p>"
            "<p>This link expires in 24 hours and can only be used once.</p>",
        )
    except EmailDeliveryError:
        current_app.logger.exception("Could not send an admin invitation.")
        flash(
            "The invitation could not be emailed. Please try again; "
            "a new link will be generated.",
            "error",
        )
        return redirect(url_for("auth.admin_dashboard"))

    flash(f"An admin invitation was sent to {email}.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/users/promote-by-email", methods=["POST"])
@super_admin_required
def promote_admin_by_email():
    email = request.form.get("email", "").strip().lower()
    if not email or len(email) > 255 or "@" not in email:
        flash("Enter a valid email address.", "error")
        return redirect(url_for("auth.admin_dashboard"))

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, role
                FROM users
                WHERE LOWER(email) = %s
                FOR UPDATE
                """,
                (email,),
            )
            user = cur.fetchone()
            if user is None:
                flash("No existing account was found for that email.", "error")
                return redirect(url_for("auth.admin_dashboard"))
            if user[0] == g.current_user[0]:
                flash("You cannot promote your own account.", "error")
                return redirect(url_for("auth.admin_dashboard"))
            if user[1] != GENERAL_USER:
                flash("Only an active general user can be promoted.", "error")
                return redirect(url_for("auth.admin_dashboard"))
            cur.execute(
                """
                UPDATE users
                SET role = %s, role_before_dormant = %s
                WHERE id = %s
                """,
                (ADMIN, ADMIN, user[0]),
            )

    flash(f"{email} is now an admin.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route(
    "/admin/invitations/accept/<token>", methods=["GET", "POST"]
)
def accept_admin_invitation(token):
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    if request.method == "GET":
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT email
                    FROM admin_invitations
                    WHERE token_hash = %s
                      AND expires_at > CURRENT_TIMESTAMP
                    """,
                    (token_hash,),
                )
                invitation = cur.fetchone()
        if invitation is None:
            flash("This admin invitation is invalid or expired.", "error")
            return redirect(url_for("auth.login"))
        return render_template(
            "accept_admin_invitation.html",
            email=invitation[0],
            token=token,
        )

    password = request.form.get("password", "")
    password_confirmation = request.form.get("password_confirmation", "")
    if not password or password != password_confirmation:
        flash("Enter matching passwords to accept the invitation.", "error")
        return redirect(
            url_for("auth.accept_admin_invitation", token=token)
        )

    password_hash = generate_password_hash(password)
    user_id = None
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT email
                    FROM admin_invitations
                    WHERE token_hash = %s
                      AND expires_at > CURRENT_TIMESTAMP
                    FOR UPDATE
                    """,
                    (token_hash,),
                )
                invitation = cur.fetchone()
                if invitation is not None:
                    cur.execute(
                        "SELECT 1 FROM users WHERE LOWER(email) = %s",
                        (invitation[0].lower(),),
                    )
                    if cur.fetchone() is None:
                        cur.execute(
                            """
                            INSERT INTO users
                                (email, password_hash, role,
                                 role_before_dormant)
                            VALUES (%s, %s, %s, %s)
                            RETURNING id
                            """,
                            (invitation[0], password_hash, ADMIN, ADMIN),
                        )
                        user_id = cur.fetchone()[0]
                    cur.execute(
                        "DELETE FROM admin_invitations WHERE email = %s",
                        (invitation[0],),
                    )
    except UniqueViolation:
        user_id = None

    if user_id is None:
        flash(
            "This admin invitation is invalid, expired, or already used.",
            "error",
        )
        return redirect(url_for("auth.login"))

    session.clear()
    flash("Your admin account is ready. You can now log in.", "success")
    return redirect(url_for("auth.login"))


def _locked_user(cur, user_id):
    cur.execute(
        """
        SELECT id, role, role_before_dormant
        FROM users
        WHERE id = %s
        FOR UPDATE
        """,
        (user_id,),
    )
    return cur.fetchone()


def _effective_role(user):
    return user[2] if user[1] == DORMANT_USER else user[1]


@auth.route("/admin/users/<int:user_id>/dormant", methods=["POST"])
@admin_required
def set_user_dormant(user_id):
    actor_role = g.current_user[2]
    if user_id == g.current_user[0]:
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user = _locked_user(cur, user_id)
            if user is None:
                abort(404)
            target_role = _effective_role(user)
            if target_role == SUPER_ADMIN:
                abort(403)
            if actor_role == ADMIN and target_role != GENERAL_USER:
                abort(403)
            if user[1] != DORMANT_USER:
                cur.execute(
                    """
                    UPDATE users
                    SET role_before_dormant = role, role = %s
                    WHERE id = %s
                    """,
                    (DORMANT_USER, user_id),
                )
    flash("User is now dormant.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/users/<int:user_id>/active", methods=["POST"])
@admin_required
def set_user_active(user_id):
    actor_role = g.current_user[2]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user = _locked_user(cur, user_id)
            if user is None:
                abort(404)
            if user[1] != DORMANT_USER:
                flash("That user is already active.", "info")
                return redirect(url_for("auth.admin_dashboard"))
            if actor_role == ADMIN and user[2] != GENERAL_USER:
                abort(403)
            cur.execute(
                """
                UPDATE users
                SET role = role_before_dormant
                WHERE id = %s
                """,
                (user_id,),
            )
    flash("User is active again.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/users/<int:user_id>/promote", methods=["POST"])
@super_admin_required
def promote_admin(user_id):
    if user_id == g.current_user[0]:
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user = _locked_user(cur, user_id)
            if user is None:
                abort(404)
            if user[1] != GENERAL_USER:
                abort(400)
            cur.execute(
                """
                UPDATE users
                SET role = %s, role_before_dormant = %s
                WHERE id = %s
                """,
                (ADMIN, ADMIN, user_id),
            )
    flash("User is now an admin.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/users/<int:user_id>/demote", methods=["POST"])
@super_admin_required
def demote_admin(user_id):
    if user_id == g.current_user[0]:
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user = _locked_user(cur, user_id)
            if user is None:
                abort(404)
            if user[1] != ADMIN:
                abort(400)
            cur.execute(
                """
                UPDATE users
                SET role = %s, role_before_dormant = %s
                WHERE id = %s
                """,
                (GENERAL_USER, GENERAL_USER, user_id),
            )
    flash("Admin is now a general user.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/users/<int:user_id>/delete", methods=["POST"])
@admin_required
def delete_user(user_id):
    actor_role = g.current_user[2]
    if user_id == g.current_user[0]:
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            user = _locked_user(cur, user_id)
            if user is None:
                abort(404)
            target_role = _effective_role(user)
            if target_role == SUPER_ADMIN:
                abort(403)
            if actor_role == ADMIN and target_role != GENERAL_USER:
                abort(403)
            cur.execute("DELETE FROM users WHERE id = %s", (user_id,))
    flash("User and their notes have been deleted.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/notes/<int:note_id>/visibility", methods=["POST"])
@admin_required
def set_note_visibility(note_id):
    hidden = request.form.get("hidden")
    if hidden not in ("true", "false"):
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE notes SET is_hidden = %s WHERE id = %s",
                (hidden == "true", note_id),
            )
            if cur.rowcount == 0:
                abort(404)
    flash("Note visibility updated.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/notes/<int:note_id>/delete", methods=["POST"])
@admin_required
def admin_delete_note(note_id):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM notes WHERE id = %s", (note_id,))
            if cur.rowcount == 0:
                abort(404)
    flash("Note deleted.", "success")
    return redirect(url_for("auth.admin_dashboard"))


@auth.route("/admin/reports/<int:report_id>/review", methods=["POST"])
@admin_required
def review_report(report_id):
    status = request.form.get("status")
    if status not in ("reviewed", "dismissed"):
        abort(400)
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE note_reports
                SET status = %s,
                    reviewed_by = %s,
                    reviewed_at = CURRENT_TIMESTAMP
                WHERE id = %s AND status = 'pending'
                """,
                (status, g.current_user[0], report_id),
            )
            if cur.rowcount == 0:
                abort(404)
    flash("Report status updated.", "success")
    return redirect(url_for("auth.admin_dashboard"))
