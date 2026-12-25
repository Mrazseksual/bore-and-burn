// Sample-based WebAudio Engine + Tactile Haptics (Android + Capacitor iOS Taptic Engine ready)
// Uses 17 real WAV SFX in assets/sfx/ with pitch/gain randomization and seamless drill loop.

(function () {
  'use strict';

  const SFX_MANIFEST = {
    shot_turret:  'assets/sfx/shot_turret.wav',
    shot_minigun: 'assets/sfx/shot_minigun.wav',
    shot_flame:   'assets/sfx/shot_flame.wav',
    shot_laser:   'assets/sfx/shot_laser.wav',
    rock_sand:    'assets/sfx/rock_sand.wav',
    rock_stone:   'assets/sfx/rock_stone.wav',
    vein_gold:    'assets/sfx/vein_gold.wav',
    artifact:     'assets/sfx/artifact.wav',
    explosion:    'assets/sfx/explosion.wav',
    bug_hit:      'assets/sfx/bug_hit.wav',
    bug_kill:     'assets/sfx/bug_kill.wav',
    hull_hit:     'assets/sfx/hull_hit.wav',
    boost:        'assets/sfx/boost.wav',
    door_slam:    'assets/sfx/door_slam.wav',
    level_up:     'assets/sfx/level_up.wav',
    pickup:       'assets/sfx/pickup.wav',
    drill_loop:   'assets/sfx/drill_loop.wav'
  };

  const GameHaptics = {
    enabled: true,
    _lastDrillMs: 0,
    _lastAnyMs: 0,
    _capHaptics() {
      return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics) || null;
    },
    _canVibrate() {
      return this.enabled && (Boolean(this._capHaptics()) || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'));
    },
    _trigger(style, pattern, minGapMs = 18) {
      if (!this._canVibrate()) return;
      const now = performance.now();
      if (now - this._lastAnyMs < minGapMs) return;
      this._lastAnyMs = now;
      const cap = this._capHaptics();
      if (cap && typeof cap.impact === 'function') {
        try { cap.impact({ style }); } catch (e) {}
        return;
      }
      try { navigator.vibrate(pattern); } catch (e) {}
    },
    drillTick(hardness = 1) {
      if (!this._canVibrate()) return;
      const now = performance.now();
      const gap = hardness >= 2.5 ? 58 : 78;
      if (now - this._lastDrillMs < gap) return;
      this._lastDrillMs = now;
      this._lastAnyMs = now;
      const cap = this._capHaptics();
      if (cap && typeof cap.impact === 'function') {
        try { cap.impact({ style: hardness >= 2.5 ? 'MEDIUM' : 'LIGHT' }); } catch (e) {}
        return;
      }
      try { navigator.vibrate(hardness >= 2.5 ? 11 : 7); } catch (e) {}
    },
    blockBreak(hard = false) {
      this._trigger(hard ? 'MEDIUM' : 'LIGHT', hard ? [15, 10, 9] : 11, 28);
    },
    veinBreak(isAmber = false) {
      this._trigger(isAmber ? 'HEAVY' : 'MEDIUM', isAmber ? [18, 16, 26] : [13, 14, 18], 30);
    },
    enemyKill(heavy = false) {
      this._trigger(heavy ? 'HEAVY' : 'LIGHT', heavy ? [18, 14, 22] : 9, 24);
    },
    explosion() {
      this._trigger('HEAVY', [30, 18, 42], 40);
    },
    playerHit() {
      this._trigger('HEAVY', [36, 20, 32], 40);
    },
    boost() {
      this._trigger('MEDIUM', [15, 12, 22], 30);
    },
    artifact() {
      this._trigger('HEAVY', [14, 16, 16, 16, 28], 30);
    }
  };

  const GameAudio = {
    ctx: null,
    master: null,
    buffers: {},
    _loading: false,
    _loaded: false,
    muted: false,
    _drillLoop: null,
    _lastShotMs: 0,
    _lastRockMs: 0,
    _lastBugHitMs: 0,

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.68;
          this.master.connect(this.ctx.destination);
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this._loading && !this._loaded) {
        this.preloadAll();
      }
      return this.ctx;
    },

    preloadAll() {
      if (this._loading || this._loaded || !this.ctx) return;
      this._loading = true;
      const entries = Object.entries(SFX_MANIFEST);
      Promise.all(entries.map(([key, url]) =>
        fetch(url)
          .then(r => (r.ok ? r.arrayBuffer() : null))
          .then(ab => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
          .then(buf => { if (buf) this.buffers[key] = buf; })
          .catch(() => {})
      )).finally(() => {
        this._loading = false;
        this._loaded = true;
      });
    },

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime, 0.03);
      }
      if (this.muted) this.stopDrillLoop();
    },

    playSample(key, vol = 0.5, rate = 1.0, jitter = 0.07) {
      if (this.muted) return false;
      const ctx = this.ensure();
      if (!ctx || ctx.state !== 'running') return false;
      const buf = this.buffers[key];
      if (!buf) return false;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const r = Math.max(0.5, rate * (1 + (Math.random() * 2 - 1) * jitter));
        src.playbackRate.value = r;
        const g = ctx.createGain();
        g.gain.value = Math.max(0.01, vol * (0.93 + Math.random() * 0.14));
        src.connect(g);
        g.connect(this.master);
        src.start(ctx.currentTime);
        return true;
      } catch (e) {
        return false;
      }
    },

    // Seamless WAV diesel engine + auger loop
    updateDrillLoop(active, drillingRock, hardness = 1, heat = 0, boosting = false, speedRatio = 0) {
      if (this.muted || !active) {
        this.stopDrillLoop();
        return;
      }
      const ctx = this.ctx;
      const buf = this.buffers.drill_loop;
      if (!ctx || ctx.state !== 'running' || !buf) return;

      const now = ctx.currentTime;
      if (!this._drillLoop) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 320;
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        src.connect(filt);
        filt.connect(gain);
        gain.connect(this.master);
        src.start(now);
        this._drillLoop = { src, filt, gain };
      }

      const l = this._drillLoop;
      const targetRate = 0.86 + speedRatio * 0.16 + (drillingRock ? 0.14 : 0) + heat * 0.14 + (boosting ? 0.24 : 0);
      l.src.playbackRate.setTargetAtTime(targetRate, now, 0.06);

      const targetCutoff = boosting ? 1450 : (drillingRock ? 620 + hardness * 240 : 280 + speedRatio * 140);
      l.filt.frequency.setTargetAtTime(targetCutoff, now, 0.06);

      const targetVol = boosting ? 0.34 : (drillingRock ? 0.26 : (speedRatio > 0.05 ? 0.13 : 0.04));
      l.gain.gain.setTargetAtTime(targetVol, now, 0.05);
    },

    stopDrillLoop() {
      if (!this._drillLoop) return;
      const l = this._drillLoop;
      this._drillLoop = null;
      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        l.gain.gain.setTargetAtTime(0.0001, now, 0.03);
        setTimeout(() => {
          try { l.src.stop(); } catch (e) {}
          try { l.src.disconnect(); } catch (e) {}
        }, 120);
      } catch (e) {}
    },

    // Public semantic SFX API (all backed by real WAV samples!)
    rockBreak(hardness = 1) {
      const now = performance.now();
      if (now - this._lastRockMs < 46) return;
      this._lastRockMs = now;
      if (hardness >= 2) this.playSample('rock_stone', 0.42, hardness >= 3 ? 0.88 : 1.04, 0.09);
      else this.playSample('rock_sand', 0.32, 1.0, 0.10);
    },

    veinBreak(isAmber = false) {
      this.playSample('vein_gold', 0.52, isAmber ? 1.12 : 1.0, 0.06);
    },

    artifactFound() {
      this.playSample('artifact', 0.62, 1.0, 0.03);
    },

    turretShot(kind = 'turret') {
      const now = performance.now();
      if (now - this._lastShotMs < 40) return;
      this._lastShotMs = now;
      if (kind === 'laser') this.playSample('shot_laser', 0.40, 1.0, 0.06);
      else if (kind === 'flame') this.playSample('shot_flame', 0.34, 1.0, 0.08);
      else if (kind === 'minigun') this.playSample('shot_minigun', 0.30, 1.04, 0.08);
      else this.playSample('shot_turret', 0.38, 1.0, 0.07);
    },

    explosion(power = 1) {
      this.playSample('explosion', Math.min(0.75, 0.52 * power), power > 1 ? 0.90 : 1.02, 0.07);
    },

    bugHit() {
      const now = performance.now();
      if (now - this._lastBugHitMs < 42) return;
      this._lastBugHitMs = now;
      this.playSample('bug_hit', 0.34, 1.0, 0.10);
    },

    bugKill(heavy = false) {
      this.playSample('bug_kill', heavy ? 0.52 : 0.38, heavy ? 0.82 : 1.06, 0.09);
    },

    playerHit() {
      this.playSample('hull_hit', 0.56, 1.0, 0.06);
    },

    boost(isPhase = false) {
      this.playSample('boost', 0.48, isPhase ? 1.24 : 1.0, 0.05);
    },

    doorSlam() {
      this.playSample('door_slam', 0.54, 1.0, 0.04);
    },

    aegis() {
      this.playSample('shot_laser', 0.45, 0.85, 0.04);
    },

    levelUp() {
      this.playSample('level_up', 0.58, 1.0, 0.02);
    },

    extract() {
      this.playSample('artifact', 0.65, 1.15, 0.02);
    },

    pickup() {
      this.playSample('pickup', 0.36, 1.0, 0.08);
    },

    // Maps any legacy beep() calls to real WAV samples — ZERO synth bloops!
    playLegacyBeep(freq, dur = 0.07, type = 'triangle', vol = 0.04, slide = 0) {
      if (this.muted) return;
      if (freq <= 105 && dur >= 0.14) { this.explosion(0.95); return; }
      if (freq <= 165 && dur >= 0.18) { this.explosion(0.8); return; }
      if (freq >= 580 && slide > 150) { this.levelUp(); return; }
      if (freq >= 460 && slide > 100) { this.veinBreak(false); return; }
      if (freq >= 400 && slide > 0) { this.pickup(); return; }
      if (type === 'square') { this.rockBreak(1); return; }
      if (freq >= 240 && slide < -80) { this.turretShot('turret'); return; }
      if (freq <= 180) { this.bugHit(); return; }
      this.pickup();
    }
  };

  window.GameHaptics = GameHaptics;
  window.GameAudio = GameAudio;

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) GameAudio.stopDrillLoop();
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => GameAudio.stopDrillLoop());
  }
})();
