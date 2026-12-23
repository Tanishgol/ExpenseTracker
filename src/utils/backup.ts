import type { TransactionRecord } from "@/types/transaction";
import type { TransferRecord, WalletRecord, WalletType } from "@/types/wallet";
import { isCurrencyCode, type CurrencyCode } from "@/utils/currency";
import { repairTransferTransactions } from "@/utils/wallets";

const WALLET_TYPES = new Set<WalletType>(["cash", "bank", "credit", "debit", "savings", "other"]);

export type BackupBudget = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
  monthPlans: Record<string, { monthlyBudget: number; categoryLimits: Record<string, number> }>;
  goals: {
    id: string;
    name: string;
    targetAmount: number;
    savedAmount: number;
    targetDate: string;
    description: string;
    contributions: { id: string; amount: number; date: string; note?: string }[];
  }[];
  autocuts: {
    id: string;
    title: string;
    category: string;
    amount: number;
    frequency: "monthly" | "annually";
    startDate: string;
    description: string;
    status: "active" | "paused";
  }[];
};

export type BackupProfile = {
  name: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
  hideBalances: boolean;
  defaultTransactionType: "expense" | "income";
};

export type BackupSettings = {
  currency: CurrencyCode;
  themePreference?: "light" | "dark";
  accent?: string;
  dateFormat?: "DMY" | "MDY" | "ISO";
  decimals?: "auto" | "always" | "never";
  groupDigits?: boolean;
};

export type BackupData = {
  app: "ExpenseTracker";
  appVersion: string;
  exportedAt: string;
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  transfers: TransferRecord[];
  budget: BackupBudget;
  settings: BackupSettings;
  profile?: BackupProfile;
};

