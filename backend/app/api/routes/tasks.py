from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import task_out
from app.database.database import get_db
from app.models import Task
from app.schemas.task import TaskIn, TaskUpdateIn

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("")
def list_tasks(status_filter: str = "", priority: str = "", workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    stmt = select(Task).where(Task.business_id == business.id)
    if status_filter:
        stmt = stmt.where(Task.status == status_filter)
    if priority:
        stmt = stmt.where(Task.priority == priority)
    rows = sorted(db.execute(stmt).scalars().all(), key=lambda t: (t.status == "done", t.due_date or "9999"))
    return {
        "items": [task_out(t) for t in rows],
        "counts": {
            "open": len([t for t in rows if t.status == "open"]),
            "done": len([t for t in rows if t.status == "done"]),
            "overdue": len([t for t in rows if t.status == "open" and t.due_date and t.due_date[:10] < datetime.utcnow().date().isoformat()]),
        },
    }


@router.post("", status_code=201)
def create_task(payload: TaskIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    data = payload.model_dump()
    data["assignee_name"] = data.get("assignee_name") or user.full_name
    task = Task(business_id=business.id, **data)
    db.add(task)
    db.commit()
    return task_out(task)


@router.put("/{task_id}")
def update_task(task_id: str, payload: TaskUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    task = db.get(Task, task_id)
    if not task or task.business_id != business.id:
        raise HTTPException(status_code=404, detail="Task not found.")
    data = payload.model_dump(exclude_unset=True)
    if data.get("status") and data["status"] not in ("open", "done"):
        raise HTTPException(status_code=422, detail="Task status must be open or done.")
    for key, value in data.items():
        if value is not None:
            setattr(task, key, value)
    if task.status == "done" and not task.completed_at:
        task.completed_at = datetime.utcnow().isoformat()
    if task.status == "open":
        task.completed_at = ""
    db.commit()
    return task_out(task)


@router.delete("/{task_id}")
def delete_task(task_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    task = db.get(Task, task_id)
    if not task or task.business_id != business.id:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return {"detail": "Task deleted."}
