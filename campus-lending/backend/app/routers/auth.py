from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from ..deps import DB, CurrentUser
from ..models import Role, User
from ..schemas import LoginIn, RegisterIn, TokenOut, UserCreate, UserOut
from ..security import create_access_token, verify_password
from ..services import audit, users
from ..services.audit import Action

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, db: DB) -> TokenOut:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.hashed_password):
        audit.record(db, user, Action.LOGIN_FAILED, "User", user.id if user else None, {"email": payload.email.lower()})
        db.commit()
        raise HTTPException(401, "Incorrect email or password", headers={"WWW-Authenticate": "Bearer"})
    if not user.is_active:
        raise HTTPException(403, "This account has been deactivated")
    audit.record(db, user, Action.LOGIN, "User", user.id)
    db.commit()
    return TokenOut(access_token=create_access_token(user.id, user.role), user=UserOut.model_validate(user))


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterIn, db: DB) -> User:
    """Self-service sign-up. Always creates a STUDENT; roles are assigned by admins."""
    data = UserCreate(**payload.model_dump(), role=Role.STUDENT)
    return users.create_user(db, None, data, action=Action.USER_REGISTER)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user
