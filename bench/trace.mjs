// A bounded resolution trace for investigating a corpus mismatch. Run only
// inside an isolated runner, after the last check has produced its mirror.
import { createRequire } from 'node:module';
import { readFileSync, realpathSync, readlinkSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const project = JSON.parse(readFileSync(process.argv[2], 'utf8')).project;
const read = file => JSON.parse(readFileSync(join(project, '.vue-check', file), 'utf8'));
const req = createRequire(join(project, 'package.json'));
const ts = createRequire(req.resolve('vue-tsc/package.json'))('typescript');
const config = join(project, '.vue-check', 'tsconfig.json');
const { options } = ts.getParsedCommandLineOfConfigFile(config, {}, ts.sys);
const maps = read('codegen.json').maps;
const seen = new Set();
const show = path => {
	try { return realpathSync(path) + ' -> ' + readlinkSync(path); }
	catch { return existsSync(path) ? realpathSync(path) : 'absent'; }
};
for (const [file, map] of Object.entries(maps)) {
	const generated = resolve(project, file);
	const source = resolve(project, map.source);
	const text = readFileSync(generated, 'utf8');
	if (!seen.size) console.log('Reference:', text.split('\n')[0], 'rootDirs:', options.rootDirs?.slice(0, 2));
	for (const {fileName: name} of ts.preProcessFile(text, true, true).importedFiles) {
		if (seen.has(name) || seen.size >= 5 || name.endsWith('.vue')) continue;
		const lookup = path => ts.resolveModuleName(name, path.replaceAll('\\\\', '/'), options, ts.sys).resolvedModule?.resolvedFileName;
		const expected = lookup(source);
		const actual = lookup(generated);
		if (expected === actual || !expected) continue;
		seen.add(name);
		console.log({ name, source, generated, expected, actual });
		for (const start of [source, generated]) {
			for (let folder = dirname(start); folder !== dirname(folder); folder = dirname(folder)) {
				const modules = join(folder, 'node_modules');
				if (existsSync(modules)) console.log(modules, show(modules), show(join(modules, name)));
			}
		}
	}
}
console.log('Distinct examples:', seen.size);
