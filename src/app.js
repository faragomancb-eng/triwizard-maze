import { MazeWorld, loadGameTextures, w_, S_ } from './world.js';
import { createMagicController } from './magic.js';
import { MagicalMusic } from './music.js';
import { renderShareCard, buildShareText, triggerNativeShare } from './share-card.js';
import { trackEvent } from './analytics.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('fa-IR');

const LEVEL_NAMES = ['باغ زمرد', 'مه نیلی', 'شب اخگر'];
const FOE_NAMES = ['سروان خار', 'ساحر مه', 'ولدمورت'];

function resolveJourney() {
  const params = new URLSearchParams(location.search);
  const sParam = Number(params.get('s'));
  if (sParam >= 1 && sParam <= 3) return sParam - 1;
  const h = location.hash.split('-')[0];
  return ({ '#2': 1, '#3': 2 })[h] || 0;
}

const journey = resolveJourney();
const music = new MagicalMusic();
let worldGame = null;
let magic = null;
let state = 'intro';
let introFrame = 0;
let muted = false;
let currentCard = null;
let currentEndData = null;

function initChallengeBanner() {
  const params = new URLSearchParams(location.search);
  const t = Number(params.get('t'));
  const s = Number(params.get('s'));
  const by = (params.get('by') || '').trim();
  if (t > 0 && s >= 1 && s <= 3) {
    const who = by || 'دوستت';
    const banner = $('challengeBanner');
    banner.textContent = `${who} مرحلهٔ ${fmt(s)} (${LEVEL_NAMES[s - 1]}) را در ${fmt(t)} ثانیه رد کرده. سریع‌تر می‌زنی؟`;
    banner.hidden = false;
  }
}

function setStageTexts() {
  $('stage').textContent = `مرحلهٔ ${fmt(journey + 1)} از ۳: ${LEVEL_NAMES[journey]}`;
  if (journey === 2) {
    $('story').textContent = 'ولدمورت در مرکز هزارتوست. از حلقه‌های قرمز دور شو و وقتی پرتوها قفل شدند، استوپفای را نگه دار.';
  } else if (journey === 1) {
    $('story').textContent = 'راهت را در مه پیدا کن. سپر ساحر را با اکسپلیارموس بشکن.';
  } else {
    $('story').textContent = 'از پرچین‌ها بگذر و نگهبان جام را شکست بده. در هزارتوی سوم، ولدمورت منتظر است.';
  }
  document.querySelectorAll('#chapters button').forEach((btn) => {
    const idx = Number(btn.dataset.stage);
    btn.classList.toggle('chosen', idx === journey);
    btn.onclick = () => {
      if (idx !== journey) location.assign(`${location.pathname}?s=${idx + 1}`);
    };
  });
}

function say(text, delay = 2) {
  const el = $('info');
  el.textContent = text;
  el.hidden = false;
  if (worldGame) worldGame.message = delay;
}

function routeMap() {
  const { maze: m, pos: p, yaw } = worldGame;
  const n = m.n;
  const s = 420 / n;
  const clampCell = (v) => Math.max(0, Math.min(n - 1, Math.round(v / m.cell)));
  const id = clampCell(p.z) * n + clampCell(p.x);
  const end = n * n - 1;
  const prev = Array(n * n).fill(-1);
  const q = [end];
  prev[end] = end;
  for (let j = 0; j < q.length; j++) {
    const k = q[j], x = k % n, z = Math.floor(k / n);
    for (let d = 0; d < 4; d++) {
      const [dx, dz] = S_[d], a = x + dx, b = z + dz, v = b * n + a;
      if (a >= 0 && b >= 0 && a < n && b < n && prev[v] < 0 && !w_(m, x, z, d)) {
        prev[v] = k;
        q.push(v);
      }
    }
  }
  const g = $('map').getContext('2d');
  g.clearRect(0, 0, 480, 480);
  g.save();
  g.translate(30, 30);
  g.strokeStyle = '#8b9987';
  g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k < n * n; k++) {
    const x = k % n, z = Math.floor(k / n);
    for (let d = 0; d < 4; d++) {
      if (w_(m, x, z, d)) {
        const [a, b] = S_[d], X = (x + 0.5 + a * 0.5) * s, Y = (z + 0.5 + b * 0.5) * s;
        g.moveTo(X - (b * s) / 2, Y + (a * s) / 2);
        g.lineTo(X + (b * s) / 2, Y - (a * s) / 2);
      }
    }
  }
  g.stroke();
  g.beginPath();
  g.strokeStyle = '#c8a464';
  g.lineWidth = 4;
  g.setLineDash([5, 6]);
  for (let k = id; k >= 0; k = prev[k]) {
    g.lineTo(((k % n) + 0.5) * s, (Math.floor(k / n) + 0.5) * s);
    if (k === end) break;
  }
  g.stroke();
  g.fillStyle = '#d4aa60';
  g.beginPath();
  g.arc(420 - s / 2, 420 - s / 2, 10, 0, Math.PI * 2);
  g.fill();
  g.translate((p.x / m.cell + 0.5) * s, Math.max(-12, (p.z / m.cell + 0.5) * s));
  g.rotate(-yaw);
  g.fillStyle = '#ece5d6';
  g.beginPath();
  g.moveTo(0, -15);
  g.lineTo(11, 11);
  g.lineTo(0, 6);
  g.lineTo(-11, 11);
  g.fill();
  g.restore();
}

