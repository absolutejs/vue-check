#!/usr/bin/env bun
import { mirrorLink } from './mirrorLink';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, parse, relative, resolve } from 'node:path';
import { generate, mirrorOf, packagesFolderOf, parseProject } from './generate';
import { serialize } from './serialize';

/*
 * Step one of vue-check, in its own process: Vue's codegen for every .vue
 * file, written to .vue-check/, plus the tsconfig the check runs on. Then it
 * exits, so the memory codegen used (TypeScript, Vue's compiler, every
 * parsed file) is returned before the check starts.
 *
 *   bun src/codegen.ts <root> <tsconfig> [outDir]
 *
 * Writes .vue-check/codegen.json: the source maps as data (see serialize.ts)
 * and any generated file that doesn't parse.
 */

const [root = process.cwd(), tsconfig = join(root, 'tsconfig.json'), outDir = join(root, '.vue-check')] = process.argv.slice(2);
const { codeFeatures, core, extensions, maps, packageImports, references, ts: projectTs, unparsed } = generate({ outDir, root, tsconfig });

/* A generated twin resolves imports from its own folder: bare imports walk up
 * node_modules folders, and the nearest package.json sets a file's module
 * format. So each folder above a generated file's source that has either gets
 * a link to it at the same place in the mirror, and a twin resolves every
 * import to exactly the files its source would. (Only those two: TypeScript
 * follows a link to its real file only for what it resolves through
 * node_modules, so a linked source file would enter the program twice.) */
const linked = new Set<string>();
for (const map of Object.values(maps)) {
	for (let folder = dirname(join(root, map.source)); !linked.has(folder); folder = dirname(folder)) {
		linked.add(folder);
		for (const entry of ['node_modules', 'package.json']) {
			const real = join(folder, entry);
			if (!existsSync(real)) continue;
			const mirrored = join(mirrorOf(outDir, folder), entry);
			mkdirSync(dirname(mirrored), { recursive: true });
			if (!existsSync(mirrored)) mirrorLink(real, mirrored);
		}
		if (folder === parse(folder).root) break;
	}
}

/* Each relative reference directive's target, at the place the generated
 * file looks for it (after the folder links, so a target under node_modules
 * is already reached through them). */
for (const { link, real } of references)
	for (const suffix of ['', '.d.ts', '.ts', '/index.d.ts']) {
		if (!existsSync(real + suffix) || existsSync(link + suffix)) continue;
		mkdirSync(dirname(link + suffix), { recursive: true });
		mirrorLink(real + suffix, link + suffix);
		break;
	}

/* A Vue file inside a package (a linked workspace package's, named by its
 * path in node_modules as vue-tsc names it): its twin's folder isn't named
 * as its own is (see mirrorOf), so the two are joined as roots themselves. */
const packageRoots = [
	...new Set(
		Object.values(maps).flatMap((map) => {
			const folder = packagesFolderOf(join(root, map.source));

			return folder === null ? [] : [folder, mirrorOf(outDir, folder)];
		})
	)
];

/* The project's own options, plus the generated tree as one directory with
 * it. The root files are listed explicitly, in the order tsc lists the
 * project's (each Vue file replaced by its generated TypeScript, in place):
 * the order files enter a program decides the order types are created, and
 * so how TypeScript prints them in messages. */
const generatedFor = new Map(Object.entries(maps).map(([file, map]) => [join(root, map.source), join(root, file)]));
const extendedConfigs = new Map<string, unknown>();
const project = parseProject(projectTs, tsconfig, extensions, extendedConfigs);
const files = project.fileNames.flatMap((file) => {
	if (!extensions.some((extension) => file.endsWith(extension))) return [file];
	const generatedFile = generatedFor.get(resolve(file));

	return generatedFile ? [generatedFile] : [];
});
/* rootDirs joins the trees for relative imports only. A path alias
 * (`@/components/Foo.vue`) gets the same join: each target also points at its
 * twin in .vue-check/, as absolute paths so the base they resolve from can't
 * differ. */
const { options } = project;
const pathsBase = options.baseUrl ?? (options as { pathsBasePath?: string }).pathsBasePath ?? root;
const joined = (target: string) => {
	const absolute = isAbsolute(target) ? target : resolve(pathsBase, target);

	return [absolute, mirrorOf(outDir, absolute)];
};
const aliases: Record<string, string[]> = Object.fromEntries(
	Object.entries(options.paths ?? {}).map(([alias, targets]) => [alias, targets.flatMap(joined)])
);
/* A Vue file imported from a package resolves inside node_modules, past
 * rootDirs: its exact specifier points at its twin (an exact alias is tried
 * before any pattern). */
for (const [specifier, target] of packageImports) aliases[specifier] = [mirrorOf(outDir, target)];
/* TypeScript 7 (bun check) has removed baseUrl. Its documented replacement
 * keeps the meaning: paths are absolute already, and bare imports resolve
 * under baseUrl through a catch-all alias, tried after every other one. */
if (options.baseUrl) aliases['*'] = [...(aliases['*'] ?? []), ...joined('*')];
const paths = Object.keys(aliases).length > 0 ? aliases : undefined;
/* A relative `types` entry resolves from the directory of the config being
 * compiled, which is now .vue-check/: keep it where vue-tsc finds it. */
const types = options.types?.map((entry) => (entry.startsWith('./') || entry.startsWith('../') ? resolve(dirname(tsconfig), entry) : entry));
writeFileSync(
	join(outDir, 'tsconfig.json'),
	JSON.stringify({
		compilerOptions: {
			allowArbitraryExtensions: true,
			// Every file and its generated twin, wherever it is (see mirrorOf).
			rootDirs: [parse(root).root, outDir, ...packageRoots],
			...(paths ? { paths } : {}),
			...(types ? { types } : {}),
			...(options.baseUrl ? { baseUrl: null } : {}),
			/* The project's incremental build file describes its own program
			 * (vue-tsc's). This one is another program on another checker, so it
			 * never reads or replaces that file: a composite project keeps its
			 * build file here (still valid if `--composite false` is passed), and
			 * any other checks without one. */
			...(options.composite
				? { incremental: true, tsBuildInfoFile: join(outDir, 'tsconfig.tsbuildinfo') }
				: options.incremental || options.tsBuildInfoFile
					? { incremental: false, tsBuildInfoFile: null }
					: {})
		},
		extends: tsconfig,
		files: files.map((file) => relative(outDir, file)),
		include: []
	})
);
/* Every diagnostic code the project's TypeScript defines, for the fixed rules
 * (an internal table: without it, every error is decided by Volar itself). */
const diagnostics = (projectTs as unknown as { Diagnostics?: Record<string, { code: number }> }).Diagnostics ?? {};
const diagnosticCodes = [...new Set(Object.values(diagnostics).map((message) => message.code))].sort((a, b) => a - b);
/* What the cache (cache.ts) needs to know this run read: the configs, the
 * folders the tsconfig includes, and the ones its `exclude` names outright. */
const excluded = ((project.raw as { exclude?: unknown } | undefined)?.exclude ?? []) as unknown[];
const reads = {
	configs: [tsconfig, ...extendedConfigs.keys()],
	skipped: excluded.flatMap((entry) => (typeof entry === 'string' && !/[*?]/.test(entry) ? [resolve(dirname(tsconfig), entry)] : [])),
	trees: Object.keys(project.wildcardDirectories ?? {})
};
writeFileSync(join(outDir, 'codegen.json'), JSON.stringify({ ...serialize(maps, codeFeatures, diagnosticCodes), reads, unparsed }));
