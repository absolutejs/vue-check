import { dlopen, ptr } from 'bun:ffi';
import type { PhaseRss } from './memory';

if (process.arch !== 'x64' && process.arch !== 'arm64') throw new Error('Windows sampling requires 64-bit Bun');
const kernel = dlopen('kernel32.dll', {
	CreateToolhelp32Snapshot: { args: ['u32', 'u32'], returns: 'i64' },
	Process32FirstW: { args: ['i64', 'ptr'], returns: 'i32' },
	Process32NextW: { args: ['i64', 'ptr'], returns: 'i32' },
	OpenProcess: { args: ['u32', 'i32', 'u32'], returns: 'i64' },
	K32GetProcessMemoryInfo: { args: ['i64', 'ptr', 'u32'], returns: 'i32' },
	CloseHandle: { args: ['i64'], returns: 'i32' }
}).symbols;
const { NtQueryInformationProcess } = dlopen('ntdll.dll', {
	NtQueryInformationProcess: { args: ['i64', 'u32', 'ptr', 'u32', 'ptr'], returns: 'i32' }
}).symbols;

// PROCESSENTRY32W on Win64. Snapshot process IDs only, then open just the
// benchmark subtree. Each handle is released even when a process exits.
const entry = new Uint32Array(568 / 4);
entry[0] = entry.byteLength;
const tree = (root: number) => {
	const snapshot = kernel.CreateToolhelp32Snapshot(2, 0); // TH32CS_SNAPPROCESS
	if (snapshot === -1n) throw new Error('Failed to snapshot Windows processes');
	const children = new Map<number, number[]>();
	try {
		if (!kernel.Process32FirstW(snapshot, ptr(entry))) throw new Error('Cannot enumerate Windows processes');
		do {
			const pid = entry[2]!;
			const parent = entry[8]!;
			const list = children.get(parent);
			if (list) list.push(pid);
			else children.set(parent, [pid]);
		} while (kernel.Process32NextW(snapshot, ptr(entry)));
	} finally {
		kernel.CloseHandle(snapshot);
	}
	const pids = new Set([root]);
	for (const pid of pids) for (const child of children.get(pid) ?? []) pids.add(child);
	return pids;
};

// ProcessCommandLineInformation returns a UNICODE_STRING followed by its text.
const command = Buffer.alloc(65536 + 16);
const phaseOf = (handle: bigint) => {
	if (NtQueryInformationProcess(handle, 60, ptr(command), command.length, null) !== 0) return 'map';
	const argv = command.toString('utf16le', 16, 16 + command.readUInt16LE(0));
	if (/[\\/]codegen\.ts["\s]/i.test(argv)) return 'codegen';
	if (/\s"?check"?\s|[\\/]tsc(?:\.exe)?["\s]/i.test(argv)) return 'check';
	return 'map';
};

const counters = Buffer.alloc(72); // PROCESS_MEMORY_COUNTERS
export const sample = (root: number): PhaseRss => {
	const now = { check: 0, codegen: 0, map: 0 };
	for (const pid of tree(root)) {
		const handle = kernel.OpenProcess(0x410, 0, pid); // QUERY_INFORMATION | VM_READ
		if (!handle) continue;
		try {
			if (kernel.K32GetProcessMemoryInfo(handle, ptr(counters), counters.length))
				now[phaseOf(handle)] += Number(counters.readBigUInt64LE(16)); // WorkingSetSize
		} finally {
			kernel.CloseHandle(handle);
		}
	}
	return now;
};
