# Patched Bun 1.5 Linux correctness checks

On 2026-12-29 we ran [vue-check b1d6419](https://github.com/absolutejs/vue-check/commit/b1d6419) with the [Linux x64 candidate](https://github.com/absolutejs/patched-bun/blob/6786c1a/evidence/1.5.0%2Babsolute.1/x64.txt), Node 26.15.1, native codegen 0.4.2 and the TypeScript 7.1.2 reference. The CLI built and 22 tests passed.

The [planted fixture](linux-vue-pure-admin-planted-errors.json) used 240 mutations. vue-tsc reported 220 diagnostics. Both vue-check modes reported 226. The same-TypeScript comparisons and end-to-end comparison all matched after accounting for TypeScript version changes. The [raw samples](linux-vue-pure-admin-planted-errors.raw.json) contain one run per mode. This run measures correctness only.

For reproduction use the [benchmark setup](../../README.md) with the candidate and the pinned codegen archive from the workflow. Run setup separately for `--only=vue-pure-admin-planted-errors` and `--only=conformance`, then sweep each with the same option and `--runs=1`. We used Ubuntu 24.04 Docker with networking disabled for measurement, 4 GiB memory including swap and a three-CPU quota. The original benchmark oracle was unchanged. The paired Windows run is deferred pending an isolated local environment.

The [conformance report](linux-conformance.json) matches the [stock Linux result](../bun-1.5.0/linux/conformance.json) field for field. Bun agreed with TypeScript 7.1.2 on 252/252 cases and Vue parity was 251/252. The one difference is the TS4025 location in `_failed_#4569`. The [upstream patch experiment](../../volar/README.md) is separate from these runs.

## Linux corpus

All 20 pinned projects completed one run per mode and both reference checks. No invalid or unstable runs were recorded. Each project matched [stock Bun 1.5 on Linux](../bun-1.5.0/linux/) for diagnostic counts in all three modes, TypeScript version changes, Vue handling and end-to-end comparisons. A diagnostic count describes the project at its pinned revision. It does not count checker regressions.

For each [corpus entry](../../corpus.txt), repeat setup and sweep with `--only=<name>` and sweep with `--runs=1`. We used Ubuntu 24.04 in Docker on WSL with networking disabled during measurement, a three-CPU quota and 6 GiB total memory including swap. Misskey used pnpm 12.17.0. The host also ran unrelated builds. Sample timings and RSS are retained for audit only. Repeated measurements on matched hosts are still needed for performance comparisons.

| Project | vue-tsc | vue-check | vue-check (one thread) | Samples |
|---|---:|---:|---:|---|
| [soybean-admin](linux-soybean-admin.json) | 1 | 1 | 1 | [raw](linux-soybean-admin.raw.json) |
| [naive-ui-admin](linux-naive-ui-admin.json) | 0 | 0 | 0 | [raw](linux-naive-ui-admin.raw.json) |
| [slidev](linux-slidev.json) | 1 | 1 | 1 | [raw](linux-slidev.raw.json) |
| [vitepress-client](linux-vitepress-client.json) | 33 | 33 | 33 | [raw](linux-vitepress-client.raw.json) |
| [vitepress-docs](linux-vitepress-docs.json) | 17 | 17 | 17 | [raw](linux-vitepress-docs.raw.json) |
| [halo-console-components](linux-halo-console-components.json) | 0 | 0 | 0 | [raw](linux-halo-console-components.raw.json) |
| [vue-element-plus-admin](linux-vue-element-plus-admin.json) | 0 | 0 | 0 | [raw](linux-vue-element-plus-admin.raw.json) |
| [vue-vben-admin](linux-vue-vben-admin.json) | 0 | 2 | 2 | [raw](linux-vue-vben-admin.raw.json) |
| [gitea](linux-gitea.json) | 0 | 0 | 0 | [raw](linux-gitea.raw.json) |
| [vue-pure-admin](linux-vue-pure-admin.json) | 0 | 6 | 6 | [raw](linux-vue-pure-admin.raw.json) |
| [element-plus](linux-element-plus.json) | 1 | 4 | 4 | [raw](linux-element-plus.raw.json) |
| [dozzle](linux-dozzle.json) | 0 | 0 | 0 | [raw](linux-dozzle.raw.json) |
| [vueuse](linux-vueuse.json) | 1 | 1 | 1 | [raw](linux-vueuse.raw.json) |
| [vikunja](linux-vikunja.json) | 0 | 0 | 0 | [raw](linux-vikunja.raw.json) |
| [reka-ui](linux-reka-ui.json) | 0 | 3 | 3 | [raw](linux-reka-ui.raw.json) |
| [vue-devtools](linux-vue-devtools.json) | 95 | 95 | 95 | [raw](linux-vue-devtools.raw.json) |
| [1panel](linux-1panel.json) | 267 | 267 | 267 | [raw](linux-1panel.raw.json) |
| [misskey](linux-misskey.json) | 686 | 686 | 686 | [raw](linux-misskey.raw.json) |
| [directus](linux-directus.json) | 2298 | 2297 | 2297 | [raw](linux-directus.raw.json) |
| [airi](linux-airi.json) | 878 | 878 | 878 | [raw](linux-airi.raw.json) |
