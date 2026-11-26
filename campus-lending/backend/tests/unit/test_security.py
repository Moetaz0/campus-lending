from datetime import datetime, timedelta, timezone

import jwt

from app.config import settings
from app.models import Role
from app.security import create_access_token, decode_token, hash_password, verify_password


def test_password_hash_verifies_only_the_original_password():
    hashed = hash_password("Passw0rd!")

    assert hashed != "Passw0rd!"
    assert verify_password("Passw0rd!", hashed)
    assert not verify_password("incorrect", hashed)


def test_access_token_round_trips_user_identity_and_role():
    token = create_access_token(42, Role.STAFF)
    payload = decode_token(token)

    assert payload is not None
    assert payload["sub"] == "42"
    assert payload["role"] == "STAFF"
    assert payload["exp"] > datetime.now(timezone.utc).timestamp()


def test_decode_token_returns_none_for_malformed_and_expired_tokens():
    expired = jwt.encode(
        {"sub": "42", "role": "STUDENT", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.secret_key,
        algorithm=settings.jwt_algorithm,
    )

    assert decode_token("not-a-jwt") is None
    assert decode_token(expired) is None
