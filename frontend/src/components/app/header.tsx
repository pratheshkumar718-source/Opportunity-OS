import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, Menu, Moon, Search, Sun } from "lucide-react";
import { get, post } from "@/lib/api";
import { cn, relativeTime, titleCase } from "@/lib/utils";
import { useAuth } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { Notification } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dropdown, MenuItem } from "@/components/ui/dropdown";
import { Avatar } from "@/components/ui/feedback";

const LABELS: Record<string, string> = {
  app: "Workspace",
  dashboard: "Dashboard",
  discover: "Discover",
  opportunities: "Opportunities",
  leads: "Leads",
  companies: "Companies",
  proposals: "Proposals",
  agents: "AI Agents",
  automation: "Automation",
  tasks: "Tasks",
  calendar: "Calendar",
  analytics: "Analytics",
  integrations: "Integrations",
  settings: "Settings",
};

export function Header({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, logout } = useAuth();
  const { resolved, setTheme } = useTheme();
  const [unread, setUnread] = useState(0);

  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: () => get<{ items: Notification[]; unread: number }>("/notifications?limit=8"),
  });

  useEffect(() => {
    if (notifications.data) setUnread(notifications.data.unread);
  }, [notifications.data]);

  const markAll = useMutation({
    mutationFn: () => post("/notifications/read-all"),
    onSuccess: () => {
      setUnread(0);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markOne = useMutation({
    mutationFn: (id: string) => post(`/notifications/${id}/read`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const segments = location.pathname.split("/").filter(Boolean);
  const crumbs = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;
    const isId = segment.length > 20;
    return {
      label: isId ? "Detail" : LABELS[segment] ?? titleCase(segment),
      href,
      last: index === segments.length - 1,
    };
  });

  const scrolled = useRef(false);
  useEffect(() => {
    const onScroll = () => {
      scrolled.current = window.scrollY > 4;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-[60px] shrink-0 items-center gap-3 border-b border-line bg-panel/90 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-4.5 w-4.5" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[12.5px] md:flex">
        {crumbs.map((crumb) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {crumb.last ? (
              <span className="font-medium text-ink">{crumb.label}</span>
            ) : (
              <Link to={crumb.href} className="text-muted transition-colors hover:text-ink">
                {crumb.label}
              </Link>
            )}
            {!crumb.last ? <span className="text-line">/</span> : null}
          </span>
        ))}
      </nav>
      <span className="font-medium text-ink md:hidden">{crumbs[crumbs.length - 1]?.label ?? ""}</span>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onSearch}
          className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 text-[12px] text-muted transition-colors hover:bg-panel sm:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search workspace</span>
          <kbd className="ml-4 rounded border border-line bg-panel px-1 py-0.5 text-[10px] font-medium text-muted">⌘K</kbd>
        </button>
        <button
          type="button"
          onClick={onSearch}
          className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink sm:hidden"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>

        <Dropdown
          panelClassName="w-[320px] p-0"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              className="relative rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            >
              <Bell className="h-4 w-4" />
              {unread ? (
                <span className="absolute right-1 top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-1 text-[9px] font-semibold text-white">
                  {unread}
                </span>
              ) : null}
            </button>
          )}
        >
          {({ close }) => (
            <div>
              <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <span className="text-[12.5px] font-semibold text-ink">Notifications</span>
                {unread ? (
                  <button
                    type="button"
                    className="text-[11px] font-medium text-accent hover:underline"
                    onClick={() => markAll.mutate()}
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              <div className="max-h-[320px] overflow-y-auto">
                {(notifications.data?.items ?? []).length === 0 ? (
                  <p className="px-3 py-6 text-center text-[12px] text-muted">You are all caught up.</p>
                ) : (
                  (notifications.data?.items ?? []).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.read) markOne.mutate(item.id);
                        close();
                        if (item.link) navigate(item.link);
                      }}
                      className={cn(
                        "flex w-full gap-2.5 border-b border-line px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-canvas",
                        !item.read && "bg-accent/[0.03]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                          item.kind === "error" ? "bg-danger" : item.kind === "approval" ? "bg-warning" : "bg-accent",
                        )}
                      />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-medium text-ink">{item.title}</span>
                        <span className="mt-0.5 block text-[11.5px] leading-4 text-muted">{item.body}</span>
                        <span className="mt-1 block text-[10.5px] text-muted/80">{relativeTime(item.created_at)}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-line p-1">
                <MenuItem icon={<Check className="h-3.5 w-3.5" />} onClick={() => { close(); navigate("/app/tasks"); }}>
                  View open tasks
                </MenuItem>
              </div>
            </div>
          )}
        </Dropdown>

        <button
          type="button"
          onClick={() => setTheme(resolved === "dark" ? "light" : "dark")}
          className="rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
          aria-label="Toggle color theme"
        >
          {resolved === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <Dropdown
          panelClassName="w-[210px]"
          trigger={({ toggle }) => (
            <button type="button" onClick={toggle} className="ml-0.5 rounded-full" aria-label="Account menu">
              <Avatar name={session?.user.full_name} color={session?.user.avatar_color} size="sm" />
            </button>
          )}
        >
          {({ close }) => (
            <>
              <div className="px-2 py-1.5">
                <p className="truncate text-[12px] font-medium text-ink">{session?.user.full_name}</p>
                <p className="truncate text-[11px] text-muted">{session?.user.email}</p>
              </div>
              <div className="my-1 h-px bg-line" />
              <MenuItem onClick={() => { close(); navigate("/app/settings"); }}>Account settings</MenuItem>
              <MenuItem onClick={() => { close(); navigate("/app/settings?tab=business"); }}>Business profile</MenuItem>
              <div className="my-1 h-px bg-line" />
              <MenuItem destructive onClick={() => { close(); void logout().then(() => navigate("/")); }}>Sign out</MenuItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}

export function HeaderSearchButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} className="sm:hidden">
      <Search className="h-3.5 w-3.5" /> Search
    </Button>
  );
}