function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function transactionsToCsv(
  transactions: TransactionRecord[],
  walletName: (id?: string) => string,
  currency: string,
) {
  const rows = [...transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  const lines = [
    "Transaction ID,Title,Category,Type,Amount,Currency,Date,Description,Wallet,Transfer ID",
    ...rows.map((tx) =>
      [
        tx.id,
        tx.title,
        tx.category,
        tx.transferId ? "transfer" : tx.type,
        tx.amount,
        currency,
        tx.date,
        tx.description,
        walletName(tx.walletId),
        tx.transferId ?? "",
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function money(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function date(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function uniqueIds(items: { id: string }[], label: string): string | null {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) return `The file has two ${label} with the id ${item.id}.`;
    seen.add(item.id);
  }
  return null;
}

export function parseBackup(raw: string): { backup: BackupData } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "This file is not valid JSON." };
  }
  if (!isRecord(parsed) || parsed.app !== "ExpenseTracker") {
    return { error: "This file is not an ExpenseTracker backup." };
  }
  if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transfers)) {
    return { error: "The backup is missing transactions, wallets, or transfers." };
  }
  if (!isRecord(parsed.budget)) return { error: "The backup is missing budget data." };

  const transactions: TransactionRecord[] = [];
  for (const item of parsed.transactions) {
    if (!isRecord(item) || !text(item.id) || !text(item.title) || !text(item.category)) {
      return { error: "A transaction is missing its id, title, or category." };
    }
    if (item.type !== "income" && item.type !== "expense") {
      return { error: `Transaction ${text(item.id)} has an unknown type.` };
    }
    if (!money(item.amount) || !date(item.date)) {
      return { error: `Transaction ${text(item.id)} has an invalid amount or date.` };
    }
    transactions.push(item as TransactionRecord);
  }

  const wallets: WalletRecord[] = [];
  for (const item of parsed.wallets) {
    if (!isRecord(item) || !text(item.id) || !text(item.name) || !WALLET_TYPES.has(item.type as WalletType)) {
      return { error: "A wallet is missing its id, name, or type." };
    }
    if (!money(item.initialBalance) || !isCurrencyCode(item.currency)) {
      return { error: `Wallet ${text(item.name)} has an invalid balance or currency.` };
    }
    wallets.push(item as WalletRecord);
  }

  const transfers: TransferRecord[] = [];
  for (const item of parsed.transfers) {
    if (
      !isRecord(item) ||
      !text(item.id) ||
      !text(item.fromWalletId) ||
      !text(item.toWalletId) ||
      !money(item.amount) ||
      !date(item.date)
    ) {
      return { error: "A transfer is missing its wallets, amount, or date." };
    }
    transfers.push(item as TransferRecord);
  }

  const walletIds = new Set(wallets.map((wallet) => wallet.id));
  for (const tx of transactions) {
    if (tx.walletId && !walletIds.has(tx.walletId)) {
      return { error: `Transaction ${tx.title} points at a wallet that is not in the file.` };
    }
  }
  for (const transfer of transfers) {
    if (!walletIds.has(transfer.fromWalletId) || !walletIds.has(transfer.toWalletId)) {
      return { error: "A transfer points at a wallet that is not in the file." };
    }
  }
  const repaired = repairTransferTransactions(
    transactions,
    transfers,
    (id) => wallets.find((wallet) => wallet.id === id)?.name ?? "",
  );
  const checkedTransactions = repaired.transactions;
  for (const transfer of transfers) {
    const legs = checkedTransactions.filter((tx) => tx.transferId === transfer.id);
    const outgoing = legs.find((tx) => tx.type === "expense" && tx.walletId === transfer.fromWalletId);
    const incoming = legs.find((tx) => tx.type === "income" && tx.walletId === transfer.toWalletId);
    if (!outgoing || !incoming || outgoing.amount !== transfer.amount || incoming.amount !== transfer.amount) {
      return { error: `Transfer on ${transfer.date} is missing a matching outgoing or incoming transaction.` };
    }
  }

  const budgetRaw = parsed.budget;
  if (!money(budgetRaw.monthlyBudget) || !isRecord(budgetRaw.categoryLimits)) {
    return { error: "The budget total or category limits are invalid." };
  }
  const goals = Array.isArray(budgetRaw.goals) ? budgetRaw.goals : null;
  const autocuts = Array.isArray(budgetRaw.autocuts) ? budgetRaw.autocuts : null;
  if (!goals || !autocuts) return { error: "The backup is missing savings goals or AutoCuts." };
  for (const goal of goals) {
    if (!isRecord(goal) || !text(goal.id) || !text(goal.name) || !money(goal.targetAmount) || !money(goal.savedAmount)) {
      return { error: "A savings goal is incomplete." };
    }
    if (!Array.isArray(goal.contributions)) return { error: `Goal ${text(goal.name)} has no contribution list.` };
  }
  for (const cut of autocuts) {
    if (!isRecord(cut) || !text(cut.id) || !text(cut.title) || !money(cut.amount)) {
      return { error: "An AutoCut is incomplete." };
    }
    if (cut.frequency !== "monthly" && cut.frequency !== "annually") {
      return { error: `AutoCut ${text(cut.title)} has an unknown schedule.` };
    }
    if (cut.status !== "active" && cut.status !== "paused") {
      return { error: `AutoCut ${text(cut.title)} has an unknown status.` };
    }
  }

  const duplicate =
    uniqueIds(wallets, "wallets") ||
    uniqueIds(transfers, "transfers") ||
    uniqueIds(goals as { id: string }[], "goals") ||
    uniqueIds(autocuts as { id: string }[], "AutoCuts");
  if (duplicate) return { error: duplicate };

  const settings = readSettings(parsed.settings);
  const profile = readProfile(parsed.profile);

  return {
    backup: {
      app: "ExpenseTracker",
      appVersion: text(parsed.appVersion),
      exportedAt: text(parsed.exportedAt),
      transactions: checkedTransactions,
      wallets,
      transfers,
      budget: {
        monthlyBudget: budgetRaw.monthlyBudget as number,
        categoryLimits: budgetRaw.categoryLimits as Record<string, number>,
        monthPlans: isRecord(budgetRaw.monthPlans)
          ? (budgetRaw.monthPlans as BackupBudget["monthPlans"])
          : {},
        goals: goals as BackupBudget["goals"],
        autocuts: autocuts as BackupBudget["autocuts"],
      },
      settings,
      ...(profile ? { profile } : {}),
    },
  };
}

