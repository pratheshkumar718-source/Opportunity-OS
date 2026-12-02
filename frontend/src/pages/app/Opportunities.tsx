import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowUpRight,
  Bookmark,
  Compass,
  Download,
  FileText,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { get, patch, post } from "@/lib/api";
import type { Opportunity, Paginated } from "@/lib/types";
import { budgetLabel, cn, deadlineLabel, downloadFile, formatDate, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, EligibilityBadge, MatchScore, StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Pagination, TableSkeleton } from "@/components/ui/feedback";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/dropdown";
import { THead, TR, Table, TD, TH, TableShell } from "@/components/ui/table";

const STATUSES = ["discovered", "saved", "under_review", "qualified", "proposal_prepared", "submitted", "won", "lost"];

export default function Opportunities() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [eligibility, setEligibility] = useState(params.get("eligibility") ?? "");
  const [minScore, setMinScore] = useState(0);
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"table" | "grid">("table");
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({
    title: "", organization: "", category: "tender", industry: "", location: "",
    description: "", deadline: "", budget_max: "", source_name: "manual", source_url: "",
  });

  const query = useMemo(() => {
    const searchParams = new URLSearchParams({
      page: String(page),
      page_size: "20",
      sort,
    });
    if (search) searchParams.set("search", search);
    if (status) searchParams.set("status", status);
    if (category) searchParams.set("category", category);
    if (eligibility) searchParams.set("eligibility", eligibility);
    if (minScore) searchParams.set("min_score", String(minScore));
    return searchParams.toString();
  }, [page, sort, search, status, category, eligibility, minScore]);

  const opportunities = useQuery({
    queryKey: ["opportunities", query],
    queryFn: () => get<Paginated<Opportunity> & { facets: { categories: string[]; sources: string[] } }>(`/opportunities?${query}`),
  });

  const qualify = useMutation({
    mutationFn: (id: string) => post(`/opportunities/${id}/qualify`),
    onSuccess: () => {
      toast.success("Opportunity re-scored");
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => patch(`/opportunities/${id}/status`, { status: next }),
    onSuccess: () => {
      toast.success("Status updated");
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    },
  });

  const createOpportunity = useMutation({
    mutationFn: () =>
      post<Opportunity>("/opportunities", {
        ...draft,
        budget_max: draft.budget_max ? Number(draft.budget_max) : null,
        budget_min: draft.budget_max ? Number(draft.budget_max) : null,
        deadline: draft.deadline,
      }),
    onSuccess: (data) => {
      toast.success("Opportunity added");
      setCreateOpen(false);
      setDraft({ title: "", organization: "", category: "tender", industry: "", location: "", description: "", deadline: "", budget_max: "", source_name: "manual", source_url: "" });
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
      navigate(`/app/opportunities/${data.id}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create opportunity"),
  });

  function exportCsv() {
    const rows = opportunities.data?.items ?? [];
    if (!rows.length) {
      toast.error("Nothing to export");
      return;
    }
    const header = ["Title", "Organisation", "Category", "Location", "Deadline", "Budget", "Match score", "Eligibility", "Status", "Source"];
    const lines = rows.map((row) => [
      row.title, row.organization, row.category, row.location, row.deadline ?? "",
      budgetLabel(row.budget_min, row.budget_max, row.currency), row.match_score, row.eligibility, row.status, row.source_url,
    ].map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","));
    downloadFile("opportunities.csv", [header.join(","), ...lines].join("\n"));
  }

  const items = opportunities.data?.items ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Opportunities"
        description="Every tracked tender, requirement and B2B opening, with its qualification state."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add opportunity
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search title, organisation or description"
            className="h-9 pl-8"
          />
        </div>
        <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-9 w-[150px]">
          <option value="">All statuses</option>
          {STATUSES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
        </Select>
        <Select value={eligibility} onChange={(event) => { setEligibility(event.target.value); setPage(1); }} className="h-9 w-[165px]">
          <option value="">Any eligibility</option>
          <option value="matched">Eligible</option>
          <option value="needs_verification">Needs verification</option>
          <option value="not_matched">Not eligible</option>
          <option value="unknown">Not assessed</option>
        </Select>
        <Select value={String(minScore)} onChange={(event) => { setMinScore(Number(event.target.value)); setPage(1); }} className="h-9 w-[140px]">
          {[0, 50, 70, 85].map((score) => <option key={score} value={score}>{score ? `Score ≥ ${score}` : "Any score"}</option>)}
        </Select>
        <Select value={sort} onChange={(event) => setSort(event.target.value)} className="h-9 w-[160px]">
          <option value="recent">Recently discovered</option>
          <option value="relevance">Relevance</option>
          <option value="deadline">Deadline</option>
          <option value="budget">Budget</option>
        </Select>
        <Segmented options={[{ key: "table", label: "Table" }, { key: "grid", label: "Cards" }]} value={view} onChange={setView} />
      </div>

      {opportunities.data?.facets.categories.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[11px] text-muted"><SlidersHorizontal className="h-3 w-3" /> Categories:</span>
          <button
            type="button"
            onClick={() => setCategory("")}
            className={cn("rounded-md border px-2 py-0.5 text-[11px]", !category ? "border-accent/30 bg-accent/[0.06] text-accent" : "border-line text-muted hover:text-ink")}
          >
            All
          </button>
          {opportunities.data.facets.categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => { setCategory(item === category ? "" : item); setPage(1); }}
              className={cn("rounded-md border px-2 py-0.5 text-[11px]", category === item ? "border-accent/30 bg-accent/[0.06] text-accent" : "border-line text-muted hover:text-ink")}
            >
              {titleCase(item)}
            </button>
          ))}
          {params.get("eligibility") ? (
            <button type="button" onClick={() => { setEligibility(""); setParams({}); }} className="rounded-md border border-line px-2 py-0.5 text-[11px] text-muted hover:text-ink">
              Clear link filter
            </button>
          ) : null}
        </div>
      ) : null}

      {opportunities.isLoading ? (
        <TableShell><TableSkeleton rows={8} columns={6} /></TableShell>
      ) : opportunities.isError ? (
        <ErrorState message={opportunities.error instanceof Error ? opportunities.error.message : "Could not load opportunities."} onRetry={() => opportunities.refetch()} />
      ) : items.length === 0 ? (
        <TableShell>
          <EmptyState
            title="No opportunities yet"
            description="Run a discovery search or add an opportunity manually. Qualification works from your saved business profile."
            icon={<Compass />}
            action={
              <div className="flex gap-2">
                <Link to="/app/discover"><Button size="sm" variant="primary">Discover opportunities</Button></Link>
                <Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>Add manually</Button>
              </div>
            }
          />
        </TableShell>
      ) : view === "table" ? (
        <TableShell>
          <Table>
            <THead>
              <tr>
                <TH>Opportunity</TH>
                <TH>Category</TH>
                <TH>Deadline</TH>
                <TH>Budget</TH>
                <TH>Eligibility</TH>
                <TH>Score</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </tr>
            </THead>
            <tbody>
              {items.map((opportunity) => (
                <TR key={opportunity.id}>
                  <TD className="max-w-[320px]">
                    <Link to={`/app/opportunities/${opportunity.id}`} className="block truncate font-medium text-ink hover:text-accent">
                      {opportunity.title}
                    </Link>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      {opportunity.organization || "Unknown organisation"}
                      {opportunity.is_demo ? <Badge tone="warning">Sample</Badge> : null}
                    </span>
                  </TD>
                  <TD>
                    <div className="text-[11.5px] text-ink">{titleCase(opportunity.category)}</div>
                    <div className="text-[10.5px] text-muted">{opportunity.location || "—"}</div>
                  </TD>
                  <TD>
                    <div className="text-[11.5px] text-ink">{formatDate(opportunity.deadline)}</div>
                    <div className="text-[10.5px] text-muted">{deadlineLabel(opportunity.deadline)}</div>
                  </TD>
                  <TD><span className="text-[11.5px] text-muted">{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</span></TD>
                  <TD><EligibilityBadge state={opportunity.eligibility} /></TD>
                  <TD><MatchScore score={opportunity.match_score} size="sm" /></TD>
                  <TD><StatusBadge status={opportunity.status} /></TD>
                  <TD>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" title="Save" onClick={() => post(`/opportunities/${opportunity.id}/save`).then(() => { toast.success("Saved"); void queryClient.invalidateQueries({ queryKey: ["opportunities"] }); })}>
                        <Bookmark className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Qualify" onClick={() => qualify.mutate(opportunity.id)}>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Archive" onClick={() => updateStatus.mutate({ id: opportunity.id, next: "archived" })}>
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
          <Pagination page={opportunities.data?.page ?? 1} pageSize={opportunities.data?.page_size ?? 20} total={opportunities.data?.total ?? 0} onPage={setPage} />
        </TableShell>
      ) : (
        <div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((opportunity) => (
              <div key={opportunity.id} className="flex flex-col rounded-xl border border-line bg-panel p-4">
                <div className="flex items-start justify-between">
                  <MatchScore score={opportunity.match_score} size="sm" />
                  <div className="flex flex-wrap justify-end gap-1">
                    <EligibilityBadge state={opportunity.eligibility} />
                    {opportunity.is_demo ? <Badge tone="warning">Sample</Badge> : null}
                  </div>
                </div>
                <Link to={`/app/opportunities/${opportunity.id}`} className="mt-2 line-clamp-2 text-[13px] font-medium leading-5 text-ink hover:text-accent">
                  {opportunity.title}
                </Link>
                <p className="mt-0.5 text-[11.5px] text-muted">{opportunity.organization}</p>
                <div className="mt-3 space-y-1 text-[11px] text-muted">
                  <p>{opportunity.location || "Location not published"}</p>
                  <p>{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</p>
                  <p>{deadlineLabel(opportunity.deadline)}</p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <StatusBadge status={opportunity.status} />
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" title="Generate proposal" onClick={() => post<{ id: string }>("/proposals", { opportunity_id: opportunity.id }).then((data) => navigate(`/app/proposals/${data.id}`))}>
                      <FileText className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => qualify.mutate(opportunity.id)}>Qualify</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-lg border border-line bg-panel">
            <Pagination page={opportunities.data?.page ?? 1} pageSize={opportunities.data?.page_size ?? 20} total={opportunities.data?.total ?? 0} onPage={setPage} />
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add an opportunity"
        description="Manual records are marked user-provided and still get evidence metadata."
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!draft.title.trim()} loading={createOpportunity.isPending} onClick={() => createOpportunity.mutate()}>
              Create opportunity
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Title" htmlFor="opp-title" className="sm:col-span-2">
            <Input id="opp-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Supply of LT distribution panels" />
          </FormField>
          <FormField label="Organisation" htmlFor="opp-org">
            <Input id="opp-org" value={draft.organization} onChange={(event) => setDraft({ ...draft, organization: event.target.value })} placeholder="Buyer name" />
          </FormField>
          <FormField label="Category" htmlFor="opp-cat">
            <Select id="opp-cat" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>
              {["tender", "rfp", "rfq", "grant", "b2b", "partnership"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
            </Select>
          </FormField>
          <FormField label="Industry" htmlFor="opp-industry">
            <Input id="opp-industry" value={draft.industry} onChange={(event) => setDraft({ ...draft, industry: event.target.value })} placeholder="Electrical Equipment" />
          </FormField>
          <FormField label="Location" htmlFor="opp-location">
            <Input id="opp-location" value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} placeholder="Pune, Maharashtra" />
          </FormField>
          <FormField label="Deadline" htmlFor="opp-deadline">
            <Input id="opp-deadline" type="date" value={draft.deadline} onChange={(event) => setDraft({ ...draft, deadline: event.target.value })} />
          </FormField>
          <FormField label="Published budget (INR)" htmlFor="opp-budget">
            <Input id="opp-budget" inputMode="numeric" value={draft.budget_max} onChange={(event) => setDraft({ ...draft, budget_max: event.target.value.replace(/\D/g, "") })} placeholder="6000000" />
          </FormField>
          <FormField label="Source URL" htmlFor="opp-source" className="sm:col-span-2" hint="Where you found it">
            <Input id="opp-source" value={draft.source_url} onChange={(event) => setDraft({ ...draft, source_url: event.target.value })} placeholder="https://..." />
          </FormField>
          <FormField label="Description" htmlFor="opp-desc" className="sm:col-span-2">
            <Textarea id="opp-desc" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Scope, quantities and any published eligibility criteria." />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
