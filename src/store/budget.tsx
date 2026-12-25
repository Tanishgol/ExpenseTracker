import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import { EXPENSE_CATEGORIES } from "@/constants/categories";
import { STORAGE_KEYS } from "@/constants/storage";
import {
  isLegacyBudgetAmounts,
  isPreviewId,
  isSampleId,
  isUntouchedLegacyBudget,
  isUntouchedPreviewBudget,
  isUntouchedSampleBudget,
  withoutLegacyBudgetItems,
} from "@/services/storage/legacy-sample";
import { loadJson, saveJson } from "@/services/storage/persist";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { currentMonthKey, monthKeyFromISO, todayISO } from "@/utils/dates";
import { dueOccurrences, nextOccurrence, type RecurringFrequency } from "@/utils/recurring";
import { summarize } from "@/utils/report";
import { defaultWalletId } from "@/utils/wallets";

export type SavingContribution = {
  id: string;
  amount: number;
  date: string;
  note?: string;
};

export type SavingGoal = {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string;
  description: string;
  contributions: SavingContribution[];
};

export type AutoCutStatus = "active" | "paused";

export type AutoCut = {
  id: string;
  title: string;
  category: string;
  amount: number;
  frequency: RecurringFrequency;
  startDate: string;
  description: string;
  status: AutoCutStatus;
};

export type MonthPlan = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
};

type BudgetState = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
  monthPlans: Record<string, MonthPlan>;
  goals: SavingGoal[];
  autocuts: AutoCut[];
};

type BudgetValue = BudgetState & {
  ready: boolean;
  setMonthlyBudget: (amount: number, monthKey?: string) => void;
  setCategoryLimit: (category: string, amount: number, monthKey?: string) => void;
  copyInheritedLimits: (monthKey: string) => void;
  clearBudgetData: () => void;
  replaceBudget: (next: BudgetState) => void;
  addGoal: (input: Omit<SavingGoal, "id" | "contributions" | "savedAmount"> & { savedAmount: number }) => void;
  updateGoal: (id: string, patch: Partial<Omit<SavingGoal, "id" | "contributions">>) => void;
  deleteGoal: (id: string) => void;
  addContribution: (goalId: string, amount: number, note?: string) => void;
  addAutocut: (input: Omit<AutoCut, "id" | "status">) => void;
  updateAutocut: (id: string, patch: Partial<Omit<AutoCut, "id">>) => void;
  deleteAutocut: (id: string) => void;
  toggleAutocut: (id: string) => void;
  processDueAutocuts: () => Promise<number>;
};

const STORAGE_KEY = STORAGE_KEYS.budget;

function emptyLimits(): Record<string, number> {
  return Object.fromEntries(EXPENSE_CATEGORIES.map((name) => [name, 0]));
}

