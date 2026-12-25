const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "src/hooks/tab-scroll.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const loaded = { exports: {} };
const stubRequire = (id) => {
  if (id === "react") return { useEffect() {}, useRef: (value) => ({ current: value }) };
  if (id === "react-native") return {};
  return require(id);
};
new Function("module", "exports", "require", outputText)(
  loaded,
  loaded.exports,
  stubRequire,
);
const { isTabDoubleTap, TAB_DOUBLE_TAP_MS } = loaded.exports;

assert.equal(isTabDoubleTap({ name: "", at: 0 }, "dashboard", 100), false);
assert.equal(isTabDoubleTap({ name: "dashboard", at: 100 }, "dashboard", 100 + TAB_DOUBLE_TAP_MS), true);
assert.equal(isTabDoubleTap({ name: "dashboard", at: 100 }, "dashboard", 101 + TAB_DOUBLE_TAP_MS), false);
assert.equal(isTabDoubleTap({ name: "dashboard", at: 100 }, "budget", 120), false);

console.log("tab-scroll-check: ok");
