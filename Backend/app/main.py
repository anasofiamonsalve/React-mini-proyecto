
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.admin import router as admin_router
from app.api.routes.auth import router as auth_router
from app.api.routes.customer import router as customer_router
from app.api.routes.health import router as health_router
from app.api.routes.public import router as public_router
from app.core.config import get_settings


settings = get_settings()

app = FastAPI(
    title="Dulce Encanto API",
    description=(
        "API REST para clientes, empleados, productos, servicios, "
        "pedidos e inventario de la pastelería Dulce Encanto."
    ),
    version="1.4.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(customer_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(public_router, prefix="/api")


@app.get("/", tags=["Inicio"])
def root():
    return {
        "message": "Bienvenido al Backend de Dulce Encanto.",
        "docs": "/docs",
        "health": "/api/health",
        "database_health": "/api/health/database",
        "register": "/api/auth/register",
        "login": "/api/auth/login",
        "customer_profile": "/api/customer/me",
        "customer_products": "/api/customer/products",
        "customer_reservations": "/api/customer/reservations",
        "admin_users": "/api/admin/users",
        "public_products": "/api/public/products",
        "public_categories": "/api/public/categories",
        "public_services": "/api/public/services",
    }
