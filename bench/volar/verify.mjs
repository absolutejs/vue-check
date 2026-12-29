// Run in a disposable fixture with vue-tsc, vue and TypeScript installed.
// Load the supplied Volar source only in a child. Leave node_modules intact.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const local = createRequire(resolve("package.json"));
const cli = local.resolve("vue-tsc/bin/vue-tsc.js");
if (process.argv[2] === "--load") {
  const ts = local("typescript");
  const require = createRequire(cli);
  const path = require.resolve("@volar/typescript/lib/node/decorateProgram.js");
  const code = ts.transpileModule(readFileSync(process.argv[3], "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const target = pathToFileURL(path).href;
  let loaded = false;
  registerHooks({
    load(url, context, next) {
      if (url !== target) return next(url, context);
      loaded = true;
      return { source: code, format: "commonjs", shortCircuit: true };
    },
  });
  process.on("exit", () =>
    assert.ok(loaded, "Volar replacement was not loaded"),
  );
  process.argv = [process.execPath, cli, "--noEmit", "--pretty", "false"];
  require(cli);
} else {
  assert.ok(process.argv[2], "Supply the patched decorateProgram.ts path");
  function check(args) {
    const result = spawnSync(process.execPath, args, {
      encoding: "utf8",
      timeout: 30000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 2, result.stdout + result.stderr);
    return (result.stdout + result.stderr).trim();
  }
  const before = check([cli, "--noEmit", "--pretty", "false"]);
  const after = check([
    fileURLToPath(import.meta.url),
    "--load",
    resolve(process.argv[2]),
  ]);
  assert.match(before, /^main\.vue\(13,7\): error TS4025: [^\n]+$/);
  assert.equal(after, before.replace("(13,7)", "(1,33)"));
  console.log({ before, after });
}
