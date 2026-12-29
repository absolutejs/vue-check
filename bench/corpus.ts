import { cpSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const bench = import.meta.dir;
const tool = resolve(bench, '..');
const projects = readFileSync(join(bench, 'corpus.txt'), 'utf8')
	.split(/\r?\n/)
	.filter(line => line && !line.startsWith('#'))
	.map(line => {
		const [name, repo, commit, project, workspace, config, flags, heap = ''] = line.split('|');
		if (!name || !repo || !commit || !project || !workspace || !config) throw new Error('Invalid corpus row: ' + line);
		return { name, repo, commit, project, workspace, config, flags: flags ?? '', heap };
	});

const exec = async (cmd: string[], cwd = tool, env: Record<string, string> = {}, quiet = false) => {
	const child = Bun.spawn(cmd, { cwd, env: { ...process.env, ...env }, stdout: quiet ? 'ignore' : 'inherit', stderr: 'inherit' });
	if (await child.exited !== 0) throw new Error('Failed: ' + cmd.join(' '));
};

export async function corpus(action: 'setup' | 'sweep', args: string[]) {
	const [directory, ...options] = args;
	if (!directory || directory.startsWith('-')) throw new Error('Expected a corpus directory');
	const dir = resolve(directory);
	const native = options.includes('--inside-vm');
	if (!native && process.platform !== 'linux')
		throw new Error('Use --inside-vm inside an isolated Windows VM. See bench/README.md.');
	const only = options.find(arg => arg.startsWith('--only='))?.slice(7);
	const plantedName = 'vue-pure-admin-planted-errors';
	const base = only === plantedName ? 'vue-pure-admin' : only;
	const selected = projects.filter(p => !only || p.name === base);
	if (!selected.length && only !== 'conformance') throw new Error('Unknown corpus project: ' + only);
	const runs = options.find(arg => arg.startsWith('--runs=')) ?? '--runs=1';
	if (!/^--runs=[1-9]\d*$/.test(runs)) throw new Error('Invalid run count');
	const bun = process.env.BUN_BINARY || process.execPath;
	const docker = native ? [] : ['docker', 'run', '--rm', '--user', process.getuid!() + ':' + process.getgid!(),
		'-e', 'HOME=/tmp', '-v', bun + ':/usr/local/bin/bun:ro', '-w', '/project'];
	const install = (folder: string) => native
		? exec([bun, 'install', '--ignore-scripts'], folder)
		: exec([...docker, '--memory', '6g', '-v', folder + ':/project', 'node:22-bookworm', 'bun', 'install', '--ignore-scripts']);
	const checkout = async (repo: string, commit: string, folder: string) => {
		if (!existsSync(join(folder, '.git'))) {
			await exec(['git', 'init', '-q', folder]);
			await exec(['git', 'fetch', '-q', '--depth', '1', 'https://github.com/' + repo + '.git', commit], folder);
			await exec(['git', '-c', 'core.autocrlf=false', 'checkout', '-q', 'FETCH_HEAD'], folder);
		}
		const head = Bun.spawnSync(['git', 'rev-parse', 'HEAD'], { cwd: folder });
		if (head.stdout.toString().trim() !== commit) throw new Error('Wrong commit in ' + folder);
	};
	const conformance = join(dir, 'conformance');
	const planted = join(dir, 'pure-admin-planted');
	const original = join(dir, 'vue-pure-admin');
	if (action === 'setup') {
		if (!only && (existsSync(planted) || existsSync(conformance))) throw new Error('Use a fresh corpus directory for full setup');
		mkdirSync(dir, { recursive: true });
		const installed = new Set<string>();
		for (const p of selected) {
			const root = p.project.split('/')[0]!;
			await checkout(p.repo, p.commit, join(dir, root));
			const folder = join(dir, p.workspace === '-' ? p.project : p.workspace);
			if (installed.has(folder)) continue;
			// Some pnpm workspaces have Git dependencies whose integrity values
			// Bun cannot import. Keep the repository's lockfile and verify it with pnpm.
			if (native && process.env.BENCH_PNPM)
				await exec([process.env.BENCH_PNPM, 'install', '--frozen-lockfile', '--ignore-scripts'], folder);
			else await install(folder);
			installed.add(folder);
		}
		if (!only || only === plantedName) {
			cpSync(original, planted, {
				recursive: true,
				filter: path => !['.git', 'node_modules', '.vue-check'].includes(basename(path))
			});
			await exec([bun, join(bench, 'mutate.ts'), planted, '--count=240']);
			if (native) symlinkSync(join(original, 'node_modules'), join(planted, 'node_modules'), 'junction');
		}
		if (only && only !== 'conformance') return;
		const language = join(dir, 'language-tools');
		await checkout('vuejs/language-tools', '31e5f342f9b505056e807b97c478c366df9d2eee', language);
		mkdirSync(conformance);
		for (const entry of ['tsc', 'tsconfig.base.json'])
			cpSync(join(language, 'test-workspace', entry), join(conformance, entry), { recursive: true });
		writeFileSync(join(conformance, 'package.json'), JSON.stringify({ private: true, devDependencies: {
			typescript: '5.9.3', vue: '3.6.0-rc.6', 'vue-component-type-helpers': '3.3.14', 'vue-tsc': '3.3.14'
		} }));
		await install(conformance);
		return;
	}

	const results = join(bench, 'results');
	mkdirSync(results, { recursive: true });
	const measure = async (project: string, name: string, flags: string[], env: Record<string, string>) => {
		const result = native ? process.platform + '-' + name : name;
		try {
			await exec(native
				? [bun, join(bench, 'run.ts'), project, '--name=' + result, ...flags]
				: ['timeout', '1500', join(bench, 'run-in-docker.sh'), project, result, ...flags], tool, { ...env, BUN_BINARY: bun }, true);
			// Read only after this run succeeds, so stale results cannot mask a failure.
			const report = JSON.parse(readFileSync(join(results, result + '.json'), 'utf8'));
			const oracle = report.summary['vue-tsc'];
			const ours = report.summary['vue-check'];
			console.log(name, JSON.stringify({
				identical: report.identical, bunCheckMatchesTsc7: report.bunCheckMatchesTsc7,
				oraclesFinished: report.oraclesFinished, vueTsc: oracle.errors,
				handling: { onlyVueCheck: report.vueHandling.onlyVueCheck.length, onlyVueTsc: report.vueHandling.onlyVueTsc.length },
				e2e: { onlyExpected: report.endToEnd.onlyExpected.length, onlyVueCheck: report.endToEnd.onlyVueCheck.length },
				s: [oracle.medianWallS, ours.medianWallS, oracle.medianPeakRssMB, ours.medianPeakRssMB]
			}));
		} catch (error) {
			console.error(name, 'RUN FAILED', error);
			process.exitCode = 1;
		}
	};
	for (const p of selected) {
		if (only === plantedName) break;
		await measure(join(dir, p.project), p.name, [runs, '--tsconfig=' + p.config, '--vue-tsc-args=' + p.flags], {
			VUE_TSC_HEAP_MB: p.heap, WORKSPACE: p.workspace === '-' ? '' : join(dir, p.workspace)
		});
	}
	if (!only || only === plantedName) await measure(planted, plantedName, ['--runs=1', '--vue-tsc-args=--skipLibCheck'],
		{ MODULES: join(original, 'node_modules') });
	if (only && only !== 'conformance') return;
	if (native) await exec([bun, join(bench, 'conformance.ts'), conformance, '--jobs=4', '--native']);
	else await exec([...docker, '--network', 'none', '--memory', process.env.MEMORY || '10g',
		'-e', 'VUE_CHECK_VERIFY_SPANS=' + (process.env.VUE_CHECK_VERIFY_SPANS ?? ''), '-v', conformance + ':/project',
		'-v', tool + ':/tool:ro', '-v', results + ':/tool/bench/results', 'node:22-bookworm',
		'bun', '/tool/bench/conformance.ts', '/project', '--jobs=4']);
}
