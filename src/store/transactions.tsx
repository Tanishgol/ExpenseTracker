import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import { isPreviewTransaction, isSampleId } from "@/services/storage/legacy-sample";
import { loadJson, saveJson } from "@/services/storage/persist";
import {
  appendTransaction,
  deleteTransactionRecord,
  migrateTransactions,
  updateTransactionRecord,
} from "@/utils/transaction-id";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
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
    loadJson<unknown[]>(STORAGE_KEY).then(async (stored) => {
      if (cancelled) return;
      const list = Array.isArray(stored) ? stored : [];
      const eligible = list.filter((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return true;
        const row = item as { id?: unknown; recurringId?: unknown; transferId?: unknown };
        if (typeof row.id === "string" && /^\d+$/.test(row.id)) return false;
        if (typeof row.id === "number") return false;
        const id = typeof row.id === "string" ? row.id : undefined;
        const recurringId = typeof row.recurringId === "string" ? row.recurringId : undefined;
        const transferId = typeof row.transferId === "string" ? row.transferId : undefined;
        return (
          !isSampleId(id) &&
          !isSampleId(recurringId) &&
          !isSampleId(transferId) &&
          !isPreviewTransaction({ id, recurringId, transferId })
        );
      });
      const migrated = migrateTransactions(eligible, () => Crypto.randomUUID());
      if (migrated.changed) {
        const prior = await AsyncStorage.getItem(STORAGE_KEYS.transactionMigrationBackup);
        if (prior == null) {
          await AsyncStorage.setItem(STORAGE_KEYS.transactionMigrationBackup, JSON.stringify(list));
        }
      }
      if (cancelled) return;
      setTransactions(migrated.records);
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
        let record!: TransactionRecord;
        setTransactions((current) => {
          record = appendTransaction(current, input, () => Crypto.randomUUID());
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
        let records: TransactionRecord[] = [];
        setTransactions((current) => {
          const next: TransactionRecord[] = [];
          let growing = current;
          for (const input of inputs) {
            const record = appendTransaction(growing, input, () => Crypto.randomUUID());
            const duplicate = growing.some(
              (tx) =>
                record.recurringId &&
                tx.recurringId === record.recurringId &&
                tx.occurrenceDate === record.occurrenceDate,
            );
            if (duplicate) continue;
            next.push(record);
            growing = [record, ...growing];
          }
          records = next;
          return next.length === 0 ? current : [...next, ...current];
        });
        return records;
      },
      updateTransaction: (id, input) => {
        let record!: TransactionRecord;
        setTransactions((current) => {
          const next = updateTransactionRecord(current, id, input);
          record = next.find((tx) => tx.id === id)!;
          return next;
        });
        return record;
      },
      removeTransaction: (id) => {
        setTransactions((current) => deleteTransactionRecord(current, id));
      },
      removeTransferTransactions: (transferId) => {
        setTransactions((current) =>
          current.filter((tx) => tx.transferId !== transferId),
        );
      },
      clearAll: () => setTransactions([]),
      replaceTransactions: (records) =>
        setTransactions(
          migrateTransactions(
            records.filter(
              (tx) =>
                !isSampleId(tx.id) &&
                !isSampleId(tx.recurringId) &&
                !isSampleId(tx.transferId) &&
                !isPreviewTransaction(tx),
            ),
            () => Crypto.randomUUID(),
          ).records,
        ),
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
