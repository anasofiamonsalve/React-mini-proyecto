from collections.abc import Generator
from functools import lru_cache

from sqlalchemy.orm import Session, sessionmaker

from app.db.database import get_engine


@lru_cache(maxsize=1)
def get_session_factory():
    """Crea una fábrica de sesiones reutilizable para las solicitudes FastAPI."""
    return sessionmaker(
        bind=get_engine(),
        class_=Session,
        autoflush=False,
        expire_on_commit=False,
    )


def get_db() -> Generator[Session, None, None]:
    """Entrega una sesión por solicitud y la cierra al terminar."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
