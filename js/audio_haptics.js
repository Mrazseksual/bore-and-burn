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

  const SILENT_WAV_URI = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';

  const isIOSDevice = () => {
    if (typeof navigator === 'undefined') return false;
    return /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  };

  const GameHaptics = {
    enabled: true,
    _lastDrillMs: 0,
    _lastAnyMs: 0,
    _iosLabel: null,
    _capHaptics() {
      return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics) || null;
    },
    _canVibrate() {
      return this.enabled && (Boolean(this._capHaptics()) || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') || isIOSDevice());
    },
    _iosSwitchTap() {
      if (typeof document === 'undefined' || !document.body) return;
      try {
        if (!this._iosLabel) {
          const id = 'bb-ios-haptic-sw';
          const wrap = document.createElement('div');
          wrap.setAttribute('aria-hidden', 'true');
          wrap.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none;z-index:-1;';
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.id = id;
          input.tabIndex = -1;
          input.setAttribute('switch', '');
          const label = document.createElement('label');
          label.htmlFor = id;
          wrap.appendChild(input);
          wrap.appendChild(label);
          document.body.appendChild(wrap);
          this._iosLabel = label;
        }
        this._iosLabel.click();
      } catch (e) {}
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
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(pattern); } catch (e) {}
        return;
      }
      if (isIOSDevice() && minGapMs >= 24) {
        this._iosSwitchTap();
      }
    },
    drillTick(hardness = 1) {
      if (!this.enabled) return;
      const cap = this._capHaptics();
      const hasVib = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      if (!cap && !hasVib) return;
      const now = performance.now();
      const gap = hardness >= 2.5 ? 58 : 78;
      if (now - this._lastDrillMs < gap) return;
      this._lastDrillMs = now;
      this._lastAnyMs = now;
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
    musicGain: null,
    buffers: {},
    _loading: false,
    _loaded: false,
    _iosAudioUnlocked: false,
    _unlockAudioEl: null,
    muted: false,
    musicEnabled: true,
    _bgmMode: 'off',
    _bgmTimer: null,
    _bgmStep: 0,
    _bgmNoiseBuf: null,
    _drillLoop: null,
    _lastShotMs: 0,
    _lastRockMs: 0,
    _lastBugHitMs: 0,

    _setPlaybackSession() {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        try {
          if (navigator.audioSession.type !== 'playback') {
            navigator.audioSession.type = 'playback';
          }
        } catch (e) {}
      }
    },

    ensure() {
      if (this.muted && !this.musicEnabled) return null;
      this._setPlaybackSession();
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.68;
          this.master.connect(this.ctx.destination);
          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;
          this.musicGain.connect(this.ctx.destination);
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state !== 'running') {
        try { this.ctx.resume().catch(() => {}); } catch (e) {}
      }
      if (!this._loading && (!this._loaded || Object.keys(this.buffers).length === 0)) {
        this.preloadAll();
      }
      if (this.musicEnabled && this._bgmMode !== 'off' && !this._bgmTimer) {
        this._startBgmLoop();
      }
      return this.ctx;
    },

    unlock() {
      this._setPlaybackSession();
      const ctx = this.ensure();
      // Програємо короткий тихий HTML <audio>, щоб iOS Safari дозволив звук навіть у беззвучному режимі
      if (!this._iosAudioUnlocked && typeof Audio !== 'undefined') {
        try {
          if (!this._unlockAudioEl) {
            const el = new Audio(SILENT_WAV_URI);
            el.playsInline = true;
            el.setAttribute('playsinline', '');
            el.preload = 'auto';
            this._unlockAudioEl = el;
          }
          const p = this._unlockAudioEl.play();
          if (p && typeof p.then === 'function') {
            p.then(() => { this._iosAudioUnlocked = true; }).catch(() => {});
          } else {
            this._iosAudioUnlocked = true;
          }
        } catch (e) {}
      }
      if (!ctx) return null;
      if (ctx.state !== 'running') {
        try { ctx.resume().catch(() => {}); } catch (e) {}
      }
      // 1-семпловий тихий імпульс у WebAudio синхронно розбуджує AudioContext на WebKit
      try {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (e) {}
      return ctx;
    },

    _decodeAudio(ctx, arrayBuffer) {
      return new Promise((resolve) => {
        try {
          const maybePromise = ctx.decodeAudioData(
            arrayBuffer,
            buf => resolve(buf || null),
            () => resolve(null)
          );
          if (maybePromise && typeof maybePromise.then === 'function') {
            maybePromise.then(buf => resolve(buf || null)).catch(() => resolve(null));
          }
        } catch (e) {
          resolve(null);
        }
      });
    },

    preloadAll() {
      if (this._loading || !this.ctx) return;
      if (this._loaded && Object.keys(this.buffers).length > 0) return;
      this._loading = true;
      const entries = Object.entries(SFX_MANIFEST);
      Promise.all(entries.map(([key, url]) =>
        fetch(url)
          .then(r => (r.ok ? r.arrayBuffer() : null))
          .then(ab => (ab && this.ctx ? this._decodeAudio(this.ctx, ab) : null))
          .then(buf => { if (buf) this.buffers[key] = buf; })
          .catch(() => {})
      )).finally(() => {
        this._loading = false;
        this._loaded = Object.keys(this.buffers).length > 0;
      });
    },

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime, 0.03);
      }
      if (this.muted) this.stopDrillLoop();
    },

    setMusicEnabled(enabled) {
      this.musicEnabled = !!enabled;
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.28 : 0, this.ctx.currentTime, 0.08);
      }
      if (!this.musicEnabled) {
        this._stopBgmLoop();
      } else if (this._bgmMode !== 'off') {
        this.ensure();
        this._startBgmLoop();
      }
    },

    setBgmMode(mode) {
      const next = mode || 'off';
      if (this._bgmMode === next) {
        if (this.musicEnabled && next !== 'off' && !this._bgmTimer && this.ctx && this.ctx.state === 'running') {
          this._startBgmLoop();
        }
        return;
      }
      this._bgmMode = next;
      if (next === 'off' || !this.musicEnabled) {
        this._stopBgmLoop();
        return;
      }
      this._bgmStep = 0;
      this._stopBgmLoop();
      this._startBgmLoop();
    },

    _ensureNoiseBuffer() {
      if (this._bgmNoiseBuf || !this.ctx) return this._bgmNoiseBuf;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 0.25), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this._bgmNoiseBuf = buf;
      return buf;
    },

    _startBgmLoop() {
      if (this._bgmTimer || !this.musicEnabled || this._bgmMode === 'off') return;
      const stepMsByMode = {
        town: 325,         // ~92 BPM eighth notes
        mine_calm: 134,    // ~112 BPM 16th notes
        mine_intense: 117, // ~128 BPM 16th notes
        mine_boss: 108     // ~138 BPM 16th notes
      };
      const ms = stepMsByMode[this._bgmMode] || 150;
      this._bgmTimer = setInterval(() => this._tickBgm(), ms);
    },

    _stopBgmLoop() {
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    },

    _bgmNote(freq, dur, type, vol, cutoff, delay = 0) {
      const ctx = this.ctx;
      if (!ctx || !this.musicGain || ctx.state !== 'running') return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff, t);
      filt.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },

    _bgmKick(vol = 0.45, punch = 115) {
      const ctx = this.ctx;
      if (!ctx || !this.musicGain || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(punch, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.18);
    },

    _bgmPerc(vol = 0.14, hpFreq = 2600, dur = 0.05) {
      const ctx = this.ctx;
      if (!ctx || !this.musicGain || ctx.state !== 'running') return;
      const buf = this._ensureNoiseBuffer();
      if (!buf) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = hpFreq;
      filt.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      src.start(t);
      src.stop(t + dur + 0.02);
    },

    _tickBgm() {
      if (!this.musicEnabled || this._bgmMode === 'off') {
        this._stopBgmLoop();
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') return;
      const s = this._bgmStep++;
      const m = this._bgmMode;

      // D-minor / Phrygian industrial scale frequencies
      if (m === 'town') {
        // Slow atmospheric dieselpunk base ambient
        const bassSeq = [73.42, 0, 0, 0, 55.00, 0, 0, 0, 58.27, 0, 0, 0, 65.41, 0, 55.00, 0];
        const padSeq  = [146.83, 0, 0, 0, 174.61, 0, 0, 0, 130.81, 0, 0, 0, 164.81, 0, 0, 0];
        const b = bassSeq[s % 16];
        const p = padSeq[s % 16];
        if (b) this._bgmNote(b, 0.95, 'triangle', 0.24, 210);
        if (p) this._bgmNote(p, 1.15, 'sine', 0.11, 420);
        if (s % 8 === 0) this._bgmKick(0.22, 85);
        if (s % 8 === 4) this._bgmPerc(0.06, 1400, 0.08);
      } else if (m === 'mine_calm') {
        // Steady underground drilling pulse
        const bassSeq = [73.42, 0, 73.42, 0, 73.42, 0, 87.31, 0, 65.41, 0, 65.41, 0, 58.27, 0, 65.41, 0];
        const arpSeq  = [293.66, 0, 0, 349.23, 0, 0, 261.63, 0, 293.66, 0, 0, 220.00, 0, 0, 233.08, 0];
        const b = bassSeq[s % 16];
        const a = arpSeq[s % 16];
        if (b) this._bgmNote(b, 0.20, 'sawtooth', 0.22, 260);
        if (a && (s % 32 < 16)) this._bgmNote(a, 0.16, 'triangle', 0.08, 620);
        if (s % 4 === 0) this._bgmKick(0.36, 105);
        if (s % 4 === 2) this._bgmPerc(0.08, 3600, 0.04);
      } else if (m === 'mine_intense') {
        // Horde / Extraction adrenaline layer
        const bassSeq = [73.42, 73.42, 0, 73.42, 87.31, 0, 82.41, 0, 73.42, 73.42, 0, 65.41, 58.27, 0, 65.41, 69.30];
        const leadSeq = [293.66, 0, 349.23, 0, 329.63, 0, 293.66, 261.63, 293.66, 0, 349.23, 0, 440.00, 0, 392.00, 0];
        const b = bassSeq[s % 16];
        const l = leadSeq[s % 16];
        if (b) this._bgmNote(b, 0.16, 'sawtooth', 0.26, 380);
        if (l) this._bgmNote(l, 0.14, 'sawtooth', 0.10, 920);
        if (s % 4 === 0) this._bgmKick(0.46, 120);
        if (s % 8 === 4) this._bgmPerc(0.18, 1200, 0.09);
        if (s % 2 === 1) this._bgmPerc(0.07, 4600, 0.03);
      } else if (m === 'mine_boss') {
        // Heavy boss fight industrial theme (Phrygian D1 / Eb1 / F1 / A1)
        const bassSeq = [73.42, 73.42, 77.78, 0, 73.42, 0, 87.31, 77.78, 73.42, 73.42, 110.0, 0, 87.31, 77.78, 73.42, 0];
        const leadSeq = [293.66, 0, 311.13, 0, 349.23, 0, 311.13, 293.66, 440.00, 0, 349.23, 0, 311.13, 0, 293.66, 0];
        const b = bassSeq[s % 16];
        const l = leadSeq[s % 16];
        if (b) this._bgmNote(b, 0.15, 'sawtooth', 0.30, 460);
        if (l) this._bgmNote(l, 0.14, 'square', 0.09, 1050);
        if (s % 4 === 0 || s % 16 === 10) this._bgmKick(0.52, 130);
        if (s % 8 === 4) this._bgmPerc(0.22, 950, 0.11);
        if (s % 2 === 0) this._bgmPerc(0.09, 4200, 0.035);
      }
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

    playerHit(heavy = false) {
      this.playSample('hull_hit', heavy ? 0.82 : 0.68, heavy ? 0.86 : 0.98, 0.05);
      // Deep low-end armor thud layered under the metallic clang so hits are unmistakable over drill/explosions
      if (!this.muted && this.ctx && this.master && this.ctx.state === 'running') {
        try {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(heavy ? 115 : 138, now);
          osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.16 : 0.11));
          gain.gain.setValueAtTime(heavy ? 0.34 : 0.24, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.12));
          osc.connect(gain);
          gain.connect(this.master);
          osc.start(now);
          osc.stop(now + (heavy ? 0.18 : 0.13));
        } catch (_) {}
      }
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
      if (document.hidden) {
        GameAudio.stopDrillLoop();
        GameAudio._stopBgmLoop();
      } else if (GameAudio.musicEnabled && GameAudio._bgmMode !== 'off') {
        GameAudio.ensure();
        GameAudio._startBgmLoop();
      }
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      GameAudio.stopDrillLoop();
      GameAudio._stopBgmLoop();
    });
  }
})();