function emptyBudget(): BudgetState {
  return {
    monthlyBudget: 0,
    categoryLimits: emptyLimits(),
    monthPlans: {},
    goals: [],
    autocuts: [],
  };
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function originPlan(state: Pick<BudgetState, "monthlyBudget" | "categoryLimits">): MonthPlan {
  return {
    monthlyBudget: state.monthlyBudget,
    categoryLimits: { ...emptyLimits(), ...state.categoryLimits },
  };
}

function clonePlan(plan: MonthPlan): MonthPlan {
  return {
    monthlyBudget: plan.monthlyBudget,
    categoryLimits: { ...plan.categoryLimits },
  };
}

function resolvePlan(
  state: BudgetState,
  monthKey: string,
): { plan: MonthPlan; sourceKey: string | null; inherited: boolean } {
  const own = state.monthPlans[monthKey];
  if (own) {
    return { plan: clonePlan(own), sourceKey: monthKey, inherited: false };
  }
  const earlier = Object.keys(state.monthPlans)
    .filter((key) => key < monthKey)
    .sort();
  const sourceKey = earlier[earlier.length - 1] ?? null;
  if (sourceKey) {
    return {
      plan: clonePlan(state.monthPlans[sourceKey]),
      sourceKey,
      inherited: true,
    };
  }
  return { plan: originPlan(state), sourceKey: null, inherited: false };
}

function writeMonthPlan(
  current: BudgetState,
  monthKey: string,
  plan: MonthPlan,
): BudgetState {
  return {
    ...current,
    monthPlans: { ...current.monthPlans, [monthKey]: plan },
  };
}

const BudgetContext = createContext<BudgetValue | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { ready: transactionsReady, transactions, addTransaction } =
    useTransactions();
  const { ready: walletsReady, wallets } = useWallets();
  const [state, setState] = useState<BudgetState>(emptyBudget);
  const [ready, setReady] = useState(false);
  const processing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<BudgetState>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      let next = emptyBudget();
      if (stored?.categoryLimits && stored.goals && stored.autocuts) {
        if (
          !isUntouchedLegacyBudget(stored) &&
          !isUntouchedSampleBudget(stored) &&
          !isUntouchedPreviewBudget(stored)
        ) {
          const cleaned = withoutLegacyBudgetItems(stored);
          const resetAmounts = isLegacyBudgetAmounts(stored);
          next = {
            monthlyBudget: resetAmounts ? 0 : (cleaned.monthlyBudget ?? 0),
            categoryLimits: resetAmounts
              ? emptyLimits()
              : { ...emptyLimits(), ...cleaned.categoryLimits },
            monthPlans: cleaned.monthPlans ?? {},
            goals: cleaned.goals.filter(
              (goal) => !isSampleId(goal.id) && !isPreviewId(goal.id),
            ),
            autocuts: cleaned.autocuts.filter(
              (cut) => !isSampleId(cut.id) && !isPreviewId(cut.id),
            ),
          };
        }
      }
      setState(next);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, state);
  }, [ready, state]);

  const processDueAutocuts = useCallback(async () => {
    if (processing.current || !ready || !transactionsReady || !walletsReady) return 0;
    processing.current = true;
    let created = 0;
    try {
      const today = todayISO();
      for (const item of state.autocuts) {
        if (item.status !== "active") continue;
        const dates = dueOccurrences(item.startDate, item.frequency, today);
        for (const occurrenceDate of dates) {
          const exists = transactions.some(
            (tx) =>
              tx.recurringId === item.id && tx.occurrenceDate === occurrenceDate,
          );
          if (exists) continue;
          await addTransaction({
            title: item.title,
            category: item.category,
            type: "expense",
            amount: item.amount,
            date: occurrenceDate,
            description:
              item.description ||
              `AutoCut ${item.frequency} expense (recorded in-app, no bank withdrawal).`,
            recurringId: item.id,
            occurrenceDate,
            walletId: defaultWalletId(wallets) || undefined,
          });
          created += 1;
        }
      }
    } finally {
      processing.current = false;
    }
    return created;
  }, [
    addTransaction,
    ready,
    state.autocuts,
    transactions,
    transactionsReady,
    wallets,
    walletsReady,
  ]);

  useEffect(() => {
    processDueAutocuts();
  }, [processDueAutocuts]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") processDueAutocuts();
    });
    return () => sub.remove();
  }, [processDueAutocuts]);

  const value = useMemo<BudgetValue>(
    () => ({
      ...state,
      ready,
      setMonthlyBudget: (amount, monthKey = currentMonthKey()) =>
        setState((current) => {
          const { plan } = resolvePlan(current, monthKey);
          return writeMonthPlan(current, monthKey, {
            ...plan,
            monthlyBudget: amount,
          });
        }),
      setCategoryLimit: (category, amount, monthKey = currentMonthKey()) =>
        setState((current) => {
          const { plan } = resolvePlan(current, monthKey);
          return writeMonthPlan(current, monthKey, {
            ...plan,
            categoryLimits: { ...plan.categoryLimits, [category]: amount },
          });
        }),
      copyInheritedLimits: (monthKey) =>
        setState((current) => {
          if (current.monthPlans[monthKey]) return current;
          const { plan } = resolvePlan(current, monthKey);
          return writeMonthPlan(current, monthKey, plan);
        }),
      clearBudgetData: () => setState(emptyBudget()),
      replaceBudget: (next) =>
        setState(
          isUntouchedPreviewBudget(next) || isUntouchedSampleBudget(next)
            ? emptyBudget()
            : {
                ...next,
                goals: next.goals.filter(
                  (goal) => !isSampleId(goal.id) && !isPreviewId(goal.id),
                ),
                autocuts: next.autocuts.filter(
                  (cut) => !isSampleId(cut.id) && !isPreviewId(cut.id),
                ),
              },
        ),
      addGoal: (input) =>
        setState((current) => ({
          ...current,
          goals: [
            {
              ...input,
              id: createId(),
              contributions:
                input.savedAmount > 0
                  ? [
                      {
                        id: createId(),
                        amount: input.savedAmount,
                        date: todayISO(),
                        note: "Starting amount",
                      },
                    ]
                  : [],
            },
            ...current.goals,
          ],
        })),
      updateGoal: (id, patch) =>
        setState((current) => ({
          ...current,
          goals: current.goals.map((goal) =>
            goal.id === id ? { ...goal, ...patch } : goal,
          ),
        })),
      deleteGoal: (id) =>
        setState((current) => ({
          ...current,
          goals: current.goals.filter((goal) => goal.id !== id),
        })),
      addContribution: (goalId, amount, note) =>
        setState((current) => ({
          ...current,
          goals: current.goals.map((goal) => {
            if (goal.id !== goalId) return goal;
            return {
              ...goal,
              savedAmount: goal.savedAmount + amount,
              contributions: [
                {
                  id: createId(),
                  amount,
                  date: todayISO(),
                  note,
                },
                ...goal.contributions,
              ],
            };
          }),
        })),
      addAutocut: (input) =>
        setState((current) => ({
          ...current,
          autocuts: [
            { ...input, id: createId(), status: "active" },
            ...current.autocuts,
          ],
        })),
      updateAutocut: (id, patch) =>
        setState((current) => ({
          ...current,
          autocuts: current.autocuts.map((item) =>
            item.id === id ? { ...item, ...patch } : item,
          ),
        })),
      deleteAutocut: (id) =>
        setState((current) => ({
          ...current,
          autocuts: current.autocuts.filter((item) => item.id !== id),
        })),
      toggleAutocut: (id) =>
        setState((current) => ({
          ...current,
          autocuts: current.autocuts.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: item.status === "active" ? "paused" : "active",
                }
              : item,
          ),
        })),
      processDueAutocuts,
    }),
    [processDueAutocuts, ready, state],
  );

  return (
    <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>
  );
}

