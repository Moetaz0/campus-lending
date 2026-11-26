from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..deps import DB, CurrentUser, StaffUser, StudentUser
from ..models import LoanRequest, LoanStatus, Role
from ..schemas import LoanCreate, LoanOut
from ..services import loans

router = APIRouter(prefix="/loans", tags=["loans"])


def _base_stmt():
    return (
        select(LoanRequest)
        .options(selectinload(LoanRequest.user), selectinload(LoanRequest.item))
        .order_by(LoanRequest.id.desc())
    )


@router.post("", response_model=LoanOut, status_code=201)
def create_loan(payload: LoanCreate, db: DB, student: StudentUser) -> LoanRequest:
    return loans.create_request(db, student, payload)


@router.get("", response_model=list[LoanOut])
def list_loans(
    db: DB,
    user: CurrentUser,
    status_filter: LoanStatus | None = Query(None, alias="status"),
    item_id: int | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
) -> list[LoanRequest]:
    """Students see only their own requests; staff and admins see everyone's."""
    stmt = _base_stmt()
    if user.role == Role.STUDENT:
        stmt = stmt.where(LoanRequest.user_id == user.id)
    if status_filter:
        stmt = stmt.where(LoanRequest.status == status_filter)
    if item_id:
        stmt = stmt.where(LoanRequest.item_id == item_id)
    return list(db.scalars(stmt.offset(skip).limit(limit)))


@router.get("/active", response_model=list[LoanOut])
def active_loans(db: DB, _: StaffUser) -> list[LoanRequest]:
    stmt = _base_stmt().where(LoanRequest.status.in_(loans.ACTIVE_STATUSES))
    return list(db.scalars(stmt))


@router.get("/{loan_id}", response_model=LoanOut)
def get_loan(loan_id: int, db: DB, user: CurrentUser) -> LoanRequest:
    loan = loans.get_loan(db, loan_id)
    if user.role == Role.STUDENT and loan.user_id != user.id:
        raise HTTPException(403, "You can only view your own loan requests")
    return loan


@router.post("/{loan_id}/approve", response_model=LoanOut)
def approve(loan_id: int, db: DB, staff: StaffUser) -> LoanRequest:
    return loans.approve(db, staff, loan_id)


@router.post("/{loan_id}/reject", response_model=LoanOut)
def reject(loan_id: int, db: DB, staff: StaffUser) -> LoanRequest:
    return loans.reject(db, staff, loan_id)


@router.post("/{loan_id}/return", response_model=LoanOut)
def mark_returned(loan_id: int, db: DB, staff: StaffUser) -> LoanRequest:
    return loans.mark_returned(db, staff, loan_id)


@router.post("/{loan_id}/overdue", response_model=LoanOut)
def mark_overdue(loan_id: int, db: DB, staff: StaffUser) -> LoanRequest:
    return loans.mark_overdue(db, staff, loan_id)
