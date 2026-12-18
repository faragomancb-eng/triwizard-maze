import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const assert = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
};

// 1. Syntax check all JS modules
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

// 2. Zero external CDN dependencies
const checkFiles = ['index.html', 'stats.html', 'css/main.css', 'src/app.js', 'src/world.js', 'src/share-card.js'];
const bannedCdn = /(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)/i;
for (const rel of checkFiles) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  assert(!bannedCdn.test(txt), `${rel} has zero external CDN dependencies`);
}

// 3. Anti-AI-slop guard: no em-dashes or slop emojis in user-facing UI/copy, no oscillator melody in music.js
const uiFiles = ['index.html', 'src/app.js', 'src/share-card.js', 'src/magic.js'];
const slopRe = /[—⚡🏆⏱🛡️👇✧ϟ◈☀✨✦]/;
for (const rel of uiFiles) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  assert(!slopRe.test(txt), `${rel} passes anti-AI-slop check (no em-dash/emoji slop)`);
}
const musicSrc = fs.readFileSync(path.join(root, 'src/music.js'), 'utf8');
assert(!/createOscillator/.test(musicSrc), 'src/music.js has zero synthetic oscillator ding-ding');

// 4. Assets & lightweight initial load budget
const initialAssets = [
  'assets/fonts/Vazirmatn-Variable.woff2',
  'assets/fonts/ArefRuqaa-Bold.woff2',
  'assets/textures/atlas.webp',
  'assets/textures/portrait_harry.webp',
  'assets/textures/portrait_voldemort.webp',
  'assets/textures/night_sky.webp',
  'assets/textures/tiles.webp',
];
const audioAssets = [
  'assets/audio/01-overture.mp3',
  'assets/audio/02-maze.mp3',
  'assets/audio/03-duel.mp3',
  'assets/audio/04-voldemort.mp3',
];
let initialBytes = 0;
for (const rel of [...initialAssets, 'index.html', 'css/main.css', 'src/three-core.js', 'src/world.js', 'src/magic.js', 'src/music.js', 'src/share-card.js', 'src/analytics.js', 'src/app.js']) {
  const full = path.join(root, rel);
  assert(fs.existsSync(full), `File ${rel} exists`);
  initialBytes += fs.statSync(full).size;
}
let audioBytes = 0;
for (const rel of audioAssets) {
  const full = path.join(root, rel);
  assert(fs.existsSync(full), `Track ${rel} exists`);
  audioBytes += fs.statSync(full).size;
}
assert(initialBytes < 1.6 * 1024 * 1024, `Initial load is ${(initialBytes / 1048576).toFixed(2)} MB (< 1.6 MB)`);
assert(audioBytes < 2.2 * 1024 * 1024, `4 lazy orchestral tracks total ${(audioBytes / 1048576).toFixed(2)} MB (< 2.2 MB)`);

// 5. Worker smoke check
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
assert(rCollect.status === 204 && inserted.length === 1, 'Worker /collect works');
const rAuth = await workerMod.default.fetch(
  new Request('https://example.workers.dev/stats?days=14', { headers: { 'X-Stats-Key': 'secret123' } }),
  fakeEnv
);
assert(rAuth.status === 200, 'Worker /stats auth works');

console.log('\nALL SMOKE & ANTI-SLOP CHECKS PASSED!');
