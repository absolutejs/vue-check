import { expect, test } from 'bun:test';

test.skipIf(!['linux', 'win32'].includes(process.platform))('memory sample includes a live child and its parent', async () => {
	const { sample } = await import('../bench/memory');
	// Wait for the child to touch its allocation before sampling both PIDs.
	const child = Bun.spawn([process.execPath, '-e', `
		globalThis.bytes = new Uint8Array(32 * 1024 * 1024).fill(1);
		console.log("ready");
		await Bun.sleep(4000);
	`], { stdout: 'pipe' });
	try {
		const first = await child.stdout.getReader().read();
		expect(first.done).toBe(false);
		const total = (pid: number) => Object.values(sample(pid)).reduce((a, b) => a + b, 0);
		const childBytes = total(child.pid);
		expect(childBytes).toBeGreaterThan(32 * 1024 * 1024);
		expect(total(process.pid)).toBeGreaterThan(childBytes + process.memoryUsage.rss() * 0.8);
	} finally {
		child.kill();
		await child.exited;
	}
});
