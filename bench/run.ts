#!/usr/bin/env bun
import { minus } from './diagnostics';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus, tmpdir, totalmem } from 'node:os';
import { sample, type PhaseRss } from './memory';
import { tsc7 } from './typescript';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

/*
 * vue-check against vue-tsc on a real project: the same errors, and what each
 * costs. Run inside an isolated container (bench/run-in-docker.sh), never
 * against a project's own scripts.
 *
 *   bun bench/run.ts <project-dir> [--runs=5] [--tsconfig=tsconfig.json] [--vue-tsc-args="--skipLibCheck"]
 *
 * Memory is the peak RSS of the whole process tree (sampled every
 * 20 ms), so all of vue-check's processes are counted together; each step's
 * own peak is recorded too (by which process it is). Time is wall-clock.
 * bun check uses every core by default; it's also measured on one thread so
 * parallelism can't flatter the comparison.
 */

const option = (name: string, fallback: string) =>
	process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback;

const input = process.argv[2]?.startsWith('--') ? undefined : process.argv[2];
const project = resolve(input ?? join(import.meta.dir, 'fixture'));

const runs = Number(option('runs', input ? '5' : '1'));
if (!Number.isSafeInteger(runs) || runs < 1) throw new Error('Expected a positive --runs count');
const name = option('name', input ? 'result' : 'fixture-' + process.platform);
if (!/^[\w.-]+$/.test(name)) throw new Error('Invalid result name');
const tsconfig = option('tsconfig', 'tsconfig.json');
const vueTscArgs = option('vue-tsc-args', '').split(' ').filter(Boolean);
const tool = join(import.meta.dir, '..');

type Phases = {
	checkMs: number;
	codegenMs: number;
	mapMs: number;
	regeneratedFiles: number;
	vueFiles: number;
};

type Measurement = { exitCode: number; peakRssBytes: number; phaseRss: PhaseRss; phases?: Phases; stdout: string; wallMs: number };

const phasesFile = join(tmpdir(), `vue-check-phases-${process.pid}.json`);
const measure = async (command: string[]): Promise<Measurement> => {
	rmSync(phasesFile, { force: true });
	const started = performance.now();
	const child = Bun.spawn(command, {
		cwd: project,
		env: { ...process.env, VUE_CHECK_PHASES: phasesFile },
		stderr: 'inherit',
		stdout: 'pipe'
	});
	let peak = 0;
	const phaseRss: PhaseRss = { check: 0, codegen: 0, map: 0 };
	const sampler = setInterval(() => {
		const now = sample(child.pid);
		peak = Math.max(peak, now.check + now.codegen + now.map);
		for (const phase of ['check', 'codegen', 'map'] as const) phaseRss[phase] = Math.max(phaseRss[phase], now[phase]);
	}, 20);
	const [stdout, exitCode] = await Promise.all([new Response(child.stdout).text(), child.exited]).finally(() => clearInterval(sampler));
	if (!peak) throw new Error('No process memory samples collected');
	const wallMs = performance.now() - started;
	const phases = existsSync(phasesFile) ? (JSON.parse(readFileSync(phasesFile, 'utf8')) as Phases) : undefined;

	return { exitCode, peakRssBytes: peak, phaseRss, phases, stdout, wallMs };
};

/** Error lines, normalized: the same problems must be reported by both. */
const errorsOf = (stdout: string) =>
	stdout
		.split('\n')
		.filter((line) => /\(\d+,\d+\): error TS\d+|^error TS\d+/.test(line.trim()))
		.map((line) => line.trim())
		.sort();

/* Resolved as Node resolves it from the project: a workspace package finds
 * the monorepo's hoisted install. */
const projectRequire = createRequire(join(project, 'package.json'));
/* VUE_TSC_HEAP_MB: Node's heap limit for vue-tsc. Its default (about 2 GB
 * here) is under what vue-tsc needs on a large project, which then ends in an
 * out-of-memory abort and not a result; such projects raise it in their own
 * scripts. */
const vueTscHeap = process.env.VUE_TSC_HEAP_MB ? [`--max-old-space-size=${process.env.VUE_TSC_HEAP_MB}`] : [];
const tools = {
	'vue-tsc': ['node', ...vueTscHeap, projectRequire.resolve('vue-tsc/bin/vue-tsc.js'), '--noEmit', '-p', tsconfig, ...vueTscArgs],
	'vue-check': [process.execPath, join(tool, 'src/cli.ts'), '-p', tsconfig, ...vueTscArgs],
	'vue-check (1 thread)': [process.execPath, join(tool, 'src/cli.ts'), '-p', tsconfig, '--threads=1', ...vueTscArgs]
} as const;

