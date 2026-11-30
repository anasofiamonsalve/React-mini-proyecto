import logging

from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_engine

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Estado del servicio"])


@router.get("/health", summary="Comprobar que FastAPI está activo")
def health_check():
    return {"status": "ok", "message": "Backend de Dulce Encanto activo."}


@router.get("/health/database", summary="Comprobar conexión con Neon")
def database_health_check():
    try:
        with get_engine().connect() as connection:
            info = connection.execute(text(
                "SELECT current_database() AS database_name, current_schema() AS schema_name"
            )).mappings().one()
            tables = connection.execute(text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' "
                "ORDER BY table_name"
            )).scalars().all()
            roles = connection.execute(text("SELECT name FROM roles ORDER BY name")).scalars().all()
        return {
            "status": "connected",
            "message": "Conexión correcta con PostgreSQL en Neon.",
            "database": info["database_name"],
            "schema": info["schema_name"],
            "table_count": len(tables),
            "tables": tables,
            "roles": roles,
        }
    except (SQLAlchemyError, ValueError) as exc:
        logger.warning("Error al consultar Neon: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=("No fue posible consultar Neon. Revisa DATABASE_URL en Backend/.env "
                    "y confirma que el esquema SQL está creado."),
        ) from exc
