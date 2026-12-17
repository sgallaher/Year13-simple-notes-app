import psycopg
from config import Config
with psycopg.connect(Config.DATABASE_URL) as conn:
    with conn.cursor() as cur:
        cur.execute("""
        SELECT id, email, password_hash
        FROM users;
        """)
        for user in cur.fetchall():
            print(user)
