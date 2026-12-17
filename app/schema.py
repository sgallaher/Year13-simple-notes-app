def initialize_schema(conn):
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role SMALLINT NOT NULL DEFAULT 2,
                role_before_dormant SMALLINT NOT NULL DEFAULT 2,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute(
            """
            ALTER TABLE users
            ADD COLUMN IF NOT EXISTS role SMALLINT NOT NULL DEFAULT 2
            """
        )
        cur.execute(
            """
            ALTER TABLE users
            ADD COLUMN IF NOT EXISTS role_before_dormant SMALLINT NOT NULL DEFAULT 2
            """
        )
        cur.execute(
            """
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conname = 'users_role_check'
                      AND conrelid = 'users'::regclass
                ) THEN
                    ALTER TABLE users
                    ADD CONSTRAINT users_role_check
                    CHECK (role IN (0, 1, 2, 3));
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conname = 'users_role_before_dormant_check'
                      AND conrelid = 'users'::regclass
                ) THEN
                    ALTER TABLE users
                    ADD CONSTRAINT users_role_before_dormant_check
                    CHECK (role_before_dormant IN (1, 2));
                END IF;
            END $$
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title VARCHAR(200) NOT NULL,
                content TEXT,
                is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS game_sessions (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                user_id BIGINT NOT NULL
                    REFERENCES users(id) ON DELETE CASCADE,
                game VARCHAR(16) NOT NULL
                    CHECK (game IN ('tetris', 'drivemy')),
                started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                ended_at TIMESTAMPTZ,
                duration_seconds INTEGER NOT NULL DEFAULT 0
                    CHECK (duration_seconds >= 0),
                score BIGINT NOT NULL DEFAULT 0 CHECK (score >= 0)
            )
            """
        )
        cur.execute(
            """
            CREATE INDEX IF NOT EXISTS game_sessions_user_game_idx
            ON game_sessions (user_id, game, started_at DESC)
            """
        )
        cur.execute(
            """
            CREATE INDEX IF NOT EXISTS game_sessions_tetris_high_score_idx
            ON game_sessions (score DESC)
            WHERE game = 'tetris' AND ended_at IS NOT NULL
            """
        )
        cur.execute(
            """
            ALTER TABLE notes
            ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS pending_registrations (
                email VARCHAR(255) PRIMARY KEY,
                password_hash TEXT NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TIMESTAMPTZ NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS note_reports (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                note_id BIGINT REFERENCES notes(id) ON DELETE SET NULL,
                reporter_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
                note_title VARCHAR(200) NOT NULL,
                note_content TEXT,
                reason VARCHAR(32) NOT NULL
                    CHECK (reason IN ('offensive', 'terms_violation', 'other')),
                details TEXT NOT NULL DEFAULT '',
                status VARCHAR(16) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'reviewed', 'dismissed')),
                reported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                reviewed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
                reviewed_at TIMESTAMPTZ
            )
            """
        )
        cur.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS note_reports_pending_unique_idx
            ON note_reports (reporter_user_id, note_id)
            WHERE status = 'pending'
              AND reporter_user_id IS NOT NULL
              AND note_id IS NOT NULL
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS app_setup (
                id SMALLINT PRIMARY KEY CHECK (id = 1),
                completed_at TIMESTAMPTZ
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS admin_invitations (
                email VARCHAR(255) PRIMARY KEY,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TIMESTAMPTZ NOT NULL,
                created_by BIGINT NOT NULL
                    REFERENCES users(id) ON DELETE CASCADE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
