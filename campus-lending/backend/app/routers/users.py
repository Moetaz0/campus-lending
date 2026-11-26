from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import select

from ..deps import DB, AdminUser
from ..models import Role, User
from ..schemas import UserCreate, UserOut, UserUpdate
from ..services import users

router = APIRouter(prefix="/users", tags=["users"])


def _get(db, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "User not found")
    return user


@router.get("", response_model=list[UserOut])
def list_users(
    db: DB, _: AdminUser, q: str | None = None, role: Role | None = None,
    skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500),
) -> list[User]:
    stmt = select(User).order_by(User.id)
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(User.email.ilike(like) | User.full_name.ilike(like))
    if role:
        stmt = stmt.where(User.role == role)
    return list(db.scalars(stmt.offset(skip).limit(limit)))


@router.post("", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: DB, admin: AdminUser) -> User:
    return users.create_user(db, admin, payload)


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: DB, _: AdminUser) -> User:
    return _get(db, user_id)


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: int, payload: UserUpdate, db: DB, admin: AdminUser) -> User:
    return users.update_user(db, admin, _get(db, user_id), payload)


@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, db: DB, admin: AdminUser) -> Response:
    users.delete_user(db, admin, _get(db, user_id))
    return Response(status_code=204)
