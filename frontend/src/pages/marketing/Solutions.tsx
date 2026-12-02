import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Factory, Landmark, Lightbulb, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const SOLUTIONS = [
  {
    icon: Factory,
    title: "Manufacturing companies",
    tagline: "Panel builders, component suppliers and fabricators",
    body: "Bid on government tenders and industrial rate contracts without missing eligibility criteria buried in the annexures.",
    wins: ["Match tenders against BIS, ISO and licence records", "Track submission deadlines across multiple portals", "Reach plant engineering and procurement buyers", "Reuse technical sections across similar bids"],
  },
  {
    icon: Landmark,
    title: "IT service providers",
    tagline: "Application, cloud and cybersecurity firms",
    body: "Track public sector RFPs and enterprise requirements while keeping empanelment and certification evidence ready.",
    wins: ["Discovery across tender portals and buyer sites", "Certification gating before you invest in a response", "Proposal structures for technical and financial bids", "Follow-up cadence from first contact to award"],
  },
  {
    icon: Users,
    title: "Consulting firms",
    tagline: "Advisory and specialist practices",
    body: "Qualify engagements before proposal effort, and keep the relationship history that turns one project into the next.",
    wins: ["Company research before the first meeting", "Weighted fit scoring against service offerings", "Proposal drafts with explicit assumption placeholders", "Pipeline analytics by source and outcome"],
  },
  {
    icon: Lightbulb,
    title: "Startups",
    tagline: "Small teams building a repeatable pipeline",
    body: "Get structure without hiring a business development department. Every stage is visible and every follow-up is scheduled.",
    wins: ["One workspace instead of six browser tabs", "Clear next action on every lead", "Automated reminders for warm opportunities", "Honest analytics with no vanity metrics"],
  },
  {
    icon: Store,
    title: "Small businesses",
    tagline: "Owner-led companies entering new markets",
    body: "Turn local relationships into a documented pipeline with qualification you can trust and proposals you can send.",
    wins: ["Simple onboarding of products and coverage", "Company records built from what you know", "Proposal drafts in plain language", "Tasks and calendar in one place"],
  },
];

export default function Solutions() {
  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Badge tone="accent">Solutions</Badge>
          <h1 className="mt-4 max-w-[780px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[46px]">
            One platform, shaped around how your business sells.
          </h1>
          <p className="mt-4 max-w-[620px] text-[15px] leading-7 text-muted">
            The profile you configure determines what discovery finds, how qualification scores and which proposal evidence is
            available.
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 sm:px-8 lg:grid-cols-2">
          {SOLUTIONS.map((solution) => {
            const Icon = solution.icon;
            return (
              <div key={solution.title} className="rounded-xl border border-line bg-panel p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-canvas text-accent">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-semibold text-ink">{solution.title}</h2>
                      <p className="text-[11.5px] text-muted">{solution.tagline}</p>
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-[13px] leading-6 text-muted">{solution.body}</p>
                <ul className="mt-4 space-y-2">
                  {solution.wins.map((win) => (
                    <li key={win} className="flex gap-2 text-[12.5px] leading-5 text-ink">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      {win}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          <div className="flex flex-col justify-between rounded-xl border border-line bg-canvas/60 p-6">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Not sure where you fit?</h2>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Create a workspace and configure your profile. The product will show you what discovery and qualification
                look like for your actual products, regions and certifications — with sample data clearly labelled.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/register">
                <Button variant="primary">Start growing <ArrowRight className="h-4 w-4" /></Button>
              </Link>
              <Link to="/contact">
                <Button variant="secondary">Talk to us</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
