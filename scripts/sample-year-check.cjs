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

const { auditSampleDataset, sampleTransactions, sampleWallets, sampleBudget } = require(
  path.join(root, "src/services/storage/sample-year.ts"),
);

const errors = auditSampleDataset();
const tx = sampleTransactions();
const wallets = sampleWallets();
const budget = sampleBudget();
console.log(
  JSON.stringify({
    transactions: tx.length,
    wallets: wallets.wallets.length,
    transfers: wallets.transfers.length,
    autocuts: budget.autocuts.length,
    goals: budget.goals.length,
    errors,
  }),
);
if (errors.length > 0) process.exit(1);
