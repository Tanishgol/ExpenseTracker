import type { TransactionRecord } from "@/types/transaction";
import { isTransfer } from "@/types/transaction";
import {
  addDays,
  daysBetweenInclusive,
  firstDayOfMonth,
  lastDayOfMonth,
  monthKeyFromISO,
  shiftMonthKey,
  todayISO,
} from "@/utils/dates";

export const REPORT_PERIODS = [
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "last_3_months", label: "3 months" },
  { id: "this_year", label: "This year" },
  { id: "all", label: "All time" },
] as const;

export type ReportPeriodId = (typeof REPORT_PERIODS)[number]["id"];

export type DateRange = { start: string; end: string };

export function periodRange(
  id: ReportPeriodId,
  today = todayISO(),
): DateRange | null {
  const month = monthKeyFromISO(today);
  if (id === "all") return null;
  if (id === "this_month") {
    return { start: firstDayOfMonth(month), end: today };
  }
  if (id === "last_month") {
    const previous = shiftMonthKey(month, -1);
    return {
      start: firstDayOfMonth(previous),
      end: lastDayOfMonth(previous),
    };
  }
  if (id === "last_3_months") {
    const startMonth = shiftMonthKey(month, -2);
    return { start: firstDayOfMonth(startMonth), end: today };
  }
  const year = today.slice(0, 4);
  return { start: `${year}-01-01`, end: today };
}

export function previousRange(range: DateRange): DateRange {
  const length = daysBetweenInclusive(range.start, range.end);
  const end = addDays(range.start, -1);
  const start = addDays(end, -(length - 1));
  return { start, end };
}

export function inRange(date: string, range: DateRange | null): boolean {
  if (!range) return true;
  return date >= range.start && date <= range.end;
}

export function percentChange(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function summarize(transactions: TransactionRecord[]) {
  const income = transactions
    .filter((tx) => tx.type === "income" && !isTransfer(tx))
    .reduce((sum, tx) => sum + tx.amount, 0);
  const expenses = transactions
    .filter((tx) => tx.type === "expense" && !isTransfer(tx))
    .reduce((sum, tx) => sum + tx.amount, 0);
  const net = income - expenses;
  const savingsRate = income > 0 ? (net / income) * 100 : 0;
  const count = transactions.filter((tx) => !isTransfer(tx)).length;
  return { income, expenses, net, savingsRate, count };
}

export function groupByCategory(
  transactions: TransactionRecord[],
  type: TransactionRecord["type"],
) {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== type || isTransfer(tx)) continue;
    map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
  }
  return [...map.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export type ReportInsight = {
  title: string;
  detail: string;
  tone: "ok" | "warn" | "info";
};

export function buildInsights(
  current: ReturnType<typeof summarize>,
  expensesByCategory: { name: string; amount: number }[],
  dailySpendLabel: string,
  recurringShare: number,
): ReportInsight[] {
  const insights: ReportInsight[] = [];

  if (current.count === 0) {
    return [
      {
        title: "No activity in this period",
        detail: "Add transactions to see spending patterns and savings insights.",
        tone: "info",
      },
    ];
  }

  if (current.net >= 0) {
    insights.push({
      title: "You stayed in the green",
      detail: `Net surplus is ${Math.round(current.savingsRate)}% of income.`,
      tone: "ok",
    });
  } else {
    insights.push({
      title: "Spending exceeded income",
      detail: "Open Spending to see the largest categories.",
      tone: "warn",
    });
  }

  const top = expensesByCategory[0];
  if (top && current.expenses > 0) {
    const share = Math.round((top.amount / current.expenses) * 100);
    insights.push({
      title: `${top.name} is your largest expense`,
      detail: `${share}% of spending this period went to ${top.name}.`,
      tone: share >= 40 ? "warn" : "info",
    });
  }

  insights.push({
    title: "Average daily spend",
    detail: `About ${dailySpendLabel} per day in this period.`,
    tone: "info",
  });

  if (recurringShare >= 15) {
    insights.push({
      title: "Subscriptions are a meaningful slice",
      detail: `${Math.round(recurringShare)}% of expenses came from AutoCut or other recurring items.`,
      tone: "info",
    });
  }

  return insights;
}
