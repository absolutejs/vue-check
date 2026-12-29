// Inspect the installed distribution without invoking the command.
import { readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function checkVue() {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const files = [
    "src/cli.ts",
    "src/cache.ts",
    "src/generate.ts",
    "src/codegen.ts",
    "src/serialize.ts",
    "src/native.ts",
  ];
  try {
    const meta = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    if (meta.bin?.["vue-check"]?.replace(/^\.\//, "") !== files[0])
      return false;

    return files.every((file) => {
      const path = join(root, file);
      if (realpathSync(path) !== path) return false;
      const stat = statSync(path);
      return stat.isFile() && stat.size > 0;
    });
  } catch {
    return false;
  }
}

export default {
  contract: 1,
  check() {
    const ready = checkVue();
    return [
      {
        id: "installation",
        label: "vue-check installation",
        status: ready ? "ok" : "fail",
        detail: ready
          ? "Distribution files are present."
          : "Reinstall vue-check to restore its launcher and support files.",
      },
    ];
  },
};
