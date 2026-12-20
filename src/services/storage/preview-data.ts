import { EXPENSE_CATEGORIES } from "@/constants/categories";
import type { AutoCut, SavingGoal } from "@/store/budget";
import type { TransactionRecord } from "@/types/transaction";
import type { TransferRecord, WalletRecord } from "@/types/wallet";
import { shiftMonthKey, todayISO } from "@/utils/dates";
import { dueOccurrences } from "@/utils/recurring";

const CASH = "preview-cash";
const BANK = "preview-bank";
const CARD = "preview-card";
const SAVINGS = "preview-savings";

let txSeq = 0;
let refSeq = 0;

function txId() {
  txSeq += 1;
  return `a1000000-0000-4000-8000-${String(txSeq).padStart(12, "0")}`;
}

function reference(prefix: "EX" | "IN" | "TR", code: string) {
  refSeq += 1;
  return `${prefix}-${code}-${String(10000000 + refSeq)}`;
}

function dayInMonth(monthKey: string, day: number) {
  const [year, month] = monthKey.split("-").map(Number);
  const last = new Date(year, month, 0).getDate();
  return `${monthKey}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

function onOrBefore(date: string, today: string) {
  return date <= today;
}

function limits(overrides: Record<string, number>) {
  return Object.fromEntries(EXPENSE_CATEGORIES.map((name) => [name, overrides[name] ?? 0]));
}

function wallet(
  id: string,
  name: string,
  type: WalletRecord["type"],
  initialBalance: number,
  extra: Partial<WalletRecord>,
): WalletRecord {
  return {
    id,
    name,
    type,
    customType: "",
    initialBalance,
    currency: "AUD",
    description: "",
    color: "#22c55e",
    nickname: "",
    lastFour: "",
    createdAt: "2026-09-01T09:00:00.000Z",
    archived: false,
    isDefault: false,
    ...extra,
  };
}

function tx(
  partial: Omit<TransactionRecord, "id" | "createdAt" | "reference"> & { code: string },
): TransactionRecord {
  const { code, ...rest } = partial;
  const prefix = rest.transferId ? "TR" : rest.type === "income" ? "IN" : "EX";
  return {
    ...rest,
    id: txId(),
    reference: reference(prefix, code),
    createdAt: `${rest.date}T12:00:00.000Z`,
  };
}

export type PreviewData = {
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  transfers: TransferRecord[];
  budget: {
    monthlyBudget: number;
    categoryLimits: Record<string, number>;
    monthPlans: Record<string, { monthlyBudget: number; categoryLimits: Record<string, number> }>;
    goals: SavingGoal[];
    autocuts: AutoCut[];
  };
  profile: {
    name: string;
    displayName: string;
    email: string;
    phone: string;
    city: string;
  };
};

export function buildPreviewData(today = todayISO()): PreviewData {
  txSeq = 0;
  refSeq = 0;
  const month = today.slice(0, 7);
  const months = [shiftMonthKey(month, -2), shiftMonthKey(month, -1), month];
  const planLimits = limits({
    Food: 720,
    Housing: 1900,
    Transportation: 280,
    Utilities: 360,
    Healthcare: 180,
    Entertainment: 160,
    Shopping: 280,
    "Personal Care": 120,
    Education: 140,
    Other: 160,
  });
  const plan = { monthlyBudget: 4200, categoryLimits: planLimits };
  const monthPlans = Object.fromEntries(months.map((key) => [key, plan]));

  const autocuts: AutoCut[] = [
    {
      id: "preview-cut-rent",
      title: "Rent",
      category: "Housing",
      amount: 1850,
      frequency: "monthly",
      startDate: dayInMonth(months[0], 1),
      description: "Apartment rent",
      status: "active",
    },
    {
      id: "preview-cut-netflix",
      title: "Netflix",
      category: "Entertainment",
      amount: 18.99,
      frequency: "monthly",
      startDate: dayInMonth(months[0], 8),
      description: "Streaming",
      status: "active",
    },
    {
      id: "preview-cut-gym",
      title: "Gym",
      category: "Personal Care",
      amount: 49,
      frequency: "monthly",
      startDate: dayInMonth(months[0], 5),
      description: "Paused while travelling",
      status: "paused",
    },
  ];

  const transactions: TransactionRecord[] = [];
  const push = (row: Omit<TransactionRecord, "id" | "createdAt" | "reference"> & { code: string }) => {
    if (onOrBefore(row.date, today)) transactions.push(tx(row));
  };

  for (const month of months) {
    push({
      title: "Monthly salary",
      category: "Salary",
      type: "income",
      amount: 6200,
      date: dayInMonth(month, 15),
      description: "Pay from Northwind",
      paymentMethod: "Bank",
      walletId: BANK,
      code: "SL",
    });
    push({
      title: "Weekend groceries",
      category: "Food",
      type: "expense",
      amount: 86.4,
      date: dayInMonth(month, 3),
      description: "Coles",
      paymentMethod: "Card",
      walletId: CARD,
      code: "FD",
    });
    push({
      title: "Fish N Chips",
      category: "Food",
      type: "expense",
      amount: 14.5,
      date: dayInMonth(month, 12),
      description: "Large Fries",
      paymentMethod: "Cash",
      walletId: CASH,
      code: "FD",
    });
    push({
      title: "Fish N Chips",
      category: "Food",
      type: "expense",
      amount: 4.5,
      date: dayInMonth(month, 12),
      description: "Coca-Cola",
      paymentMethod: "Card",
      walletId: CARD,
      code: "FD",
    });
    push({
      title: "Opal card",
      category: "Transportation",
      type: "expense",
      amount: 42,
      date: dayInMonth(month, 6),
      description: "Weekly top-up",
      paymentMethod: "Card",
      walletId: CARD,
      code: "TN",
    });
    push({
      title: "Electricity",
      category: "Utilities",
      type: "expense",
      amount: 128.3,
      date: dayInMonth(month, 9),
      description: "Origin Energy",
      paymentMethod: "Bank",
      walletId: BANK,
      code: "UT",
    });
    push({
      title: "Pharmacy",
      category: "Healthcare",
      type: "expense",
      amount: 24.8,
      date: dayInMonth(month, 11),
      description: "Chemist Warehouse",
      paymentMethod: "Card",
      walletId: CARD,
      code: "HC",
    });
    push({
      title: "Uniqlo",
      category: "Shopping",
      type: "expense",
      amount: 79,
      date: dayInMonth(month, 18),
      description: "Winter jacket",
      paymentMethod: "Card",
      walletId: CARD,
      code: "SH",
    });
    push({
      title: "Evening class",
      category: "Education",
      type: "expense",
      amount: 65,
      date: dayInMonth(month, 20),
      description: "Pottery studio",
      paymentMethod: "Bank",
      walletId: BANK,
      code: "ED",
    });
    push({
      title: "Freelance invoice",
      category: "Freelance",
      type: "income",
      amount: 480,
      date: dayInMonth(month, 22),
      description: "Logo revisions",
      paymentMethod: "Bank",
      walletId: BANK,
      code: "FR",
    });
  }

  for (const cut of autocuts) {
    if (cut.status !== "active") continue;
    for (const occurrenceDate of dueOccurrences(cut.startDate, cut.frequency, today)) {
      push({
        title: cut.title,
        category: cut.category,
        type: "expense",
        amount: cut.amount,
        date: occurrenceDate,
        description: cut.description,
        paymentMethod: "Bank",
        walletId: BANK,
        recurringId: cut.id,
        occurrenceDate,
        code: cut.category === "Housing" ? "HO" : "EN",
      });
    }
  }

  const transferDate = dayInMonth(month, 10);
  const transferId = "preview-transfer-cash";
  if (onOrBefore(transferDate, today)) {
    transactions.push(
      tx({
        title: "Transfer to Cash",
        category: "Transfer",
        type: "expense",
        amount: 200,
        date: transferDate,
        description: "Weekend cash",
        walletId: BANK,
        transferId,
        code: "WL",
      }),
      tx({
        title: "Transfer from Everyday",
        category: "Transfer",
        type: "income",
        amount: 200,
        date: transferDate,
        description: "Weekend cash",
        walletId: CASH,
        transferId,
        code: "WL",
      }),
    );
  }

  const goals: SavingGoal[] = [
    {
      id: "preview-goal-emergency",
      name: "Emergency fund",
      targetAmount: 6000,
      savedAmount: 2400,
      targetDate: `${shiftMonthKey(month, 8)}-01`,
      description: "Three months of rent and bills",
      contributions: [
        { id: "preview-goal-emergency-1", amount: 1400, date: dayInMonth(months[0], 16), note: "October" },
        { id: "preview-goal-emergency-2", amount: 1000, date: dayInMonth(months[1], 16), note: "November" },
      ],
    },
    {
      id: "preview-goal-holiday",
      name: "Japan trip",
      targetAmount: 3500,
      savedAmount: 900,
      targetDate: `${shiftMonthKey(month, 5)}-15`,
      description: "Flights and a week in Kyoto",
      contributions: [{ id: "preview-goal-holiday-1", amount: 900, date: dayInMonth(months[1], 20) }],
    },
  ];

  return {
    transactions,
    wallets: [
      wallet(BANK, "Everyday", "bank", 4200, {
        description: "Salary account",
        color: "#60a5fa",
        lastFour: "4412",
        isDefault: true,
      }),
      wallet(CASH, "Cash", "cash", 180, { color: "#22c55e", nickname: "Wallet" }),
      wallet(CARD, "Visa", "debit", 960, { color: "#8b5cf6", lastFour: "2291" }),
      wallet(SAVINGS, "Old savings", "savings", 1500, {
        color: "#f59e0b",
        archived: true,
        description: "Closed after the move",
      }),
    ],
    transfers: onOrBefore(transferDate, today)
      ? [
          {
            id: transferId,
            fromWalletId: BANK,
            toWalletId: CASH,
            amount: 200,
            date: transferDate,
            note: "Weekend cash",
            createdAt: `${transferDate}T12:00:00.000Z`,
          },
        ]
      : [],
    budget: {
      monthlyBudget: 4200,
      categoryLimits: planLimits,
      monthPlans,
      goals,
      autocuts,
    },
    profile: {
      name: "Alex Chen",
      displayName: "Alex",
      email: "alex.chen@example.com",
      phone: "0412 555 018",
      city: "Melbourne",
    },
  };
}
