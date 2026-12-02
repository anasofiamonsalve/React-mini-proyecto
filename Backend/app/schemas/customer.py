from datetime import date

from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class CustomerReservationCreate(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        str_strip_whitespace=True,
    )

    product_id: int = Field(gt=0)
    quantity: int = Field(default=1, ge=1, le=20)
    expected_date: date | None = None
    cake_size: str = Field(default="Por definir", min_length=2, max_length=40)
    flavor: str = Field(default="Por definir", min_length=2, max_length=80)
    filling: str = Field(default="Por definir", min_length=2, max_length=80)
    decoration: str = Field(default="Por definir", min_length=2, max_length=180)
    notes: str = Field(default="", max_length=1000)
