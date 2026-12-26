from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import RedirectResponse

from app.database import Base, SessionLocal, engine
from app.routers.admin import router as admin_router
from app.routers.api import router
from app.routers.auth import router as auth_router
from app.seed import seed_database
from app.services.bootstrap import ensure_admin_account


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
        ensure_admin_account(db)
    yield


app = FastAPI(
    title="PyTeacher API",
    description="API интерактивной платформы изучения Python.",
    version="0.2.0",
    lifespan=lifespan,
)
app.include_router(router)
app.include_router(auth_router)
app.include_router(admin_router)


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/docs")
