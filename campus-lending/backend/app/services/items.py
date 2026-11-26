from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import Item, LoanRequest, User
from ..schemas import ItemCreate, ItemUpdate
from . import audit
from .audit import Action


def check_stock(total: int, available: int) -> None:
    """Business rule 2 (stock non-negativity): 0 <= available_qty <= total_qty."""
    if total < 0 or available < 0:
        raise HTTPException(400, "Quantities cannot be negative")
    if available > total:
        raise HTTPException(400, "available_qty cannot exceed total_qty")


def _sku_taken(db: Session, sku: str, exclude_id: int | None = None) -> bool:
    stmt = select(Item.id).where(Item.sku == sku)
    if exclude_id is not None:
        stmt = stmt.where(Item.id != exclude_id)
    return db.scalar(stmt) is not None


def create_item(db: Session, actor: User, data: ItemCreate) -> Item:
    """Business rule 1 (unique SKU): duplicates are rejected with HTTP 409."""
    if _sku_taken(db, data.sku):
        raise HTTPException(409, f"SKU '{data.sku}' already exists")
    available = data.total_qty if data.available_qty is None else data.available_qty
    check_stock(data.total_qty, available)
    item = Item(
        sku=data.sku, name=data.name.strip(), category=data.category, total_qty=data.total_qty,
        available_qty=available, location=data.location, status=data.status,
    )
    db.add(item)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, f"SKU '{data.sku}' already exists")
    audit.record(db, actor, Action.ITEM_CREATE, "Item", item.id, {"sku": item.sku, "name": item.name})
    db.commit()
    return item


def update_item(db: Session, actor: User, item: Item, data: ItemUpdate) -> Item:
    # An explicit null never overwrites a column; only available_qty uses null to mean "recompute".
    changes = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None or k == "available_qty"}
    if "sku" in changes and _sku_taken(db, changes["sku"], exclude_id=item.id):
        raise HTTPException(409, f"SKU '{changes['sku']}' already exists")

    new_total = changes.get("total_qty", item.total_qty)
    on_loan = item.total_qty - item.available_qty  # units currently committed to loans
    if "available_qty" in changes and changes["available_qty"] is not None:
        new_available = changes["available_qty"]
    else:
        new_available = new_total - on_loan
        if new_available < 0:
            raise HTTPException(400, f"total_qty cannot be lower than the {on_loan} unit(s) currently on loan")
    check_stock(new_total, new_available)

    for key, value in changes.items():
        setattr(item, key, value)
    item.total_qty, item.available_qty = new_total, new_available
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Update violates a uniqueness or stock constraint")
    audit.record(db, actor, Action.ITEM_UPDATE, "Item", item.id, {k: getattr(v, "value", v) for k, v in changes.items()})
    db.commit()
    return item


def delete_item(db: Session, actor: User, item: Item) -> None:
    if db.scalar(select(LoanRequest.id).where(LoanRequest.item_id == item.id).limit(1)) is not None:
        raise HTTPException(409, "Item has loan history; set its status to RETIRED instead of deleting it")
    audit.record(db, actor, Action.ITEM_DELETE, "Item", item.id, {"sku": item.sku, "name": item.name})
    db.delete(item)
    db.commit()
