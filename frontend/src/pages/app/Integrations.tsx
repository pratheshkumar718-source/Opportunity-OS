import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, Plug, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { del, get, post } from "@/lib/api";
import type { Integration } from "@/lib/types";
import { cn, formatDateTime, relativeTime, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";

const CATEGORY_LABEL: Record<string, string> = {
  discovery: "Opportunity discovery",
  intelligence: "Company intelligence",
  automation: "Workflow automation",
  ai: "Language models",
  testing: "API testing",
};

export default function Integrations() {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<Integration | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<Integration | null>(null);

  const integrations = useQuery({
    queryKey: ["integrations"],
    queryFn: () => get<{ items: Integration[] }>("/integrations"),
  });

  const configure = useMutation({
    mutationFn: (provider: string) =>
      post(`/integrations/${provider}/configure`, {
        credentials: Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim())),
        config: {},
      }),
    onSuccess: () => {
      toast.success("Credentials stored encrypted");
      setTarget(null);
      setValues({});
      setRevealed(false);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save credentials"),
  });

  const test = useMutation({
    mutationFn: (provider: string) => post<{ ok: boolean; message: string }>(`/integrations/${provider}/test`),
    onSuccess: (data) => {
      if (data.ok) toast.success(data.message || "Connection verified");
      else toast.error(data.message || "Connection test failed");
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Connection test failed"),
  });

  const disconnect = useMutation({
    mutationFn: (provider: string) => del(`/integrations/${provider}`),
    onSuccess: () => {
      toast.success("Credentials removed");
      setDisconnectTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
  });

  function openConfig(integration: Integration) {
    setTarget(integration);
    setValues(Object.fromEntries(integration.fields.map((field) => [field.key, ""])));
    setRevealed(false);
  }

  const grouped = (integrations.data?.items ?? []).reduce<Record<string, Integration[]>>((acc, integration) => {
    acc[integration.category] = [...(acc[integration.category] ?? []), integration];
    return acc;
  }, {});

  const connectedCount = (integrations.data?.items ?? []).filter((integration) => integration.connected).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Integrations"
        description="Connect external providers. Credentials are encrypted at rest and never returned to the browser."
        actions={<Badge tone={connectedCount ? "success" : "neutral"}>{connectedCount} connected</Badge>}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-line bg-panel px-4 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p className="text-[11.5px] leading-5 text-muted">
          Secrets can also be supplied through server environment variables. When a field is satisfied by the environment, it is
          shown as managed and cannot be edited here. Features that depend on a disconnected provider are disabled with a clear
          explanation — no placeholder results are produced.
        </p>
      </div>

      {integrations.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[180px]" />)}</div>
      ) : integrations.isError ? (
        <ErrorState message={integrations.error instanceof Error ? integrations.error.message : "Could not load integrations."} onRetry={() => integrations.refetch()} />
      ) : (
        Object.entries(grouped).map(([category, items]) => (
          <div key={category} className="space-y-2">
            <p className="label-caps">{CATEGORY_LABEL[category] ?? titleCase(category)}</p>
            <div className="grid gap-3 lg:grid-cols-2">
              {items.map((integration) => (
                <Card key={integration.provider} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <span className={cn("grid h-9 w-9 place-items-center rounded-lg", integration.connected ? "bg-success/[0.08] text-success" : "bg-canvas text-muted")}>
                        <Plug className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-[13px] font-semibold text-ink">{integration.name}</p>
                        <p className="mt-0.5 text-[11px] leading-5 text-muted">{integration.description}</p>
                      </div>
                    </div>
                    <Badge tone={integration.connected ? "success" : integration.status === "error" ? "danger" : "neutral"}>
                      {integration.connected ? "Connected" : integration.status === "error" ? "Error" : "Not connected"}
                    </Badge>
                  </div>

                  <div className="space-y-1 px-4 pb-3">
                    {integration.fields.map((field) => (
                      <div key={field.key} className="flex items-center justify-between text-[10.5px]">
                        <span className="text-muted">{field.label}</span>
                        <span className="flex items-center gap-1 text-ink">
                          {field.satisfied ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 text-success" />
                              {field.env ? "From environment" : field.masked || "Stored"}
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3 text-muted/50" />
                              Missing
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                    {integration.last_error ? <p className="pt-1 text-[10.5px] leading-4 text-danger">{integration.last_error}</p> : null}
                    <p className="pt-1 text-[10px] text-muted">
                      {integration.last_success_at ? `Last success ${relativeTime(integration.last_success_at)}` : "No successful call recorded"}
                      {integration.last_tested_at ? ` · tested ${formatDateTime(integration.last_tested_at)}` : ""}
                    </p>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line p-3">
                    <Button size="sm" variant={integration.connected ? "secondary" : "primary"} onClick={() => openConfig(integration)}>
                      <KeyRound className="h-3 w-3" /> {integration.connected ? "Update credentials" : "Configure"}
                    </Button>
                    <Button size="sm" variant="secondary" loading={test.isPending && test.variables === integration.provider} onClick={() => test.mutate(integration.provider)}>
                      Test connection
                    </Button>
                    {integration.connected ? (
                      <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/10" onClick={() => setDisconnectTarget(integration)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    ) : null}
                    <a href={integration.docs_url} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1 text-[11px] font-medium text-accent hover:underline">
                      Docs <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? `Configure ${target.name}` : "Configure"}
        description="Values are encrypted before storage and are never displayed again in full."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setTarget(null)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={configure.isPending} onClick={() => target && configure.mutate(target.provider)}>
              Save credentials
            </Button>
          </>
        }
      >
        {target ? (
          <div className="space-y-3">
            {target.fields.map((field) => (
              <FormField
                key={field.key}
                label={field.label}
                hint={field.env ? `Environment variable: ${field.env}` : field.satisfied ? `Currently ${field.masked}` : "Required"}
              >
                <div className="relative">
                  <Input
                    type={field.secret && !revealed ? "password" : "text"}
                    value={values[field.key] ?? ""}
                    onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                    placeholder={field.placeholder}
                    autoComplete="off"
                    disabled={Boolean(field.env)}
                  />
                  {field.secret ? (
                    <button type="button" onClick={() => setRevealed((current) => !current)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label={revealed ? "Hide value" : "Show value"}>
                      {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  ) : null}
                </div>
              </FormField>
            ))}
            <p className="text-[11px] leading-5 text-muted">
              Leave a field blank to keep its current value. Only an administrator or owner can change integration credentials.
            </p>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(disconnectTarget)}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={() => disconnectTarget && disconnect.mutate(disconnectTarget.provider)}
        title={`Disconnect ${disconnectTarget?.name ?? ""}?`}
        description="Stored credentials will be deleted. Features that depend on this provider will be disabled until it is reconnected."
        confirmLabel="Disconnect"
        destructive
        loading={disconnect.isPending}
      />
    </div>
  );
}
