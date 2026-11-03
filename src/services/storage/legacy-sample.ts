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
