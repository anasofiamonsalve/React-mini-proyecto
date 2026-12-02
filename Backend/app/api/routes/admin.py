import logging
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import get_current_admin
from app.core.security import hash_password
from app.db.session import get_db
from app.models import Category, Client, Employee, Inventory, Product, Role, User
from app.schemas.admin import (
    AdminCategoryCreate,
    AdminProductCreate,
    AdminProductUpdate,
    AdminUserCreate,
    AdminUserUpdate,
)
from app.schemas.auth import normalize_name

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin", tags=["Administración"])


# -----------------------------------------------------------------------------
# USUARIOS
# -----------------------------------------------------------------------------

def _user_query(db: Session):
    return db.query(User).options(
        joinedload(User.role),
        joinedload(User.client_profile),
        joinedload(User.employee_profile),
    )


def _serialize_user(user: User) -> dict:
    employee = user.employee_profile
    return {
        "id": user.id,
        "firstName": user.first_name,
        "lastName": user.last_name,
        "name": f"{user.first_name} {user.last_name}".strip(),
        "documentType": user.document_type,
        "documentNumber": user.document_number,
        "address": user.address,
        "phone": user.phone,
        "email": user.email,
        "role": user.role.name,
        "status": user.status,
        "dataTreatmentAccepted": user.data_treatment_accepted,
        "employeeCode": employee.employee_code if employee else None,
        "position": employee.position if employee else None,
        "hireDate": employee.hire_date.isoformat() if employee and employee.hire_date else None,
        "createdAt": user.created_at.isoformat() if user.created_at else None,
        "updatedAt": user.updated_at.isoformat() if user.updated_at else None,
    }


def _check_unique_user_fields(
    db: Session,
    *,
    email: str,
    document_type: str,
    document_number: str,
    exclude_user_id: int | None = None,
) -> None:
    email_query = db.query(User.id).filter(func.lower(User.email) == email.lower())
    document_query = db.query(User.id).filter(
        User.document_type == document_type,
        User.document_number == document_number,
    )
    if exclude_user_id is not None:
        email_query = email_query.filter(User.id != exclude_user_id)
        document_query = document_query.filter(User.id != exclude_user_id)
    if email_query.first():
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese correo electrónico.")
    if document_query.first():
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese tipo y número de documento.")


def _active_role(db: Session, name: str) -> Role:
    role = db.query(Role).filter(Role.name == name, Role.status == "active").first()
    if role is None:
        raise HTTPException(status_code=400, detail=f"El rol {name} no existe o está inactivo.")
    return role


def _protect_last_admin(
    db: Session,
    target: User,
    acting_admin: User,
    *,
    next_role: str | None,
    next_status: str | None,
) -> None:
    is_leaving_admin = (
        target.role.name == "Administrador"
        and target.status == "active"
        and (next_role not in (None, "Administrador") or next_status == "inactive")
    )
    if not is_leaving_admin:
        return
    if target.id == acting_admin.id:
        raise HTTPException(status_code=409, detail="No puedes desactivar ni cambiar tu propio rol de administrador.")
    other_active_admins = (
        db.query(User.id)
        .join(Role, Role.id == User.role_id)
        .filter(
            Role.name == "Administrador",
            Role.status == "active",
            User.status == "active",
            User.id != target.id,
        )
        .count()
    )
    if other_active_admins == 0:
        raise HTTPException(status_code=409, detail="No puedes retirar el último administrador activo del sistema.")


@router.get("/users", summary="Consultar usuarios registrados en Neon")
def list_users(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    users = _user_query(db).order_by(User.created_at.desc(), User.id.desc()).all()
    return [_serialize_user(user) for user in users]


@router.post("/users", status_code=status.HTTP_201_CREATED, summary="Crear usuario desde administración")
def create_user(
    payload: AdminUserCreate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    email = str(payload.email).strip().lower()
    document_number = payload.document_number.strip()
    _check_unique_user_fields(
        db,
        email=email,
        document_type=payload.document_type,
        document_number=document_number,
    )
    role = _active_role(db, payload.role)

    user = User(
        role_id=role.id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        document_type=payload.document_type,
        document_number=document_number,
        address=payload.address.strip(),
        phone=payload.phone.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        status=payload.status,
        data_treatment_accepted=bool(payload.accept_terms),
        data_treatment_accepted_at=datetime.now(timezone.utc) if payload.accept_terms else None,
    )

    try:
        db.add(user)
        db.flush()
        if payload.role == "Cliente":
            db.add(Client(user_id=user.id))
        elif payload.role == "Empleado":
            employee_code = (payload.employee_code or f"EMP-{user.id:06d}").strip()
            db.add(Employee(
                user_id=user.id,
                employee_code=employee_code,
                position=(payload.position or "").strip(),
                hire_date=payload.hire_date,
                status=payload.status,
            ))
        db.commit()
        created = _user_query(db).filter(User.id == user.id).first()
        return _serialize_user(created)
    except IntegrityError as exc:
        db.rollback()
        logger.info("Conflicto al crear usuario desde administración: %s", exc)
        raise HTTPException(status_code=409, detail="El correo, documento o código de empleado ya está registrado.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al crear usuario desde administración")
        raise HTTPException(status_code=500, detail="No fue posible guardar el usuario en Neon.") from exc


@router.patch("/users/{user_id}", summary="Actualizar usuario desde administración")
def update_user(
    user_id: int,
    payload: AdminUserUpdate,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = _user_query(db).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="No se encontró el usuario solicitado.")

    changes = payload.model_dump(exclude_unset=True)
    next_role_name = changes.get("role") or user.role.name
    next_status = changes.get("status") or user.status
    _protect_last_admin(
        db, user, acting_admin,
        next_role=changes.get("role"),
        next_status=changes.get("status"),
    )

    role = _active_role(db, next_role_name) if "role" in changes else user.role
    new_email = str(changes.get("email", user.email)).strip().lower()
    new_document_type = changes.get("document_type", user.document_type)
    new_document_number = str(changes.get("document_number", user.document_number)).strip()

    if any(key in changes for key in ("email", "document_type", "document_number")):
        _check_unique_user_fields(
            db,
            email=new_email,
            document_type=new_document_type,
            document_number=new_document_number,
            exclude_user_id=user.id,
        )

    if (
        next_role_name == "Cliente"
        and user.client_profile is None
        and changes.get("accept_terms") is not True
        and not user.data_treatment_accepted
    ):
        raise HTTPException(
            status_code=422,
            detail="Para convertir esta cuenta en cliente debes registrar la aceptación del tratamiento de datos.",
        )

    if changes.get("password"):
        normalized_password = normalize_name(changes["password"])
        for full_name in (
            changes.get("first_name", user.first_name),
            changes.get("last_name", user.last_name),
        ):
            for part in normalize_name(full_name).split():
                if len(part) >= 3 and part in normalized_password:
                    raise HTTPException(status_code=422, detail="La contraseña no debe incluir el nombre ni el apellido.")

    employee_code = None
    position = None
    if next_role_name == "Empleado":
        employee = user.employee_profile
        employee_code = changes.get("employee_code") or (employee.employee_code if employee else f"EMP-{user.id:06d}")
        position = changes.get("position") or (employee.position if employee else "")
        if not position.strip():
            raise HTTPException(status_code=422, detail="La posición del empleado es obligatoria.")

    try:
        user.first_name = changes.get("first_name", user.first_name)
        user.last_name = changes.get("last_name", user.last_name)
        user.document_type = new_document_type
        user.document_number = new_document_number
        user.address = changes.get("address", user.address)
        user.phone = changes.get("phone", user.phone)
        user.email = new_email
        user.role_id = role.id
        user.status = next_status

        if changes.get("password"):
            user.password_hash = hash_password(changes["password"])
        if changes.get("accept_terms") is True and not user.data_treatment_accepted:
            user.data_treatment_accepted = True
            user.data_treatment_accepted_at = datetime.now(timezone.utc)

        if next_role_name == "Cliente" and user.client_profile is None:
            db.add(Client(user_id=user.id))

        if next_role_name == "Empleado":
            if user.employee_profile is None:
                db.add(Employee(
                    user_id=user.id,
                    employee_code=employee_code,
                    position=position,
                    hire_date=changes.get("hire_date"),
                    status=next_status,
                ))
            else:
                user.employee_profile.employee_code = employee_code
                user.employee_profile.position = position
                if "hire_date" in changes:
                    user.employee_profile.hire_date = changes["hire_date"]
                user.employee_profile.status = next_status
        elif user.employee_profile is not None:
            # Conserva el perfil laboral y sus referencias; solo sincroniza el estado.
            user.employee_profile.status = next_status

        db.commit()
        updated = _user_query(db).filter(User.id == user.id).first()
        return _serialize_user(updated)
    except IntegrityError as exc:
        db.rollback()
        logger.info("Conflicto al actualizar usuario %s: %s", user_id, exc)
        raise HTTPException(status_code=409, detail="El correo, documento o código de empleado ya está registrado.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al actualizar usuario %s", user_id)
        raise HTTPException(status_code=500, detail="No fue posible actualizar el usuario en Neon.") from exc


@router.delete("/users/{user_id}", summary="Desactivar usuario sin borrar su historial")
def deactivate_user(
    user_id: int,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = _user_query(db).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="No se encontró el usuario solicitado.")
    _protect_last_admin(db, user, acting_admin, next_role=None, next_status="inactive")
    try:
        user.status = "inactive"
        if user.employee_profile is not None:
            user.employee_profile.status = "inactive"
        db.commit()
        return {"message": "Usuario desactivado. Su historial se conservó.", "id": user.id, "status": user.status}
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al desactivar usuario %s", user_id)
        raise HTTPException(status_code=500, detail="No fue posible desactivar el usuario en Neon.") from exc


# -----------------------------------------------------------------------------
# CATEGORÍAS Y PRODUCTOS
# -----------------------------------------------------------------------------

def _serialize_category(category: Category) -> dict:
    return {
        "id": category.id,
        "name": category.name,
        "description": category.description,
        "status": category.status,
    }


def _product_rows(db: Session, product_id: int | None = None):
    # La columna image_key se consulta con SQL porque el catálogo de clientes
    # también la utiliza. Debe existir en products en Neon.
    statement = """
        SELECT
            p.id,
            p.category_id,
            c.name AS category_name,
            p.sku,
            p.name,
            p.description,
            p.price,
            p.image_key,
            p.status,
            COALESCE(i.quantity, 0) AS quantity,
            COALESCE(i.minimum_quantity, 0) AS minimum_quantity,
            COALESCE(i.unit, 'unidad') AS unit,
            p.created_at,
            p.updated_at
        FROM products AS p
        LEFT JOIN categories AS c ON c.id = p.category_id
        LEFT JOIN inventory AS i ON i.product_id = p.id
    """
    params = {}
    if product_id is not None:
        statement += " WHERE p.id = :product_id"
        params["product_id"] = product_id
    statement += " ORDER BY p.created_at DESC, p.id DESC"
    return db.execute(text(statement), params).mappings().all()


def _serialize_product(row) -> dict:
    return {
        "id": row["id"],
        "categoryId": row["category_id"],
        "category": row["category_name"] or "Sin categoría",
        "sku": row["sku"],
        "name": row["name"],
        "description": row["description"] or "",
        "price": float(row["price"] or 0),
        "imageKey": row["image_key"],
        "status": row["status"],
        "quantity": float(row["quantity"] or 0),
        "minimumQuantity": float(row["minimum_quantity"] or 0),
        "unit": row["unit"] or "unidad",
        "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
        "updatedAt": row["updated_at"].isoformat() if row["updated_at"] else None,
    }


def _validate_category(db: Session, category_id: int | None) -> None:
    if category_id is None:
        return
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.status == "active",
    ).first()
    if category is None:
        raise HTTPException(status_code=422, detail="La categoría seleccionada no existe o está inactiva.")


def _save_inventory(
    db: Session,
    product_id: int,
    *,
    quantity=None,
    minimum_quantity=None,
    unit=None,
) -> None:
    inventory = db.query(Inventory).filter(Inventory.product_id == product_id).first()
    if inventory is None:
        db.add(Inventory(
            product_id=product_id,
            quantity=quantity if quantity is not None else Decimal("0"),
            minimum_quantity=minimum_quantity if minimum_quantity is not None else Decimal("0"),
            unit=unit or "unidad",
        ))
        return
    if quantity is not None:
        inventory.quantity = quantity
    if minimum_quantity is not None:
        inventory.minimum_quantity = minimum_quantity
    if unit is not None:
        inventory.unit = unit


@router.get("/categories", summary="Consultar categorías para el formulario de productos")
def list_categories(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    categories = db.query(Category).filter(
        Category.status == "active"
    ).order_by(Category.name.asc()).all()
    return [_serialize_category(category) for category in categories]


@router.post("/categories", status_code=status.HTTP_201_CREATED, summary="Crear categoría de producto")
def create_category(
    payload: AdminCategoryCreate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    category = Category(name=payload.name.strip(), description=payload.description, status="active")
    try:
        db.add(category)
        db.commit()
        db.refresh(category)
        return _serialize_category(category)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ya existe una categoría con ese nombre.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo crear la categoría")
        raise HTTPException(status_code=500, detail="No fue posible guardar la categoría en Neon.") from exc


@router.get("/products", summary="Consultar productos almacenados en Neon")
def list_products(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return [_serialize_product(row) for row in _product_rows(db)]


@router.post("/products", status_code=status.HTTP_201_CREATED, summary="Crear producto en Neon")
def create_product(
    payload: AdminProductCreate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    _validate_category(db, payload.category_id)
    product = Product(
        category_id=payload.category_id,
        sku=payload.sku.strip() if payload.sku and payload.sku.strip() else None,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        price=payload.price,
        status=payload.status,
    )
    try:
        db.add(product)
        db.flush()
        db.execute(
            text("UPDATE products SET image_key = :image_key WHERE id = :product_id"),
            {"image_key": payload.image_key, "product_id": product.id},
        )
        _save_inventory(
            db,
            product.id,
            quantity=payload.quantity,
            minimum_quantity=payload.minimum_quantity,
            unit=payload.unit,
        )
        db.commit()
        row = next(iter(_product_rows(db, product.id)), None)
        if row is None:
            raise HTTPException(status_code=500, detail="El producto se guardó, pero no se pudo volver a consultar.")
        return _serialize_product(row)
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="El SKU ya está registrado o existe un conflicto de datos.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo crear el producto")
        raise HTTPException(status_code=500, detail="No fue posible guardar el producto en Neon.") from exc


@router.patch("/products/{product_id}", summary="Actualizar producto en Neon")
def update_product(
    product_id: int,
    payload: AdminProductUpdate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if product is None:
        raise HTTPException(status_code=404, detail="No se encontró el producto solicitado.")

    changes = payload.model_dump(exclude_unset=True)
    if "category_id" in changes:
        _validate_category(db, changes["category_id"])

    try:
        for field in ("name", "sku", "description", "price", "category_id", "status"):
            if field in changes:
                value = changes[field]
                if field == "name" and value is not None:
                    value = value.strip()
                if field == "sku" and value is not None:
                    value = value.strip() or None
                if field == "description" and value is not None:
                    value = value.strip() or None
                setattr(product, field, value)

        if "image_key" in changes:
            db.execute(
                text("UPDATE products SET image_key = :image_key WHERE id = :product_id"),
                {"image_key": changes["image_key"], "product_id": product_id},
            )

        _save_inventory(
            db,
            product_id,
            quantity=changes.get("quantity"),
            minimum_quantity=changes.get("minimum_quantity"),
            unit=changes.get("unit"),
        )
        db.commit()
        row = next(iter(_product_rows(db, product_id)), None)
        if row is None:
            raise HTTPException(status_code=500, detail="El producto se actualizó, pero no se pudo volver a consultar.")
        return _serialize_product(row)
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="El SKU indicado ya está asignado a otro producto.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo actualizar el producto %s", product_id)
        raise HTTPException(status_code=500, detail="No fue posible actualizar el producto en Neon.") from exc


@router.delete("/products/{product_id}", summary="Desactivar producto sin borrar su historial")
def deactivate_product(
    product_id: int,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if product is None:
        raise HTTPException(status_code=404, detail="No se encontró el producto solicitado.")
    try:
        product.status = "inactive"
        db.commit()
        return {
            "message": "Producto desactivado. Su historial de pedidos e inventario se conservó.",
            "id": product.id,
            "status": product.status,
        }
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo desactivar el producto %s", product_id)
        raise HTTPException(status_code=500, detail="No fue posible desactivar el producto en Neon.") from exc