function toggleMap() {
  if (!worldGame || worldGame.phase === 4 || !worldGame.started || worldGame.paused) return;
  const mapEl = $('map');
  mapEl.hidden = !mapEl.hidden;
  $('guide').classList.toggle('active', !mapEl.hidden);
  if (!mapEl.hidden) routeMap();
}

function updateTrackLabel() {
  const cur = music.currentTrack();
  $('trackLabel').textContent = `موسیقی: ${cur.label}`;
  $('nextTrackBtn').textContent = `موسیقی بعدی (${cur.label})`;
}

function syncAudioVolume() {
  music.setMuted(muted);
  music.setPaused(state === 'pause');
  $('musicBtn').classList.toggle('active', !muted);
  $('menuMusicBtn').classList.toggle('active', !muted);
  updateTrackLabel();

  const a = worldGame?.audio;
  if (!a || !a.master || !a.ctx) return;
  const t = a.ctx.currentTime;
  a.master.gain.cancelScheduledValues(t);
  a.master.gain.setTargetAtTime(muted || (worldGame.paused && !worldGame.won) ? 0 : 0.65, t, 0.08);
}

const spellButtons = [...document.querySelectorAll('#spells button')];

function updateHud() {
  const w = worldGame;
  if (!w) return;
  const distM = Math.round(w.pos.distanceTo(w.goblet.position));
  $('stats').textContent = w.battle
    ? `${FOE_NAMES[journey]} | ${fmt(Math.floor(w.time))} ثانیه`
    : `${fmt(distM)} متر | ${fmt(Math.floor(w.time))} ثانیه`;

  $('health').textContent = `هری ${fmt(w.hp)}٪`;
  $('greenBar').style.width = `${Math.max(0, Math.min(100, w.hp))}%`;

  $('enemy').hidden = !w.battle;
  const foePct = (100 * w.foeHP) / w.maxFoeHP;
  $('redBar').style.width = `${Math.max(0, Math.min(100, foePct))}%`;

  const phaseText = journey === 2 ? ['', 'رویارویی', 'ناپدید شدن', 'حلقه‌های آتش', 'برخورد پرتوها'][w.phase] : '';
  const statusText = w.phase === 4 || w.vanish > 0
    ? ''
    : w.stun > 0
      ? 'بی‌دفاع'
      : w.attack < 0.7
        ? 'آمادهٔ حمله'
        : w.foe.guard.visible
          ? 'سپر فعال'
          : '';
  $('name').textContent = [FOE_NAMES[journey], phaseText, statusText].filter(Boolean).join('، ');

  $('damage').style.opacity = String(w.hero.hurt * 0.8);
  if (w.message < 0) $('info').hidden = true;

  spellButtons.forEach((btn, i) => {
    btn.disabled = w.phase === 4 ? i !== 0 : i !== 0 && w.cd[i] > 0.001;
    btn.querySelector('small').textContent = w.cd[i] > 0 ? `${fmt(Math.ceil(w.cd[i]))}ث` : fmt(i + 1);
  });

  if (!$('map').hidden) routeMap();
}

function captureSceneSnapshot() {
  try {
    if (!worldGame) return null;
    worldGame.renderer.render(worldGame.scene, worldGame.camera);
    return worldGame.canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return null;
  }
}

