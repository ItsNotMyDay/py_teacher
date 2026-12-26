import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import ADMIN_PASSWORD, ADMIN_USERNAME
from app.models import User
from app.services.auth import hash_password

logger = logging.getLogger(__name__)


def ensure_admin_account(db: Session) -> None:
    if not ADMIN_USERNAME and not ADMIN_PASSWORD:
        logger.warning("Admin account is not configured; set ADMIN_USERNAME and ADMIN_PASSWORD.")
        return
    if not ADMIN_USERNAME or not ADMIN_PASSWORD:
        raise RuntimeError("ADMIN_USERNAME and ADMIN_PASSWORD must both be configured")
    if len(ADMIN_PASSWORD) < 12:
        raise RuntimeError("ADMIN_PASSWORD must contain at least 12 characters")

    account = db.scalar(select(User).where(User.username == ADMIN_USERNAME))
    if account is None:
        db.add(
            User(
                username=ADMIN_USERNAME,
                display_name="Администратор",
                role="admin",
                is_active=True,
                password_hash=hash_password(ADMIN_PASSWORD),
            )
        )
        db.commit()
        logger.info("Bootstrap administrator '%s' was created.", ADMIN_USERNAME)
    elif account.role != "admin":
        raise RuntimeError(
            "Configured ADMIN_USERNAME already belongs to a non-admin user; "
            "choose another username or promote the account manually."
        )
