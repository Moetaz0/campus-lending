from datetime import date

import pytest
from fastapi import HTTPException
from sqlalchemy import select

from app.models import (
    AuditLog,
    Item,
    ItemCategory,
    ItemStatus,
    LoanRequest,
    LoanStatus,
    Role,
)
from app.schemas import ItemCreate, ItemUpdate, LoanCreate, UserCreate, UserUpdate
from app.security import verify_password
from app.services import audit, items, loans, users


@pytest.mark.parametrize(
    "total,available",
    [(-1, 0), (1, -1), (1, 2)],
)
def test_check_stock_rejects_negative_or_excess_available_quantity(total, available):
    with pytest.raises(HTTPException) as error:
        items.check_stock(total, available)

    assert error.value.status_code == 400


def test_create_item_defaults_available_stock_and_records_audit(db, admin):
    item = items.create_item(
        db,
        admin,
        ItemCreate(sku="kit-1", name="  Test Kit  ", category=ItemCategory.EQUIPMENT, total_qty=3),
    )

    assert item.sku == "KIT-1"
    assert item.name == "Test Kit"
    assert item.available_qty == 3
    log = db.scalar(select(AuditLog).where(AuditLog.entity_id == item.id))
    assert log.action == "ITEM_CREATE"
    assert log.actor_id == admin.id


def test_create_item_rejects_duplicate_sku(db, admin):
    payload = ItemCreate(sku="DUP-1", name="First Item", category=ItemCategory.EQUIPMENT, total_qty=1)
    items.create_item(db, admin, payload)

    with pytest.raises(HTTPException) as error:
        items.create_item(db, admin, payload)

    assert error.value.status_code == 409


def test_update_item_preserves_committed_units_when_total_changes(db, admin):
    item = items.create_item(
        db,
        admin,
        ItemCreate(
            sku="STOCK-1",
            name="Stock Item",
            category=ItemCategory.EQUIPMENT,
            total_qty=5,
            available_qty=2,
        ),
    )

    updated = items.update_item(db, admin, item, ItemUpdate(total_qty=6))

    assert updated.total_qty == 6
    assert updated.available_qty == 3


def test_update_item_rejects_total_below_committed_units(db, admin):
    item = items.create_item(
        db,
        admin,
        ItemCreate(
            sku="STOCK-2",
            name="Stock Item",
            category=ItemCategory.EQUIPMENT,
            total_qty=5,
            available_qty=2,
        ),
    )

    with pytest.raises(HTTPException) as error:
        items.update_item(db, admin, item, ItemUpdate(total_qty=2))

    assert error.value.status_code == 400


def test_create_user_normalizes_email_hashes_password_and_audits(db, admin):
    user = users.create_user(
        db,
        admin,
        UserCreate(
            full_name="  New User  ",
            email="NEW@CAMPUS.EDU",
            password="Passw0rd!",
            role=Role.STAFF,
        ),
    )

    assert user.full_name == "New User"
    assert user.email == "new@campus.edu"
    assert verify_password("Passw0rd!", user.hashed_password)
    log = db.scalar(select(AuditLog).where(AuditLog.entity_id == user.id))
    assert log.action == "USER_CREATE"
    assert log.actor_id == admin.id


def test_update_user_prevents_self_deactivation(db, admin):
    with pytest.raises(HTTPException) as error:
        users.update_user(db, admin, admin, UserUpdate(is_active=False))

    assert error.value.status_code == 400


def test_update_user_password_is_replaced_and_not_written_to_audit_details(db, admin, student):
    users.update_user(db, admin, student, UserUpdate(password="N3wPassword!"))

    assert verify_password("N3wPassword!", student.hashed_password)
    log = db.scalar(
        select(AuditLog)
        .where(AuditLog.entity_type == "User", AuditLog.entity_id == student.id)
        .order_by(AuditLog.id.desc())
    )
    assert log.details == '{"password": "changed"}'
    assert "N3wPassword!" not in log.details


def test_active_loan_count_includes_approved_and_overdue_only(db, student, staff):
    item = Item(
        sku="LOAN-COUNT",
        name="Loan Count Item",
        category=ItemCategory.EQUIPMENT,
        total_qty=5,
        available_qty=5,
        status=ItemStatus.ACTIVE,
    )
    db.add(item)
    db.flush()
    for status in (
        LoanStatus.APPROVED,
        LoanStatus.OVERDUE,
        LoanStatus.PENDING,
        LoanStatus.RETURNED,
        LoanStatus.REJECTED,
    ):
        db.add(
            LoanRequest(
                user_id=student.id,
                item_id=item.id,
                start_date=date(2030, 1, 1),
                end_date=date(2030, 1, 2),
                status=status,
            )
        )
    db.commit()

    assert loans.count_active_loans(db, student.id) == 2
    assert loans.count_active_loans(db, staff.id) == 0


def test_student_quota_rejects_three_active_loans_but_not_staff(db, student, staff):
    item = Item(
        sku="QUOTA-1",
        name="Quota Item",
        category=ItemCategory.EQUIPMENT,
        total_qty=3,
        available_qty=0,
    )
    db.add(item)
    db.flush()
    for _ in range(3):
        db.add(
            LoanRequest(
                user_id=student.id,
                item_id=item.id,
                start_date=date(2030, 1, 1),
                end_date=date(2030, 1, 2),
                status=LoanStatus.APPROVED,
            )
        )
    db.commit()

    with pytest.raises(HTTPException) as error:
        loans._check_quota(db, student)
    loans._check_quota(db, staff)

    assert error.value.status_code == 409


def test_overlap_check_allows_bookings_up_to_item_capacity(db, student):
    item = Item(
        sku="OVERLAP-1",
        name="Overlap Item",
        category=ItemCategory.EQUIPMENT,
        total_qty=2,
        available_qty=0,
    )
    db.add(item)
    db.flush()
    existing = LoanRequest(
        user_id=student.id,
        item_id=item.id,
        start_date=date(2030, 1, 1),
        end_date=date(2030, 1, 5),
        status=LoanStatus.APPROVED,
    )
    db.add(existing)
    db.flush()
    requested = LoanRequest(
        id=999,
        user_id=student.id,
        item_id=item.id,
        start_date=date(2030, 1, 3),
        end_date=date(2030, 1, 7),
        status=LoanStatus.PENDING,
    )

    loans._check_overlap(db, requested, item)

    db.add(
        LoanRequest(
            user_id=student.id,
            item_id=item.id,
            start_date=date(2030, 1, 2),
            end_date=date(2030, 1, 4),
            status=LoanStatus.OVERDUE,
        )
    )
    db.flush()
    with pytest.raises(HTTPException) as error:
        loans._check_overlap(db, requested, item)

    assert error.value.status_code == 409


def test_audit_record_serializes_structured_details(db, admin):
    audit.record(db, admin, "TEST_ACTION", "TestEntity", 7, {"count": 2})
    db.flush()

    log = db.scalar(select(AuditLog).where(AuditLog.action == "TEST_ACTION"))

    assert log.actor_id == admin.id
    assert log.entity_id == 7
    assert log.details == '{"count": 2}'
