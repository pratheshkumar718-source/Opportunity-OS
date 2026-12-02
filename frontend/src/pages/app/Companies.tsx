import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Globe, Plus, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { get, post } from "@/lib/api";
import type { Company } from "@/lib/types";
import { relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

export default function Companies() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ name: "", industry: "", website: "", hq: "", size: "", description: "" });

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (industry) params.set("industry", industry);
    return params.toString();
  }, [search, industry]);

  const companies = useQuery({
    queryKey: ["companies", query],
    queryFn: () => get<{ items: Company[]; total: number; industries: string[]; crustdata_connected: boolean }>(`/companies?${query}`),
  });

  const create = useMutation({
    mutationFn: () => post<Company>("/companies", draft),
    onSuccess: () => {
      toast.success("Company added");
      setCreateOpen(false);
      setDraft({ name: "", industry: "", website: "", hq: "", size: "", description: "" });
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add company"),
  });

  const enrich = useMutation({
    mutationFn: (id: string) => post(`/companies/${id}/enrich`),
    onSuccess: () => {
      toast.success("Company enriched from Crustdata");
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Enrichment failed"),
  });

  const items = companies.data?.items ?? [];
  const connected = companies.data?.crustdata_connected ?? false;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Companies"
        description="Buyer and partner research with provenance on every record."
        actions={
          <>
            <Badge tone={connected ? "success" : "warning"}>{connected ? "Crustdata connected" : "Crustdata not connected"}</Badge>
            <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" /> Add company</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search company name or description" className="h-9 pl-8" />
        </div>
        <Select value={industry} onChange={(event) => setIndustry(event.target.value)} className="h-9 w-[200px]">
          <option value="">All industries</option>
          {(companies.data?.industries ?? []).map((item) => <option key={item} value={item}>{item}</option>)}
        </Select>
      </div>

      {companies.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-[190px]" />)}
        </div>
      ) : companies.isError ? (
        <ErrorState message={companies.error instanceof Error ? companies.error.message : "Could not load companies."} onRetry={() => companies.refetch()} />
      ) : items.length === 0 ? (
        <div className="surface">
          <EmptyState
            title="No companies yet"
            description="Add a buyer company manually, or connect Crustdata to enrich companies from a domain."
            icon={<Building2 />}
            action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>Add company</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((company) => (
            <div key={company.id} className="flex flex-col rounded-xl border border-line bg-panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-canvas text-[12px] font-semibold text-accent">
                    {company.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <Link to={`/app/companies/${company.id}`} className="block truncate text-[13px] font-semibold text-ink hover:text-accent">{company.name}</Link>
                    <p className="truncate text-[11px] text-muted">{company.industry || "Industry not recorded"}</p>
                  </div>
                </div>
                <Badge tone={company.data_confidence === "verified" ? "success" : company.data_confidence === "sample" ? "warning" : "neutral"}>
                  {titleCase(company.data_confidence)}
                </Badge>
              </div>

              <p className="mt-3 line-clamp-2 min-h-[38px] text-[11.5px] leading-5 text-muted">{company.description || "No description recorded."}</p>

              <div className="mt-2 space-y-1 text-[11px] text-muted">
                <p className="flex items-center gap-1.5"><Building2 className="h-3 w-3" /> {company.hq || "HQ not recorded"} · {company.size || "Size unknown"}</p>
                {company.website ? (
                  <a href={company.website} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-accent hover:underline">
                    <Globe className="h-3 w-3" /> {company.website.replace(/^https?:\/\//, "")}
                  </a>
                ) : null}
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                <span className="text-[10.5px] text-muted">
                  {company.last_enriched_at ? `Updated ${relativeTime(company.last_enriched_at)}` : "Not enriched"}
                </span>
                <Button size="sm" variant="secondary" loading={enrich.isPending && enrich.variables === company.id} onClick={() => enrich.mutate(company.id)}>
                  <RefreshCw className="h-3 w-3" /> Enrich
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add a company"
        description="Manually recorded company facts are labelled user-provided."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!draft.name.trim()} loading={create.isPending} onClick={() => create.mutate()}>
              Add company
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Company name" className="sm:col-span-2"><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></FormField>
          <FormField label="Industry"><Input value={draft.industry} onChange={(event) => setDraft({ ...draft, industry: event.target.value })} /></FormField>
          <FormField label="Website"><Input value={draft.website} onChange={(event) => setDraft({ ...draft, website: event.target.value })} placeholder="https://" /></FormField>
          <FormField label="Headquarters"><Input value={draft.hq} onChange={(event) => setDraft({ ...draft, hq: event.target.value })} /></FormField>
          <FormField label="Company size"><Input value={draft.size} onChange={(event) => setDraft({ ...draft, size: event.target.value })} placeholder="51-200" /></FormField>
          <FormField label="Description" className="sm:col-span-2"><Textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></FormField>
        </div>
      </Modal>
    </div>
  );
}
