import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  Compass,
  CornerDownLeft,
  LayoutDashboard,
  ListChecks,
  Loader2,
  PanelsTopLeft,
  Radar,
  Search,
  Settings,
  Users,
  Workflow,
} from "lucide-react";
import { get } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { SearchGroup } from "@/lib/types";

const QUICK_LINKS = [
  { label: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard },
  { label: "Discover opportunities", href: "/app/discover", icon: Radar },
  { label: "Opportunities", href: "/app/opportunities", icon: Compass },
  { label: "Leads", href: "/app/leads", icon: Users },
  { label: "Companies", href: "/app/companies", icon: Building2 },
  { label: "Proposals", href: "/app/proposals", icon: PanelsTopLeft },
  { label: "AI Agents", href: "/app/agents", icon: Bot },
  { label: "Automation", href: "/app/automation", icon: Workflow },
  { label: "Tasks", href: "/app/tasks", icon: ListChecks },
  { label: "Analytics", href: "/app/analytics", icon: BarChart3 },
  { label: "Integrations", href: "/app/integrations", icon: Workflow },
  { label: "Settings", href: "/app/settings", icon: Settings },
];

export function CommandMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setDebounced("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const search = useQuery({
    queryKey: ["global-search", debounced],
    queryFn: () => get<{ groups: SearchGroup[] }>(`/search?q=${encodeURIComponent(debounced)}`),
    enabled: open && debounced.length >= 2,
  });

  const groups = search.data?.groups ?? [];
  const filteredQuick = useMemo(
    () => QUICK_LINKS.filter((link) => link.label.toLowerCase().includes(query.trim().toLowerCase())),
    [query],
  );

  const flat = useMemo(() => {
    if (debounced.length >= 2) {
      return groups.flatMap((group) => group.items.map((item) => ({ label: item.title, href: item.href, group: group.label })));
    }
    return filteredQuick.map((link) => ({ label: link.label, href: link.href, group: "Navigate" }));
  }, [debounced, groups, filteredQuick]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, Math.max(0, flat.length - 1)));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((index) => Math.max(0, index - 1));
      }
      if (event.key === "Enter" && flat[activeIndex]) {
        event.preventDefault();
        navigate(flat[activeIndex].href);
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, flat, activeIndex, navigate, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="fixed inset-0 bg-[#0d1420]/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-lg animate-slide-in overflow-hidden rounded-xl border border-line bg-panel shadow-pop" role="dialog" aria-modal="true" aria-label="Command menu">
        <div className="flex items-center gap-2.5 border-b border-line px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search opportunities, leads, companies, proposals…"
            className="h-12 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/70"
            aria-label="Search workspace"
          />
          {search.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" /> : null}
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">ESC</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-1.5">
          {debounced.length >= 2 && groups.length === 0 && !search.isFetching ? (
            <p className="px-3 py-8 text-center text-[12.5px] text-muted">
              No records match “{debounced}”. Try a company, lead or proposal name.
            </p>
          ) : null}

          {debounced.length >= 2
            ? groups.map((group) => (
                <div key={group.label} className="mb-1">
                  <p className="label-caps px-2 py-1.5">{group.label}</p>
                  {group.items.map((item) => {
                    const index = flat.findIndex((entry) => entry.href === item.href);
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => {
                          navigate(item.href);
                          onClose();
                        }}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors",
                          index === activeIndex ? "bg-canvas" : "hover:bg-canvas",
                        )}
                      >
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-ink">{item.title}</span>
                          <span className="block truncate text-[11px] text-muted">{item.subtitle}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            : (
                <div>
                  <p className="label-caps px-2 py-1.5">{query ? "Matching pages" : "Go to"}</p>
                  {filteredQuick.map((link, index) => {
                    const Icon = link.icon;
                    return (
                      <button
                        key={link.href}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => {
                          navigate(link.href);
                          onClose();
                        }}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors",
                          index === activeIndex ? "bg-canvas" : "hover:bg-canvas",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="flex-1 text-[12.5px] font-medium text-ink">{link.label}</span>
                        {index === activeIndex ? <CornerDownLeft className="h-3 w-3 text-muted" /> : null}
                      </button>
                    );
                  })}
                </div>
              )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-3 py-2 text-[10.5px] text-muted">
          <span>Workspace search across opportunities, leads, companies and proposals</span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-line px-1">↑</kbd>
            <kbd className="rounded border border-line px-1">↓</kbd>
            to navigate
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
