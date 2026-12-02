import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, ShieldAlert } from "lucide-react";
import { cn, scoreTone, titleCase } from "@/lib/utils";
import type { EligibilityState } from "@/lib/types";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-canvas text-muted border-line",
  accent: "bg-accent/10 text-accent border-accent/15",
  success: "bg-success/10 text-success border-success/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  danger: "bg-danger/10 text-danger border-danger/20",
  outline: "bg-transparent text-muted border-line",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  discovered: "neutral",
  saved: "accent",
  under_review: "warning",
  qualified: "success",
  proposal_prepared: "accent",
  submitted: "accent",
  won: "success",
  lost: "danger",
  archived: "neutral",
  draft: "neutral",
  pending_approval: "warning",
  approved: "success",
  completed: "success",
  active: "success",
  paused: "warning",
  failed: "danger",
  running: "accent",
  success: "success",
  open: "accent",
  done: "success",
  new: "neutral",
  researched: "neutral",
  contacted: "accent",
  meeting_scheduled: "accent",
  proposal_sent: "accent",
  negotiation: "warning",
  configured: "warning",
  connected: "success",
  disconnected: "neutral",
  error: "danger",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? "neutral"} className={className}>
      <span className={cn("h-1.5 w-1.5 rounded-full", status === "running" ? "animate-pulse bg-current" : "bg-current opacity-70")} />
      {titleCase(status)}
    </Badge>
  );
}

const ELIGIBILITY: Record<EligibilityState, { label: string; tone: Tone; icon: ReactNode }> = {
  matched: { label: "Eligible", tone: "success", icon: <CheckCircle2 className="h-3 w-3" /> },
  not_matched: { label: "Not eligible", tone: "danger", icon: <ShieldAlert className="h-3 w-3" /> },
  needs_verification: { label: "Needs verification", tone: "warning", icon: <AlertTriangle className="h-3 w-3" /> },
  unknown: { label: "Not assessed", tone: "neutral", icon: <CircleHelp className="h-3 w-3" /> },
};

export function EligibilityBadge({ state, className }: { state: EligibilityState; className?: string }) {
  const config = ELIGIBILITY[state] ?? ELIGIBILITY.unknown;
  return (
    <Badge tone={config.tone} className={className}>
      {config.icon}
      {config.label}
    </Badge>
  );
}

export function MatchScore({
  score,
  size = "md",
  showLabel = false,
}: {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}) {
  const tone = scoreTone(score);
  const dimensions = { sm: { box: "h-9 w-9", text: "text-[11px]", ring: 3 }, md: { box: "h-12 w-12", text: "text-[14px]", ring: 3 }, lg: { box: "h-20 w-20", text: "text-[24px]", ring: 5 } }[size];
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn("relative grid place-items-center rounded-full bg-panel", dimensions.box)}
        style={{
          background: `conic-gradient(${tone.stroke} ${score * 3.6}deg, rgb(var(--line)) 0deg)`,
        }}
        role="img"
        aria-label={`Match score ${score} out of 100`}
      >
        <div className={cn("grid place-items-center rounded-full bg-panel font-semibold tabular-nums text-ink", size === "lg" ? "h-[68px] w-[68px]" : size === "md" ? "h-10 w-10" : "h-[30px] w-[30px]", dimensions.text)}>
          {score}
        </div>
      </div>
      {showLabel ? <span className="text-[11px] font-medium text-muted">Match score</span> : null}
    </div>
  );
}
