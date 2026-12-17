from flask import Blueprint, abort, render_template, request, session, redirect, url_for
from werkzeug.security import generate_password_hash, check_password_hash
from flask import current_app

from app.models import get_db_connection
auth = Blueprint("auth", __name__)
@auth.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        email = request.form["email"]
        password = request.form["password"]
        password_hash = generate_password_hash(password)
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO users (email, password_hash)
                    VALUES (%s, %s)
                    RETURNING id
                    """,(email, password_hash)
                )
                user_id = cur.fetchone()[0]
        session.clear()
        session["user_id"] = user_id
        return redirect(url_for("auth.notes"))
    return render_template("register.html")

@auth.route("/cs", methods=["GET", "POST"])
def cs():
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    
    return render_template("cs.html")

@auth.route("/tetris", methods=["GET", "POST"])
def tetris():
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    return render_template("tetris.html")

@auth.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form["email"]
        password = request.form["password"]
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, password_hash FROM users WHERE email = %s",
                    (email,)
                    )
                user = cur.fetchone()
                if user and check_password_hash(user[1], password):
                    session.clear()
                    session["user_id"] = user[0]
                    return redirect(url_for("auth.notes"))
                return render_template(
                    "login.html",
                    error="Invalid email or password."
                    )
    return render_template("login.html")

@auth.route("/dashboard")
def dashboard():
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    return render_template("dashboard.html")

@auth.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("auth.login"))


@auth.route("/notes")
def notes():
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT notes.id, notes.title, notes.content, notes.user_id,
                       users.email, notes.created_at
                FROM notes
                JOIN users ON users.id = notes.user_id
                -- allow all users to see all comments (by removing the following line)
                -- WHERE user_id = %s
                ORDER BY updated_at DESC
                """
            )
            notes = cur.fetchall()
    return render_template("notes.html", notes=notes)

@auth.route("/notes/create", methods=["GET", "POST"])
def create_note():
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    if request.method == "POST":
        title = request.form["title"]
        content = request.form["content"]
        user_id = session["user_id"]
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO notes (user_id, title, content)
                    VALUES (%s, %s, %s)
                    """, (user_id, title, content)

                    )
        return redirect(url_for("auth.notes"))
    return render_template("create_note.html")

@auth.route("/notes/edit/<int:note_id>", methods=["GET", "POST"])
def edit_note(note_id):
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    user_id = session["user_id"]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if request.method == "POST":
                title = request.form["title"]
                content = request.form["content"]
                cur.execute(
                    """
                    UPDATE notes
                    SET title = %s,
                    content = %s,
                    updated_at = CURRENT_TIMESTAMP
                    WHERE id = %s AND user_id = %s
                    """,
                    (title, content, note_id, user_id)
                    )
                return redirect(url_for("auth.notes"))
            cur.execute(
                """
                SELECT id, title, content
                FROM notes
                WHERE id = %s AND user_id = %s
                """,
                (note_id, user_id)
            )
            note = cur.fetchone()
    if note is None:
        abort(404)
    return render_template("edit_note.html", note=note)


@auth.route("/notes/delete/<int:note_id>", methods=["POST"])
def delete_note(note_id):
    if "user_id" not in session:
        return redirect(url_for("auth.login"))
    user_id = session["user_id"]
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM notes
                WHERE id = %s AND user_id = %s
                """,
                (note_id, user_id)
            )
    return redirect(url_for("auth.notes"))