import { EXPENSE_CATEGORIES } from "@/constants/categories";

/**
 * Fingerprints of the old built-in demo ledger. Used once on load so previously
 * persisted sample rows are not shown as the user's own data.
 */
const LEGACY_TRANSACTION_ID = /^\d+$/;

const LEGACY_LIMITS: Record<string, number> = {
  Food: 6000,
  Housing: 18000,
  Transportation: 5000,
  Utilities: 5000,
  Healthcare: 4000,
  Entertainment: 3000,
  Shopping: 4000,
  "Personal Care": 2000,
  Education: 3000,
  Other: 2000,
};

const LEGACY_BUDGET_TOTAL = Object.values(LEGACY_LIMITS).reduce(
  (sum, value) => sum + value,
  0,
);

const LEGACY_GOAL_IDS = new Set(["goal-1"]);
const LEGACY_AUTOCUT_IDS = new Set(["cut-1", "cut-2", "cut-3"]);

const LEGACY_PROFILE_NAME = "Tanish Shailendrabhai Gol";
const LEGACY_PROFILE_EMAIL = "gol.tanish@gmail.com";

type LegacyBudgetShape = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
  monthPlans?: Record<string, unknown>;
  goals: { id: string }[];
  autocuts: { id: string }[];
};

export function withoutLegacyTransactions<T extends { id: string }>(
  records: T[],
): T[] {
  return records.filter((record) => !LEGACY_TRANSACTION_ID.test(record.id));
}

export function isLegacyBudgetAmounts(state: LegacyBudgetShape): boolean {
  const limitsMatch = EXPENSE_CATEGORIES.every(
    (name) => (state.categoryLimits[name] ?? 0) === (LEGACY_LIMITS[name] ?? 0),
  );
  return (
    limitsMatch &&
    state.monthlyBudget === LEGACY_BUDGET_TOTAL &&
    Object.keys(state.monthPlans ?? {}).length === 0
  );
}

export function isUntouchedLegacyBudget(state: LegacyBudgetShape): boolean {
  const goals = state.goals.filter((goal) => !LEGACY_GOAL_IDS.has(goal.id));
  const autocuts = state.autocuts.filter(
    (item) => !LEGACY_AUTOCUT_IDS.has(item.id),
  );
  return goals.length === 0 && autocuts.length === 0 && isLegacyBudgetAmounts(state);
}

export function withoutLegacyBudgetItems<T extends LegacyBudgetShape>(
  state: T,
): T {
  return {
    ...state,
    goals: state.goals.filter((goal) => !LEGACY_GOAL_IDS.has(goal.id)),
    autocuts: state.autocuts.filter((item) => !LEGACY_AUTOCUT_IDS.has(item.id)),
  };
}

export function isLegacyProfileIdentity(profile: {
  name?: string;
  email?: string;
}): boolean {
  return (
    profile.name === LEGACY_PROFILE_NAME &&
    profile.email === LEGACY_PROFILE_EMAIL
  );
}

export function isSampleId(id: string | undefined): boolean {
  return typeof id === "string" && id.startsWith("sample-");
}

const PREVIEW_TX_ID = /^a1000000-0000-4000-8000-\d{12}$/;

export function isPreviewId(id: string | undefined): boolean {
  return typeof id === "string" && (id.startsWith("preview-") || PREVIEW_TX_ID.test(id));
}

export function isPreviewTransaction(row: {
  id?: string;
  recurringId?: string;
  transferId?: string;
}): boolean {
  return isPreviewId(row.id) || isPreviewId(row.recurringId) || isPreviewId(row.transferId);
}

export function isPreviewProfileIdentity(profile: {
  name?: string;
  email?: string;
}): boolean {
  return profile.name === "Alex Chen" && profile.email === "alex.chen@example.com";
}

const SAMPLE_BUDGET = 4200;
const SAMPLE_LIMITS: Record<string, number> = {
  Food: 720,
  Housing: 1900,
  Transportation: 280,
  Utilities: 360,
  Healthcare: 180,
  Entertainment: 160,
  Shopping: 280,
  "Personal Care": 120,
  Education: 140,
  Other: 160,
};

function sampleLimitsMatch(limits: Record<string, number> | undefined): boolean {
  return EXPENSE_CATEGORIES.every(
    (name) => (limits?.[name] ?? 0) === (SAMPLE_LIMITS[name] ?? 0),
  );
}

/** The 2026 preview budget, including its copied month plans. A changed amount is kept. */
export function isUntouchedSampleBudget(state: {
  monthlyBudget?: number;
  categoryLimits?: Record<string, number>;
  monthPlans?: Record<string, { monthlyBudget?: number; categoryLimits?: Record<string, number> }>;
  goals?: { id: string }[];
  autocuts?: { id: string }[];
}): boolean {
  const goals = state.goals ?? [];
  const autocuts = state.autocuts ?? [];
  if (goals.length === 0 || !goals.every((goal) => isSampleId(goal.id))) return false;
  if (!autocuts.every((item) => isSampleId(item.id))) return false;
  if (state.monthlyBudget !== SAMPLE_BUDGET || !sampleLimitsMatch(state.categoryLimits)) return false;
  const plans = Object.values(state.monthPlans ?? {});
  return (
    plans.length > 0 &&
    plans.every(
      (plan) => plan.monthlyBudget === SAMPLE_BUDGET && sampleLimitsMatch(plan.categoryLimits),
    )
  );
}

/** The startup preview budget. A changed amount or a user-created goal is kept. */
export function isUntouchedPreviewBudget(state: {
  monthlyBudget?: number;
  categoryLimits?: Record<string, number>;
  monthPlans?: Record<string, { monthlyBudget?: number; categoryLimits?: Record<string, number> }>;
  goals?: { id: string }[];
  autocuts?: { id: string }[];
}): boolean {
  const goals = state.goals ?? [];
  const autocuts = state.autocuts ?? [];
  if (goals.length === 0 || !goals.every((goal) => isPreviewId(goal.id))) return false;
  if (!autocuts.every((item) => isPreviewId(item.id))) return false;
  if (state.monthlyBudget !== SAMPLE_BUDGET || !sampleLimitsMatch(state.categoryLimits)) return false;
  const plans = Object.values(state.monthPlans ?? {});
  return (
    plans.length > 0 &&
    plans.every(
      (plan) => plan.monthlyBudget === SAMPLE_BUDGET && sampleLimitsMatch(plan.categoryLimits),
    )
  );
}
