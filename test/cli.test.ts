import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('setup under rootDir is checked without hiding real out-of-root imports', () => {
	const cwd = mkdtempSync(join(tmpdir(), 'vue-check-root-'));
	try {
		mkdirSync(join(cwd, 'src'));
		writeFileSync(join(cwd, "package.json"), "{}");
		writeFileSync(join(cwd, 'tsconfig.json'), JSON.stringify({
			compilerOptions: { rootDir: 'src', strict: true, types: [], skipLibCheck: true, module: 'preserve' },
			include: ['src']
		}));
		const check = (source: string) => {
			writeFileSync(join(cwd, 'src/App.vue'), source);
			const result = Bun.spawnSync([process.execPath, join(import.meta.dir, '../src/cli.ts'), '--no-cache'], { cwd });
			if (![0, 2, 3].includes(result.exitCode)) throw new Error(result.stderr.toString());
			return [result.exitCode, result.stdout.toString().trim()];
		};
		expect(check('<script setup lang="ts">const n: string = 1</script>')).toEqual([
			2, "src/App.vue(1,31): error TS2322: Type 'number' is not assignable to type 'string'."
		]);
		expect(check('<script setup lang="ts">const n: number = 1</script>')).toEqual([0, '']);
		expect(check('<script setup lang="ts">\nconst n: string = 1\n</script>')[1]).toContain('src/App.vue(2,7): error TS2322');
		writeFileSync(join(cwd, 'outside.ts'), 'export const x = 1');
		expect(check('<script setup lang="ts">\nimport {x} from "../outside"\n</script>')[0]).not.toBe(0);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}, 30000);
