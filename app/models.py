import psycopg
from flask import current_app
def get_db_connection():
    return psycopg.connect(current_app.config["DATABASE_URL"])