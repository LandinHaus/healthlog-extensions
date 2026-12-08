import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const run = (file: string) =>
  spawnSync(process.execPath, [join(import.meta.dirname, 'vocabulary.ts'), file], { encoding: 'utf8' });

test('fails on the planted word and allows the disclaimer', () => {
  const fixture = join(import.meta.dirname, 'fixtures', 'planted.md');
  const result = run(fixture);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /planted\.md:5: "arrhythmia"/);
  assert.match(result.stdout, /planted\.md:6: "atrial fibrillation"/);
  assert.doesNotMatch(result.stdout, /:3:/);
});

test('passes a file without those words', () => {
  assert.equal(run(join(import.meta.dirname, '..', 'ARCHITECTURE.md')).status, 0);
});
