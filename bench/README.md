# Running the benchmark

To reproduce the [paired results](results/bun-1.5.0/README.md), use Bun 1.5.0,
Node 26.15.1 and the locked TypeScript 7.1.2 reference. The
[workflow](../.github/workflows/windows-bench.yml) pins the native binaries and
installs Node for the Linux container. The standalone Docker helper uses the
Node version in its base image.

Use a local filesystem for the OS being measured. On Windows use 64-bit Bun and
Node on NTFS. From WSL you can launch PowerShell, but install dependencies and
run the commands with Windows executables in the Windows checkout.

~~~sh
bun install --frozen-lockfile --ignore-scripts
bun test
bun run bench
~~~

The default run checks the bundled Vue fixture once per tool. It fails if the
expected TS2322 diagnostic disappears or if the four-way comparison fails.
For a trusted local project with vue-tsc installed, use
~~~sh
bun run bench ./my-project --runs=5 --name=local
~~~
This runs directly on the host and recreates the project's .vue-check directory.
Use a disposable checkout. Project dependencies execute during type checking.

## Third-party corpus

The setup command fetches the revisions in corpus.txt and installs dependencies
with lifecycle scripts disabled. Use a fresh directory for a full setup.
The sweep also includes the planted errors and Vue conformance cases. Add
`--only=vue-pure-admin` to both commands for just that project.

Linux uses Docker by default. Measured containers have networking disabled and
a 10 GB memory limit by default. The existing shell entry points use the same runner.

~~~sh
bun run bench setup /tmp/vue-corpus
bun run bench sweep /tmp/vue-corpus --runs=5
~~~

For native Windows or Linux runs, use a disposable, memory-limited VM without
credentials or access to host files. The `--inside-vm` flag runs directly in the
current environment. It does not create a VM or enforce isolation. Install the
tool and corpus first, then disconnect networking before the sweep.

~~~sh
bun run bench setup ./corpus --inside-vm
bun run bench sweep ./corpus --inside-vm --runs=5
~~~

## Reading results

Reports and raw samples go to bench/results. Native sweeps prefix filenames with
win32- or linux-. Check invalidRuns, unstable, oraclesFinished, identical and
bunCheckMatchesTsc7 before interpreting timings. Review conformance failures
separately. A completed sweep can still contain differences. Every measured
repetition must reproduce its tool’s first sorted diagnostic list, including
duplicates. Single-thread vue-check must also match default vue-check.
The default fixture exercises correctness and is too small for
performance claims.

At each 20 ms interval the runner sums resident memory for the live process
tree, then records the largest sum. Linux uses /proc RSS and Windows uses
working set size. Both can count shared pages more than once and miss short
peaks. Compare tools within an OS. Match runtime versions, hardware, memory
limits, project revisions and run counts when comparing environments.
