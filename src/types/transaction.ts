export type TransactionType = "expense" | "income";

export type TransactionRecord = {
  id: string;
  title: string;
  category: string;
  type: TransactionType;
  amount: number;
  date: string;
  description: string;
  paymentMethod?: string;
  walletId?: string;
  transferId?: string;
  createdAt: string;
  recurringId?: string;
  occurrenceDate?: string;
  /** Human-readable id. The UUID in `id` is the real key. */
  reference?: string;
};

export function isTransfer(tx: { transferId?: string }): boolean {
  return Boolean(tx.transferId);
}

export type NewTransaction = Omit<TransactionRecord, "id" | "createdAt"> & {
  id?: string;
  createdAt?: string;
};

/** List-row shape. Positive amounts are income; negative amounts are expenses. */
export type TransactionItem = {
  id?: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
};
