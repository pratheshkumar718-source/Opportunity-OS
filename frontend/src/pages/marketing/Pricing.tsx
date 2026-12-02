import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/dropdown";
import { cn } from "@/lib/utils";

const PLANS = [
  {
    key: "starter",
    name: "Starter",
    monthly: 0,
    annual: 0,
    description: "For a single owner-operator testing a structured process.",
    highlight: false,
    features: [
      "1 workspace, 2 seats",
      "Business profile and onboarding",
      "Opportunity tracking and qualification",
      "Leads, tasks and calendar",
      "Sample dataset for evaluation",
      "Community support",
    ],
    cta: "Start free",
  },
  {
    key: "growth",
    name: "Growth",
    monthly: 4999,
    annual: 3999,
    description: "For teams running continuous discovery and proposals.",
    highlight: true,
    features: [
      "1 workspace, 10 seats",
      "Discovery with your own provider keys",
      "Company intelligence enrichment",
      "Proposal drafting and approval gates",
      "Workflow automation and reminders",
      "Analytics and data export",
      "Email support",
    ],
    cta: "Start 14-day trial",
  },
  {
    key: "scale",
    name: "Scale",
    monthly: 12999,
    annual: 10999,
    description: "For multiple business units and higher proposal volume.",
    highlight: false,
    features: [
      "Unlimited seats per workspace",
      "Multiple workspaces and role controls",
      "Advanced automation with n8n",
      "Audit log retention",
      "Priority support and onboarding",
      "Custom integration review",
    ],
    cta: "Start 14-day trial",
  },
];

export default function Pricing() {
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");

  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="mx-auto max-w-[640px] text-center">
            <Badge tone="accent">Pricing</Badge>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[44px]">
              Priced for growing businesses.
            </h1>
            <p className="mt-4 text-[14.5px] leading-7 text-muted">
              Every plan includes the full evidence model. Integration usage is billed by your own providers, so you keep
              control of search and enrichment costs.
            </p>
            <div className="mt-6 flex justify-center">
              <Segmented
                options={[
                  { key: "monthly", label: "Monthly" },
                  { key: "annual", label: "Annual · save 20%" },
                ]}
                value={cycle}
                onChange={setCycle}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 sm:px-8 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const price = cycle === "monthly" ? plan.monthly : plan.annual;
            return (
              <div
                key={plan.key}
                className={cn(
                  "relative flex flex-col rounded-xl border bg-panel p-6",
                  plan.highlight ? "border-accent/40 shadow-pop" : "border-line",
                )}
              >
                {plan.highlight ? (
                  <span className="absolute -top-2.5 left-6">
                    <Badge tone="accent" className="bg-accent text-white">Most popular</Badge>
                  </span>
                ) : null}
                <p className="text-[13px] font-semibold text-ink">{plan.name}</p>
                <p className="mt-1 min-h-[40px] text-[12px] leading-5 text-muted">{plan.description}</p>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-[30px] font-semibold tracking-[-0.03em] text-ink">
                    {price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`}
                  </span>
                  {price !== 0 ? <span className="text-[12px] text-muted">/ month</span> : null}
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {price === 0 ? "No card required" : cycle === "annual" ? "Billed annually per workspace" : "Billed monthly per workspace"}
                </p>
                <Link to="/register" className="mt-5">
                  <Button variant={plan.highlight ? "primary" : "secondary"} className="w-full">
                    {plan.cta}
                  </Button>
                </Link>
                <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-[12.5px] leading-5 text-ink">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mx-auto mt-8 max-w-[1200px] px-5 sm:px-8">
          <div className="rounded-xl border border-line bg-panel p-5 text-[12px] leading-6 text-muted">
            <p className="font-medium text-ink">About integration costs</p>
            <p className="mt-1">
              Discovery and company enrichment call your own Olostep and Crustdata accounts, billed by those providers.
              OpportunityOS does not resell search credits. If no provider is connected, the app stays fully usable with the
              labelled sample dataset.
            </p>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-[1200px] px-5 sm:px-8">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Common questions</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {[
              { q: "Can I evaluate without API keys?", a: "Yes. The demo workspace ships with clearly labelled sample opportunities, companies, leads and proposals so every screen is usable before you connect anything." },
              { q: "What happens when a key expires?", a: "Agent runs fail with the provider error and the integration shows an error state. Nothing is presented as a successful search." },
              { q: "Do you store our proposal content?", a: "Yes, in your workspace database. Exports are available to administrators at any time from Settings." },
              { q: "Is an LLM required?", a: "No. Qualification is deterministic. Proposal drafts use templates when no LLM provider is configured, with placeholders for unknown facts." },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-line bg-panel p-4">
                <p className="text-[12.5px] font-semibold text-ink">{item.q}</p>
                <p className="mt-1 text-[12px] leading-6 text-muted">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-panel py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Need a custom rollout?</h2>
            <p className="mt-1 text-[13px] text-muted">We can review integrations, roles and data residency requirements.</p>
          </div>
          <Link to="/contact">
            <Button variant="secondary">Contact sales <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
