import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import { loadJson, saveJson } from "@/services/storage/persist";
import { isPreviewId, isSampleId } from "@/services/storage/legacy-sample";
import { useTransactions } from "@/store/transactions";
import {
    WALLET_COLOR_CHOICES,
    WALLET_TYPES,
    type TransferRecord,
    type WalletDraft,
    type WalletRecord,
    type WalletType,
} from "@/types/wallet";
import { isCurrencyCode, type CurrencyCode } from "@/utils/currency";
import { roundMoney } from "@/utils/money";
import { repairTransferTransactions, transferLegs, walletBalance } from "@/utils/wallets";

type WalletStore = {
  wallets: WalletRecord[];
  transfers: TransferRecord[];
};

type WalletsValue = {
  ready: boolean;
  wallets: WalletRecord[];
  transfers: TransferRecord[];
  transferReviewIds: string[];
  addWallet: (draft: WalletDraft) => WalletRecord;
  updateWallet: (id: string, draft: WalletDraft) => void;
  deleteWallet: (id: string) => void;
  archiveWallet: (id: string, archived: boolean) => void;
  setDefaultWallet: (id: string) => void;
  createTransfer: (input: {
    fromWalletId: string;
    toWalletId: string;
    amount: number;
    date: string;
    note: string;
  }) => void;
  updateTransfer: (
    id: string,
    input: {
      fromWalletId: string;
      toWalletId: string;
      amount: number;
      date: string;
      note: string;
    },
  ) => void;
  removeTransfer: (id: string) => void;
  clearWallets: () => void;
  replaceWallets: (wallets: WalletRecord[], transfers: TransferRecord[]) => void;
};

const STORAGE_KEY = STORAGE_KEYS.wallets;
const WalletsContext = createContext<WalletsValue | null>(null);

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isWalletType(value: unknown): value is WalletType {
  return WALLET_TYPES.some((item) => item.id === value);
}

function normalizeWallet(value: unknown): WalletRecord | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<WalletRecord>;
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  const currency: CurrencyCode = isCurrencyCode(raw.currency) ? raw.currency : "AUD";
  return {
    id: raw.id,
    name: raw.name,
    type: isWalletType(raw.type) ? raw.type : "other",
    customType: typeof raw.customType === "string" ? raw.customType : "",
    initialBalance:
      typeof raw.initialBalance === "number" && Number.isFinite(raw.initialBalance)
        ? raw.initialBalance
        : 0,
    currency,
    description: typeof raw.description === "string" ? raw.description : "",
    color:
      typeof raw.color === "string" && raw.color
        ? raw.color
        : WALLET_COLOR_CHOICES[0],
    nickname: typeof raw.nickname === "string" ? raw.nickname : "",
    lastFour: typeof raw.lastFour === "string" ? raw.lastFour : "",
    createdAt:
      typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    archived: raw.archived === true,
    isDefault: raw.isDefault === true,
  };
}

