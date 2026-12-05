import {
  format,
  formatDistanceToNowStrict,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
} from "date-fns";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const currencyFormatterPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compactFormatter = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const numberFormatter = new Intl.NumberFormat("en-IN");

export const formatCurrency = (value: number, precise = false) =>
  (precise ? currencyFormatterPrecise : currencyFormatter).format(value);
export const formatCompact = (value: number) => compactFormatter.format(value);
export const formatNumber = (value: number) => numberFormatter.format(value);

const toDate = (value: string | Date) => (typeof value === "string" ? parseISO(value) : value);

export const formatDate = (value: string | Date, pattern = "dd MMM yyyy") =>
  format(toDate(value), pattern);
export const formatDateTime = (value: string | Date) =>
  format(toDate(value), "dd MMM yyyy, h:mm a");
export const formatTime = (value: string | Date) => format(toDate(value), "h:mm a");
export const formatRelative = (value: string | Date) =>
  formatDistanceToNowStrict(toDate(value), { addSuffix: true });

export function formatDayLabel(value: string | Date) {
  const d = toDate(value);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEE, dd MMM");
}

export function ageFromDob(dob: string, now = new Date()): number {
  const d = parseISO(dob);
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

export const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();

export const initials = (name: string) =>
  name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(" ");
