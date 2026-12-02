from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.orchestrator import run_agent
from app.api.deps import get_current_user, get_workspace
from app.api.serialize import agent_out, agent_run_out
from app.database.database import get_db
from app.models import Agent, AgentRun
from app.schemas.agent import AgentRunIn

router = APIRouter(prefix="/agents", tags=["agents"])


def _stats(db: Session, agent_id: str) -> dict:
    runs = db.execute(
        select(AgentRun).where(AgentRun.agent_id == agent_id).order_by(AgentRun.created_at.desc())
    ).scalars().all()
    if not runs:
        return {"success_rate": None, "avg_duration_ms": None, "last_status": None}
    successes = len([r for r in runs if r.status == "success"])
    return {
        "success_rate": round(successes / len(runs) * 100),
        "avg_duration_ms": round(sum(r.duration_ms or 0 for r in runs) / len(runs)),
        "last_status": runs[0].status,
    }


@router.get("")
def list_agents(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    agents = db.execute(select(Agent).where(Agent.business_id == business.id)).scalars().all()
    return {"items": [agent_out(a, _stats(db, a.id)) for a in agents]}


@router.get("/runs")
def all_runs(limit: int = 30, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(
        select(AgentRun).where(AgentRun.business_id == business.id)
        .order_by(AgentRun.created_at.desc()).limit(min(limit, 100))
    ).scalars().all()
    return {"items": [agent_run_out(r) for r in rows]}


@router.get("/runs/{run_id}")
def get_run(run_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    run = db.get(AgentRun, run_id)
    if not run or run.business_id != business.id:
        raise HTTPException(status_code=404, detail="Agent run not found.")
    return agent_run_out(run)


@router.get("/{agent_id}")
def get_agent(agent_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    agent = db.get(Agent, agent_id)
    if not agent or agent.business_id != business.id:
        raise HTTPException(status_code=404, detail="Agent not found.")
    runs = db.execute(
        select(AgentRun).where(AgentRun.agent_id == agent.id).order_by(AgentRun.created_at.desc()).limit(20)
    ).scalars().all()
    return {**agent_out(agent, _stats(db, agent.id)), "runs": [agent_run_out(r) for r in runs]}


@router.post("/{agent_id}/run")
def run(agent_id: str, payload: AgentRunIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    agent = db.get(Agent, agent_id)
    if not agent or agent.business_id != business.id:
        raise HTTPException(status_code=404, detail="Agent not found.")
    try:
        result = run_agent(db, business, agent, payload.request, payload.params, user.full_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return agent_run_out(result)


@router.post("/{agent_id}/pause")
def pause(agent_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    agent = db.get(Agent, agent_id)
    if not agent or agent.business_id != business.id:
        raise HTTPException(status_code=404, detail="Agent not found.")
    agent.status = "paused"
    db.commit()
    return agent_out(agent, _stats(db, agent.id))


@router.post("/{agent_id}/resume")
def resume(agent_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    agent = db.get(Agent, agent_id)
    if not agent or agent.business_id != business.id:
        raise HTTPException(status_code=404, detail="Agent not found.")
    agent.status = "active"
    db.commit()
    return agent_out(agent, _stats(db, agent.id))
