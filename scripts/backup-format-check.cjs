const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..").replace(/\\/g, "/");
Module._extensions[".ts"] = function (module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  module._compile(outputText.replace(/require\("@\//g, `require("${root}/src/`), filename);
};

const { parseBackup, transactionsToCsv, mergeBackup } = require(path.join(root, "src/utils/backup.ts"));
const { buildInsights, summarize, groupByCategory } = require(path.join(root, "src/utils/report.ts"));

const wallet = {
  id: "w1",
  name: "ANZ",
  type: "bank",
  customType: "",
  initialBalance: 100,
  currency: "AUD",
  description: "",
  color: "#60a5fa",
  nickname: "",
  lastFour: "1234",
  createdAt: "2026-01-01T00:00:00.000Z",
  archived: false,
  isDefault: true,
};
const other = { ...wallet, id: "w2", name: "CBA", isDefault: false };
const transfer = {
  id: "t1",
  fromWalletId: "w1",
  toWalletId: "w2",
  amount: 250,
  date: "2026-02-01",
  note: "",
  createdAt: "2026-02-01T00:00:00.000Z",
};
const txs = [
  { id: "a", title: "Groceries", category: "Food", type: "expense", amount: 40, date: "2026-01-02", description: "milk", createdAt: "2026-01-02T00:00:00.000Z", walletId: "w1" },
  { id: "b", title: "Groceries", category: "Food", type: "expense", amount: 80, date: "2026-02-02", description: "meat", createdAt: "2026-02-02T00:00:00.000Z", walletId: "w1" },
  { id: "c", title: "Pay", category: "Salary", type: "income", amount: 200, date: "2026-02-01", description: "", createdAt: "2026-02-01T00:00:00.000Z", walletId: "w1" },
  { id: "out", title: "To CBA", category: "Transfer", type: "expense", amount: 250, date: "2026-02-01", description: "", createdAt: "2026-02-01T00:00:00.000Z", walletId: "w1", transferId: "t1" },
  { id: "in", title: "From ANZ", category: "Transfer", type: "income", amount: 250, date: "2026-02-01", description: "", createdAt: "2026-02-01T00:00:00.000Z", walletId: "w2", transferId: "t1" },
];
const budget = {
  monthlyBudget: 100,
  categoryLimits: { Food: 50 },
  monthPlans: {},
  goals: [],
  autocuts: [],
};
const backup = {
  app: "ExpenseTracker",
  appVersion: "1.0.0",
  exportedAt: "2026-02-02T00:00:00.000Z",
  transactions: txs,
  wallets: [wallet, other],
  transfers: [transfer],
  budget,
  settings: { currency: "AUD" },
};
const parsed = parseBackup(JSON.stringify(backup));
if (parsed.error) throw new Error(parsed.error);
const broken = parseBackup(JSON.stringify({ ...backup, transfers: [{ ...transfer, amount: 1 }] }));
if (!broken.error) throw new Error("expected a transfer mismatch to fail");
const csv = transactionsToCsv(txs, () => "ANZ", "AUD");
if (!csv.includes("\"milk\"") && csv.includes("milk") && !csv.startsWith("\uFEFFTransaction ID")) {
  throw new Error("csv header missing");
}
if (!csv.includes("Transfer ID")) throw new Error("csv columns missing");
const merged = mergeBackup(parsed.backup, parsed.backup);
if (merged.backup.transactions.length !== txs.length) throw new Error("merge duplicated rows");

const current = summarize(txs.filter((tx) => tx.date.startsWith("2026-02") && !tx.transferId));
const previous = summarize(txs.filter((tx) => tx.date.startsWith("2026-01") && !tx.transferId));
const insights = buildInsights({
  periodLabel: "February",
  priorLabel: "January",
  current,
  previous,
  currentCategories: groupByCategory(txs.filter((tx) => tx.date.startsWith("2026-02")), "expense"),
  previousCategories: groupByCategory(txs.filter((tx) => tx.date.startsWith("2026-01")), "expense"),
  recurringExpense: 0,
  budgetLimit: 0,
  budgetSpent: null,
  format: (value) => `A$${value}`,
});
const food = insights.find((item) => item.title.includes("Food"));
if (!food || !food.detail.includes("100%")) throw new Error(`expected a calculated food change, got ${JSON.stringify(insights)}`);
if (insights.some((item) => item.detail.includes("18%"))) throw new Error("hardcoded percent leaked");
const totals = summarize(txs);
if (totals.income !== 200 || totals.expenses !== 120) throw new Error("transfers were counted");
console.log("backup and insights ok");
