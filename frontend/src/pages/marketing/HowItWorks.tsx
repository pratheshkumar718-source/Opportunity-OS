import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, CircleSlash, FileWarning, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STAGES = [
  {
    title: "Business profile",
    body: "Record what you sell, where you operate, which certifications you hold and what documents you can attach. This is the single source of truth every score and proposal section reads from.",
    outputs: ["Products and services with keywords", "Certifications, licences and documents", "Service regions and experience", "Growth objectives"],
  },
  {
    title: "Discovery",
    body: "Search procurement notices or B2B buyers using the profile as context. Results are stored with the source URL, the quoted text and the retrieval timestamp. If a provider is not connected, the job fails visibly.",
    outputs: ["Live discovery job with real stage progress", "Sample dataset mode clearly labelled", "Saved searches and filters", "Evidence records per result"],
  },
  {
    title: "Intelligence",
    body: "Enrich the buyer company and read the requirement. Extracted facts are marked extracted; verified provider data is marked verified; AI interpretation is always separate from both.",
    outputs: ["Company profile with provenance", "Hiring and expansion signals where available", "Requirement extraction into structured fields", "Source links and last updated time"],
  },
  {
    title: "Qualification",
    body: "The matching engine scores relevance, location, eligibility, capability and deadline. Mandatory requirements are checked by deterministic rules and can block an opportunity regardless of the weighted score.",
    outputs: ["Dimension scores and weights", "Mandatory requirement comparison", "Missing information list", "Plain-language explanation"],
  },
  {
    title: "Execution",
    body: "Generate a proposal, review placeholders, route it for internal approval and record submission. Follow-ups and deadline reminders are created as tasks and workflow runs.",
    outputs: ["Eleven-section proposal draft", "Version history and approval record", "Printable PDF export", "Tasks, reminders and workflow history"],
  },
];

export default function HowItWorks() {
  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Badge tone="accent">How it works</Badge>
          <h1 className="mt-4 max-w-[760px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[46px]">
            From a saved profile to a submitted proposal.
          </h1>
          <p className="mt-4 max-w-[620px] text-[15px] leading-7 text-muted">
            Five stages, one evidence trail. Nothing is invented, and nothing is submitted without a human decision.
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-[900px] px-5 sm:px-8">
          <ol className="relative space-y-8 border-l border-line pl-6 sm:pl-8">
            {STAGES.map((stage, index) => (
              <li key={stage.title} className="relative">
                <span className="absolute -left-[33px] top-0 grid h-7 w-7 place-items-center rounded-full border border-line bg-panel text-[11px] font-semibold text-accent sm:-left-[41px]">
                  {index + 1}
                </span>
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">{stage.title}</h2>
                <p className="mt-2 text-[13.5px] leading-7 text-muted">{stage.body}</p>
                <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {stage.outputs.map((output) => (
                    <div key={output} className="flex items-start gap-2 text-[12px] leading-5 text-ink">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      {output}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-line bg-panel py-14">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">How the match score is calculated</h2>
          <p className="mt-2 max-w-[680px] text-[13.5px] leading-7 text-muted">
            Each dimension is scored from 0 to 100. The total is a weighted sum, then mandatory requirements are applied
            separately and can cap or block the result.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Product / service relevance", weight: "35%" },
              { label: "Location suitability", weight: "25%" },
              { label: "Eligibility", weight: "20%" },
              { label: "Certifications and capabilities", weight: "10%" },
              { label: "Deadline feasibility", weight: "10%" },
            ].map((dimension) => (
              <div key={dimension.label} className="rounded-xl border border-line bg-canvas/50 p-4">
                <p className="text-[20px] font-semibold tracking-[-0.02em] text-accent">{dimension.weight}</p>
                <p className="mt-1 text-[12px] leading-5 text-ink">{dimension.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-line bg-panel px-4 py-3 font-mono text-[12px] text-ink">
            Match score = 0.35P + 0.25L + 0.20E + 0.10C + 0.10D
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 sm:grid-cols-3 sm:px-8">
          {[
            {
              icon: ShieldCheck,
              title: "Mandatory rules win",
              body: "A missing mandatory certification caps the score and marks the opportunity ineligible. The weighted total cannot override it.",
            },
            {
              icon: FileWarning,
              title: "Unknown stays unknown",
              body: "Missing turnover evidence or unconfirmed coverage is shown as needs verification, never assumed to be satisfied.",
            },
            {
              icon: CircleSlash,
              title: "No silent failures",
              body: "If a discovery or enrichment provider is not connected, the run fails with a clear message instead of returning invented results.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-line bg-panel p-5">
                <Icon className="h-4.5 w-4.5 text-accent" />
                <h3 className="mt-3 text-[13.5px] font-semibold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-6 text-muted">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-line bg-panel py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Start with the profile you already have.</h2>
            <p className="mt-1 text-[13px] text-muted">You can refine products, certifications and coverage at any time.</p>
          </div>
          <Link to="/register">
            <Button variant="primary">Create your workspace <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
