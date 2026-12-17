import os
class Config:
    DATABASE_URL = os.environ.get("DATABASE_URL")
    SECRET_KEY = os.environ.get("SECRET_KEY")
    SETUP_SECRET = os.environ.get("SETUP_SECRET")
    OWNER_EMAIL = os.environ.get(
        "OWNER_EMAIL", "sgallaher@oakgrove.school"
    ).strip().lower()
    RESEND_API_KEY = os.environ.get("RESEND_API_KEY")
    RESEND_FROM_EMAIL = os.environ.get(
        "RESEND_FROM_EMAIL", "sgallaher@oakgrove.school"
    )
    PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL")