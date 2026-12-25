// Procedural WebAudio Engine + Tactile Haptics for BORE & BURN
// Replaces flat beeps with layered drill rumble, stone crunch, gunfire, explosions, and throttled vibration.

(function () {
  'use strict';

  const GameHaptics = {
    enabled: true,
    _lastDrillMs: 0,
    _lastAnyMs: 0,
    _canVibrate() {
      return this.enabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    },
    _vibrate(pattern, minGapMs = 18) {
      if (!this._canVibrate()) return;
      const now = performance.now();
      if (now - this._lastAnyMs < minGapMs) return;
      this._lastAnyMs = now;
      try { navigator.vibrate(pattern); } catch (e) {}
    },
    drillTick(hardness = 1) {
      if (!this._canVibrate()) return;
      const now = performance.now();
      const gap = hardness >= 2.5 ? 55 : 72;
      if (now - this._lastDrillMs < gap) return;
      this._lastDrillMs = now;
      this._lastAnyMs = now;
      const dur = hardness >= 2.5 ? 11 : 7;
      try { navigator.vibrate(dur); } catch (e) {}
    },
    blockBreak(hard = false) {
      this._vibrate(hard ? [16, 12, 10] : 13, 28);
    },
    veinBreak(isAmber = false) {
      this._vibrate(isAmber ? [20, 18, 28] : [14, 16, 20], 30);
    },
    enemyKill(heavy = false) {
      this._vibrate(heavy ? [20, 16, 24] : 10, 24);
    },
    explosion() {
      this._vibrate([32, 18, 44], 40);
    },
    playerHit() {
      this._vibrate([38, 22, 34], 40);
    },
    boost() {
      this._vibrate([16, 14, 24], 30);
    },
    artifact() {
      this._vibrate([14, 18, 16, 18, 30], 30);
    }
  };

  const GameAudio = {
    ctx: null,
    master: null,
    noiseBuf: null,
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
          this.master.gain.value = 0.52;
          this.master.connect(this.ctx.destination);
          this._buildNoiseBuffer();
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = sr * 1.5;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Slightly warm pink/brown-tinted noise for organic rock & fire
        last = (last + 0.28 * white) / 1.28;
        data[i] = Math.max(-1, Math.min(1, last * 1.9 + white * 0.45));
      }
      this.noiseBuf = buf;
    },

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.52, this.ctx.currentTime, 0.03);
      }
      if (this.muted) this.stopDrillLoop();
    },

    // Continuous procedural drill motor + stone grinding loop
    updateDrillLoop(active, drillingRock, hardness = 1, heat = 0, boosting = false, speedRatio = 0) {
      if (this.muted || !active) {
        this.stopDrillLoop();
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || !this.noiseBuf) return;

      const now = ctx.currentTime;
      if (!this._drillLoop) {
        // Engine hum oscillator
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 48;
        const oscFilter = ctx.createBiquadFilter();
        oscFilter.type = 'lowpass';
        oscFilter.frequency.value = 180;
        const oscGain = ctx.createGain();
        oscGain.gain.value = 0.0001;
        osc.connect(oscFilter);
        oscFilter.connect(oscGain);
        oscGain.connect(this.master);
        osc.start(now);

        // Rock grinding noise
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuf;
        noise.loop = true;
        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = 520;
        noiseFilter.Q.value = 1.4;
        const noiseGain = ctx.createGain();
        noiseGain.gain.value = 0.0001;
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.master);
        noise.start(now);

        this._drillLoop = { osc, oscFilter, oscGain, noise, noiseFilter, noiseGain };
      }

      const l = this._drillLoop;
      const baseFreq = 42 + speedRatio * 24 + (drillingRock ? 18 : 0) + heat * 16 + (boosting ? 32 : 0);
      l.osc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      l.oscFilter.frequency.setTargetAtTime(boosting ? 420 : (drillingRock ? 260 + hardness * 60 : 140), now, 0.06);
      const motorVol = speedRatio > 0.05 || drillingRock || boosting
        ? (boosting ? 0.11 : (drillingRock ? 0.085 : 0.045))
        : 0.015;
      l.oscGain.gain.setTargetAtTime(motorVol, now, 0.05);

      const grindFreq = 360 + hardness * 240 + heat * 220 + (boosting ? 280 : 0);
      l.noiseFilter.frequency.setTargetAtTime(grindFreq, now, 0.05);
      const grindVol = drillingRock ? (boosting ? 0.19 : 0.13) : (boosting ? 0.08 : 0.0001);
      l.noiseGain.gain.setTargetAtTime(grindVol, now, 0.04);
    },

    stopDrillLoop() {
      if (!this._drillLoop) return;
      const l = this._drillLoop;
      this._drillLoop = null;
      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        l.oscGain.gain.setTargetAtTime(0.0001, now, 0.03);
        l.noiseGain.gain.setTargetAtTime(0.0001, now, 0.03);
        setTimeout(() => {
          try { l.osc.stop(); l.noise.stop(); } catch (e) {}
          try { l.osc.disconnect(); l.noise.disconnect(); } catch (e) {}
        }, 120);
      } catch (e) {}
    },

    _playNoise(dur, filterType, freqStart, freqEnd, vol, q = 1.0) {
      const ctx = this.ensure();
      if (!ctx || !this.noiseBuf) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const offset = Math.random() * Math.max(0.05, this.noiseBuf.duration - dur - 0.05);
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.Q.value = q;
      filt.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        filt.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, vol), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      src.start(now, offset, dur + 0.02);
    },

    _playTone(type, freqStart, freqEnd, dur, vol, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
      }
      g.gain.setValueAtTime(Math.max(0.001, vol), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },

    rockBreak(hardness = 1) {
      const now = performance.now();
      if (now - this._lastRockMs < 42) return;
      this._lastRockMs = now;
      const pitch = hardness >= 2.5 ? 0.72 : (hardness >= 1.5 ? 0.88 : 1.08);
      const jitter = 0.9 + Math.random() * 0.2;
      // Low rock thud + crisp gravel crack
      this._playTone('triangle', 125 * pitch * jitter, 42 * pitch, 0.085, 0.13);
      this._playNoise(0.09, 'bandpass', 920 * pitch * jitter, 280, 0.15, 1.1);
    },

    veinBreak(isAmber = false) {
      const base = isAmber ? 620 : 520;
      this._playNoise(0.11, 'bandpass', 1400, 480, 0.14, 1.3);
      this._playTone('triangle', base, base * 1.45, 0.14, 0.11, 0);
      this._playTone('sine', base * 1.5, base * 2.0, 0.18, 0.09, 0.045);
    },

    artifactFound() {
      this._playNoise(0.14, 'highpass', 1600, 700, 0.11, 0.9);
      this._playTone('triangle', 440, 554, 0.16, 0.11, 0);
      this._playTone('triangle', 554, 659, 0.18, 0.11, 0.07);
      this._playTone('sine', 659, 880, 0.28, 0.12, 0.14);
    },

    turretShot(kind = 'turret') {
      const now = performance.now();
      if (now - this._lastShotMs < 38) return;
      this._lastShotMs = now;
      const jitter = 0.92 + Math.random() * 0.16;
      if (kind === 'laser') {
        this._playTone('sawtooth', 980 * jitter, 260, 0.11, 0.08);
        this._playNoise(0.06, 'highpass', 2200, 900, 0.06, 1.2);
      } else if (kind === 'missile') {
        this._playNoise(0.16, 'bandpass', 720 * jitter, 240, 0.14, 1.6);
        this._playTone('sawtooth', 210 * jitter, 75, 0.14, 0.10);
      } else if (kind === 'lightning') {
        this._playNoise(0.09, 'highpass', 2400, 1200, 0.13, 1.8);
        this._playTone('square', 680 * jitter, 180, 0.08, 0.06);
      } else if (kind === 'flame') {
        this._playNoise(0.13, 'lowpass', 950, 320, 0.11, 0.8);
      } else {
        // Punchy autocannon / minigun transient
        this._playTone('triangle', 220 * jitter, 68, 0.055, 0.10);
        this._playNoise(0.05, 'bandpass', 1650 * jitter, 420, 0.12, 1.2);
      }
    },

    explosion(power = 1) {
      const dur = Math.min(0.45, 0.24 + power * 0.1);
      this._playTone('sine', 115, 24, dur, Math.min(0.28, 0.18 * power));
      this._playTone('sawtooth', 85, 28, dur * 0.75, Math.min(0.16, 0.10 * power));
      this._playNoise(dur, 'lowpass', 780, 110, Math.min(0.28, 0.20 * power), 0.9);
    },

    bugHit() {
      const now = performance.now();
      if (now - this._lastBugHitMs < 40) return;
      this._lastBugHitMs = now;
      const jitter = 0.88 + Math.random() * 0.24;
      this._playTone('triangle', 190 * jitter, 95, 0.05, 0.08);
      this._playNoise(0.045, 'bandpass', 1100 * jitter, 500, 0.07, 1.4);
    },

    bugKill(heavy = false) {
      const jitter = 0.9 + Math.random() * 0.2;
      this._playTone('sawtooth', (heavy ? 130 : 210) * jitter, 52, heavy ? 0.16 : 0.09, heavy ? 0.14 : 0.09);
      this._playNoise(heavy ? 0.15 : 0.08, 'bandpass', 850 * jitter, 220, heavy ? 0.16 : 0.10, 1.2);
    },

    playerHit() {
      this._playTone('sawtooth', 165, 48, 0.18, 0.18);
      this._playNoise(0.14, 'bandpass', 620, 180, 0.18, 1.0);
    },

    boost(isPhase = false) {
      if (isPhase) {
        this._playTone('sine', 240, 740, 0.18, 0.12);
        this._playNoise(0.18, 'highpass', 1200, 3200, 0.12, 1.2);
      } else {
        this._playTone('sawtooth', 95, 290, 0.16, 0.12);
        this._playNoise(0.20, 'bandpass', 480, 1400, 0.14, 1.0);
      }
    },

    doorSlam() {
      this._playTone('sine', 95, 28, 0.22, 0.20);
      this._playNoise(0.16, 'lowpass', 380, 90, 0.16, 0.9);
    },

    aegis() {
      this._playTone('sine', 520, 220, 0.20, 0.13);
      this._playTone('triangle', 780, 360, 0.16, 0.09, 0.03);
    },

    levelUp() {
      this._playTone('triangle', 440, 440, 0.11, 0.11, 0);
      this._playTone('triangle', 554, 554, 0.11, 0.11, 0.07);
      this._playTone('triangle', 659, 659, 0.14, 0.12, 0.14);
      this._playTone('sine', 880, 880, 0.26, 0.13, 0.21);
    },

    extract() {
      this._playTone('triangle', 523, 659, 0.14, 0.12, 0);
      this._playTone('triangle', 659, 784, 0.16, 0.12, 0.09);
      this._playTone('sine', 784, 1046, 0.34, 0.14, 0.18);
    },

    pickup() {
      this._playTone('sine', 580, 840, 0.09, 0.08);
    }
  };

  window.GameHaptics = GameHaptics;
  window.GameAudio = GameAudio;
})();
