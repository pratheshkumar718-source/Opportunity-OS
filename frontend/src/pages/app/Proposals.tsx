import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { get, post, put } from "@/lib/api";
import type { Lead, Opportunity, Paginated, Proposal } from "@/lib/types";
import { formatCurrency, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/input";
import { THead, TR, Table, TD, TH, TableShell } from "@/components/ui/table";

const STATUS_ORDER = ["draft", "pending_approval", "approved", "submitted", "won", "lost"];

export default function Proposals() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(params.get("create") === "1");
  const [draft, setDraft] = useState({ title: "", opportunity_id: "", lead_id: "", value: "" });

  useEffect(() => {
    if (params.get("create") === "1") setCreateOpen(true);
  }, [params]);

  const proposals = useQuery({
    queryKey: ["proposals"],
    queryFn: () => get<{ items: Proposal[]; total: number }>("/proposals"),
  });

  const opportunities = useQuery({
    queryKey: ["opportunities", "proposal-select"],
    queryFn: () => get<Paginated<Opportunity>>("/opportunities?page_size=100&sort=recent"),
  });

  const leads = useQuery({
    queryKey: ["leads", "proposal-select"],
    queryFn: () => get<{ items: Lead[] }>("/leads?page_size=200"),
  });

  const create = useMutation({
    mutationFn: async () => {
      const created = await post<{ id: string }>("/proposals", {
        title: draft.title,
        opportunity_id: draft.opportunity_id || null,
        lead_id: draft.lead_id || null,
      });
      // The create schema has no value field, so store the quote separately.
      if (draft.value) await put(`/proposals/${created.id}`, { value: Number(draft.value) });
      return created;
    },
    onSuccess: (data) => {
      toast.success("Proposal draft created");
      setCreateOpen(false);
      setParams({});
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      navigate(`/app/proposals/${data.id}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create proposal"),
  });

  const allProposals = proposals.data?.items ?? [];
  const counts = Object.fromEntries(
    STATUS_ORDER.map((key) => [key, allProposals.filter((proposal) => proposal.status === key).length]),
  );
  const items = allProposals.filter(
    (proposal) =>
      (!status || proposal.status === status) && proposal.title.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Proposals"
        description="Drafts assembled from recorded business facts, with every unknown flagged for input."
        actions={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" /> New proposal</Button>}
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {STATUS_ORDER.map((item) => {
          const count = counts[item] ?? 0;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(status === item ? "" : item)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${status === item ? "border-accent/40 bg-accent/[0.05]" : "border-line bg-panel hover:bg-canvas/60"}`}
            >
              <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">{titleCase(item)}</p>
              <p className="mt-0.5 text-[20px] font-semibold tracking-[-0.02em] text-ink">{count}</p>
            </button>
          );
        })}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search proposals" className="h-9 pl-8" />
      </div>

      {proposals.isLoading ? (
        <TableShell><TableSkeleton rows={6} columns={5} /></TableShell>
      ) : proposals.isError ? (
        <ErrorState message={proposals.error instanceof Error ? proposals.error.message : "Could not load proposals."} onRetry={() => proposals.refetch()} />
      ) : items.length === 0 ? (
        <TableShell>
          <EmptyState
            title="No proposals yet"
            description="Create a proposal from an opportunity to prefill scope, compliance and supporting documents from your profile."
            icon={<FileText />}
            action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>Create proposal</Button>}
          />
        </TableShell>
      ) : (
        <TableShell>
          <Table>
            <THead>
              <tr><TH>Proposal</TH><TH>Status</TH><TH>Version</TH><TH>Value</TH><TH>Placeholders</TH><TH>Updated</TH></tr>
            </THead>
            <tbody>
              {items.map((proposal) => (
                <TR key={proposal.id} onClick={() => navigate(`/app/proposals/${proposal.id}`)}>
                  <TD>
                    <p className="max-w-[380px] truncate font-medium text-ink">{proposal.title}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">Created by {proposal.created_by_name || "workspace"} · {proposal.section_count} sections</p>
                  </TD>
                  <TD><StatusBadge status={proposal.status} /></TD>
                  <TD><span className="text-[11.5px] text-muted">v{proposal.version}</span></TD>
                  <TD><span className="text-[11.5px] text-ink">{proposal.value ? formatCurrency(proposal.value, proposal.currency) : "Not quoted"}</span></TD>
                  <TD>{proposal.placeholders.length ? <Badge tone="warning">{proposal.placeholders.length} to complete</Badge> : <Badge tone="success">Complete</Badge>}</TD>
                  <TD><span className="text-[11.5px] text-muted">{relativeTime(proposal.updated_at)}</span></TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </TableShell>
      )}

      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setParams({}); }}
        title="Create a proposal"
        description="Choose a source record or start with a blank structure."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => { setCreateOpen(false); setParams({}); }}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!draft.title.trim() && !draft.opportunity_id} loading={create.isPending} onClick={() => create.mutate()}>Create draft</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Title" hint="Optional">
            <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Proposal — LT panel supply" />
          </FormField>
          <FormField label="From an opportunity" hint="Prefills scope and compliance">
            <Select value={draft.opportunity_id} onChange={(event) => setDraft({ ...draft, opportunity_id: event.target.value, lead_id: "" })}>
              <option value="">Blank proposal</option>
              {(opportunities.data?.items ?? []).map((opportunity) => (
                <option key={opportunity.id} value={opportunity.id}>{opportunity.title.slice(0, 90)}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="From a lead" hint="Optional context">
            <Select value={draft.lead_id} onChange={(event) => setDraft({ ...draft, lead_id: event.target.value })}>
              <option value="">No lead</option>
              {(leads.data?.items ?? []).map((lead) => (
                <option key={lead.id} value={lead.id}>{lead.name} — {lead.company_name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Quoted value (INR)" hint="Leave blank until reviewed">
            <Input inputMode="numeric" value={draft.value} onChange={(event) => setDraft({ ...draft, value: event.target.value.replace(/\D/g, "") })} placeholder="5200000" />
          </FormField>
          <p className="text-[11px] leading-5 text-muted">
            Sections are generated from your business profile. Missing facts appear as visible placeholders and must be completed
            by a person before submission.
          </p>
        </div>
      </Modal>
    </div>
  );
}
