// node --test test/   (runs on a temporary copy; never touches the repo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const PAGES = ['index.html', 'legal.html', 'privacy.html'];

function tmpCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'subs-wall-'));
  cpSync(repo, dir, { recursive: true, filter: (s) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(s) });
  return dir;
}
function run(dir, env) {
  const base = { ...process.env };
  delete base.GN_WALL;
  return execFileSync(process.execPath, [join(dir, 'scripts', 'wall.mjs'), '--root', dir], {
    env: { ...base, GN_WALL_DIR: join(repo, '..', 'wall'), ...env },
    encoding: 'utf8',
  });
}
const read = (dir, f) => readFileSync(join(dir, f), 'utf8');

test('off (no GN_WALL, or GN_WALL=0): nothing changes', () => {
  const dir = tmpCopy();
  try {
    for (const env of [{}, { GN_WALL: '0' }]) {
      run(dir, env);
      assert.ok(!existsSync(join(dir, 'gn-wall')));
      for (const p of PAGES) assert.equal(read(dir, p), read(repo, p));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('on: standalone present, no old loader, idempotent', () => {
  const dir = tmpCopy();
  try {
    run(dir, { GN_WALL: '1' });
    for (const f of ['standalone.js', 'popup.js', 'detect.js', 'strings.js']) assert.ok(existsSync(join(dir, 'gn-wall', f)));
    for (const p of PAGES) {
      const html = read(dir, p);
      assert.match(html, /<script type="module" src="gn-wall\/standalone\.js"><\/script>/);
      assert.match(html, /id="gn-wall-config"/);
      assert.doesNotMatch(html, /gn-ads\.js|gn-paywall\.js|pagead2\.googlesyndication|AdSense loaded via/);
      assert.match(html, /gn-analytics\.js/);
    }
    assert.match(read(dir, 'index.html'), /app\.js\?v=/);
    const once = PAGES.map((p) => read(dir, p));
    run(dir, { GN_WALL: '1' });
    assert.deepEqual(PAGES.map((p) => read(dir, p)), once);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('committed pages are still the off state', () => {
  for (const p of PAGES) assert.match(read(repo, p), /gn-ads\.js/);
  assert.ok(!existsSync(join(repo, 'gn-wall')));
});