function pauseGame() {
  if (state !== 'play' || !worldGame) return;
  state = 'pause';
  worldGame.paused = true;
  worldGame.held = worldGame.mouseHeld = worldGame.orbitHold = false;
  worldGame.keys.clear();
  worldGame.moveTouchId = worldGame.lookTouchId = null;
  worldGame.stickVec = { x: 0, y: 0 };
  worldGame.hideJoy();
  worldGame.vel.set(0, 0);
  document.exitPointerLock?.();
  syncAudioVolume();
  $('lockBtn').textContent = worldGame.locked ? 'نگاه دستی' : 'قفل حریف';
  $('orbitBtn').textContent = worldGame.freeAngle == null ? 'نمای آزاد' : 'پشت سر';
  $('pauseModal').hidden = false;
}

function resumeGame() {
  if (state !== 'pause' || !worldGame) return;
  $('pauseModal').hidden = true;
  state = 'play';
  worldGame.paused = false;
  worldGame.keys.clear();
  worldGame.last = performance.now();
  syncAudioVolume();
}

async function openEndModal(kind) {
  const w = worldGame;
  if (state !== 'play' || !w) return;
  const snapshotUrl = captureSceneSnapshot();

  state = kind;
  w.paused = true;
  w.held = w.mouseHeld = w.orbitHold = false;
  w.keys.clear();
  w.moveTouchId = w.lookTouchId = null;
  w.stickVec = { x: 0, y: 0 };
  w.hideJoy();
  w.vel.set(0, 0);
  document.exitPointerLock?.();

  $('bar').hidden = true;
  $('battleHud').hidden = true;
  $('map').hidden = true;
  $('info').hidden = true;
  $('pauseModal').hidden = true;

  const won = kind === 'win';
  const timeSec = Math.max(1, Math.floor(w.time));
  trackEvent(won ? 'stage_win' : 'stage_lose', {
    stage: journey + 1,
    timeSec,
    reflected: w.stats.reflected,
    perfectParries: w.stats.perfectParries,
    hp: w.hp,
  });

  if (won) music.playVictoryFanfare();
  syncAudioVolume();

  const savedName = localStorage.getItem('tm_player_name') || '';
  $('playerNameInput').value = savedName;

  currentEndData = {
    won,
    journey,
    timeSec,
    reflected: w.stats.reflected,
    perfectParries: w.stats.perfectParries,
    hp: w.hp,
    playerName: savedName,
    snapshotUrl,
  };

  $('endTitle').textContent = won ? (journey === 2 ? 'جام آتش را بردی' : 'پیروزی') : 'شکست';
  $('endTimeBadge').textContent = `${fmt(timeSec)} ثانیه`;
  $('nextActionBtn').textContent = won ? (journey === 2 ? 'بازی دوباره' : 'آزمون بعدی') : 'تکرار دوئل';
  $('altActionBtn').textContent = won ? 'تکرار این مرحله' : 'شروع از هزارتو';

  currentCard = await renderShareCard(currentEndData);
  $('sharePreview').src = currentCard.dataUrl;
  $('endModal').hidden = false;
}

