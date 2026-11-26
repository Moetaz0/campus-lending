from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Item, ItemStatus, LoanRequest, LoanStatus, Role, User
from ..schemas import LoanCreate
from . import audit
from .audit import Action

S = LoanStatus
ACTIVE_STATUSES = (S.APPROVED, S.OVERDUE)
STUDENT_ACTIVE_LOAN_QUOTA = 3

# Status workflow. REJECTED and RETURNED are terminal.
ALLOWED_TRANSITIONS: dict[LoanStatus, set[LoanStatus]] = {
    S.PENDING: {S.APPROVED, S.REJECTED},
    S.APPROVED: {S.RETURNED, S.OVERDUE},
    S.OVERDUE: {S.RETURNED},
    S.REJECTED: set(),
    S.RETURNED: set(),
}


def get_loan(db: Session, loan_id: int, lock: bool = False) -> LoanRequest:
    loan = db.get(LoanRequest, loan_id, with_for_update=True if lock else None)
    if loan is None:
        raise HTTPException(404, "Loan request not found")
    return loan


def _assert_transition(loan: LoanRequest, target: LoanStatus) -> None:
    if target not in ALLOWED_TRANSITIONS[loan.status]:
        raise HTTPException(409, f"Invalid status change: {loan.status.value} -> {target.value}")


def count_active_loans(db: Session, user_id: int) -> int:
    return db.scalar(
        select(func.count(LoanRequest.id)).where(
            LoanRequest.user_id == user_id, LoanRequest.status.in_(ACTIVE_STATUSES)
        )
    ) or 0


def _check_quota(db: Session, user: User) -> None:
    """Business rule 3: a STUDENT may hold at most 3 APPROVED/OVERDUE loans."""
    if user.role == Role.STUDENT and count_active_loans(db, user.id) >= STUDENT_ACTIVE_LOAN_QUOTA:
        raise HTTPException(
            409, f"Active loan quota reached: students can hold at most {STUDENT_ACTIVE_LOAN_QUOTA} active loans"
        )


def _check_overlap(db: Session, loan: LoanRequest, item: Item) -> None:
    """Business rule 4: bookings of one item may not overlap beyond its capacity.

    For rooms (total_qty = 1) any overlap is rejected. For equipment with several
    units, overlapping bookings are allowed only up to total_qty at the same time.
    """
    overlapping = db.scalar(
        select(func.count(LoanRequest.id)).where(
            LoanRequest.item_id == item.id,
            LoanRequest.id != loan.id,
            LoanRequest.status.in_(ACTIVE_STATUSES),
            LoanRequest.start_date <= loan.end_date,
            LoanRequest.end_date >= loan.start_date,
        )
    ) or 0
    if overlapping >= item.total_qty:
        raise HTTPException(409, "Requested dates overlap with an existing approved booking for this item")


def create_request(db: Session, user: User, data: LoanCreate) -> LoanRequest:
    item = db.get(Item, data.item_id)
    if item is None:
        raise HTTPException(404, "Item not found")
    if item.status != ItemStatus.ACTIVE:
        raise HTTPException(409, f"Item is not available for requests (status: {item.status.value})")
    _check_quota(db, user)
    loan = LoanRequest(
        user_id=user.id, item_id=item.id, start_date=data.start_date, end_date=data.end_date,
        notes=data.notes, status=S.PENDING,
    )
    db.add(loan)
    db.flush()
    audit.record(db, user, Action.LOAN_CREATE, "LoanRequest", loan.id, {"item_id": item.id})
    db.commit()
    return loan


def approve(db: Session, actor: User, loan_id: int) -> LoanRequest:
    loan = get_loan(db, loan_id, lock=True)
    _assert_transition(loan, S.APPROVED)
    item = db.execute(select(Item).where(Item.id == loan.item_id).with_for_update()).scalar_one()
    if item.status != ItemStatus.ACTIVE:
        raise HTTPException(409, f"Item is not available (status: {item.status.value})")
    _check_quota(db, loan.user)
    _check_overlap(db, loan, item)
    if item.available_qty < 1:
        raise HTTPException(409, "Item is out of stock")
    item.available_qty -= 1
    loan.status = S.APPROVED
    audit.record(db, actor, Action.LOAN_APPROVE, "LoanRequest", loan.id, {"item_id": item.id, "available_qty": item.available_qty})
    db.commit()
    return loan


def reject(db: Session, actor: User, loan_id: int) -> LoanRequest:
    loan = get_loan(db, loan_id, lock=True)
    _assert_transition(loan, S.REJECTED)
    loan.status = S.REJECTED
    audit.record(db, actor, Action.LOAN_REJECT, "LoanRequest", loan.id)
    db.commit()
    return loan


def mark_returned(db: Session, actor: User, loan_id: int) -> LoanRequest:
    loan = get_loan(db, loan_id, lock=True)
    _assert_transition(loan, S.RETURNED)
    item = db.execute(select(Item).where(Item.id == loan.item_id).with_for_update()).scalar_one()
    if item.available_qty + 1 > item.total_qty:
        raise HTTPException(409, "Cannot return: item stock is already at full capacity")
    item.available_qty += 1
    loan.status = S.RETURNED
    audit.record(db, actor, Action.LOAN_RETURN, "LoanRequest", loan.id, {"item_id": item.id, "available_qty": item.available_qty})
    db.commit()
    return loan


def mark_overdue(db: Session, actor: User, loan_id: int) -> LoanRequest:
    loan = get_loan(db, loan_id, lock=True)
    _assert_transition(loan, S.OVERDUE)
    loan.status = S.OVERDUE
    audit.record(db, actor, Action.LOAN_OVERDUE, "LoanRequest", loan.id)
    db.commit()
    return loan
