
import logging
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import get_current_admin
from app.core.security import hash_password
from app.db.session import get_db
from app.models import (
    Category, Client, Employee, Inventory, Permission,
    Product, Role, User,
)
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
# FUNCIONES AUXILIARES
# -----------------------------------------------------------------------------

ORDER_STATUSES = {
    "pending", "confirmed", "preparing",
    "ready", "delivered", "cancelled",
}

PAYMENT_TYPES = {"deposit", "balance", "other"}
PAYMENT_METHODS = {"efectivo", "transferencia", "nequi", "daviplata", "otro"}


def _money(value) -> Decimal:
    try:
        amount = Decimal(str(value if value is not None else 0))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise HTTPException(status_code=422, detail="El valor monetario no es válido.") from exc

    if not amount.is_finite():
        raise HTTPException(status_code=422, detail="El valor monetario no es válido.")

    return amount.quantize(Decimal("0.01"))


def _payment_summary(db: Session, order_id: int) -> dict:
    order = db.execute(
        text("""
            SELECT total, quote_status, deposit_amount, deposit_percent
            FROM orders
            WHERE id = :order_id
        """),
        {"order_id": order_id},
    ).mappings().first()

    if order is None:
        raise HTTPException(status_code=404, detail="No se encontró el pedido.")

    payments = db.execute(
        text("""
            SELECT
                COALESCE(SUM(amount) FILTER (WHERE status = 'confirmed'), 0) AS total_paid,
                COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0) AS pending_total,
                COUNT(*) AS payment_count,
                COUNT(*) FILTER (WHERE status = 'pending') AS pending_count
            FROM order_payments
            WHERE order_id = :order_id
        """),
        {"order_id": order_id},
    ).mappings().first()

    total = _money(order["total"])
    deposit = _money(order["deposit_amount"])
    paid = _money(payments["total_paid"])
    pending = _money(payments["pending_total"])
    balance = max(Decimal("0.00"), total - paid)

    return {
        "total": float(total),
        "quoteStatus": order["quote_status"],
        "depositPercent": float(order["deposit_percent"] or 50),
        "depositAmount": float(deposit),
        "totalPaid": float(paid),
        "pendingTotal": float(pending),
        "pendingPaymentCount": int(payments["pending_count"] or 0),
        "balance": float(balance),
        "paymentCount": int(payments["payment_count"] or 0),
        "depositCovered": order["quote_status"] == "sent" and paid >= deposit,
        "fullyPaid": total > 0 and paid >= total,
    }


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
        logger.info("Conflicto al crear usuario: %s", exc)
        raise HTTPException(status_code=409, detail="El correo, documento o código de empleado ya está registrado.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al crear usuario")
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


@router.delete("/users/{user_id}", summary="Eliminar usuario o desactivarlo si tiene historial")
def delete_or_deactivate_user(
    user_id: int,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = _user_query(db).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(status_code=404, detail="No se encontró el usuario solicitado.")

    _protect_last_admin(db, user, acting_admin, next_role=None, next_status="inactive")

    try:
        references = db.execute(text("""
            SELECT
                (SELECT COUNT(*) FROM orders o JOIN clients c ON c.id = o.client_id WHERE c.user_id = :uid)
              + (SELECT COUNT(*) FROM orders WHERE created_by = :uid)
              + (SELECT COUNT(*) FROM inventory_movements WHERE user_id = :uid) AS total
        """), {"uid": user_id}).scalar_one()

        if references:
            user.status = "inactive"
            if user.employee_profile is not None:
                user.employee_profile.status = "inactive"

            db.commit()
            return {
                "id": user_id,
                "status": "inactive",
                "deleted": False,
                "message": "La cuenta fue desactivada porque tiene pedidos o movimientos asociados. Su historial se conservó.",
            }

        if user.client_profile is not None:
            db.delete(user.client_profile)

        if user.employee_profile is not None:
            db.delete(user.employee_profile)

        db.flush()
        db.delete(user)
        db.commit()

        return {
            "id": user_id,
            "status": "deleted",
            "deleted": True,
            "message": "El usuario fue eliminado definitivamente de la base de datos.",
        }

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="No se puede eliminar definitivamente esta cuenta porque existen otros registros relacionados.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al eliminar usuario %s", user_id)
        raise HTTPException(status_code=500, detail="No fue posible procesar la eliminación del usuario en Neon.") from exc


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


