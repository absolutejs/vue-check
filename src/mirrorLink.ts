import { constants, copyFileSync, linkSync, mkdirSync, readdirSync, realpathSync, statSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';

/** The mirror is recreated for each check. Windows junctions and hard links
 * work on NTFS without granting the user symbolic-link privileges. */
export const mirrorLink = (source: string, target: string) => {
	if (process.platform !== 'win32') return symlinkSync(source, target);
	if (statSync(source).isDirectory()) {
		if (basename(source) === 'node_modules') return mirrorModules(source, target);
		return symlinkSync(source, target, 'junction');
	}
	try {
		linkSync(source, target);
	} catch (error) {
		if (!['EXDEV', 'EPERM', 'ENOTSUP'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
		copyFileSync(source, target, constants.COPYFILE_EXCL);
	}
};

// A relative workspace link such as docs/node_modules/vitepress -> ../..
// can escape a Windows junction into the generated tree. Resolve package
// links from the original folder first. Keep stores and ordinary folders
// intact and descend only one level for scoped packages.
export const mirrorModules = (source: string, target: string, scoped = false): void => {
	const entries = readdirSync(source, { withFileTypes: true });
	if (!entries.some(entry => entry.isSymbolicLink() || (!scoped && entry.name.startsWith('@')))) {
		symlinkSync(source, target, 'junction');
		return;
	}
	mkdirSync(target);
	for (const entry of entries) {
		const original = join(source, entry.name);
		const link = join(target, entry.name);
		if (!scoped && entry.name.startsWith('@') && entry.isDirectory()) {
			mirrorModules(original, link, true);
		} else if (entry.isSymbolicLink()) {
			try {
				const real = realpathSync.native(original);
				if (statSync(real).isDirectory()) symlinkSync(real, link, 'junction');
				else mirrorLink(real, link);
			} catch (error) {
				// A dangling package link is unresolved in the source tree too.
				if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
			}
		} else if (entry.isDirectory()) symlinkSync(original, link, 'junction');
		else mirrorLink(original, link);
	}
};
