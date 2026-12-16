export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export type DateFormat = "DMY" | "MDY" | "ISO";

let activeDateFormat: DateFormat = "DMY";

export function setActiveDateFormat(format: DateFormat) {
  activeDateFormat = format;
}

function numericDate(isoDate: string, format: DateFormat): string {
  const date = parseISODate(isoDate);
  if (Number.isNaN(date.getTime()) || toISODate(date) !== isoDate) return isoDate;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  if (format === "MDY") return `${month}/${day}/${year}`;
  if (format === "ISO") return isoDate;
  return `${day}/${month}/${year}`;
}

export function formatLongDate(isoDate: string): string {
  return numericDate(isoDate, activeDateFormat);
}

export function formatDisplayDate(isoDate: string): string {
  return numericDate(isoDate, activeDateFormat);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseISODate(value);
  return toISODate(date) === value;
}

export function addDays(isoDate: string, days: number): string {
  const date = parseISODate(isoDate);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function monthKeyFromISO(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function currentMonthKey(): string {
  return monthKeyFromISO(todayISO());
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, (month || 1) - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function formatMonthName(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, 1).toLocaleString("en-IN", {
    month: "long",
  });
}

export function addMonths(isoDate: string, count: number): string {
  const date = parseISODate(isoDate);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + count);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return toISODate(date);
}

export function addYears(isoDate: string, count: number): string {
  const date = parseISODate(isoDate);
  date.setFullYear(date.getFullYear() + count);
  return toISODate(date);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO).getTime();
  const to = parseISODate(toISO).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function daysBetweenInclusive(start: string, end: string): number {
  const a = parseISODate(start).getTime();
  const b = parseISODate(end).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
}

export function firstDayOfMonth(monthKey: string): string {
  return `${monthKey}-01`;
}

export function lastDayOfMonth(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return toISODate(new Date(year, month, 0));
}
