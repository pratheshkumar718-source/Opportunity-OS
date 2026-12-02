import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  Globe2,
  Radar,
  Search,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductPreview } from "@/components/marketing/product-preview";

const CAPABILITIES = [
  {
    icon: Radar,
    title: "Opportunity discovery",
    body: "Search procurement notices and the open web against your actual capabilities, then keep every source and retrieval timestamp.",
    href: "/features",
  },
  {
    icon: Building2,
    title: "Business intelligence",
    body: "Research buyers before you spend time on them: what they do, where they operate and what signals matter.",
    href: "/features",
  },
  {
    icon: ClipboardCheck,
    title: "Lead qualification",
    body: "Score opportunities with a transparent weighted model and enforce mandatory eligibility rules separately.",
    href: "/how-it-works",
  },
  {
    icon: FileText,
    title: "Proposal intelligence",
    body: "Draft proposals from verified business data, with every missing fact flagged for a human instead of invented.",
    href: "/features",
  },
  {
    icon: Workflow,
    title: "Workflow automation",
    body: "Deadline reminders, follow-up queues and approval gates that run from your workspace and record every execution.",
    href: "/features",
  },
  {
    icon: BarChart3,
    title: "Business analytics",
    body: "See discovery volume, qualification rate, lead conversion and proposal outcomes from data you actually recorded.",
    href: "/features",
  },
];

const PROBLEMS = [
  "Buyers are scattered across procurement portals and company sites.",
  "Eligibility criteria are buried in PDFs and reviewed too late.",
  "Company research eats hours before a single conversation happens.",
  "Proposals restart from a blank page every time.",
  "Deadlines and follow-ups live in someone's inbox.",
];

