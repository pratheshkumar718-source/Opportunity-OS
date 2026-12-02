import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Settings2,
  Terminal,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { get, post } from "@/lib/api";
import type { Agent, AgentRun, Company, Opportunity, Paginated, Workflow } from "@/lib/types";
import { cn, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Progress, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Select, Textarea } from "@/components/ui/input";

const PROVIDER_HINT: Record<string, string> = {
  discovery: "Requires Olostep",
  intelligence: "Requires Crustdata",
  qualification: "Deterministic rules engine",
  proposal: "Templates + optional LLM",
  workflow: "Local rules + optional n8n",
};

export default function Agents() {
  const queryClient = useQueryClient();
  const [runTarget, setRunTarget] = useState<Agent | null>(null);
  const [detailTarget, setDetailTarget] = useState<Agent | null>(null);
  const [runRequest, setRunRequest] = useState("");
  const [params, setParams] = useState({ opportunity_id: "", company_id: "", workflow_id: "" });
  const [runDetail, setRunDetail] = useState<AgentRun | null>(null);

  const agents = useQuery({
    queryKey: ["agents"],
    queryFn: () => get<{ items: Agent[] }>("/agents"),
  });

  const runs = useQuery({
    queryKey: ["agent-runs"],
    queryFn: () => get<{ items: AgentRun[] }>("/agents/runs?limit=20"),
  });

  const opportunities = useQuery({
    queryKey: ["opportunities", "agent-select"],
    queryFn: () => get<Paginated<Opportunity>>("/opportunities?page_size=100"),
  });

  const companies = useQuery({
    queryKey: ["companies", "agent-select"],
    queryFn: () => get<{ items: Company[] }>("/companies"),
  });

  const workflows = useQuery({
    queryKey: ["workflows", "agent-select"],
    queryFn: () => get<{ items: Workflow[] }>("/automation/workflows"),
  });

  const run = useMutation({
    mutationFn: (agent: Agent) =>
      post<AgentRun>(`/agents/${agent.id}/run`, {
        request: runRequest || `Manual run of ${agent.name}`,
        params: Object.fromEntries(Object.entries(params).filter(([, value]) => value)),
      }),
    onSuccess: (data) => {
      if (data.status === "success") toast.success("Agent run completed");
      else toast.error(data.error || "Agent run failed");
      setRunTarget(null);
      setDetailTarget(null);
      setRunRequest("");
      setParams({ opportunity_id: "", company_id: "", workflow_id: "" });
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      void queryClient.invalidateQueries({ queryKey: ["agent-runs"] });
      setRunDetail(data);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not start agent"),
  });

  const toggle = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "pause" | "resume" }) => post(`/agents/${id}/${action}`),
    onSuccess: () => {
      toast.success("Agent state updated");
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update agent"),
  });

  function closeRun() {
    setRunTarget(null);
    setRunRequest("");
    setParams({ opportunity_id: "", company_id: "", workflow_id: "" });
  }

  const agentList = agents.data?.items ?? [];
  const totalRuns = agentList.reduce((sum, agent) => sum + agent.total_runs, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI agents"
        description="Five specialised agents with recorded execution history. Nothing runs without a request or a schedule."
        actions={<Link to="/app/integrations"><Button size="sm" variant="secondary"><Settings2 className="h-3.5 w-3.5" /> Agent integrations</Button></Link>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="text-[11px] text-muted">Configured agents</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">{agentList.length}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[11px] text-muted">Recorded executions</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">{totalRuns}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[11px] text-muted">Currently running</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">{agentList.filter((agent) => agent.current_task).length}</p>
        </div>
      </div>

      {agents.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[210px]" />)}
        </div>
      ) : agents.isError ? (
        <ErrorState message={agents.error instanceof Error ? agents.error.message : "Could not load agents."} onRetry={() => agents.refetch()} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {agentList.map((agent) => (
            <Card key={agent.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/[0.08] text-accent">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13.5px] font-semibold text-ink">{agent.name}</p>
                      <Badge tone={agent.status === "active" ? "success" : "warning"}>{titleCase(agent.status)}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">{agent.provider}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[18px] font-semibold leading-none tracking-[-0.02em] text-ink">{agent.success_rate ?? "—"}{agent.success_rate !== null ? "%" : ""}</p>
                  <p className="text-[10px] text-muted">success rate</p>
                </div>
              </div>

              <p className="px-4 text-[11.5px] leading-5 text-muted">{agent.description}</p>

              <div className="mt-3 grid grid-cols-3 gap-2 px-4">
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Runs</p>
                  <p className="text-[12px] font-medium text-ink">{agent.total_runs}</p>
                </div>
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Last run</p>
                  <p className="text-[12px] font-medium text-ink">{agent.last_run_at ? relativeTime(agent.last_run_at) : "Never"}</p>
                </div>
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Avg time</p>
                  <p className="text-[12px] font-medium text-ink">{agent.avg_duration_ms ? `${(agent.avg_duration_ms / 1000).toFixed(1)}s` : "—"}</p>
                </div>
              </div>

              <div className="mt-2 px-4">
                <p className={cn("text-[10.5px]", agent.last_status === "failed" ? "text-danger" : "text-muted")}>
                  {agent.current_task || (agent.last_status ? `Last result: ${titleCase(agent.last_status)}` : "No task running")}
                </p>
                <p className="text-[10px] text-muted">{PROVIDER_HINT[agent.key] ?? ""}</p>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line p-3">
                <Button size="sm" variant="primary" onClick={() => setRunTarget(agent)}>
                  <Play className="h-3 w-3" /> Run
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setDetailTarget(agent)}>
                  <Terminal className="h-3 w-3" /> View logs
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => toggle.mutate({ id: agent.id, action: agent.status === "active" ? "pause" : "resume" })}
                >
                  {agent.status === "active" ? <><Pause className="h-3 w-3" /> Pause</> : <><Play className="h-3 w-3" /> Resume</>}
                </Button>
                <Link to="/app/integrations" className="ml-auto text-[11px] font-medium text-accent hover:underline">Configure</Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader title="Recent executions" description="Across every agent in this workspace" />
        {runs.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-10" />)}</div>
        ) : (runs.data?.items ?? []).length === 0 ? (
          <EmptyState title="No agent runs yet" description="Run an agent to create the first execution record." />
        ) : (
          <div className="divide-y divide-line">
            {(runs.data?.items ?? []).map((runItem) => (
              <button
                key={runItem.id}
                type="button"
                onClick={() => setRunDetail(runItem)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-canvas/50"
              >
                {runItem.status === "success" ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" /> :
                  runItem.status === "running" ? <Clock className="h-3.5 w-3.5 shrink-0 text-accent" /> :
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-danger" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-ink">{runItem.request || titleCase(runItem.agent_key)}</p>
                  <p className="truncate text-[10.5px] text-muted">
                    {titleCase(runItem.agent_key)} · {runItem.steps.length} step(s) · {runItem.duration_ms}ms
                    {runItem.error ? ` · ${runItem.error}` : ""}
                  </p>
                </div>
                <StatusBadge status={runItem.status} />
                <span className="hidden text-[10.5px] text-muted sm:inline">{relativeTime(runItem.created_at)}</span>
                <ChevronRight className="h-3 w-3 text-muted" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(runTarget)}
        onClose={closeRun}
        title={`Run ${runTarget?.name ?? "agent"}`}
        description="Runs are recorded with inputs, steps and output. External providers must be connected first."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeRun}>Cancel</Button>
            <Button variant="primary" size="sm" loading={run.isPending} onClick={() => runTarget && run.mutate(runTarget)}>
              <Play className="h-3.5 w-3.5" /> Start run
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Request" hint="What should this agent do?">
            <Textarea value={runRequest} onChange={(event) => setRunRequest(event.target.value)} placeholder={runTarget?.key === "discovery" ? "Find electrical panel tenders in Maharashtra closing this month" : "Describe the outcome you expect"} />
          </FormField>

          {runTarget?.key === "qualification" ? (
            <FormField label="Opportunity" hint="Leave blank to re-score all open opportunities">
              <Select value={params.opportunity_id} onChange={(event) => setParams({ ...params, opportunity_id: event.target.value })}>
                <option value="">All open opportunities</option>
                {(opportunities.data?.items ?? []).map((opportunity) => (
                  <option key={opportunity.id} value={opportunity.id}>{opportunity.title.slice(0, 80)}</option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {runTarget?.key === "proposal" ? (
            <FormField label="Opportunity" hint="Required">
              <Select value={params.opportunity_id} onChange={(event) => setParams({ ...params, opportunity_id: event.target.value })}>
                <option value="">Select an opportunity</option>
                {(opportunities.data?.items ?? []).map((opportunity) => (
                  <option key={opportunity.id} value={opportunity.id}>{opportunity.title.slice(0, 80)}</option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {runTarget?.key === "intelligence" ? (
            <FormField label="Company" hint="Requires Crustdata and a website domain">
              <Select value={params.company_id} onChange={(event) => setParams({ ...params, company_id: event.target.value })}>
                <option value="">Select a company</option>
                {(companies.data?.items ?? []).map((company) => (
                  <option key={company.id} value={company.id}>{company.name} — {company.website || "no website"}</option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {runTarget?.key === "workflow" ? (
            <FormField label="Workflow" hint="Leave blank to run every active workflow">
              <Select value={params.workflow_id} onChange={(event) => setParams({ ...params, workflow_id: event.target.value })}>
                <option value="">All active workflows</option>
                {(workflows.data?.items ?? []).map((workflow) => (
                  <option key={workflow.id} value={workflow.id}>{workflow.name}</option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {runTarget?.key === "discovery" ? (
            <p className="flex gap-2 rounded-lg border border-warning/25 bg-warning/[0.06] p-3 text-[11.5px] leading-5 text-muted">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
              Live discovery needs an Olostep API key. Without it the run fails with an explicit integration error and no
              opportunities are created.
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget?.name ?? "Agent"}
        description={detailTarget ? `${detailTarget.total_runs} run(s) · ${detailTarget.success_rate ?? 0}% success rate` : ""}
        size="lg"
      >
        <AgentRuns
          agentId={detailTarget?.id ?? ""}
          open={Boolean(detailTarget)}
          onOpenRun={(run) => {
            setDetailTarget(null);
            setRunDetail(run);
          }}
        />
      </Modal>

      <Modal
        open={Boolean(runDetail)}
        onClose={() => setRunDetail(null)}
        title="Execution detail"
        description={runDetail ? `${titleCase(runDetail.agent_key)} · ${formatDateTime(runDetail.created_at)} · ${runDetail.duration_ms}ms` : ""}
        size="lg"
      >
        {runDetail ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge status={runDetail.status} />
              {runDetail.error ? <span className="text-[11.5px] text-danger">{runDetail.error}</span> : null}
            </div>
            <div>
              <p className="label-caps mb-1">Request</p>
              <p className="text-[12.5px] text-ink">{runDetail.request || "No request recorded"}</p>
            </div>
            <div>
              <p className="label-caps mb-1.5">Execution steps</p>
              <ol className="space-y-1.5">
                {runDetail.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-2 rounded-lg border border-line px-2.5 py-2">
                    <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", step.status === "failed" ? "bg-danger" : step.status === "skipped" || step.status === "blocked" ? "bg-warning" : "bg-success")} />
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-medium text-ink">{step.name}</p>
                      {step.detail ? <p className="text-[10.5px] leading-4 text-muted">{step.detail}</p> : null}
                    </div>
                    <span className="ml-auto shrink-0 text-[9.5px] text-muted">{step.elapsed_ms ?? 0}ms</span>
                  </li>
                ))}
              </ol>
            </div>
            {Object.keys(runDetail.output).length ? (
              <div>
                <p className="label-caps mb-1">Output</p>
                <pre className="max-h-[220px] overflow-auto rounded-lg border border-line bg-canvas/60 p-3 text-[10.5px] leading-5 text-ink">
                  {JSON.stringify(runDetail.output, null, 2)}
                </pre>
              </div>
            ) : null}
            {runDetail.evidence.length ? (
              <div>
                <p className="label-caps mb-1">Evidence</p>
                <ul className="space-y-1">
                  {runDetail.evidence.map((item, index) => (
                    <li key={index} className="text-[11px] text-muted">
                      {item.url ? <a href={item.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{item.title || item.url}</a> : item.title}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function AgentRuns({ agentId, open, onOpenRun }: { agentId: string; open: boolean; onOpenRun: (run: AgentRun) => void }) {
  const agent = useQuery({
    queryKey: ["agent", agentId],
    queryFn: () => get<Agent & { runs: AgentRun[] }>(`/agents/${agentId}`),
    enabled: open && Boolean(agentId),
  });

  if (agent.isLoading) return <Skeleton className="h-40" />;
  if (!agent.data) return <p className="text-[12px] text-muted">No run history available.</p>;
  if (agent.data.runs.length === 0) {
    return <EmptyState title="No runs yet" description="This agent has not executed in this workspace." />;
  }

  return (
    <div className="space-y-2">
      {agent.data.runs.map((run) => (
        <button key={run.id} type="button" onClick={() => onOpenRun(run)} className="w-full rounded-lg border border-line px-3 py-2.5 text-left hover:bg-canvas/60">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[12px] font-medium text-ink">{run.request}</p>
            <StatusBadge status={run.status} />
          </div>
          <p className="mt-0.5 text-[10.5px] text-muted">
            {formatDateTime(run.created_at)} · {run.duration_ms}ms · {run.steps.length} steps
          </p>
          {run.error ? <p className="mt-1 text-[10.5px] leading-4 text-danger">{run.error}</p> : null}
        </button>
      ))}
      <div className="pt-1">
        <Progress value={agent.data.success_rate ?? 0} tone={(agent.data.success_rate ?? 0) >= 50 ? "success" : "warning"} />
        <p className="mt-1 text-[10.5px] text-muted">Success rate across {agent.data.total_runs} run(s)</p>
      </div>
    </div>
  );
}
