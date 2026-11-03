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

/** List-row shape. Positive amounts are income; negative amounts are expenses. */
export type TransactionItem = {
  id?: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
};
