import { addMonths, addYears, todayISO } from "@/utils/dates";

export type RecurringFrequency = "monthly" | "annually";

export function advanceDate(
  isoDate: string,
  frequency: RecurringFrequency,
): string {
  return frequency === "annually"
    ? addYears(isoDate, 1)
    : addMonths(isoDate, 1);
}

export function nextOccurrence(
  startDate: string,
  frequency: RecurringFrequency,
  afterDate = todayISO(),
): string {
  let cursor = startDate;
  let guard = 0;
  while (cursor < afterDate && guard < 240) {
    cursor = advanceDate(cursor, frequency);
    guard += 1;
  }
  if (cursor < afterDate) {
    cursor = advanceDate(cursor, frequency);
  }
  return cursor;
}

export function dueOccurrences(
  startDate: string,
  frequency: RecurringFrequency,
  untilDate = todayISO(),
): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= untilDate && guard < 240) {
    dates.push(cursor);
    cursor = advanceDate(cursor, frequency);
    guard += 1;
  }
  return dates;
}
