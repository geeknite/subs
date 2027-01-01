#!/usr/bin/env node
// Client-only anti-adblock wall (admin#405). Does NOTHING unless GN_WALL=1.
//   GN_WALL=1 node scripts/wall.mjs [--root <dir>]
// Copies the 4 client files (copy-client from ../wall) into gn-wall/ and rewrites the HTML:
// drops gn-ads.js and gn-paywall.js and loads gn-wall/standalone.js, which asks the session first.
// Idempotent. Revert = git revert of the commit that holds the result.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const PAGES = ['index.html', 'legal.html', 'privacy.html'];
// Publisher id from ads.txt (google.com, pub-...). The wall injects the AdSense tag itself.
const CONFIG = { appId: 'subs', lang: 'en', defaultLang: 'en', adLoader: { type: 'adsense', client: 'ca-pub-2992269112655291' } };
const BLOCK =
  '    <!-- gn-wall (admin#405): client-only wall; loads AdSense after the session answer -->\n' +
  `    <script type="application/json" id="gn-wall-config">${JSON.stringify(CONFIG)}</script>\n` +
  '    <script type="module" src="gn-wall/standalone.js"></script>\n';

const OLD_ADS = /[ \t]*<!-- AdSense loaded via shared[^>]*-->\r?\n/;
const OLD_ADS_TAG = /[ \t]*<script async src="https:\/\/blog\.geeknite\.com\/assets\/js\/gn-ads\.js[^"]*"><\/script>\r?\n/;
const OLD_PAYWALL = /[ \t]*<!-- Anti-adblock wall, right beside[\s\S]*?-->\r?\n[ \t]*<script async src="https:\/\/blog\.geeknite\.com\/assets\/js\/gn-paywall\.js[^"]*"><\/script>\r?\n/;

export function rewriteHtml(html) {
  if (html.includes('id="gn-wall-config"')) return html;
  const out = html.replace(OLD_ADS, '').replace(OLD_ADS_TAG, '').replace(OLD_PAYWALL, '');
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  return out.replace(/([ \t]*)<\/head>/, (m) => BLOCK.replace(/\n/g, nl) + m);
}

export async function run({ root, env = process.env, log = console.log } = {}) {
  if (env.GN_WALL !== '1') {
    log('gn-wall: GN_WALL is not 1, nothing changed');
    return false;
  }
  const wallDir = env.GN_WALL_DIR || fileURLToPath(new URL('../../wall', import.meta.url));
  const copier = join(wallDir, 'scripts', 'copy-client.mjs');
  if (!existsSync(copier)) throw new Error(`gn-wall: ${copier} not found (set GN_WALL_DIR)`);
  const { copyWallClient } = await import(pathToFileURL(copier).href);
  for (const f of copyWallClient(join(root, 'gn-wall'))) log(`gn-wall: ${f}`);
  for (const page of PAGES) {
    const file = join(root, page);
    const before = readFileSync(file, 'utf8');
    const after = rewriteHtml(before);
    if (after !== before) writeFileSync(file, after);
    log(`gn-wall: ${page} ${after === before ? 'unchanged' : 'rewritten'}`);
  }
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--root');
  const root = i > 0 ? resolve(process.argv[i + 1]) : fileURLToPath(new URL('..', import.meta.url));
  run({ root }).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
