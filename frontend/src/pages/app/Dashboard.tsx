import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CalendarClock,
  CircleDollarSign,
  ClipboardCheck,
  Compass,
  FileText,
  Plus,
  Radar,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { get, post } from "@/lib/api";
import type { DashboardData } from "@/lib/types";
import { budgetLabel, cn, deadlineLabel, formatDate, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge, EligibilityBadge, MatchScore, StatusBadge } from "@/components/ui/badge";
import { ErrorState, Skeleton, Sparkline } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/input";
import { THead, TR, Table, TD, TH, TableShell } from "@/components/ui/table";

function MetricTile({
  label,
  value,
  trend,
  icon,
  href,
  spark,
}: {
  label: string;
  value: number | string;
  trend?: number | null;
  icon: React.ReactNode;
  href: string;
  spark?: number[];
}) {
  return (
    <Link to={href} className="group rounded-xl border border-line bg-panel p-4 transition-all hover:border-accent/30 hover:shadow-card">
      <div className="flex items-start justify-between">
        <span className="text-[11.5px] font-medium text-muted">{label}</span>
        <span className="text-muted transition-colors group-hover:text-accent">{icon}</span>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink">{value}</span>
        {trend !== null && trend !== undefined ? (
          <span className={cn("mb-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium", trend >= 0 ? "text-success" : "text-danger")}>
            {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(trend)}%
          </span>
        ) : null}
      </div>
      {spark && spark.length > 1 ? <div className="mt-2 opacity-80"><Sparkline values={spark} height={22} /></div> : <div className="mt-1 h-[22px]" />}
    </Link>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [leadOpen, setLeadOpen] = useState(false);
  const [lead, setLead] = useState({ name: "", company_name: "", email: "", industry: "", stage: "new", estimated_value: "" });

  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => get<DashboardData>("/dashboard"),
  });

  const createLead = useMutation({
    mutationFn: () =>
      post("/leads", {
        name: lead.name,
        company_name: lead.company_name,
        email: lead.email,
        industry: lead.industry,
        stage: lead.stage,
        estimated_value: lead.estimated_value ? Number(lead.estimated_value) : null,
      }),
    onSuccess: () => {
      toast.success("Lead added to your pipeline");
      setLeadOpen(false);
      setLead({ name: "", company_name: "", email: "", industry: "", stage: "new", estimated_value: "" });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add lead"),
  });

  if (dashboard.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-[112px]" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-[300px]" />
          <Skeleton className="h-[300px]" />
        </div>
      </div>
    );
  }

  if (dashboard.isError || !dashboard.data) {
    return <ErrorState message={dashboard.error instanceof Error ? dashboard.error.message : "Dashboard unavailable."} onRetry={() => dashboard.refetch()} />;
  }

  const data = dashboard.data;
  const kpis = data.kpis;
  const trendSeries = data.analytics.discovery_trend;
  const pipelineTotal = data.pipeline.reduce((sum, stage) => sum + stage.count, 0);
  const empty = kpis.total_opportunities === 0 && kpis.active_leads === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Good morning, ${data.greeting_name || "there"}`}
        description="Here's what's happening across your business development operation."
        meta={data.business.is_demo ? <Badge tone="warning">Sample workspace</Badge> : null}
        actions={
          <>
            <Button variant="primary" size="sm" onClick={() => navigate("/app/discover")}>
              <Radar className="h-3.5 w-3.5" /> Discover opportunities
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setLeadOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add lead
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate("/app/proposals?create=1")}>
              <FileText className="h-3.5 w-3.5" /> Create proposal
            </Button>
          </>
        }
      />

      {!data.onboarding_complete ? (
        <div className="flex flex-col gap-3 rounded-xl border border-accent/25 bg-accent/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13px] font-semibold text-ink">Finish your business profile</p>
            <p className="mt-0.5 text-[12px] text-muted">Qualification and proposals need your products, certifications and coverage.</p>
          </div>
          <Link to="/onboarding"><Button size="sm" variant="primary">Complete setup</Button></Link>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricTile label="Total opportunities" value={kpis.total_opportunities} trend={kpis.trends.opportunities} icon={<Compass className="h-4 w-4" />} href="/app/opportunities" spark={trendSeries.map((point) => point.discovered)} />
        <MetricTile label="Qualified" value={kpis.qualified_opportunities} icon={<ClipboardCheck className="h-4 w-4" />} href="/app/opportunities?eligibility=matched" spark={trendSeries.map((point) => point.qualified)} />
        <MetricTile label="Active leads" value={kpis.active_leads} trend={kpis.trends.leads} icon={<Users className="h-4 w-4" />} href="/app/leads" />
        <MetricTile label="Proposals created" value={kpis.proposals_created} trend={kpis.trends.proposals} icon={<FileText className="h-4 w-4" />} href="/app/proposals" />
        <MetricTile label="Pending follow-ups" value={kpis.pending_follow_ups} icon={<CalendarClock className="h-4 w-4" />} href="/app/tasks" />
      </div>

      {empty ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-canvas text-accent">
              <Sparkles className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-[16px] font-semibold text-ink">Your workspace is ready for its first opportunity</h2>
            <p className="mt-1.5 text-[12.5px] leading-6 text-muted">
              Start a discovery search to find tenders and buyers that match your profile, or add an opportunity you already
              know about. Every record can be qualified against your capabilities.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="primary" size="sm" onClick={() => navigate("/app/discover")}>Start discovery</Button>
              <Button variant="secondary" size="sm" onClick={() => navigate("/app/opportunities")}>Add manually</Button>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <CardHeader
            title="Opportunity pipeline"
            description={`${pipelineTotal} tracked opportunities across seven stages`}
            action={<Button size="sm" variant="ghost" onClick={() => navigate("/app/opportunities")}>View all <ArrowRight className="h-3.5 w-3.5" /></Button>}
          />
          <div className="px-2 pb-2 pt-4">
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.pipeline} margin={{ top: 4, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                  <XAxis dataKey="stage" tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgb(var(--canvas))" }}
                    contentStyle={{ borderRadius: 8, border: "1px solid rgb(var(--line))", background: "rgb(var(--panel))", fontSize: 12, color: "rgb(var(--ink))" }}
                  />
                  <Bar dataKey="count" name="Opportunities" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Business growth insights" description="Generated from recorded workspace data" />
          <div className="space-y-3 p-4">
            {data.insights.map((insight, index) => (
              <div key={index} className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <p className="text-[12.5px] leading-5 text-ink">{insight}</p>
              </div>
            ))}
            <div className="mt-2 rounded-lg border border-line bg-canvas/60 p-3">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-muted">Qualified rate</span>
                <span className="font-medium text-ink">{data.analytics.totals.qualified_percentage}%</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11.5px]">
                <span className="text-muted">Lead conversion</span>
                <span className="font-medium text-ink">{data.analytics.totals.conversion_rate}%</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11.5px]">
                <span className="text-muted">Won value recorded</span>
                <span className="font-medium text-ink">{data.analytics.totals.won_business_value ? `₹${data.analytics.totals.won_business_value.toLocaleString("en-IN")}` : "None recorded"}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <TableShell>
          <CardHeader
            title="Recently discovered"
            description="Latest opportunities saved to this workspace"
            action={<Button size="sm" variant="ghost" onClick={() => navigate("/app/opportunities")}>All opportunities <ArrowRight className="h-3.5 w-3.5" /></Button>}
          />
          {data.recent_opportunities.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">No opportunities yet. Run a discovery search to get started.</p>
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Opportunity</TH>
                  <TH>Source</TH>
                  <TH>Deadline</TH>
                  <TH className="text-right">Match</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <tbody>
                {data.recent_opportunities.map((opportunity) => (
                  <TR key={opportunity.id} onClick={() => navigate(`/app/opportunities/${opportunity.id}`)}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <MatchScore score={opportunity.match_score} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-medium text-ink">{opportunity.title}</p>
                          <p className="truncate text-[11px] text-muted">{opportunity.organization || opportunity.category} · {budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</p>
                        </div>
                      </div>
                    </TD>
                    <TD><span className="text-[11.5px] text-muted">{opportunity.source_name}</span></TD>
                    <TD>
                      <div>
                        <p className="text-[11.5px] text-ink">{formatDate(opportunity.deadline)}</p>
                        <p className="text-[10.5px] text-muted">{deadlineLabel(opportunity.deadline)}</p>
                      </div>
                    </TD>
                    <TD className="text-right"><EligibilityBadge state={opportunity.eligibility} /></TD>
                    <TD><StatusBadge status={opportunity.status} /></TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          )}
        </TableShell>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Lead pipeline" description="Distribution across CRM stages" action={<Button size="sm" variant="ghost" onClick={() => navigate("/app/leads")}>Open</Button>} />
            <div className="space-y-2 p-4">
              {data.lead_pipeline.filter((stage) => stage.count > 0).length === 0 ? (
                <p className="py-3 text-center text-[12px] text-muted">No leads recorded.</p>
              ) : (
                data.lead_pipeline.map((stage) => {
                  const max = Math.max(...data.lead_pipeline.map((item) => item.count), 1);
                  return (
                    <div key={stage.key} className="flex items-center gap-2">
                      <span className="w-[92px] shrink-0 text-[11px] text-muted">{stage.stage}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full bg-accent/70" style={{ width: `${(stage.count / max) * 100}%` }} />
                      </div>
                      <span className="w-5 text-right text-[11px] tabular-nums text-ink">{stage.count}</span>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Upcoming deadlines" description="Tenders, tasks and follow-ups" />
            <div className="divide-y divide-line">
              {data.deadlines.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12px] text-muted">Nothing scheduled.</p>
              ) : (
                data.deadlines.slice(0, 5).map((deadline, index) => (
                  <Link key={`${deadline.title}-${index}`} to={deadline.href} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-canvas/60">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-canvas text-[10px] font-semibold text-ink">
                      {formatDate(deadline.date, "—").split(" ")[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-ink">{deadline.title}</p>
                      <p className="text-[10.5px] text-muted">{deadline.type} · {deadlineLabel(deadline.date)}</p>
                    </div>
                    <ArrowRight className="h-3 w-3 shrink-0 text-muted" />
                  </Link>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="AI agent activity" description="Latest recorded runs per agent" action={<Button size="sm" variant="ghost" onClick={() => navigate("/app/agents")}>Open agents</Button>} />
          <div className="divide-y divide-line">
            {data.agents.map((agent) => (
              <div key={agent.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/[0.08] text-accent">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">{agent.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    {agent.current_task || "Idle"} · {agent.last_run_at ? relativeTime(agent.last_run_at) : "never run"}
                  </p>
                </div>
                <Badge tone={agent.last_result === "failed" ? "danger" : agent.last_result === "success" ? "success" : "neutral"}>
                  {agent.last_result ? titleCase(agent.last_result) : "No runs"}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent activity" description="Workspace interactions and audit events" />
          <div className="divide-y divide-line">
            {data.activity.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12px] text-muted">No activity recorded yet.</p>
            ) : (
              data.activity.map((item, index) => (
                <div key={index} className="flex items-start gap-3 px-4 py-2.5">
                  <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", item.kind === "interaction" ? "bg-accent" : "bg-success")} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] leading-5 text-ink">{item.title}</p>
                    <p className="text-[10.5px] text-muted">{item.actor} · {relativeTime(item.at)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={leadOpen}
        onClose={() => setLeadOpen(false)}
        title="Add a lead"
        description="Manually recorded leads are marked as user-provided."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setLeadOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!lead.name.trim()} loading={createLead.isPending} onClick={() => createLead.mutate()}>
              Add lead
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Contact name" htmlFor="lead-name">
            <Input id="lead-name" value={lead.name} onChange={(event) => setLead({ ...lead, name: event.target.value })} placeholder="Rohit Kulkarni" />
          </FormField>
          <FormField label="Company" htmlFor="lead-company">
            <Input id="lead-company" value={lead.company_name} onChange={(event) => setLead({ ...lead, company_name: event.target.value })} placeholder="Sundaram Autoparts" />
          </FormField>
          <FormField label="Email" htmlFor="lead-email">
            <Input id="lead-email" type="email" value={lead.email} onChange={(event) => setLead({ ...lead, email: event.target.value })} placeholder="name@company.in" />
          </FormField>
          <FormField label="Industry" htmlFor="lead-industry">
            <Input id="lead-industry" value={lead.industry} onChange={(event) => setLead({ ...lead, industry: event.target.value })} placeholder="Manufacturing" />
          </FormField>
          <FormField label="Stage" htmlFor="lead-stage">
            <Select id="lead-stage" value={lead.stage} onChange={(event) => setLead({ ...lead, stage: event.target.value })}>
              {["new", "researched", "qualified", "contacted", "meeting_scheduled", "proposal_sent", "negotiation", "won", "lost"].map((stage) => (
                <option key={stage} value={stage}>{titleCase(stage)}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Estimated value (INR)" htmlFor="lead-value">
            <Input id="lead-value" inputMode="numeric" value={lead.estimated_value} onChange={(event) => setLead({ ...lead, estimated_value: event.target.value.replace(/\D/g, "") })} placeholder="1250000" />
          </FormField>
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-canvas/60 p-3 text-[11.5px] leading-5 text-muted">
          <CircleDollarSign className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Only record contact details you are permitted to store. Imported lists are your responsibility.
        </div>
      </Modal>
    </div>
  );
}
