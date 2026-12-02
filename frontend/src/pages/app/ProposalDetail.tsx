import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  FileDown,
  History,
  Printer,
  RefreshCw,
  Save,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { get, post, put } from "@/lib/api";
import type { ProposalDetail as Detail, ProposalSection } from "@/lib/types";
import { cn, formatCurrency, formatDate, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";

export default function ProposalDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sections, setSections] = useState<ProposalSection[]>([]);
  const [activeKey, setActiveKey] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const syncedVersion = useRef(-1);

  const proposal = useQuery({
    queryKey: ["proposal", id],
    queryFn: () => get<Detail>(`/proposals/${id}`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    syncedVersion.current = -1;
    setDirty(false);
  }, [id]);

  useEffect(() => {
    const data = proposal.data;
    if (!data || dirty || syncedVersion.current === data.version) return;
    syncedVersion.current = data.version;
    setSections(data.sections ?? []);
    setActiveKey((current) => current || data.sections?.[0]?.key || "");
  }, [proposal.data, dirty]);

  const save = useMutation({
    mutationFn: () => put<Detail>(`/proposals/${id}`, { sections }),
    onSuccess: (data) => {
      toast.success("Draft saved as a new version");
      syncedVersion.current = data.version;
      setSections(data.sections ?? []);
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      void queryClient.invalidateQueries({ queryKey: ["proposal", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Save failed"),
  });

  const regenerateAll = useMutation({
    mutationFn: () => post<Detail>(`/proposals/${id}/generate`),
    onSuccess: (data) => {
      toast.success("Sections regenerated from your business profile");
      syncedVersion.current = data.version;
      setSections(data.sections ?? []);
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: ["proposal", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Generation failed"),
  });

  const regenerateSection = useMutation({
    mutationFn: (sectionKey: string) => post<Detail>(`/proposals/${id}/sections/regenerate`, { section_key: sectionKey }),
    onSuccess: (data) => {
      toast.success("Section regenerated");
      setSections(data.sections ?? []);
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: ["proposal", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Regeneration failed"),
  });

  const approve = useMutation({
    mutationFn: () => post(`/proposals/${id}/approve`),
    onSuccess: () => {
      toast.success("Proposal approved");
      void queryClient.invalidateQueries({ queryKey: ["proposal", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Approval failed"),
  });

  const submit = useMutation({
    mutationFn: () => post(`/proposals/${id}/submit`),
    onSuccess: () => {
      toast.success("Submission recorded");
      void queryClient.invalidateQueries({ queryKey: ["proposal", id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Submission failed"),
  });

  const active = useMemo(() => sections.find((section) => section.key === activeKey), [sections, activeKey]);
  const placeholderCount = sections.filter((section) => section.placeholder).length;

  async function exportPdf() {
    try {
      const { html } = await get<{ html: string }>(`/proposals/${id}/export`);
      const win = window.open("", "_blank", "width=900,height=1000");
      if (!win) {
        toast.error("Allow pop-ups to open the printable document.");
        return;
      }
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 350);
      toast.success("Printable document opened — choose Save as PDF");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    }
  }

  if (proposal.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (proposal.isError || !proposal.data) {
    return <ErrorState message={proposal.error instanceof Error ? proposal.error.message : "Proposal not found."} onRetry={() => proposal.refetch()} />;
  }

  const data = proposal.data;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate("/app/proposals")} className="flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All proposals
      </button>

      <PageHeader
        title={data.title}
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={data.status} />
            <Badge>v{data.version}</Badge>
            {placeholderCount ? <Badge tone="warning">{placeholderCount} placeholder(s)</Badge> : <Badge tone="success">No placeholders</Badge>}
          </div>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{data.created_by_name || "Workspace"}</span>
            <span className="text-line">·</span>
            <span>Updated {relativeTime(data.updated_at)}</span>
            <span className="text-line">·</span>
            <span>{data.value ? formatCurrency(data.value, data.currency) : "No value quoted"}</span>
            {data.opportunity ? (
              <>
                <span className="text-line">·</span>
                <Link to={`/app/opportunities/${data.opportunity.id}`} className="text-accent hover:underline">{data.opportunity.title}</Link>
              </>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setPreviewOpen(true)}><Eye className="h-3.5 w-3.5" /> Preview</Button>
            <Button size="sm" variant="secondary" onClick={exportPdf}><FileDown className="h-3.5 w-3.5" /> Export PDF</Button>
            <Button size="sm" variant="primary" onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty}>
              <Save className="h-3.5 w-3.5" /> Save draft
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[240px_1fr_260px]">
        <Card className="h-fit">
          <CardHeader title="Sections" description={`${sections.length} sections`} compact />
          <div className="p-1.5">
            {sections.map((section, index) => (
              <button
                key={section.key}
                type="button"
                onClick={() => setActiveKey(section.key)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                  section.key === activeKey ? "bg-accent/[0.07] text-accent" : "text-ink hover:bg-canvas",
                )}
              >
                <span className="mt-0.5 w-4 shrink-0 text-[10px] tabular-nums text-muted">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-medium">{section.title}</span>
                  {section.placeholder ? <span className="block text-[9.5px] text-warning">Needs input</span> : null}
                </span>
              </button>
            ))}
          </div>
          <div className="border-t border-line p-2">
            <Button size="sm" variant="secondary" className="w-full" disabled={dirty} onClick={() => regenerateAll.mutate()} loading={regenerateAll.isPending}>
              <Sparkles className="h-3.5 w-3.5" /> Regenerate all
            </Button>
            {dirty ? <p className="mt-1.5 text-center text-[9.5px] text-muted">Save the draft before regenerating.</p> : null}
          </div>
        </Card>

        <Card className="min-h-[460px]">
          {active ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <div>
                  <p className="text-[13px] font-semibold text-ink">{active.title}</p>
                  <p className="text-[10.5px] text-muted">{active.placeholder ? "Contains placeholder text requiring human input" : "Ready for review"}</p>
                </div>
                <Button size="sm" variant="ghost" disabled={dirty} onClick={() => regenerateSection.mutate(active.key)} loading={regenerateSection.isPending} title={dirty ? "Save the draft before regenerating" : undefined}>
                  <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                </Button>
              </div>
              <div className="p-4">
                <Textarea
                  value={active.content}
                  onChange={(event) => {
                    setSections((current) =>
                      current.map((section) =>
                        section.key === active.key
                          ? { ...section, content: event.target.value, placeholder: event.target.value.includes("[Requires input:") }
                          : section,
                      ),
                    );
                    setDirty(true);
                  }}
                  className="min-h-[380px] font-[450] leading-7"
                  aria-label={`${active.title} content`}
                />
                <p className="mt-2 text-[10.5px] text-muted">
                  Placeholders use the format [Requires input: …]. Never replace one with invented facts.
                </p>
              </div>
            </>
          ) : (
            <p className="p-6 text-[12px] text-muted">Select a section to edit.</p>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Approval" compact />
            <div className="space-y-2 p-4">
              {data.status === "draft" ? (
                <Button size="sm" variant="secondary" className="w-full" onClick={() => approve.mutate()} loading={approve.isPending}>
                  <Check className="h-3.5 w-3.5" /> Approve draft
                </Button>
              ) : null}
              {data.status === "approved" ? (
                <Button size="sm" variant="primary" className="w-full" onClick={() => submit.mutate()} loading={submit.isPending}>
                  <Send className="h-3.5 w-3.5" /> Mark as submitted
                </Button>
              ) : null}
              <div className="space-y-1.5 pt-1 text-[11px]">
                <div className="flex justify-between"><span className="text-muted">Approved by</span><span className="text-ink">{data.approved_by_name || "Not approved"}</span></div>
                <div className="flex justify-between"><span className="text-muted">Submitted</span><span className="text-ink">{data.submitted_at ? formatDate(data.submitted_at) : "Not submitted"}</span></div>
                <div className="flex justify-between"><span className="text-muted">Generated by</span><span className="text-ink">{titleCase(data.generated_by)}</span></div>
              </div>
              {placeholderCount ? (
                <p className="rounded-md border border-warning/25 bg-warning/[0.06] p-2 text-[10.5px] leading-5 text-muted">
                  {placeholderCount} section(s) still need human input before submission.
                </p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Version history" compact action={<History className="h-3.5 w-3.5 text-muted" />} />
            <div className="divide-y divide-line">
              {data.versions.map((version) => (
                <div key={version.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-ink">Version {version.version}</span>
                    <span className="text-[10px] text-muted">{relativeTime(version.created_at)}</span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-muted">{version.note} · {version.author_name}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Submission checklist" compact />
            <div className="space-y-1.5 p-4">
              {[
                { label: "No unresolved placeholders", done: placeholderCount === 0 },
                { label: "Internal approval", done: ["approved", "submitted", "won"].includes(data.status) },
                { label: "Submitted to buyer", done: ["submitted", "won"].includes(data.status) },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className={cn("h-3 w-3", item.done ? "text-success" : "text-muted/40")} />
                  <span className={item.done ? "text-ink" : "text-muted"}>{item.label}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={data.title}
        description={`${data.status} · version ${data.version} · ${placeholderCount} placeholder(s)`}
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreviewOpen(false)}>Close</Button>
            <Button variant="primary" size="sm" onClick={exportPdf}><Printer className="h-3.5 w-3.5" /> Print / Save PDF</Button>
          </>
        }
      >
        <article className="space-y-5">
          {sections.map((section) => (
            <section key={section.key}>
              <h3 className="border-b border-line pb-1 text-[13px] font-semibold text-ink">{section.title}</h3>
              <p className={cn("mt-1.5 whitespace-pre-line text-[12.5px] leading-6", section.content.includes("[Requires input:") ? "text-warning" : "text-muted")}>
                {section.content}
              </p>
            </section>
          ))}
        </article>
      </Modal>
    </div>
  );
}
