"""Importa todas las entidades para registrar sus tablas en Base.metadata."""
from app.db.base import Base
from app.models.entities import (
    Category,
    Client,
    Employee,
    Inventory,
    InventoryMovement,
    Order,
    OrderItem,
    OrderService,
    Payment,
    Permission,
    Product,
    Role,
    Service,
    User,
    role_permissions,
)

__all__ = [
    "Base", "Category", "Client", "Employee", "Inventory", "InventoryMovement",
    "Order", "OrderItem", "OrderService", "Permission", "Product", "Role",
    "Service", "User", "role_permissions",
]
