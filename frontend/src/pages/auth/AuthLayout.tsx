import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/app/logo";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  sideTitle,
  sidePoints,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  sideTitle?: string;
  sidePoints?: string[];
}) {
  return (
    <div className="grid min-h-screen bg-panel lg:grid-cols-[0.95fr_1.05fr]">
      <div className="hidden flex-col justify-between bg-brand px-10 py-10 text-white lg:flex">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/12">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.01em]">OpportunityOS</span>
        </Link>

        <div className="max-w-[400px]">
          <h2 className="text-[30px] font-semibold leading-[1.2] tracking-[-0.03em]">
            {sideTitle ?? "Your autonomous business development department."}
          </h2>
          <ul className="mt-6 space-y-3">
            {(sidePoints ?? [
              "Discover opportunities with source evidence attached",
              "Qualify with mandatory rules a model cannot override",
              "Draft proposals from recorded business facts",
            ]).map((point) => (
              <li key={point} className="flex gap-2.5 text-[13px] leading-6 text-white/75">
                <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-white/60" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-2 text-[11.5px] text-white/55">
          <ShieldCheck className="h-3.5 w-3.5" />
          Workspace-isolated data · Encrypted provider credentials
        </div>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-[388px]">
          <div className="mb-8 lg:hidden">
            <Link to="/"><Logo /></Link>
          </div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">{title}</h1>
          <p className="mt-1.5 text-[13px] leading-6 text-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 text-[12.5px] text-muted">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
