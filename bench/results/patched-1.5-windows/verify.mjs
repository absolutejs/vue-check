import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const json = name => JSON.parse(read(name));
const projects = read('../../corpus.txt').split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => line.split('|')[0]);
assert.equal(projects.length, 20);
const conformance = json('stock-win32-conformance.json');
assert.deepEqual(conformance, json('patched-win32-conformance.json'));
assert.equal(conformance.cases, 252);
assert.equal(conformance.bunMatchesTsc7, 252);
assert.deepEqual(conformance.failing.map(test => test.name), ['_failed_#4569']);

function diagnostics(report) {
  const { environment, cores, runs, project, summary, ...comparisons } = report;
  assert.ok(report.oraclesFinished && report.bunCheckMatchesTsc7);
  assert.deepEqual(report.unstable, []);
  for (const invalid of Object.values(report.invalidRuns)) assert.deepEqual(invalid, []);
  return { comparisons, counts: Object.values(summary).map(mode => mode.errors) };
}
for (const name of [...projects, 'vue-pure-admin-planted-errors']) {
  const pair = ['stock', 'patched'].map(runtime => {
    const stem = runtime + '-win32-' + name;
    const report = json(stem + '.json');
    const raw = json(stem + '.raw.json');
    assert.equal(report.environment.platform, 'win32');
    assert.equal(report.environment.bun, runtime === 'stock' ? '1.5.0' : '1.5.0+absolute.1');
    assert.equal(report.environment.node, 'v26.15.1');
    const output = ['vue-tsc', 'vue-check', 'vue-check (1 thread)'].map(mode => {
      assert.equal(raw[mode].length, 1);
      const [{ exitCode, stdout }] = raw[mode];
      return { exitCode, stdout };
    });
    return { diagnostics: diagnostics(report), output };
  });
  assert.deepEqual(pair[0], pair[1], name);
  if (projects.includes(name)) {
    assert.deepEqual(pair[0].diagnostics, diagnostics(json('../bun-1.5.0/win32/' + name + '.json')), name);
  } else assert.deepEqual(pair[0].diagnostics.counts, [220, 226, 226]);
}
console.log('Matched all 20 projects, planted diagnostics and 252 conformance results.');
