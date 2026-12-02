import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Check, ListChecks, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { del, get, post, put } from "@/lib/api";
import type { Task } from "@/lib/types";
import { cn, formatDate, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/dropdown";

const PRIORITIES = ["high", "medium", "low"];

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "open" | "done">("open");
  const [priority, setPriority] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", priority: "medium", due_date: "", kind: "general" });

  const tasks = useQuery({
    queryKey: ["tasks"],
    queryFn: () => get<{ items: Task[] }>("/tasks"),
  });

  const create = useMutation({
    mutationFn: () => post("/tasks", draft),
    onSuccess: () => {
      toast.success("Task created");
      setCreateOpen(false);
      setDraft({ title: "", description: "", priority: "medium", due_date: "", kind: "general" });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create task"),
  });

  const toggle = useMutation({
    mutationFn: (task: Task) => put(`/tasks/${task.id}`, { status: task.status === "done" ? "open" : "done" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/tasks/${id}`),
    onSuccess: () => {
      toast.success("Task deleted");
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const today = new Date().toISOString().slice(0, 10);

  const allTasks = useMemo(() => tasks.data?.items ?? [], [tasks.data?.items]);

  const items = useMemo(
    () =>
      allTasks.filter(
        (task) => (filter === "all" || task.status === filter) && (!priority || task.priority === priority),
      ),
    [allTasks, filter, priority],
  );

  const counts = useMemo(
    () => ({
      open: allTasks.filter((task) => task.status === "open").length,
      done: allTasks.filter((task) => task.status === "done").length,
      overdue: allTasks.filter(
        (task) => task.status === "open" && task.due_date && task.due_date.slice(0, 10) < today,
      ).length,
    }),
    [allTasks, today],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tasks"
        description="Follow-ups, deadlines and internal actions created by your team or by workflows."
        actions={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" /> New task</Button>}
      />

      <div className="grid grid-cols-3 gap-2 sm:max-w-[420px]">
        {[
          { label: "Open", value: counts.open },
          { label: "Overdue", value: counts.overdue },
          { label: "Completed", value: counts.done },
        ].map((item) => (
          <div key={item.label} className="surface px-3 py-2.5">
            <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
            <p className={cn("mt-0.5 text-[19px] font-semibold tracking-[-0.02em]", item.label === "Overdue" && item.value > 0 ? "text-danger" : "text-ink")}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          options={[{ key: "open", label: "Open" }, { key: "done", label: "Completed" }, { key: "all", label: "All" }]}
          value={filter}
          onChange={setFilter}
        />
        <Select value={priority} onChange={(event) => setPriority(event.target.value)} className="h-8 w-[150px] text-[12px]">
          <option value="">Any priority</option>
          {PRIORITIES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
        </Select>
        <Link to="/app/calendar" className="ml-auto flex items-center gap-1.5 text-[11.5px] font-medium text-accent hover:underline">
          <CalendarDays className="h-3.5 w-3.5" /> Open calendar
        </Link>
      </div>

      {tasks.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>
      ) : tasks.isError ? (
        <ErrorState message={tasks.error instanceof Error ? tasks.error.message : "Could not load tasks."} onRetry={() => tasks.refetch()} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title={filter === "done" ? "No completed tasks" : "No tasks here"}
            description="Create a task, or let a workflow generate reminders for deadlines and follow-ups."
            icon={<ListChecks />}
            action={<Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>Create task</Button>}
          />
        </Card>
      ) : (
        <div className="surface divide-y divide-line">
          {items.map((task) => {
            const overdue = task.status === "open" && task.due_date && task.due_date.slice(0, 10) < today;
            return (
              <div key={task.id} className="flex items-start gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggle.mutate(task)}
                  aria-label={task.status === "done" ? `Reopen ${task.title}` : `Complete ${task.title}`}
                  className={cn(
                    "mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded border transition-colors",
                    task.status === "done" ? "border-success bg-success text-white" : "border-line bg-panel text-transparent hover:border-accent/50",
                  )}
                >
                  <Check className="h-3 w-3" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[12.5px] font-medium", task.status === "done" ? "text-muted line-through" : "text-ink")}>{task.title}</p>
                  {task.description ? <p className="mt-0.5 text-[11px] leading-5 text-muted">{task.description}</p> : null}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone={task.priority === "high" ? "danger" : task.priority === "medium" ? "warning" : "neutral"}>{titleCase(task.priority)}</Badge>
                    <Badge>{titleCase(task.kind)}</Badge>
                    {task.due_date ? (
                      <span className={cn("text-[10.5px]", overdue ? "font-medium text-danger" : "text-muted")}>
                        Due {formatDate(task.due_date)}{overdue ? " · overdue" : ""}
                      </span>
                    ) : null}
                    {task.assignee_name ? <span className="text-[10.5px] text-muted">· {task.assignee_name}</span> : null}
                    {task.completed_at ? <span className="text-[10.5px] text-muted">· completed {relativeTime(task.completed_at)}</span> : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {task.lead_id ? <Link to={`/app/leads/${task.lead_id}`} className="text-[10.5px] text-accent hover:underline">Lead</Link> : null}
                  {task.opportunity_id ? <Link to={`/app/opportunities/${task.opportunity_id}`} className="text-[10.5px] text-accent hover:underline">Opportunity</Link> : null}
                  <button type="button" onClick={() => remove.mutate(task.id)} className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${task.title}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New task"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!draft.title.trim()} loading={create.isPending} onClick={() => create.mutate()}>Create task</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Title" className="sm:col-span-2"><Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Follow up with procurement head" /></FormField>
          <FormField label="Priority">
            <Select value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: event.target.value })}>
              {PRIORITIES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
            </Select>
          </FormField>
          <FormField label="Due date"><Input type="date" value={draft.due_date} onChange={(event) => setDraft({ ...draft, due_date: event.target.value })} /></FormField>
          <FormField label="Type" className="sm:col-span-2">
            <Select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })}>
              {["general", "follow_up", "reminder", "approval"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
            </Select>
          </FormField>
          <FormField label="Description" className="sm:col-span-2"><Textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></FormField>
        </div>
      </Modal>
    </div>
  );
}
