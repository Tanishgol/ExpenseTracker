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

const {
  migrateTransactions,
  isTransactionUuid,
  isTransactionReference,
  appendTransaction,
  updateTransactionRecord,
  deleteTransactionRecord,
} = require(path.join(root, "src/utils/transaction-id.ts"));
const { summarize } = require(path.join(root, "src/utils/report.ts"));
const { walletBalance } = require(path.join(root, "src/utils/wallets.ts"));
const { setActiveDateFormat, formatDisplayDate } = require(path.join(root, "src/utils/dates.ts"));
const { setActiveMoneyFormat, formatCurrency } = require(path.join(root, "src/utils/currency.ts"));

const uuidA = "550e8400-e29b-41d4-a716-446655440000";
const uuidB = "550e8400-e29b-41d4-a716-446655440001";
let issued = 0;
const nextId = () => (issued++ === 0 ? uuidA : uuidB);

const sameName = migrateTransactions(
  [
    { id: "1-abc", title: "McDonald's", category: "Food", type: "expense", amount: 25, date: "2026-12-01", description: "", createdAt: "a" },
    { id: "1-abc", title: "McDonald's", category: "Food", type: "expense", amount: 30, date: "2026-12-02", description: "", createdAt: "b" },
  ],
  nextId,
  () => "12345678",
);
if (sameName.records.length !== 2) throw new Error("same-name transactions were collapsed");
if (sameName.records[0].amount !== 25 || sameName.records[1].amount !== 30) {
  throw new Error("amounts were overwritten");
}
if (sameName.records[0].id === sameName.records[1].id) throw new Error("uuids collided");
if (sameName.records[0].reference === sameName.records[1].reference) throw new Error("references collided");
if (!sameName.records.every((tx) => isTransactionUuid(tx.id) && isTransactionReference(tx.reference))) {
  throw new Error("identity was not assigned");
}
if (!sameName.records.every((tx) => tx.reference.startsWith("EX-FD-"))) {
  throw new Error(`expected food expense codes, got ${sameName.records.map((tx) => tx.reference).join(", ")}`);
}

const again = migrateTransactions(sameName.records, () => {
  throw new Error("migration ran twice");
});
if (again.changed) throw new Error("second migration changed stable records");
if (again.records[0].id !== sameName.records[0].id || again.records[0].reference !== sameName.records[0].reference) {
  throw new Error("existing uuid or reference was replaced");
}

const kept = migrateTransactions(
  [{ id: uuidA, reference: "EX-FD-12345678", title: "Rent", category: "Housing", type: "expense", amount: 10, date: "2026-01-01", description: "", createdAt: "a" }],
  () => { throw new Error("uuid replaced"); },
);
if (kept.records[0].reference !== "EX-FD-12345678") throw new Error("edit-stable reference was rebuilt");

const transfer = migrateTransactions(
  [{ id: "leg", title: "Transfer to Saver", category: "Transfer", type: "expense", amount: 40, date: "2026-02-01", description: "", createdAt: "a", transferId: "tr1", walletId: "w1" }],
  () => uuidB,
  () => "87654321",
);
if (transfer.records[0].reference !== "TR-WL-87654321") throw new Error(transfer.records[0].reference);
if (transfer.records[0].transferId !== "tr1" || transfer.records[0].amount !== 40) {
  throw new Error("transfer link or amount changed");
}

const skipped = migrateTransactions([null, 4, { nope: true }], () => uuidA);
if (skipped.skipped !== 3 || skipped.records.length !== 0) throw new Error("malformed rows were not counted");

const totals = summarize(sameName.records);
if (totals.expenses !== 55) throw new Error("duplicate names were not both counted");

setActiveDateFormat("MDY");
if (formatDisplayDate("2026-12-16") !== "12/16/2026") throw new Error("date format changed the stored order");
setActiveDateFormat("ISO");
if (formatDisplayDate("2026-12-16") !== "2026-12-16") throw new Error("iso display failed");
setActiveMoneyFormat({ decimals: "always", grouping: false });
const shown = formatCurrency(1234, { code: "AUD", symbol: "$", locale: "en-AU", label: "AUD ($)" });
if (shown !== "AUD $1234.00") throw new Error(`money format was ${shown}`);

