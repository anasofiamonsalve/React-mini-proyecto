
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_db


router = APIRouter(
    prefix="/public",
    tags=["Catálogo público"],
)


def _serialize_product(row):
    """Convierte una fila de producto en una respuesta JSON."""
    quantity = Decimal(str(row["quantity"] or 0))
    minimum_quantity = Decimal(str(row["minimum_quantity"] or 0))
    price = Decimal(str(row["price"] or 0))

    if quantity <= 0:
        availability = "out_of_stock"
        availability_label = "Agotado"
    elif quantity <= minimum_quantity:
        availability = "low_stock"
        availability_label = "Últimas unidades"
    else:
        availability = "available"
        availability_label = "Disponible"

    return {
        "id": row["id"],
        "sku": row["sku"],
        "name": row["name"],
        "description": row["description"] or "",
        "price": float(price),
        "imageKey": row["image_key"],
        "categoryId": row["category_id"],
        "category": row["category_name"] or "Delicias",
        "quantity": float(quantity),
        "minimumQuantity": float(minimum_quantity),
        "unit": row["unit"] or "unidad",
        "availability": availability,
        "availabilityLabel": availability_label,
    }


PRODUCT_SELECT = """
    SELECT
        p.id,
        p.category_id,
        c.name AS category_name,
        p.sku,
        p.name,
        p.description,
        p.price,
        p.image_key,
        COALESCE(i.quantity, 0) AS quantity,
        COALESCE(i.minimum_quantity, 0) AS minimum_quantity,
        COALESCE(i.unit, 'unidad') AS unit
    FROM products AS p
    LEFT JOIN categories AS c
        ON c.id = p.category_id
    LEFT JOIN inventory AS i
        ON i.product_id = p.id
"""


@router.get(
    "/products",
    summary="Consultar el catálogo público de productos",
)
def public_products(
    search: str | None = Query(default=None, max_length=120),
    category_id: int | None = Query(default=None, gt=0),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    availability: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    conditions = ["p.status = 'active'"]
    params = {}

    if search and search.strip():
        conditions.append(
            """
            (
                p.name ILIKE :search
                OR COALESCE(p.description, '') ILIKE :search
                OR COALESCE(p.sku, '') ILIKE :search
            )
            """
        )
        params["search"] = f"%{search.strip()}%"

    if category_id is not None:
        conditions.append("p.category_id = :category_id")
        params["category_id"] = category_id

    if min_price is not None:
        conditions.append("p.price >= :min_price")
        params["min_price"] = min_price

    if max_price is not None:
        conditions.append("p.price <= :max_price")
        params["max_price"] = max_price

    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="El precio mínimo no puede ser mayor que el máximo.",
            )

    if availability:
        availability = availability.strip().lower()

        availability_conditions = {
            "available": """
                COALESCE(i.quantity, 0) >
                COALESCE(i.minimum_quantity, 0)
            """,
            "low_stock": """
                COALESCE(i.quantity, 0) > 0
                AND COALESCE(i.quantity, 0) <=
                    COALESCE(i.minimum_quantity, 0)
            """,
            "out_of_stock": "COALESCE(i.quantity, 0) <= 0",
        }

        if availability not in availability_conditions:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    "Disponibilidad inválida. Usa available, "
                    "low_stock u out_of_stock."
                ),
            )

        conditions.append(availability_conditions[availability])

    where_clause = " AND ".join(conditions)

    query = text(
        PRODUCT_SELECT
        + f"""
        WHERE {where_clause}
        ORDER BY c.name NULLS LAST, p.name
        """
    )

    rows = db.execute(query, params).mappings().all()

    return [_serialize_product(row) for row in rows]


@router.get(
    "/products/{product_id}",
    summary="Consultar el detalle de un producto",
)
def public_product_detail(
    product_id: int,
    db: Session = Depends(get_db),
):
    row = db.execute(
        text(
            PRODUCT_SELECT
            + """
            WHERE p.id = :product_id
              AND p.status = 'active'
            """
        ),
        {"product_id": product_id},
    ).mappings().first()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto no existe o no está disponible.",
        )

    return _serialize_product(row)


@router.get(
    "/categories",
    summary="Consultar las categorías públicas",
)
def public_categories(
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT
                id,
                name,
                description
            FROM categories
            WHERE status = 'active'
            ORDER BY name
            """
        )
    ).mappings().all()

    return [
        {
            "id": row["id"],
            "name": row["name"],
            "description": row["description"] or "",
        }
        for row in rows
    ]


@router.get(
    "/services",
    summary="Consultar el catálogo público de servicios",
)
def public_services(
    search: str | None = Query(default=None, max_length=120),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
):
    conditions = ["status = 'active'"]
    params = {}

    if search and search.strip():
        conditions.append(
            """
            (
                name ILIKE :search
                OR COALESCE(description, '') ILIKE :search
            )
            """
        )
        params["search"] = f"%{search.strip()}%"

    if min_price is not None:
        conditions.append("base_price >= :min_price")
        params["min_price"] = min_price

    if max_price is not None:
        conditions.append("base_price <= :max_price")
        params["max_price"] = max_price

    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="El precio mínimo no puede ser mayor que el máximo.",
            )

    where_clause = " AND ".join(conditions)

    rows = db.execute(
        text(
            f"""
            SELECT
                id,
                name,
                description,
                base_price,
                status
            FROM services
            WHERE {where_clause}
            ORDER BY name
            """
        ),
        params,
    ).mappings().all()

    return [
        {
            "id": row["id"],
            "name": row["name"],
            "description": row["description"] or "",
            "basePrice": float(row["base_price"] or 0),
            "status": row["status"],
            "priceLabel": "Precio base sujeto a confirmación",
        }
        for row in rows
    ]
