import psycopg
from config import Config
from app.schema import initialize_schema

with psycopg.connect(Config.DATABASE_URL) as conn:
    initialize_schema(conn)
print("Database tables created or upgraded successfully!")
