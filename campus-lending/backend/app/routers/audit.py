from fastapi import APIRouter, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..deps import DB, AdminUser
from ..models import AuditLog
from ..schemas import AuditOut

router = APIRouter(prefix="/audit-logs", tags=["audit"])


@router.get("", response_model=list[AuditOut])
def list_audit_logs(
    db: DB,
    _: AdminUser,
    action: str | None = None,
    entity_type: str | None = None,
    actor_id: int | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
) -> list[AuditOut]:
    stmt = select(AuditLog).options(selectinload(AuditLog.actor)).order_by(AuditLog.id.desc())
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    if actor_id:
        stmt = stmt.where(AuditLog.actor_id == actor_id)
    return [
        AuditOut(
            id=r.id, actor_id=r.actor_id, actor_name=r.actor.full_name if r.actor else None,
            action=r.action, entity_type=r.entity_type, entity_id=r.entity_id,
            details=r.details, created_at=r.created_at,
        )
        for r in db.scalars(stmt.offset(skip).limit(limit))
    ]
