import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { del, get, post, put } from "@/lib/api";
import type { LeadDetail as Detail } from "@/lib/types";
import { formatCurrency, formatDate, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

const STAGES = ["new", "researched", "qualified", "contacted", "meeting_scheduled", "proposal_sent", "negotiation", "won", "lost"];

export default function LeadDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [interaction, setInteraction] = useState({ kind: "note", summary: "" });
  const [followUp, setFollowUp] = useState("");

  const lead = useQuery({
    queryKey: ["lead", id],
    queryFn: () => get<Detail>(`/leads/${id}`),
    enabled: Boolean(id),
  });

  const form = useForm({
    defaultValues: {
      name: "", company_name: "", job_title: "", email: "", phone: "", website: "",
      industry: "", location: "", stage: "new", score: "0", estimated_value: "", notes: "",
    },
  });

  useEffect(() => {
    if (!lead.data) return;
    form.reset({
      name: lead.data.name,
      company_name: lead.data.company_name,
      job_title: lead.data.job_title,
      email: lead.data.email,
      phone: lead.data.phone,
      website: lead.data.website,
      industry: lead.data.industry,
      location: lead.data.location,
      stage: lead.data.stage,
      score: String(lead.data.score),
      estimated_value: lead.data.estimated_value ? String(lead.data.estimated_value) : "",
      notes: lead.data.notes,
    });
    setFollowUp(lead.data.next_follow_up_at?.slice(0, 10) ?? "");
  }, [lead.data, form]);

  const update = useMutation({
    mutationFn: (payload: Record<string, unknown>) => put(`/leads/${id}`, payload),
    onSuccess: () => {
      toast.success("Lead updated");
      void queryClient.invalidateQueries({ queryKey: ["lead", id] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Update failed"),
  });

  const addInteraction = useMutation({
    mutationFn: () => post(`/leads/${id}/interactions`, interaction),
    onSuccess: () => {
      toast.success("Interaction logged");
      setInteraction({ kind: "note", summary: "" });
      void queryClient.invalidateQueries({ queryKey: ["lead", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not log interaction"),
  });

  const convert = useMutation({
    mutationFn: () => post<{ id: string }>(`/leads/${id}/convert-to-opportunity`),
    onSuccess: (data) => {
      toast.success("Opportunity created from lead");
      navigate(`/app/opportunities/${data.id}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Conversion failed"),
  });

  const remove = useMutation({
    mutationFn: () => del(`/leads/${id}`),
    onSuccess: () => {
      toast.success("Lead deleted");
      navigate("/app/leads");
    },
  });

  if (lead.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[360px]" />
          <Skeleton className="h-[360px]" />
        </div>
      </div>
    );
  }

  if (lead.isError || !lead.data) {
    return <ErrorState message={lead.error instanceof Error ? lead.error.message : "Lead not found."} onRetry={() => lead.refetch()} />;
  }

  const data = lead.data;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate("/app/leads")} className="flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All leads
      </button>

      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {data.name}
            <StatusBadge status={data.stage} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{data.job_title || "Role not recorded"}</span>
            <span className="text-line">·</span>
            <span>{data.company_name || "Company not recorded"}</span>
            {data.is_demo ? <Badge tone="warning">Sample record</Badge> : null}
          </span>
        }
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
            <Button size="sm" variant="secondary" onClick={() => convert.mutate()} loading={convert.isPending}>
              <ArrowRight className="h-3.5 w-3.5" /> Convert to opportunity
            </Button>
            <Button size="sm" variant="primary" onClick={() => document.getElementById("log-interaction")?.focus()}>
              <Plus className="h-3.5 w-3.5" /> Log interaction
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Contact" description="Recorded contact details and ownership" action={<Badge tone="accent">Score {data.score}</Badge>} />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {[
                { icon: Mail, label: "Email", value: data.email || "Not recorded", href: data.email ? `mailto:${data.email}` : undefined },
                { icon: Phone, label: "Phone", value: data.phone || "Not recorded", href: data.phone ? `tel:${data.phone}` : undefined },
                { icon: Building2, label: "Website", value: data.website || "Not recorded", href: data.website || undefined },
                { icon: UserRound, label: "Owner", value: data.owner_name || "Unassigned" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-start gap-2.5 rounded-lg border border-line bg-canvas/40 px-3 py-2.5">
                    <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
                      {item.href ? (
                        <a href={item.href} target="_blank" rel="noreferrer" className="block truncate text-[12px] font-medium text-ink hover:text-accent">{item.value}</a>
                      ) : (
                        <p className="truncate text-[12px] font-medium text-ink">{item.value}</p>
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="sm:col-span-2">
                <p className="label-caps mb-1">Notes</p>
                <p className="whitespace-pre-line text-[12.5px] leading-6 text-ink">{data.notes || "No notes recorded."}</p>
              </div>
              <div className="rounded-lg border border-line px-3 py-2.5 sm:col-span-2">
                <p className="text-[10px] uppercase tracking-[0.06em] text-muted">Next follow-up</p>
                <div className="mt-1 flex items-center gap-2">
                  <Input type="date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} className="h-8 max-w-[160px]" />
                  <Button size="sm" variant="secondary" onClick={() => update.mutate({ next_follow_up_at: followUp })} loading={update.isPending}>
                    <CalendarPlus className="h-3.5 w-3.5" /> Save
                  </Button>
                  <span className="text-[11px] text-muted">{data.next_follow_up_at ? relativeTime(data.next_follow_up_at) : "Not scheduled"}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Interaction timeline" description={`${data.interactions.length} recorded interaction(s)`} />
            <div className="border-b border-line p-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={interaction.kind} onChange={(event) => setInteraction({ ...interaction, kind: event.target.value })} className="h-9 sm:w-[140px]">
                  {["note", "call", "email", "meeting", "whatsapp"].map((kind) => <option key={kind} value={kind}>{titleCase(kind)}</option>)}
                </Select>
                <Input
                  id="log-interaction"
                  value={interaction.summary}
                  onChange={(event) => setInteraction({ ...interaction, summary: event.target.value })}
                  placeholder="What happened and what is next?"
                  className="h-9 flex-1"
                />
                <Button size="sm" variant="primary" disabled={!interaction.summary.trim()} loading={addInteraction.isPending} onClick={() => addInteraction.mutate()}>
                  Log
                </Button>
              </div>
            </div>
            {data.interactions.length === 0 ? (
              <EmptyState title="No interactions yet" description="Log calls, emails and meetings to build the relationship history." />
            ) : (
              <ol className="relative space-y-4 p-5 pl-8">
                <span className="absolute bottom-5 left-[19px] top-5 w-px bg-line" aria-hidden />
                {data.interactions.map((item) => (
                  <li key={item.id} className="relative">
                    <span className="absolute -left-[18px] top-1 grid h-2.5 w-2.5 place-items-center rounded-full border border-accent/40 bg-panel" />
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="accent">{titleCase(item.kind)}</Badge>
                      <span className="text-[10.5px] text-muted">{formatDateTime(item.created_at)}</span>
                      <span className="text-[10.5px] text-muted">· {item.author_name}</span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-5 text-ink">{item.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <CardHeader title="Company intelligence" description="Enriched or user-provided company data" />
            {data.company ? (
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{data.company.name}</p>
                    <p className="text-[11.5px] text-muted">{data.company.industry} · {data.company.hq || "HQ not recorded"} · {data.company.size || "Size unknown"}</p>
                  </div>
                  <Link to={`/app/companies/${data.company.id}`} className="text-[11.5px] font-medium text-accent hover:underline">Open company</Link>
                </div>
                <p className="mt-2 text-[12px] leading-6 text-muted">{data.company.description || "No description recorded."}</p>
                {data.company.signals.length ? (
                  <div className="mt-3 space-y-1.5">
                    {data.company.signals.map((signal) => (
                      <div key={signal.label} className="rounded-lg border border-line bg-canvas/40 px-2.5 py-2">
                        <p className="text-[10px] uppercase tracking-[0.06em] text-muted">{signal.label}</p>
                        <p className="text-[11.5px] text-ink">{signal.value}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="p-5">
                <p className="text-[12px] leading-6 text-muted">
                  No company record is linked. Create a company record or run the intelligence agent with Crustdata to enrich this buyer.
                </p>
                <Link to="/app/companies" className="mt-2 inline-flex text-[11.5px] font-medium text-accent hover:underline">Open companies</Link>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Pipeline stage" compact />
            <div className="p-4">
              <Select value={data.stage} onChange={(event) => update.mutate({ stage: event.target.value })} className="h-9 w-full">
                {STAGES.map((stage) => <option key={stage} value={stage}>{titleCase(stage)}</option>)}
              </Select>
              <div className="mt-3 space-y-1.5 text-[11.5px]">
                <div className="flex justify-between"><span className="text-muted">Estimated value</span><span className="font-medium text-ink">{data.estimated_value ? formatCurrency(data.estimated_value, data.currency) : "Not recorded"}</span></div>
                <div className="flex justify-between"><span className="text-muted">Source</span><span className="font-medium text-ink">{titleCase(data.source)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Created</span><span className="font-medium text-ink">{formatDate(data.created_at)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Last interaction</span><span className="font-medium text-ink">{data.last_interaction_at ? relativeTime(data.last_interaction_at) : "—"}</span></div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Related proposals" compact action={<Link to="/app/proposals?create=1" className="text-[11px] font-medium text-accent hover:underline">New</Link>} />
            {data.proposals.length === 0 ? (
              <p className="px-4 py-5 text-[11.5px] text-muted">No proposals linked to this lead.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.proposals.map((proposal) => (
                  <Link key={proposal.id} to={`/app/proposals/${proposal.id}`} className="flex items-center justify-between px-4 py-2.5 hover:bg-canvas/50">
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink">{proposal.title}</span>
                    <StatusBadge status={proposal.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Tasks" compact />
            {data.tasks.length === 0 ? (
              <p className="px-4 py-5 text-[11.5px] text-muted">No tasks linked to this lead.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.tasks.map((task) => (
                  <div key={task.id} className="flex items-start gap-2 px-4 py-2.5">
                    <CheckCircle2 className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${task.status === "done" ? "text-success" : "text-muted/50"}`} />
                    <div className="min-w-0">
                      <p className="text-[11.5px] text-ink">{task.title}</p>
                      <p className="text-[10.5px] text-muted">{task.priority} priority · {task.due_date ? formatDate(task.due_date) : "no due date"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Danger zone" compact />
            <div className="p-4">
              <p className="text-[11.5px] leading-5 text-muted">Deleting a lead removes its interaction history from this workspace.</p>
              <Button size="sm" variant="danger" className="mt-2" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete lead
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit lead"
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              size="sm"
              loading={update.isPending}
              onClick={form.handleSubmit((values) => {
                update.mutate({ ...values, score: Number(values.score), estimated_value: values.estimated_value ? Number(values.estimated_value) : null });
                setEditOpen(false);
              })}
            >
              Save changes
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Contact name"><Input {...form.register("name")} /></FormField>
          <FormField label="Company"><Input {...form.register("company_name")} /></FormField>
          <FormField label="Job title"><Input {...form.register("job_title")} /></FormField>
          <FormField label="Email"><Input type="email" {...form.register("email")} /></FormField>
          <FormField label="Phone"><Input {...form.register("phone")} /></FormField>
          <FormField label="Website"><Input {...form.register("website")} /></FormField>
          <FormField label="Industry"><Input {...form.register("industry")} /></FormField>
          <FormField label="Location"><Input {...form.register("location")} /></FormField>
          <FormField label="Stage">
            <Select {...form.register("stage")}>
              {STAGES.map((stage) => <option key={stage} value={stage}>{titleCase(stage)}</option>)}
            </Select>
          </FormField>
          <FormField label="Lead score (0-100)"><Input inputMode="numeric" {...form.register("score")} /></FormField>
          <FormField label="Estimated value (INR)"><Input inputMode="numeric" {...form.register("estimated_value")} /></FormField>
          <FormField label="Notes" className="sm:col-span-2"><Textarea {...form.register("notes")} /></FormField>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this lead?"
        description="Interaction history for this lead will also be removed."
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate()}>Delete lead</Button>
          </>
        }
      >
        <p className="text-[13px] leading-6 text-muted">This cannot be undone from the interface. Export your leads first if you need a record.</p>
      </Modal>
    </div>
  );
}
