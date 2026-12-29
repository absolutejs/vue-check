# Vue checks on Bun 1.5.0 for Linux and Windows

[Source 4340233](https://github.com/absolutejs/vue-check/tree/4340233f452bcd710a094539948a7efef7704e1c) · [Paired jobs and raw artifacts](https://github.com/absolutejs/vue-check/actions/runs/52588297332) · [Project revisions](../../corpus.txt) · [Linux samples](linux/samples.json) · [Windows samples](win32/samples.json)

**All 20 projects matched on both systems.** The same-TypeScript comparisons matched vue-tsc. Bun matched TypeScript 7.1.2 on the generated files. The end-to-end comparisons matched after applying the measured TypeScript version differences. This includes projects with real errors. For example, [Vue Vben Admin](win32/vue-vben-admin.json) had two additional diagnostics from TypeScript 7.1.2.

We reviewed 606 measured invocations across both systems. Each OS had 20 projects × 3 commands × 5 runs plus three planted-error checks. The diagnostic lists stayed stable across repetitions and thread counts. Neither the planted checks nor the conformance suite contributes to the performance summary.

- **Planted errors** on [Linux](linux/vue-pure-admin-planted-errors.json) and [Windows](win32/vue-pure-admin-planted-errors.json) produced 220 diagnostics with the project compiler and 226 with Bun. TypeScript 7.1.2 added 15 and removed 9, including message changes.
- **Vue conformance** on [Linux](linux/conformance.json) and [Windows](win32/conformance.json) matched in 251/252 cases. Bun matched TypeScript 7.1.2 in 252/252. In the remaining case, both tools report TS4025. The [Volar investigation](../../../UPSTREAM_ISSUES.md#declaration-diagnostics) explains why the reported position differs. We kept the reference tools unmodified.

## What changed in Bun

The previous Linux report used a custom 1.4.4 build. Bun's [1.4.4 notes](https://bun.com/blog/release-notes/bun-v1.4.4) are the starting point. The [1.4.5 notes](https://bun.com/blog/release-notes/bun-v1.4.5) cover security updates. The [1.5.0 notes](https://bun.com/blog/release-notes/bun-v1.5.0) describe the switch from TypeScript 7.0 to 7.1 and the new default target of ES2026. This comparison uses the 7.1.2 reference from Bun's benchmark.

Bun now supports content mappers with `--runExternalCode`. We kept the existing Vue generator and source maps so we could isolate checker changes and continue supporting older Bun versions. The new `--no-follow-imports` flag limits which diagnostics are shown, so full checks leave it off. Incremental and composite builds can write `.tsbuildinfo` files. The measured commands recreate the generated folder and bypass vue-check's result cache. These measurements cover fresh checks, with no claim about incremental performance.

## What happened to the original nine Windows differences

The [original Windows report](../windows/5742c65/README.md) compared Bun 1.5.0 against TypeScript 7.0.2. Six projects showed checker differences. Four of those projects matched after updating the reference and counting duplicate diagnostics correctly. They were 1Panel, Directus, Reka UI and Vue Pure Admin. AIRI and Vue Vben Admin also cleared the checker comparison, but still had Vue differences.

Before the Windows fixes, the [Linux run](https://github.com/absolutejs/vue-check/actions/runs/52585733676) matched on 20 projects and the [Windows jobs](https://github.com/absolutejs/vue-check/actions/runs/52585499925) matched on 15. The first attempt at Linux in the latter run lacked Node's libatomic dependency. Its Linux outputs were discarded. The table counts unmatched occurrences on either side of the same-TypeScript comparison.

| Project | Differences on Windows | Observed symptom |
|---|---:|---|
| Vue Vben Admin | 369 | 321 unresolved imports and downstream type errors |
| AIRI | 23 | 17 unresolved imports and 6 untyped parameters |
| VitePress Docs | 3 | Two missing-module errors replaced a missing-export error |
| Element Plus | 29 | Template parameters lost contextual types |
| Misskey | 1 | Untyped parameter in a recursive component |

A VitePress trace showed the workspace import resolving from the original file but failing inside the generated tree. The fix resolves Windows package links from the original folder before creating junctions. It also normalizes paths passed to Vue and native codegen. The [five-project check](https://github.com/absolutejs/vue-check/actions/runs/52587242272) passed with the changes together. It did not isolate each change individually.

## How to read these measurements

GitHub-hosted Ubuntu 24.04 and Windows Server 2025 runners used Bun 1.5.0, Node 26.15.1, a checksum-verified 0.4.2 native generator and each project's own vue-tsc and TypeScript. Misskey used pinned pnpm with the frozen lockfile. CPU models varied by job. Linux used a 10 GiB offline container. Windows blocked outbound connections for the measured executables. Compare the two tools within each job. A cross-OS time difference includes host and environment effects.

Each cell shows median seconds / MiB across five runs. Peak memory is sampled for the whole process tree every 20 ms using Linux RSS or Windows working set. Shared pages can count twice and brief peaks can be missed. Ratios use the unrounded per-project medians at default threads. The single-thread column uses `--threads=1`. Each project links to its full comparison. The samples replace stdout with SHA-256 of sorted, trimmed diagnostic lines joined with LF, retaining duplicates.

## Linux

Linux had a median speedup of **5.07×** and a median peak memory reduction of **71.9%**. vue-check finished faster on 20 of 20 projects and used less memory on 20.

| Project | vue-tsc | vue-check | vue-check (1 thread) | Speedup | Memory saved |
|---|---:|---:|---:|---:|---:|
| [soybean-admin](linux/soybean-admin.json) | 1.31 / 549 | 0.61 / 176 | 0.76 / 171 | 2.15× | 67.9% |
| [naive-ui-admin](linux/naive-ui-admin.json) | 5.78 / 971 | 1.13 / 282 | 1.45 / 280 | 5.12× | 71.0% |
| [slidev](linux/slidev.json) | 3.23 / 763 | 0.55 / 201 | 0.71 / 177 | 5.90× | 73.6% |
| [vitepress-client](linux/vitepress-client.json) | 3.16 / 395 | 1.91 / 234 | 2.05 / 236 | 1.65× | 40.9% |
| [vitepress-docs](linux/vitepress-docs.json) | 1.31 / 350 | 0.48 / 150 | 0.50 / 150 | 2.71× | 57.1% |
| [halo-console-components](linux/halo-console-components.json) | 1.82 / 336 | 0.45 / 155 | 0.52 / 153 | 4.05× | 53.9% |
| [vue-element-plus-admin](linux/vue-element-plus-admin.json) | 2.55 / 568 | 0.49 / 160 | 0.58 / 150 | 5.19× | 71.8% |
| [vue-vben-admin](linux/vue-vben-admin.json) | 15.52 / 1501 | 2.81 / 419 | 3.32 / 344 | 5.52× | 72.1% |
| [gitea](linux/gitea.json) | 8.40 / 1176 | 0.94 / 249 | 1.27 / 224 | 8.92× | 78.9% |
| [vue-pure-admin](linux/vue-pure-admin.json) | 13.81 / 1504 | 1.97 / 322 | 2.45 / 290 | 7.01× | 78.6% |
| [element-plus](linux/element-plus.json) | 12.62 / 1149 | 2.47 / 359 | 2.85 / 348 | 5.10× | 68.8% |
| [dozzle](linux/dozzle.json) | 4.86 / 1512 | 1.04 / 241 | 1.49 / 217 | 4.69× | 84.1% |
| [vueuse](linux/vueuse.json) | 4.57 / 742 | 0.71 / 199 | 0.87 / 173 | 6.44× | 73.2% |
| [vikunja](linux/vikunja.json) | 11.15 / 1394 | 2.17 / 345 | 3.43 / 329 | 5.13× | 75.2% |
| [reka-ui](linux/reka-ui.json) | 2.84 / 684 | 1.44 / 222 | 1.89 / 194 | 1.98× | 67.6% |
| [vue-devtools](linux/vue-devtools.json) | 3.75 / 439 | 0.94 / 152 | 1.08 / 153 | 3.96× | 65.5% |
| [1panel](linux/1panel.json) | 34.19 / 2704 | 4.76 / 511 | 7.08 / 520 | 7.18× | 81.1% |
| [misskey](linux/misskey.json) | 29.85 / 2158 | 8.12 / 636 | 13.44 / 627 | 3.68× | 70.5% |
| [directus](linux/directus.json) | 33.19 / 2481 | 6.59 / 655 | 9.05 / 672 | 5.03× | 73.6% |
| [airi](linux/airi.json) | 20.71 / 2575 | 4.16 / 636 | 5.25 / 534 | 4.98× | 75.3% |

## Windows

Windows had a median speedup of **3.87×** and a median peak memory reduction of **69.0%**. vue-check finished faster on 20 of 20 projects and used less memory on 20.

| Project | vue-tsc | vue-check | vue-check (1 thread) | Speedup | Memory saved |
|---|---:|---:|---:|---:|---:|
| [soybean-admin](win32/soybean-admin.json) | 1.72 / 448 | 1.03 / 185 | 1.22 / 164 | 1.67× | 58.7% |
| [naive-ui-admin](win32/naive-ui-admin.json) | 7.52 / 854 | 1.85 / 280 | 2.23 / 275 | 4.07× | 67.2% |
| [slidev](win32/slidev.json) | 5.95 / 722 | 1.38 / 220 | 1.70 / 189 | 4.32× | 69.5% |
| [vitepress-client](win32/vitepress-client.json) | 2.22 / 360 | 1.68 / 244 | 1.74 / 244 | 1.32× | 32.2% |
| [vitepress-docs](win32/vitepress-docs.json) | 1.98 / 311 | 0.85 / 160 | 0.92 / 163 | 2.33× | 48.6% |
| [halo-console-components](win32/halo-console-components.json) | 1.67 / 293 | 0.54 / 154 | 0.59 / 152 | 3.11× | 47.4% |
| [vue-element-plus-admin](win32/vue-element-plus-admin.json) | 3.71 / 524 | 0.97 / 174 | 1.05 / 150 | 3.84× | 66.8% |
| [vue-vben-admin](win32/vue-vben-admin.json) | 12.47 / 1488 | 2.81 / 430 | 3.49 / 356 | 4.44× | 71.1% |
| [gitea](win32/gitea.json) | 10.63 / 1022 | 1.73 / 265 | 2.06 / 238 | 6.15× | 74.0% |
| [vue-pure-admin](win32/vue-pure-admin.json) | 11.66 / 1426 | 2.02 / 341 | 2.41 / 305 | 5.78× | 76.1% |
| [element-plus](win32/element-plus.json) | 14.67 / 1023 | 3.34 / 339 | 4.31 / 337 | 4.39× | 66.9% |
| [dozzle](win32/dozzle.json) | 4.61 / 1502 | 1.19 / 257 | 1.66 / 234 | 3.88× | 82.9% |
| [vueuse](win32/vueuse.json) | 5.74 / 700 | 1.52 / 220 | 1.80 / 186 | 3.77× | 68.5% |
| [vikunja](win32/vikunja.json) | 18.35 / 1356 | 4.45 / 366 | 6.86 / 347 | 4.12× | 73.0% |
| [reka-ui](win32/reka-ui.json) | 4.97 / 629 | 3.33 / 234 | 4.13 / 207 | 1.49× | 62.8% |
| [vue-devtools](win32/vue-devtools.json) | 2.81 / 393 | 0.95 / 149 | 1.04 / 147 | 2.97× | 62.1% |
| [1panel](win32/1panel.json) | 21.51 / 2659 | 3.51 / 532 | 4.64 / 520 | 6.12× | 80.0% |
| [misskey](win32/misskey.json) | 20.55 / 2180 | 5.33 / 648 | 8.94 / 643 | 3.85× | 70.3% |
| [directus](win32/directus.json) | 25.72 / 2451 | 6.56 / 650 | 8.48 / 639 | 3.92× | 73.5% |
| [airi](win32/airi.json) | 26.04 / 2508 | 7.10 / 635 | 8.13 / 550 | 3.66× | 74.7% |

## Local optimization comparison

The following [local Linux samples](local.json) isolate changes to vue-check itself. Both versions use the same official Bun 1.5.0, Node 26.15.1, release build of the native generator and existing project installations at the pinned revisions. Each pair ran in alternating order in offline Docker with 9 GiB and `--skipLibCheck`. Each run started a fresh process, bypassed the result cache with phase reporting and sampled the process tree every 20 ms. All five pairs agreed on stdout and exit status for each project.

The table compares the medians for e888efe and 4340233. The JSON also includes a separate earlier trial against beb4f59. Durations in the JSON are milliseconds and sizes are bytes. The `hash` field covers exact stdout.

| Project | Wall seconds | Peak RSS in MiB | codegen.json in MiB |
|---|---:|---:|---:|
| dozzle | 2.15 → 1.62 (-24.7%) | 278.95 → 257.68 (-7.6%) | 5.63 → 1.93 (-65.7%) |
| vue-pure-admin | 2.75 → 2.73 (-1.0%) | 356.65 → 338.37 (-5.1%) | 5.09 → 1.81 (-64.5%) |
| 1panel | 4.74 → 4.44 (-6.3%) | 591.57 → 516.57 (-12.7%) | 32.62 → 11.58 (-64.5%) |

The candidate reuses parsed configuration, drops native results after consumption, stores compact mapping tuples and delays decoding them until a file needs diagnostics. Peak memory and file size went down in both trials. Wall times varied across trials, and the mapping phase itself took longer on some projects. These three workloads support a memory improvement. They do not establish a general speedup from the patch.
