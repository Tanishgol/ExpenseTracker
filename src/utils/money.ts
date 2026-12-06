export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function sanitizeAmount(value: string): string {
  const cleaned = value.replace(/,/g, ".").replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join("").slice(0, 2)}`;
}

export function parseAmount(
  value: string,
  options?: { allowZero?: boolean },
): number | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (amount === 0) return options?.allowZero ? 0 : null;
  return roundMoney(amount);
}

export function usagePercent(spent: number, limit: number): number {
  if (limit <= 0) return spent > 0 ? 100 : 0;
  return (spent / limit) * 100;
}

export type BudgetStatus = "On Track" | "Watch Your Spending" | "Overspending";

export function budgetStatus(percent: number): BudgetStatus {
  if (percent >= 100) return "Overspending";
  if (percent >= 80) return "Watch Your Spending";
  return "On Track";
}
