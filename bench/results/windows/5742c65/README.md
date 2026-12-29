# Windows x64 benchmark • 29 December 2026

> Historical run. The checker comparison used TypeScript 7.0.2 with Bun 1.5.0. See the [corrected 7.1.2 comparison](../../bun-1.5.0/README.md) before attributing differences to Bun.

[Source revision 5742c65](https://github.com/absolutejs/vue-check/tree/5742c65b7a9456896c4817e600462e3e764c1490) · [Windows jobs and raw artifacts](https://github.com/absolutejs/vue-check/actions/runs/52566761254) · [Pinned projects](../../../corpus.txt) · [Individual measurements](samples.json)

All 20 projects completed five runs for each of three commands. **11 of 20 matched on every comparison.** For those 11 projects, the median per-project speed ratio was **2.30×** in favor of vue-check, and the median reduction in peak working set was **57.0%**. Vue-check was faster on 10 of those 11 projects and used less memory on all 11. Soybean Admin took 2.16 seconds with vue-check and 2.00 with vue-tsc.

The remaining nine projects produced different diagnostics. Their timings are recorded below and excluded from the performance summary. The extra planted-error run and the conformance suite are also excluded.

## Diagnostic comparisons

- **Vue** compares vue-check and vue-tsc using the project's TypeScript. They agreed on 15 projects.
- **Bun** compares Bun's checker with TypeScript 7.0.2 on the same generated files. They agreed on 14 projects.
- **End to end** compares vue-check with vue-tsc after accounting for TypeScript 7 changes. They agreed on 11 projects.
- **Stable** means the sorted diagnostic lines were consistent across repeats of each command and both thread settings of vue-check.

Each timing cell gives median seconds / median peak working set in MiB. The first two columns of measurements use the default thread settings. Project links open the complete comparison, including differing diagnostic lines.

| Project | vue-tsc | vue-check | vue-check (1 thread) | Vue | Bun | End to end | Stable |
|---|---:|---:|---:|---|---|---|---|
| [soybean-admin](soybean-admin.json) | 2 / 504 | 2.16 / 290 | 2.35 / 288 | yes | yes | yes | yes |
| [naive-ui-admin](naive-ui-admin.json) | 9.39 / 862 | 2.83 / 324 | 3.28 / 324 | yes | yes | yes | yes |
| [slidev](slidev.json) | 4.62 / 730 | 2.18 / 314 | 2.43 / 312 | yes | yes | yes | yes |
| [vitepress-client](vitepress-client.json) | 2.75 / 361 | 2.18 / 274 | 2.27 / 271 | yes | yes | yes | yes |
| [vitepress-docs](vitepress-docs.json) | 2.08 / 312 | 0.87 / 158 | 0.91 / 160 | no | yes | no | yes |
| [halo-console-components](halo-console-components.json) | 2.69 / 292 | 1.34 / 230 | 1.63 / 226 | yes | yes | yes | yes |
| [vue-element-plus-admin](vue-element-plus-admin.json) | 3.18 / 523 | 1.16 / 238 | 1.3 / 226 | yes | yes | yes | yes |
| [vue-vben-admin](vue-vben-admin.json) | 15.7 / 1574 | 4.8 / 420 | 5.58 / 408 | no | no | no | yes |
| [gitea](gitea.json) | 11.26 / 1024 | 2.72 / 281 | 3.16 / 283 | yes | yes | yes | yes |
| [vue-pure-admin](vue-pure-admin.json) | 19.63 / 1431 | 6.11 / 525 | 6.91 / 527 | yes | no | no | yes |
| [element-plus](element-plus.json) | 14.03 / 1246 | 3.74 / 463 | 4.55 / 466 | no | yes | no | yes |
| [dozzle](dozzle.json) | 10.74 / 1491 | 4.66 / 455 | 5.45 / 452 | yes | yes | yes | yes |
| [vueuse](vueuse.json) | 5.12 / 698 | 2.21 / 292 | 2.42 / 293 | yes | yes | yes | yes |
| [vikunja](vikunja.json) | 18.54 / 1389 | 6.89 / 581 | 9.29 / 564 | yes | yes | yes | yes |
| [reka-ui](reka-ui.json) | 3.66 / 632 | 4.02 / 541 | 4.58 / 524 | yes | no | no | yes |
| [vue-devtools](vue-devtools.json) | 3.11 / 392 | 1.92 / 286 | 2.05 / 288 | yes | yes | yes | yes |
| [1panel](1panel.json) | 35.3 / 2551 | 15 / 1857 | 16.58 / 1875 | yes | no | no | yes |
| [misskey](misskey.json) | 32.07 / 2166 | 15.18 / 1203 | 21.38 / 1194 | no | yes | no | yes |
| [directus](directus.json) | 37.04 / 2356 | 12.04 / 1035 | 15.26 / 1051 | yes | no | no | yes |
| [airi](airi.json) | 21.23 / 2432 | 5.18 / 672 | 6.31 / 573 | no | no | no | yes |
| [vue-pure-admin-planted-errors](vue-pure-admin-planted-errors.json) | 12.74 / 1396 | 4.86 / 569 | 4.63 / 524 | yes | no | no | yes |

## Differences to investigate

- **Vue comparison only** — VitePress Docs had different import diagnostics. Element Plus and Misskey had additional diagnostics, including implicit-any errors.
- **Bun comparison only** — Vue Pure Admin, Reka UI, 1Panel and Directus differed from TypeScript 7. For example, Reka UI had an additional TS2322 in Avatar/utils.ts. Message text differences also count.
- **Both comparisons** — Vue Vben Admin and AIRI differed on both checks. Vue Vben Admin had 369 additional distinct diagnostic lines on the Vue comparison, including unresolved workspace imports.

The [planted-error project](vue-pure-admin-planted-errors.json) used one run per command after 240 edits. The Vue comparison matched. Bun and TypeScript 7 each had 15 unmatched diagnostic lines. The number of edits is independent of the number of reported diagnostics.

The [conformance suite](conformance.json) matched on **251 of 252** cases. In `_failed_#4569`, both tools reported TS4025 with the same message. Vue-check placed it at line 1, column 33, and vue-tsc at line 13, column 7. Bun and TypeScript 7 agreed on all 252 cases.

## Reproduction and limits

The [workflow](../../../../.github/workflows/windows-bench.yml) used one disposable GitHub-hosted Windows Server 2025 VM per project, with four logical processors and 16 GiB of memory. CPU models varied. Compare commands on the same project and VM. The runners used Bun 1.5.0, Node 26.15.1, TypeScript 7.0.2 and the checksum-verified vue-check-codegen 0.4.2 executable. Each report includes the project's TypeScript and vue-tsc versions.

Setup disabled install scripts. Misskey used its pinned pnpm 12.17.0 with a frozen lockfile after Bun rejected the integrity of two Git dependencies. Other projects used Bun. The workflow added outbound firewall rules for Bun, Node, TypeScript 7 and the code generator. The VM retained connectivity for the Actions runner. These conditions differ from the historical Linux Docker runs.

The sampler sums live process working sets every 20 ms. Shared pages may be counted multiple times and short peaks may be missed. Ratios use each project's reported medians, with equal weight per project. The reduction is one minus the ratio of vue-check memory to vue-tsc memory.

The saved samples retain the timings, memory measurements, phase data and exit codes. Each diagnosticsSHA256 value hashes the UTF-8 encoding of the sorted, trimmed diagnostic lines joined by LF without a trailing newline. The workflow artifacts include the original stdout. All 300 main samples had positive wall times and memory measurements, every reference check finished, and recomputed medians agreed with the reports.
