// Hybrid Magical Soundtrack: Web Audio Great-Hall Celesta + Strings + Duel Timpani
// + seamless optional CC-BY MP3 orchestral bed (lazy-loaded after first user tap).

const NOTE_FREQ = {
  E2: 82.41, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, Ds3: 155.56, E3: 164.81, Fs3: 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, Ds4: 311.13, E4: 329.63, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, As4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
};

// Original enchanted 3/4 wizard waltz in E minor / harmonic minor (no copyrighted melody)
const WALTZ_MELODY = [
  ['B4', 1], ['E5', 1.5], ['Fs5', 0.5], ['G5', 1],
  ['Fs5', 1.5], ['E5', 0.5], ['Ds5', 1],
  ['E5', 2], ['B4', 1],
  ['G4', 1.5], ['A4', 0.5], ['B4', 1],
  ['C5', 1.5], ['B4', 0.5], ['A4', 1],
  ['Fs4', 1.5], ['G4', 0.5], ['A4', 1],
  ['B4', 2], ['Ds4', 1],
  ['E4', 2.5], [null, 0.5],
  ['B4', 1], ['G5', 1.5], ['Fs5', 0.5], ['E5', 1],
  ['D5', 1.5], ['C5', 0.5], ['B4', 1],
  ['A4', 1.5], ['C5', 0.5], ['E5', 1],
  ['Ds5', 2], ['B4', 1],
  ['C5', 1], ['B4', 1], ['A4', 1],
  ['G4', 1.5], ['Fs4', 0.5], ['E4', 1],
  ['Fs4', 1.5], ['Ds4', 0.5], ['B4', 1],
  ['E5', 2.5], [null, 0.5],
];

const WALTZ_CHORDS = [
  ['E2', 'E3', 'G3', 'B3'],
  ['B2', 'Ds3', 'Fs3', 'B3'],
  ['E2', 'E3', 'G3', 'B3'],
  ['C3', 'E3', 'G3', 'C4'],
  ['A2', 'C3', 'E3', 'A3'],
  ['B2', 'Ds3', 'Fs3', 'A3'],
  ['B2', 'Ds3', 'Fs3', 'B3'],
  ['E2', 'B2', 'E3', 'G3'],
];

const DUEL_OSTINATO = ['E3', 'G3', 'B3', 'E3', 'C4', 'B3', 'G3', 'Fs3', 'E3', 'G3', 'As4', 'B3', 'C4', 'B3', 'A3', 'Ds3'];