function launch(skipToDuel) {
  const w = worldGame;
  if (!w) return;

  if (state === 'intro') {
    cancelAnimationFrame(introFrame);
    if (skipToDuel) w.pos.set(w.center, 0, w.center - 5.8);
    w.yaw = w.yawT = Math.PI;
    w.pitch = w.pitchT = -0.075;
    w.foe.root.position.set(w.center, 0, w.center + 3);
    w.foe.root.rotation.y = Math.PI;
    w.hero.root.rotation.y = 0;
    w.hero.root.position.copy(w.pos);
    w.hero.reset();
    w.foe.reset();
    trackEvent('game_start', { stage: journey + 1, mode: skipToDuel ? 'quick_duel' : 'maze' });
  }

  state = 'play';
  $('screen').hidden = true;
  $('bar').hidden = false;
  $('battleHud').hidden = false;
  w.paused = false;
  w.keys.clear();
  w.last = performance.now();

  if (!w.isTouch() && navigator.userActivation?.isActive && !document.pointerLockElement) {
    try { w.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {}
  }

  const sharedCtx = music.ensureContext();
  music.start(sharedCtx);
  music.setMode(skipToDuel ? 'duel' : 'exploration', journey);

  if (!w.started) {
    w.start(sharedCtx);
    if (!skipToDuel) {
      say(w.isTouch() ? 'چپ: حرکت، راست: چرخش' : 'برای نقشه کلید M را بزن', 3.5);
    }
  }
  w.audio.resume();
  syncAudioVolume();
  updateHud();
}

function bindUI() {
  $('enter').onclick = () => launch(false);
  $('skip').onclick = () => launch(true);
  $('guide').onclick = toggleMap;
  $('rest').onclick = pauseGame;
  $('resumeBtn').onclick = resumeGame;
  $('closePause').onclick = resumeGame;

  $('musicBtn').onclick = $('menuMusicBtn').onclick = () => {
    if (!music.started) {
      const ctx = music.ensureContext();
      music.start(ctx);
      music.setMode(state === 'play' && worldGame?.battle ? 'duel' : 'menu', journey);
      muted = false;
    } else {
      muted = !muted;
    }
    syncAudioVolume();
  };

  $('menuTrackBtn').onclick = $('nextTrackBtn').onclick = () => {
    muted = false;
    const tr = music.cycleTrack();
    syncAudioVolume();
    if (state === 'play') say(`موسیقی: ${tr.label}`, 1.6);
  };

  $('helpBtn').onclick = () => { $('helpModal').hidden = false; };
  $('openHelpFromPause').onclick = () => { $('helpModal').hidden = false; };
  $('closeHelp').onclick = $('okHelpBtn').onclick = () => { $('helpModal').hidden = true; };

  $('angleBtn').onclick = () => {
    if (!worldGame) return;
    worldGame.zoom = worldGame.zoom > 2 ? 1.68 : worldGame.zoom > 0 ? 0 : 3.35;
    worldGame.reach = worldGame.zoom;
    worldGame.pitchT = -0.12;
  };

  $('orbitBtn').onclick = () => {
    if (!worldGame || worldGame.battle) return;
    if (worldGame.freeAngle == null) worldGame.freeAngle = worldGame.yaw;
    else { worldGame.yawT = worldGame.freeAngle; worldGame.freeAngle = null; }
    $('orbitBtn').textContent = worldGame.freeAngle == null ? 'نمای آزاد' : 'پشت سر';
  };

  $('lockBtn').onclick = () => {
    if (!worldGame) return;
    if (worldGame.battle) {
      worldGame.locked = !worldGame.locked;
      worldGame.manualUntil = 0;
      $('lockBtn').textContent = worldGame.locked ? 'نگاه دستی' : 'قفل حریف';
    }
  };

  $('wideBtn').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  };

  $('restartBtn').onclick = () => {
    location.assign(`${location.pathname}?s=${journey + 1}`);
  };

  const refreshCard = async () => {
    if (!currentEndData) return;
    const name = $('playerNameInput').value.trim().slice(0, 20);
    currentEndData.playerName = name;
    try { localStorage.setItem('tm_player_name', name); } catch {}
    currentCard = await renderShareCard(currentEndData);
    $('sharePreview').src = currentCard.dataUrl;
  };
  $('updateCardBtn').onclick = refreshCard;
  $('playerNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') refreshCard(); });

  $('shareImgBtn').onclick = async () => {
    if (!currentCard || !currentEndData) return;
    const text = buildShareText(currentEndData);
    const method = await triggerNativeShare(currentCard.canvas, text);
    if (method !== 'cancelled') trackEvent('share_card', { method, stage: journey + 1, won: currentEndData.won });
  };

  $('copyTextBtn').onclick = async () => {
    if (!currentEndData) return;
    const text = buildShareText(currentEndData);
    try {
      await navigator.clipboard.writeText(text);
      const btn = $('copyTextBtn');
      const prev = btn.textContent;
      btn.textContent = 'کپی شد';
      setTimeout(() => { btn.textContent = prev; }, 1600);
      trackEvent('share_card', { method: 'copy_text', stage: journey + 1, won: currentEndData.won });
    } catch {
      prompt('متن چالش:', text);
    }
  };

  $('nextActionBtn').onclick = () => {
    if (state === 'win') location.assign(`${location.pathname}?s=${((journey + 1) % 3) + 1}`);
    else location.assign(`${location.pathname}?s=${journey + 1}&fight=1`);
  };

  $('altActionBtn').onclick = () => {
    location.assign(`${location.pathname}?s=${journey + 1}`);
  };

  spellButtons.forEach((btn, i) => {
    btn.onpointerdown = (e) => {
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      if (i === 0 && worldGame) worldGame.held = true;
      if (worldGame && magic) magic.spell(worldGame, i);
    };
    btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = () => {
      if (i === 0 && worldGame) worldGame.held = false;
    };
  });

  $('view').addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && worldGame) {
      worldGame.orbitHold = true;
      worldGame.mouseHeld = e.button === 0 && !!document.pointerLockElement;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' && worldGame) worldGame.orbitHold = worldGame.mouseHeld = false;
  });
  $('view').addEventListener('mousedown', (e) => {
    if (state === 'play' && document.pointerLockElement && worldGame && magic) {
      magic.spell(worldGame, e.button === 2 ? 2 : 0);
    }
  });
  $('view').oncontextmenu = (e) => e.preventDefault();
  $('view').onwheel = (e) => {
    if (state === 'play' && worldGame) {
      worldGame.zoom = Math.min(5, Math.max(0, worldGame.zoom + Math.sign(e.deltaY) * 0.3));
    }
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat || !worldGame) return;
    if (e.code === 'KeyP' && state === 'pause') { resumeGame(); return; }
    if (state !== 'play') return;
    if (e.code === 'KeyP' || e.code === 'Escape') pauseGame();
    if (e.code === 'KeyC') $('angleBtn').click();
    if (e.code === 'KeyB') $('orbitBtn').click();
    if (e.code === 'KeyM') toggleMap();
    if (e.code === 'KeyV') $('musicBtn').click();
    if (e.code === 'KeyF') $('lockBtn').click();
    if (/^Digit[1-4]$/.test(e.code)) magic?.spell(worldGame, Number(e.code.slice(-1)) - 1);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'play') pauseGame();
  });
  window.addEventListener('blur', () => {
    if (state === 'play') pauseGame();
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && worldGame) {
      worldGame.orbitHold = worldGame.mouseHeld = false;
    }
  });
}

