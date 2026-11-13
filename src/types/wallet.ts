import type { CurrencyCode } from "@/utils/currency";

export const WALLET_TYPES = [
  { id: "cash", label: "Cash Wallet" },
  { id: "bank", label: "Bank Account" },
  { id: "credit", label: "Credit Card" },
  { id: "debit", label: "Debit Card" },
  { id: "savings", label: "Savings Account" },
  { id: "other", label: "Other" },
] as const;

export type WalletType = (typeof WALLET_TYPES)[number]["id"];

export const WALLET_COLOR_CHOICES = [
  "#22c55e",
  "#60a5fa",
  "#8b5cf6",
  "#f59e0b",
  "#f97316",
  "#ef4444",
] as const;

export type WalletRecord = {
  id: string;
  name: string;
  type: WalletType;
  customType: string;
  initialBalance: number;
  currency: CurrencyCode;
  description: string;
  color: string;
  nickname: string;
  lastFour: string;
  createdAt: string;
  archived: boolean;
  isDefault: boolean;
};

export type WalletDraft = {
  name: string;
  type: WalletType;
  customType: string;
  initialBalance: number;
  currency: CurrencyCode;
  description: string;
  color: string;
  nickname: string;
  lastFour: string;
};

export type TransferRecord = {
  id: string;
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
};
