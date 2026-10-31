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
import { currentMonthKey, monthKeyFromISO, todayISO } from "@/lib/dates";
import { loadJson, saveJson } from "@/lib/persist";
import { dueOccurrences, nextOccurrence, type RecurringFrequency } from "@/lib/recurring";
import {
  useTransactions,
  type TransactionRecord,
} from "@/store/transactions";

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
  loadSampleBudget: () => void;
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

const STORAGE_KEY = "expensetracker.budget.v1";

const DEFAULT_LIMITS: Record<string, number> = {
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

const EMPTY_BUDGET: BudgetState = {
  monthlyBudget: 0,
  categoryLimits: Object.fromEntries(
    Object.keys(DEFAULT_LIMITS).map((name) => [name, 0]),
  ),
  monthPlans: {},
  goals: [],
  autocuts: [],
};

const SEED: BudgetState = {
  monthlyBudget: Object.values(DEFAULT_LIMITS).reduce((sum, value) => sum + value, 0),
  categoryLimits: { ...DEFAULT_LIMITS },
  monthPlans: {},
  goals: [
    {
      id: "goal-1",
      name: "Emergency Fund",
      targetAmount: 100000,
      savedAmount: 25000,
      targetDate: "2026-12-31",
      description: "Three months of essential expenses.",
      contributions: [
        {
          id: "c-1",
          amount: 25000,
          date: "2026-02-01",
          note: "Opening balance",
        },
      ],
    },
  ],
  autocuts: [
    {
      id: "cut-1",
      title: "Netflix",
      category: "Entertainment",
      amount: 649,
      frequency: "monthly",
      startDate: "2026-10-01",
      description: "Standard streaming subscription.",
      status: "active",
    },
    {
      id: "cut-2",
      title: "Spotify",
      category: "Entertainment",
      amount: 119,
      frequency: "monthly",
      startDate: "2026-10-01",
      description: "Music streaming.",
      status: "active",
    },
    {
      id: "cut-3",
      title: "Amazon Prime",
      category: "Shopping",
      amount: 1499,
      frequency: "annually",
      startDate: "2026-10-05",
      description: "Annual membership.",
      status: "active",
    },
  ],
};

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function originPlan(state: Pick<BudgetState, "monthlyBudget" | "categoryLimits">): MonthPlan {
  return {
    monthlyBudget: state.monthlyBudget,
    categoryLimits: { ...DEFAULT_LIMITS, ...state.categoryLimits },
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
  const [state, setState] = useState<BudgetState>(SEED);
  const [ready, setReady] = useState(false);
  const processing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<BudgetState>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      if (stored?.categoryLimits && stored.goals && stored.autocuts) {
        setState({
          monthlyBudget: stored.monthlyBudget || SEED.monthlyBudget,
          categoryLimits: { ...DEFAULT_LIMITS, ...stored.categoryLimits },
          monthPlans: stored.monthPlans ?? {},
          goals: stored.goals,
          autocuts: stored.autocuts,
        });
      }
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
    if (processing.current || !ready || !transactionsReady) return 0;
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
      clearBudgetData: () =>
        setState({
          ...EMPTY_BUDGET,
          categoryLimits: { ...EMPTY_BUDGET.categoryLimits },
        }),
      loadSampleBudget: () =>
        setState({
          ...SEED,
          categoryLimits: { ...SEED.categoryLimits },
          monthPlans: {},
          goals: SEED.goals.map((goal) => ({
            ...goal,
            contributions: [...goal.contributions],
          })),
          autocuts: SEED.autocuts.map((item) => ({ ...item })),
        }),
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
    const income = monthTx
      .filter((tx) => tx.type === "income")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const spent = monthTx
      .filter((tx) => tx.type === "expense")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const remaining = plan.monthlyBudget - spent;
    const categories = EXPENSE_CATEGORIES.map((name) => {
      const limit = plan.categoryLimits[name] ?? 0;
      const categorySpent = monthTx
        .filter((tx) => tx.type === "expense" && tx.category === name)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const recent = monthTx.filter(
        (tx) => tx.type === "expense" && tx.category === name,
      );
      return { name, limit, spent: categorySpent, recent };
    });
    return {
      monthKey,
      income,
      spent,
      remaining,
      monthlyBudget: plan.monthlyBudget,
      categories,
      monthTransactions: monthTx,
      hasOwnPlan: Boolean(budget.monthPlans[monthKey]),
      inheritedFrom: inherited ? sourceKey : null,
    };
  }, [budget, monthKey, transactions]);
}

export function monthTransactions(
  transactions: TransactionRecord[],
  monthKey: string,
) {
  return transactions.filter((tx) => monthKeyFromISO(tx.date) === monthKey);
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
