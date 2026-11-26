from datetime import date, datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, model_validator

from .models import ItemCategory, ItemStatus, LoanStatus, Role


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- users / auth ---------------------------------------------------------
class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserCreate(RegisterIn):
    role: Role = Role.STUDENT
    is_active: bool = True


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=120)
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = Field(None, min_length=8, max_length=72)


class UserOut(ORM):
    id: int
    full_name: str
    email: str
    role: Role
    is_active: bool
    created_at: datetime


class UserBrief(ORM):
    id: int
    full_name: str
    email: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- items ----------------------------------------------------------------
def _norm_sku(v: str) -> str:
    return v.strip().upper()


Sku = Annotated[str, Field(min_length=2, max_length=40), AfterValidator(_norm_sku)]


class ItemCreate(BaseModel):
    sku: Sku
    name: str = Field(min_length=2, max_length=120)
    category: ItemCategory
    total_qty: int = Field(ge=0, le=10000)
    available_qty: int | None = Field(None, ge=0, le=10000)
    location: str = Field("", max_length=120)
    status: ItemStatus = ItemStatus.ACTIVE


class ItemUpdate(BaseModel):
    sku: Sku | None = None
    name: str | None = Field(None, min_length=2, max_length=120)
    category: ItemCategory | None = None
    total_qty: int | None = Field(None, ge=0, le=10000)
    available_qty: int | None = Field(None, ge=0, le=10000)
    location: str | None = Field(None, max_length=120)
    status: ItemStatus | None = None


class ItemOut(ORM):
    id: int
    sku: str
    name: str
    category: ItemCategory
    total_qty: int
    available_qty: int
    location: str
    status: ItemStatus


class ItemBrief(ORM):
    id: int
    sku: str
    name: str
    category: ItemCategory


# ---- loans ----------------------------------------------------------------
class LoanCreate(BaseModel):
    item_id: int
    start_date: date
    end_date: date
    notes: str | None = Field(None, max_length=500)

    @model_validator(mode="after")
    def _dates_ordered(self) -> "LoanCreate":
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class LoanOut(ORM):
    id: int
    user_id: int
    item_id: int
    start_date: date
    end_date: date
    status: LoanStatus
    notes: str | None
    created_at: datetime
    user: UserBrief
    item: ItemBrief


# ---- dashboard / audit ----------------------------------------------------
class DashboardOut(BaseModel):
    total_items: int
    available_items: int
    pending_requests: int
    active_loans: int
    overdue_count: int
    loans_by_status: dict[str, int]
    category: ItemCategory | None = None


class AuditOut(BaseModel):
    id: int
    actor_id: int | None
    actor_name: str | None
    action: str
    entity_type: str
    entity_id: int | None
    details: str | None
    created_at: datetime
