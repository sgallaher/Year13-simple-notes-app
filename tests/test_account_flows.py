import hashlib
import re
import unittest
from unittest.mock import patch

from app import create_app
from werkzeug.security import check_password_hash, generate_password_hash


class FakeDatabase:
    def __init__(self):
        self.pending = None
        self.invitation = None
        self.created_users = []
        self.authenticated_user = None
        self.login_user = None
        self.owner = None
        self.super_admin = None
        self.target_user = None
        self.promoted_users = []
        self.executed_queries = []
        self.game_sessions = {}
        self.next_game_session_id = 1

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def cursor(self):
        return FakeCursor(self)


class FakeCursor:
    def __init__(self, database):
        self.database = database
        self.result = None
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        normalized = " ".join(query.lower().split())
        self.result = None
        self.rows = []
        self.database.executed_queries.append((normalized, parameters))

        if normalized.startswith("insert into game_sessions"):
            session_id = self.database.next_game_session_id
            self.database.next_game_session_id += 1
            self.database.game_sessions[session_id] = {
                "user_id": parameters[0],
                "game": parameters[1],
                "score": 0,
                "duration_seconds": 0,
                "ended": False,
            }
            self.result = (session_id,)
        elif normalized.startswith("update game_sessions"):
            score, duration, ended, session_id, user_id = parameters
            game_session = self.database.game_sessions.get(session_id)
            if (
                game_session is not None
                and game_session["user_id"] == user_id
                and not game_session["ended"]
            ):
                game_session["score"] = max(game_session["score"], score)
                game_session["duration_seconds"] = max(
                    game_session["duration_seconds"], duration
                )
                game_session["ended"] = ended
                self.result = (game_session["game"],)
        elif normalized.startswith(
            "select coalesce(max(score) filter (where user_id = %s), 0)"
        ):
            completed = [
                item
                for item in self.database.game_sessions.values()
                if item["game"] == "tetris" and item["ended"]
            ]
            personal = [
                item["score"]
                for item in completed
                if item["user_id"] == parameters[0]
            ]
            self.result = (max(personal, default=0), max(
                (item["score"] for item in completed), default=0
            ))
        elif normalized.startswith("select completed_at from app_setup"):
            self.result = (None,)
        elif normalized.startswith(
            "select id, email, password_hash from users"
        ):
            self.result = self.database.owner
        elif normalized.startswith("select id, email from users where role"):
            self.result = self.database.super_admin
        elif normalized.startswith("update users set role = %s, password_hash"):
            self.database.owner = (
                self.database.owner[0],
                self.database.owner[1],
                parameters[1],
                parameters[0],
            )
        elif normalized.startswith("select 1 from users"):
            self.result = None
        elif normalized.startswith(
            "select id, role from users where lower(email)"
        ):
            self.result = self.database.target_user
        elif normalized.startswith(
            "update users set role = %s, role_before_dormant = %s"
        ):
            self.database.promoted_users.append(parameters[2])
        elif normalized.startswith("select count(*) from users"):
            self.result = (51,)
        elif normalized.startswith(
            "select id, email, role, role_before_dormant, created_at from users"
        ):
            self.rows = [(2, "alice@example.test", 2, 2, "2026-01-01")]
        elif normalized.startswith("select count(*) from notes"):
            self.result = (26,)
        elif normalized.startswith(
            "select notes.id, notes.title, notes.content, notes.user_id"
        ):
            self.rows = [
                (3, "Algebra", "Notes", 2, "alice@example.test", False, "2026-01-02")
            ]
        elif normalized.startswith("select reports.id, reports.note_id"):
            self.rows = []
        elif normalized.startswith("insert into admin_invitations"):
            self.database.invitation = {
                "email": parameters[0],
                "token_hash": parameters[1],
            }
        elif normalized.startswith("select email from admin_invitations"):
            invitation = self.database.invitation
            if invitation and invitation["token_hash"] == parameters[0]:
                self.result = (invitation["email"],)
        elif normalized.startswith("delete from admin_invitations"):
            self.database.invitation = None
        elif normalized.startswith("insert into pending_registrations"):
            self.database.pending = parameters[:2]
        elif normalized.startswith("select 1 from pending_registrations"):
            if self.database.pending is not None:
                self.result = (1,)
        elif normalized.startswith(
            "select email, password_hash from pending_registrations"
        ):
            self.result = self.database.pending
        elif normalized.startswith("insert into users"):
            user_id = len(self.database.created_users) + 1
            self.database.created_users.append(parameters)
            self.result = (user_id,)
        elif normalized.startswith("delete from pending_registrations"):
            self.database.pending = None
        elif normalized.startswith(
            "select id, email, role, role_before_dormant from users"
        ):
            self.result = self.database.authenticated_user
        elif normalized.startswith("select id, password_hash, role from users"):
            self.result = self.database.login_user

    def fetchone(self):
        return self.result

    def fetchall(self):
        return self.rows


class AccountFlowTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app()
        self.app.config.update(
            TESTING=True,
            SECRET_KEY="test-secret",
            WTF_CSRF_ENABLED=False,
            PUBLIC_BASE_URL="https://notes.example.test",
        )
        self.client = self.app.test_client()

    def test_registration_creates_account_without_email_verification(self):
        database = FakeDatabase()
        with patch(
            "app.auth.get_db_connection", return_value=database
        ), patch("app.auth.send_email") as send_email:
            response = self.client.post(
                "/register",
                data={"email": "new@example.test", "password": "password"},
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(database.created_users), 1)
            self.assertIsNone(database.pending)
            send_email.assert_not_called()
            created_user = database.created_users[0]
            self.assertEqual(created_user[0], "new@example.test")
            self.assertTrue(
                check_password_hash(created_user[1], "password")
            )
            self.assertEqual(created_user[2:], (2,))

    def test_setup_resets_existing_owner_password_and_promotes_account(self):
        database = FakeDatabase()
        database.owner = (
            4,
            "owner@example.test",
            generate_password_hash("unknown-old-password"),
        )
        self.app.config.update(
            SETUP_SECRET="one-time-setup-secret",
            OWNER_EMAIL="owner@example.test",
        )

        with patch(
            "app.auth.get_db_connection", return_value=database
        ), patch("app.auth._setup_is_complete", return_value=False), patch(
            "app.auth.initialize_schema"
        ):
            response = self.client.post(
                "/setup",
                data={
                    "setup_secret": "one-time-setup-secret",
                    "password": "new-owner-password",
                },
            )

        self.assertEqual(response.status_code, 302)
        self.assertTrue(
            check_password_hash(database.owner[2], "new-owner-password")
        )
        self.assertEqual(database.owner[3], 0)
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["user_id"], 4)

    def test_general_user_cannot_open_admin_dashboard(self):
        database = FakeDatabase()
        database.authenticated_user = (
            7,
            "user@example.test",
            2,
            2,
        )
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            response = self.client.get("/admin")
        self.assertEqual(response.status_code, 403)

    def test_drivemy_game_loads_for_logged_in_users(self):
        database = FakeDatabase()
        database.authenticated_user = (
            7,
            "user@example.test",
            2,
            2,
        )
        self.assertEqual(self.client.get("/drivemy").status_code, 302)
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            response = self.client.get("/drivemy")

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"href=\"/drivemy\"", response.data)
        self.assertIn(b"css/drivemy.css", response.data)
        self.assertIn(b"js/drivemy.js", response.data)

    def test_game_session_records_user_score_and_duration(self):
        database = FakeDatabase()
        database.authenticated_user = (7, "user@example.test", 2, 2)
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            started = self.client.post("/game-sessions", json={"game": "tetris"})
            self.assertEqual(started.status_code, 201)
            session_id = started.json["session_id"]

            updated = self.client.patch(
                f"/game-sessions/{session_id}",
                json={
                    "score": 420,
                    "duration_seconds": 32,
                    "ended": True,
                },
            )

        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json["personal_best"], 420)
        self.assertEqual(updated.json["all_time_record"], 420)
        self.assertEqual(
            database.game_sessions[session_id],
            {
                "user_id": 7,
                "game": "tetris",
                "score": 420,
                "duration_seconds": 32,
                "ended": True,
            },
        )

    def test_game_session_cannot_be_updated_by_another_user(self):
        database = FakeDatabase()
        database.authenticated_user = (7, "user@example.test", 2, 2)
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            started = self.client.post("/game-sessions", json={"game": "drivemy"})
            session_id = started.json["session_id"]
            database.authenticated_user = (8, "other@example.test", 2, 2)
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 8
            updated = self.client.patch(
                f"/game-sessions/{session_id}",
                json={"score": 10, "duration_seconds": 5, "ended": True},
            )

        self.assertEqual(updated.status_code, 404)

    def test_tetris_page_displays_saved_records(self):
        database = FakeDatabase()
        database.authenticated_user = (7, "user@example.test", 2, 2)
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            response = self.client.get("/tetris")

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Your best:", response.data)
        self.assertIn(b"All-time record:", response.data)

    def test_owner_invites_admin_who_sets_password(self):
        database = FakeDatabase()
        database.authenticated_user = (
            1,
            "sgallaher@oakgrove.school",
            0,
            0,
        )
        with patch(
            "app.auth.get_db_connection", return_value=database
        ), patch("app.auth.send_email") as send_email:
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 1
            response = self.client.post(
                "/admin/invitations",
                data={"email": "new-admin@example.test"},
            )
            self.assertEqual(response.status_code, 302)
            self.assertIsNotNone(database.invitation)
            self.assertNotIn(
                "new-admin@example.test",
                str(database.invitation["token_hash"]),
            )

            email_body = send_email.call_args.args[2]
            token = re.search(
                r"/admin/invitations/accept/([A-Za-z0-9_-]+)",
                email_body,
            )[1]
            self.assertEqual(
                database.invitation["token_hash"],
                hashlib.sha256(token.encode("utf-8")).hexdigest(),
            )
            invitation_url = f"/admin/invitations/accept/{token}"
            response = self.client.get(invitation_url)
            self.assertEqual(response.status_code, 200)
            response = self.client.post(
                invitation_url,
                data={
                    "password": "admin-password",
                    "password_confirmation": "admin-password",
                },
            )

        self.assertEqual(response.status_code, 302)
        self.assertEqual(len(database.created_users), 1)
        created_user = database.created_users[0]
        self.assertEqual(created_user[0], "new-admin@example.test")
        self.assertTrue(
            check_password_hash(created_user[1], "admin-password")
        )
        self.assertEqual(created_user[2:], (1, 1))
        self.assertIsNone(database.invitation)
        with patch("app.auth.get_db_connection", return_value=database):
            self.assertEqual(
                self.client.get(invitation_url).status_code, 302
            )

    def test_general_user_cannot_invite_admin(self):
        database = FakeDatabase()
        database.authenticated_user = (
            7,
            "user@example.test",
            2,
            2,
        )
        with patch(
            "app.auth.get_db_connection", return_value=database
        ), patch("app.auth.send_email") as send_email:
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 7
            response = self.client.post(
                "/admin/invitations",
                data={"email": "new-admin@example.test"},
            )
        self.assertEqual(response.status_code, 403)
        send_email.assert_not_called()
        self.assertIsNone(database.invitation)

    def test_owner_promotes_existing_user_by_email(self):
        database = FakeDatabase()
        database.authenticated_user = (
            1,
            "owner@example.test",
            0,
            0,
        )
        database.target_user = (9, 2)
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 1
            response = self.client.post(
                "/admin/users/promote-by-email",
                data={"email": "  PERSON@example.test "},
            )

        self.assertEqual(response.status_code, 302)
        self.assertEqual(database.promoted_users, [9])

    def test_admin_dashboard_paginates_and_filters_lists_independently(self):
        database = FakeDatabase()
        database.authenticated_user = (
            1,
            "owner@example.test",
            0,
            0,
        )
        with patch("app.auth.get_db_connection", return_value=database):
            with self.client.session_transaction() as user_session:
                user_session["user_id"] = 1
            response = self.client.get(
                "/admin?users_search=alice&users_sort=alpha_asc&users_page=2"
                "&notes_search=algebra&notes_sort=created_asc&notes_page=2"
            )

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Page 2 of 3", response.data)
        self.assertIn(b"Page 2 of 2", response.data)
        user_query = next(
            query for query in database.executed_queries
                if query[0].startswith("select id, email, role, role_before_dormant, created_at from users")
        )
        note_query = next(
            query for query in database.executed_queries
            if query[0].startswith("select notes.id, notes.title")
        )
        self.assertIn("limit %s offset %s", user_query[0])
        self.assertEqual(user_query[1], ("%alice%", 25, 25))
        self.assertIn("limit %s offset %s", note_query[0])
        self.assertEqual(
            note_query[1], ("%algebra%", "%algebra%", "%algebra%", 25, 25)
        )

    def test_dormant_user_cannot_log_in(self):
        database = FakeDatabase()
        database.login_user = (
            8,
            generate_password_hash("password"),
            3,
        )
        with patch("app.auth.get_db_connection", return_value=database):
            response = self.client.post(
                "/login",
                data={"email": "dormant@example.test", "password": "password"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Invalid email or password", response.data)
        with self.client.session_transaction() as user_session:
            self.assertNotIn("user_id", user_session)


if __name__ == "__main__":
    unittest.main()