const results: Record<string, Measurement[]> = {};
for (const [name, command] of Object.entries(tools)) {
	results[name] = [];
	for (let run = 0; run < runs; run++) {
		const result = await measure([...command]);
		results[name].push(result);
		console.error(`${name} run ${run + 1}/${runs}: ${(result.wallMs / 1000).toFixed(2)} s, ${(result.peakRssBytes / 2 ** 20).toFixed(0)} MB`);
	}
}

const median = (values: number[]) => {
	const sorted = [...values].sort((a, b) => a - b);

	return sorted[Math.floor(sorted.length / 2)] ?? 0;
};
const summary = Object.fromEntries(
	Object.entries(results).map(([name, list]) => [
		name,
		{
			errors: errorsOf(list[0]?.stdout ?? '').length,
			medianPeakRssMB: Math.round(median(list.map((item) => item.peakRssBytes)) / 2 ** 20),
			medianWallS: Number((median(list.map((item) => item.wallMs)) / 1000).toFixed(2)),
			...(list[0]?.phases
				? {
						phases: {
							checkMB: Math.round(median(list.map((item) => item.phaseRss.check)) / 2 ** 20),
							checkS: Number((median(list.map((item) => item.phases?.checkMs ?? 0)) / 1000).toFixed(2)),
							codegenMB: Math.round(median(list.map((item) => item.phaseRss.codegen)) / 2 ** 20),
							codegenS: Number((median(list.map((item) => item.phases?.codegenMs ?? 0)) / 1000).toFixed(2)),
							mapMB: Math.round(median(list.map((item) => item.phaseRss.map)) / 2 ** 20),
							regeneratedFiles: list[0].phases.regeneratedFiles,
							mapS: Number((median(list.map((item) => item.phases?.mapMs ?? 0)) / 1000).toFixed(2)),
							vueFiles: list[0].phases.vueFiles
						}
					}
				: {})
		}
	])
);
const oracle = errorsOf(results['vue-tsc']?.[0]?.stdout ?? '');
const ours = errorsOf(results['vue-check']?.[0]?.stdout ?? '');

/*
 * Four ways, so each question is answered on its own, and every answer is an
 * exact equality:
 *
 *   vue-check on the project's own TypeScript vs vue-tsc: is the Vue
 *     handling right? Same TypeScript, so they must agree exactly.
 *   vue-check on bun check vs vue-check on tsc 7.1.2 (the oracle Bun tests
 *     against), on exactly the same generated program: is Bun's checker
 *     right? They must agree exactly.
 *   vue-check on the project's TypeScript vs on tsc 7, again on the same
 *     program: what TypeScript 7 itself changes. By definition, not chosen.
 *   And end to end: vue-check (on bun check) must equal vue-tsc with exactly
 *     those TypeScript 7 changes applied.
 */
const withChecker = async (tsc: string) => {
	rmSync(phasesFile, { force: true });
	const child = Bun.spawn([process.execPath, join(tool, 'src/cli.ts'), '-p', tsconfig, ...vueTscArgs], {
		cwd: project,
		env: { ...process.env, VUE_CHECK_PHASES: phasesFile, VUE_CHECK_TSC: tsc },
		stderr: 'inherit',
		stdout: 'pipe'
	});
	const [stdout, exitCode] = await Promise.all([new Response(child.stdout).text(), child.exited]);

	const errors = errorsOf(stdout);
	return { errors, exitCode, finished: existsSync(phasesFile) && (exitCode === 0 || (exitCode === 2 && errors.length > 0)) };
};
/* The tsc a TypeScript package ships, from its own `bin` (an aliased package
 * such as @typescript/typescript6 names it tsc6). */
const tscOf = (packageJson: string) => {
	const { bin } = JSON.parse(readFileSync(packageJson, 'utf8')) as { bin?: Record<string, string> | string };
	const entry = typeof bin === 'string' ? bin : (bin?.tsc ?? Object.values(bin ?? {})[0] ?? 'bin/tsc');

	return join(dirname(packageJson), entry);
};
/* The TypeScript vue-tsc runs: resolved from the project's vue-tsc. */
const projectTsc = (() => {
	const fromVueTsc = createRequire(projectRequire.resolve('vue-tsc/package.json'));

	return tscOf(fromVueTsc.resolve('typescript/package.json'));
})();

const withProjectTs = await withChecker(projectTsc);
const withTsc7 = await withChecker(tsc7);
const vueHandling = { onlyVueCheck: minus(withProjectTs.errors, oracle), onlyVueTsc: minus(oracle, withProjectTs.errors) };
const bunVsTsc7 = { onlyBunCheck: minus(ours, withTsc7.errors), onlyTsc7: minus(withTsc7.errors, ours) };
const typeScript7Changes = {
	added: minus(withTsc7.errors, withProjectTs.errors),
	removed: minus(withProjectTs.errors, withTsc7.errors)
};
const expected = [...minus(oracle, typeScript7Changes.removed), ...typeScript7Changes.added].sort();
const endToEnd = { onlyExpected: minus(expected, ours), onlyVueCheck: minus(ours, expected) };