export function snapshotBackup(input: {
  appVersion: string;
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  transfers: TransferRecord[];
  budget: BackupBudget;
  settings: BackupSettings;
  profile: BackupProfile;
}): BackupData {
  return {
    app: "ExpenseTracker",
    appVersion: input.appVersion,
    exportedAt: new Date().toISOString(),
    transactions: input.transactions,
    wallets: input.wallets,
    transfers: input.transfers,
    budget: input.budget,
    settings: input.settings,
    profile: input.profile,
  };
}

function readSettings(value: unknown): BackupSettings {
  const settings: BackupSettings = { currency: "AUD" };
  if (!isRecord(value)) return settings;
  if (isCurrencyCode(value.currency)) settings.currency = value.currency;
  if (value.themePreference === "light" || value.themePreference === "dark") {
    settings.themePreference = value.themePreference;
  }
  if (typeof value.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(value.accent)) {
    settings.accent = value.accent;
  }
  if (value.dateFormat === "DMY" || value.dateFormat === "MDY" || value.dateFormat === "ISO") {
    settings.dateFormat = value.dateFormat;
  }
  if (value.decimals === "auto" || value.decimals === "always" || value.decimals === "never") {
    settings.decimals = value.decimals;
  }
  if (typeof value.groupDigits === "boolean") settings.groupDigits = value.groupDigits;
  return settings;
}

function readProfile(value: unknown): BackupProfile | undefined {
  if (!isRecord(value)) return undefined;
  const type = value.defaultTransactionType === "income" ? "income" : "expense";
  return {
    name: text(value.name),
    displayName: text(value.displayName),
    email: text(value.email),
    phone: text(value.phone),
    city: text(value.city),
    hideBalances: value.hideBalances === true,
    defaultTransactionType: type,
  };
}

function addNew<T extends { id: string }>(current: T[], incoming: T[]) {
  const ids = new Set(current.map((item) => item.id));
  const added = incoming.filter((item) => !ids.has(item.id));
  return { next: [...current, ...added], skipped: incoming.length - added.length };
}

/** A repeated id is a second transaction, not an update. Migration replaces the blank id. */
function addTransactionRows(current: TransactionRecord[], incoming: TransactionRecord[]) {
  const seen = new Set(current.map((item) => item.id));
  const copies = new Map<string, number>();
  for (const item of incoming) copies.set(item.id, (copies.get(item.id) ?? 0) + 1);
  const used = new Map<string, number>();
  const next = [...current];
  let skipped = 0;
  for (const item of incoming) {
    const n = (used.get(item.id) ?? 0) + 1;
    used.set(item.id, n);
    if (!seen.has(item.id)) {
      seen.add(item.id);
      next.push(item);
    } else if (n > 1 && (copies.get(item.id) ?? 0) > 1) {
      next.push({ ...item, id: "" });
    } else {
      skipped += 1;
    }
  }
  return { next, skipped };
}

export function mergeBackup(current: BackupData, incoming: BackupData) {
  const transactions = addTransactionRows(current.transactions, incoming.transactions);
  const wallets = addNew(current.wallets, incoming.wallets);
  const transfers = addNew(current.transfers, incoming.transfers);
  const goals = addNew(current.budget.goals, incoming.budget.goals);
  const autocuts = addNew(current.budget.autocuts, incoming.budget.autocuts);
  const categoryLimits = { ...incoming.budget.categoryLimits };
  for (const [name, amount] of Object.entries(current.budget.categoryLimits)) {
    if (amount > 0) categoryLimits[name] = amount;
  }
  return {
    backup: {
      ...incoming,
      transactions: transactions.next,
      wallets: wallets.next,
      transfers: transfers.next,
      settings: current.settings.currency ? current.settings : incoming.settings,
      budget: {
        monthlyBudget: current.budget.monthlyBudget > 0 ? current.budget.monthlyBudget : incoming.budget.monthlyBudget,
        categoryLimits,
        monthPlans: { ...incoming.budget.monthPlans, ...current.budget.monthPlans },
        goals: goals.next,
        autocuts: autocuts.next,
      },
    } satisfies BackupData,
    skipped:
      transactions.skipped + wallets.skipped + transfers.skipped + goals.skipped + autocuts.skipped,
  };
}
