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

const { parseBackup } = require(path.join(root, "src/utils/backup.ts"));
const { summarize, splitIncome } = require(path.join(root, "src/utils/report.ts"));
const {
  repairTransferTransactions,
  transferLegs,
  walletBalance,
  summarizeWallets,
} = require(path.join(root, "src/utils/wallets.ts"));

function wallet(id, name, type, initialBalance) {
  return {
    id,
    name,
    type,
    customType: "",
    initialBalance,
    currency: "AUD",
    description: "",
    color: "#60a5fa",
    nickname: "",
    lastFour: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    archived: false,
    isDefault: id === "cash-bank",
  };
}

const cashBank = wallet("cash-bank", "Cash Bank", "bank", 5255);
const physical = wallet("physical", "Physical Wallet", "cash", 200);
const transfer = {
  id: "tr-500",
  fromWalletId: cashBank.id,
  toWalletId: physical.id,
  amount: 500,
  date: "2026-12-21",
  note: "",
  createdAt: "2026-12-21T00:00:00.000Z",
};

function named(id) {
  return id === cashBank.id ? cashBank.name : physical.name;
}

const before = [cashBank, physical];
if (walletBalance(cashBank, [], []) !== 5255) throw new Error("cash bank opening");
if (walletBalance(physical, [], []) !== 200) throw new Error("physical opening");
if (summarizeWallets(before, [], []).total !== 5455) throw new Error("combined before");

const created = transferLegs(transfer, cashBank.name, physical.name).map((leg, index) => ({
  ...leg,
  id: index === 0 ? "leg-out" : "leg-in",
  createdAt: transfer.createdAt,
}));
if (created[0].walletId !== cashBank.id || created[0].type !== "expense") {
  throw new Error("source leg must be an expense on Cash Bank");
}
if (created[0].title !== "Transfer from Cash Bank") throw new Error(created[0].title);
if (created[1].walletId !== physical.id || created[1].type !== "income") {
  throw new Error("destination leg must be income on Physical Wallet");
}
if (created[1].title !== "Transfer to Physical Wallet") throw new Error(created[1].title);
if (created[0].transferId !== created[1].transferId) throw new Error("legs must share transferId");

const afterCash = walletBalance(cashBank, created, [transfer]);
const afterPhysical = walletBalance(physical, created, [transfer]);
if (afterCash !== 4755) throw new Error(`Cash Bank ${afterCash}`);
if (afterPhysical !== 700) throw new Error(`Physical Wallet ${afterPhysical}`);
if (summarizeWallets(before, created, [transfer]).total !== 5455) {
  throw new Error("combined balance changed");
}

const gift = {
  id: "gift-1",
  title: "Kashvi",
  category: "Gifts",
  type: "income",
  amount: 250,
  date: "2026-12-21",
  description: "",
  createdAt: "2026-12-21T00:00:00.000Z",
  walletId: physical.id,
};
const salary = { ...gift, id: "pay-1", title: "Pay", category: "Salary", amount: 1000 };
const spend = {
  id: "food-1",
  title: "Lunch",
  category: "Food",
  type: "expense",
  amount: 40,
  date: "2026-12-21",
  description: "",
  createdAt: "2026-12-21T00:00:00.000Z",
  walletId: cashBank.id,
};
const mixed = [...created, gift, salary, spend];
const totals = summarize(mixed);
if (totals.income !== 1250 || totals.expenses !== 40) {
  throw new Error(`transfers leaked into totals ${JSON.stringify(totals)}`);
}
const split = splitIncome(mixed);
if (split.earned !== 1000 || split.other !== 250) {
  throw new Error(`income split ${JSON.stringify(split)}`);
}

const reversed = [
  {
    ...created[0],
    id: "leg-out",
    title: "Transfer to Physical Wallet",
    type: "expense",
    walletId: physical.id,
  },
  {
    ...created[1],
    id: "leg-in",
    title: "Transfer from Cash Bank",
    type: "income",
    walletId: cashBank.id,
  },
  gift,
];
const repaired = repairTransferTransactions(reversed, [transfer], named);
if (!repaired.changed) throw new Error("reversed legs were not repaired");
if (repaired.transactions.find((tx) => tx.id === "leg-out").walletId !== cashBank.id) {
  throw new Error("repair moved the wrong id");
}
if (repaired.transactions.find((tx) => tx.id === "gift-1").category !== "Gifts") {
  throw new Error("gift was reclassified");
}
const again = repairTransferTransactions(repaired.transactions, [transfer], named);
if (again.changed) throw new Error("repair was not idempotent");

