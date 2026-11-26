from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import select

from ..deps import DB, AdminUser, CurrentUser
from ..models import Item, ItemCategory, ItemStatus
from ..schemas import ItemCreate, ItemOut, ItemUpdate
from ..services import items

router = APIRouter(prefix="/items", tags=["items"])


def _get(db, item_id: int) -> Item:
    item = db.get(Item, item_id)
    if item is None:
        raise HTTPException(404, "Item not found")
    return item


@router.get("", response_model=list[ItemOut])
def list_items(
    db: DB,
    _: CurrentUser,
    q: str | None = Query(None, description="Keyword matched against name, SKU and location"),
    category: ItemCategory | None = None,
    status: ItemStatus | None = None,
    available: bool | None = Query(None, description="true = bookable now; false = fully booked"),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
) -> list[Item]:
    stmt = select(Item).order_by(Item.name)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(Item.name.ilike(like) | Item.sku.ilike(like) | Item.location.ilike(like))
    if category:
        stmt = stmt.where(Item.category == category)
    if status:
        stmt = stmt.where(Item.status == status)
    if available is True:
        stmt = stmt.where(Item.available_qty > 0, Item.status == ItemStatus.ACTIVE)
    elif available is False:
        stmt = stmt.where(Item.available_qty == 0)
    return list(db.scalars(stmt.offset(skip).limit(limit)))


@router.post("", response_model=ItemOut, status_code=201)
def create_item(payload: ItemCreate, db: DB, admin: AdminUser) -> Item:
    return items.create_item(db, admin, payload)


@router.get("/{item_id}", response_model=ItemOut)
def get_item(item_id: int, db: DB, _: CurrentUser) -> Item:
    return _get(db, item_id)


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(item_id: int, payload: ItemUpdate, db: DB, admin: AdminUser) -> Item:
    return items.update_item(db, admin, _get(db, item_id), payload)


@router.delete("/{item_id}", status_code=204)
def delete_item(item_id: int, db: DB, admin: AdminUser) -> Response:
    items.delete_item(db, admin, _get(db, item_id))
    return Response(status_code=204)
