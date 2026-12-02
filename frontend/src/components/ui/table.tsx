import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function TableShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("surface overflow-hidden", className)}>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return <table className={cn("w-full min-w-[680px] border-collapse", className)}>{children}</table>;
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="border-b border-line bg-canvas/60 text-left">{children}</thead>;
}

export function TH({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted", className)}>
      {children}
    </th>
  );
}

export function TR({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <tr
      onClick={onClick}
      className={cn("border-b border-line last:border-0 transition-colors", onClick && "cursor-pointer hover:bg-canvas/70", className)}
    >
      {children}
    </tr>
  );
}

export function TD({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("table-cell", className)}>{children}</td>;
}
