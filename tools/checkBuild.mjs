import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const { name, version } = read('package.json');
const out = mkdtempSync(join(tmpdir(), 'mosetta-media-build-'));
try {
  execFileSync('pnpm', ['exec', 'mosetta', 'build', '--root', '.', '--standalone', '--out', out], { stdio: 'inherit' });
  const dir = join(out, 'public', `${name}@${version}`);
  const manifest = read(join(dir, 'manifest.json'));
  assert.equal(manifest.pkg, name);
  assert.equal(manifest.release, version);
  const actual = manifest.entities.filter((e) => e.reference.type === 'component').map((e) => e.reference.name).sort();
  const expected = globSync('tiles/**/*.component.tsx').map((file) => basename(file, '.component.tsx')).sort();
  assert.deepEqual(actual, expected);
} finally {
  rmSync(out, { recursive: true, force: true });
}
