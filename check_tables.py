import psycopg
from config import Config
with psycopg.connect(Config.DATABASE_URL) as conn:
    with conn.cursor() as cur:
        cur.execute(
                """            
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public';
                """
            )        
        tables = cur.fetchall()
        for table in tables:
            print(table[0])