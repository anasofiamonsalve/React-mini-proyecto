import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


def normalize_name(value: str) -> str:
    normalized = unicodedata.normalize("NFD", value)
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn").lower().strip()


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class FrontendCompatibleSchema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        str_strip_whitespace=True,
    )


class RegisterRequest(FrontendCompatibleSchema):
    first_name: str = Field(min_length=2, max_length=50)
    last_name: str = Field(min_length=2, max_length=50)
    document_type: Literal["CC", "TI", "CE", "PASAPORTE", "PPT"]
    document_number: str = Field(min_length=5, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    address: str = Field(min_length=5, max_length=100)
    phone: str = Field(min_length=7, max_length=20)
    email: EmailStr
    password: str = Field(min_length=10, max_length=64)
    confirm_password: str = Field(min_length=10, max_length=64)
    accept_terms: bool

    @field_validator("first_name", "last_name")
    @classmethod
    def validate_person_name(cls, value: str) -> str:
        if not value or not value[0].isalpha() or not all(ch.isalpha() or ch in " '-" for ch in value):
            raise ValueError("Utiliza únicamente letras, espacios, apóstrofes o guiones.")
        return value

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)
        if not re.fullmatch(r"[0-9+()\s-]+", value) or not 7 <= len(digits) <= 15:
            raise ValueError("Ingresa un teléfono válido de 7 a 15 dígitos.")
        return value

    @model_validator(mode="after")
    def validate_password_and_consent(self):
        password = self.password
        if not re.search(r"[A-Z]", password):
            raise ValueError("La contraseña debe contener una mayúscula.")
        if not re.search(r"[a-z]", password):
            raise ValueError("La contraseña debe contener una minúscula.")
        if not re.search(r"\d", password):
            raise ValueError("La contraseña debe contener un número.")
        if not re.search(r"[^A-Za-z0-9\s]", password):
            raise ValueError("La contraseña debe contener un carácter especial.")
        if self.confirm_password != password:
            raise ValueError("Las contraseñas no coinciden.")
        if not self.accept_terms:
            raise ValueError("Debes aceptar el tratamiento de datos personales.")

        normalized_password = normalize_name(password)
        if any(
            len(part) >= 3 and part in normalized_password
            for full_name in (self.first_name, self.last_name)
            for part in normalize_name(full_name).split()
        ):
            raise ValueError("La contraseña no debe incluir tu nombre ni apellido.")
        return self


class LoginRequest(FrontendCompatibleSchema):
    email: EmailStr
    password: str = Field(min_length=1, max_length=64)
    remember_me: bool = False


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    email: EmailStr
    status: str


class AuthenticatedUser(UserSummary):
    role: str
    permissions: list[str] = Field(default_factory=list)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthenticatedUser


class MessageResponse(BaseModel):
    message: str
