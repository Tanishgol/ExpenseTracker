import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import { withoutLegacyTransactions } from "@/services/storage/legacy-sample";
import { isSampleId, sampleDecision, sampleTransactions } from "@/services/storage/sample-data";
import { loadJson, saveJson } from "@/services/storage/persist";
import type {
  NewTransaction,
  TransactionItem,
  TransactionRecord,
  TransactionType,
} from "@/types/transaction";
import { formatDisplayDate } from "@/utils/dates";
import { summarize } from "@/utils/report";

export type {
  NewTransaction,
  TransactionItem,
  TransactionRecord,
  TransactionType
};

type TransactionsValue = {
  ready: boolean;
  transactions: TransactionRecord[];
  addTransaction: (input: NewTransaction) => Promise<TransactionRecord>;
  addTransactions: (inputs: NewTransaction[]) => TransactionRecord[];
  updateTransaction: (id: string, input: NewTransaction) => TransactionRecord;
  removeTransaction: (id: string) => void;
  removeTransferTransactions: (transferId: string) => void;
  clearAll: () => void;
  replaceTransactions: (records: TransactionRecord[]) => void;
  totals: {
    income: number;
    expenses: number;
    balance: number;
    savingsRate: number;
  };
  recent: TransactionItem[];
};

const STORAGE_KEY = STORAGE_KEYS.transactions;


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
    loadJson<TransactionRecord[]>(STORAGE_KEY).then(async (stored) => {
      if (cancelled) return;
      const cleaned = Array.isArray(stored) ? withoutLegacyTransactions(stored) : [];
      const decision = await sampleDecision();
      if (cancelled) return;
      const onlySample = cleaned.length === 0 || cleaned.every((tx) => isSampleId(tx.id));
      setTransactions(decision === "seed" && onlySample ? sampleTransactions() : cleaned);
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
    const { income, expenses, net: balance, savingsRate } = summarize(transactions);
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
      addTransactions: (inputs) => {
        const records: TransactionRecord[] = inputs.map((input) => ({
          ...input,
          id:
            input.id ??
            `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: input.createdAt ?? new Date().toISOString(),
        }));
        setTransactions((current) => {
          const ids = new Set(current.map((tx) => tx.id));
          const next = records.filter((record) => !ids.has(record.id));
          return next.length === 0 ? current : [...next, ...current];
        });
        return records;
      },
      updateTransaction: (id, input) => {
        const current = transactions.find((tx) => tx.id === id);
        if (!current) {
          throw new Error("Transaction not found");
        }
        const record: TransactionRecord = {
          ...current,
          ...input,
          id: current.id,
          createdAt: current.createdAt,
        };
        setTransactions((items) =>
          items.map((tx) => (tx.id === id ? record : tx)),
        );
        return record;
      },
      removeTransaction: (id) => {
        setTransactions((current) => {
          const target = current.find((tx) => tx.id === id);
          if (!target) return current;
          if (target.transferId) {
            return current.filter((tx) => tx.transferId !== target.transferId);
          }
          return current.filter((tx) => tx.id !== id);
        });
      },
      removeTransferTransactions: (transferId) => {
        setTransactions((current) =>
          current.filter((tx) => tx.transferId !== transferId),
        );
      },
      clearAll: () => setTransactions([]),
      replaceTransactions: (records) => setTransactions(records),
      totals: {
        income,
        expenses,
        balance,
        savingsRate,
      },
      recent: sorted.slice(0, 5).map(toListItem),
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
