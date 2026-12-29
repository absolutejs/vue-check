# Patched Bun 1.5 Linux correctness checks

On 2026-12-29 we ran [vue-check b1d6419](https://github.com/absolutejs/vue-check/commit/b1d6419) with the [Linux x64 candidate](https://github.com/absolutejs/patched-bun/blob/6786c1a/evidence/1.5.0%2Babsolute.1/x64.txt), Node 26.15.1, native codegen 0.4.2 and the TypeScript 7.1.2 reference. The CLI built and 22 tests passed.

The [planted fixture](linux-vue-pure-admin-planted-errors.json) used 240 mutations. vue-tsc reported 220 diagnostics. Both vue-check modes reported 226. The same-TypeScript comparisons and end-to-end comparison all matched after accounting for TypeScript version changes. The [raw samples](linux-vue-pure-admin-planted-errors.raw.json) contain one run per mode. This run measures correctness only.

For reproduction use the [benchmark setup](../../README.md) with the candidate and the pinned codegen archive from the workflow. Run setup separately for `--only=vue-pure-admin-planted-errors` and `--only=conformance`, then sweep each with the same option and `--runs=1`. We used Ubuntu 24.04 Docker with networking disabled for measurement, 4 GiB memory including swap and a three-CPU quota. The original benchmark oracle was unchanged. The full paired 20-project run on the patched runtime is pending.

The [conformance report](linux-conformance.json) matches the [stock Linux result](../bun-1.5.0/linux/conformance.json) field for field. Bun agreed with TypeScript 7.1.2 on 252/252 cases and Vue parity was 251/252. The one difference is the TS4025 location in `_failed_#4569`. The [upstream patch experiment](../../volar/README.md) is separate from these runs.
