import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = parseISO(value.length <= 10 ? `${value}T00:00:00` : value);
  return isValid(parsed) ? parsed : null;
}

export function formatDate(value?: string | null, fallback = "—") {
  const date = parseDate(value);
  return date ? format(date, "d MMM yyyy") : fallback;
}

export function formatShortDate(value?: string | null, fallback = "—") {
  const date = parseDate(value);
  return date ? format(date, "d MMM") : fallback;
}

export function formatDateTime(value?: string | null, fallback = "—") {
  const date = parseDate(value);
  return date ? format(date, "d MMM yyyy, HH:mm") : fallback;
}

export function relativeTime(value?: string | null, fallback = "—") {
  const date = parseDate(value);
  if (!date) return fallback;
  return `${formatDistanceToNowStrict(date)} ago`;
}

export function daysUntil(value?: string | null): number | null {
  const date = parseDate(value);
  if (!date) return null;
  const diff = date.getTime() - new Date().setHours(0, 0, 0, 0);
  return Math.round(diff / 86400000);
}

export function deadlineLabel(value?: string | null) {
  const days = daysUntil(value);
  if (days === null) return "No deadline";
  if (days < 0) return `Closed ${Math.abs(days)}d ago`;
  if (days === 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `${days} days left`;
}

export function formatCurrency(value?: number | null, currency = "INR") {
  if (value === null || value === undefined) return "Not published";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
      notation: value >= 10000000 ? "compact" : "standard",
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-IN")}`;
  }
}

export function budgetLabel(min?: number | null, max?: number | null, currency = "INR") {
  if (min && max && min !== max) return `${formatCurrency(min, currency)} – ${formatCurrency(max, currency)}`;
  if (max) return formatCurrency(max, currency);
  if (min) return formatCurrency(min, currency);
  return "Not published";
}

export function initials(name?: string | null) {
  if (!name) return "OO";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function titleCase(value?: string | null) {
  if (!value) return "";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function scoreTone(score: number) {
  if (score >= 80) return { text: "text-success", bg: "bg-success/10", ring: "ring-success/25", stroke: "rgb(var(--success))" };
  if (score >= 60) return { text: "text-accent", bg: "bg-accent/10", ring: "ring-accent/25", stroke: "rgb(var(--accent))" };
  if (score >= 40) return { text: "text-warning", bg: "bg-warning/10", ring: "ring-warning/25", stroke: "rgb(var(--warning))" };
  return { text: "text-danger", bg: "bg-danger/10", ring: "ring-danger/25", stroke: "rgb(var(--danger))" };
}

export function truncate(value: string, length = 120) {
  return value.length > length ? `${value.slice(0, length).trimEnd()}…` : value;
}

export function percentChange(value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  return `${value > 0 ? "+" : ""}${value}%`;
}

export function downloadFile(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