/* A run only counts if it actually type-checked: vue-check exits 3 when the
 * generated code didn't parse (nothing was checked), and either tool can
 * crash. Such a run is invalid, never "0 errors". */
const invalid = Object.fromEntries(
	Object.entries(results).map(([name, list]) => [
		name,
		list
			.filter(
				(item) =>
					// vue-tsc (tsc) exits 0, 1 or 2 after a check; vue-check 0 or 2.
					!(name.startsWith('vue-check') ? [0, 2] : [0, 1, 2]).includes(item.exitCode) ||
					(item.exitCode !== 0 && !errorsOf(item.stdout).length) ||
					// vue-check writes its phase report only after a finished check, so a
					// run without one crashed, whatever its exit code says.
					(name.startsWith('vue-check') && !item.phases)
			)
			.map((item) => item.exitCode)
	])
);
// All repetitions and both thread settings must reproduce the same diagnostics.
const unstable = Object.entries(results).flatMap(([name, list]) => {
	const expected = name === 'vue-tsc' ? oracle : ours;
	return list.flatMap(({ stdout }, index) => {
		const actual = errorsOf(stdout);
		return actual.length === expected.length && actual.every((line, i) => line === expected[i])
			? [] : [{ name, run: index + 1 }];
	});
});
const anyInvalid = unstable.length > 0 || Object.values(invalid).some((codes) => codes.length > 0) || !withProjectTs.finished || !withTsc7.finished;

const versionOf = (command: string[]) => {
	const result = Bun.spawnSync(command, { cwd: project, stderr: 'pipe', stdout: 'pipe' });

	const version = result.stdout.toString().trim().split(/\r?\n/)[0];
	if (result.exitCode !== 0 || !version) throw new Error('Cannot obtain version from ' + command.join(' '));
	return version;
};
/* Everything a reader needs to judge or repeat the numbers. */
const environment = {
	bun: Bun.version,
	containerMemoryLimit: (() => {
		try {
			const limit = readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim();

			return limit === 'max' ? 'none' : `${Math.round(Number(limit) / 2 ** 30)} GB`;
		} catch {
			return 'unknown';
		}
	})(),
	cpu: cpus()[0]?.model ?? 'unknown',
	node: versionOf(['node', '--version']),
	platform: process.platform,
	arch: process.arch,
	memoryMetric: process.platform === 'win32' ? 'working set' : 'RSS',
	sampleIntervalMs: 20,
	projectTypeScript: versionOf(['node', projectTsc, '--version']).replace('Version ', ''),
	totalMemoryGB: Math.round(totalmem() / 2 ** 30),
	tsc7: versionOf([tsc7, '--version']).replace('Version ', ''),
	// vue-tsc --version prints TypeScript's version; vue-tsc's own is in its package.
	vueTsc: (() => {
		try {
			return (JSON.parse(readFileSync(projectRequire.resolve('vue-tsc/package.json'), 'utf8')) as { version: string }).version;
		} catch {
			return 'unknown';
		}
	})()
};

const report = {
	environment,
	invalidRuns: invalid,
	unstable,
	oraclesFinished: withProjectTs.finished && withTsc7.finished,
	cores: availableParallelism(),
	/** Same errors as vue-tsc on the same TypeScript, and end to end apart from exactly TypeScript 7's own changes. */
	identical:
		!anyInvalid &&
		vueHandling.onlyVueCheck.length === 0 &&
		vueHandling.onlyVueTsc.length === 0 &&
		endToEnd.onlyExpected.length === 0 &&
		endToEnd.onlyVueCheck.length === 0,
	/** bun check against real tsc 7.1.2, on exactly the same generated code: must be empty both ways. */
	bunCheckMatchesTsc7: !anyInvalid && bunVsTsc7.onlyBunCheck.length === 0 && bunVsTsc7.onlyTsc7.length === 0,
	bunVsTsc7,
	endToEnd,
	typeScript7Changes,
	vueHandling,
	project,
	runs,
	summary
};
mkdirSync(join(tool, 'bench/results'), { recursive: true });
writeFileSync(join(tool, `bench/results/${name}.json`), JSON.stringify(report, null, '\t'));
writeFileSync(join(tool, `bench/results/${name}.raw.json`), JSON.stringify(results));
rmSync(phasesFile, { force: true });
console.log(JSON.stringify(report, null, 2));
if (anyInvalid) process.exitCode = 1;
if (!input) {
	const found = Object.values(results).every(list => list.every(item =>
		errorsOf(item.stdout).some(line => line.startsWith('src/App.vue(2,7): error TS2322:'))
	));
	if (!found || !report.identical || !report.bunCheckMatchesTsc7) process.exitCode = 1;
}
