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
  module._compile(outputText, filename);
};

const {
  isDuplicateToast,
  isStickyToast,
  toastDuration,
} = require(path.join(root, "src/utils/toast.ts"));

if (toastDuration("success") !== 2500) throw new Error("success duration");
if (toastDuration("info") !== 3000) throw new Error("info duration");
if (toastDuration("warning") !== 3500) throw new Error("warning duration");
if (toastDuration("error") !== 4000) throw new Error("error duration");
if (
  !isStickyToast("loading") ||
  !isStickyToast("pending") ||
  !isStickyToast("backup") ||
  !isStickyToast("restore")
) {
  throw new Error("loading toasts must stay until updated");
}
if (isStickyToast("success")) throw new Error("success toast must auto-dismiss");
if (!isDuplicateToast({ kind: "success", title: "Saved" }, { kind: "success", title: "Saved" })) {
  throw new Error("duplicate toast was not recognised");
}
if (isDuplicateToast({ kind: "success", title: "Saved" }, { kind: "error", title: "Saved" })) {
  throw new Error("different kinds were treated as duplicates");
}
console.log("toast check ok");
