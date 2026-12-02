import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Download, KeyRound, LogOut, ShieldAlert, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { del, download, get, post, put } from "@/lib/api";
import type { Business, BusinessProfileResponse } from "@/lib/types";
import { cn, titleCase } from "@/lib/utils";
import { useAuth } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/dialog";

const TABS = [
  { key: "profile", label: "Profile" },
  { key: "business", label: "Business" },
  { key: "team", label: "Team" },
  { key: "security", label: "Security" },
  { key: "data", label: "Data & privacy" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface Member {
  id: string;
  role: string;
  status: string;
  user: { id: string; full_name: string; email: string };
}

export default function Settings() {
  const { session } = useAuth();
  const user = session?.user ?? null;
  const business = session?.business ?? null;
  const role = session?.role ?? null;
  const [params, setParams] = useSearchParams();
  const initial = (params.get("tab") as TabKey) || "profile";
  const [tab, setTab] = useState<TabKey>(TABS.some((item) => item.key === initial) ? initial : "profile");

  useEffect(() => {
    const value = params.get("tab") as TabKey;
    if (value && TABS.some((item) => item.key === value)) setTab(value);
  }, [params]);

  function selectTab(next: TabKey) {
    setTab(next);
    setParams({ tab: next }, { replace: true });
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" description="Manage your account, workspace, team access and data." />
      <div className="flex gap-1 overflow-x-auto border-b border-line pb-px">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => selectTab(item.key)}
            className={cn(
              "relative whitespace-nowrap px-3 py-2 text-[12px] font-medium transition-colors",
              tab === item.key ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {item.label}
            {tab === item.key ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" /> : null}
          </button>
        ))}
      </div>

      {tab === "profile" ? <ProfileTab /> : null}
      {tab === "business" ? <BusinessTab /> : null}
      {tab === "team" ? <TeamTab role={role} /> : null}
      {tab === "security" ? <SecurityTab /> : null}
      {tab === "data" ? <DataTab business={business} user={user} /> : null}
    </div>
  );
}

function ProfileTab() {
  const { session, updateProfile } = useAuth();
  const role = session?.role ?? null;
  const user = session?.user ?? null;
  const [form, setForm] = useState({ full_name: "", phone: "", job_title: "" });

  useEffect(() => {
    if (user) setForm({ full_name: user.full_name, phone: user.phone ?? "", job_title: user.job_title ?? "" });
  }, [user]);

  const save = useMutation({
    mutationFn: () => updateProfile(form),
    onSuccess: () => toast.success("Profile updated"),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update profile"),
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader title="Your profile" description="Shown to teammates and used on proposals" />
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <FormField label="Full name"><Input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></FormField>
          <FormField label="Email" hint="Contact support to change"><Input value={user?.email ?? ""} readOnly disabled /></FormField>
          <FormField label="Phone"><Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></FormField>
          <FormField label="Job title"><Input value={form.job_title} onChange={(event) => setForm({ ...form, job_title: event.target.value })} /></FormField>
          <div className="sm:col-span-2">
            <Button size="sm" variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save profile</Button>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Account" />
        <div className="space-y-2 p-4 text-[11.5px]">
          <Row label="Member since" value={user ? new Date(user.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"} />
          <Row label="Workspace role" value={titleCase(role ?? "member")} />
          <Row label="Onboarding" value={user?.onboarding_complete ? "Complete" : "Incomplete"} />
        </div>
      </Card>
    </div>
  );
}

function BusinessTab() {
  const profile = useQuery({
    queryKey: ["business-profile"],
    queryFn: () => get<BusinessProfileResponse>("/businesses/profile"),
  });

  const [form, setForm] = useState<Partial<Business>>({});
  const [objectives, setObjectives] = useState<string[]>([]);
  const [newObjective, setNewObjective] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (dirty || !profile.data?.business) return;
    setForm(profile.data.business);
    setObjectives(profile.data.business.growth_objectives ?? []);
  }, [profile.data]);

  const { reload } = useAuth();
  const save = useMutation({
    mutationFn: () => put("/businesses/me", { ...form, growth_objectives: objectives }),
    onSuccess: async () => {
      toast.success("Business profile saved");
      setDirty(false);
      await reload();
      void profile.refetch();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save profile"),
  });

  if (profile.isLoading) return <Skeleton className="h-[440px]" />;
  if (profile.isError || !profile.data) return <ErrorState message="Could not load your business profile." onRetry={() => profile.refetch()} />;

  const set = (key: keyof Business) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Card>
        <CardHeader title="Business details" description="Used across matching, proposals and exports" />
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <FormField label="Business name"><Input value={form.name ?? ""} onChange={set("name")} /></FormField>
          <FormField label="Website"><Input value={form.website ?? ""} onChange={set("website")} placeholder="https://" /></FormField>
          <FormField label="Industry"><Input value={form.industry ?? ""} onChange={set("industry")} /></FormField>
          <FormField label="Company size"><Input value={form.company_size ?? ""} onChange={set("company_size")} /></FormField>
          <FormField label="Contact email"><Input value={form.email ?? ""} onChange={set("email")} /></FormField>
          <FormField label="Phone"><Input value={form.phone ?? ""} onChange={set("phone")} /></FormField>
          <FormField label="City"><Input value={form.city ?? ""} onChange={set("city")} /></FormField>
          <FormField label="State"><Input value={form.state ?? ""} onChange={set("state")} /></FormField>
          <FormField label="GSTIN"><Input value={form.gstin ?? ""} onChange={set("gstin")} /></FormField>
          <FormField label="Registration number"><Input value={form.registration_number ?? ""} onChange={set("registration_number")} /></FormField>
          <FormField label="Description" className="sm:col-span-2"><Textarea value={form.description ?? ""} onChange={set("description")} rows={4} /></FormField>
          <div className="sm:col-span-2">
            <Button size="sm" variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save business profile</Button>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Growth objectives" description="Drives prioritisation" />
          <div className="space-y-2 p-4">
            {objectives.map((objective) => (
              <div key={objective} className="flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5">
                <span className="flex-1 text-[11.5px] text-ink">{objective}</span>
                <button type="button" onClick={() => { setDirty(true); setObjectives(objectives.filter((item) => item !== objective)); }} className="text-muted hover:text-danger" aria-label={`Remove ${objective}`}>
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            <div className="flex gap-1.5">
              <Input value={newObjective} onChange={(event) => setNewObjective(event.target.value)} placeholder="Enter new markets" className="h-8 text-[12px]" />
              <Button
                size="sm"
                variant="secondary"
                disabled={!newObjective.trim()}
                onClick={() => {
                  setDirty(true);
                  setObjectives([...objectives, newObjective.trim()]);
                  setNewObjective("");
                }}
              >
                Add
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Capabilities" description="Read-only summary" />
          <div className="space-y-2.5 p-4 text-[11.5px]">
            <Row label="Certifications" value={String(profile.data.business.certifications.length)} />
            <Row label="Products" value={String(profile.data.products.length)} />
            <Row label="Services" value={String(profile.data.services.length)} />
            <Row label="Documents" value={String(profile.data.documents.length)} />
            <Row label="Service regions" value={profile.data.business.service_regions.join(", ") || "Not set"} />
            <Row label="Plan" value={titleCase(profile.data.business.plan)} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function TeamTab({ role }: { role: string | null }) {
  const queryClient = useQueryClient();
  const canManage = role === "owner" || role === "administrator";
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ email: "", name: "", role: "member" });
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);

  const members = useQuery({
    queryKey: ["members"],
    queryFn: () => get<{ items: Member[] }>("/businesses/members"),
  });

  const add = useMutation({
    mutationFn: () => post("/businesses/members", invite),
    onSuccess: () => {
      toast.success("Team member added");
      setInviteOpen(false);
      setInvite({ email: "", name: "", role: "member" });
      void queryClient.invalidateQueries({ queryKey: ["members"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add member"),
  });

  const updateRole = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) => put(`/businesses/members/${id}`, { role: value }),
    onSuccess: () => {
      toast.success("Role updated");
      void queryClient.invalidateQueries({ queryKey: ["members"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not change role"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/businesses/members/${id}`),
    onSuccess: () => {
      toast.success("Member removed");
      setRemoveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["members"] });
    },
  });

  return (
    <Card>
      <CardHeader
        title="Team"
        description="Roles control access to integrations, approvals and workspace settings"
        action={canManage ? <Button size="sm" variant="primary" onClick={() => setInviteOpen(true)}><UserPlus className="h-3.5 w-3.5" /> Add member</Button> : undefined}
      />
      {members.isLoading ? (
        <div className="space-y-2 p-4">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-10" />)}</div>
      ) : (
        <div className="divide-y divide-line">
          {(members.data?.items ?? []).map((member) => (
            <div key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent">
                {(member.user?.full_name || member.user?.email || "?").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-ink">{member.user?.full_name || member.user?.email}</p>
                <p className="truncate text-[10.5px] text-muted">{member.user?.email} · {member.status}</p>
              </div>
              {canManage && member.role !== "owner" ? (
                <select
                  value={member.role}
                  onChange={(event) => updateRole.mutate({ id: member.id, value: event.target.value })}
                  className="h-8 rounded-md border border-line bg-panel px-2 text-[11px] text-ink"
                >
                  {["administrator", "manager", "member"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
                </select>
              ) : (
                <Badge tone={member.role === "owner" ? "accent" : "neutral"}>{titleCase(member.role)}</Badge>
              )}
              {canManage && member.role !== "owner" ? (
                <button type="button" onClick={() => setRemoveTarget(member)} className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger" aria-label="Remove member">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}
          {(members.data?.items ?? []).length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted">No team members listed.</p>
          ) : null}
        </div>
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add team member"
        description="Adds an existing OpportunityOS user to this workspace."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!invite.email.trim()} loading={add.isPending} onClick={() => add.mutate()}>Add member</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Email"><Input type="email" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} placeholder="colleague@company.com" /></FormField>
          <FormField label="Name" hint="Optional"><Input value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} /></FormField>
          <FormField label="Role">
            <select value={invite.role} onChange={(event) => setInvite({ ...invite, role: event.target.value })} className="h-9 w-full rounded-md border border-line bg-panel px-2.5 text-[12.5px] text-ink">
              {["administrator", "manager", "member"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
            </select>
          </FormField>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => removeTarget && remove.mutate(removeTarget.id)}
        title="Remove this member?"
        description={removeTarget ? `${removeTarget.user?.full_name || removeTarget.user?.email} will lose access to this workspace immediately.` : ""}
        confirmLabel="Remove member"
        destructive
        loading={remove.isPending}
      />
    </Card>
  );
}

function SecurityTab() {
  const { logout } = useAuth();
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm: "" });

  const change = useMutation({
    mutationFn: () => post("/auth/change-password", { current_password: form.current_password, new_password: form.new_password }),
    onSuccess: () => {
      toast.success("Password updated");
      setForm({ current_password: "", new_password: "", confirm: "" });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not change password"),
  });

  const mismatch = form.new_password !== form.confirm;
  const canSubmit = form.current_password.length > 0 && form.new_password.length >= 8 && !mismatch;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <CardHeader title="Change password" description="Minimum 8 characters" />
        <div className="space-y-3 p-4">
          <FormField label="Current password"><Input type="password" value={form.current_password} onChange={(event) => setForm({ ...form, current_password: event.target.value })} autoComplete="current-password" /></FormField>
          <FormField label="New password"><Input type="password" value={form.new_password} onChange={(event) => setForm({ ...form, new_password: event.target.value })} autoComplete="new-password" /></FormField>
          <FormField label="Confirm new password" error={mismatch ? "Passwords do not match" : undefined}>
            <Input type="password" value={form.confirm} onChange={(event) => setForm({ ...form, confirm: event.target.value })} autoComplete="new-password" />
          </FormField>
          <Button size="sm" variant="primary" disabled={!canSubmit} loading={change.isPending} onClick={() => change.mutate()}>
            <KeyRound className="h-3.5 w-3.5" /> Update password
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Session security" />
        <div className="space-y-3 p-4">
          <div className="flex items-start gap-2.5 text-[11.5px] leading-5 text-muted">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Sessions use HTTP-only cookies with short-lived access tokens and rotating refresh tokens.
          </div>
          <Button size="sm" variant="secondary" onClick={async () => { await logout(); toast.success("Signed out of this browser"); window.location.assign("/login"); }}>
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </Button>
        </div>
      </Card>
    </div>
  );
}

function DataTab({ business, user }: { business: Business | null; user: import("@/lib/types").User | null }) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reason, setReason] = useState("");

  const exportData = useMutation({
    mutationFn: async () => {
      const blob = await download("/businesses/export");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${(business?.slug || "workspace")}-export.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    },
    onSuccess: () => toast.success("Workspace export downloaded"),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Export failed"),
  });

  const requestDeletion = useMutation({
    mutationFn: () => post("/businesses/request-deletion", { reason }),
    onSuccess: () => {
      toast.success("Deletion request recorded. Support will confirm by email.");
      setDeleteOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not record request"),
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Export your data" description="JSON export of this workspace's records" />
        <div className="space-y-3 p-4">
          <p className="text-[11.5px] leading-5 text-muted">
            Includes business profile, catalogue, opportunities, leads, proposals and tasks for {business?.name ?? "this workspace"}.
            Credentials and secrets are never included.
          </p>
          <Button size="sm" variant="secondary" loading={exportData.isPending} onClick={() => exportData.mutate()}>
            <Download className="h-3.5 w-3.5" /> Download workspace export
          </Button>
          <p className="text-[10.5px] text-muted">Signed in as {user?.email}</p>
        </div>
      </Card>

      <Card className="border-danger/20">
        <CardHeader title="Delete workspace data" description="Irreversible once processed" />
        <div className="space-y-3 p-4">
          <p className="text-[11.5px] leading-5 text-muted">
            Deletion removes opportunities, leads, proposals, agents and integrations for this workspace. Export first if you
            need a copy. Requests are reviewed before processing.
          </p>
          <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}>Request deletion</Button>
        </div>
      </Card>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Request workspace deletion"
        description="This creates a recorded request; it does not delete anything immediately."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={requestDeletion.isPending} onClick={() => requestDeletion.mutate()}>Submit request</Button>
          </>
        }
      >
        <FormField label="Reason" hint="Optional, helps us understand">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="We are migrating to another system" />
        </FormField>
        <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted"><Users className="h-3 w-3" /> Only the workspace owner can request deletion.</p>
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="max-w-[60%] truncate text-right text-ink">{value || "—"}</span>
    </div>
  );
}
