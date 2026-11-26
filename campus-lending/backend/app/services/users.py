from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import LoanRequest, Role, User
from ..schemas import UserCreate, UserUpdate
from ..security import hash_password
from . import audit
from .audit import Action


def _email_taken(db: Session, email: str) -> bool:
    return db.scalar(select(User.id).where(User.email == email)) is not None


def create_user(db: Session, actor: User | None, data: UserCreate, action: str = Action.USER_CREATE) -> User:
    """Business rule 1 (unique email): duplicates are rejected with HTTP 409."""
    email = data.email.lower()
    if _email_taken(db, email):
        raise HTTPException(409, f"Email '{email}' is already registered")
    user = User(
        full_name=data.full_name.strip(),
        email=email,
        hashed_password=hash_password(data.password),
        role=data.role,
        is_active=data.is_active,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, f"Email '{email}' is already registered")
    audit.record(db, actor or user, action, "User", user.id, {"email": email, "role": user.role.value})
    db.commit()
    return user


def update_user(db: Session, actor: User, user: User, data: UserUpdate) -> User:
    changes = data.model_dump(exclude_unset=True)
    if user.id == actor.id and (
        changes.get("is_active") is False or ("role" in changes and changes["role"] != actor.role)
    ):
        raise HTTPException(400, "You cannot deactivate or change the role of your own account")
    password = changes.pop("password", None)
    for key, value in changes.items():
        setattr(user, key, value)
    if password:
        user.hashed_password = hash_password(password)
    audit.record(
        db, actor, Action.USER_UPDATE, "User", user.id,
        {k: (v.value if isinstance(v, Role) else v) for k, v in changes.items()} | ({"password": "changed"} if password else {}),
    )
    db.commit()
    return user


def delete_user(db: Session, actor: User, user: User) -> None:
    if user.id == actor.id:
        raise HTTPException(400, "You cannot delete your own account")
    if db.scalar(select(LoanRequest.id).where(LoanRequest.user_id == user.id).limit(1)) is not None:
        raise HTTPException(409, "User has loan history; deactivate the account instead of deleting it")
    audit.record(db, actor, Action.USER_DELETE, "User", user.id, {"email": user.email})
    db.delete(user)
    db.commit()
