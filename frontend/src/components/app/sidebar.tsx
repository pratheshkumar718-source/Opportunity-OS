import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Blocks,
  Bot,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  PanelsTopLeft,
  Radar,
  Settings,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { useAuth } from "@/lib/session";
import { Logo, LogoMark } from "./logo";
import { Dropdown, MenuItem, MenuSeparator } from "@/components/ui/dropdown";
import { Badge } from "@/components/ui/badge";

const GROUPS = [
  {
    label: "Overview",
    items: [{ to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Growth",
    items: [
      { to: "/app/discover", label: "Discover", icon: Radar },
      { to: "/app/opportunities", label: "Opportunities", icon: Compass },
      { to: "/app/leads", label: "Leads", icon: Users },
      { to: "/app/companies", label: "Companies", icon: Building2 },
    ],
  },
  {
    label: "Workspace",
    items: [
      { to: "/app/proposals", label: "Proposals", icon: PanelsTopLeft },
      { to: "/app/agents", label: "AI Agents", icon: Bot },
      { to: "/app/automation", label: "Automation", icon: Workflow },
      { to: "/app/tasks", label: "Tasks", icon: ListChecks },
      { to: "/app/calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Insights",
    items: [{ to: "/app/analytics", label: "Analytics", icon: BarChart3 }],
  },
  {
    label: "System",
    items: [
      { to: "/app/integrations", label: "Integrations", icon: Blocks },
      { to: "/app/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const { session, workspaces, switchWorkspace, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const business = session?.business;
  const plan = business?.plan === "growth" ? "Growth plan" : "Workspace";

  const content = (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[60px] shrink-0 items-center border-b border-line", collapsed ? "justify-center px-2" : "justify-between px-4")}>
        {collapsed ? <LogoMark /> : <Logo />}
        <button
          type="button"
          onClick={onMobileClose}
          className="rounded-md p-1 text-muted hover:bg-canvas hover:text-ink lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && business ? (
        <div className="px-3 pt-3">
          <Dropdown
            align="start"
            panelClassName="w-[220px]"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                className="flex w-full items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1.5 text-left transition-colors hover:bg-canvas"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand/10 text-[10px] font-semibold text-brand">
                  {initials(business.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium text-ink">{business.name}</span>
                  <span className="block text-[10.5px] text-muted">{session?.role ? `${session.role} workspace` : "Workspace"}</span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
              </button>
            )}
          >
            {({ close }) => (
              <>
                <p className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Workspaces</p>
                {workspaces.map((entry) => (
                  <MenuItem
                    key={entry.business.id}
                    onClick={() => {
                      void switchWorkspace(entry.business.id).then(() => navigate("/app/dashboard"));
                      close();
                    }}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="truncate">{entry.business.name}</span>
                      {entry.business.id === business.id ? <span className="text-[10px] text-accent">Current</span> : null}
                    </span>
                  </MenuItem>
                ))}
                <MenuSeparator />
                <MenuItem icon={<Settings className="h-3.5 w-3.5" />} onClick={() => { close(); navigate("/app/settings"); }}>
                  Manage workspace
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      ) : null}

      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Main navigation">
        {GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            {!collapsed ? <p className="label-caps mb-1.5 px-2.5">{group.label}</p> : <div className="mx-2 mb-1.5 h-px bg-line" />}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onMobileClose}
                      title={collapsed ? item.label : undefined}
                      className={cn("nav-item", active && "nav-item-active", collapsed && "justify-center px-0 py-2")}
                    >
                      <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={active ? 2.1 : 1.8} />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        {!collapsed ? (
          <div className="mb-2 rounded-lg border border-line bg-canvas/70 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-ink">{plan}</span>
              <Badge tone="accent">Trial</Badge>
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-muted">Sample data workspace. Connect integrations to go live.</p>
          </div>
        ) : null}
        <div className={cn("flex items-center gap-2", collapsed && "justify-center")}>
          <Dropdown
            align="start"
            panelClassName="w-[220px]"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                className={cn("flex flex-1 items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-canvas", collapsed && "flex-none justify-center")}
              >
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold text-white"
                  style={{ backgroundColor: session?.user.avatar_color || "#4F46E5" }}
                >
                  {initials(session?.user.full_name)}
                </span>
                {!collapsed ? (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium text-ink">{session?.user.full_name}</span>
                    <span className="block truncate text-[10.5px] text-muted">{session?.user.email}</span>
                  </span>
                ) : null}
              </button>
            )}
          >
            {({ close }) => (
              <>
                <MenuItem icon={<Settings className="h-3.5 w-3.5" />} onClick={() => { close(); navigate("/app/settings"); }}>
                  Account settings
                </MenuItem>
                <MenuItem icon={<LifeBuoy className="h-3.5 w-3.5" />} onClick={() => { close(); navigate("/contact"); }}>
                  Help and support
                </MenuItem>
                <MenuSeparator />
                <MenuItem destructive onClick={() => { close(); void logout().then(() => navigate("/")); }}>
                  Sign out
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className={cn("mt-1 hidden w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink lg:flex", collapsed && "justify-center")}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
          {!collapsed ? "Collapse" : null}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden shrink-0 border-r border-line bg-panel transition-[width] duration-200 lg:block",
          collapsed ? "w-[64px]" : "w-[244px]",
        )}
      >
        {content}
      </aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[#0d1420]/45 backdrop-blur-[2px]" onClick={onMobileClose} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-[268px] animate-fade-in border-r border-line bg-panel shadow-pop">{content}</div>
        </div>
      ) : null}
    </>
  );
}
