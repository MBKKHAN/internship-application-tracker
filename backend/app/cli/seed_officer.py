"""Idempotently provision a placement officer outside public registration."""

import argparse
import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.core.config import get_settings
from backend.app.db.session import AsyncSessionLocal, engine
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.users.models import User, UserRole


async def provision_officer(
    email: str,
    password: str,
    full_name: str,
    session_factory: async_sessionmaker[AsyncSession] = AsyncSessionLocal,
) -> None:
    """Create or safely refresh the configured placement-officer account."""

    normalized_email = email.strip().lower()
    if not normalized_email or not password:
        raise ValueError("Officer email and password must not be empty")

    async with session_factory() as db:
        user = await db.scalar(select(User).where(User.email == normalized_email))
        if user is None:
            user = User(
                email=normalized_email,
                hashed_password=hash_password(password),
                full_name=full_name.strip(),
                role=UserRole.PLACEMENT_OFFICER,
                is_active=True,
            )
            db.add(user)
        else:
            if user.role is not UserRole.PLACEMENT_OFFICER:
                raise ValueError(
                    "Configured officer email already belongs to a non-officer account"
                )
            user.full_name = full_name.strip()
            user.hashed_password = hash_password(password)
            user.is_active = True
        await db.commit()


def main() -> None:
    """Read officer credentials from arguments or environment and provision."""

    settings = get_settings()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--email", default=settings.seed_officer_email)
    parser.add_argument("--password", default=settings.seed_officer_password)
    parser.add_argument("--name", default=settings.seed_officer_name)
    args = parser.parse_args()
    if not args.email or not args.password:
        parser.error(
            "provide --email and --password or set SEED_OFFICER_EMAIL and "
            "SEED_OFFICER_PASSWORD"
        )
    try:
        asyncio.run(provision_officer(args.email, args.password, args.name))
    finally:
        asyncio.run(engine.dispose())


if __name__ == "__main__":
    main()