function runIntro(t) {
  const w = worldGame;
  if (state !== 'intro' || !w) return;
  const c = w.center;
  const small = innerWidth / innerHeight < 0.82;
  const time = t * 0.001;
  w.hero.root.position.set(c, 0, c);
  w.hero.root.rotation.y = (small ? 0.22 : 0.38) + 0.16 * Math.sin(time * 0.42);
  w.foe.root.position.set(c + (small ? -0.64 : 0.047), 0, c - 0.79);
  w.foe.root.rotation.y = small ? 0.37 : 0.28;
  w.hero.animate(time, 0.017, 0, false);
  w.foe.animate(time, 0.017, 0, false);
  w.camera.position.set(c + 0.46, small ? 1.55 : 1.58, c + (small ? 1.72 : 1.02));
  w.camera.fov = small ? 44 : 43;
  w.camera.lookAt(c - (small ? 0.135 : 0.41), small ? 1.28 : 1.54, c);
  w.camera.updateProjectionMatrix();
  w.fill.position.set(c + 0.85, 1.97, c + 0.57);
  w.fill.intensity = 0.35;
  w.foeGlow.intensity = journey === 2 ? 0.15 : 0.38;
  w.foeGlow.position.set(c + (small ? -0.34 : 0.72), 1.89, c - 0.38);
  w.torch.intensity = 0.16;
  w.stars.rotation.y = time * 0.026;
  w.drawWorld(time, true);
  w.renderer.render(w.scene, w.camera);
  introFrame = requestAnimationFrame(runIntro);
}

async function boot() {
  setStageTexts();
  initChallengeBanner();
  bindUI();
  updateTrackLabel();
  trackEvent('pageview', { stage: journey + 1 });

  try {
    const textures = loadGameTextures();
    worldGame = new MazeWorld($('view'), journey, textures, {
      onHud: updateHud,
      onWin: () => openEndModal('win'),
    });

    magic = createMagicController({
      music,
      say,
      onClashUI: ({ visible, focus, wave, text }) => {
        $('clash').hidden = !visible;
        if (visible) {
          $('meter').style.width = `${100 * focus}%`;
          $('wave').style.left = `${100 * wave}%`;
          $('signal').textContent = text;
        }
      },
      onBattleStart: () => {
        $('map').hidden = true;
        $('guide').classList.remove('active');
        trackEvent('duel_enter', { stage: journey + 1 });
      },
      onLose: () => openEndModal('lost'),
      onPerfectParry: () => {
        const flash = $('parryFlash');
        flash.classList.add('show');
        requestAnimationFrame(() => flash.classList.remove('show'));
      },
    });

    magic.install(worldGame, textures);
    runIntro(0);

    await textures.ready;
    $('enter').disabled = false;
    $('enter').textContent = 'ورود به هزارتو';
    $('skip').hidden = false;

    const params = new URLSearchParams(location.search);
    if (params.get('fight') === '1' || location.hash.endsWith('-fight')) {
      history.replaceState(null, '', `${location.pathname}?s=${journey + 1}`);
      launch(true);
    }
  } catch (err) {
    console.error(err);
    $('story').textContent = `مرورگر WebGL 2 را پشتیبانی نمی‌کند. (${err.message})`;
    $('enter').hidden = true;
  }
}

boot();
