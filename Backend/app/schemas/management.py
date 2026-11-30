from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ORMResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RoleResponse(ORMResponse):
    id: int
    name: str
    description: str | None = None
    status: str


class PermissionResponse(ORMResponse):
    id: int
    code: str
    module: str
    action: str
    description: str | None = None


class ProductCreate(BaseModel):
    category_id: int | None = None
    sku: str | None = Field(default=None, max_length=40)
    name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)


class ProductUpdate(BaseModel):
    category_id: int | None = None
    sku: str | None = Field(default=None, max_length=40)
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = None
    price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    status: str | None = Field(default=None, pattern=r"^(active|inactive)$")


class ProductResponse(ORMResponse):
    id: int
    category_id: int | None = None
    sku: str | None = None
    name: str
    description: str | None = None
    price: Decimal
    status: str


class StatusUpdate(BaseModel):
    status: str = Field(pattern=r"^(active|inactive)$")