const issuedIds = [
  "550e8400-e29b-41d4-a716-446655440010",
  "550e8400-e29b-41d4-a716-446655440011",
  "550e8400-e29b-41d4-a716-446655440012",
  "550e8400-e29b-41d4-a716-446655440013",
];
let issuedN = 0;
const issue = () => issuedIds[issuedN++];
const cash = {
  id: "cash",
  name: "Cash",
  type: "cash",
  customType: "",
  initialBalance: 100,
  currency: "AUD",
  description: "",
  color: "#22c55e",
  nickname: "",
  lastFour: "",
  createdAt: "2026-12-16T00:00:00.000Z",
  archived: false,
  isDefault: true,
};
const card = { ...cash, id: "card", name: "Card", type: "debit", initialBalance: 80, isDefault: false };
const day = "2026-12-16";
const friesInput = {
  title: "Fish N Chips",
  description: "Large Fries",
  type: "expense",
  category: "Food",
  amount: 12,
  date: day,
  paymentMethod: "Cash",
  walletId: "cash",
};
const cokeInput = {
  title: "Fish N Chips",
  description: "Coca-Cola",
  type: "expense",
  category: "Food",
  amount: 4,
  date: day,
  paymentMethod: "Card",
  walletId: "card",
};
const fries = appendTransaction([], friesInput, issue);
let book = [fries];
const coke = appendTransaction(book, { ...cokeInput, id: fries.id }, issue);
book = [coke, fries];
if (book.length !== 2) throw new Error("same-merchant purchases were collapsed");
if (fries.id === coke.id) throw new Error("purchases shared a uuid");
if (fries.walletId !== "cash" || coke.walletId !== "card") throw new Error("wallet was overwritten");
if (fries.description !== "Large Fries" || coke.description !== "Coca-Cola") {
  throw new Error("description was overwritten");
}
const reopened = migrateTransactions(JSON.parse(JSON.stringify(book)), () => {
  throw new Error("reload minted a new id");
});
if (reopened.changed) throw new Error("reload changed saved purchases");
if (reopened.records.length !== 2) throw new Error("reload dropped a purchase");
book = updateTransactionRecord(reopened.records, coke.id, {
  ...coke,
  description: "Coke Zero",
  amount: 5,
});
const friesAfterEdit = book.find((tx) => tx.id === fries.id);
const cokeAfterEdit = book.find((tx) => tx.id === coke.id);
if (!friesAfterEdit || friesAfterEdit.description !== "Large Fries" || friesAfterEdit.amount !== 12) {
  throw new Error("editing Coca-Cola changed Large Fries");
}
if (!cokeAfterEdit || cokeAfterEdit.description !== "Coke Zero" || cokeAfterEdit.id !== coke.id) {
  throw new Error("edit did not keep the Coca-Cola uuid");
}
book = deleteTransactionRecord(book, fries.id);
if (book.length !== 1 || book[0].id !== coke.id) throw new Error("delete removed the wrong purchase");
const sameWalletA = appendTransaction([], { ...friesInput, amount: 8 }, issue);
const sameWalletB = appendTransaction([sameWalletA], { ...friesInput, description: "Second", amount: 3 }, issue);
const sameWallet = [sameWalletB, sameWalletA];
if (sameWalletA.id === sameWalletB.id || sameWalletA.walletId !== "cash" || sameWalletB.walletId !== "cash") {
  throw new Error("same-wallet purchases were not both kept");
}
const spent = summarize([fries, coke]).expenses;
if (spent !== 16) throw new Error(`expense total was ${spent}`);
if (walletBalance(cash, [fries, coke], []) !== 88) throw new Error("cash balance dropped the fries purchase");
if (walletBalance(card, [fries, coke], []) !== 76) throw new Error("card balance dropped the coke purchase");
if (walletBalance(cash, sameWallet, []) !== 89) throw new Error("same-wallet balance did not count both purchases");

console.log("transaction identity ok");
