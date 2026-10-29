import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { formatDisplayDate } from "@/lib/dates";
import { loadJson, saveJson } from "@/lib/persist";
import type { TransactionItem } from "@/components/ui/TransactionRow";

export type TransactionType = "expense" | "income";

export type TransactionRecord = {
  id: string;
  title: string;
  category: string;
  type: TransactionType;
  amount: number;
  date: string;
  description: string;
  createdAt: string;
  recurringId?: string;
  occurrenceDate?: string;
};

export type NewTransaction = Omit<TransactionRecord, "id" | "createdAt"> & {
  id?: string;
  createdAt?: string;
};

type TransactionsValue = {
  ready: boolean;
  transactions: TransactionRecord[];
  addTransaction: (input: NewTransaction) => Promise<TransactionRecord>;
  removeTransaction: (id: string) => void;
  totals: {
    income: number;
    expenses: number;
    balance: number;
    savingsRate: number;
  };
  recent: TransactionItem[];
  listItems: TransactionItem[];
};

const STORAGE_KEY = "expensetracker.transactions.v1";

const SEED: TransactionRecord[] = [
  {
    id: "1",
    title: "Home to RMIT",
    category: "Transportation",
    type: "expense",
    amount: 16,
    date: "2026-02-13",
    description: "Travel from home to RMIT University City Campus.",
    createdAt: "2026-02-13T08:12:00.000Z",
  },
  {
    id: "2",
    title: "Woolworths (Sportwood)",
    category: "Food",
    type: "expense",
    amount: 15,
    date: "2026-02-15",
    description: "Purchased two Snickers chocolate bars.",
    createdAt: "2026-02-15T10:40:00.000Z",
  },
  {
    id: "3",
    title: "ANZ ATM Deposit",
    category: "Other Income",
    type: "income",
    amount: 3950,
    date: "2026-02-11",
    description: "Cash deposit into bank account.",
    createdAt: "2026-02-11T16:05:00.000Z",
  },
  {
    id: "4",
    title: "Electricity Bill",
    category: "Utilities",
    type: "expense",
    amount: 3200,
    date: "2026-02-08",
    description: "Monthly electricity bill payment.",
    createdAt: "2026-02-08T09:30:00.000Z",
  },
  {
    id: "5",
    title: "Freelance Website Project",
    category: "Freelance",
    type: "income",
    amount: 25000,
    date: "2026-02-10",
    description: "Milestone payment received from client.",
    createdAt: "2026-02-10T14:22:00.000Z",
  },
  {
    id: "6",
    title: "Internet Bill",
    category: "Utilities",
    type: "expense",
    amount: 1499,
    date: "2026-02-05",
    description: "Monthly broadband subscription.",
    createdAt: "2026-02-05T11:00:00.000Z",
  },
  {
    id: "7",
    title: "Lunch at Spice Garden",
    category: "Food",
    type: "expense",
    amount: 850,
    date: "2026-02-11",
    description: "Team lunch with colleagues",
    createdAt: "2026-02-11T13:10:00.000Z",
  },
  {
    id: "8",
    title: "Groceries - BigBasket",
    category: "Food",
    type: "expense",
    amount: 2450,
    date: "2026-02-05",
    description: "Weekly household grocery shopping",
    createdAt: "2026-02-05T18:40:00.000Z",
  },
  {
    id: "9",
    title: "Monthly Salary - TechCorp Pvt Ltd",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-02-01",
    description: "February 2026 salary credit",
    createdAt: "2026-02-01T00:05:00.000Z",
  },
];

function toListItem(tx: TransactionRecord): TransactionItem {
  return {
    id: tx.id,
    name: tx.title,
    category: tx.category,
    amount: tx.type === "income" ? tx.amount : -tx.amount,
    date: formatDisplayDate(tx.date),
    description: tx.description || undefined,
  };
}

function sortNewest(a: TransactionRecord, b: TransactionRecord) {
  if (a.date === b.date) return b.createdAt.localeCompare(a.createdAt);
  return b.date.localeCompare(a.date);
}

const TransactionsContext = createContext<TransactionsValue | null>(null);

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<TransactionRecord[]>(SEED);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<TransactionRecord[]>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      if (Array.isArray(stored) && stored.length > 0) {
        setTransactions(stored);
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, transactions);
  }, [ready, transactions]);

  const value = useMemo<TransactionsValue>(() => {
    const income = transactions
      .filter((tx) => tx.type === "income")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expenses = transactions
      .filter((tx) => tx.type === "expense")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const balance = income - expenses;
    const savingsRate = income > 0 ? (balance / income) * 100 : 0;
    const sorted = [...transactions].sort(sortNewest);

    return {
      ready,
      transactions: sorted,
      addTransaction: async (input) => {
        const record: TransactionRecord = {
          ...input,
          id: input.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: input.createdAt ?? new Date().toISOString(),
        };
        setTransactions((current) => {
          const duplicate = current.some(
            (tx) =>
              record.recurringId &&
              tx.recurringId === record.recurringId &&
              tx.occurrenceDate === record.occurrenceDate,
          );
          if (duplicate) return current;
          return [record, ...current];
        });
        return record;
      },
      removeTransaction: (id) => {
        setTransactions((current) => current.filter((tx) => tx.id !== id));
      },
      totals: {
        income,
        expenses,
        balance,
        savingsRate,
      },
      recent: sorted.slice(0, 5).map(toListItem),
      listItems: sorted.map(toListItem),
    };
  }, [ready, transactions]);

  return (
    <TransactionsContext.Provider value={value}>
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions() {
  const value = useContext(TransactionsContext);
  if (!value) {
    throw new Error("useTransactions must be used within TransactionsProvider");
  }
  return value;
}
