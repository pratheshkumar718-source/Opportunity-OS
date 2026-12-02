import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { get } from "@/lib/api";
import { cn, parseDate, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Segmented } from "@/components/ui/dropdown";
import { Link } from "react-router-dom";

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  kind: string;
  href: string;
  detail: string;
}

const KIND_TONES: Record<string, string> = {
  deadline: "bg-danger/10 text-danger border-danger/20",
  task: "bg-accent/10 text-accent border-accent/20",
  follow_up: "bg-warning/10 text-warning border-warning/20",
  proposal: "bg-brand/10 text-brand border-brand/20",
  meeting: "bg-success/10 text-success border-success/20",
};

export default function CalendarPage() {
  const [cursor, setCursor] = useState(new Date());
  const [view, setView] = useState<"month" | "week" | "agenda">("month");

  const calendar = useQuery({
    queryKey: ["calendar"],
    queryFn: () => get<{ items: CalendarEvent[]; counts: Record<string, number> }>("/calendar"),
  });

  const events = calendar.data?.items ?? [];

  const days = useMemo(() => {
    if (view === "week") {
      const start = startOfWeek(cursor, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end: endOfWeek(cursor, { weekStartsOn: 1 }) });
    }
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor, view]);

  const eventsFor = (day: Date) =>
    events.filter((event) => {
      const date = parseDate(event.date);
      return date ? isSameDay(date, day) : false;
    });

  const today = new Date(new Date().toDateString()).getTime();
  const upcoming = events
    .filter((event) => {
      const date = parseDate(event.date);
      return date ? date.getTime() >= today : false;
    })
    .sort((a, b) => (parseDate(a.date)?.getTime() ?? 0) - (parseDate(b.date)?.getTime() ?? 0))
    .slice(0, 12);

  const label = view === "week"
    ? `${format(startOfWeek(cursor, { weekStartsOn: 1 }), "d MMM")} – ${format(endOfWeek(cursor, { weekStartsOn: 1 }), "d MMM yyyy")}`
    : format(cursor, "MMMM yyyy");

  return (
    <div className="space-y-4">
      <PageHeader
        title="Calendar"
        description="Tender deadlines, follow-ups, task due dates, proposal milestones and scheduled automation."
        actions={
          <Segmented
            options={[{ key: "month", label: "Month" }, { key: "week", label: "Week" }, { key: "agenda", label: "Agenda" }]}
            value={view}
            onChange={setView}
          />
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => setCursor((current) => (view === "week" ? new Date(current.getTime() - 604800000) : subMonths(current, 1)))} aria-label="Previous">
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setCursor(new Date())}>Today</Button>
        <Button size="sm" variant="secondary" onClick={() => setCursor((current) => (view === "week" ? new Date(current.getTime() + 604800000) : addMonths(current, 1)))} aria-label="Next">
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <p className="ml-1 text-[13px] font-medium text-ink">{label}</p>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {Object.keys(KIND_TONES).map((kind) => (
            <span key={kind} className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-[10px]", KIND_TONES[kind])}>{titleCase(kind)}</span>
          ))}
        </div>
      </div>

      {calendar.isLoading ? (
        <Skeleton className="h-[520px] w-full" />
      ) : calendar.isError ? (
        <ErrorState message={calendar.error instanceof Error ? calendar.error.message : "Could not load calendar."} onRetry={() => calendar.refetch()} />
      ) : view === "agenda" ? (
        <Card>
          <CardHeader title="Agenda" description="Upcoming items in date order" />
          {upcoming.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted">Nothing scheduled ahead. Add tasks or opportunities with deadlines.</p>
          ) : (
            <div className="divide-y divide-line">
              {upcoming.map((event) => (
                <Link key={event.id} to={event.href} className="flex items-start gap-3 px-4 py-3 hover:bg-canvas/50">
                  <div className="w-12 shrink-0 rounded-md border border-line bg-canvas px-1 py-1 text-center">
                    <p className="text-[13px] font-semibold leading-none text-ink">{format(parseDate(event.date) ?? new Date(), "d")}</p>
                    <p className="mt-0.5 text-[9px] uppercase text-muted">{format(parseDate(event.date) ?? new Date(), "MMM")}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-ink">{event.title}</p>
                    <p className="text-[10.5px] text-muted">{titleCase(event.kind)} · {event.detail || "—"}</p>
                  </div>
                  <span className={cn("rounded border px-1.5 py-0.5 text-[9.5px]", KIND_TONES[event.kind] ?? "border-line text-muted")}>{titleCase(event.kind)}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="surface overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-canvas/60">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div key={day} className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.06em] text-muted">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const dayEvents = eventsFor(day);
              const outside = !isSameMonth(day, cursor);
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-[104px] border-b border-r border-line p-1.5 last:border-r-0",
                    outside && view === "month" && "bg-canvas/40",
                    view === "week" && "min-h-[280px]",
                  )}
                >
                  <div className="flex items-center justify-between px-0.5">
                    <span className={cn("grid h-5 w-5 place-items-center rounded text-[10.5px]", isToday(day) ? "bg-accent font-semibold text-white" : outside ? "text-muted/60" : "text-ink")}>
                      {format(day, "d")}
                    </span>
                    {dayEvents.length > 2 ? <span className="text-[9px] text-muted">+{dayEvents.length - 2}</span> : null}
                  </div>
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, view === "week" ? 8 : 2).map((event) => (
                      <Link
                        key={event.id}
                        to={event.href}
                        title={event.title}
                        className={cn("block truncate rounded border px-1 py-0.5 text-[9.5px] leading-4", KIND_TONES[event.kind] ?? "border-line text-muted")}
                      >
                        {event.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(calendar.data?.counts ?? {}).map(([kind, value]) => (
          <div key={kind} className="surface flex items-center justify-between px-4 py-3">
            <span className="text-[11.5px] text-muted">{titleCase(kind)}</span>
            <Badge tone="accent">{value}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}
