import { Link } from "react-router-dom";
import { ArrowRight, Database, Eye, Lock, ScrollText, Users2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function About() {
  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Badge tone="accent">About</Badge>
          <h1 className="mt-4 max-w-[760px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[46px]">
            Business development should be a system, not a scramble.
          </h1>
          <p className="mt-5 max-w-[660px] text-[15px] leading-7 text-muted">
            OpportunityOS is built for Indian micro, small and medium enterprises that sell to businesses and government.
            These teams have real capability and limited business development capacity. We are building the operating system
            that closes that gap without inventing credentials or hiding uncertainty.
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">What we believe</h2>
            <div className="mt-5 space-y-5">
              {[
                {
                  title: "Evidence before confidence",
                  body: "A claim without a source is a liability in a tender. Every extracted fact in OpportunityOS carries its origin, retrieval time and whether it was verified or interpreted.",
                },
                {
                  title: "Rules where rules belong",
                  body: "Eligibility is not a matter of opinion. Mandatory certifications and thresholds are enforced in code, and a language model is never allowed to override them.",
                },
                {
                  title: "Human judgement at the edge",
                  body: "Agents prepare work; people approve it. External communication and submission always require a named person in the workspace.",
                },
                {
                  title: "Honest empty states",
                  body: "If there is no data, the product says so. Sample data is labelled. A disconnected integration is a visible state, not a silent guess.",
                },
              ].map((principle) => (
                <div key={principle.title}>
                  <h3 className="text-[13.5px] font-semibold text-ink">{principle.title}</h3>
                  <p className="mt-1 text-[13px] leading-6 text-muted">{principle.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-panel p-6">
            <h2 className="text-[15px] font-semibold text-ink">How the product is built</h2>
            <div className="mt-4 space-y-3">
              {[
                { icon: Database, title: "PostgreSQL-ready data model", body: "Normalised workspace tables with UUID keys, indexes and workspace-level isolation." },
                { icon: Lock, title: "Server-side secrets", body: "Provider keys are encrypted at rest and never sent to the browser. The UI only receives masked values." },
                { icon: ScrollText, title: "Audit trail", body: "Workspace actions and agent runs are recorded with inputs, steps, outputs and duration." },
                { icon: Eye, title: "Transparent scoring", body: "Every qualification shows the five dimension scores, the weights and the mandatory checks that applied." },
                { icon: Users2, title: "Roles that mean something", body: "Owner, administrator, manager and member roles with enforced permissions on sensitive actions." },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3 rounded-lg border border-line bg-canvas/50 p-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <div>
                      <p className="text-[12.5px] font-medium text-ink">{item.title}</p>
                      <p className="mt-0.5 text-[11.5px] leading-5 text-muted">{item.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-panel py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Want to see it with your profile?</h2>
            <p className="mt-1 text-[13px] text-muted">Create a workspace in a few minutes, or talk to us first.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/register"><Button variant="primary">Get started <ArrowRight className="h-4 w-4" /></Button></Link>
            <Link to="/contact"><Button variant="secondary">Contact</Button></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
