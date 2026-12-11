import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/categories";
import type { TransactionRecord } from "@/types/transaction";
import type { TransferRecord, WalletRecord } from "@/types/wallet";
import { lastDayOfMonth } from "@/utils/dates";
import { roundMoney } from "@/utils/money";
import { dueOccurrences, type RecurringFrequency } from "@/utils/recurring";
import { summarize } from "@/utils/report";
import { walletBalance } from "@/utils/wallets";

const YEAR_END = "2026-12-31";

export const SAMPLE_WALLET = {
  everyday: "sample-wallet-everyday",
  cash: "sample-wallet-cash",
  saver: "sample-wallet-saver",
  debit: "sample-wallet-debit",
  credit: "sample-wallet-credit",
  holiday: "sample-wallet-holiday",
  offset: "sample-wallet-offset",
  other: "sample-wallet-other",
} as const;

const MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function money(rand: () => number, min: number, max: number) {
  return roundMoney(min + rand() * (max - min));
}

function dateInMonth(month: string, day: number) {
  const last = Number(lastDayOfMonth(month).slice(8));
  return `${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

function limits(partial: Record<string, number>): Record<string, number> {
  return {
    ...Object.fromEntries(EXPENSE_CATEGORIES.map((name) => [name, 0])),
    ...partial,
  };
}

const BUDGET_LIMITS = limits({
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

type Cut = {
  id: string;
  title: string;
  category: string;
  amount: number;
  frequency: RecurringFrequency;
  startDate: string;
  description: string;
  status: "active" | "paused";
  walletId: string;
};

const CUTS: Cut[] = [
  cut("rent", "Sample Rent", "Housing", 1860, "monthly", "2026-01-03", SAMPLE_WALLET.everyday, "active"),
  cut("power", "Sample Electricity", "Utilities", 148, "monthly", "2026-01-12", SAMPLE_WALLET.everyday, "active"),
  cut("internet", "Sample Internet", "Utilities", 89, "monthly", "2026-01-08", SAMPLE_WALLET.everyday, "active"),
  cut("phone", "Sample Phone plan", "Utilities", 49, "monthly", "2026-01-08", SAMPLE_WALLET.debit, "active"),
  cut("stream", "Sample Streaming", "Entertainment", 18.99, "monthly", "2026-01-15", SAMPLE_WALLET.credit, "active"),
  cut("gym", "Sample Gym", "Personal Care", 62, "monthly", "2026-01-20", SAMPLE_WALLET.debit, "paused"),
  cut("cloud", "Sample Cloud storage", "Other", 14.99, "monthly", "2026-01-06", SAMPLE_WALLET.credit, "active"),
  cut("cover", "Sample Health cover", "Healthcare", 132, "monthly", "2026-01-10", SAMPLE_WALLET.everyday, "active"),
  cut("transit", "Sample Transit pass", "Transportation", 156, "monthly", "2026-01-01", SAMPLE_WALLET.debit, "active"),
  cut("domain", "Sample Domain renewal", "Education", 49, "annually", "2026-02-14", SAMPLE_WALLET.credit, "active"),
];

function cut(
  id: string,
  title: string,
  category: string,
  amount: number,
  frequency: RecurringFrequency,
  startDate: string,
  walletId: string,
  status: "active" | "paused",
): Cut {
  return {
    id: `sample-cut-${id}`,
    title,
    category,
    amount,
    frequency,
    startDate,
    description: "Sample AutoCut for the 2026 preview. Safe to remove.",
    status,
    walletId,
  };
}

function buildDataset() {
  const rand = random(2026);
  const transactions: TransactionRecord[] = [];
  const transfers: TransferRecord[] = [];
  let sequence = 0;

  const add = (
    title: string,
    category: string,
    type: TransactionRecord["type"],
    amount: number,
    date: string,
    walletId: string,
    paymentMethod: string,
    extra?: Partial<TransactionRecord>,
  ) => {
    sequence += 1;
    transactions.push({
      id: `sample-tx-${String(sequence).padStart(4, "0")}`,
      title,
      category,
      type,
      amount: roundMoney(amount),
      date,
      description: "Sample record for the 2026 preview. Safe to remove.",
      paymentMethod,
      walletId,
      createdAt: `${date}T09:00:00.000Z`,
      ...extra,
    });
  };

  for (const item of CUTS) {
    for (const occurrenceDate of dueOccurrences(item.startDate, item.frequency, YEAR_END)) {
      if (!occurrenceDate.startsWith("2026-")) continue;
      add(item.title, item.category, "expense", item.amount, occurrenceDate, item.walletId, pay(item.walletId), {
        recurringId: item.id,
        occurrenceDate,
        description: item.description,
      });
    }
  }

  for (const month of MONTHS) {
    add("Sample Salary", "Salary", "income", 6240, dateInMonth(month, 1), SAMPLE_WALLET.everyday, "Bank");
    add("Sample Freelance invoice", "Freelance", "income", money(rand, 420, 980), dateInMonth(month, 18), SAMPLE_WALLET.offset, "Bank");
    if (month.endsWith("03") || month.endsWith("06") || month.endsWith("09") || month.endsWith("12")) {
      add("Sample Savings interest", "Investments", "income", money(rand, 18, 46), dateInMonth(month, 28), SAMPLE_WALLET.saver, "Bank");
    }
    repeat(8, (index) =>
      add(index % 2 === 0 ? "Sample Groceries" : "Sample Lunch", "Food", "expense", money(rand, 12, 96), dateInMonth(month, 2 + index * 3), index % 2 === 0 ? SAMPLE_WALLET.debit : SAMPLE_WALLET.cash, index % 2 === 0 ? "Card" : "Cash"),
    );
    repeat(4, (index) =>
      add("Sample Coffee", "Food", "expense", money(rand, 4.5, 8.5), dateInMonth(month, 4 + index * 6), SAMPLE_WALLET.cash, "Cash"),
    );
    repeat(3, (index) =>
      add(index === 0 ? "Sample Rideshare" : "Sample Fuel", "Transportation", "expense", money(rand, 14, 68), dateInMonth(month, 5 + index * 7), SAMPLE_WALLET.debit, "Card"),
    );
    repeat(2, (index) =>
      add(index === 0 ? "Sample Clothes" : "Sample Household goods", "Shopping", "expense", money(rand, 24, 140), dateInMonth(month, 9 + index * 8), SAMPLE_WALLET.credit, "Card"),
    );
    repeat(2, (index) =>
      add(index === 0 ? "Sample Takeaway" : "Sample Weekend shop", "Food", "expense", money(rand, 18, 64), dateInMonth(month, 7 + index * 10), SAMPLE_WALLET.debit, "Card"),
    );
    add("Sample Cinema", "Entertainment", "expense", money(rand, 18, 42), dateInMonth(month, 11), SAMPLE_WALLET.credit, "Card");
    add("Sample Pharmacy", "Healthcare", "expense", money(rand, 12, 48), dateInMonth(month, 13), SAMPLE_WALLET.everyday, "Bank");
    add("Sample Haircut", "Personal Care", "expense", money(rand, 28, 55), dateInMonth(month, 16), SAMPLE_WALLET.debit, "Card");
    add("Sample Course material", "Education", "expense", money(rand, 15, 70), dateInMonth(month, 21), SAMPLE_WALLET.offset, "Bank");
    add("Sample Misc expense", "Other", "expense", money(rand, 8, 40), dateInMonth(month, 24), SAMPLE_WALLET.other, "Card");
    move(month, "cash", SAMPLE_WALLET.everyday, SAMPLE_WALLET.cash, 180);
    move(month, "debit", SAMPLE_WALLET.everyday, SAMPLE_WALLET.debit, 450);
    move(month, "holiday", SAMPLE_WALLET.everyday, SAMPLE_WALLET.holiday, 200);
  }

  add("Sample Side project", "Business", "income", 1500, "2026-04-22", SAMPLE_WALLET.offset, "Bank");
  add("Sample Room contribution", "Rental Income", "income", 650, "2026-06-02", SAMPLE_WALLET.everyday, "Bank");
  add("Sample Birthday gift", "Gifts", "income", 150, "2026-08-19", SAMPLE_WALLET.cash, "Cash");
  add("Sample Tax refund", "Other Income", "income", 860, "2026-09-14", SAMPLE_WALLET.everyday, "Bank");
  add("Sample Weekend market", "Business", "income", 220, "2026-11-07", SAMPLE_WALLET.cash, "Cash");

  function move(month: string, name: string, fromWalletId: string, toWalletId: string, amount: number) {
    const date = dateInMonth(month, 5);
    const id = `sample-transfer-${month}-${name}`;
    const createdAt = `${date}T10:00:00.000Z`;
    transfers.push({
      id,
      fromWalletId,
      toWalletId,
      amount,
      date,
      note: "Sample transfer for the 2026 preview. Safe to remove.",
      createdAt,
    });
    add(`Sample Transfer to ${name}`, "Transfer", "expense", amount, date, fromWalletId, "Bank", { transferId: id });
    add(`Sample Transfer from everyday`, "Transfer", "income", amount, date, toWalletId, "Bank", { transferId: id });
  }

  return { transactions, transfers };
}

function repeat(count: number, visit: (index: number) => void) {
  for (let index = 0; index < count; index += 1) visit(index);
}

function pay(walletId: string) {
  if (walletId === SAMPLE_WALLET.cash) return "Cash";
  if (walletId === SAMPLE_WALLET.credit || walletId === SAMPLE_WALLET.debit) return "Card";
  return "Bank";
}

let cached: ReturnType<typeof buildDataset> | null = null;

function dataset() {
  if (!cached) cached = buildDataset();
  return cached;
}

export function sampleTransactions(): TransactionRecord[] {
  return dataset().transactions;
}

export function sampleWallets(): { wallets: WalletRecord[]; transfers: TransferRecord[] } {
  const createdAt = "2026-01-01T08:00:00.000Z";
  const wallet = (
    id: string,
    name: string,
    type: WalletRecord["type"],
    initialBalance: number,
    color: string,
    lastFour: string,
    isDefault: boolean,
    customType = "",
    description: string,
  ): WalletRecord => ({
    id,
    name,
    type,
    customType,
    initialBalance,
    currency: "AUD",
    description,
    color,
    nickname: "",
    lastFour,
    createdAt,
    archived: false,
    isDefault,
  });
  return {
    wallets: [
      wallet(SAMPLE_WALLET.everyday, "Sample Everyday Account", "bank", 12000, "#60a5fa", "4821", true, "", "Sample main bank account for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.cash, "Sample Cash", "cash", 1200, "#22c55e", "", false, "", "Sample cash wallet for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.saver, "Sample Saver", "savings", 8000, "#8b5cf6", "1190", false, "", "Sample savings account for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.debit, "Sample Debit Card", "debit", 4500, "#f59e0b", "7731", false, "", "Sample debit card for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.credit, "Sample Credit Card", "credit", 0, "#f97316", "4412", false, "", "Sample credit card. Spending lowers the balance. Safe to remove."),
      wallet(SAMPLE_WALLET.holiday, "Sample Holiday Saver", "savings", 2000, "#14b8a6", "2204", false, "", "Sample holiday account for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.offset, "Sample Offset Account", "bank", 4000, "#6366f1", "9088", false, "", "Sample offset account for 2026. Safe to remove."),
      wallet(SAMPLE_WALLET.other, "Sample Super Top-up", "other", 1000, "#ef4444", "", false, "Super top-up", "Sample other wallet for 2026. Safe to remove."),
    ],
    transfers: dataset().transfers,
  };
}

function contribution(id: string, amount: number, date: string) {
  return { id: `sample-contribution-${id}`, amount, date, note: "Sample contribution" };
}

export function sampleBudget() {
  const plan = () => ({ monthlyBudget: 4200, categoryLimits: { ...BUDGET_LIMITS } });
  return {
    monthlyBudget: 4200,
    categoryLimits: { ...BUDGET_LIMITS },
    monthPlans: Object.fromEntries(MONTHS.map((month) => [month, plan()])),
    goals: [
      goal("emergency", "Sample Emergency fund", 10000, "2026-12-01", "Cash buffer for unexpected bills.", [contribution("e1", 2000, "2026-01-20"), contribution("e2", 2500, "2026-06-20"), contribution("e3", 2000, "2026-11-20")]),
      goal("holiday", "Sample Japan trip", 4500, "2026-09-01", "Flights and two weeks away.", [contribution("h1", 2000, "2026-02-10"), contribution("h2", 2500, "2026-07-10")]),
      goal("laptop", "Sample New laptop", 2200, "2026-08-15", "Replace the work laptop.", [contribution("l1", 400, "2026-03-05"), contribution("l2", 500, "2026-06-05")]),
      goal("car", "Sample Car deposit", 8000, "2026-12-15", "Deposit toward a used car.", [contribution("c1", 1000, "2026-02-01"), contribution("c2", 1400, "2026-08-01")]),
      goal("course", "Sample Course fees", 1500, "2026-04-30", "Short course paid in full.", [contribution("u1", 1500, "2026-03-12")]),
      goal("invest", "Sample Investments", 5000, "2026-12-20", "Brokerage top-ups.", [contribution("i1", 800, "2026-01-28"), contribution("i2", 1000, "2026-07-28")]),
      goal("gift", "Sample Wedding gift", 600, "2026-05-20", "Gift for a friend's wedding.", [contribution("g1", 600, "2026-04-02")]),
      goal("phone", "Sample New phone", 1400, "2026-10-01", "Replace the current phone.", [contribution("p1", 350, "2026-05-11")]),
      goal("house", "Sample Home deposit", 20000, "2026-12-31", "Long-term deposit savings.", [contribution("d1", 2000, "2026-01-15"), contribution("d2", 2200, "2026-09-15")]),
      goal("christmas", "Sample Christmas", 800, "2026-12-10", "Gifts and travel.", [contribution("x1", 800, "2026-11-01")]),
      goal("dental", "Sample Dental work", 1200, "2026-07-30", "Planned dental treatment.", [contribution("t1", 400, "2026-04-18")]),
      goal("bike", "Sample Bike", 900, "2026-03-31", "Commuter bike, already funded.", [contribution("b1", 900, "2026-02-20")]),
      goal("move", "Sample Moving costs", 2500, "2026-11-30", "Bond and moving van.", [contribution("m1", 700, "2026-08-08")]),
      goal("show", "Sample Concert tickets", 400, "2026-06-15", "Two tickets.", [contribution("s1", 150, "2026-03-22")]),
      goal("tools", "Sample Workshop tools", 650, "2026-12-05", "Tools for home projects.", [contribution("w1", 200, "2026-10-03")]),
    ],
    autocuts: CUTS.map(({ walletId: _walletId, ...item }) => item),
  };
}

function goal(
  id: string,
  name: string,
  targetAmount: number,
  targetDate: string,
  description: string,
  contributions: { id: string; amount: number; date: string; note: string }[],
) {
  return {
    id: `sample-goal-${id}`,
    name,
    targetAmount,
    savedAmount: roundMoney(contributions.reduce((sum, item) => sum + item.amount, 0)),
    targetDate,
    description: `Sample goal for the 2026 preview. ${description} Safe to remove.`,
    contributions,
  };
}

export function auditSampleDataset(): string[] {
  const errors: string[] = [];
  const { transactions, transfers } = dataset();
  const wallets = sampleWallets().wallets;
  const budget = sampleBudget();
  const ids = new Set<string>();
  for (const tx of transactions) {
    if (ids.has(tx.id)) errors.push(`duplicate transaction ${tx.id}`);
    ids.add(tx.id);
    if (tx.date < "2026-01-01" || tx.date > YEAR_END) errors.push(`date outside 2026: ${tx.id}`);
    if (!wallets.some((wallet) => wallet.id === tx.walletId)) errors.push(`missing wallet on ${tx.id}`);
  }
  if (transactions.length < 500) errors.push(`expected 500+ transactions, got ${transactions.length}`);
  if (wallets.length !== 8) errors.push(`expected 8 wallets, got ${wallets.length}`);
  if (new Set(wallets.map((wallet) => wallet.id)).size !== 8) errors.push("wallet ids are not unique");
  if (wallets.filter((wallet) => wallet.isDefault).length !== 1) errors.push("expected one default wallet");
  if (wallets.some((wallet) => wallet.currency !== "AUD")) errors.push("a wallet is not AUD");
  if (budget.autocuts.length !== 10) errors.push(`expected 10 autocuts, got ${budget.autocuts.length}`);
  if (budget.goals.length !== 15) errors.push(`expected 15 goals, got ${budget.goals.length}`);

  for (const item of budget.autocuts) {
    const dates = dueOccurrences(item.startDate, item.frequency, YEAR_END).filter((date) => date.startsWith("2026-"));
    for (const date of dates) {
      const found = transactions.some((tx) => tx.recurringId === item.id && tx.occurrenceDate === date);
      if (!found) errors.push(`missing autocut occurrence ${item.id} ${date}`);
    }
  }

  for (const transfer of transfers) {
    const legs = transactions.filter((tx) => tx.transferId === transfer.id);
    const outgoing = legs.find((tx) => tx.type === "expense" && tx.walletId === transfer.fromWalletId);
    const incoming = legs.find((tx) => tx.type === "income" && tx.walletId === transfer.toWalletId);
    if (!outgoing || !incoming || outgoing.amount !== transfer.amount || incoming.amount !== transfer.amount) {
      errors.push(`transfer ${transfer.id} is not linked on both sides`);
    }
  }

  const totals = summarize(transactions);
  const income = roundMoney(
    transactions.filter((tx) => tx.type === "income" && !tx.transferId).reduce((sum, tx) => sum + tx.amount, 0),
  );
  const expenses = roundMoney(
    transactions.filter((tx) => tx.type === "expense" && !tx.transferId).reduce((sum, tx) => sum + tx.amount, 0),
  );
  if (roundMoney(totals.income) !== income) errors.push("income total includes transfers");
  if (roundMoney(totals.expenses) !== expenses) errors.push("expense total includes transfers");

  for (const wallet of wallets) {
    const balance = walletBalance(wallet, transactions, transfers);
    if (!Number.isFinite(balance)) errors.push(`balance is not finite for ${wallet.id}`);
    if (wallet.type !== "credit" && balance < 0) errors.push(`${wallet.name} balance is ${balance}`);
  }

  for (const name of EXPENSE_CATEGORIES) {
    if (!transactions.some((tx) => tx.type === "expense" && !tx.transferId && tx.category === name)) {
      errors.push(`missing expense category ${name}`);
    }
  }
  for (const name of INCOME_CATEGORIES) {
    if (!transactions.some((tx) => tx.type === "income" && !tx.transferId && tx.category === name)) {
      errors.push(`missing income category ${name}`);
    }
  }
  for (const month of MONTHS) {
    const monthTx = transactions.filter((tx) => tx.date.startsWith(month) && !tx.transferId);
    if (!monthTx.some((tx) => tx.type === "income") || !monthTx.some((tx) => tx.type === "expense")) {
      errors.push(`month ${month} is missing income or expenses`);
    }
  }
  for (const item of budget.goals) {
    const saved = roundMoney(item.contributions.reduce((sum, entry) => sum + entry.amount, 0));
    if (item.savedAmount !== saved) errors.push(`goal ${item.id} saved amount does not match contributions`);
    if (item.contributions.some((entry) => entry.date < "2026-01-01" || entry.date > YEAR_END)) {
      errors.push(`goal ${item.id} has a date outside 2026`);
    }
  }
  if (Object.keys(budget.monthPlans).length !== 12) errors.push("expected a budget plan for every month");
  return errors;
}
