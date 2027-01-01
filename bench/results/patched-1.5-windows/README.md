# Windows x64 correctness on Bun 1.5

Stock Bun 1.5.0 and the trimmable AbsoluteJS 1.5.0+absolute.1 candidate produced identical diagnostic output and exit codes for all 20 [pinned projects](../../corpus.txt) and the 240-mutation fixture. Each report includes vue-tsc, vue-check and single-threaded vue-check. The same-TypeScript comparisons, version changes, Vue handling and end-to-end differences matched the [earlier stock Windows baseline](../bun-1.5.0/win32/) on all 20 projects. No run was invalid or unstable. Differences between checkers on some projects occur on both runtimes.

The planted fixture yielded 220 vue-tsc diagnostics and 226 in each vue-check mode. Both [stock](stock-win32-conformance.json) and [patched](patched-win32-conformance.json) reports matched TypeScript 7 on 252/252 cases and vue-tsc on 251/252. The remaining difference is the TS4025 location in `_failed_#4569`. The [Volar experiment](../../volar/README.md) was excluded.

Run `node bench/results/patched-1.5-windows/verify.mjs` from the repository root to compare the saved reports and raw outputs. One sample per mode establishes correctness only. The stock run preceded the patched run, so cache state and timings are not comparable.

## Reproduction notes

- Tested [vue-check b1d6419](https://github.com/absolutejs/vue-check/commit/b1d641954d544042f06515bc9ba08fcbc39f50eb), Node 26.15.1, Windows codegen 0.4.2 and TypeScript 7.1.2 on Windows Server 2025 Evaluation x64 build 26100.32230 under KVM in WSL. The guest had no network adapter or shared folders.
- Fetched pinned sources with Git and staged dependencies with stock Bun 1.5.0 on Linux using `install --os=win32 --cpu=x64 --ignore-scripts` and the frozen lockfile for the tool. Misskey used pnpm 12.17.0 with a frozen lockfile and scripts disabled. Imported the files on read-only media, recreated workspace links as Windows junctions and used the same install for each pair. This checks Windows execution. Native Windows package installation was outside this comparison.
- Used the [benchmark runner](../../README.md) with `sweep C:\c --inside-vm --only=<name> --runs=1` and the pinned native codegen. Conformance and planted errors used three virtual CPUs and 6656 MiB. After an interruption the full 20-project comparison restarted on a fresh overlay with three virtual CPUs, a 2.5 CPU quota and 5632 MiB. Only complete pairs are included.
- Measurements ran December 31, 2026 through January 1, 2027. Executable SHA-256 values follow.

~~~text
1808ea3c4736bee25dfe96d0266ad9d975d69750ff5f854b8684892dab8cb602  codegen.exe
b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e  node.exe
4d70b42c65ddc14b8d0cf078943727e8e1abe935684c39947db25d91db6dfb92  patched.exe
19c7f6a954e07af88d7bd7dbdbef6fc8f77a361a2dbd0d11d96f45cb45d0734e  stock.exe
~~~
