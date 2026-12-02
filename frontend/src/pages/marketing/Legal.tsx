import { Badge } from "@/components/ui/badge";

const PRIVACY = [
  {
    title: "What we collect",
    body: "Account details you provide (name, email, business profile), records you create in the workspace (opportunities, leads, companies, proposals, tasks), and technical logs required to operate the service.",
  },
  {
    title: "How integration data is handled",
    body: "Provider API keys you configure are encrypted at rest, used only for server-side requests on your behalf, and never returned to the browser. Search and enrichment results are stored with their source URL and retrieval timestamp.",
  },
  {
    title: "What we do not do",
    body: "We do not sell workspace data, do not use your proposal content to train third-party models, and do not present synthetic sample records as live external discoveries.",
  },
  {
    title: "Retention and deletion",
    body: "Workspace data is retained while the workspace exists. Owners can export workspace data at any time and request account deletion from Settings. Deletion requests are logged and confirmed before data is removed.",
  },
  {
    title: "Your controls",
    body: "Role-based access limits sensitive actions to administrators and owners. Integration credentials can be rotated or disconnected at any time, which immediately stops new provider requests.",
  },
];

const TERMS = [
  {
    title: "Service scope",
    body: "OpportunityOS is a business development workspace. Discovery and enrichment depend on third-party providers you connect. Availability of those providers is outside our control and is shown in the product.",
  },
  {
    title: "Your responsibilities",
    body: "You are responsible for the accuracy of business information you enter, for the credentials you store, and for reviewing any generated content before it is submitted to a buyer.",
  },
  {
    title: "No guarantee of award",
    body: "Qualification scores and eligibility assessments are decision support. They do not guarantee that a buyer will accept your submission or that a requirement has been interpreted correctly.",
  },
  {
    title: "Acceptable use",
    body: "Do not use the platform to scrape sources in violation of their terms, to store unlawful content, or to submit proposals without the authority to represent the business.",
  },
  {
    title: "Changes",
    body: "Material changes to these terms are communicated to workspace owners before they take effect. Continued use after the effective date constitutes acceptance.",
  },
];

export default function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const content = kind === "privacy" ? PRIVACY : TERMS;
  return (
    <div>
      <section className="border-b border-line py-14">
        <div className="mx-auto max-w-[820px] px-5 sm:px-8">
          <Badge tone="accent">{kind === "privacy" ? "Privacy" : "Terms"}</Badge>
          <h1 className="mt-4 text-[32px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[40px]">
            {kind === "privacy" ? "Privacy policy" : "Terms of service"}
          </h1>
          <p className="mt-3 text-[13px] text-muted">Last updated {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long" })}</p>
        </div>
      </section>
      <section className="py-12">
        <div className="mx-auto max-w-[820px] space-y-7 px-5 sm:px-8">
          {content.map((section) => (
            <div key={section.title}>
              <h2 className="text-[15px] font-semibold text-ink">{section.title}</h2>
              <p className="mt-2 text-[13.5px] leading-7 text-muted">{section.body}</p>
            </div>
          ))}
          <p className="border-t border-line pt-6 text-[12px] leading-6 text-muted">
            This document is a product template and not legal advice. Replace it with counsel-reviewed terms before operating
            a commercial deployment.
          </p>
        </div>
      </section>
    </div>
  );
}
