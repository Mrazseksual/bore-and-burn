// Sample-based WebAudio Engine + Tactile Haptics (Android + Capacitor iOS Taptic Engine ready)
// Uses 17 real WAV SFX in assets/sfx/ with pitch/gain randomization and seamless drill loop.

(function () {
  'use strict';

  const SFX_VER = '20261230k';
  const SFX_MANIFEST = {
    shot_turret:  `assets/sfx/shot_turret.wav?v=${SFX_VER}`,
    shot_minigun: `assets/sfx/shot_minigun.wav?v=${SFX_VER}`,
    shot_flame:   `assets/sfx/shot_flame.wav?v=${SFX_VER}`,
    shot_laser:   `assets/sfx/shot_laser.wav?v=${SFX_VER}`,
    rock_sand:    `assets/sfx/rock_sand.wav?v=${SFX_VER}`,
    rock_stone:   `assets/sfx/rock_stone.wav?v=${SFX_VER}`,
    vein_gold:    `assets/sfx/vein_gold.wav?v=${SFX_VER}`,
    artifact:     `assets/sfx/artifact.wav?v=${SFX_VER}`,
    explosion:    `assets/sfx/explosion.wav?v=${SFX_VER}`,
    bug_hit:      `assets/sfx/bug_hit.wav?v=${SFX_VER}`,
    bug_kill:     `assets/sfx/bug_kill.wav?v=${SFX_VER}`,
    hull_hit:     `assets/sfx/hull_hit.wav?v=${SFX_VER}`,
    boost:        `assets/sfx/boost.wav?v=${SFX_VER}`,
    door_slam:    `assets/sfx/door_slam.wav?v=${SFX_VER}`,
    level_up:     `assets/sfx/level_up.wav?v=${SFX_VER}`,
    upgrade:      `assets/sfx/upgrade.wav?v=${SFX_VER}`,
    ambush_rift:  `assets/sfx/ambush_rift.wav?v=${SFX_VER}`,
    overheat:     `assets/sfx/overheat.wav?v=${SFX_VER}`,
    pickup:       `assets/sfx/pickup.wav?v=${SFX_VER}`,
    drill_loop:   `assets/sfx/drill_loop.wav?v=${SFX_VER}`
  };

  const BGM_MANIFEST = {
    mine: 'assets/music/mine.mp3',
    boss: 'assets/music/boss.mp3'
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
    compressor: null,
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
    _bgmDucked: false,
    _bgmBuffers: {},
    _bgmPromises: {},
    _bgmWarmed: {},
    _bgmOffsets: {},
    _bgmCurrent: null, // { key, src, gain, startedAt, offset, rate }
    _bgmLoadId: 0,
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

    _musicTargetGain() {
      if (!this.musicEnabled) return 0;
      return this._bgmDucked ? 0.15 : 0.36;
    },

    ensure() {
      if (this.muted && !this.musicEnabled) return null;
      this._setPlaybackSession();
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          this.ctx = new AC();
          let outNode = this.ctx.destination;
          if (typeof this.ctx.createDynamicsCompressor === 'function') {
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -8;
            this.compressor.knee.value = 12;
            this.compressor.ratio.value = 4;
            this.compressor.attack.value = 0.005;
            this.compressor.release.value = 0.15;
            this.compressor.connect(this.ctx.destination);
            outNode = this.compressor;
          }
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.68;
          this.master.connect(outNode);
          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = this._musicTargetGain();
          this.musicGain.connect(outNode);
          if (typeof this.ctx.addEventListener === 'function') {
            this.ctx.addEventListener('statechange', () => {
              if (this.ctx && this.ctx.state === 'running' && this.musicEnabled && this._bgmMode !== 'off' && !this._bgmCurrent) {
                this._syncBgm();
              }
            });
          }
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
      if (this.musicEnabled && this._bgmMode !== 'off' && !this._bgmCurrent && this.ctx.state === 'running') {
        this._syncBgm();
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
        try {
          const r = ctx.resume();
          if (r && typeof r.then === 'function') {
            r.then(() => {
              if (this.musicEnabled && this._bgmMode !== 'off' && !this._bgmCurrent) {
                this._syncBgm();
              }
            }).catch(() => {});
          }
        } catch (e) {}
      } else if (this.musicEnabled && this._bgmMode !== 'off' && !this._bgmCurrent) {
        this._syncBgm();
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
        this.musicGain.gain.setTargetAtTime(this._musicTargetGain(), this.ctx.currentTime, 0.08);
      }
      if (!this.musicEnabled) {
        this._stopBgmLoop(0.22);
      } else if (this._bgmMode !== 'off') {
        this.ensure();
        this._syncBgm();
      }
    },

    setBgmDuck(ducked) {
      const next = !!ducked;
      if (this._bgmDucked === next) return;
      this._bgmDucked = next;
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this._musicTargetGain(), this.ctx.currentTime, 0.09);
      }
    },

    _bgmTrackForMode(mode) {
      if (mode === 'town' || mode === 'mine_calm' || mode === 'mine_intense') return 'mine';
      if (mode === 'mine_boss') return 'boss';
      return null;
    },

    _bgmParamsForMode(mode) {
      if (mode === 'town') return { gain: 0.72, rate: 1.0 };
      if (mode === 'mine_intense') return { gain: 1.08, rate: 1.03 };
      if (mode === 'mine_boss') return { gain: 1.04, rate: 1.0 };
      return { gain: 0.94, rate: 1.0 };
    },

    _warmBgmCache(trackKey) {
      if (!trackKey || this._bgmWarmed[trackKey] || !BGM_MANIFEST[trackKey]) return;
      this._bgmWarmed[trackKey] = true;
      // Легкий прогрів HTTP/SW кешу без декодування у RAM до моменту переходу
      try { fetch(BGM_MANIFEST[trackKey]).catch(() => {}); } catch (e) {}
    },

    _loadBgmBuffer(trackKey) {
      if (!trackKey || !BGM_MANIFEST[trackKey] || !this.ctx) return Promise.resolve(null);
      if (this._bgmBuffers[trackKey]) return Promise.resolve(this._bgmBuffers[trackKey]);
      if (this._bgmPromises[trackKey]) return this._bgmPromises[trackKey];
      const url = BGM_MANIFEST[trackKey];
      const p = fetch(url)
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(ab => (ab && this.ctx ? this._decodeAudio(this.ctx, ab) : null))
        .then(buf => {
          if (buf) this._bgmBuffers[trackKey] = buf;
          delete this._bgmPromises[trackKey];
          return buf || null;
        })
        .catch(() => {
          delete this._bgmPromises[trackKey];
          return null;
        });
      this._bgmPromises[trackKey] = p;
      return p;
    },

    _saveCurrentBgmOffset() {
      const cur = this._bgmCurrent;
      if (!cur || !this.ctx) return;
      const buf = this._bgmBuffers[cur.key];
      if (!buf || !buf.duration) return;
      const elapsed = Math.max(0, this.ctx.currentTime - cur.startedAt) * (cur.rate || 1);
      this._bgmOffsets[cur.key] = (cur.offset + elapsed) % buf.duration;
    },

    _pruneInactiveBgmBuffers(activeKey) {
      // Тримаємо у RAM лише поточний саундтрек (та бос-трек під час шахти), щоб iOS Safari не перевантажував пам'ять
      for (const k of Object.keys(this._bgmBuffers)) {
        if (k === activeKey) continue;
        if (activeKey === 'boss' && k === 'mine') continue;
        delete this._bgmBuffers[k];
      }
    },

    _stopBgmLoop(fadeSec = 0.25) {
      this._bgmLoadId++;
      const cur = this._bgmCurrent;
      if (!cur) return;
      this._saveCurrentBgmOffset();
      this._bgmCurrent = null;
      const ctx = this.ctx;
      try {
        if (ctx && cur.gain) {
          const now = ctx.currentTime;
          cur.gain.gain.cancelScheduledValues(now);
          cur.gain.gain.setValueAtTime(Math.max(0.0001, cur.gain.gain.value), now);
          cur.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        }
        setTimeout(() => {
          try { cur.src.stop(); } catch (e) {}
          try { cur.src.disconnect(); } catch (e) {}
          try { cur.gain.disconnect(); } catch (e) {}
        }, Math.round(fadeSec * 1000) + 80);
      } catch (e) {}
    },

    _startBgmLoop() {
      this._syncBgm();
    },

    _syncBgm() {
      if (!this.musicEnabled || this._bgmMode === 'off') {
        this._stopBgmLoop(0.25);
        return;
      }
      const trackKey = this._bgmTrackForMode(this._bgmMode);
      if (!trackKey) {
        this._stopBgmLoop(0.25);
        return;
      }
      const ctx = this.ctx;
      if (!ctx || !this.musicGain || ctx.state !== 'running') return;

      const params = this._bgmParamsForMode(this._bgmMode);
      const cur = this._bgmCurrent;
      // Якщо грає той самий трек (наприклад mine_calm <-> mine_intense) — плавно змінюємо гучність і темп без перезапуску!
      if (cur && cur.key === trackKey) {
        const now = ctx.currentTime;
        cur.gain.gain.setTargetAtTime(params.gain, now, 0.25);
        cur.src.playbackRate.setTargetAtTime(params.rate, now, 0.35);
        cur.rate = params.rate;
        return;
      }

      const loadId = ++this._bgmLoadId;
      this._loadBgmBuffer(trackKey).then(buf => {
        if (!buf || loadId !== this._bgmLoadId) return;
        if (!this.musicEnabled || this._bgmTrackForMode(this._bgmMode) !== trackKey) return;
        if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;

        const now = this.ctx.currentTime;
        const fadeSec = this._bgmCurrent ? 0.85 : 0.45;
        const prev = this._bgmCurrent;
        if (prev) {
          this._saveCurrentBgmOffset();
          try {
            prev.gain.gain.cancelScheduledValues(now);
            prev.gain.gain.setValueAtTime(Math.max(0.0001, prev.gain.gain.value), now);
            prev.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
            setTimeout(() => {
              try { prev.src.stop(); } catch (e) {}
              try { prev.src.disconnect(); } catch (e) {}
              try { prev.gain.disconnect(); } catch (e) {}
            }, Math.round(fadeSec * 1000) + 90);
          } catch (e) {}
        }

        const pNow = this._bgmParamsForMode(this._bgmMode);
        const offset = (trackKey === 'boss') ? 0 : ((this._bgmOffsets[trackKey] || 0) % Math.max(0.1, buf.duration));
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = pNow.rate;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(pNow.gain, now + fadeSec);
        src.connect(g);
        g.connect(this.musicGain);
        src.start(now, offset);

        this._bgmCurrent = { key: trackKey, src, gain: g, startedAt: now, offset, rate: pNow.rate };

        // Очищаємо зайві декодовані буфери після кросфейду та тихо прогріваємо кеш наступного треку
        setTimeout(() => {
          if (this._bgmCurrent && this._bgmCurrent.key === trackKey) {
            this._pruneInactiveBgmBuffers(trackKey);
          }
        }, Math.round(fadeSec * 1000) + 250);
        if (trackKey === 'town') this._warmBgmCache('mine');
        else if (trackKey === 'mine') this._warmBgmCache('boss');
      });
    },

    setBgmMode(mode) {
      const next = mode || 'off';
      if (this._bgmMode === next) {
        if (this.musicEnabled && next !== 'off' && !this._bgmCurrent && this.ctx && this.ctx.state === 'running') {
          this._syncBgm();
        }
        return;
      }
      this._bgmMode = next;
      if (next === 'off' || !this.musicEnabled) {
        this._stopBgmLoop(0.25);
        return;
      }
      this._syncBgm();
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
      if (now - this._lastRockMs < 52) return;
      this._lastRockMs = now;
      if (hardness >= 2) this.playSample('rock_stone', 0.56, hardness >= 3 ? 0.88 : 1.02, 0.09);
      else this.playSample('rock_sand', 0.48, 1.0, 0.10);
    },

    veinBreak(isAmber = false) {
      this.playSample('vein_gold', 0.64, isAmber ? 1.10 : 1.0, 0.06);
    },

    artifactFound() {
      this.playSample('artifact', 0.66, 1.0, 0.02);
    },

    turretShot(kind = 'turret') {
      const now = performance.now();
      if (now - this._lastShotMs < 42) return;
      this._lastShotMs = now;
      if (kind === 'laser') this.playSample('shot_laser', 0.46, 1.0, 0.06);
      else if (kind === 'flame') this.playSample('shot_flame', 0.34, 1.0, 0.08);
      else if (kind === 'minigun') this.playSample('shot_minigun', 0.30, 1.04, 0.08);
      else this.playSample('shot_turret', 0.40, 1.0, 0.07);
    },

    explosion(power = 1) {
      this.playSample('explosion', Math.min(0.76, 0.54 * power), power > 1 ? 0.90 : 1.02, 0.07);
    },

    bugHit() {
      const now = performance.now();
      if (now - this._lastBugHitMs < 46) return;
      this._lastBugHitMs = now;
      this.playSample('bug_hit', 0.46, 1.0, 0.10);
    },

    bugKill(heavy = false) {
      this.playSample('bug_kill', heavy ? 0.56 : 0.42, heavy ? 0.82 : 1.06, 0.09);
    },

    playerHit(heavy = false) {
      this.playSample('hull_hit', heavy ? 0.84 : 0.72, heavy ? 0.88 : 1.0, 0.05);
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
      this.playSample('boost', 0.52, isPhase ? 1.20 : 1.0, 0.05);
    },

    overheat() {
      this.playSample('overheat', 0.62, 1.0, 0.03);
    },

    ambushRift() {
      this.playSample('ambush_rift', 0.70, 1.0, 0.04);
    },

    doorSlam() {
      this.playSample('door_slam', 0.58, 1.0, 0.04);
    },

    uiClick() {
      this.playSample('door_slam', 0.34, 1.14, 0.05);
    },

    aegis() {
      this.playSample('shot_laser', 0.45, 0.85, 0.04);
    },

    levelUp() {
      this.playSample('level_up', 0.62, 1.0, 0.02);
    },

    workshopUpgrade() {
      this.playSample('upgrade', 0.62, 1.0, 0.03);
    },

    extract() {
      this.playSample('artifact', 0.68, 1.12, 0.02);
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
