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

const { buildPreviewData } = require(path.join(root, "src/services/storage/preview-data.ts"));
const { walletBalance } = require(path.join(root, "src/utils/wallets.ts"));
const { isTransactionUuid, isTransactionReference } = require(path.join(root, "src/utils/transaction-id.ts"));
const { summarize } = require(path.join(root, "src/utils/report.ts"));

const data = buildPreviewData("2026-12-20");
const ids = new Set(data.transactions.map((tx) => tx.id));
const refs = new Set(data.transactions.map((tx) => tx.reference));
if (ids.size !== data.transactions.length) throw new Error("preview transactions share an id");
if (refs.size !== data.transactions.length) throw new Error("preview transactions share a reference");
if (!data.transactions.every((tx) => isTransactionUuid(tx.id) && isTransactionReference(tx.reference))) {
  throw new Error("preview identity is invalid");
}
const fish = data.transactions.filter((tx) => tx.title === "Fish N Chips" && tx.date === "2026-12-12");
if (fish.length !== 2 || fish[0].walletId === fish[1].walletId) {
  throw new Error("same-day Fish N Chips purchases are missing");
}
const transfer = data.transfers[0];
const legs = data.transactions.filter((tx) => tx.transferId === transfer.id);
if (legs.length !== 2) throw new Error("transfer legs are missing");
const outgoing = legs.find((tx) => tx.type === "expense");
const incoming = legs.find((tx) => tx.type === "income");
if (!outgoing || outgoing.walletId !== transfer.fromWalletId) {
  throw new Error("preview transfer expense is not on the source wallet");
}
if (!incoming || incoming.walletId !== transfer.toWalletId) {
  throw new Error("preview transfer income is not on the destination wallet");
}
const rent = data.transactions.filter((tx) => tx.recurringId === "preview-cut-rent");
if (rent.length < 3) throw new Error("rent AutoCut rows are missing");
if (data.budget.goals.length < 2 || data.wallets.length < 4) throw new Error("preview budget or wallets are thin");
if (!data.wallets.some((wallet) => wallet.archived)) throw new Error("archived wallet is missing");
const totals = summarize(data.transactions);
if (totals.income <= 0 || totals.expenses <= 0) throw new Error("preview totals are empty");
for (const wallet of data.wallets) {
  if (walletBalance(wallet, data.transactions, data.transfers) < 0) {
    throw new Error(`${wallet.name} balance is negative`);
  }
}
console.log("preview data ok");
