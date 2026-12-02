import re
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import EmailStr, Field, field_validator, model_validator

from app.schemas.auth import FrontendCompatibleSchema, normalize_name

AdminRole = Literal["Administrador", "Empleado", "Cliente"]
AccountStatus = Literal["active", "inactive"]
DocumentType = Literal["CC", "TI", "CE", "PASAPORTE", "PPT"]


# -----------------------------------------------------------------------------
# ESQUEMAS PARA USUARIOS
# -----------------------------------------------------------------------------

class AdminUserCreate(FrontendCompatibleSchema):
    first_name: str = Field(min_length=2, max_length=50)
    last_name: str = Field(min_length=2, max_length=50)
    document_type: DocumentType
    document_number: str = Field(min_length=5, max_length=30, pattern=r"^[A-Za-z0-9-]+$")
    address: str = Field(min_length=5, max_length=150)
    phone: str = Field(min_length=7, max_length=20)
    email: EmailStr
    password: str = Field(min_length=10, max_length=64)
    role: AdminRole
    status: AccountStatus = "active"
    employee_code: str | None = Field(default=None, max_length=30)
    position: str | None = Field(default=None, max_length=80)
    hire_date: date | None = None
    accept_terms: bool = False

    @field_validator("first_name", "last_name")
    @classmethod
    def validate_names(cls, value: str) -> str:
        if not value or not value[0].isalpha() or not all(ch.isalpha() or ch in " '-" for ch in value):
            raise ValueError("Utiliza letras, espacios, apóstrofes o guiones en el nombre.")
        return value

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)
        if not re.fullmatch(r"[0-9+()\s-]+", value) or not 7 <= len(digits) <= 15:
            raise ValueError("Ingresa un teléfono válido de 7 a 15 dígitos.")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not re.search(r"[A-Z]", value):
            raise ValueError("La contraseña debe contener una mayúscula.")
        if not re.search(r"[a-z]", value):
            raise ValueError("La contraseña debe contener una minúscula.")
        if not re.search(r"\d", value):
            raise ValueError("La contraseña debe contener un número.")
        if not re.search(r"[^A-Za-z0-9\s]", value):
            raise ValueError("La contraseña debe contener un carácter especial.")
        return value

    @model_validator(mode="after")
    def validate_role_data(self):
        normalized_password = normalize_name(self.password)
        for full_name in (self.first_name, self.last_name):
            for part in normalize_name(full_name).split():
                if len(part) >= 3 and part in normalized_password:
                    raise ValueError("La contraseña no debe incluir el nombre ni el apellido.")
        if self.role == "Empleado" and not (self.position and self.position.strip()):
            raise ValueError("La posición del empleado es obligatoria.")
        if self.role == "Cliente" and not self.accept_terms:
            raise ValueError("Para crear un cliente debes registrar su aceptación del tratamiento de datos.")
        return self


class AdminUserUpdate(FrontendCompatibleSchema):
    first_name: str | None = Field(default=None, min_length=2, max_length=50)
    last_name: str | None = Field(default=None, min_length=2, max_length=50)
    document_type: DocumentType | None = None
    document_number: str | None = Field(default=None, min_length=5, max_length=30, pattern=r"^[A-Za-z0-9-]+$")
    address: str | None = Field(default=None, min_length=5, max_length=150)
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=10, max_length=64)
    role: AdminRole | None = None
    status: AccountStatus | None = None
    employee_code: str | None = Field(default=None, max_length=30)
    position: str | None = Field(default=None, max_length=80)
    hire_date: date | None = None
    accept_terms: bool | None = None

    @field_validator("first_name", "last_name")
    @classmethod
    def validate_names(cls, value: str | None) -> str | None:
        if value is not None and (
            not value or not value[0].isalpha() or not all(ch.isalpha() or ch in " '-" for ch in value)
        ):
            raise ValueError("Utiliza letras, espacios, apóstrofes o guiones en el nombre.")
        return value

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value is None:
            return value
        digits = re.sub(r"\D", "", value)
        if not re.fullmatch(r"[0-9+()\s-]+", value) or not 7 <= len(digits) <= 15:
            raise ValueError("Ingresa un teléfono válido de 7 a 15 dígitos.")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return value
        if not re.search(r"[A-Z]", value):
            raise ValueError("La contraseña debe contener una mayúscula.")
        if not re.search(r"[a-z]", value):
            raise ValueError("La contraseña debe contener una minúscula.")
        if not re.search(r"\d", value):
            raise ValueError("La contraseña debe contener un número.")
        if not re.search(r"[^A-Za-z0-9\s]", value):
            raise ValueError("La contraseña debe contener un carácter especial.")
        return value

    @model_validator(mode="after")
    def validate_password_does_not_contain_name(self):
        if self.password:
            normalized_password = normalize_name(self.password)
            for full_name in (self.first_name or "", self.last_name or ""):
                for part in normalize_name(full_name).split():
                    if len(part) >= 3 and part in normalized_password:
                        raise ValueError("La contraseña no debe incluir el nombre ni el apellido.")
        return self


# -----------------------------------------------------------------------------
# ESQUEMAS PARA PRODUCTOS Y CATEGORÍAS
# -----------------------------------------------------------------------------

class AdminProductCreate(FrontendCompatibleSchema):
    name: str = Field(min_length=2, max_length=120)
    sku: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=5000)
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    category_id: int | None = None
    image_key: str | None = Field(default=None, max_length=60)
    status: AccountStatus = "active"
    quantity: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    minimum_quantity: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    unit: str = Field(default="unidad", min_length=1, max_length=20)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("El nombre del producto debe tener al menos 2 caracteres.")
        return value


class AdminProductUpdate(FrontendCompatibleSchema):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    sku: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=5000)
    price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    category_id: int | None = None
    image_key: str | None = Field(default=None, max_length=60)
    status: AccountStatus | None = None
    quantity: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    minimum_quantity: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    unit: str | None = Field(default=None, min_length=1, max_length=20)


class AdminCategoryCreate(FrontendCompatibleSchema):
    name: str = Field(min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=255)
