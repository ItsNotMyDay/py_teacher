import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import ADMIN_PASSWORD, ADMIN_USERNAME, JWT_SECRET_KEY
from app.models import User
from app.services.auth import hash_password, verify_password

logger = logging.getLogger(__name__)


def ensure_admin_account(db: Session) -> None:
    if not ADMIN_USERNAME and not ADMIN_PASSWORD:
        logger.warning("Admin account is not configured; set ADMIN_USERNAME and ADMIN_PASSWORD.")
        return
    if not ADMIN_USERNAME or not ADMIN_PASSWORD:
        raise RuntimeError("ADMIN_USERNAME and ADMIN_PASSWORD must both be configured")
    if len(ADMIN_PASSWORD) < 12:
        raise RuntimeError("ADMIN_PASSWORD must contain at least 12 characters")
    if len(JWT_SECRET_KEY) < 32:
        raise RuntimeError("JWT_SECRET_KEY must contain at least 32 characters")

    account = db.scalar(select(User).where(User.username == ADMIN_USERNAME))
    if account is None:
        account = User(
            username=ADMIN_USERNAME,
            display_name="Администратор",
            role="admin",
            is_active=True,
            password_hash=hash_password(ADMIN_PASSWORD),
        )
        db.add(account)
        db.commit()
        logger.info("Bootstrap administrator '%s' was created.", ADMIN_USERNAME)
        return

    if account.role != "admin":
        raise RuntimeError(
            "Configured ADMIN_USERNAME already belongs to a non-admin user; "
            "choose another username or promote the account manually."
        )

    changed = False
    if not account.is_active:
        account.is_active = True
        changed = True
    if not verify_password(ADMIN_PASSWORD, account.password_hash):
        account.password_hash = hash_password(ADMIN_PASSWORD)
        changed = True
    if changed:
        db.commit()
        logger.info("Bootstrap administrator '%s' was synchronized from environment.", ADMIN_USERNAME)
