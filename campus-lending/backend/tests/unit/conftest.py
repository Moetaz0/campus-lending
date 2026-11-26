import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "unit-test-secret"
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["SEED_ON_STARTUP"] = "false"

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import Role, User
from app.security import hash_password


@pytest.fixture()
def session_factory():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    engine.dispose()


@pytest.fixture()
def db(session_factory):
    session = session_factory()
    yield session
    session.close()


def _make_user(db, name: str, email: str, role: Role) -> User:
    user = User(
        full_name=name,
        email=email,
        hashed_password=hash_password("Passw0rd!"),
        role=role,
    )
    db.add(user)
    db.commit()
    return user


@pytest.fixture()
def admin(db):
    return _make_user(db, "Test Admin", "admin@campus.edu", Role.ADMIN)


@pytest.fixture()
def staff(db):
    return _make_user(db, "Test Staff", "staff@campus.edu", Role.STAFF)


@pytest.fixture()
def student(db):
    return _make_user(db, "Test Student", "student@campus.edu", Role.STUDENT)
