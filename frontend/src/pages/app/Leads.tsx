import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Download, Plus, Search, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { api, get, post, put } from "@/lib/api";
import type { Lead } from "@/lib/types";
import { downloadFile, formatCurrency, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/feedback";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/dropdown";
import { THead, TR, Table, TD, TH, TableShell } from "@/components/ui/table";

const STAGES = ["new", "researched", "qualified", "contacted", "meeting_scheduled", "proposal_sent", "negotiation", "won", "lost"];

const EMPTY_LEAD = {
  name: "", company_name: "", job_title: "", email: "", phone: "", industry: "",
  location: "", stage: "new", estimated_value: "", notes: "", next_follow_up_at: "",
};

export default function Leads() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [view, setView] = useState<"table" | "kanban">("table");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [lead, setLead] = useState(EMPTY_LEAD);
  const [csv, setCsv] = useState("name,company_name,email,industry,location,stage,score,notes\n");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (stage) params.set("stage", stage);
    return params.toString();
  }, [search, stage]);

  const leads = useQuery({
    queryKey: ["leads", query],
    queryFn: () => get<{ items: Lead[]; total: number; stages: { key: string; label: string; count: number }[]; sources: string[] }>(`/leads?${query}`),
  });

  const createLead = useMutation({
    mutationFn: () =>
      post<Lead>("/leads", {
        ...lead,
        estimated_value: lead.estimated_value ? Number(lead.estimated_value) : null,
      }),
    onSuccess: (data) => {
      toast.success("Lead created");
      setCreateOpen(false);
      setLead(EMPTY_LEAD);
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      navigate(`/app/leads/${data.id}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create lead"),
  });

  const updateStage = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => put(`/leads/${id}`, { stage: next }),
    onSuccess: () => {
      toast.success("Stage updated");
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const importCsv = useMutation({
    mutationFn: () => post<{ created: number; skipped: number; errors: string[] }>("/leads/import", { csv }),
    onSuccess: (data) => {
      toast.success(`Imported ${data.created} lead(s)${data.skipped ? `, skipped ${data.skipped}` : ""}`);
      setImportOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Import failed"),
  });

  async function exportCsv() {
    try {
      const text = await api<string>("/leads/export", { raw: true });
      downloadFile("leads.csv", text);
      toast.success("Leads exported");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    }
  }

  const items = leads.data?.items ?? [];
  const stageCounts = leads.data?.stages ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Leads"
        description="Contacts and companies moving through your business development pipeline."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export</Button>
            <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}><Upload className="h-3.5 w-3.5" /> Import CSV</Button>
            <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" /> Add lead</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, company or email" className="h-9 pl-8" />
        </div>
        <Select value={stage} onChange={(event) => setStage(event.target.value)} className="h-9 w-[180px]">
          <option value="">All stages</option>
          {STAGES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
        </Select>
        <Segmented options={[{ key: "table", label: "Table" }, { key: "kanban", label: "Kanban" }]} value={view} onChange={setView} />
      </div>

      {leads.isLoading ? (
        <TableShell><TableSkeleton rows={7} columns={5} /></TableShell>
      ) : leads.isError ? (
        <ErrorState message={leads.error instanceof Error ? leads.error.message : "Could not load leads."} onRetry={() => leads.refetch()} />
      ) : items.length === 0 ? (
        <TableShell>
          <EmptyState
            title="No leads yet"
            description="Add a lead manually, import a contact list you are permitted to use, or create a lead from a qualified opportunity."
            icon={<Users />}
            action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>Add your first lead</Button>}
          />
        </TableShell>
      ) : view === "table" ? (
        <TableShell>
          <Table>
            <THead>
              <tr><TH>Contact</TH><TH>Company</TH><TH>Stage</TH><TH>Score</TH><TH>Value</TH><TH>Next follow-up</TH><TH>Owner</TH></tr>
            </THead>
            <tbody>
              {items.map((item) => (
                <TR key={item.id} onClick={() => navigate(`/app/leads/${item.id}`)}>
                  <TD>
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
                        {item.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{item.name}</p>
                        <p className="truncate text-[11px] text-muted">{item.job_title || item.email || "No contact detail"}</p>
                      </div>
                    </div>
                  </TD>
                  <TD>
                    <p className="text-[11.5px] text-ink">{item.company_name || "—"}</p>
                    <p className="text-[10.5px] text-muted">{item.industry || item.location || "—"}</p>
                  </TD>
                  <TD><StatusBadge status={item.stage} /></TD>
                  <TD>
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${item.score}%` }} />
                      </div>
                      <span className="text-[11px] tabular-nums text-muted">{item.score}</span>
                    </div>
                  </TD>
                  <TD><span className="text-[11.5px] text-ink">{item.estimated_value ? formatCurrency(item.estimated_value, item.currency) : "—"}</span></TD>
                  <TD>
                    <span className="text-[11.5px] text-ink">{item.next_follow_up_at ? relativeTime(item.next_follow_up_at) : "Not scheduled"}</span>
                    <p className="text-[10.5px] text-muted">Last touch {item.last_interaction_at ? relativeTime(item.last_interaction_at) : "—"}</p>
                  </TD>
                  <TD><span className="text-[11.5px] text-muted">{item.owner_name || "Unassigned"}</span></TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </TableShell>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[1100px] gap-3">
            {STAGES.map((stageKey) => {
              const stageLeads = items.filter((item) => item.stage === stageKey);
              const meta = stageCounts.find((entry) => entry.key === stageKey);
              return (
                <div key={stageKey} className="w-[236px] shrink-0">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-[11.5px] font-semibold text-ink">{titleCase(stageKey)}</span>
                    <span className="rounded bg-panel px-1.5 py-0.5 text-[10px] text-muted">{meta?.count ?? 0}</span>
                  </div>
                  <div className="space-y-2 rounded-lg border border-line bg-canvas/40 p-1.5">
                    {stageLeads.length === 0 ? (
                      <p className="px-2 py-6 text-center text-[10.5px] text-muted">No leads</p>
                    ) : (
                      stageLeads.map((item) => (
                        <div key={item.id} className="rounded-lg border border-line bg-panel p-2.5 shadow-card">
                          <Link to={`/app/leads/${item.id}`} className="block text-[12px] font-medium text-ink hover:text-accent">{item.name}</Link>
                          <p className="mt-0.5 truncate text-[10.5px] text-muted">{item.company_name || "No company"}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[10px] text-muted">{item.estimated_value ? formatCurrency(item.estimated_value, item.currency) : "No value"}</span>
                            <Badge tone={item.score >= 70 ? "success" : item.score >= 45 ? "accent" : "neutral"}>{item.score}</Badge>
                          </div>
                          <Select
                            value={item.stage}
                            onChange={(event) => updateStage.mutate({ id: item.id, next: event.target.value })}
                            className="mt-2 h-7 w-full text-[10.5px]"
                            aria-label={`Move ${item.name} to another stage`}
                          >
                            {STAGES.map((option) => <option key={option} value={option}>{titleCase(option)}</option>)}
                          </Select>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add a lead"
        description="Record only contact details you are permitted to store."
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!lead.name.trim()} loading={createLead.isPending} onClick={() => createLead.mutate()}>
              Create lead
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Contact name" htmlFor="lead-name"><Input id="lead-name" value={lead.name} onChange={(event) => setLead({ ...lead, name: event.target.value })} /></FormField>
          <FormField label="Company" htmlFor="lead-company"><Input id="lead-company" value={lead.company_name} onChange={(event) => setLead({ ...lead, company_name: event.target.value })} /></FormField>
          <FormField label="Job title" htmlFor="lead-title"><Input id="lead-title" value={lead.job_title} onChange={(event) => setLead({ ...lead, job_title: event.target.value })} /></FormField>
          <FormField label="Email" htmlFor="lead-email"><Input id="lead-email" type="email" value={lead.email} onChange={(event) => setLead({ ...lead, email: event.target.value })} /></FormField>
          <FormField label="Phone" htmlFor="lead-phone"><Input id="lead-phone" value={lead.phone} onChange={(event) => setLead({ ...lead, phone: event.target.value })} /></FormField>
          <FormField label="Industry" htmlFor="lead-industry"><Input id="lead-industry" value={lead.industry} onChange={(event) => setLead({ ...lead, industry: event.target.value })} /></FormField>
          <FormField label="Location" htmlFor="lead-location"><Input id="lead-location" value={lead.location} onChange={(event) => setLead({ ...lead, location: event.target.value })} /></FormField>
          <FormField label="Stage" htmlFor="lead-stage">
            <Select id="lead-stage" value={lead.stage} onChange={(event) => setLead({ ...lead, stage: event.target.value })}>
              {STAGES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
            </Select>
          </FormField>
          <FormField label="Estimated value (INR)" htmlFor="lead-value"><Input id="lead-value" inputMode="numeric" value={lead.estimated_value} onChange={(event) => setLead({ ...lead, estimated_value: event.target.value.replace(/\D/g, "") })} /></FormField>
          <FormField label="Next follow-up" htmlFor="lead-follow"><Input id="lead-follow" type="date" value={lead.next_follow_up_at} onChange={(event) => setLead({ ...lead, next_follow_up_at: event.target.value })} /></FormField>
          <FormField label="Notes" htmlFor="lead-notes" className="sm:col-span-2">
            <Textarea id="lead-notes" value={lead.notes} onChange={(event) => setLead({ ...lead, notes: event.target.value })} placeholder="Context, requirements and next action." />
          </FormField>
        </div>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import leads from CSV"
        description="Columns: name, company_name, job_title, email, phone, industry, location, stage, score, notes"
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={importCsv.isPending} onClick={() => importCsv.mutate()}>
              Import leads
            </Button>
          </>
        }
      >
        <Textarea value={csv} onChange={(event) => setCsv(event.target.value)} className="min-h-[240px] font-mono text-[11.5px]" aria-label="CSV content" />
        <div className="mt-2 flex items-start gap-2 text-[11px] leading-5 text-muted">
          <ArrowRight className="mt-0.5 h-3 w-3 shrink-0" />
          Duplicate emails are skipped. Rows without a name are reported as errors.
        </div>
      </Modal>
    </div>
  );
}
