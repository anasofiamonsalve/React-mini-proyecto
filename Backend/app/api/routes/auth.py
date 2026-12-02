import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models import Client, Role, User
from app.schemas.auth import (
    AuthenticatedUser,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    TokenResponse,
)
from app.core.security import create_access_token, hash_password, verify_password

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar una nueva cuenta de cliente",
)
def register_client(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Registra un cliente, su usuario y la evidencia de consentimiento en una transacción."""
    email = str(payload.email).strip().lower()
    document_number = payload.document_number.strip()

    existing_email = db.query(User.id).filter(func.lower(User.email) == email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con ese correo electrónico.",
        )

    existing_document = (
        db.query(User.id)
        .filter(
            User.document_type == payload.document_type,
            User.document_number == document_number,
        )
        .first()
    )
    if existing_document:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con ese documento.",
        )

    client_role = (
        db.query(Role)
        .filter(Role.name == "Cliente", Role.status == "active")
        .first()
    )
    if client_role is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se encontró el rol Cliente activo. Verifica los datos iniciales de roles en Neon.",
        )

    user = User(
        role_id=client_role.id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        document_type=payload.document_type,
        document_number=document_number,
        address=payload.address.strip(),
        phone=payload.phone.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        status="active",
        data_treatment_accepted=True,
        data_treatment_accepted_at=datetime.now(timezone.utc),
    )

    try:
        db.add(user)
        db.flush()
        db.add(Client(user_id=user.id))
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        logger.info("Conflicto al registrar cliente: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El correo o el documento ya están registrados.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al guardar el nuevo cliente")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No fue posible guardar el registro. Revisa la configuración y la migración de consentimiento.",
        ) from exc

    return MessageResponse(message="Cuenta creada correctamente. Ya puedes iniciar sesión.")


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Iniciar sesión y obtener el rol y los permisos",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    user = (
        db.query(User)
        .options(joinedload(User.role).joinedload(Role.permissions))
        .filter(func.lower(User.email) == email)
        .first()
    )

    # Mismo mensaje para correo inexistente y contraseña incorrecta.
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="El correo o la contraseña son incorrectos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.status != "active" or user.role.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La cuenta está inactiva. Contacta con la pastelería.",
        )

    permission_codes = sorted(permission.code for permission in user.role.permissions)
    token = create_access_token(
        subject=str(user.id),
        role=user.role.name,
        permissions=permission_codes,
        remember_me=payload.remember_me,
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=AuthenticatedUser(
            id=user.id,
            first_name=user.first_name,
            last_name=user.last_name,
            email=user.email,
            status=user.status,
            role=user.role.name,
            permissions=permission_codes,
        ),
    )