export class MagicalMusic {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.started = false;
    this.muted = false;
    this.paused = false;
    this.mode = 'menu'; // menu | exploration | duel | clash | victory
    this.stepTimer = null;
    this.melodyIdx = 0;
    this.barIdx = 0;
    this.duelStep = 0;
    this.clashTension = 0.25;
    this.mp3Tracks = {};
    this.mp3Loaded = false;
  }

  ensureContext(sharedCtx = null) {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = sharedCtx || new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(this.ctx.destination);
    this.reverb = this.buildHallReverb(this.ctx, 2.3, 2.8);
    const revGain = this.ctx.createGain();
    revGain.gain.value = 0.42;
    this.reverb.connect(revGain).connect(this.master);
    return this.ctx;
  }

  buildHallReverb(ctx, duration, decay) {
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  start(sharedCtx = null) {
    const ctx = this.ensureContext(sharedCtx);
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (this.started) {
      this.syncGain();
      return;
    }
    this.started = true;
    this.syncGain();
    this.initOptionalMp3();
    this.scheduleNext();
  }

  initOptionalMp3() {
    if (this.mp3Loaded) return;
    this.mp3Loaded = true;
    const files = {
      ambient: './assets/audio/maze-theme.mp3',
      duel: './assets/audio/duel-theme.mp3',
    };
    for (const [key, src] of Object.entries(files)) {
      const el = new Audio();
      el.src = src;
      el.loop = true;
      el.preload = 'none';
      el.volume = 0;
      el.addEventListener('canplaythrough', () => {
        el._ready = true;
        this.syncMp3Layers();
      }, { once: true });
      el.addEventListener('error', () => {
        el._failed = true;
      }, { once: true });
      el.load();
      this.mp3Tracks[key] = el;
    }
  }

  syncMp3Layers() {
    const active = this.started && !this.muted && !this.paused;
    const wantDuel = this.mode === 'duel' || this.mode === 'clash';
    for (const [key, el] of Object.entries(this.mp3Tracks)) {
      if (!el || el._failed) continue;
      const targetVol = !active ? 0 : (key === 'duel' ? (wantDuel ? 0.34 : 0) : (wantDuel ? 0 : 0.28));
      if (targetVol > 0 && el._ready) {
        if (el.paused) el.play().catch(() => {});
      }
      this.fadeAudioElement(el, targetVol);
    }
  }

  fadeAudioElement(el, target) {
    if (el._fadeId) clearInterval(el._fadeId);
    el._fadeId = setInterval(() => {
      const diff = target - el.volume;
      if (Math.abs(diff) < 0.02) {
        el.volume = Math.max(0, Math.min(1, target));
        if (target === 0 && !el.paused) el.pause();
        clearInterval(el._fadeId);
        el._fadeId = null;
      } else {
        el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.22));
      }
    }, 60);
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.syncMp3Layers();
  }

  setClashTension(v) {
    this.clashTension = Math.max(0, Math.min(1, v));
  }

  setMuted(muted) {
    this.muted = muted;
    this.syncGain();
    this.syncMp3Layers();
  }

  setPaused(paused) {
    this.paused = paused;
    this.syncGain();
    this.syncMp3Layers();
  }

  syncGain() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const target = this.muted || this.paused ? 0.0001 : 0.65;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.14);
  }

  // Shimmering steel-bar celesta note with subtle metallic overtone
  playCelesta(freq, dur = 1.6, vol = 0.14) {
    if (!this.ctx || !freq || this.muted || this.paused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const partials = [
      { ratio: 1.0, amp: 1.0, decay: dur },
      { ratio: 2.0, amp: 0.28, decay: dur * 0.65 },
      { ratio: 3.98, amp: 0.11, decay: dur * 0.35 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.ratio, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * p.amp, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      osc.start(now);
      osc.stop(now + p.decay + 0.04);
    }
  }

  // Warm low orchestral strings pad
  playStringChord(notes, dur = 2.6, vol = 0.045) {
    if (!this.ctx || this.muted || this.paused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(980, now + dur * 0.55);
    filter.frequency.linearRampToValueAtTime(520, now + dur);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(vol, now + 0.55);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    filter.connect(bus);
    bus.connect(this.master);
    bus.connect(this.reverb);

    for (const name of notes) {
      const f = NOTE_FREQ[name];
      if (!f) continue;
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      }
    }
  }

  playTimpani(freq = 82, vol = 0.16) {
    if (!this.ctx || this.muted || this.paused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.34);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playVictoryFanfare() {
    this.setMode('victory');
    if (!this.ctx || this.muted) return;
    const notes = ['E4', 'G4', 'B4', 'E5', 'Fs5', 'G5', 'B5'];
    notes.forEach((n, i) => {
      setTimeout(() => this.playCelesta(NOTE_FREQ[n], 2.4, 0.16), i * 115);
    });
    this.playStringChord(['E2', 'E3', 'Gs4', 'B3'], 3.8, 0.065);
  }

  scheduleNext() {
    if (!this.started) return;
    let delayMs = 520;

    if (!this.muted && !this.paused && this.ctx?.state === 'running') {
      if (this.mode === 'menu' || this.mode === 'exploration') {
        const [note, beats] = WALTZ_MELODY[this.melodyIdx % WALTZ_MELODY.length];
        const beatMs = this.mode === 'menu' ? 560 : 500;
        delayMs = beats * beatMs;
        if (note && NOTE_FREQ[note]) {
          // Subtle softer celesta if MP3 bed is actively playing
          const bedActive = this.mp3Tracks.ambient && !this.mp3Tracks.ambient.paused;
          this.playCelesta(NOTE_FREQ[note], beats * 1.15, bedActive ? 0.085 : 0.13);
        }
        if (this.melodyIdx % 3 === 0) {
          const chord = WALTZ_CHORDS[this.barIdx % WALTZ_CHORDS.length];
          this.playStringChord(chord, (beatMs * 3) / 1000, 0.036);
          this.barIdx++;
        }
        this.melodyIdx++;
      } else if (this.mode === 'duel') {
        delayMs = 235;
        const n = DUEL_OSTINATO[this.duelStep % DUEL_OSTINATO.length];
        const bedActive = this.mp3Tracks.duel && !this.mp3Tracks.duel.paused;
        if (this.duelStep % 4 === 0) this.playTimpani(82.41, bedActive ? 0.11 : 0.17);
        if (this.duelStep % 4 === 2) this.playTimpani(65.4, bedActive ? 0.07 : 0.11);
        if (this.duelStep % 2 === 0) this.playCelesta(NOTE_FREQ[n] * 2, 0.55, bedActive ? 0.055 : 0.095);
        if (this.duelStep % 8 === 0) this.playStringChord(['E2', 'B2', 'G3', 'B3'], 1.9, 0.048);
        this.duelStep++;
      } else if (this.mode === 'clash') {
        delayMs = 200;
        const base = 220 * (1 + this.clashTension * 0.6);
        this.playCelesta(base * (this.duelStep % 2 ? 1.5 : 1.25), 0.5, 0.09);
        if (this.duelStep % 2 === 0) this.playTimpani(75 + this.clashTension * 30, 0.16);
        this.duelStep++;
      } else {
        delayMs = 1200;
      }
    }

    this.stepTimer = setTimeout(() => this.scheduleNext(), delayMs);
  }
}
