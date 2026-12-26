import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./py_teacher.db")
SANDBOX_URL = os.getenv("SANDBOX_URL", "http://127.0.0.1:8090/execute")
DEMO_USER_ID = 1
DEMO_USER_NAME = os.getenv("DEMO_USER_NAME", "Ученик")
MAX_CODE_LENGTH = 20_000

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 8 * 60
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "").strip()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