@router.get("/categories", summary="Consultar categorías")
def list_categories(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    categories = db.query(Category).filter(
        Category.status == "active"
    ).order_by(Category.name.asc()).all()

    return [_serialize_category(category) for category in categories]


@router.post("/categories", status_code=status.HTTP_201_CREATED, summary="Crear categoría")
def create_category(
    payload: AdminCategoryCreate,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    category = Category(
        name=payload.name.strip(),
        description=payload.description,
        status="active",
    )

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


@router.get("/products", summary="Consultar productos")
def list_products(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return [_serialize_product(row) for row in _product_rows(db)]


@router.post("/products", status_code=status.HTTP_201_CREATED, summary="Crear producto")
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


@router.patch("/products/{product_id}", summary="Actualizar producto")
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


@router.delete("/products/{product_id}", summary="Eliminar o desactivar producto")
def delete_or_deactivate_product(
    product_id: int,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()

    if product is None:
        raise HTTPException(status_code=404, detail="No se encontró el producto solicitado.")

    try:
        references = db.execute(text("""
            SELECT
                (SELECT COUNT(*) FROM order_items WHERE product_id = :pid)
              + (SELECT COUNT(*) FROM inventory_movements WHERE product_id = :pid) AS total
        """), {"pid": product_id}).scalar_one()

        if references:
            product.status = "inactive"
            db.commit()

            return {
                "id": product_id,
                "status": "inactive",
                "deleted": False,
                "message": "El producto fue desactivado porque tiene pedidos o movimientos asociados.",
            }

        db.execute(text("DELETE FROM inventory WHERE product_id = :pid"), {"pid": product_id})
        db.delete(product)
        db.commit()

        return {
            "id": product_id,
            "status": "deleted",
            "deleted": True,
            "message": "El producto y su inventario fueron eliminados definitivamente.",
        }

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="El producto tiene otros registros relacionados y no puede borrarse definitivamente.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo eliminar el producto %s", product_id)
        raise HTTPException(status_code=500, detail="No fue posible procesar la eliminación del producto en Neon.") from exc


# -----------------------------------------------------------------------------
# PEDIDOS Y COTIZACIONES
# -----------------------------------------------------------------------------

@router.get("/orders", summary="Consultar pedidos, cotizaciones y pagos")
def list_orders(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        rows = db.execute(text("""
            SELECT
                o.id,
                o.order_number,
                o.status,
                o.ordered_at,
                o.expected_at,
                o.total,
                o.notes,
                o.quote_status,
                o.deposit_percent,
                o.deposit_amount,
                o.quote_notes,
                u.first_name,
                u.last_name,
                u.email,
                u.phone,
                COALESCE(pay.total_paid, 0) AS total_paid,
                COALESCE(pay.pending_total, 0) AS pending_total,
                COALESCE(pay.payment_count, 0) AS payment_count,
                COALESCE(pay.pending_payments, '[]'::json) AS pending_payments
            FROM orders AS o
            JOIN clients AS c ON c.id = o.client_id
            JOIN users AS u ON u.id = c.user_id
            LEFT JOIN (
                SELECT
                    order_id,
                    SUM(amount) FILTER (WHERE status = 'confirmed') AS total_paid,
                    SUM(amount) FILTER (WHERE status = 'pending') AS pending_total,
                    COUNT(*) AS payment_count,
                    COALESCE(
                        json_agg(json_build_object(
                            'id', id,
                            'amount', amount,
                            'paymentType', payment_type,
                            'paymentMethod', payment_method,
                            'reference', reference,
                            'notes', NULL,
                            'status', status,
                            'createdAt', created_at
                        ) ORDER BY created_at DESC, id DESC)
                        FILTER (WHERE status = 'pending'),
                        '[]'::json
                    ) AS pending_payments
                FROM order_payments
                GROUP BY order_id
            ) AS pay ON pay.order_id = o.id
            ORDER BY o.ordered_at DESC NULLS LAST, o.id DESC
        """)).mappings().all()

        result = []

        for row in rows:
            order_id = row["id"]

            item_rows = db.execute(text("""
                SELECT p.name, oi.quantity, oi.unit_price, oi.subtotal
                FROM order_items AS oi
                JOIN products AS p ON p.id = oi.product_id
                WHERE oi.order_id = :order_id
                ORDER BY oi.id
            """), {"order_id": order_id}).mappings().all()

            service_rows = db.execute(text("""
                SELECT s.name, os.quantity, os.unit_price, os.subtotal
                FROM order_services AS os
                JOIN services AS s ON s.id = os.service_id
                WHERE os.order_id = :order_id
                ORDER BY os.id
            """), {"order_id": order_id}).mappings().all()

            total = _money(row["total"])
            paid = _money(row["total_paid"])
            pending_total = _money(row["pending_total"])
            deposit = _money(row["deposit_amount"])

            result.append({
                "id": order_id,
                "orderNumber": row["order_number"],
                "clientName": f'{row["first_name"] or ""} {row["last_name"] or ""}'.strip(),
                "clientEmail": row["email"],
                "clientPhone": row["phone"],
                "status": row["status"],
                "orderedAt": row["ordered_at"].isoformat() if row["ordered_at"] else None,
                "expectedAt": row["expected_at"].isoformat() if row["expected_at"] else None,
                "total": float(total),
                "notes": row["notes"] or "",
                "quoteStatus": row["quote_status"],
                "depositPercent": float(row["deposit_percent"] or 50),
                "depositAmount": float(deposit),
                "quoteNotes": row["quote_notes"] or "",
                "totalPaid": float(paid),
                "pendingTotal": float(pending_total),
                "pendingPaymentCount": len(row["pending_payments"] or []),
                "pendingPayments": row["pending_payments"] or [],
                "balance": float(max(Decimal("0.00"), total - paid)),
                "paymentCount": int(row["payment_count"] or 0),
                "depositCovered": row["quote_status"] == "sent" and paid >= deposit,
                "fullyPaid": total > 0 and paid >= total,
                "items": [
                    {
                        "name": item["name"],
                        "quantity": float(item["quantity"] or 0),
                        "unitPrice": float(item["unit_price"] or 0),
                        "subtotal": float(item["subtotal"] or 0),
                    }
                    for item in item_rows
                ],
                "services": [
                    {
                        "name": service["name"],
                        "quantity": float(service["quantity"] or 0),
                        "unitPrice": float(service["unit_price"] or 0),
                        "subtotal": float(service["subtotal"] or 0),
                    }
                    for service in service_rows
                ],
            })

        return result

    except SQLAlchemyError as exc:
        logger.exception("No se pudieron consultar los pedidos")
        raise HTTPException(status_code=500, detail="No fue posible consultar los pedidos en Neon.") from exc


@router.patch("/orders/{order_id}/quote", summary="Registrar o actualizar cotización")
def update_order_quote(
    order_id: int,
    payload: dict,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    total = _money(payload.get("total"))

    if total <= 0:
        raise HTTPException(status_code=422, detail="El precio total debe ser mayor que cero.")

    try:
        deposit_percent = Decimal(str(payload.get("deposit_percent", payload.get("depositPercent", 50))))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="El porcentaje del abono no es válido.") from exc

    if not deposit_percent.is_finite() or not (0 < deposit_percent <= 100):
        raise HTTPException(status_code=422, detail="El porcentaje del abono debe estar entre 0 y 100.")

    deposit_percent = deposit_percent.quantize(Decimal("0.01"))

    supplied_deposit = payload.get("deposit_amount", payload.get("depositAmount"))

    if supplied_deposit is None:
        deposit_amount = (total * deposit_percent / Decimal("100")).quantize(Decimal("0.01"))
    else:
        deposit_amount = _money(supplied_deposit)

    if deposit_amount <= 0 or deposit_amount > total:
        raise HTTPException(status_code=422, detail="El abono debe ser mayor que cero y no superar el total.")

    quote_notes = str(payload.get("quote_notes", payload.get("quoteNotes", "")) or "").strip()

    if len(quote_notes) > 2000:
        raise HTTPException(status_code=422, detail="Las notas de cotización no pueden superar 2000 caracteres.")

    try:
        order = db.execute(
            text("SELECT id, status FROM orders WHERE id = :id FOR UPDATE"),
            {"id": order_id},
        ).mappings().first()

        if order is None:
            raise HTTPException(status_code=404, detail="No se encontró el pedido.")

        if order["status"] == "cancelled":
            raise HTTPException(status_code=409, detail="No se puede cotizar un pedido cancelado.")

        summary = _payment_summary(db, order_id)
        if _money(summary["totalPaid"]) > total:
            raise HTTPException(
                status_code=409,
                detail="El nuevo total no puede ser inferior al dinero que ya se ha recibido.",
            )

        if _money(summary["totalPaid"]) > deposit_amount:
            raise HTTPException(
                status_code=409,
                detail="El abono requerido no puede ser inferior al dinero que ya se ha recibido.",
            )

        db.execute(text("""
            UPDATE orders
            SET total = :total,
                quote_status = 'sent',
                deposit_percent = :deposit_percent,
                deposit_amount = :deposit_amount,
                quote_notes = :quote_notes
            WHERE id = :order_id
        """), {
            "total": total,
            "deposit_percent": deposit_percent,
            "deposit_amount": deposit_amount,
            "quote_notes": quote_notes or None,
            "order_id": order_id,
        })

        db.commit()

        summary = _payment_summary(db, order_id)
        return {
            "id": order_id,
            **summary,
            "quoteNotes": quote_notes,
            "message": "La cotización fue guardada correctamente.",
        }

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo guardar la cotización del pedido %s", order_id)
        raise HTTPException(status_code=500, detail="No fue posible guardar la cotización en Neon.") from exc


@router.get("/orders/{order_id}/payments", summary="Consultar historial de pagos")
def list_order_payments(
    order_id: int,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        if not db.execute(
            text("SELECT id FROM orders WHERE id = :id"),
            {"id": order_id},
        ).first():
            raise HTTPException(status_code=404, detail="No se encontró el pedido.")

        rows = db.execute(text("""
            SELECT
                p.id,
                p.amount,
                p.payment_type,
                p.payment_method,
                p.reference,
                p.notes,
                p.status,
                p.created_at,
                CONCAT_WS(' ', u.first_name, u.last_name) AS received_by_name
            FROM order_payments AS p
            LEFT JOIN users AS u ON u.id = p.received_by
            WHERE p.order_id = :order_id
            ORDER BY p.created_at DESC, p.id DESC
        """), {"order_id": order_id}).mappings().all()

        return {
            "orderId": order_id,
            **_payment_summary(db, order_id),
            "payments": [
                {
                    "id": row["id"],
                    "amount": float(row["amount"]),
                    "paymentType": row["payment_type"],
                    "paymentMethod": row["payment_method"],
                    "reference": row["reference"] or "",
                    "notes": row["notes"] or "",
                    "status": row["status"],
                    "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
                    "receivedBy": row["received_by_name"] or "Administrador",
                }
                for row in rows
            ],
        }

    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.exception("No se pudo consultar el historial del pedido %s", order_id)
        raise HTTPException(status_code=500, detail="No fue posible consultar el historial de pagos en Neon.") from exc


@router.post(
    "/orders/{order_id}/payments",
    status_code=status.HTTP_201_CREATED,
    summary="Registrar abono o pago manual",
)
def create_order_payment(
    order_id: int,
    payload: dict,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    amount = _money(payload.get("amount"))

    if amount <= 0:
        raise HTTPException(status_code=422, detail="El valor del pago debe ser mayor que cero.")

    payment_type = str(payload.get("payment_type", payload.get("paymentType", "deposit"))).strip().lower()
    payment_method = str(payload.get("payment_method", payload.get("paymentMethod", ""))).strip().lower()

    if payment_type not in PAYMENT_TYPES:
        raise HTTPException(status_code=422, detail="El tipo de pago no es válido.")

    if payment_method not in PAYMENT_METHODS:
        raise HTTPException(
            status_code=422,
            detail="El método debe ser efectivo, transferencia, Nequi, Daviplata u otro.",
        )

    reference = str(payload.get("reference") or "").strip() or None
    notes = str(payload.get("notes") or "").strip() or None

    if reference and len(reference) > 120:
        raise HTTPException(status_code=422, detail="La referencia no puede superar 120 caracteres.")

    if notes and len(notes) > 2000:
        raise HTTPException(status_code=422, detail="Las notas no pueden superar 2000 caracteres.")

    try:
        order = db.execute(
            text("""
                SELECT id, status, total, quote_status, deposit_amount
                FROM orders
                WHERE id = :id
                FOR UPDATE
            """),
            {"id": order_id},
        ).mappings().first()

        if order is None:
            raise HTTPException(status_code=404, detail="No se encontró el pedido.")

        if order["status"] == "cancelled":
            raise HTTPException(status_code=409, detail="No se pueden registrar pagos en un pedido cancelado.")

        if order["quote_status"] != "sent":
            raise HTTPException(
                status_code=409,
                detail="Primero debes registrar y enviar la cotización del pedido.",
            )

        summary = _payment_summary(db, order_id)
        balance = _money(summary["balance"])

        if amount > balance:
            raise HTTPException(
                status_code=409,
                detail=f"El pago supera el saldo pendiente de ${balance}.",
            )

        if payment_type == "deposit":
            if _money(summary["totalPaid"]) >= _money(summary["total"]):
                raise HTTPException(status_code=409, detail="El pedido ya está pagado completamente.")

        db.execute(text("""
            INSERT INTO order_payments (
                order_id,
                amount,
                payment_type,
                payment_method,
                reference,
                notes,
                received_by,
                status
            )
            VALUES (
                :order_id,
                :amount,
                :payment_type,
                :payment_method,
                :reference,
                :notes,
                :received_by,
                'confirmed'
            )
        """), {
            "order_id": order_id,
            "amount": amount,
            "payment_type": payment_type,
            "payment_method": payment_method,
            "reference": reference,
            "notes": notes,
            "received_by": acting_admin.id,
        })

        db.commit()

        summary = _payment_summary(db, order_id)

        return {
            "orderId": order_id,
            **summary,
            "message": "El pago fue registrado correctamente.",
        }

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        logger.exception("Conflicto al registrar pago del pedido %s", order_id)
        raise HTTPException(status_code=409, detail="No fue posible registrar el pago por un conflicto de datos.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo registrar el pago del pedido %s", order_id)
        raise HTTPException(status_code=500, detail="No fue posible registrar el pago en Neon.") from exc


@router.patch(
    "/orders/{order_id}/payments/{payment_id}/status",
    summary="Confirmar o rechazar un pago reportado por el cliente",
)
def review_order_payment(
    order_id: int,
    payment_id: int,
    payload: dict,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    new_status = str(payload.get("status", "")).strip().lower()
    if new_status not in {"confirmed", "rejected"}:
        raise HTTPException(status_code=422, detail="El estado debe ser confirmed o rejected.")

    try:
        order = db.execute(
            text("SELECT id, total, quote_status FROM orders WHERE id = :id FOR UPDATE"),
            {"id": order_id},
        ).mappings().first()
        if order is None:
            raise HTTPException(status_code=404, detail="No se encontró el pedido.")

        payment = db.execute(
            text("""
                SELECT id, amount, status
                FROM order_payments
                WHERE id = :payment_id AND order_id = :order_id
                FOR UPDATE
            """),
            {"payment_id": payment_id, "order_id": order_id},
        ).mappings().first()
        if payment is None:
            raise HTTPException(status_code=404, detail="No se encontró el pago de este pedido.")
        if payment["status"] != "pending":
            raise HTTPException(status_code=409, detail="Este pago ya fue revisado y no se puede modificar nuevamente.")

        if new_status == "confirmed":
            summary = _payment_summary(db, order_id)
            amount = _money(payment["amount"])
            if amount > _money(summary["balance"]):
                raise HTTPException(status_code=409, detail="Al confirmar este pago se superaría el total cotizado.")
            db.execute(text("""
                UPDATE order_payments
                SET status = 'confirmed', received_by = :admin_id
                WHERE id = :payment_id AND order_id = :order_id
            """), {"admin_id": acting_admin.id, "payment_id": payment_id, "order_id": order_id})
        else:
            db.execute(text("""
                UPDATE order_payments
                SET status = 'rejected'
                WHERE id = :payment_id AND order_id = :order_id
            """), {"payment_id": payment_id, "order_id": order_id})

        db.commit()
        return {
            "orderId": order_id,
            "paymentId": payment_id,
            "status": new_status,
            **_payment_summary(db, order_id),
            "message": "Pago confirmado correctamente." if new_status == "confirmed" else "Pago rechazado correctamente.",
        }
    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo revisar el pago %s del pedido %s", payment_id, order_id)
        raise HTTPException(status_code=500, detail="No fue posible actualizar el estado del pago en Neon.") from exc


@router.delete(
    "/orders/{order_id}",
    summary="Eliminar un pedido",
)
def delete_order(
    order_id: int,
    admin=Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        # Verificar que el pedido exista.
        order = db.execute(
            text(
                """
                SELECT id, order_number
                FROM orders
                WHERE id = :order_id
                FOR UPDATE
                """
            ),
            {"order_id": order_id},
        ).mappings().first()

        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El pedido no existe.",
            )

        # Verificar pagos en la tabla antigua.
        old_payments = db.execute(
            text(
                """
                SELECT COUNT(*)
                FROM payments
                WHERE order_id = :order_id
                """
            ),
            {"order_id": order_id},
        ).scalar() or 0

        # Verificar pagos en la tabla actual.
        new_payments = db.execute(
            text(
                """
                SELECT COUNT(*)
                FROM order_payments
                WHERE order_id = :order_id
                """
            ),
            {"order_id": order_id},
        ).scalar() or 0

        if old_payments > 0 or new_payments > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "No se puede eliminar este pedido porque tiene "
                    "pagos o abonos registrados. Conserva el historial "
                    "financiero y cambia el estado del pedido a cancelado."
                ),
            )

        # Eliminar primero los productos asociados.
        db.execute(
            text(
                """
                DELETE FROM order_items
                WHERE order_id = :order_id
                """
            ),
            {"order_id": order_id},
        )

        # Eliminar el pedido.
        db.execute(
            text(
                """
                DELETE FROM orders
                WHERE id = :order_id
                """
            ),
            {"order_id": order_id},
        )

        db.commit()

        return {
            "message": "Pedido eliminado correctamente.",
            "orderId": order_id,
        }

    except HTTPException:
        db.rollback()
        raise

    except SQLAlchemyError as exc:
        db.rollback()

        logger.exception(
            "No se pudo eliminar el pedido %s",
            order_id,
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ocurrió un error al eliminar el pedido.",
        ) from exc


@router.patch("/orders/{order_id}/status", summary="Actualizar estado del pedido")
def update_order_status(
    order_id: int,
    payload: dict,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    new_status = str(payload.get("status") or "").strip().lower()

    if new_status not in ORDER_STATUSES:
        raise HTTPException(status_code=422, detail="El estado indicado no es válido.")

    try:
        order = db.execute(
            text("""
                SELECT id, status, total, quote_status, deposit_amount
                FROM orders
                WHERE id = :order_id
                FOR UPDATE
            """),
            {"order_id": order_id},
        ).mappings().first()

        if order is None:
            raise HTTPException(status_code=404, detail="No se encontró el pedido solicitado.")

        if new_status in {"preparing", "ready", "delivered"}:
            summary = _payment_summary(db, order_id)

            if order["quote_status"] != "sent":
                raise HTTPException(
                    status_code=409,
                    detail="Primero debes registrar y enviar la cotización del pedido.",
                )

            # La preparación solo puede comenzar cuando el 100 % de la
            # cotización esté cubierto por pagos confirmados por el administrador.
            if not summary["fullyPaid"]:
                raise HTTPException(
                    status_code=409,
                    detail=f"No puedes avanzar el pedido. Falta pagar {summary['balance']:.2f} para completar la cotización.",
                )

        updated = db.execute(
            text("""
                UPDATE orders
                SET status = :status
                WHERE id = :order_id
                RETURNING id, status
            """),
            {"status": new_status, "order_id": order_id},
        ).mappings().first()

        db.commit()

        return {
            "id": updated["id"],
            "status": updated["status"],
            "message": "Estado del pedido actualizado correctamente.",
        }

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo actualizar el pedido %s", order_id)
        raise HTTPException(status_code=500, detail="No fue posible actualizar el pedido en Neon.") from exc


# -----------------------------------------------------------------------------
# INVENTARIO Y MOVIMIENTOS
# -----------------------------------------------------------------------------

@router.get("/inventory", summary="Consultar existencias de productos")
def list_inventory(
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        rows = db.execute(text("""
            SELECT
                p.id AS product_id,
                p.name AS product_name,
                p.sku,
                p.status AS product_status,
                c.name AS category_name,
                COALESCE(i.quantity, 0) AS quantity,
                COALESCE(i.minimum_quantity, 0) AS minimum_quantity,
                COALESCE(i.unit, 'unidad') AS unit,
                i.updated_at AS updated_at
            FROM products AS p
            LEFT JOIN categories AS c ON c.id = p.category_id
            LEFT JOIN inventory AS i ON i.product_id = p.id
            ORDER BY p.name ASC, p.id ASC
        """)).mappings().all()

        result = []

        for row in rows:
            quantity = Decimal(str(row["quantity"] or 0))
            minimum = Decimal(str(row["minimum_quantity"] or 0))

            result.append({
                "productId": row["product_id"],
                "productName": row["product_name"],
                "sku": row["sku"],
                "productStatus": row["product_status"],
                "category": row["category_name"] or "Sin categoría",
                "quantity": float(quantity),
                "minimumQuantity": float(minimum),
                "unit": row["unit"] or "unidad",
                "lowStock": quantity <= minimum,
                "updatedAt": row["updated_at"].isoformat() if row["updated_at"] else None,
            })

        return result

    except SQLAlchemyError as exc:
        logger.exception("No se pudo consultar el inventario")
        raise HTTPException(status_code=500, detail="No fue posible consultar el inventario en Neon.") from exc


@router.post("/inventory/movements", status_code=status.HTTP_201_CREATED, summary="Registrar movimiento de inventario")
def create_inventory_movement(
    payload: dict,
    acting_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        product_id = int(payload.get("product_id"))
        movement_type = str(payload.get("movement_type", "")).strip().lower()
        quantity = Decimal(str(payload.get("quantity", "")))
    except (TypeError, ValueError, ArithmeticError) as exc:
        raise HTTPException(status_code=422, detail="El producto y la cantidad deben ser válidos.") from exc

    if movement_type not in {"entry", "exit", "adjustment"}:
        raise HTTPException(status_code=422, detail="El tipo de movimiento debe ser entrada, salida o ajuste.")

    if not quantity.is_finite() or quantity <= 0:
        raise HTTPException(status_code=422, detail="La cantidad debe ser mayor que cero.")

    reason = payload.get("reason")

    if reason is not None:
        reason = str(reason).strip() or None
        if reason and len(reason) > 255:
            raise HTTPException(status_code=422, detail="El motivo no puede superar 255 caracteres.")

    product = db.query(Product).filter(Product.id == product_id).first()

    if product is None:
        raise HTTPException(status_code=404, detail="No se encontró el producto seleccionado.")

    try:
        inventory_row = db.execute(text("""
            SELECT id, quantity, minimum_quantity, unit
            FROM inventory
            WHERE product_id = :product_id
            FOR UPDATE
        """), {"product_id": product_id}).mappings().first()

        current_quantity = Decimal(str(inventory_row["quantity"] or 0)) if inventory_row else Decimal("0")

        if movement_type == "entry":
            next_quantity = current_quantity + quantity
        elif movement_type == "exit":
            if quantity > current_quantity:
                raise HTTPException(status_code=409, detail=f"No hay existencias suficientes. Stock actual: {current_quantity}.")
            next_quantity = current_quantity - quantity
        else:
            next_quantity = quantity

        if inventory_row is None:
            db.execute(text("""
                INSERT INTO inventory (product_id, quantity, minimum_quantity, unit)
                VALUES (:product_id, :quantity, 0, 'unidad')
            """), {"product_id": product_id, "quantity": next_quantity})
        else:
            db.execute(text("""
                UPDATE inventory
                SET quantity = :quantity
                WHERE product_id = :product_id
            """), {"product_id": product_id, "quantity": next_quantity})

        db.execute(text("""
            INSERT INTO inventory_movements
                (product_id, user_id, movement_type, quantity, reason)
            VALUES
                (:product_id, :user_id, :movement_type, :quantity, :reason)
        """), {
            "product_id": product_id,
            "user_id": acting_admin.id,
            "movement_type": movement_type,
            "quantity": quantity,
            "reason": reason,
        })

        db.commit()

        return {
            "productId": product_id,
            "movementType": movement_type,
            "previousQuantity": float(current_quantity),
            "quantity": float(next_quantity),
            "message": f"Movimiento registrado. Existencias actualizadas: {next_quantity}.",
        }

    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        logger.exception("Conflicto al registrar movimiento de inventario")
        raise HTTPException(status_code=409, detail="No se pudo registrar el movimiento por un conflicto de integridad.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("No se pudo registrar movimiento de inventario")
        raise HTTPException(status_code=500, detail="No fue posible guardar el movimiento de inventario en Neon.") from exc


# -----------------------------------------------------------------------------
# REPORTES ADMINISTRATIVOS
# -----------------------------------------------------------------------------

@router.get("/reports", summary="Consultar reportes de ventas, pedidos e inventario")
def get_admin_reports(
    start_date: date | None = None,
    end_date: date | None = None,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=422, detail="La fecha inicial no puede ser posterior a la fecha final.")

    try:
        params = {}
        order_conditions = []
        movement_conditions = []
        payment_conditions = []

        if start_date is not None:
            params["start_date"] = start_date
            order_conditions.append("DATE(o.ordered_at) >= :start_date")
            movement_conditions.append("DATE(m.created_at) >= :start_date")
            payment_conditions.append("DATE(p.created_at) >= :start_date")

        if end_date is not None:
            params["end_date"] = end_date
            order_conditions.append("DATE(o.ordered_at) <= :end_date")
            movement_conditions.append("DATE(m.created_at) <= :end_date")
            payment_conditions.append("DATE(p.created_at) <= :end_date")

        date_filter = " AND ".join(order_conditions) if order_conditions else "TRUE"
        movement_filter = " AND ".join(movement_conditions) if movement_conditions else "TRUE"
        payment_filter = " AND ".join(payment_conditions) if payment_conditions else "TRUE"

        sales = db.execute(text(f"""
            SELECT
                COUNT(*) FILTER (WHERE o.status = 'delivered') AS delivered_orders,
                COUNT(*) AS total_orders,
                COALESCE(SUM(o.total) FILTER (WHERE o.status = 'delivered'), 0) AS total_sales,
                COALESCE(AVG(o.total) FILTER (WHERE o.status = 'delivered'), 0) AS average_ticket,
                COALESCE(SUM(o.total) FILTER (WHERE o.quote_status = 'sent'), 0) AS total_quoted
            FROM orders AS o
            WHERE {date_filter}
        """), params).mappings().first()

        received = db.execute(text(f"""
            SELECT COALESCE(SUM(p.amount), 0) AS total_received
            FROM order_payments AS p
            WHERE {payment_filter} AND p.status = 'confirmed' 
        """), params).mappings().first()

        status_rows = db.execute(text(f"""
            SELECT o.status, COUNT(*) AS total
            FROM orders AS o
            WHERE {date_filter}
            GROUP BY o.status
            ORDER BY o.status
        """), params).mappings().all()

        daily_rows = db.execute(text(f"""
            SELECT DATE(o.ordered_at) AS day,
                   COALESCE(SUM(o.total), 0) AS amount,
                   COUNT(*) AS orders
            FROM orders AS o
            WHERE {date_filter} AND o.status = 'delivered'
            GROUP BY DATE(o.ordered_at)
            ORDER BY day DESC
            LIMIT 30
        """), params).mappings().all()

        product_rows = db.execute(text(f"""
            SELECT
                p.id AS product_id,
                p.name AS product_name,
                COALESCE(SUM(oi.quantity), 0) AS quantity_sold,
                COALESCE(SUM(oi.subtotal), 0) AS revenue
            FROM order_items AS oi
            JOIN orders AS o ON o.id = oi.order_id
            JOIN products AS p ON p.id = oi.product_id
            WHERE {date_filter} AND o.status <> 'cancelled'
            GROUP BY p.id, p.name
            ORDER BY quantity_sold DESC, revenue DESC, p.name ASC
            LIMIT 10
        """), params).mappings().all()

        movement_rows = db.execute(text(f"""
            SELECT
                m.id,
                m.movement_type,
                m.quantity,
                m.reason,
                m.created_at,
                p.name AS product_name,
                CONCAT_WS(' ', u.first_name, u.last_name) AS user_name
            FROM inventory_movements AS m
            JOIN products AS p ON p.id = m.product_id
            JOIN users AS u ON u.id = m.user_id
            WHERE {movement_filter}
            ORDER BY m.created_at DESC, m.id DESC
            LIMIT 30
        """), params).mappings().all()

        movement_counts = db.execute(text(f"""
            SELECT
                m.movement_type,
                COUNT(*) AS total,
                COALESCE(SUM(m.quantity), 0) AS quantity
            FROM inventory_movements AS m
            WHERE {movement_filter}
            GROUP BY m.movement_type
        """), params).mappings().all()

        return {
            "summary": {
                "totalSales": float(sales["total_sales"] or 0),
                "deliveredOrders": int(sales["delivered_orders"] or 0),
                "totalOrders": int(sales["total_orders"] or 0),
                "averageTicket": float(sales["average_ticket"] or 0),
                "totalQuotedSales": float(sales["total_quoted"] or 0),
                "totalReceived": float(received["total_received"] or 0),
            },
            "ordersByStatus": [
                {"status": row["status"], "total": int(row["total"])}
                for row in status_rows
            ],
            "dailySales": [
                {
                    "date": row["day"].isoformat(),
                    "amount": float(row["amount"] or 0),
                    "orders": int(row["orders"]),
                }
                for row in daily_rows
            ],
            "topProducts": [
                {
                    "productId": row["product_id"],
                    "productName": row["product_name"],
                    "quantitySold": float(row["quantity_sold"] or 0),
                    "revenue": float(row["revenue"] or 0),
                }
                for row in product_rows
            ],
            "movementSummary": [
                {
                    "type": row["movement_type"],
                    "total": int(row["total"]),
                    "quantity": float(row["quantity"] or 0),
                }
                for row in movement_counts
            ],
            "recentMovements": [
                {
                    "id": row["id"],
                    "type": row["movement_type"],
                    "quantity": float(row["quantity"] or 0),
                    "reason": row["reason"] or "—",
                    "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
                    "productName": row["product_name"],
                    "userName": row["user_name"] or "—",
                }
                for row in movement_rows
            ],
        }

    except SQLAlchemyError as exc:
        logger.exception("No fue posible generar los reportes administrativos")
        raise HTTPException(
            status_code=500,
            detail="No fue posible consultar los reportes en Neon. Verifica las tablas de pedidos e inventario.",
        ) from exc


# -----------------------------------------------------------------------------
# ROLES Y PERMISOS
# -----------------------------------------------------------------------------

def _serialize_permission(permission: Permission) -> dict:
    return {
        "id": permission.id,
        "code": permission.code,
        "module": permission.module,
        "action": permission.action,
        "description": permission.description or "",
    }


def _serialize_role(role: Role) -> dict:
    return {
        "id": role.id,
        "name": role.name,
        "description": role.description or "",
        "status": role.status,
        "userCount": len(role.users),
        "activeUserCount": sum(1 for user in role.users if user.status == "active"),
        "permissionIds": sorted(permission.id for permission in role.permissions),
        "permissions": [
            _serialize_permission(permission)
            for permission in sorted(role.permissions, key=lambda item: (item.module, item.action))
        ],
    }


def _validate_permission_ids(db: Session, permission_ids) -> list[Permission]:
    if not isinstance(permission_ids, list):
        raise HTTPException(status_code=422, detail="La lista de permisos no es válida.")

    try:
        normalized_ids = list(dict.fromkeys(int(value) for value in permission_ids))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Uno o más permisos seleccionados no son válidos.") from exc

    permissions = db.query(Permission).filter(Permission.id.in_(normalized_ids)).all() if normalized_ids else []

    if len(permissions) != len(normalized_ids):
        raise HTTPException(status_code=422, detail="Uno o más permisos ya no existen en el catálogo.")

    return permissions


@router.get("/roles", summary="Consultar roles y catálogo de permisos")
def list_admin_roles(_admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    roles = (
        db.query(Role)
        .options(joinedload(Role.permissions), joinedload(Role.users))
        .order_by(Role.id.asc())
        .all()
    )

    permissions = db.query(Permission).order_by(Permission.module.asc(), Permission.action.asc()).all()

    return {
        "roles": [_serialize_role(role) for role in roles],
        "permissions": [_serialize_permission(permission) for permission in permissions],
    }


@router.post("/roles", status_code=status.HTTP_201_CREATED, summary="Crear un rol")
def create_admin_role(
    payload: dict,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    name = str(payload.get("name") or "").strip()
    description = str(payload.get("description") or "").strip()

    if len(name) < 2 or len(name) > 50:
        raise HTTPException(status_code=422, detail="El nombre del rol debe tener entre 2 y 50 caracteres.")

    if len(description) > 255:
        raise HTTPException(status_code=422, detail="La descripción no puede superar 255 caracteres.")

    if db.query(Role.id).filter(func.lower(Role.name) == name.lower()).first():
        raise HTTPException(status_code=409, detail="Ya existe un rol con ese nombre.")

    permissions = _validate_permission_ids(db, payload.get("permissionIds", []))

    role = Role(
        name=name,
        description=description or None,
        status="active",
        permissions=permissions,
    )

    try:
        db.add(role)
        db.commit()
        db.refresh(role)
        return _serialize_role(role)

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="No fue posible crear el rol porque el nombre ya está registrado.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al crear rol")
        raise HTTPException(status_code=500, detail="No fue posible guardar el rol en Neon.") from exc


@router.patch("/roles/{role_id}", summary="Actualizar un rol y sus permisos")
def update_admin_role(
    role_id: int,
    payload: dict,
    _admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    role = (
        db.query(Role)
        .options(joinedload(Role.permissions), joinedload(Role.users))
        .filter(Role.id == role_id)
        .first()
    )

    if role is None:
        raise HTTPException(status_code=404, detail="El rol solicitado no existe.")

    if "name" in payload:
        name = str(payload.get("name") or "").strip()

        if len(name) < 2 or len(name) > 50:
            raise HTTPException(status_code=422, detail="El nombre del rol debe tener entre 2 y 50 caracteres.")

        if role.name in ("Administrador", "Empleado", "Cliente") and name != role.name:
            raise HTTPException(status_code=409, detail="No se puede cambiar el nombre de los roles principales del sistema.")

        duplicate = db.query(Role.id).filter(
            func.lower(Role.name) == name.lower(),
            Role.id != role.id,
        ).first()

        if duplicate:
            raise HTTPException(status_code=409, detail="Ya existe otro rol con ese nombre.")

        role.name = name

    if "description" in payload:
        description = str(payload.get("description") or "").strip()

        if len(description) > 255:
            raise HTTPException(status_code=422, detail="La descripción no puede superar 255 caracteres.")

        role.description = description or None

    if "status" in payload:
        next_status = str(payload.get("status") or "").strip().lower()

        if next_status not in ("active", "inactive"):
            raise HTTPException(status_code=422, detail="El estado del rol no es válido.")

        if role.name == "Administrador" and next_status != "active":
            raise HTTPException(status_code=409, detail="El rol Administrador no se puede desactivar.")

        if next_status == "inactive" and any(user.status == "active" for user in role.users):
            raise HTTPException(
                status_code=409,
                detail="No puedes desactivar un rol que tiene usuarios activos. Cambia primero esos usuarios a otro rol o desactívalos.",
            )

        role.status = next_status

    if "permissionIds" in payload:
        if role.name == "Administrador":
            raise HTTPException(status_code=409, detail="El rol Administrador conserva todos los permisos del sistema.")

        role.permissions = _validate_permission_ids(db, payload.get("permissionIds"))

    try:
        db.commit()

        refreshed = (
            db.query(Role)
            .options(joinedload(Role.permissions), joinedload(Role.users))
            .filter(Role.id == role.id)
            .first()
        )

        return _serialize_role(refreshed)

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="No fue posible guardar los cambios del rol.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Error al actualizar rol")
        raise HTTPException(status_code=500, detail="No fue posible actualizar el rol en Neon.") from exc
