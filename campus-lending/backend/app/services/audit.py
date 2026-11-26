import json
from typing import Any

from sqlalchemy.orm import Session

from ..models import AuditLog, User


class Action:
    LOGIN = "LOGIN"
    LOGIN_FAILED = "LOGIN_FAILED"
    USER_REGISTER = "USER_REGISTER"
    USER_CREATE = "USER_CREATE"
    USER_UPDATE = "USER_UPDATE"
    USER_DELETE = "USER_DELETE"
    ITEM_CREATE = "ITEM_CREATE"
    ITEM_UPDATE = "ITEM_UPDATE"
    ITEM_DELETE = "ITEM_DELETE"
    LOAN_CREATE = "LOAN_CREATE"
    LOAN_APPROVE = "LOAN_APPROVE"
    LOAN_REJECT = "LOAN_REJECT"
    LOAN_RETURN = "LOAN_RETURN"
    LOAN_OVERDUE = "LOAN_OVERDUE"


def record(
    db: Session,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    details: Any = None,
) -> None:
    """Stage an audit row in the caller's transaction (the caller commits)."""
    if details is not None and not isinstance(details, str):
        details = json.dumps(details, default=str)
    db.add(
        AuditLog(
            actor_id=actor.id if actor else None,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
        )
    )
