import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Fingerprint,
  Radar,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    id: "discovery",
    icon: Radar,
    eyebrow: "Opportunity discovery",
    title: "Search where the work actually is.",
    body: "Run procurement and B2B discovery against your saved business profile. Every result keeps its source URL, retrieval timestamp and extraction status so nothing is presented as verified when it is not.",
    points: [
      "Government tenders, RFPs, RFQs and public procurement notices",
      "B2B buyer and partnership discovery by industry and location",
      "Saved searches with deadline, budget and eligibility filters",
      "Explicit disconnected state when a discovery provider is not configured",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex items-center justify-between border-b border-line pb-2.5">
          <p className="text-[11.5px] font-semibold text-ink">Discovery results</p>
          <span className="text-[10px] text-muted">Sample dataset</span>
        </div>
        {[
          { title: "LT distribution panels", score: 91, state: "Eligible" },
          { title: "Plant maintenance contract", score: 84, state: "Eligible" },
          { title: "Solar inverter supply", score: 30, state: "Not eligible" },
        ].map((row) => (
          <div key={row.title} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line text-[10.5px] font-semibold tabular-nums text-ink">
              {row.score}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-ink">{row.title}</p>
              <p className="text-[10.5px] text-muted">Source stored · Verified timestamp</p>
            </div>
            <Badge tone={row.score > 60 ? "success" : "danger"}>{row.state}</Badge>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "intelligence",
    icon: Building2,
    eyebrow: "Business intelligence",
    title: "Understand the buyer before the meeting.",
    body: "Company records keep their provenance: which provider returned the data, when it was updated and what confidence level applies. User-provided facts stay labelled as user-provided.",
    points: [
      "Firmographics, industry, size and headquarters",
      "Public business signals with source attribution",
      "Related leads and opportunities on one company record",
      "No invented contacts, financials or employee counts",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[12px] font-semibold text-ink">Sundaram Autoparts</p>
            <p className="text-[10.5px] text-muted">Automotive · Chakan, Pune</p>
          </div>
          <Badge tone="success">Verified</Badge>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { label: "Employees", value: "500–1000" },
            { label: "Source", value: "Crustdata" },
            { label: "Last updated", value: "2 days ago" },
            { label: "Signals", value: "1 public" },
          ].map((item) => (
            <div key={item.label} className="rounded-lg bg-canvas px-2.5 py-2">
              <p className="text-[9.5px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-ink">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "qualification",
    icon: ClipboardCheck,
    eyebrow: "Lead qualification",
    title: "Decide with rules you can defend.",
    body: "The match score is a transparent weighted model over five dimensions. Mandatory requirements are evaluated separately in Python and override the score. A missing certification cannot be talked away by a model.",
    points: [
      "0.35 relevance + 0.25 location + 0.20 eligibility + 0.10 capability + 0.10 deadline",
      "Mandatory requirements: matched, not matched, needs verification, unknown",
      "Missing information and recommendations on every assessment",
      "Every requirement links to the profile value that satisfied it",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11.5px] font-semibold text-ink">Match breakdown</p>
          <span className="text-[10px] text-muted">Rules engine</span>
        </div>
        <div className="mt-3 space-y-2">
          {[
            { label: "Product relevance", score: 88, weight: "35%" },
            { label: "Location suitability", score: 100, weight: "25%" },
            { label: "Eligibility", score: 55, weight: "20%" },
            { label: "Capabilities", score: 80, weight: "10%" },
            { label: "Deadline feasibility", score: 90, weight: "10%" },
          ].map((dimension) => (
            <div key={dimension.label} className="flex items-center gap-2">
              <span className="w-[104px] shrink-0 text-[10px] text-muted">{dimension.label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-accent" style={{ width: `${dimension.score}%` }} />
              </div>
              <span className="w-7 text-right text-[10px] tabular-nums text-ink">{dimension.score}</span>
              <span className="w-7 text-right text-[9px] text-muted">{dimension.weight}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "proposals",
    icon: FileText,
    eyebrow: "Proposal intelligence",
    title: "Draft faster without inventing facts.",
    body: "Proposals are assembled from your recorded profile and the published requirement. Anything unknown becomes a visible placeholder — never a confident fabrication about turnover, past contracts or certifications.",
    points: [
      "Eleven-section structure from executive summary to supporting documents",
      "Section regeneration with an optional connected LLM provider",
      "Version history with author and change note",
      "Internal approval gate before a document can be marked submitted",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11.5px] font-semibold text-ink">Proposal draft</p>
          <Badge tone="warning">3 placeholders</Badge>
        </div>
        <div className="mt-3 space-y-2">
          {["Executive summary", "Understanding of requirements", "Commercial information"].map((section, index) => (
            <div key={section} className="rounded-lg border border-line px-2.5 py-2">
              <div className="flex items-center justify-between">
                <p className="text-[10.5px] font-medium text-ink">{section}</p>
                {index === 2 ? <span className="text-[9px] text-warning">Needs input</span> : <span className="text-[9px] text-success">Ready</span>}
              </div>
              <div className="mt-1.5 space-y-1">
                <div className="h-1 w-full rounded bg-line" />
                <div className="h-1 w-[82%] rounded bg-line" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "automation",
    icon: Workflow,
    eyebrow: "Workflow automation",
    title: "Follow-through that runs on its own.",
    body: "Deadline reminders, follow-up queues and qualification refreshes run as workflow definitions with recorded execution history. Connect n8n when you need approvals and external systems.",
    points: [
      "Tender deadline reminders with configurable windows",
      "Follow-up tasks from lead pipeline dates",
      "Approval gates before external communication",
      "Execution history with duration, status and errors",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <p className="text-[11.5px] font-semibold text-ink">Tender deadline reminder</p>
        <p className="mt-0.5 text-[10px] text-muted">Every day at 09:00 · Local executor</p>
        <div className="mt-3 space-y-1.5">
          {[
            { step: "Start workflow", state: "done" },
            { step: "Scan open tenders (10 day window)", state: "done" },
            { step: "Create reminder tasks", state: "done" },
            { step: "Notify workspace owner", state: "done" },
          ].map((row) => (
            <div key={row.step} className="flex items-center gap-2 rounded-md bg-canvas px-2 py-1.5">
              <CheckCircle2 className="h-3 w-3 text-success" />
              <span className="text-[10.5px] text-ink">{row.step}</span>
              <span className="ml-auto text-[9px] text-muted">{row.state}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "analytics",
    icon: BarChart3,
    eyebrow: "Business analytics",
    title: "Only numbers you can trace back.",
    body: "Every metric is computed from records in your workspace. When there is nothing recorded, the interface shows an empty state rather than a decorative chart.",
    points: [
      "Discovery volume and qualification rate over time",
      "Lead conversion funnel by pipeline stage",
      "Proposal outcomes and average response time",
      "Agent execution performance from real run history",
    ],
    visual: (
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex items-end justify-between">
          <p className="text-[11.5px] font-semibold text-ink">Lead conversion funnel</p>
          <span className="text-[10px] text-muted">Last 90 days</span>
        </div>
        <div className="mt-3 space-y-1.5">
          {[
            { stage: "New", count: 24, width: "100%" },
            { stage: "Qualified", count: 14, width: "72%" },
            { stage: "Proposal sent", count: 7, width: "46%" },
            { stage: "Won", count: 3, width: "24%" },
          ].map((row) => (
            <div key={row.stage} className="flex items-center gap-2">
              <span className="w-[70px] text-[10px] text-muted">{row.stage}</span>
              <div className="h-4 flex-1 rounded bg-canvas">
                <div className="grid h-4 place-items-start rounded bg-accent/20 pl-1 text-[9px] leading-4 text-accent" style={{ width: row.width }}>
                  {row.count}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
];

export default function Features() {
  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="max-w-[760px]">
            <Badge tone="accent">Platform</Badge>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[46px]">
              A complete business development system, not a dashboard skin.
            </h1>
            <p className="mt-4 max-w-[640px] text-[15px] leading-7 text-muted">
              Six capabilities that share one business profile, one evidence model and one audit trail. Each one is useful on
              its own and stronger together.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                { icon: Fingerprint, label: "Evidence-linked data" },
                { icon: ShieldCheck, label: "Workspace isolation" },
                { icon: Bot, label: "Five specialised agents" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <span key={item.label} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[11.5px] text-muted">
                    <Icon className="h-3.5 w-3.5 text-accent" /> {item.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon;
          return (
            <section key={feature.id} id={feature.id} className="border-b border-line py-12 last:border-0 sm:py-16">
              <div className={`grid items-center gap-8 lg:grid-cols-2 lg:gap-16 ${index % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""}`}>
                <div>
                  <div className="flex items-center gap-2 text-accent">
                    <Icon className="h-4 w-4" />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em]">{feature.eyebrow}</span>
                  </div>
                  <h2 className="mt-3 text-[25px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[30px]">
                    {feature.title}
                  </h2>
                  <p className="mt-3 text-[13.5px] leading-7 text-muted">{feature.body}</p>
                  <ul className="mt-5 space-y-2.5">
                    {feature.points.map((point) => (
                      <li key={point} className="flex gap-2 text-[12.5px] leading-5 text-ink">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <Link to="/register" className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline">
                    Try it in your workspace <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div>{feature.visual}</div>
              </div>
            </section>
          );
        })}
      </div>

      <section className="border-t border-line bg-panel py-14">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-5 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">See it with your own business profile.</h2>
            <p className="mt-1 text-[13px] text-muted">Setup takes about five minutes. Sample data is clearly labelled.</p>
          </div>
          <Link to="/register">
            <Button variant="primary" size="lg">
              Get started <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
