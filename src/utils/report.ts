import type { TransactionRecord } from "@/types/transaction";
import { isTransfer } from "@/types/transaction";
import { roundMoney } from "@/utils/money";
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

const EARNED_INCOME = new Set([
  "Salary",
  "Freelance",
  "Business",
  "Investments",
  "Rental Income",
]);

/** Gifts and other incoming money stay income. Transfers are excluded. */
export function splitIncome(transactions: TransactionRecord[]) {
  let earned = 0;
  let other = 0;
  for (const tx of transactions) {
    if (tx.type !== "income" || isTransfer(tx)) continue;
    if (EARNED_INCOME.has(tx.category)) earned += tx.amount;
    else other += tx.amount;
  }
  return { earned: roundMoney(earned), other: roundMoney(other) };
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

export type InsightInput = {
  periodLabel: string;
  priorLabel: string | null;
  current: ReturnType<typeof summarize>;
  previous: ReturnType<typeof summarize> | null;
  currentCategories: { name: string; amount: number }[];
  previousCategories: { name: string; amount: number }[];
  recurringExpense: number;
  budgetLimit: number;
  budgetSpent: number | null;
  format: (value: number) => string;
};

function roundPercent(value: number) {
  return Math.round(value);
}

export function buildInsights(input: InsightInput): ReportInsight[] {
  const { current, previous, periodLabel, priorLabel, format } = input;
  if (current.count === 0) {
    return [
      {
        title: "Not enough activity",
        detail: `${periodLabel} has no income or expenses to analyse. Transfers are excluded.`,
        tone: "info",
      },
    ];
  }

  const insights: ReportInsight[] = [];
  const seen = new Set<string>();
  const push = (item: ReportInsight) => {
    if (seen.has(item.title)) return;
    seen.add(item.title);
    insights.push(item);
  };

  if (current.income > 0) {
    const rate = roundPercent(current.savingsRate);
    push({
      title: rate >= 0 ? "Savings rate" : "Spending was ahead of income",
      detail: `The savings rate is ${rate}% for ${periodLabel}. It is (income ${format(current.income)} − expenses ${format(current.expenses)}) ÷ income. Transfers are excluded.`,
      tone: rate >= 0 ? "ok" : "warn",
    });
  } else if (current.expenses > 0) {
    push({
      title: "No income in this period",
      detail: `Expenses were ${format(current.expenses)} in ${periodLabel} and income was 0, so a savings rate is not calculated.`,
      tone: "warn",
    });
  }

  if (previous && priorLabel && previous.expenses > 0) {
    const change = percentChange(current.expenses, previous.expenses);
    if (change != null && Math.abs(change) >= 1) {
      const direction = change > 0 ? "increased" : "decreased";
      push({
        title: "Spending compared with the previous period",
        detail: `Expenses ${direction} by ${roundPercent(Math.abs(change))}% compared with ${priorLabel}. ${periodLabel} was ${format(current.expenses)}; ${priorLabel} was ${format(previous.expenses)}.`,
        tone: change >= 10 ? "warn" : "info",
      });
    }
  } else if (!previous || previous.count === 0) {
    push({
      title: "No earlier period to compare",
      detail: `There is no earlier income or spending to compare with ${periodLabel}.`,
      tone: "info",
    });
  }

  const earlier = new Map(input.previousCategories.map((item) => [item.name, item.amount]));
  let biggest: { name: string; change: number; current: number; previous: number } | null = null;
  for (const category of input.currentCategories) {
    const before = earlier.get(category.name) ?? 0;
    if (before <= 0) continue;
    const change = percentChange(category.amount, before);
    if (change == null || Math.abs(change) < 15) continue;
    if (!biggest || Math.abs(change) > Math.abs(biggest.change)) {
      biggest = { name: category.name, change, current: category.amount, previous: before };
    }
  }
  if (biggest && priorLabel) {
    const direction = biggest.change > 0 ? "increased" : "decreased";
    push({
      title: `${biggest.name} changed the most`,
      detail: `${biggest.name} ${direction} by ${roundPercent(Math.abs(biggest.change))}% compared with ${priorLabel}. ${periodLabel} was ${format(biggest.current)}; ${priorLabel} was ${format(biggest.previous)}.`,
      tone: biggest.change > 0 ? "warn" : "ok",
    });
  }

  const top = input.currentCategories[0];
  if (top && current.expenses > 0) {
    const share = roundPercent((top.amount / current.expenses) * 100);
    push({
      title: `${top.name} is the largest expense`,
      detail: `${top.name} was ${format(top.amount)}, which is ${share}% of expenses in ${periodLabel}.`,
      tone: share >= 40 ? "warn" : "info",
    });
  }

  if (input.budgetLimit > 0 && input.budgetSpent != null) {
    const used = roundPercent((input.budgetSpent / input.budgetLimit) * 100);
    push({
      title: "Budget use this month",
      detail: `${format(input.budgetSpent)} of the ${format(input.budgetLimit)} limit is used (${used}%). A limit of 0 is not treated as a budget.`,
      tone: used > 100 ? "warn" : "info",
    });
  }

  if (current.expenses > 0 && input.recurringExpense > 0) {
    const share = roundPercent((input.recurringExpense / current.expenses) * 100);
    push({
      title: "Recurring expenses",
      detail: `${format(input.recurringExpense)} (${share}% of expenses) in ${periodLabel} is linked to an AutoCut. This is recorded history, not a forecast.`,
      tone: "info",
    });
  }

  return insights.slice(0, 6);
}