const alreadyCorrect = repairTransferTransactions(created, [transfer], named);
if (alreadyCorrect.changed) throw new Error("correct legs were rewritten");

const oldTitles = created.map((tx) => ({
  ...tx,
  title: tx.type === "expense" ? "Transfer to Physical Wallet" : "Transfer from Cash Bank",
}));
const retitled = repairTransferTransactions(oldTitles, [transfer], named);
if (!retitled.changed) throw new Error("misleading titles were kept");
if (retitled.transactions[0].walletId !== cashBank.id || retitled.transactions[0].type !== "expense") {
  throw new Error("title repair reversed a correct transfer");
}

const ambiguous = repairTransferTransactions(
  [{ ...created[0], amount: 20 }],
  [transfer],
  named,
);
if (ambiguous.changed || ambiguous.ambiguous[0] !== transfer.id) {
  throw new Error("ambiguous transfer was rewritten");
}
if (ambiguous.transactions[0].amount !== 20) throw new Error("ambiguous row was altered");

const second = {
  ...transfer,
  id: "tr-500-b",
  createdAt: "2026-12-21T01:00:00.000Z",
};
const secondLegs = transferLegs(second, cashBank.name, physical.name).map((leg, index) => ({
  ...leg,
  id: index === 0 ? "leg-out-b" : "leg-in-b",
  createdAt: second.createdAt,
}));
const twice = [...created, ...secondLegs];
if (walletBalance(cashBank, twice, [transfer, second]) !== 4255) {
  throw new Error("same amount twice did not leave both transfers");
}

const edited = { ...transfer, amount: 200 };
const editedLegs = created.map((tx, index) => ({
  ...tx,
  ...transferLegs(edited, cashBank.name, physical.name)[index],
  id: tx.id,
}));
if (editedLegs[0].id !== "leg-out" || editedLegs[1].id !== "leg-in") {
  throw new Error("edit amount changed a transaction id");
}
if (walletBalance(cashBank, editedLegs, [edited]) !== 5055) throw new Error("edit amount");
if (walletBalance(physical, editedLegs, [edited]) !== 400) throw new Error("edit dest");

const savings = wallet("savings", "Savings", "savings", 800);
function named3(id) {
  if (id === cashBank.id) return cashBank.name;
  if (id === physical.id) return physical.name;
  return savings.name;
}
const movedSource = {
  ...transfer,
  fromWalletId: savings.id,
};
const movedSourceLegs = created.map((tx, index) => ({
  ...tx,
  ...transferLegs(movedSource, savings.name, physical.name)[index],
  id: tx.id,
}));
if (movedSourceLegs[0].walletId !== savings.id || movedSourceLegs[0].type !== "expense") {
  throw new Error("edit source wallet left the expense on the old wallet");
}
if (walletBalance(cashBank, movedSourceLegs, [movedSource]) !== 5255) {
  throw new Error("edit source did not restore Cash Bank");
}
if (walletBalance(savings, movedSourceLegs, [movedSource]) !== 300) {
  throw new Error("edit source did not debit Savings");
}
if (walletBalance(physical, movedSourceLegs, [movedSource]) !== 700) {
  throw new Error("edit source changed the destination balance");
}

const movedDest = {
  ...transfer,
  toWalletId: savings.id,
};
const movedDestLegs = created.map((tx, index) => ({
  ...tx,
  ...transferLegs(movedDest, cashBank.name, savings.name)[index],
  id: tx.id,
}));
if (movedDestLegs[1].walletId !== savings.id || movedDestLegs[1].type !== "income") {
  throw new Error("edit destination wallet left the income on the old wallet");
}
if (walletBalance(physical, movedDestLegs, [movedDest]) !== 200) {
  throw new Error("edit destination did not restore Physical Wallet");
}
if (walletBalance(savings, movedDestLegs, [movedDest]) !== 1300) {
  throw new Error("edit destination did not credit Savings");
}

