import { constants, copyFileSync, linkSync, statSync, symlinkSync } from 'node:fs';

/** The mirror is recreated for each check. Windows junctions and hard links
 * work on NTFS without granting the user symbolic-link privileges. */
export const mirrorLink = (source: string, target: string) => {
	if (process.platform !== 'win32') return symlinkSync(source, target);
	if (statSync(source).isDirectory()) return symlinkSync(source, target, 'junction');
	try {
		linkSync(source, target);
	} catch (error) {
		if (!['EXDEV', 'EPERM', 'ENOTSUP'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
		copyFileSync(source, target, constants.COPYFILE_EXCL);
	}
};
