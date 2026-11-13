import {
  WALLET_TYPES,
  type TransferRecord,
  type WalletRecord,
  type WalletType,
} from "@/types/wallet";
import { isTransfer, type TransactionRecord } from "@/types/transaction";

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

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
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
