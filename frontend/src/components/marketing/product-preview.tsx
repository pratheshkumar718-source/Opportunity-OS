import { ArrowUpRight, Bot, Compass, LayoutDashboard, Radar, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/app/logo";

const STAGES = [
  { label: "Discovered", value: 18, tone: "bg-[#c7cbe8]" },
  { label: "Review", value: 11, tone: "bg-[#a9aef0]" },
  { label: "Qualified", value: 9, tone: "bg-[#8b8feb]" },
  { label: "Proposal", value: 6, tone: "bg-[#7175e4]" },
  { label: "Submitted", value: 4, tone: "bg-[#5657d6]" },
  { label: "Won", value: 2, tone: "bg-[#0e9168]" },
];

const ROWS = [
  { title: "LT distribution panels for substation upgrades", org: "State distribution utility", score: 91, tag: "Tender", eligible: true },
  { title: "Plant electrical maintenance contract", org: "Sundaram Autoparts", score: 84, tag: "Private", eligible: true },
  { title: "Annual automation components supply", org: "Automotive plant, Pune", score: 83, tag: "Rate contract", eligible: true },
];

export function ProductPreview({ className }: { className?: string }) {
  return (
    <figure className={cn("relative", className)}>
      <div className="pointer-events-none absolute -inset-x-6 -top-8 bottom-0 rounded-[28px] bg-accent/[0.045] blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-line bg-panel shadow-pop">
        <div className="flex items-center gap-2 border-b border-line bg-canvas/70 px-3 py-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2 w-2 rounded-full bg-line" />
            <span className="h-2 w-2 rounded-full bg-line" />
            <span className="h-2 w-2 rounded-full bg-line" />
          </span>
          <span className="mx-auto flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-0.5 text-[10px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success/70" />
            app.opportunityos.com/dashboard
          </span>
        </div>

        <div className="flex">
          <div className="hidden w-[52px] shrink-0 border-r border-line bg-panel px-2 py-3 sm:block">
            <LogoMark className="mx-auto h-6 w-6" />
            <div className="mt-5 space-y-3">
              {[LayoutDashboard, Radar, Compass, Users, Bot].map((Icon, index) => (
                <div
                  key={index}
                  className={cn(
                    "mx-auto grid h-7 w-7 place-items-center rounded-md",
                    index === 0 ? "bg-accent/10 text-accent" : "text-muted/60",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                </div>
              ))}
            </div>
            <div className="mt-8 text-center text-muted/40">
              <Settings className="mx-auto h-3.5 w-3.5" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <div>
                <p className="text-[11.5px] font-semibold text-ink">Good morning, Ananya</p>
                <p className="text-[9.5px] text-muted">Here is what is happening across business development</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="hidden rounded-md border border-line px-2 py-1 text-[9px] text-muted sm:inline">Search ⌘K</span>
                <span className="rounded-md bg-accent px-2 py-1 text-[9px] font-medium text-white">Discover</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
              {[
                { label: "Opportunities", value: "24", trend: "+6" },
                { label: "Qualified", value: "11", trend: "+3" },
                { label: "Active leads", value: "18", trend: "+4" },
                { label: "Follow-ups", value: "5", trend: "today" },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-line bg-panel px-2.5 py-2">
                  <p className="text-[9px] font-medium uppercase tracking-[0.06em] text-muted">{kpi.label}</p>
                  <div className="mt-0.5 flex items-end justify-between gap-1">
                    <span className="text-[17px] font-semibold leading-none tracking-[-0.02em] text-ink">{kpi.value}</span>
                    <span className="text-[9px] font-medium text-success">{kpi.trend}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-2 px-3 pb-3 md:grid-cols-[1.35fr_1fr]">
              <div className="rounded-lg border border-line p-3">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="text-[10px] font-semibold text-ink">Opportunity pipeline</p>
                  <span className="text-[9px] text-muted">Last 90 days</span>
                </div>
                <div className="flex h-[86px] items-end gap-2">
                  {STAGES.map((stage) => (
                    <div key={stage.label} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[9px] font-medium tabular-nums text-muted">{stage.value}</span>
                      <div className={cn("w-full rounded-t-[3px]", stage.tone)} style={{ height: `${stage.value * 3.4 + 6}px` }} />
                      <span className="w-full truncate text-center text-[8px] text-muted">{stage.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hidden rounded-lg border border-line p-3 md:block">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[10px] font-semibold text-ink">Agent activity</p>
                  <span className="flex items-center gap-1 text-[9px] text-success">
                    <span className="h-1 w-1 rounded-full bg-success" /> live
                  </span>
                </div>
                <div className="space-y-1.5">
                  {[
                    { name: "Qualification", detail: "Scored 6 opportunities", state: "done" },
                    { name: "Discovery", detail: "Olostep not connected", state: "blocked" },
                    { name: "Proposal", detail: "Draft ready for review", state: "done" },
                  ].map((run) => (
                    <div key={run.name} className="flex items-center gap-1.5 rounded-md bg-canvas/70 px-1.5 py-1">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", run.state === "blocked" ? "bg-warning" : "bg-success")} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[9px] font-medium text-ink">{run.name}</span>
                        <span className="block truncate text-[8.5px] text-muted">{run.detail}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-line px-3 py-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[10px] font-semibold text-ink">Recently discovered</p>
                <span className="text-[9px] text-accent">View all</span>
              </div>
              <div className="space-y-1">
                {ROWS.map((row) => (
                  <div key={row.title} className="flex items-center gap-2 rounded-md px-1 py-1">
                    <div
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[8.5px] font-semibold text-accent"
                      style={{ background: "conic-gradient(rgb(var(--accent)) " + row.score * 3.6 + "deg, rgb(var(--line)) 0deg)" }}
                    >
                      <span className="grid h-[19px] w-[19px] place-items-center rounded-full bg-panel">{row.score}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[9.5px] font-medium text-ink">{row.title}</p>
                      <p className="truncate text-[8.5px] text-muted">{row.org}</p>
                    </div>
                    <span className="hidden rounded border border-line px-1 py-0.5 text-[8px] text-muted sm:inline">{row.tag}</span>
                    <span className="rounded bg-success/10 px-1 py-0.5 text-[8px] font-medium text-success">
                      {row.eligible ? "Eligible" : "Review"}
                    </span>
                    <ArrowUpRight className="h-2.5 w-2.5 shrink-0 text-muted" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 text-center text-[11px] text-muted">
        Product interface shown with a sample workspace
      </figcaption>
    </figure>
  );
}
