import { readFileSync, readdirSync } from 'node:fs';
import type { PhaseRss } from './memory';

const rssOf = (pid: number) => {
	try {
		const status = readFileSync(`/proc/${pid}/status`, 'utf8');

		return Number(/VmRSS:\s+(\d+)/.exec(status)?.[1] ?? 0) * 1024;
	} catch {
		return 0;
	}
};
const childrenOf = (pid: number): number[] => {
	try {
		return readdirSync(`/proc/${pid}/task`).flatMap((task) =>
			readFileSync(`/proc/${pid}/task/${task}/children`, 'utf8').split(' ').filter(Boolean).map(Number)
		);
	} catch {
		return [];
	}
};
const treePids = (pid: number): number[] => [pid, ...childrenOf(pid).flatMap(treePids)];
/* Which vue-check step a process is: its own codegen process, the checker
 * (bun check or tsc), or the CLI itself (mapping errors back). */
const phaseOf = (pid: number): 'check' | 'codegen' | 'map' => {
	try {
		const argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
		if (argv.some((value) => value.endsWith('/codegen.ts'))) return 'codegen';
		if (argv[1] === 'check' || argv.some((value) => value.endsWith('/tsc'))) return 'check';
	} catch {
		// Exited between samples.
	}

	return 'map';
};

export const sample = (root: number): PhaseRss => {
	const now = { check: 0, codegen: 0, map: 0 };
	for (const pid of new Set(treePids(root))) now[phaseOf(pid)] += rssOf(pid);
	return now;
};
