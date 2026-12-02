import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, TrendingUp } from "lucide-react";
import { get } from "@/lib/api";
import type { AnalyticsData } from "@/lib/types";
import { downloadFile, formatCurrency, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Select } from "@/components/ui/input";

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid rgb(var(--line))",
  background: "rgb(var(--panel))",
  fontSize: 12,
  color: "rgb(var(--ink))",
} as const;

const PIE_COLORS = ["#5657d6", "#8b8feb", "#0e9168", "#b47618", "#c23434", "#718096"];

export default function Analytics() {
  const [days, setDays] = useState(90);
  const [industry, setIndustry] = useState("");

  const analytics = useQuery({
    queryKey: ["analytics", days, industry],
    queryFn: () => get<AnalyticsData>(`/analytics?days=${days}${industry ? `&industry=${encodeURIComponent(industry)}` : ""}`),
  });

  const opportunities = useQuery({
    queryKey: ["opportunities", "analytics-industries"],
    queryFn: () => get<{ items: { industry: string }[] }>("/opportunities?page_size=100"),
  });

  const industries = Array.from(new Set((opportunities.data?.items ?? []).map((item) => item.industry).filter(Boolean)));

  function exportReport() {
    if (!analytics.data) return;
    const data = analytics.data;
    const rows = [
      ["Metric", "Value"],
      ["Range (days)", String(data.range_days)],
      ["Total opportunities", String(data.totals.opportunities)],
      ["Discovered in range", String(data.totals.discovered_in_range)],
      ["Qualified", String(data.totals.qualified)],
      ["Qualified percentage", `${data.totals.qualified_percentage}%`],
      ["Leads", String(data.totals.leads)],
      ["Proposals", String(data.totals.proposals)],
      ["Conversion rate", `${data.totals.conversion_rate}%`],
      ["Won business value", data.totals.won_business_value ? String(data.totals.won_business_value) : "Not recorded"],
      ["Average response (hours)", data.totals.avg_response_hours !== null ? String(data.totals.avg_response_hours) : "Not recorded"],
      ["Follow-up completion", data.totals.follow_up_completion !== null ? `${data.totals.follow_up_completion}%` : "Not recorded"],
      [],
      ["Lead stage", "Count"],
      ...data.lead_funnel.map((stage) => [titleCase(stage.stage), String(stage.count)]),
      [],
      ["Category", "Opportunities"],
      ...data.opportunity_categories.map((category) => [category.name, String(category.value)]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadFile(`opportunityos-analytics-${days}d.csv`, csv);
  }

  if (analytics.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[96px]" />)}</div>
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  }

  if (analytics.isError || !analytics.data) {
    return <ErrorState message={analytics.error instanceof Error ? analytics.error.message : "Analytics unavailable."} onRetry={() => analytics.refetch()} />;
  }

  const data = analytics.data;
  const totals = data.totals;
  const hasData = totals.opportunities > 0 || totals.leads > 0 || totals.proposals > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Analytics"
        description="Computed from records in this workspace. Empty states appear where nothing has been recorded."
        actions={
          <>
            <Select value={String(days)} onChange={(event) => setDays(Number(event.target.value))} className="h-9 w-[140px]">
              {[30, 90, 180, 365].map((range) => <option key={range} value={range}>Last {range} days</option>)}
            </Select>
            <Select value={industry} onChange={(event) => setIndustry(event.target.value)} className="h-9 w-[170px]">
              <option value="">All industries</option>
              {industries.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
            <Button size="sm" variant="secondary" onClick={exportReport}><Download className="h-3.5 w-3.5" /> Export report</Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Opportunities discovered", value: totals.discovered_in_range, note: `${totals.opportunities} tracked in total` },
          { label: "Qualified percentage", value: `${totals.qualified_percentage}%`, note: `${totals.qualified} eligible of ${totals.opportunities}` },
          { label: "Leads generated", value: totals.leads, note: `${totals.conversion_rate}% conversion to won` },
          { label: "Proposals created", value: totals.proposals, note: data.proposal_success_rate !== null ? `${data.proposal_success_rate}% submitted won` : "No outcomes recorded" },
        ].map((item) => (
          <div key={item.label} className="surface p-4">
            <p className="text-[11px] text-muted">{item.label}</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">{item.value}</p>
            <p className="mt-1.5 text-[10.5px] text-muted">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Opportunity discovery trend" description="Weekly discoveries and qualifications" />
          <div className="h-[240px] px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.discovery_trend} margin={{ top: 6, right: 16, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="discovered" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area type="monotone" dataKey="discovered" name="Discovered" stroke="rgb(var(--accent))" strokeWidth={2} fill="url(#discovered)" />
                <Area type="monotone" dataKey="qualified" name="Qualified" stroke="rgb(var(--success))" strokeWidth={1.6} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Opportunity categories" description="Distribution across tracked records" />
          <div className="h-[240px] px-2 py-3">
            {data.opportunity_categories.length === 0 ? (
              <EmptyState title="No categories recorded" description="Add opportunities to see this distribution." className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.opportunity_categories} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} paddingAngle={2}>
                    {data.opportunity_categories.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-2 px-4 pb-3">
            {data.opportunity_categories.map((category, index) => (
              <span key={category.name} className="flex items-center gap-1 text-[10.5px] text-muted">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                {titleCase(category.name)} · {category.value}
              </span>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title="Lead conversion funnel" description="Pipeline stage counts from your CRM" />
          <div className="h-[260px] px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.lead_funnel} layout="vertical" margin={{ top: 4, right: 20, left: 36, bottom: 4 }}>
                <CartesianGrid horizontal={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="stage" width={92} tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} tickFormatter={(value: string) => titleCase(value)} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Leads" fill="rgb(var(--accent))" radius={[0, 3, 3, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Lead sources" description="Where your pipeline comes from" />
          <div className="h-[260px] px-2 py-3">
            {data.lead_sources.length === 0 ? (
              <EmptyState title="No leads recorded" description="Lead sources appear once leads are added." className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.lead_sources} margin={{ top: 6, right: 12, left: -22, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} tickFormatter={(value: string) => titleCase(value)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "rgb(var(--muted))" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="value" name="Leads" fill="rgb(var(--brand))" radius={[3, 3, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Agent execution performance" description="Success rate from recorded runs" />
          {data.agent_performance.length === 0 ? (
            <EmptyState title="No agent runs" description="Run an agent to collect performance data." />
          ) : (
            <div className="divide-y divide-line">
              {data.agent_performance.map((agent) => (
                <div key={agent.agent} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink">{agent.agent}</p>
                    <p className="text-[10.5px] text-muted">{agent.runs} run(s){agent.avg_duration_ms ? ` · ${(agent.avg_duration_ms / 1000).toFixed(1)}s average` : ""}</p>
                  </div>
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                    <div className={`h-full rounded-full ${(agent.success_rate ?? 0) >= 50 ? "bg-success" : "bg-warning"}`} style={{ width: `${agent.success_rate ?? 0}%` }} />
                  </div>
                  <span className="w-9 text-right text-[11px] tabular-nums text-ink">{agent.success_rate !== null ? `${agent.success_rate}%` : "—"}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Business development activity" description="Recorded outcomes and response measures" />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            {[
              { label: "Won business value", value: totals.won_business_value !== null ? formatCurrency(totals.won_business_value) : "Not recorded" },
              { label: "Average response time", value: totals.avg_response_hours !== null ? `${totals.avg_response_hours}h` : "Not recorded" },
              { label: "Follow-up completion", value: totals.follow_up_completion !== null ? `${totals.follow_up_completion}%` : "Not recorded" },
              { label: "Proposal success rate", value: data.proposal_success_rate !== null ? `${data.proposal_success_rate}%` : "Not recorded" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-line bg-canvas/40 px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
                <p className="mt-0.5 text-[14px] font-semibold text-ink">{item.value}</p>
              </div>
            ))}
          </div>
          {!hasData ? (
            <div className="px-4 pb-4">
              <Badge tone="neutral">No activity recorded in this range</Badge>
            </div>
          ) : null}
          {data.proposal_pipeline.length ? (
            <div className="border-t border-line px-4 py-3">
              <p className="label-caps mb-1.5">Proposal pipeline</p>
              <div className="flex flex-wrap gap-1.5">
                {data.proposal_pipeline.map((item) => (
                  <Badge key={item.status} tone="accent">{titleCase(item.status)} · {item.count}</Badge>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-3 text-[11.5px] text-muted">
        <TrendingUp className="h-3.5 w-3.5 shrink-0" />
        All metrics are computed from stored records. Where a value has not been recorded, the interface says so rather than
        estimating it.
      </div>
    </div>
  );
}
