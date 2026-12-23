import {
  WALLET_TYPES,
  type TransferRecord,
  type WalletRecord,
  type WalletType,
} from "@/types/wallet";
import { isTransfer, type TransactionRecord } from "@/types/transaction";
import { roundMoney } from "@/utils/money";

export function transferLegs(
  transfer: TransferRecord,
  fromName: string,
  toName: string,
): Omit<TransactionRecord, "id" | "createdAt">[] {
  return [
    {
      title: `Transfer from ${fromName}`,
      category: "Transfer",
      type: "expense",
      amount: transfer.amount,
      date: transfer.date,
      description: transfer.note,
      walletId: transfer.fromWalletId,
      transferId: transfer.id,
    },
    {
      title: `Transfer to ${toName}`,
      category: "Transfer",
      type: "income",
      amount: transfer.amount,
      date: transfer.date,
      description: transfer.note,
      walletId: transfer.toWalletId,
      transferId: transfer.id,
    },
  ];
}

function legMatches(
  tx: TransactionRecord,
  transfer: TransferRecord,
  side: "out" | "in",
) {
  if (tx.transferId !== transfer.id || tx.amount !== transfer.amount) return false;
  if (side === "out") return tx.type === "expense" && tx.walletId === transfer.fromWalletId;
  return tx.type === "income" && tx.walletId === transfer.toWalletId;
}

/** The transfer record is the source of truth. Only a clear reversal is rewritten. */
export function repairTransferTransactions(
  transactions: TransactionRecord[],
  transfers: TransferRecord[],
  walletName: (id: string) => string,
): { transactions: TransactionRecord[]; changed: boolean; ambiguous: string[] } {
  let next = transactions;
  let changed = false;
  const ambiguous: string[] = [];
  for (const transfer of transfers) {
    const legs = next.filter((tx) => tx.transferId === transfer.id);
    const outgoing = legs.filter((tx) => legMatches(tx, transfer, "out"));
    const incoming = legs.filter((tx) => legMatches(tx, transfer, "in"));
    if (legs.length === 2 && outgoing.length === 1 && incoming.length === 1) {
      const fromName = walletName(transfer.fromWalletId);
      const toName = walletName(transfer.toWalletId);
      const outTitle = fromName ? `Transfer from ${fromName}` : outgoing[0].title;
      const inTitle = toName ? `Transfer to ${toName}` : incoming[0].title;
      if (outgoing[0].title === outTitle && incoming[0].title === inTitle) continue;
      next = next.map((tx) => {
        if (tx.id === outgoing[0].id) return { ...tx, title: outTitle };
        if (tx.id === incoming[0].id) return { ...tx, title: inTitle };
        return tx;
      });
      changed = true;
      continue;
    }

    const swappedOut = legs.filter(
      (tx) =>
        tx.amount === transfer.amount &&
        tx.type === "expense" &&
        tx.walletId === transfer.toWalletId,
    );
    const swappedIn = legs.filter(
      (tx) =>
        tx.amount === transfer.amount &&
        tx.type === "income" &&
        tx.walletId === transfer.fromWalletId,
    );
    if (legs.length !== 2 || swappedOut.length !== 1 || swappedIn.length !== 1) {
      ambiguous.push(transfer.id);
      continue;
    }
    const fromName = walletName(transfer.fromWalletId) || "wallet";
    const toName = walletName(transfer.toWalletId) || "wallet";
    next = next.map((tx) => {
      if (tx.id === swappedOut[0].id) {
        return {
          ...tx,
          title: `Transfer from ${fromName}`,
          type: "expense",
          walletId: transfer.fromWalletId,
        };
      }
      if (tx.id === swappedIn[0].id) {
        return {
          ...tx,
          title: `Transfer to ${toName}`,
          type: "income",
          walletId: transfer.toWalletId,
        };
      }
      return tx;
    });
    changed = true;
  }
  return { transactions: next, changed, ambiguous };
}

export function walletTypeLabel(wallet: {
  type: WalletType;
  customType?: string;
}): string {
  if (wallet.type === "other" && wallet.customType?.trim()) {
    return wallet.customType.trim();
  }
  return WALLET_TYPES.find((item) => item.id === wallet.type)?.label ?? "Wallet";
}

export function walletSubtitle(wallet: WalletRecord): string {
  const extra = wallet.nickname.trim()
    ? wallet.nickname.trim()
    : wallet.lastFour
      ? `•••• ${wallet.lastFour}`
      : "";
  return [walletTypeLabel(wallet), extra].filter(Boolean).join(" · ");
}

export function walletActivity(
  walletId: string,
  transactions: TransactionRecord[],
  transfers: TransferRecord[],
) {
  let added = 0;
  let spent = 0;
  for (const tx of transactions) {
    if (tx.walletId !== walletId || isTransfer(tx)) continue;
    if (tx.type === "income") added += tx.amount;
    else spent += tx.amount;
  }
  let transferredIn = 0;
  let transferredOut = 0;
  for (const transfer of transfers) {
    if (transfer.toWalletId === walletId) transferredIn += transfer.amount;
    if (transfer.fromWalletId === walletId) transferredOut += transfer.amount;
  }
  return {
    added: roundMoney(added),
    spent: roundMoney(spent),
    transferredIn: roundMoney(transferredIn),
    transferredOut: roundMoney(transferredOut),
  };
}

export function walletBalance(
  wallet: WalletRecord,
  transactions: TransactionRecord[],
  transfers: TransferRecord[],
): number {
  const activity = walletActivity(wallet.id, transactions, transfers);
  return roundMoney(
    wallet.initialBalance +
      activity.added +
      activity.transferredIn -
      activity.spent -
      activity.transferredOut,
  );
}

export function walletHasHistory(
  walletId: string,
  transactions: TransactionRecord[],
  transfers: TransferRecord[],
): boolean {
  return (
    transactions.some((tx) => tx.walletId === walletId) ||
    transfers.some(
      (transfer) =>
        transfer.fromWalletId === walletId || transfer.toWalletId === walletId,
    )
  );
}

export function defaultWalletId(wallets: WalletRecord[]): string {
  const active = wallets.filter((wallet) => !wallet.archived);
  return active.find((wallet) => wallet.isDefault)?.id ?? active[0]?.id ?? "";
}

export function summarizeWallets(
  wallets: WalletRecord[],
  transactions: TransactionRecord[],
  transfers: TransferRecord[],
) {
  const active = wallets.filter((wallet) => !wallet.archived);
  const balanceOf = (wallet: WalletRecord) =>
    walletBalance(wallet, transactions, transfers);
  const sumType = (types: WalletType[]) =>
    roundMoney(
      active
        .filter((wallet) => types.includes(wallet.type))
        .reduce((sum, wallet) => sum + balanceOf(wallet), 0),
    );
  return {
    total: roundMoney(active.reduce((sum, wallet) => sum + balanceOf(wallet), 0)),
    cash: sumType(["cash"]),
    bank: sumType(["bank", "savings"]),
    cards: sumType(["credit", "debit"]),
    activeCount: active.length,
  };
}
