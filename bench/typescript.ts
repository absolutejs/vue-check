import { dirname, join } from 'node:path';

const platformPackage = '@typescript/typescript-' + process.platform + '-' + process.arch;
export const tsc7 = join(dirname(require.resolve(platformPackage + '/package.json')), 'lib', process.platform === 'win32' ? 'tsc.exe' : 'tsc');
