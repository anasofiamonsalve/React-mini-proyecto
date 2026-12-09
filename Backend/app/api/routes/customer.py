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
def customer_me(
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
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
    rows = db.execute(
        text(
            """
            SELECT
                p.id,
                p.sku,
                p.name,
                p.description,
                p.price,
                p.image_key,
                c.name AS category
            FROM products AS p
            LEFT JOIN categories AS c
                ON c.id = p.category_id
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
            "priceLabel": (
                "Cotización personalizada"
                if not row["price"]
                else "Precio base sujeto a cotización"
            ),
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
        .filter(
            Product.id == payload.product_id,
            Product.status == "active",
        )
        .first()
    )

    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto seleccionado no está disponible.",
        )

    if (
        payload.expected_date
        and payload.expected_date < datetime.now(timezone.utc).date()
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La fecha solicitada no puede estar en el pasado.",
        )

    expected_at = None

    if payload.expected_date:
        expected_at = datetime.combine(
            payload.expected_date,
            time(hour=12),
            tzinfo=timezone.utc,
        )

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

    details.append(
        "Precio final: pendiente de cotización y aceptación del cliente."
    )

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
        "message": (
            "Solicitud recibida. Dulce Encanto se comunicará contigo "
            "para confirmar los detalles y la cotización."
        ),
        "orderNumber": order.order_number,
        "status": order.status,
        "statusLabel": "Pendiente de cotización",
    }


@router.get(
    "/reservations",
    summary="Consultar las solicitudes y pagos del cliente autenticado",
)
def customer_reservations(
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)

    rows = db.execute(
        text(
            """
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
                p.name AS product_name,
                oi.quantity,
                COALESCE(pay.paid_amount, 0) AS paid_amount

            FROM orders AS o

            JOIN order_items AS oi
                ON oi.order_id = o.id

            JOIN products AS p
                ON p.id = oi.product_id

            LEFT JOIN (
                SELECT
                    order_id,
                    SUM(amount) AS paid_amount
                FROM order_payments
                GROUP BY order_id
            ) AS pay
                ON pay.order_id = o.id

            WHERE o.client_id = :client_id

            ORDER BY o.ordered_at DESC, o.id DESC
            """
        ),
        {"client_id": client.id},
    ).mappings().all()

    status_labels = {
        "pending": "Pendiente de cotización",
        "confirmed": "Cotización disponible",
        "preparing": "En preparación",
        "ready": "Listo para entregar",
        "delivered": "Entregado",
        "cancelled": "Cancelado",
    }

    result = []

    for row in rows:
        total = Decimal(str(row["total"] or 0))
        paid = Decimal(str(row["paid_amount"] or 0))

        result.append(
            {
                "id": row["id"],
                "orderNumber": row["order_number"],
                "productName": row["product_name"],
                "quantity": int(row["quantity"]),
                "status": row["status"],
                "statusLabel": status_labels.get(
                    row["status"],
                    row["status"],
                ),
                "orderedAt": (
                    row["ordered_at"].isoformat()
                    if row["ordered_at"]
                    else None
                ),
                "expectedAt": (
                    row["expected_at"].isoformat()
                    if row["expected_at"]
                    else None
                ),
                "total": float(total),
                "quoteStatus": row["quote_status"] or "pending",
                "depositPercent": float(
                    row["deposit_percent"] or 50
                ),
                "depositAmount": float(
                    row["deposit_amount"] or 0
                ),
                "paidAmount": float(paid),
                "balanceAmount": float(
                    max(Decimal("0.00"), total - paid)
                ),
                "quoteNotes": row["quote_notes"] or "",
                "notes": row["notes"] or "",
            }
        )

    return result