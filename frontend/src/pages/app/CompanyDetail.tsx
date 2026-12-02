import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Building2, Globe, RefreshCw, Users } from "lucide-react";
import { toast } from "sonner";
import { get, post, put } from "@/lib/api";
import type { CompanyDetail as Detail } from "@/lib/types";
import { budgetLabel, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, EligibilityBadge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Textarea } from "@/components/ui/input";

export default function CompanyDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState({ name: "", industry: "", website: "", hq: "", size: "", description: "" });

  const company = useQuery({
    queryKey: ["company", id],
    queryFn: () => get<Detail>(`/companies/${id}`),
    enabled: Boolean(id),
  });

  const update = useMutation({
    mutationFn: () => put(`/companies/${id}`, draft),
    onSuccess: () => {
      toast.success("Company updated");
      setEditOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["company", id] });
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Update failed"),
  });

  const enrich = useMutation({
    mutationFn: () => post(`/companies/${id}/enrich`),
    onSuccess: () => {
      toast.success("Company enriched");
      void queryClient.invalidateQueries({ queryKey: ["company", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Enrichment failed"),
  });

  if (company.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[300px] w-full" />
      </div>
    );
  }

  if (company.isError || !company.data) {
    return <ErrorState message={company.error instanceof Error ? company.error.message : "Company not found."} onRetry={() => company.refetch()} />;
  }

  const data = company.data;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate("/app/companies")} className="flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All companies
      </button>

      <PageHeader
        title={data.name}
        meta={<Badge tone={data.data_confidence === "verified" ? "success" : data.data_confidence === "sample" ? "warning" : "neutral"}>{titleCase(data.data_confidence)}</Badge>}
        description={`${data.industry || "Industry not recorded"} · ${data.hq || "HQ not recorded"} · ${data.size || "Size unknown"}`}
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setDraft({ name: data.name, industry: data.industry, website: data.website, hq: data.hq, size: data.size, description: data.description });
                setEditOpen(true);
              }}
            >
              Edit
            </Button>
            <Button size="sm" variant="primary" onClick={() => enrich.mutate()} loading={enrich.isPending}>
              <RefreshCw className="h-3.5 w-3.5" /> Enrich with Crustdata
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Overview" description={`Source: ${titleCase(data.source)}`} />
            <div className="space-y-4 p-5">
              <p className="text-[13px] leading-7 text-ink">{data.description || "No description recorded for this company."}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { label: "Website", value: data.website || "Not recorded", href: data.website || undefined },
                  { label: "Headquarters", value: data.hq || "Not recorded" },
                  { label: "Company size", value: data.size || "Not recorded" },
                  { label: "Last updated", value: data.last_enriched_at ? formatDateTime(data.last_enriched_at) : "Never" },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-line bg-canvas/40 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
                    {item.href ? (
                      <a href={item.href} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
                        <Globe className="h-3 w-3" /> {item.value}
                      </a>
                    ) : (
                      <p className="text-[12px] font-medium text-ink">{item.value}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Public signals" description="Only signals returned by a provider or added by your team" />
            {data.signals.length === 0 ? (
              <EmptyState title="No signals recorded" description="Connect Crustdata and run enrichment to capture funding, headcount and hiring signals where available." />
            ) : (
              <div className="divide-y divide-line">
                {data.signals.map((signal, index) => (
                  <div key={`${signal.label}-${index}`} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11.5px] font-medium text-ink">{signal.label}</p>
                      <Badge>{titleCase(signal.source ?? "recorded")}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-muted">{signal.value}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Research sources" description="Where this record came from" />
            <div className="p-4">
              {data.research_sources.length === 0 ? (
                <p className="text-[11.5px] text-muted">No research sources recorded. {data.source_url ? "Source URL:" : ""}</p>
              ) : (
                <div className="space-y-2">
                  {data.research_sources.map((source, index) => (
                    <a key={index} href={source.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg border border-line px-3 py-2 hover:bg-canvas/60">
                      <span className="text-[11.5px] text-ink">{source.label}</span>
                      <ArrowUpRight className="h-3 w-3 text-muted" />
                    </a>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[10.5px] leading-5 text-muted">
                Company data is limited to what a connected provider returns or your team records. Financials and contacts are
                never inferred.
              </p>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title={`Related leads · ${data.leads.length}`} compact />
            {data.leads.length === 0 ? (
              <p className="px-4 py-5 text-[11.5px] text-muted">No leads linked to this company.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.leads.map((lead) => (
                  <Link key={lead.id} to={`/app/leads/${lead.id}`} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-canvas/50">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{lead.name}</p>
                      <p className="truncate text-[10.5px] text-muted">{lead.job_title || lead.email || "No contact detail"}</p>
                    </div>
                    <StatusBadge status={lead.stage} />
                  </Link>
                ))}
              </div>
            )}
            <div className="border-t border-line px-4 py-2.5">
              <Link to="/app/leads" className="flex items-center gap-1 text-[11px] font-medium text-accent hover:underline">
                <Users className="h-3 w-3" /> Open leads
              </Link>
            </div>
          </Card>

          <Card>
            <CardHeader title={`Related opportunities · ${data.opportunities.length}`} compact />
            {data.opportunities.length === 0 ? (
              <p className="px-4 py-5 text-[11.5px] text-muted">No opportunities match this organisation name.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.opportunities.map((opportunity) => (
                  <Link key={opportunity.id} to={`/app/opportunities/${opportunity.id}`} className="block px-4 py-2.5 hover:bg-canvas/50">
                    <p className="line-clamp-2 text-[11.5px] font-medium text-ink">{opportunity.title}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-muted">{budgetLabel(opportunity.budget_min, opportunity.budget_max, opportunity.currency)}</span>
                      <EligibilityBadge state={opportunity.eligibility} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Data provenance" compact />
            <div className="space-y-2 p-4 text-[11.5px]">
              <div className="flex justify-between"><span className="text-muted">Confidence</span><span className="font-medium text-ink">{titleCase(data.data_confidence)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Provider</span><span className="font-medium text-ink">{titleCase(data.source)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Enriched</span><span className="font-medium text-ink">{data.last_enriched_at ? relativeTime(data.last_enriched_at) : "Never"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Record created</span><span className="font-medium text-ink">{relativeTime(data.created_at)}</span></div>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit company"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={update.isPending} onClick={() => update.mutate()}>Save changes</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" className="sm:col-span-2"><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></FormField>
          <FormField label="Industry"><Input value={draft.industry} onChange={(event) => setDraft({ ...draft, industry: event.target.value })} /></FormField>
          <FormField label="Website"><Input value={draft.website} onChange={(event) => setDraft({ ...draft, website: event.target.value })} /></FormField>
          <FormField label="Headquarters"><Input value={draft.hq} onChange={(event) => setDraft({ ...draft, hq: event.target.value })} /></FormField>
          <FormField label="Company size"><Input value={draft.size} onChange={(event) => setDraft({ ...draft, size: event.target.value })} /></FormField>
          <FormField label="Description" className="sm:col-span-2"><Textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></FormField>
        </div>
      </Modal>

      {data.crustdata_connected ? null : (
        <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-4 py-3 text-[11.5px] text-muted">
          <Building2 className="h-3.5 w-3.5" />
          Crustdata is not connected, so enrichment will report an integration error rather than returning invented data.
          <Link to="/app/integrations" className="ml-auto font-medium text-accent hover:underline">Connect</Link>
        </div>
      )}
    </div>
  );
}
