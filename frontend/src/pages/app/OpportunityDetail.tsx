import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Building2,
  CheckCircle2,
  CircleHelp,
  FileText,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { get, patch, post } from "@/lib/api";
import type { BusinessProfileResponse, Company, MatchResult, OpportunityDetail as Detail } from "@/lib/types";
import { budgetLabel, cn, deadlineLabel, formatDate, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, EligibilityBadge, MatchScore, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/dropdown";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { THead, TR, Table, TD, TH } from "@/components/ui/table";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "requirements", label: "Requirements" },
  { key: "eligibility", label: "Eligibility" },
  { key: "company", label: "Company intelligence" },
  { key: "documents", label: "Documents" },
  { key: "evidence", label: "Evidence" },
  { key: "activity", label: "Activity" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const CHECK_STYLES: Record<string, { label: string; tone: "success" | "danger" | "warning" | "neutral"; icon: React.ReactNode }> = {
  matched: { label: "Matched", tone: "success", icon: <CheckCircle2 className="h-3 w-3" /> },
  not_matched: { label: "Not matched", tone: "danger", icon: <ShieldAlert className="h-3 w-3" /> },
  needs_verification: { label: "Needs verification", tone: "warning", icon: <AlertTriangle className="h-3 w-3" /> },
  unknown: { label: "Unknown", tone: "neutral", icon: <CircleHelp className="h-3 w-3" /> },
};

export default function OpportunityDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>("overview");
  const [requirementOpen, setRequirementOpen] = useState(false);
  const [requirement, setRequirement] = useState({ label: "", value: "", kind: "certification", mandatory: true });

  const detail = useQuery({
    queryKey: ["opportunity", id],
    queryFn: () => get<Detail>(`/opportunities/${id}`),
    enabled: Boolean(id),
  });

  const profile = useQuery({
    queryKey: ["business-profile"],
    queryFn: () => get<BusinessProfileResponse>("/businesses/me"),
  });

  const companies = useQuery({
    queryKey: ["companies", "match", detail.data?.organization],
    queryFn: () => get<{ items: Company[] }>(`/companies?search=${encodeURIComponent(detail.data?.organization ?? "")}`),
    enabled: Boolean(detail.data?.organization),
  });

  const qualify = useMutation({
    mutationFn: () => post<{ match: MatchResult }>(`/opportunities/${id}/qualify`),
    onSuccess: () => {
      toast.success("Qualification updated with deterministic rules");
      void queryClient.invalidateQueries({ queryKey: ["opportunity", id] });
      void queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Qualification failed"),
  });

  const setStatus = useMutation({
    mutationFn: (status: string) => patch(`/opportunities/${id}/status`, { status }),
    onSuccess: () => {
      toast.success("Status updated");
      void queryClient.invalidateQueries({ queryKey: ["opportunity", id] });
    },
  });

  const save = useMutation({
    mutationFn: () => post(`/opportunities/${id}/save`),
    onSuccess: () => {
      toast.success("Opportunity saved");
      void queryClient.invalidateQueries({ queryKey: ["opportunity", id] });
    },
  });

  const createProposal = useMutation({
    mutationFn: () => post<{ id: string }>("/proposals", { opportunity_id: id }),
    onSuccess: (data) => navigate(`/app/proposals/${data.id}`),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create proposal"),
  });

  const addRequirement = useMutation({
    mutationFn: () => post(`/opportunities/${id}/requirements`, requirement),
    onSuccess: () => {
      toast.success("Requirement added. Re-run qualification to apply it.");
      setRequirementOpen(false);
      setRequirement({ label: "", value: "", kind: "certification", mandatory: true });
      void queryClient.invalidateQueries({ queryKey: ["opportunity", id] });
    },
  });

  const convertLead = useMutation({
    mutationFn: () => post<{ id: string }>(`/opportunities/${id}/convert-to-lead`),
    onSuccess: (data) => {
      toast.success("Lead created from this opportunity");
      navigate(`/app/leads/${data.id}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create lead"),
  });

  if (detail.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return <ErrorState message={detail.error instanceof Error ? detail.error.message : "Opportunity not found."} onRetry={() => detail.refetch()} />;
  }

  const opportunity = detail.data;
  const match = opportunity.match;
  const checks = match?.checks ?? [];

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate("/app/opportunities")} className="flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All opportunities
      </button>

      <PageHeader
        title={opportunity.title}
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={opportunity.status} />
            <EligibilityBadge state={opportunity.eligibility} />
            {opportunity.is_demo ? <Badge tone="warning">Sample record</Badge> : null}
          </div>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{opportunity.organization || "Organisation not published"}</span>
            <span className="text-line">·</span>
            <span>{opportunity.location || "Location not published"}</span>
            <span className="text-line">·</span>
            <span>{opportunity.source_name || "Source not recorded"}</span>
          </span>
        }
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => save.mutate()} loading={save.isPending}>
              <Bookmark className="h-3.5 w-3.5" /> Save
            </Button>
            <Button size="sm" variant="secondary" onClick={() => convertLead.mutate()} loading={convertLead.isPending}>
              <UserPlus className="h-3.5 w-3.5" /> Create lead
            </Button>
            <Button size="sm" variant="primary" onClick={() => qualify.mutate()} loading={qualify.isPending}>
              <ShieldCheck className="h-3.5 w-3.5" /> {match ? "Re-qualify" : "Qualify"}
            </Button>
            <Button size="sm" variant="primary" onClick={() => createProposal.mutate()} loading={createProposal.isPending}>
              <FileText className="h-3.5 w-3.5" /> Generate proposal
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface flex items-center gap-3 p-3.5">
          <MatchScore score={opportunity.match_score} size="md" />
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">Match score</p>
            <p className="text-[12.5px] font-medium text-ink">{match ? `${match.engine} engine` : "Not yet assessed"}</p>
          </div>
        </div>
        <div className="surface p-3.5">
          <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">Deadline</p>
          <p className="mt-1 text-[13px] font-medium text-ink">{formatDate(opportunity.deadline)}</p>
          <p className="text-[11px] text-muted">{deadlineLabel(opportunity.deadline)}</p>
        </div>
        <div className="surface p-3.5">
          <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">Published budget</p>
          <p className="mt-1 text-[13px] font-medium text-ink">{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</p>
          <p className="text-[11px] text-muted">{opportunity.category ? titleCase(opportunity.category) : "—"}</p>
        </div>
        <div className="surface p-3.5">
          <p className="text-[10.5px] uppercase tracking-[0.06em] text-muted">Last verified</p>
          <p className="mt-1 text-[13px] font-medium text-ink">{opportunity.last_verified_at ? relativeTime(opportunity.last_verified_at) : "Not verified"}</p>
          {opportunity.source_url ? (
            <a href={opportunity.source_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-accent hover:underline">
              Open source <ArrowUpRight className="h-3 w-3" />
            </a>
          ) : (
            <p className="text-[11px] text-muted">No source URL recorded</p>
          )}
        </div>
      </div>

      <Tabs tabs={TABS.map((item) => ({ key: item.key, label: item.label, count: item.key === "requirements" ? opportunity.requirements?.length : item.key === "evidence" ? opportunity.evidence.length : undefined }))} value={tab} onChange={setTab} />

      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-4">
            <Card>
              <CardHeader title="Description" description="As published by the buyer" />
              <div className="p-5">
                <p className="whitespace-pre-line text-[13px] leading-7 text-ink">{opportunity.description || "No description was captured for this record."}</p>
              </div>
            </Card>
            <Card>
              <CardHeader title="Scope of work" description="Extracted where available" />
              <div className="p-5">
                <p className="whitespace-pre-line text-[13px] leading-7 text-ink">{opportunity.scope_of_work || "No scope of work recorded. Add requirements and scope before preparing a proposal."}</p>
              </div>
            </Card>
            {opportunity.proposals.length ? (
              <Card>
                <CardHeader title="Related proposals" description="Drafts created from this opportunity" />
                <div className="divide-y divide-line">
                  {opportunity.proposals.map((proposal) => (
                    <Link key={proposal.id} to={`/app/proposals/${proposal.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-canvas/50">
                      <div>
                        <p className="text-[12.5px] font-medium text-ink">{proposal.title}</p>
                        <p className="text-[11px] text-muted">Version {proposal.version} · {proposal.created_by_name}</p>
                      </div>
                      <StatusBadge status={proposal.status} />
                    </Link>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader title="Important dates" compact />
              <div className="divide-y divide-line text-[12px]">
                {[
                  { label: "Published", value: opportunity.published_at ? formatDate(opportunity.published_at) : "Not recorded" },
                  { label: "Submission deadline", value: opportunity.deadline ? formatDate(opportunity.deadline) : "Not published" },
                  { label: "Discovered", value: formatDate(opportunity.created_at) },
                  { label: "Last verified", value: opportunity.last_verified_at ? formatDateTime(opportunity.last_verified_at) : "Not verified" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-muted">{row.label}</span>
                    <span className="font-medium text-ink">{row.value}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader title="Source information" compact />
              <div className="space-y-2 p-4 text-[12px]">
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Provider</span>
                  <span className="text-right font-medium text-ink">{opportunity.source_name || "Manual entry"}</span>
                </div>
                {opportunity.sources.map((source) => (
                  <div key={source.id} className="rounded-lg border border-line bg-canvas/50 p-2.5">
                    <p className="text-[11px] font-medium text-ink">{source.title || "Source record"}</p>
                    <p className="mt-0.5 break-all text-[10.5px] text-muted">{source.url || "No URL"}</p>
                    <p className="mt-1 text-[10px] text-muted">Retrieved {formatDateTime(source.retrieved_at)}</p>
                  </div>
                ))}
                {opportunity.sources.length === 0 ? <p className="text-[11.5px] text-muted">No source records stored.</p> : null}
              </div>
            </Card>

            <Card>
              <CardHeader title="Move this opportunity" compact />
              <div className="flex flex-wrap gap-1.5 p-4">
                {["under_review", "qualified", "proposal_prepared", "submitted", "won", "lost"].map((status) => (
                  <Button key={status} size="sm" variant={opportunity.status === status ? "subtle" : "secondary"} onClick={() => setStatus.mutate(status)}>
                    {titleCase(status)}
                  </Button>
                ))}
                <Button size="sm" variant="ghost" onClick={() => setStatus.mutate("archived")}>Archive</Button>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "requirements" ? (
        <Card>
          <CardHeader
            title={`Requirements · ${opportunity.requirements?.length ?? 0}`}
            description="Structured criteria used by the qualification engine"
            action={<Button size="sm" variant="secondary" onClick={() => setRequirementOpen(true)}><Plus className="h-3.5 w-3.5" /> Add requirement</Button>}
          />
          {(opportunity.requirements?.length ?? 0) === 0 ? (
            <EmptyState
              title="No requirements recorded"
              description="Add the published eligibility criteria so mandatory checks can be enforced during qualification."
              action={<Button size="sm" variant="secondary" onClick={() => setRequirementOpen(true)}>Add requirement</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[620px]">
                <THead>
                  <tr><TH>Requirement</TH><TH>Value</TH><TH>Type</TH><TH>Mandatory</TH></tr>
                </THead>
                <tbody>
                  {opportunity.requirements?.map((req) => (
                    <TR key={req.id}>
                      <TD className="font-medium text-ink">{req.label}</TD>
                      <TD><span className="text-[11.5px] text-muted">{req.value || "—"}</span></TD>
                      <TD><Badge>{titleCase(req.kind)}</Badge></TD>
                      <TD>{req.mandatory ? <Badge tone="danger">Mandatory</Badge> : <Badge>Preferred</Badge>}</TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
      ) : null}

      {tab === "eligibility" ? (
        match ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <Card>
                <CardHeader title="Match breakdown" description={match.explanation} action={<MatchScore score={match.overall} size="lg" />} />
                <div className="space-y-3 p-5">
                  {match.dimensions.map((dimension) => (
                    <div key={dimension.key}>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-ink">{dimension.label} <span className="ml-1 text-muted">{dimension.weight}%</span></span>
                        <span className="tabular-nums text-muted">{dimension.score}/100</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                        <div
                          className={cn("h-full rounded-full", dimension.score >= 70 ? "bg-success" : dimension.score >= 45 ? "bg-warning" : "bg-danger")}
                          style={{ width: `${dimension.score}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10.5px] leading-4 text-muted">{dimension.note}</p>
                    </div>
                  ))}
                  <p className="pt-2 text-[10.5px] text-muted">Scored {match.scored_at ? relativeTime(match.scored_at) : "just now"} · engine: {match.engine}</p>
                </div>
              </Card>

              <div className="space-y-4">
                <Card>
                  <CardHeader title="What is missing" description="Items that need human verification" compact />
                  <div className="space-y-2 p-4">
                    {match.missing_information.length === 0 ? (
                      <p className="text-[12px] text-muted">No missing information recorded for the evaluated requirements.</p>
                    ) : (
                      match.missing_information.map((item) => (
                        <div key={item} className="flex gap-2 text-[11.5px] leading-5 text-ink">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                          {item}
                        </div>
                      ))
                    )}
                  </div>
                </Card>
                <Card>
                  <CardHeader title="Recommendations" compact />
                  <div className="space-y-2 p-4">
                    {match.recommendations.map((item) => (
                      <div key={item} className="flex gap-2 text-[11.5px] leading-5 text-ink">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
                        {item}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>

            <Card>
              <CardHeader
                title="Requirement comparison"
                description="Mandatory requirements are evaluated by deterministic rules, not by a language model"
                action={<Button size="sm" variant="secondary" onClick={() => qualify.mutate()} loading={qualify.isPending}>Re-run</Button>}
              />
              {checks.length === 0 ? (
                <p className="px-5 py-6 text-[12px] text-muted">This opportunity has no recorded requirements, so only the weighted dimensions were scored.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="min-w-[760px]">
                    <THead>
                      <tr><TH>Requirement</TH><TH>Your profile value</TH><TH>Result</TH><TH>Evidence</TH><TH>Mandatory</TH></tr>
                    </THead>
                    <tbody>
                      {checks.map((check) => {
                        const style = CHECK_STYLES[check.state] ?? CHECK_STYLES.unknown;
                        const profileValue = profile.data?.business.certifications.find((cert) =>
                          check.label.toLowerCase().includes(cert.toLowerCase().split(":")[0]),
                        );
                        return (
                          <TR key={check.requirement_id}>
                            <TD className="font-medium text-ink">{check.label}</TD>
                            <TD><span className="text-[11.5px] text-muted">{profileValue || (check.state === "needs_verification" ? "Not recorded" : "Profile data")}</span></TD>
                            <TD><Badge tone={style.tone}>{style.icon}{style.label}</Badge></TD>
                            <TD><span className="text-[11px] leading-5 text-muted">{check.evidence}</span></TD>
                            <TD>{check.mandatory ? <Badge tone="danger">Required</Badge> : <Badge>Optional</Badge>}</TD>
                          </TR>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card>
            {match.eligibility === "not_matched" ? (
              <div className="rounded-lg border border-danger/25 bg-danger/[0.04] p-4">
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-danger">
                  <ShieldAlert className="h-3.5 w-3.5" /> Mandatory requirement not met
                </p>
                <p className="mt-1 text-[11.5px] leading-5 text-muted">
                  This opportunity is treated as ineligible regardless of its weighted score. Add the missing credential to your
                  business profile only if you genuinely hold it, then re-run qualification.
                </p>
                <Link to="/app/settings?tab=business" className="mt-2 inline-flex text-[11.5px] font-medium text-accent hover:underline">
                  Update business profile
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <Card>
            <EmptyState
              title="Not qualified yet"
              description="Run the matching engine to compare this opportunity with your recorded products, coverage, certifications and deadline."
              icon={<ShieldCheck />}
              action={<Button size="sm" variant="primary" onClick={() => qualify.mutate()} loading={qualify.isPending}>Run qualification</Button>}
            />
          </Card>
        )
      ) : null}

      {tab === "company" ? (
        <Card>
          <CardHeader title="Company intelligence" description="Company records in this workspace matching the buyer name" />
          {(companies.data?.items ?? []).length === 0 ? (
            <EmptyState
              title="No company record found"
              description="Create a company record to store research, or connect Crustdata to enrich buyers from their domain."
              icon={<Building2 />}
              action={<Link to="/app/companies"><Button size="sm" variant="secondary">Open companies</Button></Link>}
            />
          ) : (
            <div className="divide-y divide-line">
              {(companies.data?.items ?? []).map((company) => (
                <Link key={company.id} to={`/app/companies/${company.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-canvas/50">
                  <div>
                    <p className="text-[12.5px] font-medium text-ink">{company.name}</p>
                    <p className="mt-0.5 text-[11.5px] text-muted">{company.industry} · {company.hq || "HQ not recorded"}</p>
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-5 text-muted">{company.description}</p>
                  </div>
                  <Badge tone={company.data_confidence === "verified" ? "success" : "neutral"}>{titleCase(company.data_confidence)}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {tab === "documents" ? (
        <Card>
          <CardHeader title="Documents for submission" description="From your business profile document register" action={<Link to="/app/settings?tab=business"><Button size="sm" variant="secondary">Manage documents</Button></Link>} />
          <div className="p-4">
            {(profile.data?.documents ?? []).length === 0 ? (
              <EmptyState title="No documents recorded" description="Add certificates, registration and technical documents to your business profile so proposals can cite them." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {profile.data?.documents.map((document) => (
                  <div key={document.id} className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-ink">{document.name}</p>
                      <p className="text-[10.5px] text-muted">{titleCase(document.kind) || "Document"}{document.size_kb ? ` · ${document.size_kb} KB` : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11px] leading-5 text-muted">
              File storage is not configured in this deployment. Documents listed here are references recorded on the business
              profile; attach the original files to your submission outside the platform.
            </p>
          </div>
        </Card>
      ) : null}

      {tab === "evidence" ? (
        <Card>
          <CardHeader title="Evidence trail" description="Every extracted fact links to its source and retrieval time" />
          {opportunity.evidence.length === 0 ? (
            <EmptyState title="No evidence recorded" description="Evidence is stored when a discovery provider returns a source, or when a fact is extracted from a document." />
          ) : (
            <div className="divide-y divide-line">
              {opportunity.evidence.map((record) => (
                <div key={record.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={record.status === "verified" ? "success" : record.status === "sample" ? "warning" : "accent"}>
                        {titleCase(record.status)}
                      </Badge>
                      <span className="text-[11.5px] font-medium text-ink">{record.field}</span>
                      <span className="text-[10.5px] text-muted">{record.provider}</span>
                    </div>
                    <span className="text-[10.5px] text-muted">Retrieved {formatDateTime(record.retrieved_at)}</span>
                  </div>
                  {record.quote ? <p className="mt-1.5 border-l-2 border-line pl-2.5 text-[11.5px] leading-5 text-muted">“{record.quote}”</p> : null}
                  {record.source_url ? (
                    <a href={record.source_url} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 break-all text-[11px] text-accent hover:underline">
                      {record.source_url} <ArrowUpRight className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-line px-4 py-2.5 text-[10.5px] text-muted">
            Verified = returned by a provider · Extracted = parsed from a source · Sample = synthetic demonstration record
          </div>
        </Card>
      ) : null}

      {tab === "activity" ? (
        <Card>
          <CardHeader title="Activity" description="Workspace audit events for this opportunity" />
          {opportunity.activity.length === 0 ? (
            <EmptyState title="No activity yet" description="Status changes, qualification runs and proposal creation will appear here." />
          ) : (
            <ol className="relative space-y-4 p-5 pl-8">
              <span className="absolute bottom-4 left-[19px] top-5 w-px bg-line" aria-hidden />
              {opportunity.activity.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[19px] top-1 h-2 w-2 rounded-full border border-accent/40 bg-panel" />
                  <p className="text-[12px] font-medium text-ink">{titleCase(item.action.replace(/\./g, " "))}</p>
                  <p className="text-[10.5px] text-muted">{item.actor} · {relativeTime(item.at)}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      ) : null}

      <Modal
        open={requirementOpen}
        onClose={() => setRequirementOpen(false)}
        title="Add a requirement"
        description="Mandatory requirements block qualification when not matched."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRequirementOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!requirement.label.trim()} loading={addRequirement.isPending} onClick={() => addRequirement.mutate()}>
              Add requirement
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Requirement" htmlFor="req-label" className="sm:col-span-2">
            <Input id="req-label" value={requirement.label} onChange={(event) => setRequirement({ ...requirement, label: event.target.value })} placeholder="ISO 9001:2015 certification" />
          </FormField>
          <FormField label="Type" htmlFor="req-kind">
            <Select id="req-kind" value={requirement.kind} onChange={(event) => setRequirement({ ...requirement, kind: event.target.value })}>
              {["certification", "license", "registration", "experience", "location", "document", "financial", "capability"].map((kind) => (
                <option key={kind} value={kind}>{titleCase(kind)}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Mandatory" htmlFor="req-mandatory">
            <Select id="req-mandatory" value={requirement.mandatory ? "yes" : "no"} onChange={(event) => setRequirement({ ...requirement, mandatory: event.target.value === "yes" })}>
              <option value="yes">Mandatory</option>
              <option value="no">Preferred</option>
            </Select>
          </FormField>
          <FormField label="Published value" htmlFor="req-value" className="sm:col-span-2">
            <Textarea id="req-value" value={requirement.value} onChange={(event) => setRequirement({ ...requirement, value: event.target.value })} placeholder="Quoted requirement text or threshold" />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
