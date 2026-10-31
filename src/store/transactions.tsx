import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { TransactionItem } from "@/components/ui/TransactionRow";
import { formatDisplayDate } from "@/lib/dates";
import { SAMPLE_TRANSACTIONS } from "@/lib/sample-data";
import { loadJson, saveJson } from "@/lib/persist";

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
  clearAll: () => void;
  loadSample: () => void;
  totals: {
    income: number;
    expenses: number;
    balance: number;
    savingsRate: number;
  };
  recent: TransactionItem[];
  listItems: TransactionItem[];
};

const STORAGE_KEY = "expensetracker.transactions.v2";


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
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<TransactionRecord[]>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      if (Array.isArray(stored)) {
        setTransactions(stored);
      } else {
        setTransactions(SAMPLE_TRANSACTIONS);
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
          id:
            input.id ??
            `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
      clearAll: () => setTransactions([]),
      loadSample: () => setTransactions(SAMPLE_TRANSACTIONS),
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
