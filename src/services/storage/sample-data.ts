import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storage";
import {
  sampleBudget,
  sampleTransactions,
  sampleWallets,
} from "@/services/storage/sample-year";

export { sampleBudget, sampleTransactions, sampleWallets };

export const SAMPLE_MARKER = "expensetracker.sample.v2";
const PREVIOUS_MARKER = "expensetracker.sample.v1";
export const SAMPLE_NAME = "Sample User";
export const SAMPLE_EMAIL = "sample@example.com";

export function isSampleId(id: string): boolean {
  return id.startsWith("sample-");
}

export function sampleProfile(): {
  name: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
} {
  return {
    name: SAMPLE_NAME,
    displayName: "Sample",
    email: SAMPLE_EMAIL,
    phone: "0400 000 000",
    city: "Sample City",
  };
}

type Decision = "seed" | "skip";

let decision: Promise<Decision> | null = null;

function idOf(item: unknown): string {
  const id = (item as { id?: string }).id;
  return typeof id === "string" ? id : "";
}

function isRealId(id: string): boolean {
  return id.length > 0 && !/^\d+$/.test(id) && !isSampleId(id) && id !== "goal-1" && !id.startsWith("cut-");
}

function parsedArray(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function hasRealUserData(
  transactionsRaw: string | null,
  walletsRaw: string | null,
  budgetRaw: string | null,
): boolean {
  if (parsedArray(transactionsRaw).some((item) => isRealId(idOf(item)))) return true;
  try {
    const parsed = walletsRaw ? (JSON.parse(walletsRaw) as { wallets?: unknown[]; transfers?: unknown[] }) : {};
    if ((parsed.wallets ?? []).some((item) => isRealId(idOf(item)))) return true;
    if ((parsed.transfers ?? []).some((item) => isRealId(idOf(item)))) return true;
  } catch {
    return true;
  }
  if (!budgetRaw) return false;
  try {
    const budget = JSON.parse(budgetRaw) as {
      monthlyBudget?: number;
      categoryLimits?: Record<string, number>;
      goals?: unknown[];
      autocuts?: unknown[];
    };
    if ((budget.goals ?? []).some((item) => isRealId(idOf(item)))) return true;
    if ((budget.autocuts ?? []).some((item) => isRealId(idOf(item)))) return true;
    const onlySample =
      (budget.goals ?? []).some((item) => isSampleId(idOf(item))) ||
      (budget.autocuts ?? []).some((item) => isSampleId(idOf(item)));
    if (onlySample) return false;
    if ((budget.monthlyBudget ?? 0) > 0) return true;
    return Object.values(budget.categoryLimits ?? {}).some((value) => value > 0);
  } catch {
    return true;
  }
}

export function sampleDecision(): Promise<Decision> {
  if (!decision) {
    decision = (async () => {
      const [marker, previous] = await Promise.all([
        AsyncStorage.getItem(SAMPLE_MARKER),
        AsyncStorage.getItem(PREVIOUS_MARKER),
      ]);
      if (marker === "dismissed" || previous === "dismissed") return "skip";
      if (marker === "loaded") return "skip";
      const [transactionsRaw, walletsRaw, budgetRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.transactions),
        AsyncStorage.getItem(STORAGE_KEYS.wallets),
        AsyncStorage.getItem(STORAGE_KEYS.budget),
      ]);
      if (hasRealUserData(transactionsRaw, walletsRaw, budgetRaw)) {
        await AsyncStorage.setItem(SAMPLE_MARKER, "loaded");
        return "skip";
      }
      await AsyncStorage.setItem(SAMPLE_MARKER, "loaded");
      return "seed";
    })();
  }
  return decision;
}

export async function markSampleDismissed(): Promise<void> {
  decision = Promise.resolve("skip");
  await AsyncStorage.setItem(SAMPLE_MARKER, "dismissed");
}

export async function markSampleLoaded(): Promise<void> {
  decision = Promise.resolve("skip");
  await AsyncStorage.setItem(SAMPLE_MARKER, "loaded");
}
