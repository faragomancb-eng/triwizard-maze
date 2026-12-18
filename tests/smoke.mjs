import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const assert = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
};

// 1. Verify all JS modules parse cleanly with Node
const jsFiles = [
  'src/three-core.js',
  'src/world.js',
  'src/magic.js',
  'src/music.js',
  'src/share-card.js',
  'src/analytics.js',
  'src/app.js',
  'worker/analytics-worker.js',
];
for (const rel of jsFiles) {
  const full = path.join(root, rel);
  assert(fs.existsSync(full), `${rel} exists`);
  execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
}
console.log(`PASS: All ${jsFiles.length} JS modules syntax-checked cleanly`);

// 2. Verify zero external CDN dependencies in HTML/CSS/JS
const checkFiles = ['index.html', 'stats.html', 'css/main.css', 'src/app.js', 'src/world.js', 'src/share-card.js'];
const bannedRe = /(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)/i;
for (const rel of checkFiles) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  assert(!bannedRe.test(txt), `${rel} has zero external CDN dependencies`);
}

// 3. Verify all required local assets exist and meet lightweight mobile budget
const requiredAssets = [
  'assets/fonts/Vazirmatn-Variable.woff2',
  'assets/fonts/ArefRuqaa-Bold.woff2',
  'assets/textures/atlas.webp',
  'assets/textures/portrait_harry.webp',
  'assets/textures/portrait_voldemort.webp',
  'assets/textures/night_sky.webp',
  'assets/textures/tiles.webp',
  'assets/audio/maze-theme.mp3',
  'assets/audio/duel-theme.mp3',
];
let initialBytes = 0;
let audioBytes = 0;
for (const rel of requiredAssets) {
  const full = path.join(root, rel);
  assert(fs.existsSync(full), `Asset ${rel} exists`);
  const sz = fs.statSync(full).size;
  if (rel.startsWith('assets/audio/')) audioBytes += sz;
  else initialBytes += sz;
}
for (const rel of ['index.html', 'css/main.css', 'src/three-core.js', 'src/world.js', 'src/magic.js', 'src/music.js', 'src/share-card.js', 'src/analytics.js', 'src/app.js']) {
  initialBytes += fs.statSync(path.join(root, rel)).size;
}
const initialMB = (initialBytes / (1024 * 1024)).toFixed(2);
const audioKB = (audioBytes / 1024).toFixed(1);
assert(initialBytes < 1.6 * 1024 * 1024, `Initial load bundle is ${initialMB} MB (< 1.6 MB budget; was 13.19 MB!)`);
assert(audioBytes < 700 * 1024, `Lazy audio pack is ${audioKB} KB (< 700 KB budget)`);

// 4. Verify Worker handles CORS, valid collect, invalid event, and stats auth cleanly
const workerMod = await import('../worker/analytics-worker.js');
const inserted = [];
const fakeEnv = {
  STATS_KEY: 'secret123',
  DB: {
    prepare(sql) {
      return {
        async first() { return { uniq: 3, best_sec: 42 }; },
        bind(...args) {
          return {
            async run() { inserted.push({ sql, args }); return { success: true }; },
            async all() { return { results: [] }; },
            async first() { return { uniq: 3, best_sec: 42 }; },
          };
        },
      };
    },
  },
};

const rCollect = await workerMod.default.fetch(
  new Request('https://example.workers.dev/collect', {
    method: 'POST',
    headers: { 'User-Agent': 'Mozilla/5.0 Mobile' },
    body: JSON.stringify({ event: 'pageview', vid: '2026-12-18-abc', src: 'telegram', dev: 'mobile', stage: 3 }),
  }),
  fakeEnv
);
assert(rCollect.status === 204 && inserted.length === 1, 'Worker /collect records valid event cleanly');

const rBad = await workerMod.default.fetch(
  new Request('https://example.workers.dev/collect', {
    method: 'POST',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({ event: 'evil_drop_table' }),
  }),
  fakeEnv
);
assert(rBad.status === 400, 'Worker /collect rejects unknown event names');

const rUnauth = await workerMod.default.fetch(new Request('https://example.workers.dev/stats'), fakeEnv);
assert(rUnauth.status === 401, 'Worker /stats rejects unauthorized requests');

const rAuth = await workerMod.default.fetch(
  new Request('https://example.workers.dev/stats?days=14', { headers: { 'X-Stats-Key': 'secret123' } }),
  fakeEnv
);
const statsJson = await rAuth.json();
assert(rAuth.status === 200 && statsJson.ok === true && statsJson.summary.fastestVoldemortSec === 42, 'Worker /stats returns authenticated JSON report');

console.log('\nALL SMOKE CHECKS PASSED!');