const deletedCash = walletBalance(cashBank, [gift], []);
if (deletedCash !== 5255) throw new Error("delete did not restore source");
if (walletBalance(physical, [gift], []) !== 450) throw new Error("delete did not restore destination");

const liveCopy = JSON.parse(JSON.stringify({
  transactions: [
    ...created,
    gift,
    salary,
    spend,
    {
      ...created[0],
      id: "rev-out",
      transferId: "tr-rev",
      title: "Transfer to Physical Wallet",
      walletId: physical.id,
      type: "expense",
    },
    {
      ...created[1],
      id: "rev-in",
      transferId: "tr-rev",
      title: "Transfer from Cash Bank",
      walletId: cashBank.id,
      type: "income",
    },
    { ...created[0], id: "amb-out", transferId: "tr-amb", amount: 20 },
  ],
  transfers: [
    transfer,
    { ...transfer, id: "tr-rev" },
    { ...transfer, id: "tr-amb" },
  ],
}));
const originalIds = liveCopy.transactions.map((tx) => tx.id).join();
const firstPass = repairTransferTransactions(liveCopy.transactions, liveCopy.transfers, named3);
if (firstPass.transactions.map((tx) => tx.id).join() !== originalIds) {
  throw new Error("migration changed a transaction id");
}
if (firstPass.transactions.find((tx) => tx.id === "leg-out").walletId !== cashBank.id) {
  throw new Error("correct transfer was modified");
}
if (firstPass.transactions.find((tx) => tx.id === "gift-1").amount !== 250) {
  throw new Error("gift transaction was changed");
}
if (firstPass.transactions.find((tx) => tx.id === "rev-out").walletId !== cashBank.id) {
  throw new Error("reversed copy was not repaired");
}
if (!firstPass.ambiguous.includes("tr-amb")) throw new Error("ambiguous copy was not flagged");
if (firstPass.transactions.find((tx) => tx.id === "amb-out").amount !== 20) {
  throw new Error("ambiguous copy was rewritten");
}
const secondPass = repairTransferTransactions(firstPass.transactions, liveCopy.transfers, named3);
if (secondPass.changed) throw new Error("second migration changed correct records");
if (secondPass.transactions.find((tx) => tx.id === "rev-out").title !== "Transfer from Cash Bank") {
  throw new Error("repaired title drifted on the second pass");
}

const budget = {
  monthlyBudget: 0,
  categoryLimits: {},
  monthPlans: {},
  goals: [],
  autocuts: [],
};
const backup = {
  app: "ExpenseTracker",
  appVersion: "1.0.0",
  exportedAt: "2026-12-21T00:00:00.000Z",
  transactions: reversed.filter((tx) => tx.transferId),
  wallets: before,
  transfers: [transfer],
  budget,
  settings: { currency: "AUD" },
};
const parsed = parseBackup(JSON.stringify(backup));
if (parsed.error) throw new Error(parsed.error);
const importedOut = parsed.backup.transactions.find((tx) => tx.id === "leg-out");
if (importedOut.walletId !== cashBank.id || importedOut.type !== "expense") {
  throw new Error("import did not repair reversed legs");
}
const restored = parseBackup(JSON.stringify({
  ...backup,
  transactions: created,
}));
if (restored.error) throw new Error(restored.error);
if (walletBalance(cashBank, restored.backup.transactions, restored.backup.transfers) !== 4755) {
  throw new Error("restored backup changed Cash Bank");
}
if (walletBalance(physical, restored.backup.transactions, restored.backup.transfers) !== 700) {
  throw new Error("restored backup changed Physical Wallet");
}

const sameName = [
  { ...spend, id: "a", title: "Fish N Chips", amount: 18 },
  { ...spend, id: "b", title: "Fish N Chips", amount: 22 },
];
if (summarize(sameName).expenses !== 40) throw new Error("same titles were collapsed");

console.log("transfer accounting ok");
