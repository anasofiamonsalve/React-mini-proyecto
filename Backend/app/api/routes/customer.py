from datetime import datetime, time, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_customer
from app.db.session import get_db
from app.models import Client, Order, OrderItem, Product, User
from app.schemas.customer import CustomerReservationCreate

router = APIRouter(prefix="/customer", tags=["Área privada del cliente"])


def _client_profile(db: Session, user: User) -> Client:
    client = db.query(Client).filter(Client.user_id == user.id).first()
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La cuenta no tiene un perfil de cliente asociado. Contacta con la pastelería.",
        )
    return client


@router.get("/me", summary="Verificar sesión y obtener el perfil del cliente")
def customer_me(user: User = Depends(get_current_customer), db: Session = Depends(get_db)):
    client = _client_profile(db, user)
    return {
        "id": user.id,
        "clientId": client.id,
        "firstName": user.first_name,
        "lastName": user.last_name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role.name,
        "status": user.status,
    }


@router.get("/products", summary="Consultar el catálogo privado de productos")
def customer_products(
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    # image_key se agrega mediante la migración SQL incluida en este paquete.
    rows = db.execute(
        text(
            """
            SELECT p.id, p.sku, p.name, p.description, p.price,
                   p.image_key, c.name AS category
            FROM products AS p
            LEFT JOIN categories AS c ON c.id = p.category_id
            WHERE p.status = 'active'
            ORDER BY c.name NULLS LAST, p.name
            """
        )
    ).mappings().all()

    return [
        {
            "id": row["id"],
            "sku": row["sku"],
            "name": row["name"],
            "description": row["description"],
            "price": float(row["price"] or 0),
            "imageKey": row["image_key"],
            "category": row["category"] or "Delicias",
            "priceLabel": "Cotización personalizada" if not row["price"] else "Precio base sujeto a cotización",
        }
        for row in rows
    ]


@router.post(
    "/reservations",
    status_code=status.HTTP_201_CREATED,
    summary="Enviar una solicitud de reserva y cotización",
)
def create_reservation(
    payload: CustomerReservationCreate,
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)
    product = (
        db.query(Product)
        .filter(Product.id == payload.product_id, Product.status == "active")
        .first()
    )
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto seleccionado no está disponible.",
        )

    if payload.expected_date and payload.expected_date < datetime.now(timezone.utc).date():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La fecha solicitada no puede estar en el pasado.",
        )

    expected_at = None
    if payload.expected_date:
        # Se guarda una hora de referencia al mediodía UTC para conservar el día solicitado.
        expected_at = datetime.combine(payload.expected_date, time(hour=12), tzinfo=timezone.utc)

    details = [
        "Solicitud de reserva y cotización desde el área de clientes.",
        f"Producto: {product.name}",
        f"Cantidad: {payload.quantity}",
        f"Tamaño: {payload.cake_size}",
        f"Sabor: {payload.flavor}",
        f"Relleno: {payload.filling}",
        f"Decoración: {payload.decoration}",
    ]
    if payload.notes:
        details.append(f"Detalles adicionales: {payload.notes}")
    details.append("Precio final: pendiente de cotización y aceptación del cliente.")

    order = Order(
        order_number=f"DE-{uuid4().hex[:10].upper()}",
        client_id=client.id,
        created_by=user.id,
        status="pending",
        expected_at=expected_at,
        total=Decimal("0.00"),
        notes="\n".join(details),
    )

    try:
        db.add(order)
        db.flush()
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=product.id,
                quantity=Decimal(payload.quantity),
                # No se cobra ni se confirma precio desde la solicitud del cliente.
                unit_price=Decimal("0.00"),
                subtotal=Decimal("0.00"),
            )
        )
        db.commit()
        db.refresh(order)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No fue posible crear la solicitud por un conflicto de datos.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No fue posible guardar la solicitud. Inténtalo nuevamente.",
        ) from exc

    return {
        "message": "Solicitud recibida. Dulce Encanto se comunicará contigo para confirmar los detalles y la cotización.",
        "orderNumber": order.order_number,
        "status": order.status,
        "statusLabel": "Pendiente de cotización",
    }


@router.get("/reservations", summary="Consultar las solicitudes del cliente autenticado")
def customer_reservations(
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)
    rows = (
        db.query(Order, OrderItem, Product)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .join(Product, Product.id == OrderItem.product_id)
        .filter(Order.client_id == client.id)
        .order_by(Order.ordered_at.desc())
        .all()
    )

    status_labels = {
        "pending": "Pendiente de cotización",
        "confirmed": "Cotización disponible / pedido confirmado",
        "preparing": "En preparación",
        "ready": "Listo para entregar",
        "delivered": "Entregado",
        "cancelled": "Cancelado",
    }

    return [
        {
            "id": order.id,
            "orderNumber": order.order_number,
            "productName": product.name,
            "quantity": int(item.quantity),
            "status": order.status,
            "statusLabel": status_labels.get(order.status, order.status),
            "orderedAt": order.ordered_at.isoformat() if order.ordered_at else None,
            "expectedAt": order.expected_at.isoformat() if order.expected_at else None,
            "total": float(order.total or 0),
            "notes": order.notes,
        }
        for order, item, product in rows
    ]
