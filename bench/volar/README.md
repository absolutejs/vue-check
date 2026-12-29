# Issue draft for volarjs/volar.js

## Map declaration diagnostics to source locations with --noEmit

When declarations are enabled, TypeScript can ask for declaration diagnostics even with `--noEmit`. In the [Vue regression project](https://github.com/vuejs/language-tools/tree/31e5f342f9b505056e807b97c478c366df9d2eee/test-workspace/tsc/_failed_%234569), vue-tsc prints TS4025 at line 13 of a seven-line file. Both the underlying error and the exit status are correct. Only the position is wrong.

The [program decorator](https://github.com/volarjs/volar.js/blob/d5486f41a3ab5f74268486fa96deb1a21c46d7d7/packages/typescript/lib/node/decorateProgram.ts) maps semantic and syntactic diagnostics and emit results. The separate `getDeclarationDiagnostics` path still returns virtual positions. Reusing the same decorator reports line 1, column 33, matching the source mapping. This concerns the location of the error and is separate from [Vue #4569](https://github.com/vuejs/language-tools/issues/4569).

## Reproduction and regression check

Run from the vue-check root with Bash, Node 26.15.1 and Bun. Review the pinned upstream source before running it. The comparison replaces a single module in the second Node process only. It leaves the installed dependencies and benchmark reference intact.

~~~bash
set -eu
probe="$PWD/bench/volar"
dir=$(mktemp -d)
cd "$dir"
curl -fsSL 'https://raw.githubusercontent.com/vuejs/language-tools/31e5f342f9b505056e807b97c478c366df9d2eee/test-workspace/tsc/_failed_%234569/main.vue' -o main.vue
printf '%s\n' '{"compilerOptions":{"lib":["esnext","dom"],"skipLibCheck":true,"declaration":true,"noEmit":true,"jsx":"preserve"},"vueCompilerOptions":{"target":99},"include":["main.vue"]}' >tsconfig.json
printf '%s\n' '{"private":true,"devDependencies":{"vue-tsc":"3.4.5","typescript":"5.9.3","vue":"3.6.0-rc.6","vue-component-type-helpers":"3.4.5"}}' >package.json
bun install --ignore-scripts
node -p 'require("./node_modules/@volar/typescript/package.json").version'
curl -fsSL https://raw.githubusercontent.com/volarjs/volar.js/d5486f41a3ab5f74268486fa96deb1a21c46d7d7/packages/typescript/lib/node/decorateProgram.ts -o decorateProgram.ts
patch decorateProgram.ts < "$probe/declarations.patch"
node "$probe/verify.mjs" "$dir/decorateProgram.ts"
~~~

On Linux x64, vue-tsc 3.4.5 resolved @volar/typescript 2.5.0-alpha.3. Unmodified vue-tsc printed `main.vue(13,7)`. With the patched upstream module it printed `main.vue(1,33)`. Both exited 2 and reported the same TS4025 message. The benchmark uses vue-tsc 3.3.14 with Volar 2.4.30. Its separate results retain the mismatch.

This is a proposed upstream regression test and patch. No change to vue-check or its production dependencies is needed. The issue has not been submitted.
