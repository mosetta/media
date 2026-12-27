import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { verifyBuild } from '../tools/checkBuild.mjs';

const [phase, stage] = process.argv.slice(2);
const domain = new Map([['stage-cf', 'mosetta.dev'], ['stage-vps', 'mosetta.link']]).get(stage);
assert.ok(domain && ['prepare', 'publish', 'verify'].includes(phase), 'Expected prepare|publish|verify and stage-cf|stage-vps');
const api = 'https://api.' + domain;
const cabinet = 'https://platform.' + domain;
const project = 'media';
const base = 'https://code.' + domain + '/projects/' + project + '/';
const read = async (path) => JSON.parse(await fs.readFile(path, 'utf8'));
const pkg = await read('package.json');
const release = pkg.name + '@' + pkg.version;
const pub = 'dist/public/' + release;
const cli = (...args) => execFileSync('pnpm', ['exec', 'mosetta', ...args], { stdio: 'inherit' });

async function fetchFile(key) {
  const response = await fetch(base + key, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, key);
  return Buffer.from(await response.arrayBuffer());
}

async function hasRemoteIndex(key) {
  const response = await fetch(base + key, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(15000) }).catch(() => null);
  return Boolean(response?.ok);
}

if (phase === 'prepare') {
  const buildArgs = ['build', '--root', '.', '--no-showcase', '--out', 'dist'];
  if (await hasRemoteIndex('index.json')) buildArgs.push('--released', base + 'index.json');
  cli(...buildArgs);
  await fs.writeFile('dist/stage.txt', stage);
}
assert.equal(await fs.readFile('dist/stage.txt', 'utf8'), stage, 'Prepare this stage first');
const manifest = await read(pub + '/manifest.json');
assert.equal(manifest.release, pkg.version);
const { checkedDeps, dialogDep } = verifyBuild('dist', { allowOmittedReleasedDeps: true });
for (const { dep, local } of checkedDeps) {
  if (local) continue;
  const css = (await fetchFile(dep)).toString('utf8');
  assert.ok(css.length > 0, `Expected non-empty remote stylesheet ${dep}`);
  if (dep === dialogDep) {
    assert.match(css, /\.nc-dialog-backdrop\{[^}]*position:\s*fixed/);
  }
}

if (phase === 'publish') {
  const args = ['push', '--root', '.', '--target', stage, '--target-path', 'palettes/' + pkg.name, '--project', project, '--cabinet', cabinet, '--api', api, '--no-build'];
  process.env.MOSETTA_AUTH_ORIGINS = [cabinet, api].join(',');
  cli(...args, '--check');
  cli(...args);
}

if (phase !== 'prepare') {
  for (let attempt = 0; ; attempt++) {
    const remote = JSON.parse(await fetchFile('index.json')).palettes[pkg.name];
    if (remote?.latest === pkg.version) break;
    if (attempt === 5) throw new Error(`The catalog has ${remote?.latest} instead of ${release}`);
    await wait(2000);
  }
  const published = JSON.parse(await fetchFile(release + '/manifest.json'));
  const localIds = new Set(manifest.entities.map(({ id }) => id));
  const remoteIds = new Set(published.entities.map(({ id }) => id));
  assert.equal(remoteIds.size, published.entities.length, 'Duplicate published entity');
  const entities = published.entities.filter(({ id }) => localIds.has(id) || !id.startsWith('deps/'));
  assert.deepEqual({ ...published, entities }, manifest, 'Mismatched palette manifest');
  const pages = await fetchFile(release + '/site-pages.json');
  assert.ok(pages.equals(await fs.readFile(pub + '/site-pages.json')), 'Mismatched managed pages');
}
console.log(`${release} ${phase} succeeded on ${stage}.`);
