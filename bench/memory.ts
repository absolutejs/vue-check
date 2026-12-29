export type PhaseRss = Record<'check' | 'codegen' | 'map', number>;

if (process.platform !== 'linux' && process.platform !== 'win32') throw new Error('Benchmark memory sampling requires Linux or Windows');
export const { sample } = process.platform === 'win32' ? await import('./windows') : await import('./linux');
