import psycopg
from config import Config
with psycopg.connect(Config.DATABASE_URL) as conn:
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,                
                email VARCHAR(255) UNIQUE NOT NULL,                
                password_hash TEXT NOT NULL,                
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP            
            );        
            """)        
        cur.execute(
            """            
                CREATE TABLE IF NOT EXISTS notes (                
                    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,                
                    user_id BIGINT NOT NULL REFERENCES users(id)                    
                    ON DELETE CASCADE,                
                    title VARCHAR(200) NOT NULL,                
                    content TEXT,                
                    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,                
                    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
                );        
            """)
        print("Database tables created successfully!")
