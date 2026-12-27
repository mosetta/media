import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

export function verifyBuild(out, { allowOmittedReleasedDeps = false } = {}) {
  const { name, version } = read('package.json');
  const palette = `${name}@${version}`;
  const dir = join(out, 'public', palette);
  const manifest = read(join(dir, 'manifest.json'));
  assert.equal(manifest.pkg, name);
  assert.equal(manifest.release, version);
  const actual = manifest.entities.filter((e) => e.reference.type === 'component').map((e) => e.reference.name).sort();
  const expected = globSync('tiles/**/*.component.tsx').map((file) => basename(file, '.component.tsx')).sort();
  assert.deepEqual(actual, expected);

  const component = (tile) => manifest.entities.find((e) => e.id === `${palette}/${tile}/component`);
  assert.equal(component('mediaLink').extendsSlot.target, 'workbench.sidebar.links');

  const mediaDeps = component('media').dependencies;
  const requiredCss = [
    /^deps\/@mosetta\/ui@[^/]+\/css\/dialog\.css$/,
    /^deps\/@mosetta\/ui@[^/]+\/css\/composer\.css$/,
    /^deps\/@mosetta\/ui@[^/]+\/css\/select\.css$/,
    /^deps\/@mosetta\/media-picker@[^/]+\/css\/styles\.css$/,
  ];
  const checkedDeps = [];
  for (const pattern of requiredCss) {
    const dep = mediaDeps.find((entry) => pattern.test(entry));
    assert.ok(dep, `Expected media component dependencies to include ${pattern}, got: ${mediaDeps.join(', ')}`);
    const localPath = join(out, 'public', dep);
    if (!existsSync(localPath)) {
      assert.ok(allowOmittedReleasedDeps, `Expected emitted stylesheet ${dep} in standalone build`);
      checkedDeps.push({ dep, local: false });
      continue;
    }
    const css = readFileSync(localPath, 'utf8');
    assert.ok(css.length > 0, `Expected non-empty stylesheet ${dep}`);
    checkedDeps.push({ dep, local: true });
  }
  const dialogDep = mediaDeps.find((entry) => /^deps\/@mosetta\/ui@[^/]+\/css\/dialog\.css$/.test(entry));
  const dialogLocalPath = join(out, 'public', dialogDep);
  if (existsSync(dialogLocalPath)) {
    assert.match(readFileSync(dialogLocalPath, 'utf8'), /\.nc-dialog-backdrop\{[^}]*position:\s*fixed/);
  }

  const mediaCss = readFileSync(join(dir, 'media', 'media.styles.css'), 'utf8');
  assert.match(mediaCss, /\.wb-media-page\{[^}]*overflow-y:\s*auto/);
  assert.match(mediaCss, /\.wb-media-page\{[^}]*padding:\s*24px\s+28px\s+48px/);

  const pages = read(join(dir, 'site-pages.json'));
  assert.equal(pages.palette, name);
  assert.equal(pages.version, version);
  assert.equal(pages.entries.length, 1);
  const [entry] = pages.entries;
  assert.equal(entry.kind, 'pages');
  assert.equal(entry.name, 'workbenchMedia');
  assert.equal(entry.document.pattern, '/workbench/media');
  assert.match(entry.document.reference, /^@mosetta\/editor@\d+\.\d+\.\d+\/page$/);
  assert.equal(entry.document.fallback, entry.document.reference.replace('/page', '/hostFallback'));
  const [shell] = entry.document.children;
  assert.equal(shell.reference, '@mosetta/editor@live/workbench/prefab');
  assert.equal(shell.children[0].reference, `${palette}/media`);
  return { checkedDeps, dialogDep };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = mkdtempSync(join(tmpdir(), 'mosetta-media-build-'));
  try {
    execFileSync('pnpm', ['exec', 'mosetta', 'build', '--root', '.', '--standalone', '--out', out], { stdio: 'inherit' });
    verifyBuild(out);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