export default function Landing() {
  return (
    <div>
      <section className="relative overflow-hidden pb-10 pt-14 sm:pt-20">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(86,87,214,0.09),transparent_65%)]" aria-hidden />
        <div className="relative mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="mx-auto max-w-[820px] text-center">
            <Badge tone="accent" className="mb-4 px-2 py-1 text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Autonomous business development for growing businesses
            </Badge>
            <h1 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[50px] lg:text-[58px]">
              Your next business opportunity is already out there.
            </h1>
            <p className="mx-auto mt-5 max-w-[640px] text-[15px] leading-7 text-muted sm:text-[16px]">
              OpportunityOS helps growing businesses discover customers, identify opportunities, research buyers, prepare
              proposals and manage follow-ups — all from one intelligent workspace.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <Link to="/register" className="w-full sm:w-auto">
                <Button variant="primary" size="lg" className="w-full px-5 sm:w-auto">
                  Start growing <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/features" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full px-5 sm:w-auto">
                  Explore platform
                </Button>
              </Link>
            </div>
            <p className="mt-3 text-[11.5px] text-muted">
              Demo workspace available · No credit card required · Sample data clearly labelled
            </p>
          </div>

          <div className="mt-12 sm:mt-14">
            <ProductPreview />
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-panel py-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Built for the way Indian MSMEs win work
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[12.5px] font-medium text-muted">
            {["Electrical equipment", "IT services", "Industrial supply", "Consulting", "Manufacturing", "Engineering services"].map((sector) => (
              <span key={sector} className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-accent/60" />
                {sector}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            <div>
              <p className="label-caps">The problem</p>
              <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[34px]">
                Business development is still run by hand.
              </h2>
              <p className="mt-4 text-[14px] leading-7 text-muted">
                Most growing companies do not lack ambition. They lack the operating system for finding, qualifying and
                converting work consistently. The work is fragmented across tabs, spreadsheets and memory.
              </p>
              <ul className="mt-6 space-y-3">
                {PROBLEMS.map((problem) => (
                  <li key={problem} className="flex gap-2.5 text-[13.5px] leading-6 text-ink">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-danger/70" />
                    {problem}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-line bg-panel p-6 shadow-card sm:p-8">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent">
                  <Compass className="h-4 w-4" />
                </span>
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">The OpportunityOS way</p>
              </div>
              <h3 className="mt-4 text-[22px] font-semibold leading-snug tracking-[-0.02em] text-ink">
                One workspace, from first signal to signed work.
              </h3>
              <div className="mt-6 space-y-4">
                {[
                  { title: "Discover against your profile", body: "Search only what you can actually deliver, with source evidence attached." },
                  { title: "Know before you bid", body: "Mandatory requirements are checked with deterministic rules, not optimistic AI." },
                  { title: "Never start from zero", body: "Proposal sections are built from recorded facts and flagged where input is missing." },
                  { title: "Follow through automatically", body: "Reminders, follow-ups and approvals run on schedules you control." },
                ].map((item, index) => (
                  <div key={item.title} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-canvas text-[11px] font-semibold text-muted">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-[13.5px] font-medium text-ink">{item.title}</p>
                      <p className="mt-0.5 text-[12.5px] leading-5 text-muted">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-7 border-t border-line pt-5">
                <Link to="/how-it-works" className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline">
                  See the full workflow <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-panel py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="max-w-[620px]">
            <p className="label-caps">Platform</p>
            <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[34px]">
              Everything a business development team needs in one place.
            </h2>
            <p className="mt-3 text-[14px] leading-7 text-muted">
              Six connected capabilities that replace the patchwork of portals, spreadsheets and disconnected tools.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((capability) => {
              const Icon = capability.icon;
              return (
                <Link
                  key={capability.title}
                  to={capability.href}
                  className="group rounded-xl border border-line bg-panel p-5 transition-all hover:border-accent/30 hover:shadow-card"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-canvas text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-4 text-[14px] font-semibold text-ink">{capability.title}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-muted">{capability.body}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted transition-colors group-hover:text-accent">
                    Learn more <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="text-center">
            <p className="label-caps">How it works</p>
            <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[34px]">
              Five stages from profile to execution.
            </h2>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: Building2, title: "Business profile", body: "Record products, certifications and coverage once." },
              { icon: Search, title: "Discovery", body: "Search procurement and B2B sources with evidence." },
              { icon: Globe2, title: "Intelligence", body: "Enrich the buyer and understand the requirement." },
              { icon: ShieldCheck, title: "Qualification", body: "Apply mandatory rules and a weighted score." },
              { icon: FileText, title: "Execution", body: "Draft the proposal, approve, submit and follow up." },
            ].map((stage, index) => {
              const Icon = stage.icon;
              return (
                <div key={stage.title} className="relative rounded-xl border border-line bg-panel p-4">
                  <div className="flex items-center justify-between">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/[0.08] text-accent">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-muted/60">0{index + 1}</span>
                  </div>
                  <p className="mt-3 text-[13px] font-semibold text-ink">{stage.title}</p>
                  <p className="mt-1 text-[12px] leading-5 text-muted">{stage.body}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12px] text-muted">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Source evidence on every extracted fact</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Mandatory eligibility rules cannot be overridden</span>
            <span className="flex items-center gap-1.5"><Bot className="h-3.5 w-3.5 text-accent" /> Human approval before any submission</span>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-panel py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-[560px]">
              <p className="label-caps">Solutions</p>
              <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[34px]">
                Built for teams that sell to businesses and government.
              </h2>
            </div>
            <Link to="/solutions" className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline">
              Compare solutions <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { title: "Manufacturing", body: "Panel, component and fabrication suppliers bidding on tenders and rate contracts." },
              { title: "IT services", body: "Application, cloud and security firms tracking government and enterprise RFPs." },
              { title: "Consulting firms", body: "Advisory teams qualifying engagements before investing proposal effort." },
              { title: "Startups", body: "Early teams building a repeatable pipeline without adding headcount." },
              { title: "Small businesses", body: "Owner-led companies that need structure, not another spreadsheet." },
            ].map((solution) => (
              <div key={solution.title} className="rounded-xl border border-line bg-canvas/50 p-4">
                <Users className="h-4 w-4 text-muted" />
                <p className="mt-3 text-[13px] font-semibold text-ink">{solution.title}</p>
                <p className="mt-1 text-[12px] leading-5 text-muted">{solution.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-brand px-6 py-12 text-center sm:px-12">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.12),transparent_60%)]" aria-hidden />
            <div className="relative">
              <h2 className="mx-auto max-w-[620px] text-[27px] font-semibold leading-[1.2] tracking-[-0.025em] text-white sm:text-[34px]">
                Build a smarter business development operation.
              </h2>
              <p className="mx-auto mt-3 max-w-[520px] text-[13.5px] leading-6 text-white/70">
                Start with your business profile. OpportunityOS handles discovery, research, qualification and follow-up
                from there.
              </p>
              <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
                <Link to="/register">
                  <Button variant="primary" size="lg" className="bg-white px-5 text-brand hover:bg-white/90">
                    Get started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button size="lg" className="border border-white/20 bg-transparent px-5 text-white hover:bg-white/10">
                    Talk to us
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