function normalizeTransfer(value: unknown): TransferRecord | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<TransferRecord>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.fromWalletId !== "string" ||
    typeof raw.toWalletId !== "string" ||
    typeof raw.amount !== "number"
  ) {
    return null;
  }
  return {
    id: raw.id,
    fromWalletId: raw.fromWalletId,
    toWalletId: raw.toWalletId,
    amount: raw.amount,
    date: typeof raw.date === "string" ? raw.date : raw.id.slice(0, 10),
    note: typeof raw.note === "string" ? raw.note : "",
    createdAt:
      typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
  };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const transactionsApi = useTransactions();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [ready, setReady] = useState(false);
  const transferLock = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<WalletStore>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      const loadedWallets = Array.isArray(stored?.wallets)
        ? stored.wallets.flatMap((item) => {
            const wallet = normalizeWallet(item);
            return wallet ? [wallet] : [];
          })
        : [];
      const loadedTransfers = Array.isArray(stored?.transfers)
        ? stored.transfers.flatMap((item) => {
            const transfer = normalizeTransfer(item);
            return transfer ? [transfer] : [];
          })
        : [];
      setWallets(
        loadedWallets.filter((wallet) => !isSampleId(wallet.id) && !isPreviewId(wallet.id)),
      );
      setTransfers(
        loadedTransfers.filter(
          (transfer) => !isSampleId(transfer.id) && !isPreviewId(transfer.id),
        ),
      );
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, { wallets, transfers });
  }, [ready, transfers, wallets]);

  useEffect(() => {
    if (!ready || !transactionsApi.ready) return;
    const repaired = repairTransferTransactions(
      transactionsApi.transactions,
      transfers,
      (id) => wallets.find((wallet) => wallet.id === id)?.name ?? "",
    );
    if (repaired.changed) transactionsApi.replaceTransactions(repaired.transactions);
  }, [ready, transactionsApi, transfers, wallets]);

  const transferReviewIds = useMemo(() => {
    if (!ready || !transactionsApi.ready) return [];
    return repairTransferTransactions(
      transactionsApi.transactions,
      transfers,
      (id) => wallets.find((wallet) => wallet.id === id)?.name ?? "",
    ).ambiguous;
  }, [ready, transactionsApi, transfers, wallets]);

  const value = useMemo<WalletsValue>(() => {
    const ensureDefault = (items: WalletRecord[]) => {
      const active = items.filter((wallet) => !wallet.archived);
      if (active.length === 0) {
        return items.map((wallet) => ({ ...wallet, isDefault: false }));
      }
      if (active.some((wallet) => wallet.isDefault)) return items;
      const nextId = active[0].id;
      return items.map((wallet) => ({ ...wallet, isDefault: wallet.id === nextId }));
    };

    return {
      ready,
      wallets,
      transfers,
      transferReviewIds,
      addWallet: (draft) => {
        const record: WalletRecord = {
          ...draft,
          id: createId(),
          createdAt: new Date().toISOString(),
          archived: false,
          isDefault: wallets.every((wallet) => wallet.archived || !wallet.isDefault),
        };
        setWallets((current) => ensureDefault([...current, record]));
        return record;
      },
      updateWallet: (id, draft) => {
        setWallets((current) =>
          ensureDefault(
            current.map((wallet) =>
              wallet.id === id ? { ...wallet, ...draft } : wallet,
            ),
          ),
        );
      },
      deleteWallet: (id) => {
        setWallets((current) =>
          ensureDefault(current.filter((wallet) => wallet.id !== id)),
        );
      },
      archiveWallet: (id, archived) => {
        setWallets((current) =>
          ensureDefault(
            current.map((wallet) =>
              wallet.id === id
                ? { ...wallet, archived, isDefault: archived ? false : wallet.isDefault }
                : wallet,
            ),
          ),
        );
      },
      setDefaultWallet: (id) => {
        setWallets((current) =>
          current.map((wallet) => ({
            ...wallet,
            isDefault: wallet.id === id && !wallet.archived,
          })),
        );
      },
      createTransfer: (input) => {
        if (transferLock.current) throw new Error("A transfer is already being saved.");
        transferLock.current = true;
        try {
          const from = wallets.find((wallet) => wallet.id === input.fromWalletId);
          const to = wallets.find((wallet) => wallet.id === input.toWalletId);
          if (!from || !to) throw new Error("Choose two wallets.");
          if (from.id === to.id) throw new Error("Choose two different wallets.");
          if (from.archived || to.archived) throw new Error("Archived wallets cannot transfer.");
          const amount = roundMoney(input.amount);
          if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error("Enter an amount greater than zero.");
          }
          const available = walletBalance(from, transactionsApi.transactions, transfers);
          if (amount > available + 0.001) {
            throw new Error("That amount is higher than the source wallet balance.");
          }
          const id = createId();
          if (transfers.some((transfer) => transfer.id === id)) {
            throw new Error("Could not save this transfer.");
          }
          const createdAt = new Date().toISOString();
          const transfer: TransferRecord = {
            id,
            fromWalletId: from.id,
            toWalletId: to.id,
            amount,
            date: input.date,
            note: input.note.trim(),
            createdAt,
          };
          transactionsApi.addTransactions(
            transferLegs(transfer, from.name, to.name).map((leg) => ({ ...leg, createdAt })),
          );
          setTransfers((current) => [transfer, ...current]);
        } finally {
          transferLock.current = false;
        }
      },
      updateTransfer: (id, input) => {
        if (transferLock.current) throw new Error("A transfer is already being saved.");
        transferLock.current = true;
        try {
          const existing = transfers.find((transfer) => transfer.id === id);
          if (!existing) throw new Error("That transfer is no longer available.");
          const from = wallets.find((wallet) => wallet.id === input.fromWalletId);
          const to = wallets.find((wallet) => wallet.id === input.toWalletId);
          if (!from || !to) throw new Error("Choose two wallets.");
          if (from.id === to.id) throw new Error("Choose two different wallets.");
          if (from.archived || to.archived) throw new Error("Archived wallets cannot transfer.");
          const amount = roundMoney(input.amount);
          if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error("Enter an amount greater than zero.");
          }
          const restored = existing.fromWalletId === from.id ? existing.amount : 0;
          const available =
            walletBalance(from, transactionsApi.transactions, transfers) + restored;
          if (amount > available + 0.001) {
            throw new Error("That amount is higher than the source wallet balance.");
          }
          const next: TransferRecord = {
            ...existing,
            fromWalletId: from.id,
            toWalletId: to.id,
            amount,
            date: input.date,
            note: input.note.trim(),
          };
          const legs = transferLegs(next, from.name, to.name);
          const outgoingLegs = transactionsApi.transactions.filter(
            (tx) => tx.transferId === id && tx.type === "expense",
          );
          const incomingLegs = transactionsApi.transactions.filter(
            (tx) => tx.transferId === id && tx.type === "income",
          );
          if (outgoingLegs.length !== 1 || incomingLegs.length !== 1) {
            throw new Error("This transfer is missing a matching transaction.");
          }
          transactionsApi.updateTransaction(outgoingLegs[0].id, {
            ...outgoingLegs[0],
            ...legs[0],
          });
          transactionsApi.updateTransaction(incomingLegs[0].id, {
            ...incomingLegs[0],
            ...legs[1],
          });
          setTransfers((current) =>
            current.map((transfer) => (transfer.id === id ? next : transfer)),
          );
        } finally {
          transferLock.current = false;
        }
      },
      removeTransfer: (id) => {
        transactionsApi.removeTransferTransactions(id);
        setTransfers((current) => current.filter((transfer) => transfer.id !== id));
      },
      clearWallets: () => {
        setWallets([]);
        setTransfers([]);
      },
      replaceWallets: (nextWallets, nextTransfers) => {
        setWallets(
          ensureDefault(
            nextWallets.filter((wallet) => !isSampleId(wallet.id) && !isPreviewId(wallet.id)),
          ),
        );
        setTransfers(
          nextTransfers.filter(
            (transfer) => !isSampleId(transfer.id) && !isPreviewId(transfer.id),
          ),
        );
      },
    };
  }, [ready, transactionsApi, transferReviewIds, transfers, wallets]);

  return (
    <WalletsContext.Provider value={value}>{children}</WalletsContext.Provider>
  );
}

export function useWallets() {
  const value = useContext(WalletsContext);
  if (!value) {
    throw new Error("useWallets must be used within WalletProvider");
  }
  return value;
}
