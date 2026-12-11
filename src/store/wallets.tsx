import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import { loadJson, saveJson } from "@/services/storage/persist";
import { isSampleId, sampleDecision, sampleWallets } from "@/services/storage/sample-data";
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
import { walletBalance } from "@/utils/wallets";

type WalletStore = {
  wallets: WalletRecord[];
  transfers: TransferRecord[];
};

type WalletsValue = {
  ready: boolean;
  wallets: WalletRecord[];
  transfers: TransferRecord[];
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

  useEffect(() => {
    let cancelled = false;
    loadJson<WalletStore>(STORAGE_KEY).then(async (stored) => {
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
      const decision = await sampleDecision();
      if (cancelled) return;
      const onlySample =
        loadedWallets.every((wallet) => isSampleId(wallet.id)) &&
        loadedTransfers.every((transfer) => isSampleId(transfer.id));
      if (decision === "seed" && (loadedWallets.length === 0 || onlySample)) {
        const sample = sampleWallets();
        setWallets(sample.wallets);
        setTransfers(sample.transfers);
      } else {
        setWallets(loadedWallets);
        setTransfers(loadedTransfers);
      }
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
        const from = wallets.find((wallet) => wallet.id === input.fromWalletId);
        const to = wallets.find((wallet) => wallet.id === input.toWalletId);
        if (!from || !to) throw new Error("Choose two wallets.");
        if (from.id === to.id) throw new Error("Choose two different wallets.");
        if (from.archived || to.archived) throw new Error("Archived wallets cannot transfer.");
        if (!Number.isFinite(input.amount) || input.amount <= 0) {
          throw new Error("Enter an amount greater than zero.");
        }
        const available = walletBalance(from, transactionsApi.transactions, transfers);
        if (input.amount > available + 0.001) {
          throw new Error("That amount is higher than the source wallet balance.");
        }
        const id = createId();
        const createdAt = new Date().toISOString();
        const transfer: TransferRecord = {
          id,
          fromWalletId: from.id,
          toWalletId: to.id,
          amount: input.amount,
          date: input.date,
          note: input.note.trim(),
          createdAt,
        };
        transactionsApi.addTransactions([
          {
            id: `${id}-out`,
            title: `Transfer to ${to.name}`,
            category: "Transfer",
            type: "expense",
            amount: input.amount,
            date: input.date,
            description: input.note.trim(),
            walletId: from.id,
            transferId: id,
            createdAt,
          },
          {
            id: `${id}-in`,
            title: `Transfer from ${from.name}`,
            category: "Transfer",
            type: "income",
            amount: input.amount,
            date: input.date,
            description: input.note.trim(),
            walletId: to.id,
            transferId: id,
            createdAt,
          },
        ]);
        setTransfers((current) => [transfer, ...current]);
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
        setWallets(ensureDefault(nextWallets));
        setTransfers(nextTransfers);
      },
    };
  }, [ready, transactionsApi, transfers, wallets]);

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