export function useBudget() {
  const value = useContext(BudgetContext);
  if (!value) {
    throw new Error("useBudget must be used within BudgetProvider");
  }
  return value;
}

export function useMonthlyBudget(monthKey = currentMonthKey()) {
  const budget = useBudget();
  const { transactions } = useTransactions();

  return useMemo(() => {
    const { plan, sourceKey, inherited } = resolvePlan(budget, monthKey);
    const monthTx = transactions.filter(
      (tx) => monthKeyFromISO(tx.date) === monthKey,
    );
    const summary = summarize(monthTx);
    const income = summary.income;
    const spent = summary.expenses;
    const remaining = plan.monthlyBudget - spent;
    const categories = EXPENSE_CATEGORIES.map((name) => {
      const limit = plan.categoryLimits[name] ?? 0;
      const categorySpent = monthTx
        .filter((tx) => tx.type === "expense" && !tx.transferId && tx.category === name)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const recent = monthTx.filter(
        (tx) =>
          tx.type === "expense" && !tx.transferId && tx.category === name,
      );
      return { name, limit, spent: categorySpent, recent };
    });
    return {
      monthKey,
      income,
      spent,
      savingsRate: summary.savingsRate,
      remaining,
      monthlyBudget: plan.monthlyBudget,
      categories,
      monthTransactions: monthTx,
      hasOwnPlan: Boolean(budget.monthPlans[monthKey]),
      inheritedFrom: inherited ? sourceKey : null,
    };
  }, [budget, monthKey, transactions]);
}

export function autocutEstimates(autocuts: AutoCut[]) {
  const active = autocuts.filter((item) => item.status === "active");
  const monthly = active.reduce((sum, item) => {
    return sum + (item.frequency === "annually" ? item.amount / 12 : item.amount);
  }, 0);
  const nextDates = active.map((item) =>
    nextOccurrence(item.startDate, item.frequency),
  );
  nextDates.sort();
  return {
    activeCount: active.length,
    monthly,
    annual: monthly * 12,
    nextDate: nextDates[0] ?? null,
  };
}
