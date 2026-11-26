from datetime import date

import pytest
from pydantic import ValidationError

from app.models import ItemCategory
from app.schemas import ItemCreate, LoanCreate, RegisterIn


def test_item_create_normalizes_sku_and_defaults_available_quantity():
    item = ItemCreate(sku="  kit-001 ", name="Kit", category=ItemCategory.EQUIPMENT, total_qty=4)

    assert item.sku == "KIT-001"
    assert item.available_qty is None


@pytest.mark.parametrize(
    "values",
    [
        {"sku": "A", "name": "Valid name", "category": "EQUIPMENT", "total_qty": 1},
        {"sku": "SKU-1", "name": "X", "category": "EQUIPMENT", "total_qty": 1},
        {"sku": "SKU-1", "name": "Valid name", "category": "EQUIPMENT", "total_qty": -1},
    ],
)
def test_item_create_rejects_invalid_fields(values):
    with pytest.raises(ValidationError):
        ItemCreate(**values)


def test_loan_create_allows_same_day_booking():
    request = LoanCreate(item_id=1, start_date=date(2030, 1, 1), end_date=date(2030, 1, 1))

    assert request.start_date == request.end_date


def test_loan_create_rejects_end_date_before_start_date():
    with pytest.raises(ValidationError, match="end_date must be on or after start_date"):
        LoanCreate(item_id=1, start_date=date(2030, 1, 2), end_date=date(2030, 1, 1))


@pytest.mark.parametrize("password", ["short", "x" * 73])
def test_registration_rejects_password_outside_supported_length(password):
    with pytest.raises(ValidationError):
        RegisterIn(full_name="New User", email="new@campus.edu", password=password)
