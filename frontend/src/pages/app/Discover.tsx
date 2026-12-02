import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Filter,
  Grid2X2,
  Loader2,
  MapPin,
  Radar,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { get, post } from "@/lib/api";
import type { DiscoveryJob, Opportunity, Paginated } from "@/lib/types";
import { budgetLabel, cn, deadlineLabel, formatDate, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge, EligibilityBadge, MatchScore, StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Progress, Skeleton } from "@/components/ui/feedback";
import { FormField, Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/dropdown";

type Mode = "procurement" | "b2b";
type Dataset = "live" | "sample";

interface SearchForm {
  industry: string;
  product_service: string;
  location: string;
  opportunity_type: string;
  keywords: string;
  budget_min: string;
  budget_max: string;
  deadline_from: string;
  deadline_to: string;
}

const EMPTY_FORM: SearchForm = {
  industry: "",
  product_service: "",
  location: "",
  opportunity_type: "",
  keywords: "",
  budget_min: "",
  budget_max: "",
  deadline_from: "",
  deadline_to: "",
};

const SAVED_KEY = "oos.saved-searches";

export default function Discover() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>("procurement");
  const [dataset, setDataset] = useState<Dataset>("sample");
  const [form, setForm] = useState<SearchForm>(EMPTY_FORM);
  const [advanced, setAdvanced] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("list");
  const [sort, setSort] = useState("relevance");
  const [showResults, setShowResults] = useState(false);
  const [savedSearches, setSavedSearches] = useState<{ name: string; mode: Mode; dataset: Dataset; form: SearchForm }[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  const [minScore, setMinScore] = useState(0);
  const [eligibilityFilter, setEligibilityFilter] = useState("");

  const capabilities = useQuery({
    queryKey: ["discovery-capabilities"],
    queryFn: () => get<{ olostep_connected: boolean }>("/discovery/capabilities"),
  });

  useEffect(() => {
    if (capabilities.data && !capabilities.data.olostep_connected) setDataset("sample");
  }, [capabilities.data]);

  const job = useQuery({
    queryKey: ["discovery-job", jobId],
    queryFn: () => get<DiscoveryJob>(`/discovery/jobs/${jobId}`),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const data = query.state.data as DiscoveryJob | undefined;
      return data && (data.status === "queued" || data.status === "running") ? 900 : false;
    },
  });

  const history = useQuery({
    queryKey: ["discovery-jobs"],
    queryFn: () => get<{ items: DiscoveryJob[] }>("/discovery/jobs"),
  });

  const startSearch = useMutation({
    mutationFn: () =>
      post<DiscoveryJob>("/discovery/search", {
        mode,
        industry: form.industry,
        product_service: form.product_service,
        location: form.location,
        opportunity_type: form.opportunity_type,
        keywords: form.keywords,
        budget_min: form.budget_min ? Number(form.budget_min) : null,
        budget_max: form.budget_max ? Number(form.budget_max) : null,
        deadline_from: form.deadline_from,
        deadline_to: form.deadline_to,
        dataset,
      }),
    onSuccess: (data) => {
      setJobId(data.id);
      setShowResults(false);
      void queryClient.invalidateQueries({ queryKey: ["discovery-jobs"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not start discovery"),
  });

  useEffect(() => {
    if (job.data?.status === "succeeded" && !showResults) {
      setShowResults(true);
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
      toast.success(`Discovery finished · ${job.data.results_count} result(s)`);
    }
    if (job.data?.status === "failed") {
      toast.error(job.data.error || "Discovery failed.");
    }
  }, [job.data?.status, job.data?.error, job.data?.results_count, showResults, queryClient]);

  const searchQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (form.industry) params.set("search", form.industry);
    if (form.location) params.set("location", form.location);
    params.set("sort", sort);
    params.set("page_size", "40");
    if (minScore) params.set("min_score", String(minScore));
    if (eligibilityFilter) params.set("eligibility", eligibilityFilter);
    return params.toString();
  }, [form.industry, form.location, sort, minScore, eligibilityFilter]);

  const results = useQuery({
    queryKey: ["opportunities", "discover", searchQuery],
    queryFn: () => get<Paginated<Opportunity>>(`/opportunities?${searchQuery}`),
    enabled: showResults,
  });

  const qualify = useMutation({
    mutationFn: (id: string) => post(`/opportunities/${id}/qualify`),
    onSuccess: () => {
      toast.success("Qualification complete");
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Qualification failed"),
  });

  const saveOpportunity = useMutation({
    mutationFn: (id: string) => post(`/opportunities/${id}/save`),
    onSuccess: () => {
      toast.success("Opportunity saved");
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    },
  });

  const createProposal = useMutation({
    mutationFn: (id: string) => post<{ id: string }>("/proposals", { opportunity_id: id }),
    onSuccess: (data) => navigate(`/app/proposals/${data.id}`),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create proposal"),
  });

  function saveSearch() {
    const name = form.keywords || form.industry || form.location || `${titleCase(mode)} search`;
    const next = [{ name, mode, dataset, form }, ...savedSearches].slice(0, 6);
    setSavedSearches(next);
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    toast.success("Search saved");
  }

  const running = job.data && (job.data.status === "queued" || job.data.status === "running");
  const olostepConnected = capabilities.data?.olostep_connected ?? false;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Discover"
        description="Search procurement notices and B2B buyers against your saved business profile. Every result keeps its source."
        actions={
          <div className="flex items-center gap-2">
            {olostepConnected ? <Badge tone="success">Olostep connected</Badge> : <Badge tone="warning">Olostep not connected</Badge>}
            <Link to="/app/integrations"><Button size="sm" variant="secondary">Manage integrations</Button></Link>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Search criteria"
              description="Searches use your profile plus these filters"
              action={<Segmented options={[{ key: "procurement", label: "Procurement" }, { key: "b2b", label: "B2B buyers" }]} value={mode} onChange={setMode} />}
            />
            <div className="space-y-3 p-4">
              <div>
                <p className="label-caps mb-1.5">Data source</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDataset("live")}
                    className={cn(
                      "rounded-lg border px-2.5 py-2 text-left transition-colors",
                      dataset === "live" ? "border-accent/40 bg-accent/[0.05]" : "border-line hover:bg-canvas",
                    )}
                  >
                    <span className="block text-[11.5px] font-medium text-ink">Live web</span>
                    <span className="block text-[10px] text-muted">Requires Olostep</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataset("sample")}
                    className={cn(
                      "rounded-lg border px-2.5 py-2 text-left transition-colors",
                      dataset === "sample" ? "border-accent/40 bg-accent/[0.05]" : "border-line hover:bg-canvas",
                    )}
                  >
                    <span className="block text-[11.5px] font-medium text-ink">Sample dataset</span>
                    <span className="block text-[10px] text-muted">Labelled demo records</span>
                  </button>
                </div>
                {dataset === "live" && !olostepConnected ? (
                  <p className="mt-2 flex gap-1.5 text-[10.5px] leading-4 text-warning">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    Live discovery will fail until Olostep is connected. Nothing is simulated.
                  </p>
                ) : null}
              </div>

              <FormField label="Industry" htmlFor="industry">
                <Input id="industry" value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} placeholder="Electrical Equipment" />
              </FormField>
              <FormField label="Product or service" htmlFor="product">
                <Input id="product" value={form.product_service} onChange={(event) => setForm({ ...form, product_service: event.target.value })} placeholder="LT distribution panels" />
              </FormField>
              <FormField label="Location" htmlFor="location">
                <Input id="location" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Maharashtra" />
              </FormField>

              {advanced ? (
                <>
                  <FormField label="Opportunity type" htmlFor="type">
                    <Select id="type" value={form.opportunity_type} onChange={(event) => setForm({ ...form, opportunity_type: event.target.value })}>
                      <option value="">Any type</option>
                      {["tender", "rfp", "rfq", "grant", "b2b", "partnership"].map((type) => (
                        <option key={type} value={type}>{titleCase(type)}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Keywords" htmlFor="keywords">
                    <Input id="keywords" value={form.keywords} onChange={(event) => setForm({ ...form, keywords: event.target.value })} placeholder="panel, switchgear, substation" />
                  </FormField>
                  <div className="grid grid-cols-2 gap-2">
                    <FormField label="Budget from" htmlFor="budget-min">
                      <Input id="budget-min" inputMode="numeric" value={form.budget_min} onChange={(event) => setForm({ ...form, budget_min: event.target.value.replace(/\D/g, "") })} placeholder="1000000" />
                    </FormField>
                    <FormField label="Budget to" htmlFor="budget-max">
                      <Input id="budget-max" inputMode="numeric" value={form.budget_max} onChange={(event) => setForm({ ...form, budget_max: event.target.value.replace(/\D/g, "") })} placeholder="6000000" />
                    </FormField>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <FormField label="Deadline from" htmlFor="deadline-from">
                      <Input id="deadline-from" type="date" value={form.deadline_from} onChange={(event) => setForm({ ...form, deadline_from: event.target.value })} />
                    </FormField>
                    <FormField label="Deadline to" htmlFor="deadline-to">
                      <Input id="deadline-to" type="date" value={form.deadline_to} onChange={(event) => setForm({ ...form, deadline_to: event.target.value })} />
                    </FormField>
                  </div>
                </>
              ) : null}

              <button type="button" onClick={() => setAdvanced((value) => !value)} className="flex items-center gap-1.5 text-[11.5px] font-medium text-accent hover:underline">
                <SlidersHorizontal className="h-3 w-3" /> {advanced ? "Hide advanced filters" : "Advanced filters"}
              </button>

              <div className="flex gap-2 pt-1">
                <Button variant="primary" className="flex-1" loading={startSearch.isPending || Boolean(running)} onClick={() => startSearch.mutate()}>
                  {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  {running ? "Searching…" : "Search opportunities"}
                </Button>
                <Button variant="secondary" onClick={saveSearch} aria-label="Save search">
                  <Bookmark className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </Card>

          {savedSearches.length ? (
            <Card>
              <CardHeader title="Saved searches" description="Stored in this browser" compact />
              <div className="divide-y divide-line">
                {savedSearches.map((saved, index) => (
                  <div key={`${saved.name}-${index}`} className="flex items-center gap-2 px-4 py-2">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        setMode(saved.mode);
                        setDataset(saved.dataset);
                        setForm(saved.form);
                        toast.success("Search loaded");
                      }}
                    >
                      <span className="block truncate text-[12px] font-medium text-ink">{saved.name}</span>
                      <span className="block text-[10.5px] text-muted">{titleCase(saved.mode)} · {titleCase(saved.dataset)}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${saved.name}`}
                      onClick={() => {
                        const next = savedSearches.filter((_, itemIndex) => itemIndex !== index);
                        setSavedSearches(next);
                        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
                      }}
                      className="rounded p-1 text-muted hover:bg-canvas hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Recent searches" description="Server-side discovery jobs" compact />
            <div className="divide-y divide-line">
              {(history.data?.items ?? []).length === 0 ? (
                <p className="px-4 py-5 text-center text-[11.5px] text-muted">No discovery jobs yet.</p>
              ) : (
                (history.data?.items ?? []).slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setJobId(item.id);
                      setShowResults(item.status === "succeeded");
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-canvas/60"
                  >
                    <StatusBadge status={item.status} />
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink">
                      {titleCase(item.mode)} · {item.source_mode === "sample" ? "Sample" : "Live"}
                    </span>
                    <span className="text-[10.5px] text-muted">{relativeTime(item.created_at)}</span>
                  </button>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          {job.data ? (
            <Card>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    Discovery job
                    <StatusBadge status={job.data.status} />
                    <Badge tone={job.data.source_mode === "sample" ? "warning" : "accent"}>
                      {job.data.source_mode === "sample" ? "Sample dataset" : "Live web"}
                    </Badge>
                  </span>
                }
                description={`Started ${relativeTime(job.data.created_at)}`}
                action={<span className="text-[11.5px] tabular-nums text-muted">{job.data.progress}%</span>}
              />
              <div className="px-4 pt-3"><Progress value={job.data.progress} tone={job.data.status === "failed" ? "danger" : job.data.status === "succeeded" ? "success" : "accent"} /></div>
              <ol className="grid gap-1.5 p-4 sm:grid-cols-2">
                {job.data.stages.map((stage) => (
                  <li key={stage.key} className="flex items-start gap-2 rounded-lg border border-line bg-canvas/40 px-2.5 py-2">
                    <span className="mt-0.5 shrink-0">
                      {stage.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> :
                        stage.status === "failed" ? <AlertTriangle className="h-3.5 w-3.5 text-danger" /> :
                          stage.status === "running" ? <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> :
                            <Clock className="h-3.5 w-3.5 text-muted/60" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11.5px] font-medium text-ink">{stage.label}</span>
                      {stage.detail ? <span className="block text-[10.5px] leading-4 text-muted">{stage.detail}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
              {job.data.error ? (
                <div className="mx-4 mb-4 rounded-lg border border-danger/25 bg-danger/[0.05] p-3">
                  <p className="text-[11.5px] font-medium text-danger">This search did not complete</p>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-muted">{job.data.error}</p>
                  <Link to="/app/integrations" className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline">
                    Open integrations <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : null}
            </Card>
          ) : (
            <Card className="bg-panel">
              <div className="p-5">
                <div className="flex items-center gap-2 text-accent">
                  <Radar className="h-4 w-4" />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.09em]">Two discovery modes</p>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-line bg-canvas/40 p-3">
                    <p className="text-[12.5px] font-semibold text-ink">Procurement discovery</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-muted">Government tenders, RFPs, RFQs, grants and public procurement notices with published eligibility criteria.</p>
                  </div>
                  <div className="rounded-lg border border-line bg-canvas/40 p-3">
                    <p className="text-[12.5px] font-semibold text-ink">B2B customer discovery</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-muted">Companies in your target industries with requirements you can serve, plus partnership and expansion signals.</p>
                  </div>
                </div>
                <p className="mt-3 text-[11.5px] leading-5 text-muted">
                  Run a search to see stage-by-stage progress from the backend job. If a provider is missing, the job fails with a
                  specific message rather than returning fabricated results.
                </p>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader
              title={showResults ? "Results" : "All opportunities"}
              description={showResults ? "Filter and sort the opportunities in this workspace" : "Browse tracked opportunities or run a search"}
              action={
                <div className="flex items-center gap-2">
                  <Segmented options={[{ key: "list", label: <Rows3 className="h-3.5 w-3.5" /> }, { key: "grid", label: <Grid2X2 className="h-3.5 w-3.5" /> }]} value={view} onChange={setView} />
                </div>
              }
            />
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
              <Select value={sort} onChange={(event) => setSort(event.target.value)} className="h-8 w-[150px] text-[12px]">
                <option value="relevance">Relevance</option>
                <option value="recent">Recently discovered</option>
                <option value="deadline">Deadline</option>
                <option value="budget">Budget</option>
              </Select>
              <Select value={String(minScore)} onChange={(event) => setMinScore(Number(event.target.value))} className="h-8 w-[140px] text-[12px]">
                {[0, 40, 60, 75, 85].map((score) => <option key={score} value={score}>{score ? `Score ≥ ${score}` : "Any score"}</option>)}
              </Select>
              <Select value={eligibilityFilter} onChange={(event) => setEligibilityFilter(event.target.value)} className="h-8 w-[170px] text-[12px]">
                <option value="">Any eligibility</option>
                <option value="matched">Eligible</option>
                <option value="needs_verification">Needs verification</option>
                <option value="not_matched">Not eligible</option>
              </Select>
              <span className="ml-auto flex items-center gap-1 text-[11px] text-muted"><Filter className="h-3 w-3" /> {results.data?.total ?? 0} record(s)</span>
            </div>

            {results.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-14" />)}
              </div>
            ) : results.isError ? (
              <ErrorState message={results.error instanceof Error ? results.error.message : "Could not load opportunities."} onRetry={() => results.refetch()} />
            ) : (results.data?.items ?? []).length === 0 ? (
              <EmptyState
                title="No opportunities match these filters"
                description="Adjust the filters, or start a discovery search against your business profile."
                icon={<Compass />}
                action={<Button size="sm" variant="primary" onClick={() => startSearch.mutate()}>Run discovery</Button>}
              />
            ) : view === "list" ? (
              <div className="divide-y divide-line">
                {(results.data?.items ?? []).map((opportunity) => (
                  <div key={opportunity.id} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-canvas/50 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <MatchScore score={opportunity.match_score} size="sm" />
                      <div className="min-w-0">
                        <Link to={`/app/opportunities/${opportunity.id}`} className="block truncate text-[12.5px] font-medium text-ink hover:text-accent">
                          {opportunity.title}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted">
                          <span>{opportunity.organization || "Unknown organisation"}</span>
                          <span>·</span>
                          <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" />{opportunity.location || "Location not published"}</span>
                          <span>·</span>
                          <span>{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</span>
                          {opportunity.is_demo ? <Badge tone="warning">Sample</Badge> : null}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <div className="text-right">
                        <p className="text-[11px] text-ink">{formatDate(opportunity.deadline)}</p>
                        <p className="text-[10px] text-muted">{deadlineLabel(opportunity.deadline)}</p>
                      </div>
                      <EligibilityBadge state={opportunity.eligibility} />
                      <StatusBadge status={opportunity.status} />
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => saveOpportunity.mutate(opportunity.id)} title="Save">
                          <Bookmark className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => qualify.mutate(opportunity.id)} loading={qualify.isPending && qualify.variables === opportunity.id}>
                          Qualify
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => createProposal.mutate(opportunity.id)} title="Generate proposal">
                          <FileText className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                {(results.data?.items ?? []).map((opportunity) => (
                  <div key={opportunity.id} className="flex flex-col rounded-lg border border-line p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <MatchScore score={opportunity.match_score} size="sm" />
                      <div className="flex flex-wrap justify-end gap-1">
                        <EligibilityBadge state={opportunity.eligibility} />
                        {opportunity.is_demo ? <Badge tone="warning">Sample</Badge> : null}
                      </div>
                    </div>
                    <Link to={`/app/opportunities/${opportunity.id}`} className="mt-2 line-clamp-2 text-[12.5px] font-medium leading-5 text-ink hover:text-accent">
                      {opportunity.title}
                    </Link>
                    <p className="mt-1 text-[11px] text-muted">{opportunity.organization}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-muted">
                      <span>{opportunity.category}</span>
                      <span>{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</span>
                      <span>{deadlineLabel(opportunity.deadline)}</span>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                      <a href={opportunity.source_url || "#"} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10.5px] text-muted hover:text-accent">
                        <ExternalLink className="h-3 w-3" /> {opportunity.source_name || "Source"}
                      </a>
                      <Button size="sm" variant="secondary" onClick={() => qualify.mutate(opportunity.id)}>Qualify</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
