import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Pause, Play, Plus, Trash2, Workflow as WorkflowIcon, Zap } from "lucide-react";
import { toast } from "sonner";
import { del, get, post, put } from "@/lib/api";
import type { Workflow, WorkflowRun } from "@/lib/types";
import { cn, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { THead, TR, Table, TD, TH, TableShell } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/dialog";

interface Template {
  name: string;
  description: string;
  trigger: string;
  schedule: string;
  actions: { type: string; days?: number; message?: string }[];
}

const ACTION_TYPES = [
  { key: "scan_deadlines", label: "Scan tender deadlines and create reminders" },
  { key: "follow_up_leads", label: "Queue lead follow-up tasks" },
  { key: "qualify_opportunities", label: "Re-qualify open opportunities" },
  { key: "notify", label: "Record a notification" },
  { key: "discover", label: "Run discovery (requires Olostep)" },
];

const EMPTY_WORKFLOW = {
  name: "",
  description: "",
  trigger: "schedule",
  schedule: "Every day at 09:00",
  actionType: "scan_deadlines",
  days: "10",
  message: "",
  status: "draft",
  executor: "local",
};

export default function Automation() {
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [draft, setDraft] = useState(EMPTY_WORKFLOW);
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);

  const workflows = useQuery({
    queryKey: ["workflows"],
    queryFn: () => get<{ items: Workflow[]; templates: Template[]; n8n_connected: boolean }>("/automation/workflows"),
  });

  const runs = useQuery({
    queryKey: ["workflow-runs"],
    queryFn: () => get<{ items: WorkflowRun[] }>("/automation/runs"),
  });

  const save = useMutation({
    mutationFn: () => {
      const action = {
        type: draft.actionType,
        ...(draft.actionType === "scan_deadlines" || draft.actionType === "follow_up_leads" ? { days: Number(draft.days) || 7 } : {}),
        ...(draft.actionType === "notify" ? { message: draft.message || "Workflow completed" } : {}),
      };
      const payload: Record<string, unknown> = {
        name: draft.name,
        description: draft.description,
        trigger: draft.trigger,
        schedule: draft.schedule,
        status: draft.status,
        executor: draft.executor,
        // Preserve additional actions when editing; the builder edits the first one.
        actions: editing ? [action, ...editing.actions.slice(1)] : [action],
      };
      return editing ? put(`/automation/workflows/${editing.id}`, payload) : post("/automation/workflows", payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Workflow updated" : "Workflow created");
      setEditorOpen(false);
      setEditing(null);
      setDraft(EMPTY_WORKFLOW);
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save workflow"),
  });

  const runWorkflow = useMutation({
    mutationFn: (id: string) => post<WorkflowRun>(`/automation/workflows/${id}/run`),
    onSuccess: (data) => {
      if (data.status === "completed") toast.success("Workflow completed");
      else toast.error(data.error || "Workflow failed");
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
      void queryClient.invalidateQueries({ queryKey: ["workflow-runs"] });
      setExpandedRun(data.id);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Workflow could not run"),
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => put(`/automation/workflows/${id}`, { status }),
    onSuccess: () => {
      toast.success("Workflow status updated");
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/automation/workflows/${id}`),
    onSuccess: () => {
      toast.success("Workflow deleted");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
  });

  function createFromTemplate(template: Template) {
    setEditing(null);
    setDraft({
      name: template.name,
      description: template.description,
      trigger: template.trigger,
      schedule: template.schedule,
      actionType: template.actions[0]?.type ?? "scan_deadlines",
      days: String(template.actions[0]?.days ?? 10),
      message: template.actions[0]?.message ?? "",
      status: "draft",
      executor: "local",
    });
    setEditorOpen(true);
  }

  function editWorkflow(workflow: Workflow) {
    setEditing(workflow);
    setDraft({
      name: workflow.name,
      description: workflow.description,
      trigger: workflow.trigger,
      schedule: workflow.schedule,
      actionType: workflow.actions[0]?.type ?? "scan_deadlines",
      days: String(workflow.actions[0]?.days ?? 10),
      message: workflow.actions[0]?.message ?? "",
      status: workflow.status,
      executor: workflow.executor,
    });
    setEditorOpen(true);
  }

  const items = workflows.data?.items ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Automation"
        description="Recurring business development work with recorded execution history."
        actions={
          <Button size="sm" variant="primary" onClick={() => { setEditing(null); setDraft(EMPTY_WORKFLOW); setEditorOpen(true); }}>
            <Plus className="h-3.5 w-3.5" /> New workflow
          </Button>
        }
      />

      <div
        className={cn(
          "flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
          workflows.data?.n8n_connected ? "border-success/25 bg-success/[0.04]" : "border-line bg-panel",
        )}
      >
        <div className="flex items-start gap-2.5">
          <Zap className={cn("mt-0.5 h-4 w-4", workflows.data?.n8n_connected ? "text-success" : "text-muted")} />
          <div>
            <p className="text-[12.5px] font-medium text-ink">
              {workflows.data?.n8n_connected ? "n8n is connected" : "n8n is not connected"}
            </p>
            <p className="text-[11.5px] text-muted">
              {workflows.data?.n8n_connected
                ? "Workflows marked with the n8n executor will call your webhook."
                : "Local workflows run inside OpportunityOS. Connect n8n for external approvals and systems."}
            </p>
          </div>
        </div>
        <Link to="/app/integrations"><Button size="sm" variant="secondary">Integration settings</Button></Link>
      </div>

      {workflows.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[160px]" />)}</div>
      ) : workflows.isError ? (
        <ErrorState message={workflows.error instanceof Error ? workflows.error.message : "Could not load workflows."} onRetry={() => workflows.refetch()} />
      ) : items.length === 0 ? (
        <div className="surface">
          <EmptyState
            title="No workflows yet"
            description="Start from a template or build a workflow with a trigger, schedule and actions."
            icon={<WorkflowIcon />}
            action={<Button size="sm" variant="primary" onClick={() => setEditorOpen(true)}>Create workflow</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {items.map((workflow) => (
            <Card key={workflow.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] font-semibold text-ink">{workflow.name}</p>
                    <StatusBadge status={workflow.status} />
                  </div>
                  <p className="mt-1 text-[11.5px] leading-5 text-muted">{workflow.description}</p>
                </div>
                <Badge tone="neutral">{workflow.executor}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 px-4">
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Trigger</p>
                  <p className="truncate text-[11px] font-medium text-ink">{titleCase(workflow.trigger)}</p>
                </div>
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Schedule</p>
                  <p className="truncate text-[11px] font-medium text-ink">{workflow.schedule || "On demand"}</p>
                </div>
                <div className="rounded-md border border-line bg-canvas/40 px-2 py-1.5">
                  <p className="text-[9.5px] uppercase tracking-[0.05em] text-muted">Runs</p>
                  <p className="text-[11px] font-medium text-ink">{workflow.run_count}</p>
                </div>
              </div>
              <div className="mt-2 px-4 text-[10.5px] text-muted">
                Last run {workflow.last_run_at ? relativeTime(workflow.last_run_at) : "never"} · Action: {workflow.actions.map((action) => titleCase(action.type)).join(", ") || "none"}
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line p-3">
                <Button size="sm" variant="primary" loading={runWorkflow.isPending && runWorkflow.variables === workflow.id} onClick={() => runWorkflow.mutate(workflow.id)}>
                  <Play className="h-3 w-3" /> Run now
                </Button>
                <Button size="sm" variant="secondary" onClick={() => editWorkflow(workflow)}>Edit</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setStatus.mutate({ id: workflow.id, status: workflow.status === "active" ? "paused" : "active" })}
                >
                  {workflow.status === "active" ? <><Pause className="h-3 w-3" /> Pause</> : <><Play className="h-3 w-3" /> Activate</>}
                </Button>
                <Button size="sm" variant="ghost" className="ml-auto text-danger hover:bg-danger/10" onClick={() => setDeleteTarget(workflow)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {workflows.data?.templates.length ? (
        <Card>
          <CardHeader title="Workflow templates" description="Predefined definitions you can adapt" />
          <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {workflows.data.templates.map((template) => (
              <button
                key={template.name}
                type="button"
                onClick={() => createFromTemplate(template)}
                className="rounded-lg border border-line bg-canvas/40 p-3 text-left transition-colors hover:border-accent/30 hover:bg-panel"
              >
                <p className="text-[12px] font-medium text-ink">{template.name}</p>
                <p className="mt-0.5 text-[11px] leading-5 text-muted">{template.description}</p>
                <p className="mt-1.5 text-[10px] text-muted">{template.schedule || "On demand"}</p>
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      <TableShell>
        <CardHeader title="Execution history" description="Every run with duration, status and step log" />
        {runs.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-9" />)}</div>
        ) : (runs.data?.items ?? []).length === 0 ? (
          <EmptyState title="No executions yet" description="Run a workflow to see its execution log." />
        ) : (
          <Table>
            <THead>
              <tr><TH></TH><TH>Workflow</TH><TH>Trigger</TH><TH>Status</TH><TH>Duration</TH><TH>Started</TH></tr>
            </THead>
            <tbody>
              {(runs.data?.items ?? []).map((run) => (
                <Fragment key={run.id}>
                  <TR onClick={() => setExpandedRun(expandedRun === run.id ? null : run.id)} className="cursor-pointer">
                    <TD className="w-6">
                      {expandedRun === run.id ? <ChevronDown className="h-3.5 w-3.5 text-muted" /> : <ChevronRight className="h-3.5 w-3.5 text-muted" />}
                    </TD>
                    <TD><span className="font-medium text-ink">{run.workflow_name}</span></TD>
                    <TD><span className="text-[11.5px] text-muted">{titleCase(run.trigger)}</span></TD>
                    <TD><StatusBadge status={run.status} /></TD>
                    <TD><span className="text-[11.5px] text-muted">{run.duration_ms}ms</span></TD>
                    <TD><span className="text-[11.5px] text-muted">{formatDateTime(run.created_at)}</span></TD>
                  </TR>
                  {expandedRun === run.id ? (
                    <tr>
                      <td colSpan={6} className="bg-canvas/40 px-4 py-3">
                        {run.error ? <p className="mb-2 text-[11.5px] text-danger">{run.error}</p> : null}
                        <ol className="space-y-1">
                          {run.log.map((entry, index) => (
                            <li key={index} className="flex items-start gap-2 text-[11px]">
                              <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", entry.status === "failed" ? "bg-danger" : entry.status === "skipped" ? "bg-warning" : "bg-success")} />
                              <span className="text-ink">{entry.name}</span>
                              {entry.detail ? <span className="text-muted">— {entry.detail}</span> : null}
                            </li>
                          ))}
                        </ol>
                        {run.log.length === 0 ? <p className="text-[11px] text-muted">No log entries recorded.</p> : null}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </Table>
        )}
      </TableShell>

      <Modal
        open={editorOpen}
        onClose={() => { setEditorOpen(false); setEditing(null); }}
        title={editing ? "Edit workflow" : "Create workflow"}
        description="Define a trigger, a schedule and one action this deployment can execute."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => { setEditorOpen(false); setEditing(null); }}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!draft.name.trim()} loading={save.isPending} onClick={() => save.mutate()}>
              {editing ? "Save workflow" : "Create workflow"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Workflow name" className="sm:col-span-2">
            <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Tender deadline reminder" />
          </FormField>
          <FormField label="Description" className="sm:col-span-2">
            <Textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="What should this workflow do and why?" />
          </FormField>
          <FormField label="Trigger">
            <Select value={draft.trigger} onChange={(event) => setDraft({ ...draft, trigger: event.target.value })}>
              {["schedule", "event", "manual"].map((trigger) => <option key={trigger} value={trigger}>{titleCase(trigger)}</option>)}
            </Select>
          </FormField>
          <FormField label="Schedule">
            <Input value={draft.schedule} onChange={(event) => setDraft({ ...draft, schedule: event.target.value })} placeholder="Every day at 09:00" />
          </FormField>
          <FormField label="Action" className="sm:col-span-2">
            <Select value={draft.actionType} onChange={(event) => setDraft({ ...draft, actionType: event.target.value })}>
              {ACTION_TYPES.map((action) => <option key={action.key} value={action.key}>{action.label}</option>)}
            </Select>
          </FormField>
          {draft.actionType === "scan_deadlines" || draft.actionType === "follow_up_leads" ? (
            <FormField label="Look-ahead window (days)">
              <Input inputMode="numeric" value={draft.days} onChange={(event) => setDraft({ ...draft, days: event.target.value.replace(/\D/g, "") })} />
            </FormField>
          ) : null}
          {draft.actionType === "notify" ? (
            <FormField label="Notification message" className="sm:col-span-2">
              <Input value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} placeholder="Proposal awaiting approval" />
            </FormField>
          ) : null}
          <FormField label="Executor">
            <Select value={draft.executor} onChange={(event) => setDraft({ ...draft, executor: event.target.value })}>
              <option value="local">Local (in-app)</option>
              <option value="n8n">n8n webhook</option>
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              {["draft", "active", "paused"].map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
            </Select>
          </FormField>
          <p className="text-[11px] leading-5 text-muted sm:col-span-2">
            The n8n executor requires a configured webhook. If it is missing, the run fails with an explicit error and nothing is
            reported as completed.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget.id)}
        title="Delete this workflow?"
        description={deleteTarget ? `“${deleteTarget.name}” and its schedule will be removed. Execution history is retained.` : ""}
        confirmLabel="Delete workflow"
        destructive
        loading={remove.isPending}
      />
    </div>
  );
}
