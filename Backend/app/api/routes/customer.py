
from datetime import datetime, time, timezone
from decimal import Decimal
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_customer
from app.db.session import get_db
from app.models import (
    Client,
    Order,
    OrderItem,
    Product,
    User,
)
from app.schemas.customer import (
    CustomerCartCreate,
    CustomerReservationCreate,
)


router = APIRouter(
    prefix="/customer",
    tags=["Área privada del cliente"],
)


# ============================================================
# ESQUEMA PARA REGISTRAR PAGOS
# ============================================================

class CustomerPaymentCreate(BaseModel):
    order_id: int = Field(gt=0)

    method: Literal["transferencia", "efectivo"]

    amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )

    reference: str | None = Field(
        default=None,
        max_length=100,
    )

    notes: str | None = Field(
        default=None,
        max_length=1000,
    )


# ============================================================
# FUNCIONES AUXILIARES
# ============================================================

def _client_profile(db: Session, user: User) -> Client:
    client = (
        db.query(Client)
        .filter(Client.user_id == user.id)
        .first()
    )

    if client is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "La cuenta no tiene un perfil de cliente asociado. "
                "Contacta con la pastelería."
            ),
        )

    return client


def _expected_datetime(expected_date):
    if not expected_date:
        return None

    today = datetime.now(timezone.utc).date()

    if expected_date < today:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La fecha solicitada no puede estar en el pasado.",
        )

    return datetime.combine(
        expected_date,
        time(hour=12),
        tzinfo=timezone.utc,
    )


def _save_order(
    db: Session,
    order: Order,
    items: list[OrderItem],
):
    try:
        db.add(order)
        db.flush()

        for item in items:
            item.order_id = order.id
            db.add(item)

        db.commit()
        db.refresh(order)

    except IntegrityError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "No fue posible crear la solicitud "
                "por un conflicto de datos."
            ),
        ) from exc

    except SQLAlchemyError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=(
                "No fue posible guardar la solicitud. "
                "Inténtalo nuevamente."
            ),
        ) from exc

    return order


def _serialize_datetime(value):
    if not value:
        return None

    return value.isoformat()


def _status_label(value):
    labels = {
        "pending": "Pendiente de cotización",
        "confirmed": "Cotización disponible",
        "preparing": "En preparación",
        "ready": "Listo para entregar",
        "delivered": "Entregado",
        "cancelled": "Cancelado",
    }

    return labels.get(value, value or "Sin estado")


def _quote_status_label(value):
    labels = {
        "pending": "Pendiente de cotización",
        "sent": "Cotización enviada",
        "accepted": "Cotización aceptada",
        "rejected": "Cotización rechazada",
    }

    return labels.get(
        value,
        value or "Pendiente de cotización",
    )


def _payment_status_label(value):
    labels = {
        "pending": "Pendiente de revisión",
        "confirmed": "Pago confirmado",
        "rejected": "Pago rechazado",
    }

    return labels.get(value, value or "Sin estado")


def _payment_number(payment_id):
    return f"ABO-{int(payment_id):06d}"


# ============================================================
# PERFIL DEL CLIENTE
# ============================================================

@router.get(
    "/me",
    summary="Verificar sesión y obtener el perfil del cliente",
)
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
        "address": user.address or "",
        "role": user.role.name,
        "status": user.status,
    }


# ============================================================
# CATÁLOGO DE PRODUCTOS
# ============================================================

@router.get(
    "/products",
    summary="Consultar el catálogo privado de productos",
)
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


# ============================================================
# CREAR SOLICITUD INDIVIDUAL
# ============================================================

