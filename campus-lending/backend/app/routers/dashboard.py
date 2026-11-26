from fastapi import APIRouter
from sqlalchemy import func, select

from ..deps import DB, StaffUser
from ..models import Item, ItemCategory, ItemStatus, LoanRequest, LoanStatus
from ..schemas import DashboardOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardOut)
def summary(db: DB, _: StaffUser, category: ItemCategory | None = None) -> DashboardOut:
    item_filter = [Item.category == category] if category else []
    total_items = db.scalar(select(func.count(Item.id)).where(*item_filter)) or 0
    available_items = db.scalar(
        select(func.count(Item.id)).where(
            Item.available_qty > 0, Item.status == ItemStatus.ACTIVE, *item_filter
        )
    ) or 0
    rows = db.execute(
        select(LoanRequest.status, func.count(LoanRequest.id))
        .join(Item, Item.id == LoanRequest.item_id)
        .where(*item_filter)
        .group_by(LoanRequest.status)
    ).all()
    by_status = {s.value: 0 for s in LoanStatus}
    for status, count in rows:
        by_status[status.value] = count
    return DashboardOut(
        total_items=total_items,
        available_items=available_items,
        pending_requests=by_status["PENDING"],
        active_loans=by_status["APPROVED"] + by_status["OVERDUE"],
        overdue_count=by_status["OVERDUE"],
        loans_by_status=by_status,
        category=category,
    )
