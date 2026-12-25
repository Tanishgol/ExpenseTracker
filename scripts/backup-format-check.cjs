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
const {
  backupsToRemove,
  automaticBackupName,
  stampedBackupName,
  backupDue,
  nextBackupAt,
  BACKUP_INTERVAL_MS,
} = require(path.join(root, "src/utils/backup-files.ts"));
const {
  isPreviewId,
  isPreviewProfileIdentity,
  isPreviewTransaction,
  isSampleId,
  isUntouchedPreviewBudget,
  isUntouchedSampleBudget,
} = require(path.join(root, "src/services/storage/legacy-sample.ts"));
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
if (parsed.backup.profile) throw new Error("old backup invented a profile");
const richer = parseBackup(JSON.stringify({
  ...backup,
  settings: { currency: "AUD", dateFormat: "MDY", groupDigits: false, themePreference: "dark" },
  profile: {
    name: "Ada",
    displayName: "Ada",
    email: "a@b.c",
    phone: "",
    city: "",
    hideBalances: true,
    defaultTransactionType: "income",
  },
}));
if (richer.error) throw new Error(richer.error);
if (richer.backup.profile.name !== "Ada" || richer.backup.profile.hideBalances !== true) {
  throw new Error("profile was dropped from the backup");
}
if (richer.backup.settings.dateFormat !== "MDY" || richer.backup.settings.groupDigits !== false) {
  throw new Error("settings were dropped from the backup");
}
const now = Date.parse("2026-12-16T12:00:00");
if (!backupDue("", now)) throw new Error("a missing backup should be due");
if (backupDue(new Date(now - 60_000).toISOString(), now)) throw new Error("a fresh backup was due again");
if (!backupDue(new Date(now - BACKUP_INTERVAL_MS).toISOString(), now)) throw new Error("a 12 hour backup was skipped");
if (nextBackupAt(new Date(now).toISOString(), now).getTime() - now !== BACKUP_INTERVAL_MS) {
  throw new Error("next backup was not 12 hours later");
}
const stamp = stampedBackupName(new Date(2026, 11, 16, 12, 0));
if (stamp !== "ExpenseTracker_Backup_20261216_1200.json") throw new Error(stamp);
const laterStamp = stampedBackupName(new Date(2026, 11, 17, 0, 0));
if (laterStamp === stamp) throw new Error("12 hours later reused a backup name");
const broken = parseBackup(JSON.stringify({ ...backup, transfers: [{ ...transfer, amount: 1 }] }));
if (!broken.error) throw new Error("expected a transfer mismatch to fail");
const csv = transactionsToCsv(txs, () => "ANZ", "AUD");
if (!csv.includes("\"milk\"") && csv.includes("milk") && !csv.startsWith("\uFEFFTransaction ID")) {
  throw new Error("csv header missing");
}
if (!csv.includes("Transfer ID")) throw new Error("csv columns missing");
const merged = mergeBackup(parsed.backup, parsed.backup);
if (merged.backup.transactions.length !== txs.length) throw new Error("merge duplicated rows");
const dupTxs = [
  ...txs.filter((tx) => tx.transferId),
  { ...txs[0], id: "same", amount: 25 },
  { ...txs[0], id: "same", amount: 30 },
];
const dup = parseBackup(JSON.stringify({ ...backup, transactions: dupTxs }));
if (dup.error) throw new Error(`duplicate transaction ids should import: ${dup.error}`);
const mergedDup = mergeBackup(
  { ...parsed.backup, transactions: txs.filter((tx) => tx.transferId) },
  dup.backup,
);
const kept = mergedDup.backup.transactions.filter((tx) => tx.amount === 25 || tx.amount === 30);
if (kept.length !== 2 || kept[0].id === kept[1].id) throw new Error("merge dropped a duplicate-id transaction");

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
const names = Array.from({ length: 32 }, (_, index) =>
  automaticBackupName(`2026-03-${String(index + 1).padStart(2, "0")}`),
);
names.push("ExpenseTracker_Manual_2026-01-01_0900.json");
const remove = backupsToRemove(names);
if (remove.length !== 2) throw new Error(`expected 2 old backups to be removed, got ${remove.length}`);
if (remove.some((name) => name.includes("Manual"))) throw new Error("manual backup was selected for deletion");
if (backupsToRemove([automaticBackupName("2026-01-01")]).length !== 0) {
  throw new Error("the only backup must be kept");
}
if (!isSampleId("sample-tx-0001") || isSampleId("rent-2026")) {
  throw new Error("sample ids were not recognised");
}
const sampleLimits = {
  Food: 720, Housing: 1900, Transportation: 280, Utilities: 360, Healthcare: 180,
  Entertainment: 160, Shopping: 280, "Personal Care": 120, Education: 140, Other: 160,
};
const sampleBudget = {
  monthlyBudget: 4200,
  categoryLimits: sampleLimits,
  monthPlans: { "2026-01": { monthlyBudget: 4200, categoryLimits: sampleLimits } },
  goals: [{ id: "sample-goal-emergency" }],
  autocuts: [{ id: "sample-cut-rent" }],
};
if (!isUntouchedSampleBudget(sampleBudget)) throw new Error("untouched sample budget was kept");
if (isUntouchedSampleBudget({ ...sampleBudget, monthlyBudget: 1000, goals: [{ id: "goal-real" }] })) {
  throw new Error("a changed budget was treated as sample data");
}
if (!isPreviewId("preview-bank") || !isPreviewId("a1000000-0000-4000-8000-000000000001")) {
  throw new Error("preview ids were not recognised");
}
if (isPreviewId("rent-2026") || isPreviewTransaction({ id: "b3c1e2d0-1111-4111-8111-111111111111" })) {
  throw new Error("a user record was treated as preview data");
}
if (!isPreviewTransaction({ id: "user-tx", transferId: "preview-transfer-cash" })) {
  throw new Error("preview transfer legs were not recognised");
}
if (!isPreviewProfileIdentity({ name: "Alex Chen", email: "alex.chen@example.com" })) {
  throw new Error("preview profile was not recognised");
}
if (isPreviewProfileIdentity({ name: "Alex Chen", email: "alex@example.com" })) {
  throw new Error("a user profile was treated as preview data");
}
const previewBudget = {
  monthlyBudget: 4200,
  categoryLimits: sampleLimits,
  monthPlans: { "2026-01": { monthlyBudget: 4200, categoryLimits: sampleLimits } },
  goals: [{ id: "preview-goal-emergency" }],
  autocuts: [{ id: "preview-cut-rent" }],
};
if (!isUntouchedPreviewBudget(previewBudget)) throw new Error("untouched preview budget was kept");
if (isUntouchedPreviewBudget({ ...previewBudget, monthlyBudget: 1000, goals: [{ id: "goal-real" }] })) {
  throw new Error("a changed budget was treated as preview data");
}
console.log("backup and insights ok");
