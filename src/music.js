// Pure 4-Track Symphonic Orchestral Player (zero synthetic oscillator melodies)
// Tracks are lazy-loaded on demand and crossfaded cleanly between scenes.

export const TRACKS = [
  { id: 'overture', label: 'آغاز تاریک', file: './assets/audio/01-overture.mp3', vol: 0.56 },
  { id: 'maze', label: 'درون هزارتو', file: './assets/audio/02-maze.mp3', vol: 0.52 },
  { id: 'duel', label: 'میدان دوئل', file: './assets/audio/03-duel.mp3', vol: 0.64 },
  { id: 'voldemort', label: 'نبرد ولدمورت', file: './assets/audio/04-voldemort.mp3', vol: 0.72 },
];

export class MagicalMusic {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.paused = false;
    this.activeId = 'overture';
    this.manualOverride = false;
    this.elements = new Map();
    this.fadeTimers = new Map();
  }

  ensureContext(sharedCtx = null) {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = sharedCtx || new AC();
    return this.ctx;
  }

  getElement(id) {
    if (this.elements.has(id)) return this.elements.get(id);
    const meta = TRACKS.find((t) => t.id === id) || TRACKS[0];
    const el = new Audio();
    el.src = meta.file;
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    this.elements.set(id, el);
    return el;
  }

  start(sharedCtx = null) {
    const ctx = this.ensureContext(sharedCtx);
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    this.started = true;
    this.syncPlayback();
  }

  setMode(mode, journey = 0) {
    if (this.manualOverride) return;
    let next = 'overture';
    if (mode === 'exploration') next = 'maze';
    else if (mode === 'duel') next = journey === 2 ? 'voldemort' : 'duel';
    else if (mode === 'clash') next = 'voldemort';
    else if (mode === 'victory') next = 'overture';
    if (next !== this.activeId) {
      this.activeId = next;
      if (this.started) this.syncPlayback();
    }
  }

  cycleTrack() {
    this.manualOverride = true;
    const idx = TRACKS.findIndex((t) => t.id === this.activeId);
    const next = TRACKS[(idx + 1) % TRACKS.length];
    this.activeId = next.id;
    if (!this.started) this.start();
    else this.syncPlayback();
    return next;
  }

  currentTrack() {
    return TRACKS.find((t) => t.id === this.activeId) || TRACKS[0];
  }

  setClashTension() {
    // Kept as a no-op hook; epic orchestral track drives clash tension naturally
  }

  playVictoryFanfare() {
    this.manualOverride = false;
    this.activeId = 'overture';
    if (this.started) this.syncPlayback();
  }

  setMuted(muted) {
    this.muted = muted;
    this.syncPlayback();
  }

  setPaused(paused) {
    this.paused = paused;
    this.syncPlayback();
  }

  fadeTo(id, el, target) {
    const prev = this.fadeTimers.get(id);
    if (prev) clearInterval(prev);
    const timer = setInterval(() => {
      const diff = target - el.volume;
      if (Math.abs(diff) < 0.025) {
        el.volume = Math.max(0, Math.min(1, target));
        if (target === 0 && !el.paused) el.pause();
        clearInterval(timer);
        this.fadeTimers.delete(id);
      } else {
        el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.18));
      }
    }, 50);
    this.fadeTimers.set(id, timer);
  }

  syncPlayback() {
    if (!this.started) return;
    const silent = this.muted || this.paused;
    const activeMeta = this.currentTrack();

    // Ensure active element exists and starts playing
    if (!silent) {
      const activeEl = this.getElement(activeMeta.id);
      if (activeEl.paused) activeEl.play().catch(() => {});
    }

    for (const [id, el] of this.elements.entries()) {
      const meta = TRACKS.find((t) => t.id === id);
      const target = !silent && id === activeMeta.id ? (meta?.vol ?? 0.55) : 0;
      this.fadeTo(id, el, target);
    }
  }
}
