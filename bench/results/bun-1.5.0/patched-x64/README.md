# Patched Bun 1.5.0 x64 compatibility

On 2026-12-29, vue-check at `1974827` passed all 22 tests and
`bun check --no-pretty` on 28 files with Linux x64 and native Windows x64.
Both used [1.5.0+absolute.1.9749a871a](https://github.com/absolutejs/patched-bun/tree/6786c1a/evidence/1.5.0%2Babsolute.1)
and Node 26.15.1.

With `bun run bench --runs=3`, vue-tsc, vue-check and single-threaded
vue-check all found exactly the planted TS2322 at App.vue line 2, column 7
on every run. All 18 samples were valid. See the [Linux](linux.json)
and [Windows](win32.json) reports and samples. Project paths are relative.

This single-file fixture checks diagnostic compatibility. Linux used
two logical CPUs and an 8 GiB memory cap on WSL. Windows used the native
host. Use the [corpus report](../README.md) for performance comparisons.
