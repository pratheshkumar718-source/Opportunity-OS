"""Central orchestrator: selects an agent, executes it and records the run."""
from datetime import datetime

from app.agents import (
    discovery_agent,
    intelligence_agent,
    proposal_agent,
    qualification_agent,
    workflow_agent,
)
from app.agents.base import AgentContext, IntegrationNotConfigured, StepLog
from app.models import Agent, AgentRun

HANDLERS = {
    "discovery": discovery_agent.run,
    "intelligence": intelligence_agent.run,
    "qualification": qualification_agent.run,
    "proposal": proposal_agent.run,
    "workflow": workflow_agent.run,
}


def run_agent(db, business, agent: Agent, request: str, params: dict, user_name: str = ""):
    if agent.status == "paused":
        raise ValueError("This agent is paused. Resume it before running.")

    log = StepLog()
    run = AgentRun(
        business_id=business.id,
        agent_id=agent.id,
        agent_key=agent.key,
        request=request or agent.name,
        input=params or {},
        status="running",
        steps=[],
    )
    db.add(run)
    agent.current_task = request or f"Manual run of {agent.name}"
    db.commit()

    ctx = AgentContext(db, business, agent, params, log, user_name)
    handler = HANDLERS.get(agent.key)
    output, evidence = {}, []
    try:
        if not handler:
            raise ValueError(f"No handler registered for agent: {agent.key}")
        log.add("Orchestrator selected agent", detail=agent.name)
        output, evidence = handler(ctx)
        run.status = "success"
        log.add("Run complete", detail=output.get("summary", ""))
    except IntegrationNotConfigured as exc:
        run.status = "failed"
        run.error = str(exc)
        log.add("Integration unavailable", status="failed", detail=str(exc))
    except Exception as exc:  # noqa: BLE001 - surfaced in the run record
        run.status = "failed"
        run.error = f"{exc.__class__.__name__}: {exc}"
        log.add("Execution error", status="failed", detail=run.error)

    run.steps = log.steps
    run.output = output or {}
    run.evidence = evidence or []
    run.duration_ms = log.duration_ms()
    run.agent_key = agent.key
    agent.total_runs = (agent.total_runs or 0) + 1
    agent.last_run_at = datetime.utcnow()
    agent.current_task = ""
    db.commit()
    return run