@router.post(
    "/reservations",
    status_code=status.HTTP_201_CREATED,
    summary="Enviar una solicitud individual de reserva y cotización",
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

    expected_at = _expected_datetime(payload.expected_date)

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
        details.append(
            f"Detalles adicionales: {payload.notes}"
        )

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

    order_item = OrderItem(
        product_id=product.id,
        quantity=Decimal(payload.quantity),
        unit_price=Decimal("0.00"),
        subtotal=Decimal("0.00"),
    )

    _save_order(db, order, [order_item])

    return {
        "message": (
            "Solicitud recibida. Dulce Encanto se comunicará contigo "
            "para confirmar los detalles y la cotización."
        ),
        "orderNumber": order.order_number,
        "status": order.status,
        "statusLabel": _status_label(order.status),
    }


# ============================================================
# CREAR PEDIDO DESDE EL CARRITO
# ============================================================

@router.post(
    "/reservations/cart",
    status_code=status.HTTP_201_CREATED,
    summary="Enviar todos los productos del carrito en un solo pedido",
)
def create_cart_reservation(
    payload: CustomerCartCreate,
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)

    expected_at = _expected_datetime(payload.expected_date)

    quantities = {}

    for item in payload.items:
        product_id = item.product_id

        quantities[product_id] = (
            quantities.get(product_id, 0) + item.quantity
        )

        if quantities[product_id] > 20:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    "La cantidad máxima permitida por producto "
                    "es de 20 unidades."
                ),
            )

    product_ids = list(quantities.keys())

    products = (
        db.query(Product)
        .filter(
            Product.id.in_(product_ids),
            Product.status == "active",
        )
        .all()
    )

    products_by_id = {
        product.id: product
        for product in products
    }

    unavailable_ids = [
        product_id
        for product_id in product_ids
        if product_id not in products_by_id
    ]

    if unavailable_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "Uno o más productos del carrito ya no están disponibles. "
                "Actualiza tu carrito e inténtalo nuevamente."
            ),
        )

    details = [
        "Pedido enviado desde el checkout de Dulce Encanto.",
        "",
        "INFORMACIÓN DEL CLIENTE:",
        f"Nombre: {user.first_name} {user.last_name}",
        f"Correo: {user.email}",
        f"Teléfono: {user.phone or 'No registrado'}",
        "",
        "DIRECCIÓN DE ENTREGA:",
        payload.delivery_address,
        "",
        "PRODUCTOS SOLICITADOS:",
    ]

    order_items = []

    for product_id, quantity in quantities.items():
        product = products_by_id[product_id]

        details.append(
            f"- {product.name} | Cantidad: {quantity}"
        )

        order_items.append(
            OrderItem(
                product_id=product.id,
                quantity=Decimal(quantity),
                unit_price=Decimal("0.00"),
                subtotal=Decimal("0.00"),
            )
        )

    if payload.notes:
        details.extend(
            [
                "",
                "OBSERVACIONES DEL CLIENTE:",
                payload.notes,
            ]
        )

    details.extend(
        [
            "",
            (
                "Precio final: pendiente de cotización y aceptación "
                "del cliente."
            ),
            (
                "El valor mostrado en el checkout es estimado. "
                "El costo de envío y el precio final serán confirmados "
                "por Dulce Encanto."
            ),
        ]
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

    _save_order(db, order, order_items)

    return {
        "message": (
            "Tu pedido con todos los productos del carrito fue recibido. "
            "Dulce Encanto se comunicará contigo para confirmar los detalles "
            "y la cotización."
        ),
        "orderNumber": order.order_number,
        "status": order.status,
        "statusLabel": _status_label(order.status),
        "itemsCount": len(order_items),
        "totalQuantity": sum(quantities.values()),
    }


# ============================================================
# CONSULTAR SOLICITUDES DEL CLIENTE
# ============================================================

@router.get(
    "/reservations",
    summary="Consultar las solicitudes del cliente autenticado",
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
                o.quote_status,
                o.ordered_at,
                o.expected_at,
                o.total,
                o.notes,
                o.updated_at,
                p.id AS product_id,
                p.name AS product_name,
                oi.quantity,
                oi.unit_price,
                oi.subtotal
            FROM orders AS o
            INNER JOIN order_items AS oi
                ON oi.order_id = o.id
            INNER JOIN products AS p
                ON p.id = oi.product_id
            WHERE o.client_id = :client_id
            ORDER BY
                o.ordered_at DESC,
                o.id DESC
            """
        ),
        {
            "client_id": client.id,
        },
    ).mappings().all()

    grouped_orders = {}

    for row in rows:
        order_id = row["id"]

        if order_id not in grouped_orders:
            quote_status = row["quote_status"]

            grouped_orders[order_id] = {
                "id": order_id,
                "orderNumber": row["order_number"],
                "productName": "",
                "quantity": 0,
                "items": [],
                "status": row["status"],
                "statusLabel": _status_label(row["status"]),
                "quoteStatus": quote_status,
                "quoteStatusLabel": _quote_status_label(
                    quote_status
                ),
                "orderedAt": _serialize_datetime(
                    row["ordered_at"]
                ),
                "expectedAt": _serialize_datetime(
                    row["expected_at"]
                ),
                "updatedAt": _serialize_datetime(
                    row["updated_at"]
                ),
                "total": float(
                    Decimal(str(row["total"] or 0))
                ),
                "notes": row["notes"] or "",
            }

        quantity = int(row["quantity"] or 0)

        grouped_orders[order_id]["items"].append(
            {
                "productId": row["product_id"],
                "productName": row["product_name"],
                "quantity": quantity,
                "unitPrice": float(
                    Decimal(str(row["unit_price"] or 0))
                ),
                "subtotal": float(
                    Decimal(str(row["subtotal"] or 0))
                ),
            }
        )

        grouped_orders[order_id]["quantity"] += quantity

    result = []

    for order in grouped_orders.values():
        order["productName"] = ", ".join(
            item["productName"]
            for item in order["items"]
        )

        result.append(order)

    return result


# ============================================================
# REGISTRAR ABONO DEL CLIENTE
# ============================================================

@router.post(
    "/payments",
    status_code=status.HTTP_201_CREATED,
    summary="Registrar un abono pendiente de revisión",
)
def create_customer_payment(
    payload: CustomerPaymentCreate,
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)

    try:
        # Bloquear el pedido para evitar registros simultáneos
        # que puedan superar el valor de la cotización.
        order = db.execute(
            text(
                """
                SELECT
                    id,
                    order_number,
                    total,
                    status,
                    quote_status
                FROM orders
                WHERE id = :order_id
                  AND client_id = :client_id
                FOR UPDATE
                """
            ),
            {
                "order_id": payload.order_id,
                "client_id": client.id,
            },
        ).mappings().first()

        if order is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No encontramos ese pedido en tu cuenta.",
            )

        if order["status"] == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Este pedido se encuentra cancelado.",
            )

        # La cotización debe estar enviada.
        if order["quote_status"] != "sent":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Solo puedes registrar abonos cuando "
                    "la cotización haya sido enviada."
                ),
            )

        order_total = Decimal(
            str(order["total"] or 0)
        )

        if order_total <= 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="El pedido todavía no tiene un valor cotizado.",
            )

        if (
            payload.method == "transferencia"
            and not (
                payload.reference
                and payload.reference.strip()
            )
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    "Para una transferencia debes ingresar "
                    "el número de referencia."
                ),
            )

        reference = (
            payload.reference.strip()
            if payload.reference and payload.reference.strip()
            else None
        )

        notes = (
            payload.notes.strip()
            if payload.notes and payload.notes.strip()
            else None
        )

        # Consultar los pagos en la misma tabla que utiliza
        # el administrador: order_payments.
        totals = db.execute(
            text(
                """
                SELECT
                    COALESCE(
                        SUM(
                            CASE
                                WHEN status = 'confirmed'
                                THEN amount
                                ELSE 0
                            END
                        ),
                        0
                    ) AS confirmed_total,

                    COALESCE(
                        SUM(
                            CASE
                                WHEN status = 'pending'
                                THEN amount
                                ELSE 0
                            END
                        ),
                        0
                    ) AS pending_total

                FROM order_payments
                WHERE order_id = :order_id
                """
            ),
            {
                "order_id": order["id"],
            },
        ).mappings().one()

        confirmed_total = Decimal(
            str(totals["confirmed_total"] or 0)
        )

        pending_total = Decimal(
            str(totals["pending_total"] or 0)
        )

        # Saldo real: únicamente descuenta pagos confirmados.
        remaining_balance = (
            order_total - confirmed_total
        )

        # Disponible para nuevos abonos:
        # descuenta confirmados y pendientes.
        available_balance = (
            order_total - confirmed_total - pending_total
        )

        if available_balance <= 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Ya no tienes saldo disponible para registrar "
                    "otro abono. Revisa los pagos pendientes de aprobación."
                ),
            )

        if payload.amount > available_balance:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"El abono supera el saldo disponible de "
                    f"${available_balance:,.2f}."
                ),
            )

        # Registrar el abono como pendiente.
        # El administrador lo revisará desde su panel.
        payment = db.execute(
            text(
                """
                INSERT INTO order_payments (
                    order_id,
                    amount,
                    payment_type,
                    payment_method,
                    reference,
                    notes,
                    received_by,
                    status,
                    created_at
                )
                VALUES (
                    :order_id,
                    :amount,
                    'deposit',
                    :payment_method,
                    :reference,
                    :notes,
                    NULL,
                    'pending',
                    NOW()
                )
                RETURNING
                    id,
                    order_id,
                    amount,
                    payment_method,
                    reference,
                    notes,
                    status,
                    created_at
                """
            ),
            {
                "order_id": order["id"],
                "amount": payload.amount,
                "payment_method": payload.method,
                "reference": reference,
                "notes": notes,
            },
        ).mappings().one()

        db.commit()

        # El pago sigue pendiente, por lo que el saldo real
        # todavía no disminuye.
        new_remaining_balance = remaining_balance

        # Sí disminuye el dinero que el cliente puede registrar.
        new_available_balance = (
            available_balance - payload.amount
        )

        return {
            "message": (
                "Tu abono fue registrado y está pendiente de revisión "
                "por Dulce Encanto."
            ),
            "payment": {
                "id": payment["id"],
                "paymentNumber": _payment_number(
                    payment["id"]
                ),
                "orderId": payment["order_id"],
                "method": payment["payment_method"],
                "amount": float(payment["amount"]),
                "reference": payment["reference"],
                "notes": payment["notes"],
                "status": payment["status"],
                "statusLabel": _payment_status_label(
                    payment["status"]
                ),
                "createdAt": _serialize_datetime(
                    payment["created_at"]
                ),
            },
            "remainingBalance": float(
                new_remaining_balance
            ),
            "availableToRegister": float(
                new_available_balance
            ),
        }

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "No fue posible registrar el abono "
                "por un conflicto de datos."
            ),
        ) from exc

    except SQLAlchemyError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ocurrió un error al registrar el abono.",
        ) from exc


# ============================================================
# CONSULTAR ABONOS DE UN PEDIDO
# ============================================================

@router.get(
    "/reservations/{order_id}/payments",
    summary="Consultar los abonos de un pedido del cliente",
)
def customer_order_payments(
    order_id: int,
    user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    client = _client_profile(db, user)

    # Verificar que el pedido pertenezca al cliente autenticado.
    order = db.execute(
        text(
            """
            SELECT
                id,
                order_number,
                total,
                status,
                quote_status
            FROM orders
            WHERE id = :order_id
              AND client_id = :client_id
            """
        ),
        {
            "order_id": order_id,
            "client_id": client.id,
        },
    ).mappings().first()

    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No encontramos ese pedido en tu cuenta.",
        )

    # Consultar los abonos registrados.
    payments = db.execute(
        text(
            """
            SELECT
                id,
                order_id,
                amount,
                payment_type,
                payment_method,
                reference,
                notes,
                status,
                created_at
            FROM order_payments
            WHERE order_id = :order_id
            ORDER BY created_at DESC, id DESC
            """
        ),
        {
            "order_id": order["id"],
        },
    ).mappings().all()

    confirmed_total = sum(
        (
            Decimal(str(payment["amount"] or 0))
            for payment in payments
            if payment["status"] == "confirmed"
        ),
        Decimal("0.00"),
    )

    pending_total = sum(
        (
            Decimal(str(payment["amount"] or 0))
            for payment in payments
            if payment["status"] == "pending"
        ),
        Decimal("0.00"),
    )

    order_total = Decimal(
        str(order["total"] or 0)
    )

    # Saldo pendiente real:
    # solo se descuentan los pagos confirmados.
    remaining_balance = max(
        Decimal("0.00"),
        order_total - confirmed_total,
    )

    # Dinero que todavía puede registrar el cliente:
    # se descuentan confirmados y pendientes.
    available_to_register = max(
        Decimal("0.00"),
        order_total - confirmed_total - pending_total,
    )

    return {
        "orderId": order["id"],
        "orderNumber": order["order_number"],
        "orderTotal": float(order_total),
        "confirmedTotal": float(confirmed_total),
        "pendingTotal": float(pending_total),
        "remainingBalance": float(remaining_balance),
        "availableToRegister": float(available_to_register),
        "quoteStatus": order["quote_status"],
        "payments": [
            {
                "id": payment["id"],
                "paymentNumber": _payment_number(
                    payment["id"]
                ),
                "method": payment["payment_method"],
                "amount": float(
                    payment["amount"] or 0
                ),
                "reference": payment["reference"],
                "notes": payment["notes"],
                "status": payment["status"],
                "statusLabel": _payment_status_label(
                    payment["status"]
                ),
                "createdAt": _serialize_datetime(
                    payment["created_at"]
                ),
            }
            for payment in payments
        ],
    }
