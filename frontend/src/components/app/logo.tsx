import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={cn("h-7 w-7", className)} aria-hidden>
      <rect x="0" y="0" width="28" height="28" rx="8" fill="rgb(var(--accent))" />
      <path d="M8.4 18.6 14 8.6l5.6 10" stroke="white" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="14" cy="19.4" r="1.5" fill="white" />
      <path d="M19.6 8.2h3.2v3.2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" fill="none" />
    </svg>
  );
}

export function Logo({ collapsed = false, className }: { collapsed?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!collapsed ? (
        <div className="leading-none">
          <div className="text-[14.5px] font-semibold tracking-[-0.02em] text-ink">OpportunityOS</div>
          <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted">Business development</div>
        </div>
      ) : null}
    </div>
  );
}
