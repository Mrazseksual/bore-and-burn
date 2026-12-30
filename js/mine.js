// Рушій Шахти: сітка 25x150 (з масштабуванням), блоки Пісок (10 ХП), Глина (20 ХП), Камінь (50 ХП),
// вбудоване в блоки золото (гарантовано >= 1 на екрані), 3 рідкісні артефакти,
// чесне тверде буріння (не проїзд крізь блоки!), BFS-рій у тунелях та таймер виживання 5:00+.

const TILE = 48;
const SUB = 4;               // 4x4 мікро-комірок на 1 тайл для плавного 360° буріння
const SUB_CELL = TILE / SUB; // 12 px
const CHUNK_ROWS = 12;       // висота одного offscreen-чанка в тайлах (576 px)

const B_EMPTY = 0;
const B_SAND = 1;
const B_CLAY = 2;
const B_GRAVEL = 3;
const B_ROCK = 4;
const B_STONE = B_GRAVEL; // зворотна сумісність
const B_WALL = 99;        // Незруйновні стіни шахти (вище за 30 порід)

// 30 унікальних порід із плавним зростанням ХП, золота, досвіду та візуальної палітри
const BLOCK_DEFS = {
  1:  { key: 'block.sand',      asset: 'blocks.sand',   hp: 10,   fill: '#d6a15c', shade: '#b5803d', hi: '#eab975', chip: '#d8b47c', xp: 1,   gold: 1 },
  2:  { key: 'block.clay',      asset: 'blocks.clay',   hp: 20,   fill: '#9e583c', shade: '#7c3f28', hi: '#b86e50', chip: '#a86b4c', xp: 2,   gold: 2 },
  3:  { key: 'block.gravel',    asset: 'blocks.gravel', hp: 45,   fill: '#7c766e', shade: '#59544e', hi: '#9c968d', chip: '#918b82', xp: 4,   gold: 5 },
  4:  { key: 'block.stone',     asset: 'blocks.stone',  hp: 75,   fill: '#57534e', shade: '#3f3b37', hi: '#78716c', chip: '#a8a29e', xp: 6,   gold: 10 },
  5:  { key: 'block.limestone', asset: 'blocks.limestone', hp: 100,  fill: '#c2b99f', shade: '#9e9478', hi: '#e2dac4', chip: '#d6ceba', xp: 8,   gold: 14 },
  6:  { key: 'block.slate',     asset: 'blocks.slate',     hp: 130,  fill: '#475569', shade: '#334155', hi: '#64748b', chip: '#94a3b8', xp: 10,  gold: 20 },
  7:  { key: 'block.granite',   asset: 'blocks.granite',   hp: 165,  fill: '#6d5d63', shade: '#4e4146', hi: '#927e85', chip: '#b09ba2', xp: 13,  gold: 28 },
  8:  { key: 'block.basalt',    asset: 'blocks.basalt',    hp: 200,  fill: '#292524', shade: '#1c1917', hi: '#57534e', chip: '#78716c', xp: 16,  gold: 38 },
  9:  { key: 'block.copper',    asset: 'blocks.copper',    hp: 240,  fill: '#9a4d2e', shade: '#6e341d', hi: '#ea8c55', chip: '#f59e0b', xp: 20,  gold: 52 },
  10: { key: 'block.iron',      asset: 'blocks.iron',      hp: 285,  fill: '#525b66', shade: '#373e47', hi: '#94a3b8', chip: '#cbd5e1', xp: 24,  gold: 70 },
  11: { key: 'block.quartzite', asset: 'blocks.quartzite', hp: 335,  fill: '#cbd5e1', shade: '#94a3b8', hi: '#f8fafc', chip: '#e2e8f0', xp: 29,  gold: 92 },
  12: { key: 'block.obsidian',  asset: 'blocks.obsidian',  hp: 390,  fill: '#1e1b4b', shade: '#0f0a2a', hi: '#6366f1', chip: '#818cf8', xp: 35,  gold: 120 },
  13: { key: 'block.sulfur',    asset: 'blocks.sulfur',    hp: 445,  fill: '#856d1b', shade: '#5c4b10', hi: '#eab308', chip: '#fde047', xp: 42,  gold: 155 },
  14: { key: 'block.malachite', asset: 'blocks.malachite', hp: 505,  fill: '#115e59', shade: '#0a3d3a', hi: '#2dd4bf', chip: '#5eead4', xp: 50,  gold: 200 },
  15: { key: 'block.cobalt',    asset: 'blocks.cobalt',    hp: 570,  fill: '#1e3a8a', shade: '#172554', hi: '#3b82f6', chip: '#60a5fa', xp: 59,  gold: 260 },
  16: { key: 'block.titanium',  asset: 'blocks.titanium',  hp: 635,  fill: '#64748b', shade: '#334155', hi: '#cbd5e1', chip: '#f1f5f9', xp: 70,  gold: 330 },
  17: { key: 'block.tungsten',  asset: 'blocks.tungsten',  hp: 705,  fill: '#3f3f46', shade: '#27272a', hi: '#a1a1aa', chip: '#d4d4d8', xp: 82,  gold: 420 },
  18: { key: 'block.amethyst',  asset: 'blocks.amethyst',  hp: 780,  fill: '#581c87', shade: '#3b0764', hi: '#c084fc', chip: '#e9d5ff', xp: 96,  gold: 540 },
  19: { key: 'block.ruby',      asset: 'blocks.ruby',      hp: 860,  fill: '#881337', shade: '#4c0519', hi: '#fb7185', chip: '#fda4af', xp: 112, gold: 690 },
  20: { key: 'block.emerald',   asset: 'blocks.emerald',    hp: 940,  fill: '#065f46', shade: '#022c22', hi: '#34d399', chip: '#6ee7b7', xp: 130, gold: 880 },
  21: { key: 'block.sapphire',  asset: 'blocks.sapphire',   hp: 1025, fill: '#075985', shade: '#0c4a6e', hi: '#38bdf8', chip: '#7dd3fc', xp: 150, gold: 1120 },
  22: { key: 'block.diamond',   asset: 'blocks.diamond',    hp: 1110, fill: '#155e75', shade: '#083344', hi: '#67e8f9', chip: '#cffafe', xp: 175, gold: 1450 },
  23: { key: 'block.gabbro',    asset: 'blocks.gabbro',     hp: 1200, fill: '#431407', shade: '#270a03', hi: '#f97316', chip: '#fdba74', xp: 205, gold: 1850 },
  24: { key: 'block.uranium',   asset: 'blocks.uranium',    hp: 1295, fill: '#365314', shade: '#1a2e05', hi: '#a3e635', chip: '#bef264', xp: 240, gold: 2350 },
  25: { key: 'block.mythril',   asset: 'blocks.mythril',    hp: 1390, fill: '#1d4ed8', shade: '#1e3a8a', hi: '#93c5fd', chip: '#dbeafe', xp: 280, gold: 3000 },
  26: { key: 'block.adamantite',asset: 'blocks.adamantite', hp: 1490, fill: '#701a75', shade: '#4a044e', hi: '#e879f9', chip: '#f5d0fe', xp: 325, gold: 3850 },
  27: { key: 'block.abyssal',   asset: 'blocks.abyssal',    hp: 1595, fill: '#312e81', shade: '#1e1b4b', hi: '#818cf8', chip: '#c7d2fe', xp: 380, gold: 4950 },
  28: { key: 'block.iridium',   asset: 'blocks.iridium',    hp: 1700, fill: '#4c1d95', shade: '#2e1065', hi: '#f472b6', chip: '#fbcfe8', xp: 445, gold: 6400 },
  29: { key: 'block.neutron',   asset: 'blocks.neutron',    hp: 1810, fill: '#0f172a', shade: '#020617', hi: '#22d3ee', chip: '#67e8f9', xp: 520, gold: 8300 },
  30: { key: 'block.titancore', asset: 'blocks.titancore',  hp: 1925, fill: '#7c2d12', shade: '#431407', hi: '#facc15', chip: '#fef08a', xp: 620, gold: 11000 }
};

// 8 типів підземних жуків + адаптивні контр-типи + Копач і Камікадзе
const ENEMY_TYPES = {
  rusher:   { hp: 26,  speed: 112, dmg: 10, r: 9.5,  fill: '#dc2626', stroke: '#450a0a', xp: 2, heavy: false },
  spitter:  { hp: 36,  speed: 86,  dmg: 11, r: 12.0, fill: '#65a30d', stroke: '#1a2e05', xp: 3, heavy: false, ranged: true },
  armored:  { hp: 86,  speed: 70,  dmg: 16, r: 19.5, fill: '#57534e', stroke: '#fbbf24', xp: 5, heavy: true,  bulletResist: 0.45, frontShield: true, kbResist: 0.65 },
  pyro:     { hp: 56,  speed: 98,  dmg: 14, r: 13.5, fill: '#ea580c', stroke: '#fef08a', xp: 4, heavy: true,  fireResist: 0.70, cryoWeak: 1.5 },
  frost:    { hp: 54,  speed: 110, dmg: 13, r: 13.0, fill: '#0284c7', stroke: '#e0f2fe', xp: 4, heavy: false, cryoImmune: true, fireWeak: 1.5, stunResist: 0.5 },
  brood:    { hp: 126, speed: 64,  dmg: 19, r: 21.0, fill: '#7e22ce', stroke: '#f0abfc', xp: 7, heavy: true,  kbResist: 0.75, splits: true },
  digger:   { hp: 68,  speed: 86,  dmg: 15, r: 14.5, fill: '#a16207', stroke: '#fde047', xp: 5, heavy: true,  canDig: true, kbResist: 0.5 },
  kamikaze: { hp: 24,  speed: 128, dmg: 22, r: 10.5, fill: '#f97316', stroke: '#fef08a', xp: 3, heavy: false, explodes: true }
};

window.MineGame = {
  canvas: null,
  ctx: null,
  active: false,
  paused: false,
  rafId: null,
  lastTime: 0,
  state: null,
  onRunEnd: null, // callback({ won, goldEarned, artifactsFound, maxDepth })
  onPerkPrompt: null, // callback(choices, lvl)

  // Ввід (WASD + плаваючий стик однією рукою / мишкою)
  keys: {},
  pointer: { active: false, id: null, startX: 0, startY: 0, curX: 0, curY: 0, dx: 0, dy: 0, mag: 0 },
  mouse: { x: 0, y: 0, inside: false }, // курсор для наведення башти (екранні координати полотна)

  // Синтезатор звуку (WebAudio без зовнішніх файлів)
  audioCtx: null,
  usePixi: false,

  init(canvasEl, callbacks) {
    this.canvas = canvasEl;
    if (window.MinePixiEngine && window.MinePixiEngine.init(canvasEl)) {
      this.usePixi = true;
      this.ctx = null;
    } else {
      this.usePixi = false;
      this.ctx = canvasEl.getContext('2d');
    }
    this.onRunEnd = callbacks.onRunEnd;
    this.onPerkPrompt = callbacks.onPerkPrompt;
    this.bindInputs();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },

  ensureAudio() {
    const soundOn = !window.AppState || window.AppState.save.soundOn;
    if (window.GameAudio) {
      window.GameAudio.setMuted(!soundOn);
      if (soundOn) window.GameAudio.ensure();
      return;
    }
    if (!soundOn) return;
    if (!this.audioCtx) {
      try { this.audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  },

  beep(freq, dur = 0.07, type = 'triangle', vol = 0.04, slide = 0) {
    if (!window.AppState || !window.AppState.save.soundOn) return;
    if (window.GameAudio && typeof window.GameAudio.playLegacyBeep === 'function') {
      window.GameAudio.setMuted(false);
      window.GameAudio.playLegacyBeep(freq, dur, type, vol, slide);
      return;
    }
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const g = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },

  triggerImpact(shake = 0, hitStopSec = 0, shaderPulse = 0, kickX = 0, kickY = 0) {
    const st = this.state;
    if (!st) return;
    if (shake > 0) st.shake = Math.max(st.shake || 0, shake);
    if (hitStopSec > 0) st.hitStop = Math.max(st.hitStop || 0, hitStopSec);
    if (shaderPulse > 0) st.shaderPulse = Math.max(st.shaderPulse || 0, shaderPulse);
    if (kickX) st.camKickX = (st.camKickX || 0) + kickX;
    if (kickY) st.camKickY = (st.camKickY || 0) + kickY;
  },

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const rw = Math.max(1, Math.floor(rect.width));
    const rh = Math.max(1, Math.floor(rect.height));
    this.viewW = rw;
    this.viewH = rh;
    if (this.usePixi && window.MinePixiEngine) {
      window.MinePixiEngine.resize(rw, rh);
    } else if (this.ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rw * dpr));
      this.canvas.height = Math.max(1, Math.floor(rh * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  },

  bindInputs() {
    window.addEventListener('keydown', e => {
      if (!this.active) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys[e.code] = true;
      if (e.code === 'Space' && !this.paused) {
        this.triggerBoost();
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    const startPtr = (id, clientX, clientY) => {
      if (!this.active || this.paused) return;
      this.ensureAudio();
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.active = true;
      this.pointer.id = id;
      this.pointer.startX = clientX - rect.left;
      this.pointer.startY = clientY - rect.top;
      this.pointer.curX = this.pointer.startX;
      this.pointer.curY = this.pointer.startY;
      this.pointer.dx = 0;
      this.pointer.dy = 0;
      this.pointer.mag = 0;
    };

    const movePtr = (id, clientX, clientY) => {
      if (!this.pointer.active || this.pointer.id !== id) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.curX = clientX - rect.left;
      this.pointer.curY = clientY - rect.top;
      const rx = this.pointer.curX - this.pointer.startX;
      const ry = this.pointer.curY - this.pointer.startY;
      const dist = Math.hypot(rx, ry);
      const maxR = 46;
      if (dist > 3) {
        this.pointer.dx = rx / dist;
        this.pointer.dy = ry / dist;
        this.pointer.mag = Math.min(1, dist / maxR);
      } else {
        this.pointer.dx = 0;
        this.pointer.dy = 0;
        this.pointer.mag = 0;
      }
    };

    const endPtr = id => {
      if (this.pointer.active && this.pointer.id === id) {
        this.pointer.active = false;
        this.pointer.id = null;
        this.pointer.dx = 0;
        this.pointer.dy = 0;
        this.pointer.mag = 0;
      }
    };

    this.canvas.addEventListener('touchstart', e => {
      if (this.pointer.active) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      startPtr(t.identifier, t.clientX, t.clientY);
    }, { passive: false });

    window.addEventListener('touchmove', e => {
      if (!this.pointer.active) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.pointer.id) {
          e.preventDefault();
          movePtr(t.identifier, t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    window.addEventListener('touchend', e => {
      for (let i = 0; i < e.changedTouches.length; i++) endPtr(e.changedTouches[i].identifier);
    });
    window.addEventListener('touchcancel', e => {
      for (let i = 0; i < e.changedTouches.length; i++) endPtr(e.changedTouches[i].identifier);
    });

    this.canvas.addEventListener('mousedown', e => {
      if (e.button === 0) startPtr('mouse', e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', e => {
      if (this.pointer.active && this.pointer.id === 'mouse') movePtr('mouse', e.clientX, e.clientY);
      // Наведення башти на курсор (лише десктоп-мишка, без натиснутої кнопки)
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.inside = this.mouse.x >= 0 && this.mouse.y >= 0 && this.mouse.x <= rect.width && this.mouse.y <= rect.height;
    });
    this.canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    this.canvas.addEventListener('touchstart', () => { this.mouse.inside = false; }, { passive: true });
    window.addEventListener('mouseup', () => endPtr('mouse'));
  },

  startRun(save) {
    this.resize();
    this.ensureAudio();

    const dailyInfo = save && save._dailyRun ? save._dailyRun : null;
    const params = window.getMineParams(save, dailyInfo ? dailyInfo.level : undefined);
    if (dailyInfo) {
      const m1 = dailyInfo.mutators && dailyInfo.mutators[0];
      const m2 = dailyInfo.mutators && dailyInfo.mutators[1];
      params.mutator = {
        id: m1 ? m1.id : 'elite_swarm',
        goldMult: dailyInfo.goldMult || 1.6,
        xpMult: Math.max(1.15, ((m1 && m1.xpMult) || 1) * ((m2 && m2.xpMult) || 1)),
        enemyHpMult: ((m1 && m1.enemyHpMult) || 1) * ((m2 && m2.enemyHpMult) || 1),
        extraBurrows: ((m1 && m1.extraBurrows) || 0) + ((m2 && m2.extraBurrows) || 0),
        boostType: m1 ? m1.boostType : null
      };
    }
    const playCols = params.cols; // 25 ігрових блоків завширшки
    const playRows = params.rows; // 150 ігрових блоків завглибшки на старті
    if (window.preloadMineRockAssets) window.preloadMineRockAssets(params.level);
    const totalCols = playCols + 2; // +2 бічні незруйновні стіни (індекси 0 та 26)
    const totalRows = playRows + 4; // +3 верхні ряди стартової камери + 1 нижнє дно

    // Зчитуємо характеристики з Майстерні з урахуванням реального тиру машини (getEffectiveUpgradeLevel!)
    const rigClassForUpg = window.getSelectedRigClass ? window.getSelectedRigClass(save) : { id: 'standard', tier: 1 };
    const upg = window.getRigUpgrades ? window.getRigUpgrades(save, rigClassForUpg.id) : (save.upgrades || {});
    const effLvl = (raw) => (window.getEffectiveUpgradeLevel ? window.getEffectiveUpgradeLevel(rigClassForUpg, raw || 0) : (raw || 0));
    const drillDmgDef = window.WORKSHOP_UPGRADES.find(u => u.id === 'drillDmg');
    const speedDef = window.WORKSHOP_UPGRADES.find(u => u.id === 'speed');
    const sizeDef = window.WORKSHOP_UPGRADES.find(u => u.id === 'drillSize');
    const turretDef = window.WORKSHOP_UPGRADES.find(u => u.id === 'turretDmg');

    const baseDrillDps = drillDmgDef.getValue(effLvl(upg.drillDmg));
    const moveSpeedPx = speedDef.getValue(effLvl(upg.speed)) * TILE;
    const sizeScale = sizeDef.getValue(effLvl(upg.drillSize));
    const baseTurretDmg = turretDef.getValue(effLvl(upg.turretDmg));
    const totalLvl = window.getTotalDrillLevel(save);

    // Генерація карти: 4 контрастні шари порід на кожному рівні (t0 -> t1 -> t2 -> t3) із чесним масштабуванням міцності під апгрейди бура
    const grid = [];
    const surfaceOffset = 6; // ряд 6 = глибина 0 м (просторий стартовий шлюз із броневоротами)
    const levelBaseTier = params.level <= 2 ? 1 : Math.min(27, params.level - 1);
    const subHpFrac = params.level <= 2 ? 0.28 : 0.34;
    const stratumRatios = [1.0, 1.45, 2.15, 3.10, 4.0];
    const computeBlockHp = (bType) => {
      const def = BLOCK_DEFS[bType] || BLOCK_DEFS[1];
      const dScale = params.depthScale || 1;
      if ((params.level || 1) <= 2) return Math.round(def.hp * dScale);
      const rel = Math.max(0, bType - levelBaseTier);
      const targetRatio = stratumRatios[Math.min(4, rel)];
      const baseDefHp = (BLOCK_DEFS[levelBaseTier] || BLOCK_DEFS[1]).hp;
      const lvlToughMult = 1 + Math.min(0.65, Math.max(0, (params.level || 1) - 3) * 0.055);
      return Math.round(baseDefHp * targetRatio * dScale * lvlToughMult);
    };

    for (let r = 0; r < totalRows; r++) {
      const row = [];
      const depthIdx = r - surfaceOffset; // 0 .. playRows-1
      for (let c = 0; c < totalCols; c++) {
        if (c === 0 || c === totalCols - 1 || r === totalRows - 1) {
          row.push({ type: B_WALL, hp: 999999, maxHp: 999999, gold: 0, artifact: null });
          continue;
        }
        // Стартова шахтна камера зверху (ряди 0..2)
        if (r < surfaceOffset) {
          if (Math.abs(c - Math.ceil(playCols / 2)) <= 3) {
            row.push({ type: B_EMPTY, hp: 0, maxHp: 0, gold: 0, artifact: null });
          } else {
            row.push({ type: B_WALL, hp: 999999, maxHp: 999999, gold: 0, artifact: null });
          }
          continue;
        }

        // Визначення породи за глибиною (природне змішування, як на 1-му рівні, на ВСІХ рівнях!)
        // Суцільний шар найміцнішої породи (t3) починається лише на останніх ~20 м з природними «впадинами» і вкрапленнями t1/t2
        const t0 = levelBaseTier;
        const t1 = Math.min(30, levelBaseTier + 1);
        const t2 = Math.min(30, levelBaseTier + 2);
        const t3 = Math.min(30, levelBaseTier + 3);
        const rowsFromBottom = (playRows - 1) - depthIdx;
        const colWave = Math.sin(c * 0.45 + params.level * 1.7) * 2.8 + Math.cos(c * 0.92 + params.level * 0.9) * 1.4;
        const crustDepth = Math.max(14, Math.min(26, Math.round(20 + colWave + (Math.random() - 0.5) * 2.0)));
        const upperRows = Math.max(10, playRows - crustDepth);
        const uRatio = Math.max(0, Math.min(1, depthIdx / upperRows));
        let bType = t0;
        const rnd = Math.random();

        if (rowsFromBottom <= crustDepth) {
          // Останні ~20 м: щільний шар найміцнішої породи (t3) з рідкісними вкрапленнями t1/t2
          if (rnd < 0.05) bType = t1;
          else if (rnd < 0.15) bType = t2;
          else bType = t3;
        } else if (uRatio < 0.34) {
          // Верхній ярус: переважно t0 + поодинокі блоки t1/t2 (як пісок із глиною на 1-му рівні)
          if (depthIdx > 6 && rnd < 0.09) bType = t1;
          else if (uRatio > 0.22 && rnd > 0.97) bType = t2;
          else bType = t0;
        } else if (uRatio < 0.46) {
          // М'який хвилястий перехід t0 → t1
          const blend = (uRatio - 0.34) / 0.12;
          bType = rnd < blend ? t1 : t0;
        } else if (uRatio < 0.72) {
          // Середній ярус: переважно t1 + кишені t0 та t2
          if (rnd < 0.14) bType = t0;
          else if (rnd > 0.89) bType = t2;
          else bType = t1;
        } else if (uRatio < 0.82) {
          // М'який хвилястий перехід t1 → t2
          const blend = (uRatio - 0.72) / 0.10;
          bType = rnd < blend ? t2 : t1;
        } else {
          // Перед донним шаром: переважно t2 + кишені t1 і перші «вузли» t3
          if (rnd < 0.12) bType = t1;
          else if (uRatio > 0.90 && rnd > 0.90) bType = t3;
          else bType = t2;
        }

        const scaledHp = computeBlockHp(bType);
        row.push({
          type: bType,
          hp: scaledHp,
          maxHp: scaledHp,
          gold: 0,
          artifact: null,
          seed: Math.random()
        });
      }
      grid.push(row);
    }

    // Природні жили породи: м'які «дороги втечі» (t0) та міцні гряди-щити (t2) відповідно до поточного рівня
    const veinSoft = levelBaseTier;
    const veinHard = Math.min(30, levelBaseTier + 2);
    const setBlock = (rr, cc, bType) => {
      if (rr <= surfaceOffset + 1 || rr >= totalRows - 2 || cc <= 1 || cc >= totalCols - 2) return;
      if (grid[rr][cc].type === B_EMPTY || grid[rr][cc].type === B_WALL) return;
      const sHp = computeBlockHp(bType);
      grid[rr][cc] = { type: bType, hp: sHp, maxHp: sHp, gold: 0, artifact: null, seed: Math.random() };
    };
    // 10 м'яких жил (швидкі маршрути втечі)
    for (let sv = 0; sv < 10; sv++) {
      let vr = surfaceOffset + Math.floor((0.20 + (sv / 10) * 0.68) * playRows);
      let vc = 2 + Math.floor(Math.random() * (playCols - 3));
      const vLen = 10 + Math.floor(Math.random() * 12);
      let dCol = Math.random() < 0.5 ? 1 : -1;
      for (let s = 0; s < vLen; s++) {
        setBlock(vr, vc, veinSoft);
        setBlock(vr + 1, vc, veinSoft);
        if (Math.random() < 0.6) vc += dCol;
        else vr += Math.random() < 0.65 ? 1 : -1;
        if (vc <= 2) dCol = 1;
        if (vc >= totalCols - 3) dCol = -1;
      }
    }
    // 8 міцних гряд (природні стіни-щити, які треба обходити або використовувати як укриття)
    for (let gv = 0; gv < 8; gv++) {
      let gr = surfaceOffset + Math.floor((0.14 + (gv / 8) * 0.68) * playRows);
      let gc = 3 + Math.floor(Math.random() * (playCols - 5));
      const gLen = 5 + Math.floor(Math.random() * 7);
      for (let s = 0; s < gLen; s++) {
        setBlock(gr, gc, veinHard);
        if (Math.random() < 0.45) setBlock(gr + 1, gc, veinHard);
        gc += Math.random() < 0.75 ? 1 : -1;
        if (Math.random() < 0.35) gr += Math.random() < 0.5 ? 1 : -1;
      }
    }

    // 12px мікро-сітка міцності (SUB=4) для плавного 360° буріння та органічних печер без 90°-кутів!
    const subCols = totalCols * SUB;
    const subRows = totalRows * SUB;
    const subHp = new Float32Array(subCols * subRows);
    const fillSubFromCell = (r, c) => {
      const cell = grid[r][c];
      const val = cell.type === B_WALL
        ? -1
        : (cell.type === B_EMPTY ? 0 : Math.max(2, cell.maxHp * subHpFrac));
      for (let dy = 0; dy < SUB; dy++) {
        const rowOff = (r * SUB + dy) * subCols + c * SUB;
        for (let dx = 0; dx < SUB; dx++) {
          subHp[rowOff + dx] = val;
        }
      }
    };
    for (let r = 0; r < totalRows; r++) {
      for (let c = 0; c < totalCols; c++) {
        fillSubFromCell(r, c);
      }
    }

    // Органічна шумна кисть (2D-шум по всіх границях печер — нуль рівних горизонтальних стін як під лінійку!)
    const carveOrganicOval = (wx, wy, rxPx, ryPx, seed) => {
      const noiseAmp = rxPx > 90 || ryPx > 90 ? 1.0 : 0.45;
      const maxRx = rxPx * 1.35 + 36 * noiseAmp;
      const maxRy = ryPx * 1.35 + 36 * noiseAmp;
      const minSr = Math.max((surfaceOffset + 1) * SUB, Math.floor((wy - maxRy) / SUB_CELL));
      const maxSr = Math.min((totalRows - 2) * SUB - 1, Math.ceil((wy + maxRy) / SUB_CELL));
      const minSc = Math.max(SUB * 2, Math.floor((wx - maxRx) / SUB_CELL));
      const maxSc = Math.min((totalCols - 2) * SUB - 1, Math.ceil((wx + maxRx) / SUB_CELL));
      for (let sr = minSr; sr <= maxSr; sr++) {
        const cy = (sr + 0.5) * SUB_CELL;
        const rowOff = sr * subCols;
        for (let sc = minSc; sc <= maxSc; sc++) {
          if (subHp[rowOff + sc] <= 0) continue;
          const cx = (sc + 0.5) * SUB_CELL;
          const dx = cx - wx;
          const dy = cy - wy;
          const ang = Math.atan2(dy, dx);
          const wobble = 1.0
            + 0.14 * Math.sin(ang * 3 + seed)
            + 0.09 * Math.cos(ang * 5 - seed * 1.7)
            + 0.055 * Math.sin(ang * 7 + seed * 2.3)
            + 0.035 * Math.cos(ang * 11 + seed * 0.9);
          // 2D-просторовий шум ламає рівні горизонтальні/вертикальні зрізи навіть у величезних печерах
          const spNoiseX = (
            Math.sin(cy * 0.033 + seed * 1.7) * 14.0 +
            Math.cos(cy * 0.071 - cx * 0.021 + seed * 2.9) * 8.5 +
            Math.sin((cx + cy) * 0.049 + seed) * 5.5
          ) * noiseAmp;
          const spNoiseY = (
            Math.sin(cx * 0.031 - seed * 1.3) * 16.0 +
            Math.cos(cx * 0.067 + cy * 0.023 + seed * 2.4) * 9.5 +
            Math.sin((cx - cy) * 0.053 - seed * 0.7) * 6.0
          ) * noiseAmp;
          const rxEff = Math.max(20, rxPx * wobble + spNoiseX);
          const ryEff = Math.max(20, ryPx * wobble + spNoiseY);
          const nx = dx / rxEff;
          const ny = dy / ryEff;
          if (nx * nx + ny * ny <= 1.0) {
            subHp[rowOff + sc] = 0;
          }
        }
      }
    };

    const carveOrganicSegment = (x0, y0, x1, y1, rPx, seed) => {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / 16));
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const px = x0 + (x1 - x0) * f;
        const py = y0 + (y1 - y0) * f;
        const rVar = rPx * (0.90 + 0.18 * Math.sin(f * 5.2 + seed));
        carveOrganicOval(px, py, rVar, rVar * 0.92, seed + i * 0.85);
      }
    };

    // Рідкісні підземні пустоти (органічні округлі печери, у які можна вирватися від рою)
    const voidCount = 5;
    for (let v = 0; v < voidCount; v++) {
      const bandMin = 0.14 + v * 0.15;
      const vr = Math.max(surfaceOffset + 6, Math.min(totalRows - 8, surfaceOffset + Math.floor((bandMin + Math.random() * 0.10) * playRows)));
      const vc = 5 + Math.floor(Math.random() * Math.max(1, playCols - 9));
      const rxPx = (2.1 + Math.random() * 1.3) * TILE;
      const ryPx = (1.5 + Math.random() * 1.0) * TILE;
      carveOrganicOval(vc * TILE + TILE * 0.5, vr * TILE + TILE * 0.5, rxPx, ryPx, v * 2.3 + Math.random() * 3);
    }

    // Рандомні підземні доріжки/тунелі по всій карті (плавно вигнуті ходи без 90°-сходинок)
    const patrolSpots = [];
    const tunnelCount = 12;
    for (let t = 0; t < tunnelCount; t++) {
      const ratio = 0.06 + (t / tunnelCount) * 0.84 + (Math.random() - 0.5) * 0.04;
      let tr = Math.max(surfaceOffset + 3, Math.min(totalRows - 4, surfaceOffset + Math.floor(ratio * playRows)));
      let tc = 3 + Math.floor(Math.random() * Math.max(1, playCols - 5));
      const len = 10 + Math.floor(Math.random() * 14);
      let dirC = Math.random() < 0.5 ? 1 : -1;
      let prevX = tc * TILE + TILE * 0.5;
      let prevY = tr * TILE + TILE * 0.5;
      for (let s = 0; s < len; s++) {
        if (tr > surfaceOffset + 1 && tr < totalRows - 2 && tc > 1 && tc < totalCols - 2) {
          const curX = tc * TILE + TILE * 0.5 + (Math.random() - 0.5) * 14;
          const curY = tr * TILE + TILE * 0.5 + (Math.random() - 0.5) * 14;
          const radPx = 28 + (Math.random() < 0.35 ? 10 : 0);
          carveOrganicSegment(prevX, prevY, curX, curY, radPx, t * 3.1 + s * 0.7);
          prevX = curX;
          prevY = curY;
          if (s % 5 === 2) patrolSpots.push({ r: tr, c: tc });
        }
        if (Math.random() < 0.72) tc += dirC;
        else tr += Math.random() < 0.65 ? 1 : -1;
        if (tc <= 2) dirC = 1;
        if (tc >= totalCols - 3) dirC = -1;
        tr = Math.max(surfaceOffset + 2, Math.min(totalRows - 3, tr));
      }
    }

    // «Запечатані нори» жуків (ризик vs. жадібність): поки стіна ціла — жуки всередині не лізуть!
    // Гравець бачить сонар крізь породу і сам вирішує: прорубатися заради сундука+перку чи обійти!
    const burrows = [];
    const chests = [];
    const baseBurrows = 6 + (params.mutator ? (params.mutator.extraBurrows || 0) : 0);
    const burrowCount = Math.min(12, Math.round(baseBurrows * Math.max(1, Math.min(1.45, playCols / 52))));
    for (let b = 0; b < burrowCount; b++) {
      const bRatio = 0.11 + (b / burrowCount) * 0.68 + Math.random() * 0.04;
      let br = Math.max(surfaceOffset + 9, Math.min(totalRows - 17, surfaceOffset + Math.floor(bRatio * playRows)));
      let bc = 8 + Math.floor(Math.random() * Math.max(1, playCols - 16));
      // Уникаємо накладання великих арен одна на одну
      for (let tTry = 0; tTry < 10; tTry++) {
        if (!burrows.some(ob => Math.hypot(ob.r - br, ob.c - bc) < 13.5)) break;
        bc = 8 + Math.floor(Math.random() * Math.max(1, playCols - 16));
      }
      const isSealed = b !== 0 && b !== 2; // 2 великі відкриті арени + решта запечатані з багатим лутом!
      const rx = 4.9 + Math.random() * 0.65;
      const ry = 4.3 + Math.random() * 0.55;
      const bx = bc * TILE + TILE / 2;
      const by = br * TILE + TILE / 2;
      // Спочатку оточуємо запечатану арену органічним овальним коконом породи (без прямокутних зрізів!)
      if (isSealed) {
        const wallType = Math.min(30, levelBaseTier + (bRatio > 0.45 ? 2 : 1));
        const wHp = computeBlockHp(wallType);
        const shellRx = rx + 2.1;
        const shellRy = ry + 2.1;
        for (let rr = Math.floor(br - shellRy - 1); rr <= Math.ceil(br + shellRy + 1); rr++) {
          for (let cc = Math.floor(bc - shellRx - 1); cc <= Math.ceil(bc + shellRx + 1); cc++) {
            if (rr <= surfaceOffset + 1 || rr >= totalRows - 2 || cc <= 1 || cc >= totalCols - 2) continue;
            const ndx = (cc - bc) / shellRx;
            const ndy = (rr - br) / shellRy;
            if (ndx * ndx + ndy * ndy > 1.05) continue;
            grid[rr][cc] = { type: wallType, hp: wHp, maxHp: wHp, gold: 0, artifact: null, seed: Math.random() };
            fillSubFromCell(rr, cc);
          }
        }
      }
      // Вирізаємо простору органічну печеру-арену тією самою скругленою/шумною маскою
      carveOrganicOval(bx, by, rx * TILE, ry * TILE, b * 1.9 + 0.7);

      if (!isSealed) {
        const exitDir = bc > playCols / 2 ? -1 : 1;
        const startExitX = bx + exitDir * (rx * TILE * 0.75);
        const endExitX = Math.max(TILE * 2.5, Math.min((totalCols - 2.5) * TILE, bx + exitDir * ((rx + 6.5) * TILE)));
        const midY = by + (Math.random() - 0.5) * TILE * 1.2;
        carveOrganicSegment(startExitX, by, (startExitX + endExitX) * 0.5, midY, 34, b * 2.7 + 1.1);
        carveOrganicSegment((startExitX + endExitX) * 0.5, midY, endExitX, by + (Math.random() - 0.5) * TILE, 32, b * 2.7 + 2.4);
      }

      const depthFactor = b / Math.max(1, burrowCount - 1);
      const nestHp = Math.round(110 + depthFactor * 155 + totalLvl * 5);
      burrows.push({
        id: b,
        r: br,
        c: bc,
        x: bx - 44,
        y: by,
        arenaR: Math.round(Math.max(rx, ry) * TILE),
        radius: 20,
        hp: nestHp,
        maxHp: nestHp,
        spawnCd: 1.2 + Math.random() * 1.6,
        alive: true,
        sealed: isSealed,
        depthFactor,
        flash: 0
      });
      // Сундук із золотом + гарантований рідкісний/епічний перк усередині великої арени!
      const lvlGoldMult = window.getMineGoldMult ? window.getMineGoldMult(params.level || 1) : Math.pow(1.22, Math.max(0, (params.level || 1) - 1));
      chests.push({
        id: b,
        x: bx + 44,
        y: by,
        gold: Math.round((34 + depthFactor * 44 + Math.random() * 12) * lvlGoldMult),
        opened: false,
        burrowId: b,
        grantsPerk: true
      });
    }

    // Синхронізуємо макро-сітку grid із плавно вирізаними порожнинами subHp (для BFS, спавну та перевірки артефактів)
    const syncMacroGridFromSubHp = () => {
      for (let r = surfaceOffset; r < totalRows - 1; r++) {
        for (let c = 1; c < totalCols - 1; c++) {
          if (grid[r][c].type === B_WALL) continue;
          let emptySub = 0;
          for (let dy = 0; dy < SUB; dy++) {
            const rowOff = (r * SUB + dy) * subCols + c * SUB;
            for (let dx = 0; dx < SUB; dx++) {
              if (subHp[rowOff + dx] === 0) emptySub++;
            }
          }
          if (emptySub >= 9) {
            grid[r][c] = { type: B_EMPTY, hp: 0, maxHp: 0, gold: 0, artifact: null };
          }
        }
      }
    };
    syncMacroGridFromSubHp();

    // Золото тепер нараховується строго за кожен зруйнований блок:
    // Пісок = 1, Глина = 2, Гравій = 5 (Камінь далі = 10).

    // Ховаємо 3 РІДКІСНІ АРТЕФАКТИ всередині блоків на різних глибинах
    const hasRelicScanner = Boolean(save && Array.isArray(save._runCons) && save._runCons.includes('relic_scanner'));
    const bands = [
      { rMin: Math.floor(playRows * 0.16), rMax: Math.floor(playRows * 0.34), pool: ['amber_fossil', 'ancient_gear'] },
      { rMin: Math.floor(playRows * 0.38), rMax: Math.floor(playRows * 0.62), pool: ['ancient_gear', 'obsidian_idol'] },
      { rMin: Math.floor(playRows * 0.66), rMax: Math.floor(playRows * 0.82), pool: ['obsidian_idol', 'core_shard', 'star_compass'] }
    ];
    if (hasRelicScanner) {
      bands.push({ rMin: Math.floor(playRows * 0.45), rMax: Math.floor(playRows * 0.78), pool: ['obsidian_idol', 'core_shard', 'star_compass'] });
    }
    const artifactCoords = [];
    for (const band of bands) {
      for (let aTry = 0; aTry < 16; aTry++) {
        const rr = surfaceOffset + band.rMin + Math.floor(Math.random() * Math.max(1, band.rMax - band.rMin));
        const cc = 3 + Math.floor(Math.random() * (playCols - 4));
        const artId = band.pool[Math.floor(Math.random() * band.pool.length)];
        const artDef = window.ARTIFACTS_CATALOG.find(a => a.id === artId) || window.ARTIFACTS_CATALOG[0];
        if (grid[rr] && grid[rr][cc] && grid[rr][cc].type !== B_WALL && grid[rr][cc].type !== B_EMPTY) {
          grid[rr][cc].artifact = artDef;
          grid[rr][cc].gold = 0; // щоб візуально не плутати із золотом
          artifactCoords.push({ r: rr, c: cc, artDef, collected: false });
          break;
        }
      }
    }

    // Вбудовані золоті та янтарні жили прямо в товщі породи (менше дрібного шуму — кожна багата жила яскраво виділяється!)
    const veins = [];
    const widthScale = Math.max(1, playCols / 28);
    const veinLvlMult = window.getMineGoldMult ? window.getMineGoldMult(params.level || 1) : Math.pow(1.22, Math.max(0, (params.level || 1) - 1));
    const targetVeinCount = Math.max(20, Math.round(playRows * 0.21 * Math.min(2.4, widthScale)));
    for (let vi = 0; vi < targetVeinCount * 5 && veins.length < targetVeinCount; vi++) {
      const vr = surfaceOffset + 2 + Math.floor(Math.random() * Math.max(1, playRows - 5));
      const vc = 2 + Math.floor(Math.random() * Math.max(1, playCols - 2));
      const cell = grid[vr] && grid[vr][vc];
      if (!cell || cell.type === B_EMPTY || cell.type === B_WALL || cell.artifact) continue;
      const vx = vc * TILE + 12 + Math.random() * 24;
      const vy = vr * TILE + 12 + Math.random() * 24;
      // Перевіряємо, щоб жила була в твердій породі й не злипалась з іншою
      const sc0 = Math.floor(vx / SUB_CELL);
      const sr0 = Math.floor(vy / SUB_CELL);
      if (subHp[sr0 * subCols + sc0] <= 0) continue;
      let tooClose = false;
      for (let j = 0; j < veins.length; j++) {
        if (Math.hypot(veins[j].x - vx, veins[j].y - vy) < TILE * 3.85) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const depthFactor = Math.max(0, Math.min(1, (vr - surfaceOffset) / Math.max(1, playRows)));
      const isAmber = Math.random() < 0.24;
      const vHp = Math.max(14, cell.maxHp * (isAmber ? 0.95 : 0.65));
      const depthRichMult = 1 + depthFactor * 0.65;
      veins.push({
        x: vx,
        y: vy,
        r: isAmber ? 25 : 22,
        type: isAmber ? 'amber' : 'gold',
        hp: vHp,
        maxHp: vHp,
        gold: Math.round((isAmber ? (24 + depthFactor * 22) : (12 + depthFactor * 14)) * veinLvlMult * depthRichMult),
        rot: Math.random() * Math.PI * 2,
        flash: 0,
        collected: false
      });
    }

    // Інтерактивні мікро-об'єкти в породі: газові кишені, магніти досвіду та термальні рем-кристали!
    const pocketNodes = [];
    const pMult = Math.min(2.4, widthScale);
    const pocketSpecs = [
      { kind: 'gas_pocket', count: Math.round(6 * pMult), rMin: 0.12, rMax: 0.88 },
      { kind: 'magnet_crystal', count: Math.round(3 * pMult), rMin: 0.18, rMax: 0.82 },
      { kind: 'heal_crystal', count: Math.round(2 * pMult), rMin: 0.35, rMax: 0.84 }
    ];
    for (const sp of pocketSpecs) {
      let placed = 0;
      for (let tries = 0; tries < sp.count * 12 && placed < sp.count; tries++) {
        const pr = surfaceOffset + Math.floor(playRows * (sp.rMin + Math.random() * (sp.rMax - sp.rMin)));
        const pc = 3 + Math.floor(Math.random() * Math.max(1, playCols - 6));
        const cell = grid[pr] && grid[pr][pc];
        if (!cell || cell.type === B_EMPTY || cell.type === B_WALL || cell.artifact) continue;
        const px = pc * TILE + TILE / 2;
        const py = pr * TILE + TILE / 2;
        if (pocketNodes.some(n => Math.hypot(n.x - px, n.y - py) < TILE * 4.5)) continue;
        pocketNodes.push({
          kind: sp.kind,
          x: px, y: py,
          r: sp.kind === 'gas_pocket' ? 20 : 18,
          armed: false,
          fuse: 0.65,
          collected: false
        });
        placed++;
      }
    }

    // Кристал Ядра на самому дні шахти: ховається ліворуч або праворуч у фортеці з 2 шарів породи на +1 рівень міцнішої!
    const coreR = Math.min(totalRows - 7, surfaceOffset + playRows - (7 + Math.floor(Math.random() * 5)));
    const coreSideLeft = Math.random() < 0.5;
    const coreFrac = coreSideLeft ? (0.14 + Math.random() * 0.24) : (0.62 + Math.random() * 0.24);
    const coreC = Math.max(6, Math.min(playCols - 6, Math.round(playCols * coreFrac)));
    const coreShellTier = Math.min(30, levelBaseTier + 4);
    const coreShellHp = computeBlockHp(coreShellTier);
    const coreShellSubVal = Math.max(2, coreShellHp * subHpFrac);

    for (let rr = coreR - 5; rr <= coreR + 5; rr++) {
      for (let cc = coreC - 5; cc <= coreC + 5; cc++) {
        if (!grid[rr] || !grid[rr][cc] || grid[rr][cc].type === B_WALL) continue;
        const dRing = Math.hypot(rr - coreR, cc - coreC);
        if (dRing <= 4.65) {
          // 2-шарова броньована стіна з породи на +1 тір міцнішої за максимум цього рівня!
          grid[rr][cc] = {
            type: coreShellTier,
            hp: coreShellHp,
            maxHp: coreShellHp,
            gold: 0,
            artifact: null,
            seed: Math.random()
          };
          for (let sr = rr * SUB; sr < (rr + 1) * SUB; sr++) {
            for (let sc = cc * SUB; sc < (cc + 1) * SUB; sc++) {
              if (sr >= 0 && sr < subRows && sc >= 0 && sc < subCols) subHp[sr * subCols + sc] = coreShellSubVal;
            }
          }
        }
      }
    }
    // Внутрішня органічна зала для Кристала Ядра та Боса-Охоронця (без 90°-кутів!)
    carveOrganicOval(coreC * TILE + TILE / 2, coreR * TILE + TILE / 2, 2.55 * TILE, 2.40 * TILE, 9.4);
    syncMacroGridFromSubHp();
    const coreMaxHp = Math.round(Math.max(90, baseDrillDps * 4.5 + 80 * (params.enemyScale || 1)));
    const coreCrystal = {
      x: coreC * TILE + TILE / 2,
      y: coreR * TILE + TILE / 2,
      r: 30,
      hp: coreMaxHp,
      maxHp: coreMaxHp,
      flash: 0,
      broken: false,
      guardianSpawned: false,
      guardianRef: null,
      shielded: false,
      shieldWarnCd: 0
    };

    const startX = Math.ceil(playCols / 2) * TILE + TILE / 2;
    const introStartY = 0.55 * TILE;
    const introTargetY = (surfaceOffset - 1.55) * TILE;
    const startY = introStartY;

    this.state = {
      grid,
      subCols,
      subRows,
      subHp,
      baseTier: levelBaseTier,
      subHpFrac,
      veins,
      pocketNodes,
      coreCrystal,
      chunks: new Map(),
      radarLvl: (save && save.radarLvl) || 0,
      consumables: (() => {
        const armed = save && Array.isArray(save.activeConsumables) ? [...save.activeConsumables] : [];
        if (armed.length > 0 && save) {
          save.activeConsumables = [];
          window.writeSave(save);
        }
        return armed;
      })(),
      totalCols,
      totalRows,
      playCols,
      playRows,
      surfaceOffset,
      artifactCoords,
      mineLevel: params.level || 1,
      isDailyRun: Boolean(dailyInfo),
      hasRelicScanner,
      depthScale: params.depthScale || 1,
      enemyScale: params.enemyScale || 1,
      enemyDmgScale: params.enemyDmgScale || 1,
      spawnPaceMult: params.spawnPaceMult || 1,
      mutator: params.mutator || null,
      timeRemaining: params.surviveSec + ((window.getVaultBonuses && window.getVaultBonuses(save).extraSec) || 0),
      totalDuration: params.surviveSec + ((window.getVaultBonuses && window.getVaultBonuses(save).extraSec) || 0),
      bonusTimeAdded: 0,
      coreOvertimeUsed: false,
      _timeBurrows: 0,
      _timeBosses: 0,
      supplyPod: ((save && save.radarLvl) || 0) >= 1 ? (() => {
        const sr = surfaceOffset + Math.floor(playRows * (0.36 + Math.random() * 0.22));
        const sc = 3 + Math.floor(Math.random() * Math.max(1, playCols - 6));
        return {
          x: (sc + 0.5) * TILE,
          y: (sr + 0.5) * TILE,
          r: sr,
          c: sc,
          tier: Math.min(3, Math.floor((save && save.radarLvl) || 1)),
          collected: false
        };
      })() : null,
      overdriveTimer: 0,
      elapsed: 0,
      introTime: 0,
      introDur: 1.70,
      introStartY,
      introTargetY,
      doorOpen: 0,
      introSlamDone: false,
      bfsTimer: 0,
      distMap: null,
      shake: 0,

      player: (() => {
        const rigClass = window.getSelectedRigClass ? window.getSelectedRigClass(save) : { id: 'standard', drillCount: 1, weapon: 'turret', hpMult: 1, speedMult: 1, fireBonus: 1 };
        const hasRepair = save && Array.isArray(save._runCons) ? save._runCons.includes('repair_kit') : false;
        const achB = typeof window.getAchievementBonuses === 'function'
          ? window.getAchievementBonuses(save)
          : { goldMult: 1, dmgMult: 1, drillMult: 1, hpMult: 1, speedMult: 1 };
        const vaultB = typeof window.getVaultBonuses === 'function'
          ? window.getVaultBonuses(save)
          : { goldPct: 0, drillPct: 0, hpPct: 0, bossPct: 0, extraSec: 0 };
        const avgRigUpg = (effLvl(upg.drillDmg) + effLvl(upg.speed) + effLvl(upg.drillSize) + effLvl(upg.turretDmg)) / 4;
        const baseMaxHp = Math.round((100 + (window.getSkinTierInfo(save).tier - 1) * 28 + avgRigUpg * 8) * (rigClass.hpMult || 1) * achB.hpMult * (1 + (vaultB.hpPct || 0) / 100));
        return {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        angle: Math.PI / 2,
        turretAngle: -Math.PI / 2,
        radius: 17,
        rigId: rigClass.id,
        drillCount: rigClass.drillCount || 1,
        weapon: rigClass.weapon || 'turret',
        fireBonus: rigClass.fireBonus || 1,
        skinTier: window.getSkinTierInfo(save).tier,
        hp: baseMaxHp,
        maxHp: baseMaxHp,
        baseDrillDps: baseDrillDps * (rigClass.drillMult || 1) * achB.drillMult * (1 + (vaultB.drillPct || 0) / 100),
        moveSpeedPx: Math.min(TILE * 6.2, moveSpeedPx * (rigClass.speedMult || 1) * achB.speedMult),
        drillSlowMult: 1,
        sizeScale,
        baseTurretDmg: baseTurretDmg * (rigClass.dmgMult || 1) * achB.dmgMult,
        achGoldMult: achB.goldMult * (1 + (vaultB.goldPct || 0) / 100),
        vaultBossMult: 1 + (vaultB.bossPct || 0) / 100,
        totalLvl,
        spinPhase: 0,
        drillingBlock: null, // { r, c }
        continuousDrillSec: 0,
        stallOnStoneSec: 0,
        lastProgressPos: { x: startX, y: startY },
        lowMoveSec: 0,
        fireCd: 0,
        boostCd: 0,
        boostTimer: 0,
        invuln: 0,
        // Польовий рівень всередині спуску
        runLvl: 1,
        xp: 0,
        xpNeed: Math.round(90 + Math.min(90, Math.max(0, (params.level || 1) - 1) * 7)),
        perkPromptCd: 0,
        momentum: 0,          // 0..100 шкала темпу (до x2.0 золота й досвіду за постійний рух!)
        perks: {
          ricochet: 0, magma: 0, shrapnel: 0, overheat: 0, drone: 0,
          arc: 0, collapse: 0, cryo: 0, leech: 0, sonic: 0,
          flamethrower: 0, mines: 0, magnet: 0, overload: 0,
          sentry: 0, tesla_pylon: 0, gravity: 0, boomerang: 0,
          laser: 0, missiles: 0, dynamite: 0, phase_dash: 0,
          aegis: 0, greed_engine: 0, gold_armor: 0, berserk: 0,
          acid_gel: 0, harpoon: 0, mortar: 0, thorns: 0, cryo_nova: 0,
          cluster_bomb: 0, emp_pulse: 0, drill_vortex: 0, nano_shield: 0, crit_core: 0,
          rapid: 0, overdrive: 0
        },
        perkPower: {},        // накопичений множник рарності по перку
        activeSynergies: new Set(),
        evolvedSynergies: new Set(),
        leechKills: 0,
        leechBlocks: 0,
        leechKillCd: 0,
        leechBlockCd: 0,
        blocksBrokenCount: 0,
        lastNovaHpRatio: 1.0,
        collapseCd: 0,
        sonicCd: 0,
        overheatCd: 0,
        magmaCd: 0,
        flameCd: 0,
        mineCd: 0,
        magnetCd: 0,
        sentryCd: 0,
        pylonCd: 0,
        gravityCd: 0,
        boomerangCd: 0,
        laserCd: 0,
        missileCd: 0,
        harpoonCd: 0,
        mortarCd: 0,
        cryoNovaCd: 0,
        empCd: 0,
        vortexCd: 0,
        clusterKills: 0,
        clusterCd: 0,
        thornsHealCd: 0,
        critFloaterCd: 0,
        aegisCd: 0,
        aegisReady: false,
        droneAngle: 0,
        droneHitCd: 0,
        // Модульний рендер (js/rig.js)
        muzzleFlash: 0, // 0..1 спалах дула після пострілу
        heat: 0,        // 0..1 перегрів бура від безперервного буріння
        chillTimer: 0,  // сповільнення бура від Кріожука / Кріо-Левіафана
        hpTrail: baseMaxHp,
        hpTrailHold: 0,
        hpHitTimer: 0,
        hitKickX: 0,
        hitKickY: 0,
        dmgSmokeCd: 0,
        dmgSparkCd: 0
        };
      })(),

      runGold: 0,
      goldStats: { veins: 0, chests: 0, burrows: 0, boss: 0, extraction: 0 },
      dmgStats: {},
      runIngots: 0,
      runKills: {},
      runVeins: 0,
      runBurrows: 0,
      runChests: 0,
      runBosses: 0,
      tutorialActive: !(save && save.tutorialDone),
      rerollsLeft: (save.lab && save.lab.reroll) || 0,
      bestiarySave: save,
      runArtifacts: [], // масив id знайдених у цьому рейді артефактів
      maxDepthReached: 0,

      burrows,
      chests,
      enemies: [],
      bullets: [],
      enemyBullets: [],
      enemyHazards: [], // калюжі кислоти, сліди лави, крижані шипи
      enemyEggs: [],    // кокони Матки рою (розчави або розстріляй за 3.2с!)
      bossPylons: [],   // електро-пілони Вольт-Сколопендри
      particles: [],
      goldNuggets: [],
      nuggetSfxCd: 0,
      trackDecals: [], // шар 1: сліди гусениць на ґрунті
      magmaZones: [],  // розпечені колії від перку magma
      mines: [],       // сейсмо-міни в тунелі
      sentries: [],    // міні-турелі в тунелі
      pylons: [],      // тесла-кілки (електро-забор)
      gravWells: [],   // граві-воронки (чорні діри)
      boomerangs: [],  // бумеранг-пили
      lasers: [],      // пробивні плазмові промені
      missiles: [],    // самонавідні мікро-ракети
      dynamites: [],   // динамітні заряди
      rings: [],       // ударні / звукові / вогняні кільця
      arcs: [],        // ланцюгові блискавки
      floaters: [],
      spawnTimer: 0.6,
      breaches: [],       // Телеграфовані підземні прориви-засідки строго попереду по курсу бура
      breachTimer: 11.0,  // Перший прорив вже на ~11с
      surgeTimer: 0,      // Активний Прилив Рою (13с інтенсивного натиску)
      nextSurgeAt: 26.0,  // Перший Прилив на 26с, далі кожні ~32с
      waveIndex: 0,       // 0..4 таймерні хвилі (22%, 46%, 70%, 88%)
      hiveFrenzy: false,  // активується на 70% — усі відкриті нори спавнять удвічі швидше
      extraction: null,   // Капсула Евакуації (з'являється за 40 сек до фінішу або після розбиття Ядра)
      eventBanner: null,  // { text, color, life, maxLife }
      camX: startX,
      camY: startY + 70,
      camVx: 0,
      camVy: 0,
      camKickX: 0,
      camKickY: 0,
      hitStop: 0,
      shaderPulse: 0,
      scorchDecals: [],
      shockwave: null
    };

    if (this.usePixi && window.MinePixiEngine) {
      window.MinePixiEngine.clearChunks();
    }
    this.resize();

    // Заселяємо великі 10x10 арени справжньою зграєю охоронців (7-10 жуків по периметру для флангового бою!)
    for (const b of burrows) {
      const guardCount = b.depthFactor > 0.55 ? 10 : (b.depthFactor > 0.25 ? 8 : 7);
      const centerX = b.x + 44;
      const centerY = b.y;
      for (let g = 0; g < guardCount; g++) {
        const ang = (g / guardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 70 + Math.random() * 75;
        const gx = centerX + Math.cos(ang) * dist;
        const gy = centerY + Math.sin(ang) * dist * 0.85;
        let gType = 'rusher';
        if (g === 0 && b.depthFactor > 0.35) gType = 'brood';
        else if (g === 1 || g === 4) gType = 'spitter';
        else if (g === 2) gType = 'armored';
        else if (g === 5 && b.depthFactor > 0.2) gType = 'kamikaze';
        this.spawnMonster(false, { x: gx, y: gy, type: gType, patrol: true, homeX: centerX, homeY: centerY, burrowId: b.id, sealed: b.sealed });
      }
    }
    const isLv1 = (params.level || 1) === 1;
    const maxPatrols = Math.min(isLv1 ? 9 : 14, patrolSpots.length);
    for (let i = 0; i < maxPatrols; i++) {
      const spot = patrolSpots[Math.floor((i / maxPatrols) * patrolSpots.length)];
      const px = spot.c * TILE + TILE / 2;
      const py = spot.r * TILE + TILE / 2;
      const pType = isLv1
        ? (i >= 5 && i % 4 === 0 ? 'spitter' : 'rusher')
        : (i % 4 === 0 ? 'spitter' : (i % 5 === 0 ? 'armored' : 'rusher'));
      this.spawnMonster(false, { x: px, y: py, type: pType, patrol: true, homeX: px, homeY: py });
    }

    // Застосування передбойових витратників Торговця (Ремкомплект +45% ХП, Нітро-пакет +35% Драйву)
    if (this.state.consumables && this.state.consumables.includes('repair_kit')) {
      const p0 = this.state.player;
      p0.maxHp = Math.round(p0.maxHp * 1.45);
      p0.hp = p0.maxHp;
    }
    if (this.state.consumables && this.state.consumables.includes('nitro_pack')) {
      this.state.player.momentum = 35;
      this.state.player.momentumHold = 6.0;
    }

    this.keys = {};
    this.pointer.active = false;
    this.active = true;
    this.paused = false;
    this.computeTunnelBFS();
    if (params.mutator) {
      this.showEventBanner(window.I18N.t('mutator.banner', { lvl: params.level, name: window.I18N.t('mutator.' + params.mutator.id) }), '#facc15');
    }
    // Синхронізуємо HUD ДО рендера першого кадру (нуль стрибка з дефолтних 100/100 та 55 XP!)
    if (window.AppUI && typeof window.AppUI.syncMineHUD === 'function') {
      window.AppUI.syncMineHUD(this.state, false);
    }
    this.lastTime = performance.now();
    this.draw();
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(ts => this.loop(ts));
    }
  },

  stop() {
    this.active = false;
    this.paused = false;
    this.pointer.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (this.usePixi && window.MinePixiEngine && window.MinePixiEngine.app && window.MinePixiEngine.app.renderer) {
      try {
        window.MinePixiEngine.clearChunks();
        window.MinePixiEngine.app.renderer.clear();
      } catch (e) {}
    }
    if (window.GameAudio) window.GameAudio.stopDrillLoop();
  },

  // Параметри модульного бура гравця (спільні для рендеру та геймплейних якорів)
  rigOpts(p) {
    return {
      x: p.x,
      y: p.y,
      angle: p.angle,
      turretAngle: p.turretAngle,
      tier: p.skinTier,
      scale: 1.18,
      drillScale: 1 + Math.min(0.32, (p.sizeScale - 1) * 0.28) // апгрейд розміру бура помітний, але не на пів екрану
    };
  },

  // Екранні координати полотна → світ (та сама камера, що й у draw(), без тряски)
  screenToWorld(sx, sy) {
    const st = this.state;
    const w = this.viewW || this.canvas.width;
    const h = this.viewH || this.canvas.height;
    return { x: sx - Math.floor(w / 2 - st.camX), y: sy - Math.floor(h / 2 - st.camY) };
  },

  triggerBoost() {
    if (!this.state || this.paused) return;
    const st = this.state;
    const p = st.player;
    if (p.boostCd > 0) return;
    const hasPhase = p.perks.phase_dash > 0 || p.rigId === 'gravity';
    const isSeismo = p.rigId === 'seismo';
    const phasePwr = p.perks.phase_dash > 0 ? this.getPerkPower('phase_dash') : (p.rigId === 'gravity' ? 1.5 : 0);
    const nitroMult = (st.consumables && st.consumables.includes('nitro_pack')) ? 0.65 : 1;
    p.boostCd = (hasPhase ? Math.max(2.0, 4.6 * (1 - Math.min(0.55, 0.22 + phasePwr * 0.06))) : 5.0) * nitroMult;
    p.boostTimer = hasPhase ? (0.55 + phasePwr * 0.05) : (isSeismo ? 0.62 : 0.48);
    p.invuln = Math.max(p.invuln, hasPhase ? (0.60 + phasePwr * 0.06) : (isSeismo ? 0.60 : 0.42));
    this.triggerImpact(hasPhase || isSeismo ? 7.5 : 4.5, 0, hasPhase || isSeismo ? 0.48 : 0.22);
    this.triggerShockwave(p.x, p.y, hasPhase || isSeismo ? 0.92 : 0.42);
    this.ensureAudio();
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.boost(hasPhase);
    else this.beep(hasPhase ? 260 : 180, 0.14, 'sawtooth', 0.05, 130);
    if (window.GameHaptics) window.GameHaptics.boost();
    const ringCol = p.rigId === 'gravity' ? '#c084fc' : (isSeismo ? '#f59e0b' : (hasPhase ? '#22d3ee' : '#facc15'));
    st.rings.push({ x: p.x, y: p.y, r: 10, maxR: isSeismo ? 135 : (hasPhase ? 84 + phasePwr * 10 : 52), color: ringCol, life: 0.30, maxLife: 0.30, width: 5.5 });
    this.spawnParticles(p.x - Math.cos(p.angle) * 18, p.y - Math.sin(p.angle) * 18, ringCol, 14, 195, 4.4);

    // Grav-Collapser: Phase Teleport forward 130px, carving destination cavern!
    if (p.rigId === 'gravity') {
      const jumpDist = 130;
      const minX = TILE * 1.6;
      const maxX = (st.totalCols - 1.6) * TILE;
      const minY = (st.surfaceOffset + 0.8) * TILE;
      const maxY = (st.totalRows - 1.6) * TILE;
      const nx = Math.max(minX, Math.min(maxX, p.x + Math.cos(p.angle) * jumpDist));
      const ny = Math.max(minY, Math.min(maxY, p.y + Math.sin(p.angle) * jumpDist));
      this.spawnParticles(p.x, p.y, '#c084fc', 16, 170, 4.5, 'spark');
      p.x = nx;
      p.y = ny;
      this.carveSubCircle(p.x, p.y, 44);
      st.rings.push({ x: p.x, y: p.y, r: 12, maxR: 92, color: '#e879f9', life: 0.32, maxLife: 0.32, width: 5 });
      this.spawnParticles(p.x, p.y, '#e879f9', 18, 210, 4.5, 'spark');
    }

    if (hasPhase || isSeismo) {
      const blastR = isSeismo ? 135 : (78 + phasePwr * 10);
      this.carveSubCircle(p.x, p.y, blastR * 0.56);
      const r0 = Math.max(1, Math.floor((p.y - blastR * 0.72) / TILE));
      const r1 = Math.min(st.totalRows - 2, Math.floor((p.y + blastR * 0.72) / TILE));
      const c0 = Math.max(1, Math.floor((p.x - blastR * 0.72) / TILE));
      const c1 = Math.min(st.totalCols - 2, Math.floor((p.x + blastR * 0.72) / TILE));
      for (let rr = r0; rr <= r1; rr++) {
        for (let cc = c0; cc <= c1; cc++) {
          const cell = st.grid[rr][cc];
          if (!cell || cell.type === B_EMPTY || cell.type === B_WALL) continue;
          if (Math.hypot(cc * TILE + TILE / 2 - p.x, rr * TILE + TILE / 2 - p.y) <= blastR * 0.72) {
            this.onBlockBroken(rr, cc, cell, true);
          }
        }
      }
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= blastR) {
          this.damageEnemy(e, p.baseTurretDmg * (isSeismo ? 1.85 : (1.1 + phasePwr * 0.35)), { isExplosion: true, stun: isSeismo ? 1.2 : 0.9 });
          if (isSeismo && d > 1) {
            const kb = e.boss ? 90 : 210;
            e.knockVx = (e.knockVx || 0) + ((e.x - p.x) / d) * kb;
            e.knockVy = (e.knockVy || 0) + ((e.y - p.y) / d) * kb;
          }
        }
      }
    }
  },

  detonateRigMortar(x, y, dmg) {
    const st = this.state;
    if (!st) return;
    const blastR = 78;
    this.carveSubCircle(x, y, 42);
    st.rings.push({ x, y, r: 10, maxR: blastR, color: '#f59e0b', life: 0.28, maxLife: 0.28, width: 5 });
    this.spawnParticles(x, y, '#fb923c', 18, 210, 4.4, 'spark');
    this.triggerImpact(5.5, 0, 0.35);
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.explosion(0.85);
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= blastR + e.r) {
        this.damageEnemy(e, dmg * (1 - 0.35 * (d / (blastR + e.r))), { isExplosion: true, stun: 0.45 });
      }
    }
    if (st.burrows) {
      for (const brw of st.burrows) {
        if (!brw.alive || brw.sealed) continue;
        if (Math.hypot(brw.x - x, brw.y - y) <= blastR + brw.radius) {
          brw.hp -= dmg * 0.9;
          brw.flash = 0.14;
          if (brw.hp <= 0) {
            brw.alive = false;
            st.runBurrows = (st.runBurrows || 0) + 1;
            const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
            st.runGold += reward;
            if (st.goldStats) st.goldStats.burrows += reward;
            this.gainRunXp(8);
            this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
            this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
          }
        }
      }
    }
  },

  spawnRigGravWell(x, y, dmg) {
    const st = this.state;
    if (!st) return;
    if (st.gravWells.length >= 4) st.gravWells.shift();
    st.gravWells.push({
      x, y,
      r: 86,
      life: 2.2,
      maxLife: 2.2,
      dmg: dmg * 0.85,
      tickCd: 0.15
    });
    st.rings.push({ x, y, r: 8, maxR: 64, color: '#c084fc', life: 0.25, maxLife: 0.25, width: 3.5 });
    this.spawnParticles(x, y, '#c084fc', 12, 140, 3.6, 'spark');
  },

  // BFS по проритих тунелях: глобальний тайловий distMap + точне 12px Flow-Field (subDist) із центруванням по тунелю!
  computeTunnelBFS() {
    const st = this.state;
    const rows = st.totalRows;
    const cols = st.totalCols;
    if (!st.distMap || st.distMap.length !== rows * cols) {
      st.distMap = new Int16Array(rows * cols);
      st._bfsQ = new Int32Array(rows * cols);
    }
    const dist = st.distMap;
    dist.fill(-1);

    const pr = Math.max(0, Math.min(rows - 1, Math.floor(st.player.y / TILE)));
    const pc = Math.max(0, Math.min(cols - 1, Math.floor(st.player.x / TILE)));
    const q = st._bfsQ;
    let head = 0, tail = 0;

    const startIdx = pr * cols + pc;
    dist[startIdx] = 0;
    q[tail++] = startIdx;

    while (head < tail) {
      const cur = q[head++];
      const d = dist[cur];
      const cr = Math.floor(cur / cols);
      const cc = cur % cols;
      for (let i = 0; i < 4; i++) {
        let nr = cr, nc = cc;
        if (i === 0) nr--;
        else if (i === 1) nr++;
        else if (i === 2) nc--;
        else nc++;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const nIdx = nr * cols + nc;
        if (dist[nIdx] !== -1) continue;
        const cell = st.grid[nr][nc];
        if (cell.type === B_EMPTY || (cell.type !== B_WALL && (cell.carvedCount || 0) >= 4)) {
          dist[nIdx] = d + 1;
          q[tail++] = nIdx;
        }
      }
    }

    // Локальне 12px Flow-Field (subDist) у радіусі ±72 суб-клітин (±864px) навколо гравця.
    // Використовує зважений BFS (вага 2 для центру тунелю, 3 біля стіни, 5 у вузькій щілині),
    // тому жуки ПЛАВНО огинають будь-які залишені шматочки породи й повороти без застрягань!
    const subHp = st.subHp;
    const subCols = st.subCols;
    const subRows = st.subRows;
    if (!subHp) return;

    const halfWin = 72;
    const psr = Math.max(1, Math.min(subRows - 2, Math.floor(st.player.y / SUB_CELL)));
    const psc = Math.max(1, Math.min(subCols - 2, Math.floor(st.player.x / SUB_CELL)));
    const minSr = Math.max(1, psr - halfWin);
    const maxSr = Math.min(subRows - 2, psr + halfWin);
    const minSc = Math.max(1, psc - halfWin);
    const maxSc = Math.min(subCols - 2, psc + halfWin);
    const winW = maxSc - minSc + 1;
    const winH = maxSr - minSr + 1;
    const winSize = winW * winH;

    if (!st.subDist || st.subDist.length < winSize) {
      st.subDist = new Int16Array(Math.max(winSize, 150 * 150));
    }
    const subDist = st.subDist;
    subDist.fill(-1, 0, winSize);
    st.subDistMeta = { minSr, minSc, maxSr, maxSc, winW, winH };

    // Знаходимо стартову порожню суб-клітинку під гравцем (або найближчу в радіусі 3)
    let startSr = psr, startSc = psc;
    if (subHp[startSr * subCols + startSc] > 0) {
      let found = false;
      for (let rad = 1; rad <= 3 && !found; rad++) {
        for (let dr = -rad; dr <= rad && !found; dr++) {
          for (let dc = -rad; dc <= rad && !found; dc++) {
            const rr = psr + dr, cc = psc + dc;
            if (rr >= minSr && rr <= maxSr && cc >= minSc && cc <= maxSc && subHp[rr * subCols + cc] <= 0) {
              startSr = rr; startSc = cc; found = true;
            }
          }
        }
      }
    }

    // Dial's cyclic buckets (максимальна вага ребра = 25 → 32 відра, O(V), 0 алокацій!)
    const NUM_BUCKETS = 32;
    if (!st._dialBuckets || st._dialBuckets.length !== NUM_BUCKETS) {
      st._dialBuckets = Array.from({ length: NUM_BUCKETS }, () => []);
    }
    const buckets = st._dialBuckets;
    for (let b = 0; b < NUM_BUCKETS; b++) buckets[b].length = 0;

    const sLocal = (startSr - minSr) * winW + (startSc - minSc);
    subDist[sLocal] = 0;
    buckets[0].push(sLocal);
    let remaining = 1;
    let curCost = 0;

    while (remaining > 0) {
      const bucket = buckets[curCost & 31];
      if (bucket.length === 0) {
        curCost++;
        if (curCost > 6000) break;
        continue;
      }
      const lIdx = bucket.pop();
      remaining--;
      if (subDist[lIdx] !== curCost) continue;

      const lr = Math.floor(lIdx / winW);
      const lc = lIdx - lr * winW;
      const sr = minSr + lr;
      const sc = minSc + lc;

      for (let dir = 0; dir < 4; dir++) {
        let nr = sr, nc = sc;
        if (dir === 0) nr--;
        else if (dir === 1) nr++;
        else if (dir === 2) nc--;
        else nc++;
        if (nr < minSr || nr > maxSr || nc < minSc || nc > maxSc) continue;
        const gIdx = nr * subCols + nc;
        if (subHp[gIdx] > 0) continue;

        // 8-сусідній зазор + детектор вузьких 12px щілин (тверде з двох протилежних боків → величезний штраф +25, щоб жуки завжди йшли в обхід по широкому тунелю!)
        const sL = subHp[gIdx - 1] > 0 ? 1 : 0;
        const sR = subHp[gIdx + 1] > 0 ? 1 : 0;
        const sU = subHp[gIdx - subCols] > 0 ? 1 : 0;
        const sD = subHp[gIdx + subCols] > 0 ? 1 : 0;
        const isPinch = (sL && sR) || (sU && sD);
        let solidAdj = sL + sR + sU + sD;
        if (subHp[gIdx - subCols - 1] > 0) solidAdj++;
        if (subHp[gIdx - subCols + 1] > 0) solidAdj++;
        if (subHp[gIdx + subCols - 1] > 0) solidAdj++;
        if (subHp[gIdx + subCols + 1] > 0) solidAdj++;
        const stepCost = isPinch ? 25 : (solidAdj === 0 ? 2 : (solidAdj <= 2 ? 5 : 10));
        const nd = curCost + stepCost;

        const nLocal = (nr - minSr) * winW + (nc - minSc);
        const prevD = subDist[nLocal];
        if (prevD === -1 || nd < prevD) {
          subDist[nLocal] = nd;
          buckets[nd & 31].push(nLocal);
          remaining++;
        }
      }
    }
  },

  // Перевірка прямої видимості по 12px суб-сітці з урахуванням ширини корпусу жука (щоб не чіплявся за залишені шматочки!)
  hasClearSubPath(x1, y1, x2, y2, radius) {
    const st = this.state;
    const subHp = st.subHp;
    if (!subHp) return false;
    const subCols = st.subCols;
    const subRows = st.subRows;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return true;
    const nx = -dy / dist;
    const ny = dx / dist;
    const side = Math.max(4, radius * 0.72);
    const steps = Math.max(2, Math.ceil(dist / 9));

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const cx = x1 + dx * t;
      const cy = y1 + dy * t;
      for (let s = -1; s <= 1; s++) {
        const px = cx + nx * side * s;
        const py = cy + ny * side * s;
        const sr = Math.floor(py / SUB_CELL);
        const sc = Math.floor(px / SUB_CELL);
        if (sr < 0 || sr >= subRows || sc < 0 || sc >= subCols || subHp[sr * subCols + sc] > 0) {
          return false;
        }
      }
    }
    return true;
  },

  // Точне 12px наведення по Flow-Field із захищеним lookahead (ніколи не заглядає крізь кут стіни!)
  getEnemyFlowTarget(e, p) {
    const st = this.state;
    const distToP = Math.hypot(p.x - e.x, p.y - e.y);
    if (distToP < 250 && this.hasClearSubPath(e.x, e.y, p.x, p.y, e.r * 0.65)) {
      return { x: p.x, y: p.y, onFlow: true };
    }

    const meta = st.subDistMeta;
    const subDist = st.subDist;
    const subHp = st.subHp;
    const subCols = st.subCols;
    if (meta && subDist && subHp) {
      let sr = Math.floor(e.y / SUB_CELL);
      let sc = Math.floor(e.x / SUB_CELL);
      if (sr >= meta.minSr && sr <= meta.maxSr && sc >= meta.minSc && sc <= meta.maxSc) {
        let curD = subDist[(sr - meta.minSr) * meta.winW + (sc - meta.minSc)];
        // Якщо жук опинився в крайовій або затиснутій суб-клітинці — шукаємо найближчу точку потоку в радіусі 4
        if (curD === -1) {
          let bestRadD = 32767;
          let bSr = sr, bSc = sc;
          for (let rad = 1; rad <= 4 && bestRadD === 32767; rad++) {
            for (let dr = -rad; dr <= rad; dr++) {
              for (let dc = -rad; dc <= rad; dc++) {
                const rr = sr + dr, cc = sc + dc;
                if (rr < meta.minSr || rr > meta.maxSr || cc < meta.minSc || cc > meta.maxSc) continue;
                const d = subDist[(rr - meta.minSr) * meta.winW + (cc - meta.minSc)];
                if (d !== -1 && d < bestRadD) {
                  bestRadD = d; bSr = rr; bSc = cc;
                }
              }
            }
          }
          if (bestRadD < 32767) {
            sr = bSr; sc = bSc; curD = bestRadD;
          }
        }

        if (curD > 0) {
          // Крокуємо по спадному градієнту Flow-Field, перевіряючи чистий коридор від жука до цільової точки
          let cr = sr, cc = sc, cd = curD;
          for (let step = 0; step < 4 && cd > 0; step++) {
            let bestR = cr, bestC = cc, bestD = cd;
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = cr + dr, nc = cc + dc;
                if (nr < meta.minSr || nr > meta.maxSr || nc < meta.minSc || nc > meta.maxSc) continue;
                // Заборона зрізати кут по діагоналі: обидва ортогональні сусіди мають бути порожніми!
                if (dr !== 0 && dc !== 0) {
                  if (subHp[(cr + dr) * subCols + cc] > 0 || subHp[cr * subCols + (cc + dc)] > 0) continue;
                }
                const nd = subDist[(nr - meta.minSr) * meta.winW + (nc - meta.minSc)];
                if (nd !== -1 && nd < bestD) {
                  bestD = nd; bestR = nr; bestC = nc;
                }
              }
            }
            if (bestR === cr && bestC === cc) break;
            const nx = (bestC + 0.5) * SUB_CELL;
            const ny = (bestR + 0.5) * SUB_CELL;
            // Якщо крок > 0 уже ховається за кутом — зупиняємо lookahead на поточній видимій точці!
            if (step > 0 && !this.hasClearSubPath(e.x, e.y, nx, ny, e.r * 0.55)) break;
            cr = bestR; cc = bestC; cd = bestD;
          }
          return { x: (cc + 0.5) * SUB_CELL, y: (cr + 0.5) * SUB_CELL, onFlow: true };
        }
      }
    }

    // Fallback для дуже далеких жуків (за межами ±864px): тайловий distMap + пошук порожньої суб-клітинки
    const er = Math.floor(e.y / TILE);
    const ec = Math.floor(e.x / TILE);
    const cols = st.totalCols;
    const curD = (st.distMap && er >= 0 && er < st.totalRows && ec >= 0 && ec < cols)
      ? st.distMap[er * cols + ec]
      : -1;
    if (curD > 0) {
      let bestD = curD, bestR = er, bestC = ec;
      const neighbors = [[er - 1, ec], [er + 1, ec], [er, ec - 1], [er, ec + 1]];
      for (const [nr, nc] of neighbors) {
        if (nr >= 0 && nr < st.totalRows && nc >= 0 && nc < cols) {
          const nd = st.distMap[nr * cols + nc];
          if (nd !== -1 && nd < bestD) {
            bestD = nd; bestR = nr; bestC = nc;
          }
        }
      }
      return { x: bestC * TILE + TILE * 0.5, y: bestR * TILE + TILE * 0.5, onFlow: false };
    }
    return { x: p.x, y: p.y, onFlow: false };
  },

  spawnParticles(x, y, color, count = 6, speed = 110, size = 3.5, kind = 'shard') {
    const st = this.state;
    if (!st) return;
    // Cap particle count for rock-solid 60-120 FPS
    if (st.particles.length > 420) {
      st.particles.splice(0, st.particles.length - 360);
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.32 + Math.random() * 0.85);
      const isBouncy = kind === 'shard' || kind === 'casing';
      const maxL = kind === 'smoke'
        ? (0.45 + Math.random() * 0.35)
        : (isBouncy ? (0.44 + Math.random() * 0.30) : (0.28 + Math.random() * 0.28));
      st.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        z: isBouncy ? (3 + Math.random() * 5) : 0,
        vz: isBouncy ? ((kind === 'casing' ? 135 : 115) + Math.random() * 90) : 0,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * (kind === 'shard' ? 16 : 5),
        drag: kind === 'smoke' ? 0.94 : (kind === 'spark' ? 0.92 : 0.91),
        kind,
        color,
        size: size * (0.65 + Math.random() * 0.72),
        life: maxL,
        maxLife: maxL
      });
    }
  },

  spawnGoldNuggets(x, y, count = 5, isAmber = false) {
    const st = this.state;
    if (!st) return;
    if (!st.goldNuggets) st.goldNuggets = [];
    if (st.goldNuggets.length > 90) {
      st.goldNuggets.splice(0, st.goldNuggets.length - 70);
    }
    const nCount = Math.max(4, Math.min(6, count));
    const baseAng = Math.random() * Math.PI * 2;
    for (let i = 0; i < nCount; i++) {
      const a = baseAng + (i / nCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spd = 105 + Math.random() * 90;
      st.goldNuggets.push({
        x: x + Math.cos(a) * (4 + Math.random() * 6),
        y: y + Math.sin(a) * (4 + Math.random() * 6),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        z: 4 + Math.random() * 6,
        vz: 165 + Math.random() * 85,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        size: (isAmber ? 5.6 : 4.8) + Math.random() * 2.0,
        delay: 0.24 + Math.random() * 0.14,
        age: 0,
        isAmber: Boolean(isAmber)
      });
    }
  },

  addScorchDecal(x, y, radius, color = '#090706', alpha = 0.52) {
    const st = this.state;
    if (!st || !st.scorchDecals) return;
    st.scorchDecals.push({ x, y, r: radius, color, alpha, rot: Math.random() * Math.PI * 2 });
    if (st.scorchDecals.length > 140) st.scorchDecals.shift();
  },

  triggerShockwave(wx, wy, strength = 1.0) {
    const st = this.state;
    if (!st) return;
    st.shockwave = { x: wx, y: wy, t: 0, dur: 0.38, strength };
  },

  spawnCasing(x, y, fireAngle) {
    const st = this.state;
    if (!st || st.particles.length > 380) return;
    const ejectAng = fireAngle + Math.PI * 0.5 + (Math.random() - 0.5) * 0.45;
    const sp = 65 + Math.random() * 45;
    st.particles.push({
      x: x + Math.cos(ejectAng) * 6,
      y: y + Math.sin(ejectAng) * 6,
      vx: Math.cos(ejectAng) * sp,
      vy: Math.sin(ejectAng) * sp,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 10),
      drag: 0.91,
      kind: 'casing',
      color: '#fbbf24',
      size: 2.6,
      life: 0.55,
      maxLife: 0.55
    });
  },

  addFloater(x, y, text, color = '#ffffff', size = 13) {
    const vx = (Math.random() - 0.5) * 44;
    this.state.floaters.push({ x, y, text, color, size, life: 0.78, maxLife: 0.78, vx, vy: -76, gy: 155 });
  },

  getComboMult() {
    const p = this.state && this.state.player;
    if (!p) return 1;
    return 1 + (Math.min(100, p.momentum || 0) / 100) * 0.35;
  },

  addMomentum(val) {
    const p = this.state && this.state.player;
    if (!p) return;
    p.momentum = Math.min(100, (p.momentum || 0) + val);
    p.momentumHold = 3.0; // 3 секунди без спаду після активної дії!
  },

  getGoldMult() {
    const st = this.state;
    const p = st && st.player;
    if (!p) return 1;
    const greed = p.perks.greed_engine > 0 ? 1 + Math.min(1.25, 0.25 * this.getPerkPower('greed_engine')) : 1;
    const mutGold = st.mutator ? (st.mutator.goldMult || 1) : 1;
    const magnetMult = (st.consumables && st.consumables.includes('gold_magnet')) ? 1.3 : 1;
    const odGold = (p.overdriveBurstTimer || 0) > 0 ? 1.5 : 1.0;
    return greed * (st.depthScale || 1) * mutGold * magnetMult * (p.achGoldMult || 1) * odGold;
  },

  getDamageMult() {
    const st = this.state;
    const p = st && st.player;
    if (!p || p.perks.gold_armor <= 0) return 1;
    const stacks = Math.floor((st.runGold || 0) / 50);
    const perStack = this.hasSynergy('midas_fury') ? 0.15 : 0.10;
    const cap = this.hasEvolution('midas_fury') ? 1.4 : 0.8 + this.getPerkPower('gold_armor') * 0.15;
    return 1 + Math.min(cap, stacks * perStack);
  },

  getBerserkMult() {
    const p = this.state && this.state.player;
    if (!p || p.perks.berserk <= 0) return 1;
    const missing = Math.max(0, 1 - p.hp / Math.max(1, p.maxHp));
    return 1 + missing * Math.min(1.25, 0.40 + this.getPerkPower('berserk') * 0.17);
  },

  absorbAegisHit() {
    const st = this.state;
    const p = st && st.player;
    if (!p || !p.aegisReady) return false;
    p.aegisReady = false;
    p.aegisCd = Math.max(7, 14 - this.getPerkPower('aegis') * 1.4);
    p.invuln = 0.7;
    st.rings.push({ x: p.x, y: p.y, r: 16, maxR: 135, color: '#38bdf8', life: 0.35, maxLife: 0.35, width: 7 });
    this.beep(420, 0.18, 'triangle', 0.07, -180);
    this.addFloater(p.x, p.y - 24, 'AEGIS!', '#38bdf8', 14);
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= 145) {
        const nx = d > 1 ? (e.x - p.x) / d : 1;
        const ny = d > 1 ? (e.y - p.y) / d : 0;
        e.knockVx = nx * 260;
        e.knockVy = ny * 260;
        this.damageEnemy(e, p.baseTurretDmg * 0.8, { isExplosion: true, stun: 1.5 });
      }
    }
    return true;
  },

  // Єдиний обробник удару по броні бура: білий шлейф HP, мікропоштовх корпусу, звук удару по металу, іскри та хаптик (без спалахів екрану!)
  onPlayerHullHit(dmg, srcX, srcY, opts = {}) {
    const st = this.state;
    const p = st && st.player;
    if (!p || dmg <= 0) return false;
    const heavy = !!opts.heavy || dmg >= p.maxHp * 0.14;
    // Захист від невидимого ваншоту на 10+ рівнях: жоден один удар не зносить більше 30% HP (40% для важкого удару боса)
    const maxSingleHit = Math.max(8, p.maxHp * (heavy ? 0.40 : 0.30));
    const appliedDmg = Math.min(dmg, maxSingleHit);
    if (p.hpTrail === undefined || p.hpTrail < p.hp) p.hpTrail = p.hp;
    p.hpTrailHold = 0.30;
    p.hpHitTimer = 0.36;
    p.hp = Math.max(0, p.hp - appliedDmg);
    const minInv = opts.light ? 0.40 : 0.55;
    p.invuln = Math.max(p.invuln || 0, opts.invuln !== undefined ? Math.max(minInv, opts.invuln) : minInv);

    // Спрямований мікропоштовх корпусу від джерела удару
    let kx = -Math.cos(p.angle), ky = -Math.sin(p.angle);
    if (srcX !== undefined && srcY !== undefined) {
      const dx = p.x - srcX, dy = p.y - srcY;
      const d = Math.hypot(dx, dy);
      if (d > 1) { kx = dx / d; ky = dy / d; }
    }
    const kickMag = heavy ? 8.5 : (opts.light ? 4.2 : 6.2);
    p.hitKickX = Math.max(-10, Math.min(10, (p.hitKickX || 0) + kx * kickMag));
    p.hitKickY = Math.max(-10, Math.min(10, (p.hitKickY || 0) + ky * kickMag));
    p.recoilOffset = Math.min(7, (p.recoilOffset || 0) + (heavy ? 4.8 : 2.8));

    // Легкий струс камери без спалахів екрану
    st.shake = Math.max(st.shake || 0, heavy ? 6.5 : (opts.light ? 3.2 : 4.8));
    if (heavy) {
      this.triggerImpact(6.5, 0.018, 0.55, kx * 5.5, ky * 5.5);
    }

    // Глухий металевий удар по броні + хаптик
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) {
      window.GameAudio.playerHit(heavy);
    } else {
      this.beep(85, 0.12, 'sawtooth', 0.06, -30);
    }
    if (window.GameHaptics) window.GameHaptics.playerHit();

    // Короткі металеві іскри з боку влучання (не сліпучий спалах)
    const sparkCol = opts.sparkColor || '#fde047';
    const hitX = p.x - kx * 10;
    const hitY = p.y - ky * 10;
    this.spawnParticles(hitX, hitY, sparkCol, heavy ? 8 : 5, heavy ? 165 : 130, 3.2, 'spark');
    if (opts.extraColor) {
      this.spawnParticles(hitX, hitY, opts.extraColor, 5, 115, 3.0);
    }

    // Чітка цифра втраченої броні
    this.addFloater(p.x, p.y - 22, `-${Math.round(appliedDmg)}`, opts.floaterColor || '#f87171', heavy ? 15 : 13);

    if (p.hp <= 0) {
      p.hp = 0;
      this.finishRun(false);
      return true;
    }
    return false;
  },

  // Динамічне продовження таймера за зачистку нір, убивство босів або фінальний штурм Ядра
  addBonusTime(sec, labelUk, labelEn, isOvertime = false) {
    const st = this.state;
    const p = st && st.player;
    if (!st || !p || sec <= 0) return;
    let add = sec;
    if (!isOvertime) {
      const capLeft = Math.max(0, 90 - (st.bonusTimeAdded || 0));
      add = Math.min(sec, capLeft);
      if (add <= 0) return;
      st.bonusTimeAdded = (st.bonusTimeAdded || 0) + add;
    }
    st.timeRemaining += add;
    st.totalDuration += add;
    const isUk = !window.I18N || window.I18N.lang !== 'en';
    this.addFloater(p.x, p.y - 44, `+${Math.round(add)}s`, isOvertime ? '#fbbf24' : '#38bdf8', 15);
    this.showEventBanner(isUk ? labelUk : labelEn, isOvertime ? '#fbbf24' : '#38bdf8');
  },

  gainRunXp(amount) {
    const st = this.state;
    const p = st.player;
    const driveXpMult = 1 + (Math.min(100, p.momentum || 0) / 100) * 0.45;
    const mutXp = st.mutator ? (st.mutator.xpMult || 1) : 1;
    const bonusMult = (p.perks.magnet > 0 ? 1 + this.getPerkPower('magnet') * 0.25 : 1) * driveXpMult * mutXp;
    p.xp += amount * bonusMult;
    if (p.xp >= p.xpNeed && !this.paused && (p.perkPromptCd || 0) <= 0) {
      p.xp -= p.xpNeed;
      p.runLvl += 1;
      p.xpNeed = Math.round(p.xpNeed * 1.45 + 55);
      p.perkPromptCd = 6.0;
      // Обмежуємо перетік XP після левел-апу, щоб один вибух породи не викликав 2-3 вікна перків підряд
      if (p.xp > p.xpNeed * 0.40) p.xp = p.xpNeed * 0.40;
      const lvlHeal = Math.max(8, Math.round(p.maxHp * 0.15));
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + lvlHeal);
        this.addFloater(p.x, p.y - 26, `+${lvlHeal} HP`, '#4ade80', 13);
      }
      if (this.onPerkPrompt) {
        this.paused = true;
        this.pointer.active = false;
        this.onPerkPrompt(p.runLvl);
      }
    }
  },

  getPerkPower(perkId) {
    const p = this.state.player;
    return p.perkPower[perkId] || p.perks[perkId] || 0;
  },

  hasSynergy(synId) {
    return this.state && this.state.player.activeSynergies.has(synId);
  },

  hasEvolution(synId) {
    return this.state && this.state.player.evolvedSynergies && this.state.player.evolvedSynergies.has(synId);
  },

  applyPerk(offer) {
    const p = this.state.player;
    const perkId = typeof offer === 'string' ? offer : offer.id;
    const rarity = (typeof offer === 'object' && offer.rarity) ? offer.rarity : 'common';
    const rMult = (window.PERK_RARITIES && window.PERK_RARITIES[rarity]) ? window.PERK_RARITIES[rarity].mult : 1.0;

    if (perkId === 'repair') {
      const hpBonus = Math.max(12, Math.round(p.maxHp * 0.12));
      p.maxHp += hpBonus;
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.30));
    } else if (p.perks[perkId] !== undefined) {
      const prevLvl = p.perks[perkId] || 0;
      const targetLvl = (typeof offer === 'object' && offer.nextLvl && prevLvl === 0)
        ? Math.max(1, Math.min(5, offer.nextLvl))
        : (prevLvl + 1);
      const gained = Math.max(1, targetLvl - prevLvl);
      p.perks[perkId] = targetLvl;
      p.perkPower[perkId] = (p.perkPower[perkId] || 0) + rMult * gained;
      if (perkId === 'nano_shield') {
        const hpPct = prevLvl === 0 ? (0.08 + targetLvl * 0.05) : (0.05 * gained);
        const hpAdd = Math.max(8, Math.round(p.maxHp * hpPct));
        p.maxHp += hpAdd;
        p.hp = Math.min(p.maxHp, p.hp + hpAdd);
        this.addFloater(p.x, p.y - 26, `+${hpAdd} MAX HP`, '#34d399', 13);
      }
      if (window.getActiveSynergies) {
        const prev = p.activeSynergies;
        const next = window.getActiveSynergies(p.perks);
        next.forEach(sid => {
          if (!prev.has(sid)) {
            this.addFloater(p.x, p.y - 38, window.I18N.t('synergy.' + sid), '#e879f9', 16);
          }
        });
        p.activeSynergies = next;

        // Еволюція синергії (супер-форма), коли обидва перки активні і хоча б один >= 3 рівня (або сума >= 5)
        if (window.SYNERGY_DEFS) {
          for (const s of window.SYNERGY_DEFS) {
            const l1 = p.perks[s.pair[0]] || 0;
            const l2 = p.perks[s.pair[1]] || 0;
            if (l1 > 0 && l2 > 0 && (l1 >= 3 || l2 >= 3 || l1 + l2 >= 5)) {
              if (!p.evolvedSynergies.has(s.id)) {
                p.evolvedSynergies.add(s.id);
                this.showEventBanner(window.I18N.t('event.evolution', { name: window.I18N.t('synergy.' + s.id) }), '#f0abfc');
                this.beep(640, 0.25, 'triangle', 0.08, 360);
              }
            }
          }
        }
      }
    }
    this.beep(520, 0.12, 'triangle', 0.06, 220);
    this.paused = false;
    this.lastTime = performance.now();
  },

  damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.hp <= 0) return false;
    const st = this.state;
    const p = st.player;
    e.patrol = false; // отримавши урон, жук одразу кидається на гравця
    let dmg = rawDmg * this.getDamageMult();
    if (e.boss && p.vaultBossMult && p.vaultBossMult > 1) {
      dmg *= p.vaultBossMult;
    }

    // Контр-опори та вразливості різних типів жуків
    if (opts.isBullet && e.bulletResist) {
      dmg *= (1 - e.bulletResist);
    }
    if (opts.isFire && e.fireResist) {
      dmg *= (1 - e.fireResist);
    }
    if ((opts.isExplosion || opts.isDrill) && e.bulletResist) {
      dmg *= 1.35; // Панцирник вразливий до бура, вибухів та звукових кілець
    }
    if (opts.cryo && e.cryoWeak) {
      dmg *= e.cryoWeak; // Вогнежук вразливий до кріо
    }
    if (opts.isFire && e.fireWeak) {
      dmg *= e.fireWeak; // Крижаний жук вразливий до вогню
    }
    // Крихкість від Кріо-ядер (масштабується з рівнем cryo!)
    if (e.cryoTimer > 0 && !e.cryoImmune && (opts.isExplosion || opts.isDrill || opts.isRicochet)) {
      const cryoPwr = p.perks.cryo > 0 ? this.getPerkPower('cryo') : 1;
      const brittleBonus = 0.25 + cryoPwr * 0.10 + (this.hasSynergy('frost_shatter') ? 0.15 : 0);
      dmg *= (1 + brittleBonus);
    }
    // Синергія «Крижаний шквал» (cryo_nova + cluster_bomb): +50% шкоди касетними по заморожених
    if (e.cryoTimer > 0 && opts.isCluster && this.hasSynergy('shatter_storm')) {
      dmg *= 1.5;
    }
    // Кислотний гель (acid_gel): корозія броні посилює ВЕСЬ вхідний урон по жуку
    if (e.acidTimer > 0) {
      dmg *= (1 + (e.acidVuln || 0.18));
    }

    // Критичне ядро (crit_core): шанс криту для турелі та бойових перків (100% по оглушених при overclock_crit!)
    let isCrit = false;
    if (p.perks.crit_core > 0 && !opts.noCrit) {
      const cpwr = this.getPerkPower('crit_core');
      const guaranteed = e.stunTimer > 0 && this.hasSynergy('overclock_crit');
      const critChance = guaranteed ? 1.0 : Math.min(0.60, 0.12 + cpwr * 0.06);
      if (Math.random() < critChance) {
        isCrit = true;
        dmg *= (1.75 + cpwr * 0.15);
      }
    }

    // Передній бронещит (Бронежук −72%, Титан-Броненосець −80% по лобових кулях — заходь з флангу або бий вибухом!)
    if ((e.frontShield || e.bossKind === 'titan') && opts.isBullet && !opts.isExplosion) {
      const incomingAng = Math.atan2(p.y - e.y, p.x - e.x);
      let diff = incomingAng - (e.faceAngle || 0);
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 1.05) {
        dmg *= e.bossKind === 'titan' ? 0.20 : 0.28;
        this.spawnParticles(e.x + Math.cos(e.faceAngle || 0) * e.r, e.y + Math.sin(e.faceAngle || 0) * e.r, '#fde047', 3, 140, 2.5, 'spark');
      }
    }

    // Бестіарій Лабораторії: Етап 1 (25 вбивств) -> +10% урону по цьому виду
    if (st.bestiarySave && window.getBestiaryBonuses) {
      dmg *= window.getBestiaryBonuses(st.bestiarySave, e.type).dmgMult;
    }

    const dealt = Math.min(Math.max(0, e.hp), dmg);
    if (st.dmgStats && dealt > 0) {
      const src = opts.source
        || (opts.isDrill ? 'drill'
          : (opts.isDrone ? 'drone'
            : (opts.isBullet ? 'turret'
              : (opts.isFire && !opts.isExplosion ? 'flamethrower'
                : (opts.isExplosion ? 'blast' : 'perks')))));
      st.dmgStats[src] = (st.dmgStats[src] || 0) + dealt;
    }
    e.hp -= dmg;
    e.flash = 0.11;
    e.recoil = 1.0;
    if (isCrit) {
      this.spawnParticles(e.x, e.y, '#facc15', 4, 150, 3.0, 'spark');
      if ((p.critFloaterCd || 0) <= 0) {
        p.critFloaterCd = 0.35;
        this.addFloater(e.x, e.y - e.r - 8, 'CRIT!', '#fde047', 12);
      }
    }
    if (opts.cryo && !e.cryoImmune) {
      const cryoPwr = p.perks.cryo > 0 ? this.getPerkPower('cryo') : 0;
      const baseDur = opts.cryoDuration || (2.4 + cryoPwr * 0.55);
      e.cryoTimer = Math.max(e.cryoTimer || 0, baseDur);
    }
    // Кислотний гель (acid_gel): накладає корозію від пострілів та вибухів (подвійний час при синергії toxic_rain!)
    if (p.perks.acid_gel > 0 && (opts.isBullet || opts.isExplosion || opts.isAcid)) {
      const apwr = this.getPerkPower('acid_gel');
      const durMult = (opts.isExplosion && this.hasSynergy('toxic_rain')) ? 2.0 : 1.0;
      e.acidTimer = Math.max(e.acidTimer || 0, (3.5 + apwr * 0.5) * durMult);
      e.acidDps = Math.max(e.acidDps || 0, p.baseTurretDmg * (0.22 + apwr * 0.10));
      e.acidVuln = Math.max(e.acidVuln || 0, 0.12 + apwr * 0.06);
    }
    if (opts.burn && !e.fireResist) {
      e.burnTimer = Math.max(e.burnTimer || 0, opts.burn);
      e.burnDps = Math.max(e.burnDps || 0, opts.burnDps || 12);
    } else if (opts.burn && e.fireResist) {
      e.burnTimer = Math.max(e.burnTimer || 0, opts.burn * 0.4);
      e.burnDps = Math.max(e.burnDps || 0, (opts.burnDps || 12) * (1 - e.fireResist));
    }
    if (opts.stun) {
      const sMult = e.stunResist ? (1 - e.stunResist) : 1;
      e.stunTimer = Math.max(e.stunTimer || 0, opts.stun * sMult);
    }
    if (e.hp <= 0) {
      this.addScorchDecal(e.x, e.y, e.r * 1.15, e.fill || '#991b1b', 0.36);
      this.spawnParticles(e.x, e.y, e.fill || '#dc2626', e.heavy ? 12 : 7, e.heavy ? 170 : 130, e.heavy ? 4.4 : 3.4, 'shard');
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.bugKill(e.heavy || e.boss);
      if (window.GameHaptics) window.GameHaptics.enemyKill(e.heavy || e.boss);
      if (e.boss) {
        this.triggerShockwave(e.x, e.y, 1.1);
        this.triggerImpact(10, 0.028, 0.7);
      }
      // Бур-вампір: кожен 5-й убитий упритул (або кожен 3-й при еволюції Кривавої пили!) лікує корпус
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      const countsForLeech = (p.perks.leech > 0) && (dist < 95 || (opts.isDrone && this.hasSynergy('blood_saw')));
      if (countsForLeech) {
        p.leechKills += 1;
        const needKills = this.hasEvolution('blood_saw') ? 3 : 5;
        if (p.leechKills >= needKills) {
          p.leechKills = 0;
          const lpwr = this.getPerkPower('leech');
          const heal = Math.max(3, Math.round(p.maxHp * Math.min(0.14, 0.04 + lpwr * 0.02)));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.addFloater(p.x, p.y - 26, `+${heal} HP`, '#4ade80', 13);
        }
      }
      // Касетні заряди (cluster_bomb): серія вбивств розкидає вибухові мікро-гранати
      if (p.perks.cluster_bomb > 0 && !opts.isCluster) {
        p.clusterKills = (p.clusterKills || 0) + 1;
        const needK = Math.max(2, 6 - p.perks.cluster_bomb);
        if (p.clusterKills >= needK) {
          p.clusterKills = 0;
          const cpwr = this.getPerkPower('cluster_bomb');
          const cnt = 2 + p.perks.cluster_bomb;
          for (let ci = 0; ci < cnt; ci++) {
            const ang = (ci / cnt) * Math.PI * 2 + Math.random() * 0.6;
            const rad = 28 + Math.random() * 34;
            st.dynamites.push({
              x: e.x + Math.cos(ang) * rad,
              y: e.y + Math.sin(ang) * rad,
              fuse: 0.45 + Math.random() * 0.25,
              maxFuse: 0.65,
              blastR: 62 + cpwr * 6,
              dmg: p.baseTurretDmg * (0.85 + cpwr * 0.25),
              isCluster: true
            });
          }
        }
      }
      // Еволюція «Крижаний град» (frost_shatter): заморожений жук після смерті розлітається на 3 рикошетні крижані осколки!
      if (this.hasEvolution('frost_shatter') && e.cryoTimer > 0 && !opts.isIceShard) {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + Math.random() * 0.6;
          st.bullets.push({
            x: e.x, y: e.y,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            dmg: p.baseTurretDmg * 0.85,
            r: 4.2,
            color: '#67e8f9',
            life: 1.1,
            bouncesLeft: 2,
            bounces: 0,
            isCryo: true,
            isIceShard: true
          });
        }
      }
      // Ланцюговий вибух (overload): підпалені або заморожені жуки вибухають після смерті
      if (p.perks.overload > 0 && !opts.isOverload && (e.burnTimer > 0 || e.cryoTimer > 0)) {
        const opwr = this.getPerkPower('overload');
        const blastR = 72 + opwr * 12;
        const blastDmg = p.baseTurretDmg * (0.85 + opwr * 0.35);
        st.rings.push({ x: e.x, y: e.y, r: 8, maxR: blastR, color: e.cryoTimer > 0 ? '#67e8f9' : '#fb923c', life: 0.25, maxLife: 0.25, width: 5 });
        for (const e2 of st.enemies) {
          if (e2 === e || e2.hp <= 0) continue;
          if (Math.hypot(e2.x - e.x, e2.y - e.y) <= blastR) {
            this.damageEnemy(e2, blastDmg, { isExplosion: true, isOverload: true });
          }
        }
      }
      return true;
    }
    return false;
  },

  triggerChainLightning(sourceX, sourceY, firstEnemy, baseDmg, maxJumps) {
    const st = this.state;
    const hit = new Set();
    if (firstEnemy) hit.add(firstEnemy);
    let cx = sourceX, cy = sourceY;
    for (let j = 0; j < maxJumps; j++) {
      let best = null, bestD = 150;
      for (const e of st.enemies) {
        if (e.hp <= 0 || hit.has(e)) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) break;
      hit.add(best);
      st.arcs.push({ x1: cx, y1: cy, x2: best.x, y2: best.y, life: 0.16, maxLife: 0.16 });
      this.damageEnemy(best, baseDmg, { isExplosion: true });
      cx = best.x;
      cy = best.y;
    }
  },

  triggerOverheatNova() {
    const st = this.state;
    const p = st.player;
    const pwr = this.getPerkPower('overheat');
    if (pwr <= 0) return;
    const radius = 120 + pwr * 18;
    const dmg = p.baseTurretDmg * (1.2 + pwr * 0.45);
    st.rings.push({ x: p.x, y: p.y, r: 16, maxR: radius, color: '#fb923c', life: 0.38, maxLife: 0.38, width: 8 });
    st.shake = Math.max(st.shake, 7);
    this.beep(180, 0.22, 'sawtooth', 0.06, -120);
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= radius) {
        const nx = d > 1 ? dx / d : 1, ny = d > 1 ? dy / d : 0;
        e.x += nx * 38;
        e.y += ny * 38;
        this.damageEnemy(e, dmg, { isFire: true, isExplosion: true, burn: 3.0, burnDps: p.baseTurretDmg * (0.45 + pwr * 0.16) });
        if (this.hasSynergy('storm_core')) {
          const jumps = this.hasEvolution('storm_core') ? 5 : 2;
          this.triggerChainLightning(e.x, e.y, e, p.baseTurretDmg * 0.72, jumps);
        }
      }
    }
  },

  triggerCollapseWave() {
    const st = this.state;
    const p = st.player;
    const pwr = this.getPerkPower('collapse');
    if (pwr <= 0) return;
    const backX = p.x - Math.cos(p.angle) * 76;
    const backY = p.y - Math.sin(p.angle) * 76;
    const radius = 92 + pwr * 14;
    const hell = this.hasSynergy('hell_tunnel');
    const hellEvo = this.hasEvolution('hell_tunnel');
    st.rings.push({ x: backX, y: backY, r: 10, maxR: radius, color: hell ? '#f97316' : '#a8a29e', life: 0.35, maxLife: 0.35, width: 7 });
    this.spawnParticles(backX, backY, hell ? '#fb923c' : '#78716c', 14, 140, 5);

    // Реальний завал тунелю позаду бура: засипає прохід блоком піску, відрізаючи переслідувачів!
    const br = Math.floor(backY / TILE);
    const bc = Math.floor(backX / TILE);
    if (br > st.surfaceOffset + 1 && br < st.totalRows - 2 && bc > 1 && bc < st.totalCols - 2) {
      if (st.grid[br][bc].type === B_EMPTY && Math.hypot(bc * TILE + TILE / 2 - p.x, br * TILE + TILE / 2 - p.y) > TILE * 1.15) {
        const sDef = BLOCK_DEFS[B_SAND];
        st.grid[br][bc] = { type: B_SAND, hp: sDef.hp, maxHp: sDef.hp, gold: 0, artifact: null, seed: Math.random() };
        if (st.subHp) {
          for (let dr = 0; dr < SUB; dr++) {
            for (let dc = 0; dc < SUB; dc++) {
              st.subHp[(br * SUB + dr) * st.subCols + (bc * SUB + dc)] = sDef.hp * 0.6;
            }
          }
          this.markChunkDirty(br, bc);
        }
      }
    }

    if (hell) {
      st.magmaZones.push({
        x: backX, y: backY,
        r: hellEvo ? 68 : 44,
        life: hellEvo ? 5.5 : 3.5,
        maxLife: hellEvo ? 5.5 : 3.5,
        dps: p.baseTurretDmg * ((hellEvo ? 1.2 : 0.8) + pwr * 0.28)
      });
    }
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - backX, e.y - backY);
      if (d <= radius) {
        const nx = d > 1 ? (e.x - backX) / d : -Math.cos(p.angle);
        const ny = d > 1 ? (e.y - backY) / d : -Math.sin(p.angle);
        e.x += nx * 32;
        e.y += ny * 32;
        this.damageEnemy(e, p.baseTurretDmg * (0.6 + pwr * 0.3), {
          isExplosion: true,
          isFire: hell,
          stun: 1.4 + pwr * 0.25,
          burn: hell ? 3.5 : 0,
          burnDps: hell ? p.baseTurretDmg * (0.85 + pwr * 0.24) : 0
        });
      }
    }
  },

  // Спільний хелпер пробиття 12px суб-клітин породи (subHp) + золотих/янтарних жил для перків (лазер, вихровий шнек, гарпун)
  damageSubRock(fx, fy, radius, subDmg, fromSonic = true) {
    const st = this.state;
    if (!st || !st.subHp) return false;
    const minSr = Math.max(st.surfaceOffset * SUB, Math.floor((fy - radius) / SUB_CELL));
    const maxSr = Math.min(st.subRows - SUB - 1, Math.floor((fy + radius) / SUB_CELL));
    const minSc = Math.max(SUB, Math.floor((fx - radius) / SUB_CELL));
    const maxSc = Math.min(st.subCols - SUB - 1, Math.floor((fx + radius) / SUB_CELL));
    const coreR = radius * 0.72;
    let brokeAny = false;
    for (let sr = minSr; sr <= maxSr; sr++) {
      const sy = (sr + 0.5) * SUB_CELL;
      for (let sc = minSc; sc <= maxSc; sc++) {
        const idx = sr * st.subCols + sc;
        const curSub = st.subHp[idx];
        if (curSub <= 0) continue;
        const sx = (sc + 0.5) * SUB_CELL;
        const d = Math.hypot(sx - fx, sy - fy);
        if (d > radius) continue;
        const falloff = d <= coreR ? 1.0 : Math.max(0.35, 1 - (d - coreR) / Math.max(1, radius - coreR));
        const nextHp = curSub - subDmg * falloff;
        if (nextHp <= 0) {
          st.subHp[idx] = 0;
          brokeAny = true;
          const tr = Math.floor(sr / SUB);
          const tc = Math.floor(sc / SUB);
          const cell = st.grid[tr] && st.grid[tr][tc];
          if (cell && cell.type !== B_EMPTY && cell.type !== B_WALL) {
            cell.carvedCount = (cell.carvedCount || 0) + 1;
            if (cell.carvedCount >= 6) {
              this.onBlockBroken(tr, tc, cell, fromSonic);
            } else {
              this.markChunkDirty(tr, tc);
            }
          }
        } else {
          st.subHp[idx] = nextHp;
        }
      }
    }
    if (st.veins) {
      for (const v of st.veins) {
        if (v.collected) continue;
        if (Math.hypot(v.x - fx, v.y - fy) <= radius + v.r) {
          v.hp -= subDmg * 0.9;
          v.flash = 0.12;
          if (v.hp <= 0) {
            v.collected = true;
            const gAmt = Math.round(v.gold * this.getGoldMult());
            st.runGold += gAmt;
            if (st.goldStats) st.goldStats.veins = (st.goldStats.veins || 0) + gAmt;
            st.runVeins = (st.runVeins || 0) + 1;
            this.addMomentum(v.type === 'amber' ? 28 : 16);
            this.carveSubCircle(v.x, v.y, v.r + 12);
            this.spawnGoldNuggets(v.x, v.y, v.type === 'amber' ? 6 : (4 + Math.floor(Math.random() * 3)), v.type === 'amber');
            this.spawnParticles(v.x, v.y, v.type === 'amber' ? '#fb923c' : '#fde047', 16, 175, 4.0, 'spark');
            this.addFloater(v.x, v.y - 12, `+${gAmt} G`, '#fde047', 14);
          }
        }
      }
    }
    return brokeAny;
  },

  triggerSonicRing() {
    const st = this.state;
    const p = st.player;
    const pwr = this.getPerkPower('sonic');
    if (pwr <= 0) return;
    const fx = p.x + Math.cos(p.angle) * 28;
    const fy = p.y + Math.sin(p.angle) * 28;
    const radius = 96 + pwr * 15;
    st.rings.push({ x: fx, y: fy, r: 12, maxR: radius, color: '#38bdf8', life: 0.30, maxLife: 0.30, width: 4.5 });
    // Еволюція «Жива кузня» (living_forge): звукове кільце пускає 4 шрапнелі на всі боки!
    if (this.hasEvolution('living_forge')) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + p.angle;
        st.bullets.push({
          x: fx, y: fy,
          vx: Math.cos(a) * 450,
          vy: Math.sin(a) * 450,
          dmg: p.baseTurretDmg * 0.9,
          r: 4.2,
          color: '#fbbf24',
          life: 0.7,
          isShrapnel: true,
          bounces: 0
        });
      }
    }
    // Реально пробиває 12px суб-клітини породи (subHp) пропорційно силі поточного бура + відколює жили поруч!
    const drillPwr = p.baseDrillDps || 30;
    const subDmg = drillPwr * (0.48 + pwr * 0.22);
    const carveR = Math.min(radius * 0.78, 72 + pwr * 12);
    if (st.subHp) {
      const minSr = Math.max(st.surfaceOffset * SUB, Math.floor((fy - radius) / SUB_CELL));
      const maxSr = Math.min(st.subRows - SUB - 1, Math.floor((fy + radius) / SUB_CELL));
      const minSc = Math.max(SUB, Math.floor((fx - radius) / SUB_CELL));
      const maxSc = Math.min(st.subCols - SUB - 1, Math.floor((fx + radius) / SUB_CELL));
      let brokeAny = false;
      for (let sr = minSr; sr <= maxSr; sr++) {
        const sy = (sr + 0.5) * SUB_CELL;
        for (let sc = minSc; sc <= maxSc; sc++) {
          const idx = sr * st.subCols + sc;
          const curSub = st.subHp[idx];
          if (curSub <= 0) continue;
          const sx = (sc + 0.5) * SUB_CELL;
          const d = Math.hypot(sx - fx, sy - fy);
          if (d > radius) continue;
          const falloff = d <= carveR ? 1.0 : Math.max(0.35, 1 - (d - carveR) / Math.max(1, radius - carveR));
          const nextHp = curSub - subDmg * falloff;
          if (nextHp <= 0) {
            st.subHp[idx] = 0;
            brokeAny = true;
            const tr = Math.floor(sr / SUB);
            const tc = Math.floor(sc / SUB);
            const cell = st.grid[tr] && st.grid[tr][tc];
            if (cell && cell.type !== B_EMPTY && cell.type !== B_WALL) {
              cell.carvedCount = (cell.carvedCount || 0) + 1;
              if (cell.carvedCount >= 6) {
                this.onBlockBroken(tr, tc, cell, this.hasSynergy('living_forge'));
              } else {
                this.markChunkDirty(tr, tc);
              }
            }
          } else {
            st.subHp[idx] = nextHp;
          }
        }
      }
      if (brokeAny) this.spawnParticles(fx, fy, '#7dd3fc', 8, 150, 3.2, 'spark');
    }
    // Також б'є по золотих/янтарних жилах у радіусі резонансу
    if (st.veins) {
      for (const v of st.veins) {
        if (v.collected) continue;
        if (Math.hypot(v.x - fx, v.y - fy) <= radius + v.r) {
          v.hp -= drillPwr * (0.45 + pwr * 0.18);
          v.flash = 0.12;
          if (v.hp <= 0) {
            v.collected = true;
            const gAmt = Math.round(v.gold * this.getGoldMult());
            st.runGold += gAmt;
            if (st.goldStats) st.goldStats.veins = (st.goldStats.veins || 0) + gAmt;
            st.runVeins = (st.runVeins || 0) + 1;
            this.addMomentum(v.type === 'amber' ? 28 : 16);
            this.carveSubCircle(v.x, v.y, v.r + 12);
            this.spawnGoldNuggets(v.x, v.y, v.type === 'amber' ? 6 : (4 + Math.floor(Math.random() * 3)), v.type === 'amber');
            this.spawnParticles(v.x, v.y, v.type === 'amber' ? '#fb923c' : '#fde047', 16, 175, 4.0, 'spark');
            this.addFloater(v.x, v.y - 12, `+${gAmt} G`, '#fde047', 14);
          }
        }
      }
    }
    // Збиває та оглушує жуків поруч із корпусом
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - fx, e.y - fy) <= radius) {
        this.damageEnemy(e, p.baseTurretDmg * (0.60 + pwr * 0.25), { isExplosion: true, stun: 0.35 });
      }
    }
  },

  onBlockBroken(r, c, cell, fromSonic = false) {
    const st = this.state;
    const p = st.player;
    const def = BLOCK_DEFS[cell.type];
    const wx = c * TILE + TILE / 2;
    const wy = r * TILE + TILE / 2;

    const relTier = Math.max(0, cell.type - (st.baseTier || 1));
    const hardness = relTier >= 2 ? 3 : (relTier >= 1 ? 2 : 1);
    this.spawnParticles(wx, wy, def ? def.chip : '#cbd5e1', 10, 145, 4.2, 'shard');
    this.spawnParticles(wx, wy, '#78716c', 3, 55, 6.5, 'smoke');
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) {
      window.GameAudio.rockBreak(hardness);
    } else {
      this.beep(hardness >= 3 ? 120 : 190, 0.05, 'square', 0.025, -40);
    }
    if (window.GameHaptics) window.GameHaptics.blockBreak(hardness >= 2);
    if (hardness >= 2) {
      st.shake = Math.max(st.shake, hardness >= 3 ? 2.2 : 1.1);
      p.recoilOffset = Math.min(3.0, (p.recoilOffset || 0) + (hardness >= 3 ? 1.6 : 0.8));
    }

    // Нарахування золота строго за кількість зруйнованих блоків (Пісок=1, Глина=2, Гравій=5) × Темп-комбо × Жадібний двигун
    this.addMomentum(11);
    p.blocksBrokenCount = (p.blocksBrokenCount || 0) + 1;
    if (p.perks.dynamite > 0 && !fromSonic) {
      const dpwr = this.getPerkPower('dynamite');
      const needBlocks = Math.max(4, 9 - Math.round(dpwr));
      if (p.blocksBrokenCount % needBlocks === 0) {
        st.dynamites.push({
          x: wx, y: wy,
          fuse: 1.15,
          maxFuse: 1.15,
          blastR: (this.hasSynergy('demolition_king') ? 106 : 86) + dpwr * 10,
          dmg: p.baseTurretDmg * (1.6 + dpwr * 0.55)
        });
      }
    }
    // Звичайна порода дає лише досвід (XP) та імпульс; золото добувається ТІЛЬКИ із золотих/янтарних жил, сундуків, порталів і босів!
    // Бур-вампір: кожен 4-й розбитий твердий блок (гравій і глибше) відновлює трохи міцності з кулдауном 2.2с
    if (p.perks.leech > 0 && cell.type >= B_GRAVEL) {
      p.leechBlocks = (p.leechBlocks || 0) + 1;
      if (p.leechBlocks >= 4 && (st.elapsed - (p.leechBlockCd || -99)) >= 2.2) {
        p.leechBlocks = 0;
        p.leechBlockCd = st.elapsed;
        const lpwr = this.getPerkPower('leech');
        const heal = Math.max(2, Math.round(p.maxHp * Math.min(0.04, 0.015 + lpwr * 0.005)));
        p.hp = Math.min(p.maxHp, p.hp + heal);
        this.addFloater(p.x, p.y - 24, `+${heal} HP`, '#4ade80', 12);
      } else if (p.leechBlocks >= 4) {
        p.leechBlocks = 4;
      }
    }

    // Видача рідкісного артефакту!
    if (cell.artifact) {
      const marker = st.artifactCoords.find(a => a.r === r && a.c === c);
      if (marker) {
        this.collectArtifact(marker, wx, wy);
      } else {
        this.collectArtifact({ r, c, artDef: cell.artifact, collected: false }, wx, wy);
      }
    }

    // Осколкове буріння: розбитий блок вибухає шрапнеллю в бік ворогів (гравій б'є сильніше)
    if (p.perks.shrapnel > 0 && (!fromSonic || this.hasSynergy('living_forge'))) {
      const pwr = this.getPerkPower('shrapnel');
      const count = fromSonic ? 2 : Math.min(7, 2 + Math.round(pwr));
      const hardMult = cell.type === B_GRAVEL ? 1.8 : (cell.type === B_CLAY ? 1.3 : 1.0);
      const baseA = p.angle + Math.PI;
      for (let i = 0; i < count; i++) {
        const a = baseA + (Math.random() - 0.5) * 1.4;
        st.bullets.push({
          x: wx, y: wy,
          vx: Math.cos(a) * 430,
          vy: Math.sin(a) * 430,
          dmg: p.baseTurretDmg * 0.65 * hardMult * (0.85 + pwr * 0.18),
          r: cell.type === B_GRAVEL ? 4.6 : 3.8,
          color: cell.type === B_GRAVEL ? '#a8a29e' : '#d6d3d1',
          life: 0.65,
          isShrapnel: true,
          bounces: 0
        });
      }
    }

    st.grid[r][c] = { type: B_EMPTY, hp: 0, maxHp: 0, gold: 0, artifact: null };
    if (!cell._fromMicroCarve) {
      this.carveSubCircle(wx, wy, TILE * 0.62);
    }
    // Зламаний блок скидає лічильник простою — копка піску чи глини ніколи не вважається зависанням!
    p.lowMoveSec = 0;
    // Нормалізуємо XP за породу відносно тиру поточного рівня шахти, щоб на 12+ рівнях не сипалось 9 перків за 15с
    if (def) {
      const relTier = Math.max(0, Math.min(3, (cell.type || 1) - Math.max(1, st.mineLevel || 1)));
      const normXp = relTier === 0 ? 1.0 : (relTier === 1 ? 1.8 : (relTier === 2 ? 3.0 : 4.5));
      this.gainRunXp(fromSonic ? normXp * 0.25 : normXp);
    }
  },

  collectArtifact(marker, wx, wy) {
    const st = this.state;
    if (!st || !marker || marker.collected) return;
    marker.collected = true;
    const artDef = marker.artDef;
    if (!artDef) return;
    if (st.grid[marker.r] && st.grid[marker.r][marker.c]) {
      st.grid[marker.r][marker.c].artifact = null;
    }
    st.runArtifacts.push(artDef.id);
    const ax = wx !== undefined ? wx : (marker.c * TILE + TILE * 0.5);
    const ay = wy !== undefined ? wy : (marker.r * TILE + TILE * 0.5);
    this.spawnParticles(ax, ay, artDef.color || '#22d3ee', 26, 230, 5.2, 'spark');
    this.spawnParticles(ax, ay, '#ffffff', 10, 160, 4.0, 'spark');
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) {
      window.GameAudio.artifactFound();
    } else {
      this.beep(480, 0.22, 'triangle', 0.08, 420);
    }
    if (window.GameHaptics) window.GameHaptics.artifact();
    this.triggerImpact(7.5, 0.024, 0.55);
    const prevSaved = (window.AppState && window.AppState.save && Array.isArray(window.AppState.save.artifacts))
      ? window.AppState.save.artifacts.length
      : 0;
    const totalRelics = prevSaved + st.runArtifacts.length;
    const rem = totalRelics % 3;
    const isUk = !window.I18N || window.I18N.lang !== 'en';
    const label = rem === 0
      ? (isUk ? '+1 ЗЛИТОК (3/3)!' : '+1 INGOT (3/3)!')
      : (isUk ? `РЕЛІКВІЯ (${rem}/3 → ЗЛИТОК)` : `RELIC (${rem}/3 → INGOT)`);
    this.addFloater(ax, ay - 10, label, rem === 0 ? '#fb923c' : '#67e8f9', rem === 0 ? 16 : 14);
  },

  hasLineOfSight(x1, y1, x2, y2) {
    const st = this.state;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const subHp = st.subHp;
    const subCols = st.subCols;
    const subRows = st.subRows;
    const steps = Math.max(1, Math.ceil(dist / 10));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (subHp) {
        const sr = Math.floor(py / SUB_CELL);
        const sc = Math.floor(px / SUB_CELL);
        if (sr >= 0 && sr < subRows && sc >= 0 && sc < subCols && subHp[sr * subCols + sc] > 0) {
          return false;
        }
      } else {
        const r = Math.floor(py / TILE);
        const c = Math.floor(px / TILE);
        if (st.grid[r] && st.grid[r][c] && st.grid[r][c].type !== B_EMPTY) {
          return false;
        }
      }
    }
    return true;
  },

  // Відстань від точки (px, py) до відрізка (x1,y1)-(x2,y2) — щоб куля НІКОЛИ не перелітала жука впритул!
  pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  },

  getTotalPerkPower() {
    const p = this.state && this.state.player;
    if (!p || !p.perkPower) return 0;
    let sum = 0;
    for (const k in p.perkPower) sum += (p.perkPower[k] || 0);
    return sum;
  },

  pickAdaptiveEnemyType(aggressiveSurge = false) {
    const st = this.state;
    const p = st.player;
    const pk = p.perks || {};
    const progress = st.elapsed / Math.max(1, st.totalDuration);
    const totalPwr = this.getTotalPerkPower();

    // Базові ваги + адаптивне підсилення контр-жуків залежно від білда гравця
    const fireBuild = (pk.magma || 0) + (pk.flamethrower || 0) + (pk.overheat || 0);
    const cryoBuild = (pk.cryo || 0) + (pk.collapse || 0);
    const gunBuild  = (pk.ricochet || 0) + (pk.shrapnel || 0) + (pk.arc || 0) + (pk.rapid || 0);

    const weights = {
      rusher:   32,
      spitter:  14 + Math.round(progress * 12),
      armored:  (st.elapsed > 14 || gunBuild > 0 || aggressiveSurge ? 10 : 0) + gunBuild * 11 + Math.round(progress * 10),
      pyro:     (fireBuild > 0 ? 12 + fireBuild * 14 : (progress > 0.25 ? 6 : 0)),
      frost:    (cryoBuild > 0 ? 12 + cryoBuild * 14 : (progress > 0.30 ? 6 : 0)),
      brood:    (st.elapsed > 40 || totalPwr >= 4 || aggressiveSurge ? 5 + Math.round(totalPwr * 1.6) : 0),
      digger:   (st.elapsed > 28 || aggressiveSurge ? 9 + Math.round(progress * 14) : 0),
      kamikaze: (st.elapsed > 18 ? 11 + Math.round(progress * 14) : 0)
    };

    if (st.mutator && st.mutator.boostType && weights[st.mutator.boostType] !== undefined) {
      weights[st.mutator.boostType] += 28;
    }

    let sum = 0;
    for (const k in weights) sum += weights[k];
    let r = Math.random() * sum;
    for (const k in weights) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return 'rusher';
  },

  spawnMonster(aggressiveSurge = false, opts = {}) {
    const st = this.state;
    const p = st.player;
    const cols = st.totalCols;
    const rows = st.totalRows;

    let spawnX = opts.x;
    let spawnY = opts.y;
    if (spawnX === undefined || spawnY === undefined) {
      const halfW = (this.viewW || window.innerWidth || 420) * 0.5 + 54;
      const halfH = (this.viewH || window.innerHeight || 760) * 0.5 + 54;
      const viewLeft = st.camX - halfW;
      const viewRight = st.camX + halfW;
      const viewTop = st.camY - halfH;
      const viewBottom = st.camY + halfH;

      const offscreenCandidates = [];
      let farthestTile = null;
      if (st.distMap) {
        for (let r = 1; r < rows - 1; r++) {
          const wy = r * TILE + TILE * 0.5;
          for (let c = 1; c < cols - 1; c++) {
            const d = st.distMap[r * cols + c];
            if (d >= 5 && d <= 34) {
              const wx = c * TILE + TILE * 0.5;
              // Строго ЗА межами видимого екрана — жуки ніколи не виникають з повітря перед гравцем!
              if (wx < viewLeft || wx > viewRight || wy < viewTop || wy > viewBottom) {
                offscreenCandidates.push({ r, c, d });
              }
              if (!farthestTile || d > farthestTile.d) {
                farthestTile = { r, c, d };
              }
            }
          }
        }
      }

      const pickTile = offscreenCandidates.length > 0
        ? offscreenCandidates[Math.floor(Math.random() * offscreenCandidates.length)]
        : ((opts.boss || aggressiveSurge) && farthestTile && farthestTile.d >= 6 ? farthestTile : null);

      if (pickTile) {
        spawnX = pickTile.c * TILE + TILE * 0.5;
        spawnY = pickTile.r * TILE + TILE * 0.5;
        // Прив'язуємо до реальної порожньої 12px суб-клітинки всередині тайлу (включаючи краї 0..SUB-1)
        if (st.subHp) {
          const baseSr = pickTile.r * SUB;
          const baseSc = pickTile.c * SUB;
          let found = false;
          for (let dr = 1; dr < SUB - 1 && !found; dr++) {
            for (let dc = 1; dc < SUB - 1 && !found; dc++) {
              if (st.subHp[(baseSr + dr) * st.subCols + (baseSc + dc)] <= 0) {
                spawnX = (baseSc + dc + 0.5) * SUB_CELL;
                spawnY = (baseSr + dr + 0.5) * SUB_CELL;
                found = true;
              }
            }
          }
          for (let dr = 0; dr < SUB && !found; dr++) {
            for (let dc = 0; dc < SUB && !found; dc++) {
              if (st.subHp[(baseSr + dr) * st.subCols + (baseSc + dc)] <= 0) {
                spawnX = (baseSc + dc + 0.5) * SUB_CELL;
                spawnY = (baseSr + dr + 0.5) * SUB_CELL;
                found = true;
              }
            }
          }
        }
      } else if (opts.boss) {
        // Бос хвилі ніколи не губиться: з'являється за межею екрана на дистанції ~11 тайлів від гравця (і сам розчистить грот)
        const ang = (p.angle || Math.PI * 0.5) + Math.PI + (Math.random() - 0.5) * 1.1;
        spawnX = p.x + Math.cos(ang) * TILE * 11;
        spawnY = p.y + Math.sin(ang) * TILE * 11;
      } else {
        // Якщо гравець ще недалеко від старту — спавнимо зверху в шлюзі лише якщо шлюз уже за екраном і не далі 24м
        const bayX = Math.ceil(st.playCols / 2) * TILE + TILE * 0.5;
        const bayY = 1.5 * TILE;
        if (bayY < viewTop && p.y < (st.surfaceOffset + 24) * TILE) {
          spawnX = bayX;
          spawnY = bayY;
        } else {
          // Немає жодної точки за екраном — пропускаємо спавн замість появи посеред екрана або за 300м зверху!
          return;
        }
      }
    }

    const typeId = opts.type || this.pickAdaptiveEnemyType(aggressiveSurge);
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES.rusher;
    if (opts.boss) {
      // Гарантовано розчищаємо просторий грот під боса, щоб він ніколи не з'являвся й не застрягав у камені!
      spawnX = Math.max(TILE * 2.2, Math.min((cols - 2.2) * TILE, spawnX));
      spawnY = Math.max((st.surfaceOffset + 2.2) * TILE, Math.min((rows - 2.2) * TILE, spawnY));
      if (typeof this.carveSubCircle === 'function') {
        this.carveSubCircle(spawnX, spawnY, 58);
      }
      const br = Math.floor(spawnY / TILE);
      const bc = Math.floor(spawnX / TILE);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = br + dr, cc = bc + dc;
          if (rr > st.surfaceOffset && rr < rows - 1 && cc > 0 && cc < cols - 1) {
            if (st.grid[rr] && st.grid[rr][cc]) {
              st.grid[rr][cc].type = B_EMPTY;
              st.grid[rr][cc].hp = 0;
              st.grid[rr][cc].maxHp = 0;
            }
          }
        }
      }
    }
    const progress = st.elapsed / Math.max(1, st.totalDuration);
    // Без автоскейлінгу під прокачку гравця: покращення машини в Майстерні та Ангарі дають 100% чесну перевагу!
    const perkScale = 1 + this.getTotalPerkPower() * 0.09 + Math.max(0, progress - 0.35) * 0.55;
    const miniMult = opts.mini ? 0.55 : 1.0;
    const bossMult = opts.boss ? 3.4 : 1.0;
    const greedSpdMult = p.perks.greed_engine > 0 ? 1.20 : 1.0;

    const lvlMult = (st.enemyScale || 1) * (st.mutator ? (st.mutator.enemyHpMult || 1) : 1);
    const dmgLvlMult = st.enemyDmgScale || (1 + Math.max(0, (st.mineLevel || 1) - 1) * 0.14 + Math.pow(Math.max(0, (st.mineLevel || 1) - 1), 1.35) * 0.03);
    const isLv1 = (st.mineLevel || 1) === 1;
    const isNewbie = isLv1 && st.bestiarySave && (st.bestiarySave.runsCompleted || 0) < 2;
    const earlyHpMult = isLv1 ? (st.elapsed < 60 ? 0.68 : 0.82) : 1.0;
    const earlySpdMult = isLv1 ? (st.elapsed < 45 ? 0.82 : (st.elapsed < 100 ? 0.90 : 0.96)) : 1.0;
    const earlyDmgMult = isNewbie ? 0.55 : (isLv1 ? (st.elapsed < 75 ? 0.65 : 0.78) : 1.0);
    // Тонкі масові ройовики (-38% HP) для соковитого темпу, але важкі танки та боси лишаються міцними!
    const swarmHpMult = (!opts.boss && !def.heavy) ? 0.62 : 1.0;
    const baseHp = def.hp * swarmHpMult * (1 + progress * 1.15) * perkScale * miniMult * bossMult * lvlMult * earlyHpMult;
    const baseSpd = (def.speed + progress * 24 + (aggressiveSurge ? 28 : 0)) * (opts.mini ? 1.15 : (opts.boss ? 0.92 : 1.0)) * greedSpdMult * earlySpdMult;
    const baseDmg = def.dmg * (1 + progress * 0.45 + this.getTotalPerkPower() * 0.03) * (opts.mini ? 0.65 : (opts.boss ? 1.35 : 1.0)) * dmgLvlMult * earlyDmgMult;

    const BOSS_ROTATION = ['alpha', 'queen', 'cryo', 'magma', 'volt', 'titan'];
    const mineLvl = Math.max(1, st.mineLevel || 1);
    const resolvedBossKind = opts.boss ? (opts.bossKind || BOSS_ROTATION[(mineLvl - 1) % BOSS_ROTATION.length]) : null;
    const resolvedBossTier = opts.boss ? (Math.floor((mineLvl - 1) / BOSS_ROTATION.length) + 1) : 1;

    st.enemies.push({
      type: typeId,
      x: spawnX,
      y: spawnY,
      faceAngle: Math.atan2(p.y - spawnY, p.x - spawnX),
      _animSeed: Math.random() * 100,
      knockVx: 0,
      knockVy: 0,
      stunTimer: 0,
      cryoTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      r: opts.boss ? 28 : def.r * (opts.mini ? 0.72 : 1.0),
      hp: baseHp,
      maxHp: baseHp,
      speed: baseSpd,
      dmg: baseDmg,
      xp: opts.boss ? 18 : def.xp,
      heavy: !!def.heavy || !!opts.boss,
      boss: !!opts.boss,
      bossKind: resolvedBossKind,
      bossTier: resolvedBossTier,
      bossState: 'idle',
      bossTimer: 0,
      bossCd: Math.max(1.8, 3.0 - (resolvedBossTier - 1) * 0.35),
      bossAng: 0,
      ranged: !!def.ranged,
      canDig: !!def.canDig || resolvedBossKind === 'alpha',
      ambushBurrowTimer: opts.ambushBurrowTimer || 0,
      explodes: !!def.explodes,
      frontShield: !!def.frontShield || resolvedBossKind === 'titan',
      bulletResist: def.bulletResist || 0,
      fireResist: def.fireResist || 0,
      cryoWeak: def.cryoWeak || 0,
      fireWeak: def.fireWeak || 0,
      cryoImmune: !!def.cryoImmune || resolvedBossKind === 'cryo',
      stunResist: opts.boss ? 0.8 : (def.stunResist || 0),
      kbResist: opts.boss ? 0.85 : (def.kbResist || 0),
      splits: !!def.splits && !opts.mini,
      fill: def.fill,
      stroke: def.stroke,
      patrol: !!opts.patrol,
      burrowId: opts.burrowId !== undefined ? opts.burrowId : null,
      sealed: !!opts.sealed,
      homeX: opts.homeX || spawnX,
      homeY: opts.homeY || spawnY,
      patrolAng: Math.random() * Math.PI * 2,
      patrolCd: 1 + Math.random() * 2,
      spitCd: 1.2 + Math.random() * 1.2,
      spitTelegraph: 0,
      lungeCd: 1.6 + Math.random() * 1.4,
      lungeTimer: 0,
      hazardCd: 0.4 + Math.random() * 0.4,
      eggCd: 3.5 + Math.random() * 2.0,
      ramState: 'idle',
      ramTimer: 0,
      ramCd: 3.2 + Math.random() * 1.5,
      ramAng: 0,
      digCd: 0,
      flash: 0,
      atkCd: 0
    });
  },

  showEventBanner(text, color = '#fbbf24') {
    if (!this.state) return;
    this.state.eventBanner = { text, color, life: 3.6, maxLife: 3.6 };
  },

  detonateKamikaze(e) {
    if (!e || e.detonated) return;
    e.detonated = true;
    const st = this.state;
    const p = st.player;
    const blastR = 76;
    st.rings.push({ x: e.x, y: e.y, r: 8, maxR: blastR, color: '#f97316', life: 0.34, maxLife: 0.34, width: 7 });
    this.addScorchDecal(e.x, e.y, blastR * 0.58, '#090706', 0.68);
    this.triggerShockwave(e.x, e.y, 1.0);
    this.spawnParticles(e.x, e.y, '#fb923c', 22, 230, 5, 'spark');
    this.spawnParticles(e.x, e.y, '#57534e', 8, 90, 8, 'smoke');
    this.triggerImpact(9, 0.024, 0.7);
    if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.explosion(1.1);
    else this.beep(95, 0.22, 'sawtooth', 0.08, -60);
    if (window.GameHaptics) window.GameHaptics.explosion();

    // Вибух у дусі Broforce: розносить породу навколо (може випадково вскрити сусідню нору!)
    const r0 = Math.max(1, Math.floor((e.y - blastR) / TILE));
    const r1 = Math.min(st.totalRows - 2, Math.floor((e.y + blastR) / TILE));
    const c0 = Math.max(1, Math.floor((e.x - blastR) / TILE));
    const c1 = Math.min(st.totalCols - 2, Math.floor((e.x + blastR) / TILE));
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const cell = st.grid[rr][cc];
        if (!cell || cell.type === B_EMPTY || cell.type === B_WALL) continue;
        const bx = cc * TILE + TILE / 2, by = rr * TILE + TILE / 2;
        if (Math.hypot(bx - e.x, by - e.y) <= blastR * 0.92) {
          this.onBlockBroken(rr, cc, cell, true);
        }
      }
    }

    // Урон гравцю, якщо він у радіусі вибуху
    if (Math.hypot(p.x - e.x, p.y - e.y) <= blastR + p.radius * 0.6 && p.invuln <= 0) {
      if (!this.absorbAegisHit()) {
        if (this.onPlayerHullHit(e.dmg, e.x, e.y, { invuln: 0.6, heavy: true, floaterColor: '#fb923c', sparkColor: '#fb923c' })) return;
      }
    }
    // Урон сусіднім жукам (можна підривати камікадзе в натовпі!)
    for (const o of st.enemies) {
      if (o === e || o.hp <= 0) continue;
      if (Math.hypot(o.x - e.x, o.y - e.y) <= blastR) {
        this.damageEnemy(o, e.dmg * 1.4, { isExplosion: true, isFire: true });
      }
    }
  },

  spawnExtractionPod() {
    const st = this.state;
    const p = st.player;
    const pRow = Math.floor(p.y / TILE);
    const pCol = Math.floor(p.x / TILE);
    // Капсула падає ВИЩЕ або збоку від гравця (12..18 блоків), щоб довелося пробиватися назад через рой!
    let targetR = Math.max(st.surfaceOffset + 4, pRow - (12 + Math.floor(Math.random() * 6)));
    if (Math.abs(targetR - pRow) < 8) {
      targetR = Math.min(st.totalRows - 5, pRow + 13);
    }
    const side = pCol > st.playCols / 2 ? -1 : 1;
    const targetC = Math.max(3, Math.min(st.totalCols - 4, pCol + side * (5 + Math.floor(Math.random() * 6))));

    // Розчищаємо посадковий майданчик під капсулу плавним круглим кратером
    for (let rr = targetR - 1; rr <= targetR + 1; rr++) {
      for (let cc = targetC - 1; cc <= targetC + 1; cc++) {
        if (rr > st.surfaceOffset && rr < st.totalRows - 1 && cc > 0 && cc < st.totalCols - 1) {
          st.grid[rr][cc] = { type: B_EMPTY, hp: 0, maxHp: 0, gold: 0, artifact: null };
        }
      }
    }
    st.extraction = {
      r: targetR,
      c: targetC,
      x: targetC * TILE + TILE / 2,
      y: targetR * TILE + TILE / 2,
      radius: 64,
      holdSec: 0,
      holdNeed: 4.0
    };
    this.carveSubCircle(st.extraction.x, st.extraction.y, 74);
    st.shake = Math.max(st.shake, 11);
    this.beep(520, 0.28, 'triangle', 0.08, 320);
    this.showEventBanner(window.I18N.t('event.extraction'), '#34d399');
  },

  checkTimedWaves() {
    const st = this.state;
    const total = Math.max(120, st.totalDuration || 180);
    const ratio = st.elapsed / total;
    // 22% — Набіг зграї
    if (st.waveIndex < 1 && ratio >= 0.22) {
      st.waveIndex = 1;
      this.showEventBanner(window.I18N.t('event.wave1'), '#f97316');
      st.shake = Math.max(st.shake, 7);
      this.beep(180, 0.25, 'sawtooth', 0.07, -80);
      for (let i = 0; i < 6; i++) this.spawnMonster(true, { type: i % 2 === 0 ? 'kamikaze' : 'rusher' });
    }
    // 46% — Штурм Копачів + Міні-Бос
    if (st.waveIndex < 2 && ratio >= 0.46) {
      st.waveIndex = 2;
      this.showEventBanner(window.I18N.t('event.wave2'), '#facc15');
      st.shake = Math.max(st.shake, 9);
      this.beep(140, 0.30, 'sawtooth', 0.08, -60);
      for (let i = 0; i < 3; i++) this.spawnMonster(true, { type: 'digger' });
      this.spawnMonster(true, {
        type: 'digger',
        boss: true
      });
    }
    // 70% — Пробудження нір
    if (st.waveIndex < 3 && ratio >= 0.70) {
      st.waveIndex = 3;
      st.hiveFrenzy = true;
      this.showEventBanner(window.I18N.t('event.wave3'), '#c084fc');
      st.shake = Math.max(st.shake, 9);
      for (let i = 0; i < 4; i++) this.spawnMonster(true, { type: i === 0 ? 'brood' : 'spitter' });
    }
    // 88% — Королева рою (фінальний бос!)
    if (st.waveIndex < 4 && ratio >= 0.88) {
      st.waveIndex = 4;
      this.showEventBanner(window.I18N.t('event.wave4'), '#e879f9');
      st.shake = Math.max(st.shake, 11);
      this.spawnMonster(true, { type: 'brood', boss: true });
      for (let i = 0; i < 4; i++) this.spawnMonster(true, { type: i % 2 === 0 ? 'kamikaze' : 'digger' });
    }
    // За 40 сек до фінішу — скидання Капсули Евакуації!
    if (!st.extraction && st.timeRemaining <= 40) {
      this.spawnExtractionPod();
    }
  },

  clampToMineBounds(entity, radius = 16) {
    const st = this.state;
    if (!st) return;
    const minX = TILE + radius;
    const maxX = (st.totalCols - 1) * TILE - radius;
    const minY = TILE * 1.45 + radius; // нижче закритих броневоріт стартового шлюзу
    const maxY = (st.totalRows - 1) * TILE - radius;

    if (entity.x < minX) entity.x = minX;
    else if (entity.x > maxX) entity.x = maxX;
    if (entity.y < minY) entity.y = minY;
    else if (entity.y > maxY) entity.y = maxY;

    // У межах стартового шлюзу (над рівнем поверхні) жорстко тримаємо в стінках шлюзу
    const surfY = st.surfaceOffset * TILE;
    if (entity.y < surfY - radius * 0.25) {
      const centerCol = Math.ceil(st.playCols / 2);
      const bayMinX = (centerCol - 3) * TILE + radius;
      const bayMaxX = (centerCol + 4) * TILE - radius;
      if (entity.x < bayMinX) entity.x = bayMinX;
      else if (entity.x > bayMaxX) entity.x = bayMaxX;
    }
  },

  resolveSolidBlocks(entity, radius, crushNubs = false) {
    const st = this.state;
    const subHp = st.subHp;
    const subCols = st.subCols;
    const subRows = st.subRows;
    let hitWall = false;

    // 2 стабільні ітерації одночасного виштовхування (без каскадного "ескалатора вниз" по рядках!)
    for (let iter = 0; iter < 2; iter++) {
      const minSr = Math.max(0, Math.floor((entity.y - radius - 2) / SUB_CELL));
      const maxSr = Math.min(subRows - 1, Math.floor((entity.y + radius + 2) / SUB_CELL));
      const minSc = Math.max(0, Math.floor((entity.x - radius - 2) / SUB_CELL));
      const maxSc = Math.min(subCols - 1, Math.floor((entity.x + radius + 2) / SUB_CELL));

      let sumX = 0, sumY = 0;
      let maxPen = 0;
      let count = 0;

      for (let sr = minSr; sr <= maxSr; sr++) {
        const rowOff = sr * subCols;
        const y0 = sr * SUB_CELL;
        const y1 = y0 + SUB_CELL;
        for (let sc = minSc; sc <= maxSc; sc++) {
          const hp = subHp[rowOff + sc];
          if (hp === 0) continue;
          const x0 = sc * SUB_CELL;
          const rx = Math.max(x0, Math.min(entity.x, x0 + SUB_CELL));
          const ry = Math.max(y0, Math.min(entity.y, y1));
          const dx = entity.x - rx;
          const dy = entity.y - ry;
          const distSq = dx * dx + dy * dy;
          if (distSq < radius * radius) {
            // Лише Жук-Копач (crushNubs=true) може збивати дрібні крихти породи
            if (crushNubs && hp > 0 && sr > st.surfaceOffset * SUB && sr < subRows - SUB - 1 && sc > SUB && sc < subCols - SUB - 1) {
              let emptyN = 0;
              if (subHp[rowOff + sc - 1] === 0) emptyN++;
              if (subHp[rowOff + sc + 1] === 0) emptyN++;
              if (subHp[rowOff - subCols + sc] === 0) emptyN++;
              if (subHp[rowOff + subCols + sc] === 0) emptyN++;
              if (emptyN >= 2) {
                subHp[rowOff + sc] = 0;
                this.stampChunkCarve(x0 + SUB_CELL * 0.5, y0 + SUB_CELL * 0.5, 13.5);
                continue;
              }
            }
            hitWall = true;

            // Відфільтровуємо внутрішні грані: якщо сусід у напрямку виштовхування теж твердий, не штовхаємо вглиб породи!
            let nx = 0, ny = 0;
            let overlap = 0;
            if (distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              nx = dx / dist;
              ny = dy / dist;
              overlap = radius - dist;
            } else {
              // Центр сутності опинився всередині клітинки — шукаємо найближчий порожній напрям
              const cx = x0 + SUB_CELL * 0.5;
              const cy = y0 + SUB_CELL * 0.5;
              const odx = entity.x - cx;
              const ody = entity.y - cy;
              const od = Math.hypot(odx, ody) || 1;
              nx = odx / od;
              ny = ody / od;
              overlap = radius;
            }

            if (nx > 0.25 && sc + 1 < subCols && subHp[rowOff + sc + 1] !== 0) nx = 0;
            else if (nx < -0.25 && sc - 1 >= 0 && subHp[rowOff + sc - 1] !== 0) nx = 0;
            if (ny > 0.25 && sr + 1 < subRows && subHp[rowOff + subCols + sc] !== 0) ny = 0;
            else if (ny < -0.25 && sr - 1 >= 0 && subHp[rowOff - subCols + sc] !== 0) ny = 0;

            const nLen = Math.hypot(nx, ny);
            if (nLen < 0.01) continue;
            nx /= nLen;
            ny /= nLen;

            sumX += nx * overlap;
            sumY += ny * overlap;
            if (overlap > maxPen) maxPen = overlap;
            count++;
          }
        }
      }

      if (count === 0) break;
      const sumLen = Math.hypot(sumX, sumY);
      if (sumLen < 0.001) break;
      // Зсуваємо рівно на максимальну глибину проникнення уздовж сумарної нормалі (ніколи не телепортує!)
      const push = Math.min(maxPen, radius * 0.9);
      entity.x += (sumX / sumLen) * push;
      entity.y += (sumY / sumLen) * push;
    }
    return hitWall;
  },

  update(dt) {
    if (!this.active || !this.state) return;
    if (this.paused) {
      if (window.GameAudio) window.GameAudio.stopDrillLoop();
      return;
    }
    const st = this.state;
    const p = st.player;

    // Кінематографічний виїзд бура крізь броневорота стартового шлюзу (1.7 сек)
    if (st.introTime < st.introDur) {
      st.introTime += dt;
      st.elapsed += dt;
      const t = st.introTime;
      const smooth = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

      if (t < 0.50) {
        st.doorOpen = smooth(t / 0.50);
        if (Math.random() < 0.35) {
          this.spawnParticles(p.x - 24, 0.9 * TILE, '#cbd5e1', 1, 55, 4, 'smoke');
          this.spawnParticles(p.x + 24, 0.9 * TILE, '#cbd5e1', 1, 55, 4, 'smoke');
        }
      } else if (t < 1.22) {
        st.doorOpen = 1;
      } else {
        st.doorOpen = 1 - smooth((t - 1.22) / 0.45);
        if (!st.introSlamDone && st.doorOpen < 0.08) {
          st.introSlamDone = true;
          st.shake = 5;
          if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.doorSlam();
          else this.beep(75, 0.16, 'sawtooth', 0.06, -30);
        }
      }

      // Виїзд бура по центральних рейках із воріт у камеру
      const driveP = smooth((t - 0.25) / 1.0);
      p.y = st.introStartY + (st.introTargetY - st.introStartY) * driveP;
      p.angle = Math.PI / 2;
      p.turretAngle = Math.PI / 2;
      p.spinPhase += dt * 24;

      if (driveP > 0.05 && driveP < 0.95 && Math.random() < 0.45) {
        this.spawnParticles(p.x + (Math.random() - 0.5) * 14, p.y - 20, '#fb923c', 1, 55, 2.8);
      }

      // Плавна камера на шлюз + оновлення частинок
      st.camX += (p.x - st.camX) * Math.min(1, dt * 8);
      st.camY += (Math.max(st.surfaceOffset * TILE * 0.52, p.y) - st.camY) * Math.min(1, dt * 8);
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 25);
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      if (window.AppUI && typeof window.AppUI.syncMineHUD === 'function') {
        window.AppUI.syncMineHUD(st, false);
      }
      return;
    }

    st.elapsed += dt;
    st.timeRemaining -= dt;
    this.checkTimedWaves();

    // Динамічний бонус часу за зачистку нір та знищення босів (+15с, до +90с за спуск)
    if ((st.runBurrows || 0) > (st._timeBurrows || 0)) {
      const gained = st.runBurrows - (st._timeBurrows || 0);
      st._timeBurrows = st.runBurrows;
      this.addBonusTime(gained * 15, `НОРУ ЗАЧИЩЕНО! +${gained * 15}с`, `BURROW CLEARED! +${gained * 15}s`, false);
    }
    if ((st.runBosses || 0) > (st._timeBosses || 0)) {
      const gained = st.runBosses - (st._timeBosses || 0);
      st._timeBosses = st.runBosses;
      this.addBonusTime(gained * 15, `БОСА ЗНИЩЕНО! +${gained * 15}с`, `BOSS SLAIN! +${gained * 15}s`, false);
    }
    // Одноразовий овертайм «Штурм Ядра +35с», якщо гравець уже б'ється біля Ядра Глубини на останніх секундах
    if (st.coreCrystal && !st.coreCrystal.broken && !st.coreOvertimeUsed && st.timeRemaining > 0 && st.timeRemaining <= 20) {
      if (Math.hypot(p.x - st.coreCrystal.x, p.y - st.coreCrystal.y) <= 440) {
        st.coreOvertimeUsed = true;
        this.addBonusTime(35, 'ШТУРМ ЯДРА! +35с', 'CORE ASSAULT! +35s', true);
      }
    }

    if (st.eventBanner) {
      st.eventBanner.life -= dt;
      if (st.eventBanner.life <= 0) st.eventBanner = null;
    }

    // Капсула Евакуації: треба заїхати в зону й утриматися 4 секунди!
    if (st.extraction) {
      const ext = st.extraction;
      if (Math.hypot(p.x - ext.x, p.y - ext.y) <= ext.radius) {
        ext.holdSec += dt;
        if (ext.holdSec >= ext.holdNeed) {
          const extMult = window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1;
          const extGold = Math.round(45 * extMult);
          st.runGold += extGold;
          if (st.goldStats) st.goldStats.extraction += extGold;
          this.beep(660, 0.3, 'triangle', 0.09, 360);
          this.finishRun(true);
          return;
        }
      } else {
        ext.holdSec = Math.max(0, ext.holdSec - dt * 0.5);
      }
    }

    if (st.timeRemaining <= 0) {
      st.timeRemaining = 0;
      // Якщо капсула вже впала, але гравець не встиг евакуюватися — поразка (втрата 50% золота)
      this.finishRun(!st.extraction);
      return;
    }

    st.bfsTimer -= dt;
    if (st.bfsTimer <= 0) {
      st.bfsTimer = 0.18;
      this.computeTunnelBFS();
    }

    let ix = 0, iy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

    let throttle = 1;
    if (this.pointer.active && this.pointer.mag > 0.12) {
      ix = this.pointer.dx;
      iy = this.pointer.dy;
      throttle = 0.45 + 0.55 * this.pointer.mag;
    }

    const hasInput = ix !== 0 || iy !== 0;
    if (hasInput) {
      const targetAngle = Math.atan2(iy, ix);
      let diff = targetAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Плавний, але чіткий розворот без маятникового перельоту (0 болтанки)
      const maxStep = 8.5 * dt;
      const smoothStep = diff * Math.min(1, dt * 15);
      if (Math.abs(diff) <= 0.005) {
        p.angle = targetAngle;
      } else {
        p.angle += Math.max(-maxStep, Math.min(maxStep, smoothStep));
      }
    }

    if (p.boostCd > 0) p.boostCd = Math.max(0, p.boostCd - dt);
    if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.chillTimer > 0) p.chillTimer = Math.max(0, p.chillTimer - dt);
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 26);
    if (p.turretRecoil > 0) p.turretRecoil = Math.max(0, p.turretRecoil - dt * 10);
    if (p.hpHitTimer > 0) p.hpHitTimer = Math.max(0, p.hpHitTimer - dt);
    if (p.perkPromptCd > 0) {
      p.perkPromptCd = Math.max(0, p.perkPromptCd - dt);
      if (p.perkPromptCd <= 0 && p.xp >= p.xpNeed && !this.paused) {
        this.gainRunXp(0);
      }
    }
    if (p.hitKickX || p.hitKickY) {
      const kickDecay = Math.exp(-22 * dt);
      p.hitKickX = Math.abs(p.hitKickX) < 0.08 ? 0 : p.hitKickX * kickDecay;
      p.hitKickY = Math.abs(p.hitKickY) < 0.08 ? 0 : p.hitKickY * kickDecay;
    }
    if (p.hpTrail === undefined || p.hpTrail < p.hp) {
      p.hpTrail = p.hp;
    } else if (p.hpTrailHold > 0) {
      p.hpTrailHold = Math.max(0, p.hpTrailHold - dt);
    } else if (p.hpTrail > p.hp) {
      p.hpTrail = Math.max(p.hp, p.hpTrail - Math.max(p.maxHp * 0.45, (p.hpTrail - p.hp) * 3.8) * dt);
    }

    // Дим та іскри з пошкодженого корпусу (нижче 55% HP — дим, нижче 30% HP — густий дим + іскри)
    const hullRatio = p.hp / Math.max(1, p.maxHp);
    if (hullRatio < 0.55 && p.hp > 0) {
      const isCritHull = hullRatio < 0.30;
      p.dmgSmokeCd = (p.dmgSmokeCd || 0) - dt;
      if (p.dmgSmokeCd <= 0) {
        p.dmgSmokeCd = isCritHull ? (0.09 + Math.random() * 0.05) : (0.20 + Math.random() * 0.10);
        const engX = p.x - Math.cos(p.angle) * 14 + (Math.random() - 0.5) * 10;
        const engY = p.y - Math.sin(p.angle) * 14 + (Math.random() - 0.5) * 10;
        this.spawnParticles(engX, engY, isCritHull ? '#292524' : '#57534e', 1, isCritHull ? 48 : 34, isCritHull ? 7.2 : 5.4, 'smoke');
      }
      p.dmgSparkCd = (p.dmgSparkCd || 0) - dt;
      if (p.dmgSparkCd <= 0) {
        p.dmgSparkCd = isCritHull ? (0.22 + Math.random() * 0.18) : (0.75 + Math.random() * 0.45);
        const spX = p.x + (Math.random() - 0.5) * 18;
        const spY = p.y + (Math.random() - 0.5) * 18;
        this.spawnParticles(spX, spY, isCritHull ? '#fb923c' : '#fde047', isCritHull ? 3 : 2, 125, 2.8, 'spark');
      }
    }

    const isBoosting = p.boostTimer > 0;
    const chillMult = (p.chillTimer > 0 && !isBoosting) ? 0.65 : 1.0;
    const speedSurgeMult = (p.speedSurgeTimer || 0) > 0 ? 1.25 : 1.0;
    const drillDragMult = p.drillSlowMult !== undefined ? p.drillSlowMult : 1.0;
    const targetSpeed = isBoosting
      ? p.moveSpeedPx * 1.85 * drillDragMult
      : (hasInput ? p.moveSpeedPx * throttle * chillMult * speedSurgeMult * drillDragMult : 0);
    const targetVx = Math.cos(p.angle) * targetSpeed;
    const targetVy = Math.sin(p.angle) * targetSpeed;
    const accelRate = isBoosting ? 18 : (hasInput ? 13.5 : 12.0);
    const velAlpha = 1 - Math.exp(-accelRate * dt);
    p.vx += (targetVx - p.vx) * velAlpha;
    p.vy += (targetVy - p.vy) * velAlpha;

    if (isBoosting && Math.random() < 0.8) {
      this.spawnParticles(p.x - Math.cos(p.angle) * 20, p.y - Math.sin(p.angle) * 20, p.perks.phase_dash > 0 ? '#22d3ee' : '#fb923c', 2, 135, 3.8, 'spark');
      this.spawnParticles(p.x - Math.cos(p.angle) * 24, p.y - Math.sin(p.angle) * 24, '#78716c', 1, 55, 6.5, 'smoke');
    }

    const bodyRadius = Math.min(25, p.radius * 1.18 * (1 + (p.sizeScale - 1) * 0.22));
    // Підкрокова фізика (sub-stepping): навіть на максимальному ривку бур ніколи не пролетить крізь стіну!
    const moveDist = Math.hypot(p.vx * dt, p.vy * dt);
    const steps = Math.min(4, Math.max(1, Math.ceil(moveDist / (SUB_CELL * 0.55))));
    const stepDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      const prevPX = p.x;
      const prevPY = p.y;
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      this.clampToMineBounds(p, bodyRadius);
      this.resolveSolidBlocks(p, bodyRadius);
      this.clampToMineBounds(p, bodyRadius);
      // Страховка: якщо центр бура опинився всередині твердої 12px породи — відкат у попередню безпечну точку!
      if (st.subHp) {
        const psr = Math.floor(p.y / SUB_CELL);
        const psc = Math.floor(p.x / SUB_CELL);
        if (psr >= 0 && psr < st.subRows && psc >= 0 && psc < st.subCols && st.subHp[psr * st.subCols + psc] !== 0) {
          p.x = prevPX;
          p.y = prevPY;
          break;
        }
      }
    }

    p.drillingBlock = null;
    p.laserCutActive = false;
    let drillingHardRock = false;
    let stallingHardRock = false;
    let hitRelTier = 0;

    if (hasInput || isBoosting) {
      const tipDist = bodyRadius + (p.rigId === 'laser' ? 28 : 8) + (p.sizeScale - 1) * 8;
      const tipX = p.x + Math.cos(p.angle) * tipDist;
      const tipY = p.y + Math.sin(p.angle) * tipDist;
      const isTwin = p.drillCount >= 2;
      const carveR = (isTwin ? 34 : (p.rigId === 'seismo' ? 38 : 33)) * (1 + (p.sizeScale - 1) * 0.16);
      const perpX = -Math.sin(p.angle) * 22;
      const perpY = Math.cos(p.angle) * 22;
      const boundR = isTwin ? carveR + 24 : carveR;

      const overdriveMult = p.perks.overdrive > 0
        ? 1 + Math.min(1, p.continuousDrillSec / 2.5) * (0.25 * p.perks.overdrive)
        : 1;
      const rigDrillBonus = p.rigId === 'cryo' ? 1.20 : (p.rigId === 'pyro' ? 1.0 + (p.heat || 0) * 0.25 : (p.rigId === 'seismo' ? 1.15 : 1.0));
      const odDrill = (p.overdriveBurstTimer || 0) > 0 ? 1.35 : 1;
      const surgeDrill = (p.speedSurgeTimer || 0) > 0 ? 1.25 : 1;
      const dps = p.baseDrillDps * overdriveMult * rigDrillBonus * (isBoosting ? 2.2 : 1) * this.getBerserkMult() * odDrill * surgeDrill;

      const subHp = st.subHp;
      const subCols = st.subCols;
      const subRows = st.subRows;
      const subFrac = st.subHpFrac || 0.28;
      const baseTier = st.baseTier || 1;
      const minSr = Math.max(st.surfaceOffset * SUB, Math.floor((tipY - boundR) / SUB_CELL));
      const maxSr = Math.min(subRows - SUB - 1, Math.floor((tipY + boundR) / SUB_CELL));
      const minSc = Math.max(SUB, Math.floor((tipX - boundR) / SUB_CELL));
      const maxSc = Math.min(subCols - SUB - 1, Math.floor((tipX + boundR) / SUB_CELL));

      let hitAnyRock = false;
      let hitSolidRock = false;
      let solidHits = 0;
      let sumRatedSubHp = 0;
      let maxHitType = baseTier;
      let hitChipColor = '#d8b47c';
      let dmgStep = dps * dt * (p.perks.drill_vortex > 0 ? (1 + 0.18 + this.getPerkPower('drill_vortex') * 0.12) : 1);

      for (let sr = minSr; sr <= maxSr; sr++) {
        const rowOff = sr * subCols;
        const wy = (sr + 0.5) * SUB_CELL;
        for (let sc = minSc; sc <= maxSc; sc++) {
          const idx = rowOff + sc;
          const hp = subHp[idx];
          if (hp <= 0) continue; // 0 = порожньо, -1 = стіна шахти
          const wx = (sc + 0.5) * SUB_CELL;
          let dist;
          if (isTwin) {
            const dL = Math.hypot(wx - (tipX + perpX), wy - (tipY + perpY));
            const dR = Math.hypot(wx - (tipX - perpX), wy - (tipY - perpY));
            dist = Math.min(dL, dR);
          } else {
            dist = Math.hypot(wx - tipX, wy - tipY);
          }
          if (dist > carveR) continue;

          hitAnyRock = true;
          hitSolidRock = true;
          solidHits++;
          const mr = Math.floor(sr / SUB);
          const mc = Math.floor(sc / SUB);
          const macroCell = st.grid[mr] && st.grid[mr][mc];
          if (!p.drillingBlock) p.drillingBlock = { r: mr, c: mc };
          if (macroCell && macroCell.type > 0 && macroCell.type !== B_WALL) {
            if (macroCell.type > maxHitType) maxHitType = macroCell.type;
            sumRatedSubHp += Math.max(2, (macroCell.maxHp || 10) * subFrac);
            if (BLOCK_DEFS[macroCell.type]) hitChipColor = BLOCK_DEFS[macroCell.type].chip;
          } else {
            sumRatedSubHp += Math.max(2, hp);
          }

          // Центр свердла гризе трохи швидше, ніж краї, створюючи плавну форму тунелю
          const falloff = 1.15 - 0.35 * (dist / carveR);
          const newHp = hp - dmgStep * falloff;
          if (newHp <= 0) {
            subHp[idx] = 0;
            this.stampChunkCarve(wx, wy, 13.5);
            if (macroCell && macroCell.type !== B_EMPTY && macroCell.type !== B_WALL) {
              macroCell.carvedCount = (macroCell.carvedCount || 0) + 1;
              if (macroCell.carvedCount >= 11) {
                macroCell._fromMicroCarve = true;
                this.onBlockBroken(mr, mc, macroCell);
              }
            }
          } else {
            subHp[idx] = newHp;
          }
        }
      }

      // Фізичний опір породи: у готовому тунелі 100% швидкості, а при копанні швидкість відчутно падає залежно від шару (t0..t3) та DPS бура!
      if (hitSolidRock && solidHits > 0) {
        hitRelTier = Math.max(0, Math.min(4, maxHitType - baseTier));
        const avgSubHp = sumRatedSubHp / solidHits;
        const breakSec = avgSubHp / Math.max(1, dps * 1.15);
        const tierCaps = [0.72, 0.59, 0.45, 0.35, 0.29];
        const dynMult = 1 / (1 + breakSec * 1.85);
        let targetDrag = Math.max(0.24, Math.min(tierCaps[hitRelTier], dynMult));
        if (isBoosting) targetDrag = Math.max(0.68, targetDrag + (1 - targetDrag) * 0.58);
        const dragAlpha = 1 - Math.exp(-15 * dt);
        p.drillSlowMult = (p.drillSlowMult !== undefined ? p.drillSlowMult : 1) + (targetDrag - (p.drillSlowMult !== undefined ? p.drillSlowMult : 1)) * dragAlpha;
        drillingHardRock = hitRelTier >= 2 || breakSec > 0.55;
        stallingHardRock = hitRelTier >= 2 && breakSec > 0.90;
      } else {
        const recAlpha = 1 - Math.exp(-8.5 * dt);
        p.drillSlowMult = (p.drillSlowMult !== undefined ? p.drillSlowMult : 1) + (1 - (p.drillSlowMult !== undefined ? p.drillSlowMult : 1)) * recAlpha;
      }

      if (p.rigId === 'laser' && hitAnyRock) {
        p.laserCutActive = true;
        if (Math.random() < 0.55) {
          this.spawnParticles(tipX, tipY, '#fb7185', 2, 130, 3.2, 'spark');
        }
      }

      // Tesla-Mole: drilling charges a radial EMP shockwave every 2.4s!
      if (p.rigId === 'tesla' && hitAnyRock) {
        p.teslaCharge = (p.teslaCharge || 0) + dt;
        if (p.teslaCharge >= 2.4) {
          p.teslaCharge = 0;
          const empR = 122;
          this.carveSubCircle(p.x, p.y, 46);
          st.rings.push({ x: p.x, y: p.y, r: 12, maxR: empR, color: '#22d3ee', life: 0.32, maxLife: 0.32, width: 4.5 });
          this.spawnParticles(p.x, p.y, '#22d3ee', 16, 190, 3.8, 'spark');
          if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.aegis();
          for (const e of st.enemies) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= empR) {
              this.damageEnemy(e, p.baseTurretDmg * 1.15, { isArc: true, stun: 0.9 });
              st.arcs.push({ x1: p.x, y1: p.y, x2: e.x, y2: e.y, life: 0.22, maxLife: 0.22 });
            }
          }
        }
      }

      // Видобуток золотих та янтарних жил при бурінні або проїзді корпусом по викопаній жилі!
      let hitOreVein = false;
      if (st.veins && st.veins.length > 0) {
        const harvestBonusR = p.rigId === 'harvester' ? 38 : 0;
        for (let i = 0; i < st.veins.length; i++) {
          const v = st.veins[i];
          if (v.collected) continue;
          const vdTip = Math.hypot(v.x - tipX, v.y - tipY);
          const vdBody = Math.hypot(v.x - p.x, v.y - p.y);
          const touchedTip = vdTip <= boundR + v.r * 0.85 + harvestBonusR;
          const touchedBody = vdBody <= bodyRadius + v.r * 0.95 + harvestBonusR;
          if (touchedTip || touchedBody) {
            hitAnyRock = true;
            hitOreVein = true;
            const vSc = Math.max(0, Math.min(subCols - 1, Math.floor(v.x / SUB_CELL)));
            const vSr = Math.max(0, Math.min(subRows - 1, Math.floor(v.y / SUB_CELL)));
            const exposed = subHp[vSr * subCols + vSc] <= 0;
            // Якщо жила вже викопана або бур проїхав прямо по ній — збираємо одразу!
            if (exposed || touchedBody) {
              v.hp = 0;
            } else {
              v.hp -= dps * dt * 2.6;
              v.flash = 0.14;
              if (Math.random() < 0.82) {
                this.spawnParticles(v.x, v.y, v.type === 'amber' ? '#fb923c' : '#fde047', 3, 145, 3.6, 'spark');
              }
            }
            if (v.hp <= 0) {
              v.collected = true;
              st.runVeins = (st.runVeins || 0) + 1;
              const radarBonus = (st.radarLvl || 0) >= 3 ? 1.15 : 1;
              const harvesterGold = p.rigId === 'harvester' ? 1.15 : 1;
              const earned = Math.max(2, Math.round(v.gold * this.getComboMult() * this.getGoldMult() * radarBonus * harvesterGold));
              st.runGold += earned;
              if (st.goldStats) st.goldStats.veins += earned;
              this.addMomentum(v.type === 'amber' ? 28 : 16);
              this.carveSubCircle(v.x, v.y, v.r + 12);
              const nugCount = v.type === 'amber' ? 6 : (4 + Math.floor(Math.random() * 3));
              this.spawnGoldNuggets(v.x, v.y, nugCount, v.type === 'amber');
              this.spawnParticles(v.x, v.y, v.type === 'amber' ? '#fb923c' : '#fde047', 24, 195, 4.5, 'spark');
              this.spawnParticles(v.x, v.y, hitChipColor, 6, 135, 3.8, 'shard');
              if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.veinBreak(v.type === 'amber');
              else this.beep(v.type === 'amber' ? 520 : 420, 0.14, 'triangle', 0.065, 220);
              if (window.GameHaptics) window.GameHaptics.veinBreak(v.type === 'amber');
              this.triggerImpact(v.type === 'amber' ? 5.8 : 3.8, v.type === 'amber' ? 0.018 : 0, 0.35);
              this.addFloater(v.x, v.y - 10, window.I18N.t('float.gold', { val: earned }), v.type === 'amber' ? '#fdba74' : '#fde047', v.type === 'amber' ? 16 : 14);
              this.gainRunXp(v.type === 'amber' ? 8 : 4);
            }
          }
        }
      }

      if (hitAnyRock) {
        p.continuousDrillSec = Math.min(4, p.continuousDrillSec + dt);
        p.spinPhase += dt * (isBoosting ? 56 : (drillingHardRock ? 30 : 38));
        const drillHardness = drillingHardRock ? 3 : (hitRelTier >= 1 ? 2 : 1);
        if (window.GameHaptics) window.GameHaptics.drillTick(drillHardness);
        // Відчутний мікро-шейк камери при контакті бура з породою й особливо з твердою породою/рудою
        const drillShake = hitOreVein
          ? 1.9
          : (isBoosting ? 1.75 : (drillHardness >= 3 ? 1.55 : (drillHardness >= 2 ? 1.05 : 0.65)));
        st.shake = Math.max(st.shake, drillShake);
        if (Math.random() < 0.88) {
          this.spawnParticles(tipX + (Math.random() - 0.5) * 16, tipY + (Math.random() - 0.5) * 16, hitChipColor, drillHardness >= 3 ? 4 : (drillHardness >= 2 ? 3 : 2), 138, 3.9, 'shard');
        }
        if (Math.random() < (hitOreVein ? 0.92 : (drillHardness >= 3 ? 0.86 : (drillHardness >= 2 ? 0.68 : 0.46)))) {
          const sparkCol = hitOreVein ? '#fef08a' : (Math.random() < 0.35 ? '#fb923c' : '#fde047');
          this.spawnParticles(tipX + (Math.random() - 0.5) * 12, tipY + (Math.random() - 0.5) * 12, sparkCol, hitOreVein || drillHardness >= 3 ? 2 : 1, 178, 3.3, 'spark');
        }
      } else {
        p.continuousDrillSec = Math.max(0, p.continuousDrillSec - dt * 2);
        p.spinPhase += dt * 14;
      }
    } else {
      const recAlpha = 1 - Math.exp(-8.5 * dt);
      p.drillSlowMult = (p.drillSlowMult !== undefined ? p.drillSlowMult : 1) + (1 - (p.drillSlowMult !== undefined ? p.drillSlowMult : 1)) * recAlpha;
      p.continuousDrillSec = Math.max(0, p.continuousDrillSec - dt * 2);
      p.spinPhase += dt * 6;
    }

    // Живий процедурний звук мотора та хрусту породи під буром
    if (window.GameAudio) {
      const soundOn = !window.AppState || window.AppState.save.soundOn;
      window.GameAudio.setMuted(!soundOn);
      const speedRatio = Math.min(1, Math.hypot(p.vx, p.vy) / Math.max(1, p.moveSpeedPx));
      const hardLvl = drillingHardRock ? 3 : (p.drillingBlock ? (hitRelTier >= 1 ? 2.1 : 1.5) : 1);
      window.GameAudio.updateDrillLoop(soundOn && this.active && !this.paused, Boolean(p.drillingBlock), hardLvl, p.heat || 0, isBoosting, speedRatio);
    }

    // Затухання спалаху жил
    if (st.veins) {
      for (let i = 0; i < st.veins.length; i++) {
        if (st.veins[i].flash > 0) st.veins[i].flash = Math.max(0, st.veins[i].flash - dt);
      }
    }

    const curDepthM = Math.max(0, Math.floor(p.y / TILE) - st.surfaceOffset + 1);
    if (curDepthM > st.maxDepthReached) st.maxDepthReached = curDepthM;

    // Зависання зараховується ЛИШЕ якщо вперто довбати надто міцну породу слабким буром або стояти без руху й копки > 6.5 сек!
    const movedFromAnchor = Math.hypot(p.x - p.lastProgressPos.x, p.y - p.lastProgressPos.y);
    if (movedFromAnchor > TILE * 0.65) {
      p.lastProgressPos.x = p.x;
      p.lastProgressPos.y = p.y;
      p.lowMoveSec = 0;
    } else if (!p.drillingBlock) {
      p.lowMoveSec += dt;
    }
    p.stallOnStoneSec = stallingHardRock ? p.stallOnStoneSec + dt : Math.max(0, p.stallOnStoneSec - dt * 1.6);

    // Модульний бур: перегрів, сліди гусениць (шар 1) та іскри з вістря (шар 6)
    p.heat = Math.min(1, p.continuousDrillSec / 4);

    // Активні перки під час руху / буріння
    if (p.magmaCd > 0) p.magmaCd -= dt;
    if (p.perks.magma > 0 && hasInput && p.magmaCd <= 0) {
      const pwr = this.getPerkPower('magma');
      p.magmaCd = 0.28;
      st.magmaZones.push({
        x: p.x - Math.cos(p.angle) * 20,
        y: p.y - Math.sin(p.angle) * 20,
        r: 22 + pwr * 4,
        life: 3.6 + pwr * 0.5,
        maxLife: 3.6 + pwr * 0.5,
        dps: p.baseTurretDmg * (0.65 + pwr * 0.28)
      });
    }

    // Термоудар: при перегріві або кожні 10% втраченого ХП
    if (p.overheatCd > 0) p.overheatCd -= dt;
    if (p.perks.overheat > 0) {
      const hpRatio = p.hp / Math.max(1, p.maxHp);
      if (p.lastNovaHpRatio - hpRatio >= 0.10) {
        p.lastNovaHpRatio = hpRatio;
        this.triggerOverheatNova();
      } else if (p.heat >= 0.98 && p.overheatCd <= 0) {
        p.overheatCd = Math.max(2.2, 4.5 - this.getPerkPower('overheat') * 0.45);
        this.triggerOverheatNova();
      }
      if (hpRatio > p.lastNovaHpRatio) p.lastNovaHpRatio = hpRatio;
    }

    // Сейсмо-обвал позаду під час буріння
    if (p.collapseCd > 0) p.collapseCd -= dt;
    if (p.perks.collapse > 0 && p.drillingBlock && p.collapseCd <= 0) {
      p.collapseCd = Math.max(1.8, 4.2 - this.getPerkPower('collapse') * 0.45);
      this.triggerCollapseWave();
    }

    // Резонансне буріння: звукові кільця під час буріння
    if (p.sonicCd > 0) p.sonicCd -= dt;
    if (p.perks.sonic > 0 && p.drillingBlock && p.sonicCd <= 0) {
      p.sonicCd = Math.max(1.2, 2.8 - this.getPerkPower('sonic') * 0.35);
      this.triggerSonicRing();
    }

    // Шкала Темпу (DRIVE): росте від активного буріння/руху/вбивств і має кулдаун після ПЕРЕГРІВУ
    if ((p.overdriveCd || 0) > 0) p.overdriveCd = Math.max(0, p.overdriveCd - dt);
    if (p.drillingBlock) {
      const mGain = (p.overdriveCd || 0) > 0 ? 1.8 : 4.2;
      p.momentum = Math.min(100, (p.momentum || 0) + dt * mGain);
      p.momentumHold = Math.max(p.momentumHold || 0, 2.2);
    } else if (hasInput) {
      p.momentumHold = Math.max(0, (p.momentumHold || 0) - dt * 0.65);
    } else {
      p.momentumHold = Math.max(0, (p.momentumHold || 0) - dt * 1.4);
    }
    if ((p.momentumHold || 0) <= 0 && (p.overdriveBurstTimer || 0) <= 0) {
      p.momentum = Math.max(0, (p.momentum || 0) - dt * (hasInput ? 8 : 20));
    }
    if ((p.speedSurgeTimer || 0) > 0) p.speedSurgeTimer = Math.max(0, p.speedSurgeTimer - dt);
    if ((p.overdriveBurstTimer || 0) > 0) {
      p.overdriveBurstTimer -= dt;
      const odMax = p.overdriveBurstMax || 6.5;
      p.momentum = Math.max(0, (p.overdriveBurstTimer / odMax) * 100);
      if (Math.random() < dt * 8) {
        this.spawnParticles(p.x + (Math.random() - 0.5) * 26, p.y + (Math.random() - 0.5) * 26, '#fb923c', 1, 95, 3.2, 'spark');
      }
      if (p.overdriveBurstTimer <= 0) {
        p.overdriveBurstTimer = 0;
        p.momentum = 0;
        p.overdriveCd = 14.0;
      }
    } else if ((p.momentum || 0) >= 100 && (p.overdriveCd || 0) <= 0) {
      p.overdriveBurstMax = 6.5;
      p.overdriveBurstTimer = 6.5;
      this.triggerShockwave(p.x, p.y, 0.72);
      st.rings.push({ x: p.x, y: p.y, r: 16, maxR: 135, color: '#f59e0b', life: 0.32, maxLife: 0.32, width: 6 });
      this.spawnParticles(p.x, p.y, '#fde047', 16, 210, 4.0, 'spark');
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn && typeof window.GameAudio.overheat === 'function') {
        window.GameAudio.overheat();
      } else {
        this.beep(520, 0.18, 'sawtooth', 0.06, 240);
      }
    }

    // Вогнемет: б'є полум'ям по жуках поруч із корпусом (з кожним рівнем ширший і частіший)
    if (p.flameCd > 0) p.flameCd -= dt;
    if (p.perks.flamethrower > 0 && p.flameCd <= 0) {
      const pwr = this.getPerkPower('flamethrower');
      p.flameCd = Math.max(0.22, 0.54 - pwr * 0.065);
      const flameR = 88 + pwr * 15;
      let hitAny = false;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= flameR) {
          this.damageEnemy(e, p.baseTurretDmg * (0.42 + pwr * 0.24), { isFire: true, burn: 2.5 + pwr * 0.3, burnDps: p.baseTurretDmg * (0.42 + pwr * 0.18) });
          hitAny = true;
        }
      }
      if (hitAny) {
        st.rings.push({ x: p.x, y: p.y, r: 22, maxR: flameR, color: '#fb923c', life: 0.20, maxLife: 0.20, width: 3.5 });
        this.spawnParticles(p.x + Math.cos(p.turretAngle) * 28, p.y + Math.sin(p.turretAngle) * 28, '#fb923c', 7, 150, 4.5);
      }
    }

    // Сейсмо-міни: залишає міни в тунелі (LV.3+: 2 міни, LV.5: 3 міни кластером); вибух б'є жуків І розносить сусідню породу!
    if (p.mineCd > 0) p.mineCd -= dt;
    if (p.perks.mines > 0 && hasInput && p.mineCd <= 0) {
      const pwr = this.getPerkPower('mines');
      p.mineCd = Math.max(1.5, 3.6 - pwr * 0.42);
      const mCnt = p.perks.mines >= 5 ? 3 : (p.perks.mines >= 3 ? 2 : 1);
      const px = -Math.sin(p.angle), py = Math.cos(p.angle);
      for (let mi = 0; mi < mCnt; mi++) {
        const lat = mCnt === 1 ? 0 : (mi - (mCnt - 1) * 0.5) * 22;
        st.mines.push({
          x: p.x - Math.cos(p.angle) * 26 + px * lat,
          y: p.y - Math.sin(p.angle) * 26 + py * lat,
          r: 9,
          blastR: 78 + pwr * 13,
          dmg: p.baseTurretDmg * (1.5 + pwr * 0.55),
          life: 16
        });
      }
    }
    for (let i = st.mines.length - 1; i >= 0; i--) {
      const m = st.mines[i];
      m.life -= dt;
      if (m.life <= 0) { st.mines.splice(i, 1); continue; }
      let triggered = false;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - m.x, e.y - m.y) <= m.r + e.r + 14) { triggered = true; break; }
      }
      if (triggered) {
        st.rings.push({ x: m.x, y: m.y, r: 8, maxR: m.blastR, color: '#f97316', life: 0.3, maxLife: 0.3, width: 6 });
        this.spawnParticles(m.x, m.y, '#fb923c', 14, 170, 4.5);
        st.shake = Math.max(st.shake, 5);
        // Міна пробиває навколишню породу, відкриваючи шляхи відходу!
        this.carveSubCircle(m.x, m.y, m.blastR * 0.72);
        const r0 = Math.max(1, Math.floor((m.y - m.blastR * 0.78) / TILE));
        const r1 = Math.min(st.totalRows - 2, Math.floor((m.y + m.blastR * 0.78) / TILE));
        const c0 = Math.max(1, Math.floor((m.x - m.blastR * 0.78) / TILE));
        const c1 = Math.min(st.totalCols - 2, Math.floor((m.x + m.blastR * 0.78) / TILE));
        for (let rr = r0; rr <= r1; rr++) {
          for (let cc = c0; cc <= c1; cc++) {
            const cell = st.grid[rr][cc];
            if (!cell || cell.type === B_EMPTY || cell.type === B_WALL) continue;
            if (Math.hypot(cc * TILE + TILE / 2 - m.x, rr * TILE + TILE / 2 - m.y) <= m.blastR * 0.78) {
              this.onBlockBroken(rr, cc, cell, true);
            }
          }
        }
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - m.x, e.y - m.y) <= m.blastR) {
            this.damageEnemy(e, m.dmg, { isExplosion: true, isFire: true, stun: 0.6 });
          }
        }
        st.mines.splice(i, 1);
      }
    }

    // Турбо-досвід (magnet): періодичний імпульс по дрібних жуках поруч
    if (p.magnetCd > 0) p.magnetCd -= dt;
    if (p.perks.magnet > 0 && p.magnetCd <= 0) {
      const pwr = this.getPerkPower('magnet');
      p.magnetCd = Math.max(1.5, 2.6 - pwr * 0.2);
      const pulseR = 110 + pwr * 12;
      st.rings.push({ x: p.x, y: p.y, r: 10, maxR: pulseR, color: '#a78bfa', life: 0.25, maxLife: 0.25, width: 3 });
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= pulseR) {
          this.damageEnemy(e, p.baseTurretDmg * (0.3 + pwr * 0.12), { isExplosion: true, stun: 0.2 });
        }
      }
    }

    // Дрон-перехоплювач: циркулярна пила на орбіті (еволюція Кривава пила = x1.5 розмір і швидкість; у Жнеця — вбудована!)
    if (p.perks.drone > 0 || p.rigId === 'harvester') {
      const pwr = p.perks.drone > 0 ? this.getPerkPower('drone') : 1;
      const sawEvo = this.hasEvolution('blood_saw');
      p.droneAngle += dt * ((sawEvo ? 4.8 : 3.2) + pwr * 0.45);
      if (p.droneHitCd > 0) p.droneHitCd -= dt;
      if (p.droneHitCd <= 0) {
        p.droneHitCd = sawEvo ? 0.10 : 0.14;
        const baseCnt = p.perks.drone > 0 ? Math.min(5, Math.max(1, p.perks.drone)) : 0;
        const count = Math.min(6, baseCnt + (p.rigId === 'harvester' ? 1 : 0));
        const orbitR = sawEvo ? 60 : 54;
        const hitR = sawEvo ? 26 : 18;
        for (let dIdx = 0; dIdx < count; dIdx++) {
          const da = p.droneAngle + (dIdx * Math.PI * 2) / count;
          const dx = p.x + Math.cos(da) * orbitR;
          const dy = p.y + Math.sin(da) * orbitR;
          for (const e of st.enemies) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - dx, e.y - dy) <= e.r + hitR) {
              this.damageEnemy(e, p.baseTurretDmg * ((sawEvo ? 0.8 : 0.55) + pwr * 0.25), { isDrone: true });
              this.spawnParticles(e.x, e.y, sawEvo ? '#f43f5e' : '#fcd34d', 3, 90, 2.2);
            }
          }
        }
      }
    }

    // Енерго-щит (aegis): заряджає щит на 1 удар
    if (p.perks.aegis > 0 && !p.aegisReady) {
      p.aegisCd -= dt;
      if (p.aegisCd <= 0) {
        p.aegisReady = true;
        this.beep(580, 0.1, 'sine', 0.04, 180);
      }
    }

    // Міні-турель (sentry): швидша стрільба на кожному рівні + подвійний/потрійний залп на LV.3/LV.5
    if (p.sentryCd > 0) p.sentryCd -= dt;
    if (p.perks.sentry > 0 && hasInput && p.sentryCd <= 0) {
      const pwr = this.getPerkPower('sentry');
      p.sentryCd = Math.max(4.2, 9.2 - pwr * 0.95);
      st.sentries.push({
        x: p.x - Math.cos(p.angle) * 28,
        y: p.y - Math.sin(p.angle) * 28,
        life: 12 + pwr * 1.5,
        maxLife: 12 + pwr * 1.5,
        fireCd: 0.2,
        fireRate: Math.max(0.24, 0.48 - pwr * 0.05),
        shots: p.perks.sentry >= 5 ? 3 : (p.perks.sentry >= 3 ? 2 : 1),
        dmg: p.baseTurretDmg * (0.65 + pwr * 0.22),
        angle: p.angle + Math.PI
      });
    }
    for (let i = st.sentries.length - 1; i >= 0; i--) {
      const s = st.sentries[i];
      s.life -= dt;
      if (s.life <= 0) { st.sentries.splice(i, 1); continue; }
      s.fireCd -= dt;
      if (s.fireCd <= 0) {
        let best = null, bestD = 250;
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - s.x, e.y - s.y);
          if (d < bestD && this.hasLineOfSight(s.x, s.y, e.x, e.y)) { bestD = d; best = e; }
        }
        if (best) {
          s.angle = Math.atan2(best.y - s.y, best.x - s.x);
          s.fireCd = this.hasSynergy('fortress_line') ? Math.max(0.18, (s.fireRate || 0.4) * 0.72) : (s.fireRate || 0.42);
          const sCnt = s.shots || 1;
          for (let si = 0; si < sCnt; si++) {
            const spA = sCnt === 1 ? 0 : (si - (sCnt - 1) * 0.5) * 0.14;
            const a = s.angle + spA;
            st.bullets.push({
              x: s.x, y: s.y,
              vx: Math.cos(a) * 540,
              vy: Math.sin(a) * 540,
              dmg: s.dmg,
              r: 3.6,
              color: '#fbbf24',
              life: 0.7,
              bouncesLeft: 0,
              bounces: 0
            });
          }
          if (this.hasSynergy('fortress_line')) {
            this.triggerChainLightning(s.x, s.y, null, s.dmg * 0.5, 2);
          }
        } else {
          s.fireCd = 0.2;
        }
      }
    }

    // Тесла-кілки (tesla_pylon): активно б'ють найближчих жуків блискавкою + тягнуть дугу між собою ТА до самого бура!
    if (p.pylonCd > 0) p.pylonCd -= dt;
    if (p.perks.tesla_pylon > 0 && hasInput && p.pylonCd <= 0) {
      const pwr = this.getPerkPower('tesla_pylon');
      p.pylonCd = Math.max(2.0, 4.0 - pwr * 0.38);
      st.pylons.push({
        x: p.x - Math.cos(p.angle) * 24,
        y: p.y - Math.sin(p.angle) * 24,
        life: 14,
        maxLife: 14,
        zapCd: 0.25,
        zapRate: Math.max(0.32, 0.58 - pwr * 0.05),
        dps: p.baseTurretDmg * (1.1 + pwr * 0.50)
      });
      if (st.pylons.length > 7) st.pylons.shift();
    }
    for (let i = st.pylons.length - 1; i >= 0; i--) {
      const py = st.pylons[i];
      py.life -= dt;
      if (py.life <= 0) { st.pylons.splice(i, 1); continue; }
      // 1) Активний постріл блискавкою по найближчому жуку в радіусі 165px (корисний навіть коли 1 стовп і ти крутишся!)
      py.zapCd = (py.zapCd || 0) - dt;
      if (py.zapCd <= 0) {
        let bestE = null, bestD = 165;
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - py.x, e.y - py.y);
          if (d < bestD) { bestD = d; bestE = e; }
        }
        if (bestE) {
          py.zapCd = py.zapRate || 0.45;
          st.arcs.push({ x1: py.x, y1: py.y, x2: bestE.x, y2: bestE.y, life: 0.16, maxLife: 0.16 });
          this.damageEnemy(bestE, py.dps * 0.48, { isExplosion: true, stun: 0.22 });
        } else {
          py.zapCd = 0.15;
        }
      }
      // 2) Жива дуга струму між самим буром і найближчими пілонами (<= 240px) — смажить рій під час маневрів!
      if (Math.hypot(p.x - py.x, p.y - py.y) <= 240) {
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (this.pointToSegmentDist(e.x, e.y, p.x, p.y, py.x, py.y) <= e.r + 12) {
            this.damageEnemy(e, py.dps * 0.85 * dt, { isExplosion: true });
          }
        }
      }
    }
    // 3) Електричний бар'єр між сусідніми пілонами (<= 250px)
    for (let i = 0; i < st.pylons.length; i++) {
      for (let j = i + 1; j < st.pylons.length; j++) {
        const a = st.pylons[i], b = st.pylons[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= 250) {
          for (const e of st.enemies) {
            if (e.hp <= 0) continue;
            if (this.pointToSegmentDist(e.x, e.y, a.x, a.y, b.x, b.y) <= e.r + 12) {
              this.damageEnemy(e, a.dps * dt, { isExplosion: true });
            }
          }
        }
      }
    }

    // Граві-воронка (gravity): міні-чорна діра позаду, стягує жуків в одну точку
    if (p.gravityCd > 0) p.gravityCd -= dt;
    if (p.perks.gravity > 0 && hasInput && p.gravityCd <= 0) {
      const pwr = this.getPerkPower('gravity');
      p.gravityCd = Math.max(3.6, 7.2 - pwr * 0.65);
      st.gravWells.push({
        x: p.x - Math.cos(p.angle) * 58,
        y: p.y - Math.sin(p.angle) * 58,
        r: 95 + pwr * 14,
        life: 4.0 + pwr * 0.4,
        maxLife: 4.0 + pwr * 0.4,
        dps: p.baseTurretDmg * (0.40 + pwr * 0.22)
      });
    }
    for (let i = st.gravWells.length - 1; i >= 0; i--) {
      const g = st.gravWells[i];
      g.life -= dt;
      if (g.life <= 0) { st.gravWells.splice(i, 1); continue; }
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        const dx = g.x - e.x, dy = g.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > 6 && d <= g.r) {
          const pull = (1 - d / g.r) * 210 * (1 - (e.kbResist || 0) * 0.5);
          e.x += (dx / d) * pull * dt;
          e.y += (dy / d) * pull * dt;
          this.damageEnemy(e, g.dps * dt, { isExplosion: true });
        }
      }
    }

    // Бумеранг-пила (boomerang): пробиває всіх наскрізь і повертається назад (LV.3+: 2 пили, LV.5: 3 пили!)
    if (p.boomerangCd > 0) p.boomerangCd -= dt;
    if (p.perks.boomerang > 0 && p.boomerangCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('boomerang');
      p.boomerangCd = Math.max(1.6, 3.5 - pwr * 0.36);
      const bCnt = p.perks.boomerang >= 5 ? 3 : (p.perks.boomerang >= 3 ? 2 : 1);
      for (let bi = 0; bi < bCnt; bi++) {
        const spA = bCnt === 1 ? 0 : (bi - (bCnt - 1) * 0.5) * 0.34;
        const ang = p.turretAngle + spA;
        st.boomerangs.push({
          x: p.x, y: p.y,
          vx: Math.cos(ang) * 445,
          vy: Math.sin(ang) * 445,
          dmg: p.baseTurretDmg * (1.2 + pwr * 0.40),
          r: 14 + pwr * 1.8,
          age: 0,
          maxAge: 1.9,
          spin: bi * 1.5
        });
      }
    }
    for (let i = st.boomerangs.length - 1; i >= 0; i--) {
      const bm = st.boomerangs[i];
      bm.age += dt;
      bm.spin += dt * 18;
      if (bm.age >= bm.maxAge) { st.boomerangs.splice(i, 1); continue; }
      if (bm.age > 0.65) {
        const dx = p.x - bm.x, dy = p.y - bm.y;
        const d = Math.hypot(dx, dy) || 1;
        bm.vx += (dx / d) * 1150 * dt;
        bm.vy += (dy / d) * 1150 * dt;
        if (d < 22 && bm.age > 0.9) { st.boomerangs.splice(i, 1); continue; }
      }
      bm.x += bm.vx * dt;
      bm.y += bm.vy * dt;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - bm.x, e.y - bm.y) <= e.r + bm.r) {
          this.damageEnemy(e, bm.dmg * dt * 5.5, { isExplosion: true });
        }
      }
    }

    // Пробивний лазер (laser): прошиває всіх жуків і породу (LV.3+: 2 промені, LV.5: 3 промені віялом!)
    if (p.laserCd > 0) p.laserCd -= dt;
    if (p.perks.laser > 0 && p.laserCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('laser');
      p.laserCd = Math.max(1.5, 3.5 - pwr * 0.38);
      const lCnt = p.perks.laser >= 5 ? 3 : (p.perks.laser >= 3 ? 2 : 1);
      const len = 360 + pwr * 35;
      this.beep(620, 0.14, 'sawtooth', 0.05, -240);
      for (let li = 0; li < lCnt; li++) {
        const spA = lCnt === 1 ? 0 : (li - (lCnt - 1) * 0.5) * 0.24;
        const ang = p.turretAngle + spA;
        const x2 = p.x + Math.cos(ang) * len;
        const y2 = p.y + Math.sin(ang) * len;
        st.lasers.push({ x1: p.x, y1: p.y, x2, y2, life: 0.22, maxLife: 0.22, width: 6 + pwr });
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (this.pointToSegmentDist(e.x, e.y, p.x, p.y, x2, y2) <= e.r + 12) {
            this.damageEnemy(e, p.baseTurretDmg * (1.5 + pwr * 0.48), { isExplosion: true, isFire: true });
            if (this.hasSynergy('rail_barrage')) {
              st.missiles.push({
                x: p.x, y: p.y,
                vx: Math.cos(ang + (Math.random() - 0.5)) * 280,
                vy: Math.sin(ang + (Math.random() - 0.5)) * 280,
                dmg: p.baseTurretDmg * 0.9,
                life: 2.2
              });
            }
          }
        }
        // Прорізає породу (12px subHp вокселі + жили) вздовж променя
        const steps = Math.ceil(len / 28);
        const beamRockDmg = p.baseDrillDps * (0.48 + pwr * 0.18);
        const beamRockR = 20 + pwr * 2;
        for (let s = 1; s <= steps; s++) {
          const px = p.x + Math.cos(ang) * s * 28;
          const py = p.y + Math.sin(ang) * s * 28;
          this.damageSubRock(px, py, beamRockR, beamRockDmg, true);
        }
      }
    }
    for (let i = st.lasers.length - 1; i >= 0; i--) {
      st.lasers[i].life -= dt;
      if (st.lasers[i].life <= 0) st.lasers.splice(i, 1);
    }

    // Мікро-ракети (missiles): +1 ракета за кожен рівень (LV.1=2 .. LV.5=6 самонавідних ракет!)
    if (p.missileCd > 0) p.missileCd -= dt;
    if (p.perks.missiles > 0 && p.missileCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('missiles');
      p.missileCd = Math.max(1.4, 3.2 - pwr * 0.34);
      const count = Math.min(6, 1 + Math.max(1, p.perks.missiles));
      for (let k = 0; k < count; k++) {
        const a = p.angle + Math.PI + (Math.random() - 0.5) * 1.8;
        st.missiles.push({
          x: p.x, y: p.y,
          vx: Math.cos(a) * 260,
          vy: Math.sin(a) * 260,
          dmg: p.baseTurretDmg * (0.95 + pwr * 0.28),
          life: 2.6
        });
      }
    }
    for (let i = st.missiles.length - 1; i >= 0; i--) {
      const ms = st.missiles[i];
      ms.life -= dt;
      if (ms.life <= 0) { st.missiles.splice(i, 1); continue; }
      let best = null, bestD = 380;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - ms.x, e.y - ms.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) {
        const a = Math.atan2(best.y - ms.y, best.x - ms.x);
        ms.vx += Math.cos(a) * 950 * dt;
        ms.vy += Math.sin(a) * 950 * dt;
        const sp = Math.hypot(ms.vx, ms.vy) || 1;
        const maxSp = 370;
        if (sp > maxSp) { ms.vx = (ms.vx / sp) * maxSp; ms.vy = (ms.vy / sp) * maxSp; }
      }
      ms.x += ms.vx * dt;
      ms.y += ms.vy * dt;
      let hit = false;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - ms.x, e.y - ms.y) <= e.r + 10) {
          this.damageEnemy(e, ms.dmg, { isExplosion: true });
          this.spawnParticles(ms.x, ms.y, '#fb923c', 6, 120, 3);
          hit = true;
          break;
        }
      }
      if (hit) st.missiles.splice(i, 1);
    }

    // Кулдауни допоміжних ефектів нових перків
    if (p.critFloaterCd > 0) p.critFloaterCd -= dt;
    if (p.thornsHealCd > 0) p.thornsHealCd -= dt;

    // Гарпунний захват (harpoon): електрогарпун пробиває найближчого жука, оглушає та підтягує до бура
    if (p.harpoonCd > 0) p.harpoonCd -= dt;
    if (p.perks.harpoon > 0 && p.harpoonCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('harpoon');
      const maxRange = 260 + pwr * 25;
      let target = null, bestD = maxRange;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD && d > 28) { bestD = d; target = e; }
      }
      if (target) {
        p.harpoonCd = Math.max(1.8, 4.2 - pwr * 0.45);
        const dmg = p.baseTurretDmg * (1.4 + pwr * 0.45);
        this.damageEnemy(target, dmg, { isExplosion: true, stun: 0.7 + pwr * 0.15 });
        const dx = p.x - target.x, dy = p.y - target.y;
        const d = Math.hypot(dx, dy) || 1;
        const pullScale = 1 - (target.kbResist || 0) * 0.7;
        target.knockVx = (dx / d) * 320 * pullScale;
        target.knockVy = (dy / d) * 320 * pullScale;
        st.arcs.push({ x1: p.x, y1: p.y, x2: target.x, y2: target.y, color: '#38bdf8', life: 0.24 });
        this.spawnParticles(target.x, target.y, '#38bdf8', 8, 160, 3.2, 'spark');
        this.beep(480, 0.11, 'triangle', 0.05, 180);
        // Синергія «Вихровий гарпун» (drill_vortex + harpoon): гарпун також кришить породу вздовж троса!
        if (this.hasSynergy('rail_vortex')) {
          const steps = Math.max(2, Math.ceil(d / 28));
          const cableRockDmg = p.baseDrillDps * 0.48;
          for (let s = 1; s <= steps; s++) {
            const px = p.x + (target.x - p.x) * (s / steps);
            const py = p.y + (target.y - p.y) * (s / steps);
            this.damageSubRock(px, py, 20, cableRockDmg, true);
          }
        }
      }
    }

    // Авто-мортира (mortar): навісом кидає фугасні снаряди крізь стіни по скупченню жуків (LV.4+: 2 снаряди)
    if (p.mortarCd > 0) p.mortarCd -= dt;
    if (p.perks.mortar > 0 && p.mortarCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('mortar');
      const shells = p.perks.mortar >= 4 ? 2 : 1;
      const candidates = st.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 420);
      if (candidates.length > 0) {
        p.mortarCd = Math.max(1.9, 4.4 - pwr * 0.48);
        for (let si = 0; si < shells; si++) {
          const tgt = candidates[Math.floor(Math.random() * candidates.length)];
          const ang = Math.atan2(tgt.y - p.y, tgt.x - p.x) + (si > 0 ? (Math.random() - 0.5) * 0.25 : 0);
          const dist = Math.max(60, Math.hypot(tgt.x - p.x, tgt.y - p.y));
          const spd = 390;
          st.bullets.push({
            x: p.x, y: p.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            dmg: p.baseTurretDmg * (1.6 + pwr * 0.55),
            r: 8.5,
            color: '#f97316',
            life: Math.min(1.15, dist / spd),
            bouncesLeft: 0,
            bounces: 0,
            isMortar: true,
            lobOverWalls: true,
            isCryo: p.perks.cryo > 0
          });
        }
        this.beep(140, 0.14, 'sawtooth', 0.05, -60);
      }
    }

    // Кріо-пульс (cryo_nova): періодична крижана хвиля навколо бура
    if (p.cryoNovaCd > 0) p.cryoNovaCd -= dt;
    if (p.perks.cryo_nova > 0 && p.cryoNovaCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('cryo_nova');
      const novaR = 125 + pwr * 18;
      let anyNear = false;
      for (const e of st.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= novaR + e.r) { anyNear = true; break; }
      }
      if (anyNear) {
        p.cryoNovaCd = Math.max(2.6, 5.8 - pwr * 0.6);
        st.rings.push({ x: p.x, y: p.y, r: 12, maxR: novaR, color: '#67e8f9', life: 0.34, maxLife: 0.34, width: 6 });
        this.spawnParticles(p.x, p.y, '#bae6fd', 14, 190, 3.8, 'spark');
        this.beep(560, 0.16, 'sine', 0.05, -240);
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= novaR + e.r) {
            this.damageEnemy(e, p.baseTurretDmg * (0.75 + pwr * 0.28), { isExplosion: true, cryo: true, cryoDuration: 2.5 + pwr * 0.4 });
          }
        }
      }
    }

    // ЕМІ-розрядник (emp_pulse): знищує ворожі снаряди в повітрі та оглушає жуків
    if (p.empCd > 0) p.empCd -= dt;
    if (p.perks.emp_pulse > 0 && p.empCd <= 0) {
      const pwr = this.getPerkPower('emp_pulse');
      const empR = 165 + pwr * 20;
      const hasThreat = st.enemyBullets.some(eb => Math.hypot(eb.x - p.x, eb.y - p.y) <= empR)
        || st.enemies.some(e => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= empR);
      if (hasThreat) {
        p.empCd = Math.max(3.0, 6.5 - pwr * 0.65);
        st.rings.push({ x: p.x, y: p.y, r: 14, maxR: empR, color: '#818cf8', life: 0.32, maxLife: 0.32, width: 6 });
        this.spawnParticles(p.x, p.y, '#a5b4fc', 14, 210, 3.2, 'spark');
        this.beep(380, 0.15, 'triangle', 0.05, 220);
        for (let bi = st.enemyBullets.length - 1; bi >= 0; bi--) {
          const eb = st.enemyBullets[bi];
          if (Math.hypot(eb.x - p.x, eb.y - p.y) <= empR) {
            this.spawnParticles(eb.x, eb.y, '#818cf8', 4, 110, 2.5, 'spark');
            st.enemyBullets.splice(bi, 1);
          }
        }
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= empR + e.r) {
            this.damageEnemy(e, p.baseTurretDmg * (0.60 + pwr * 0.22), { isExplosion: true, stun: 0.8 + pwr * 0.2 });
          }
        }
      }
    }

    // Вихровий шнек (drill_vortex): під час буріння випускає вперед ударний конус по блоках і жуках
    if (p.vortexCd > 0) p.vortexCd -= dt;
    if (p.perks.drill_vortex > 0 && p.drillingBlock && p.vortexCd <= 0) {
      const pwr = this.getPerkPower('drill_vortex');
      p.vortexCd = Math.max(0.7, 1.5 - pwr * 0.15);
      const vx = p.x + Math.cos(p.angle) * 54;
      const vy = p.y + Math.sin(p.angle) * 54;
      const vr = 68 + pwr * 9;
      st.rings.push({ x: vx, y: vy, r: 10, maxR: vr, color: '#fb923c', life: 0.24, maxLife: 0.24, width: 4.5 });
      this.spawnParticles(vx, vy, '#fdba74', 8, 160, 3.4, 'spark');
      const bDmg = p.baseDrillDps * (0.50 + pwr * 0.20);
      this.damageSubRock(vx, vy, vr, bDmg, true);
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - vx, e.y - vy) <= vr + e.r) {
          this.damageEnemy(e, p.baseTurretDmg * (0.75 + pwr * 0.25), { isDrill: true, stun: 0.35 });
        }
      }
    }

    // Нано-регенерація (nano_shield): плавно лагодить корпус під час руху та буріння
    if (p.perks.nano_shield > 0 && (hasInput || p.drillingBlock) && p.hp > 0 && p.hp < p.maxHp) {
      const pwr = this.getPerkPower('nano_shield');
      const regenRate = p.maxHp * (0.01 + pwr * 0.0045);
      p.hp = Math.min(p.maxHp, p.hp + regenRate * dt);
    }

    // Касетні заряди (cluster_bomb): резервний таймер у бою (працює навіть проти одинокого боса!)
    if (p.clusterCd > 0) p.clusterCd -= dt;
    if (p.perks.cluster_bomb > 0 && p.clusterCd <= 0 && st.enemies.length > 0) {
      const pwr = this.getPerkPower('cluster_bomb');
      const nearBug = st.enemies.find(e => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 230);
      if (nearBug) {
        p.clusterCd = Math.max(2.8, 5.5 - pwr * 0.55);
        const cnt = 2 + p.perks.cluster_bomb;
        for (let ci = 0; ci < cnt; ci++) {
          const ang = (ci / cnt) * Math.PI * 2 + Math.random() * 0.6;
          const rad = 26 + Math.random() * 30;
          st.dynamites.push({
            x: nearBug.x + Math.cos(ang) * rad,
            y: nearBug.y + Math.sin(ang) * rad,
            fuse: 0.45 + Math.random() * 0.25,
            maxFuse: 0.65,
            blastR: 62 + pwr * 6,
            dmg: p.baseTurretDmg * (0.85 + pwr * 0.25),
            isCluster: true
          });
        }
      }
    }

    // Динамітні заряди (dynamite / cluster_bomb): розносять породу і б'ють жуків!
    for (let i = st.dynamites.length - 1; i >= 0; i--) {
      const dy = st.dynamites[i];
      dy.fuse -= dt;
      if (dy.fuse <= 0) {
        st.rings.push({ x: dy.x, y: dy.y, r: 10, maxR: dy.blastR, color: dy.isCluster ? '#f59e0b' : '#ef4444', life: 0.34, maxLife: 0.34, width: 7 });
        this.spawnParticles(dy.x, dy.y, '#fb923c', dy.isCluster ? 14 : 22, 220, 5);
        st.shake = Math.max(st.shake, dy.isCluster ? 4 : 7);
        this.beep(100, 0.2, 'sawtooth', 0.07, -60);
        this.carveSubCircle(dy.x, dy.y, dy.blastR * 0.78);
        const r0 = Math.max(1, Math.floor((dy.y - dy.blastR * 0.85) / TILE));
        const r1 = Math.min(st.totalRows - 2, Math.floor((dy.y + dy.blastR * 0.85) / TILE));
        const c0 = Math.max(1, Math.floor((dy.x - dy.blastR * 0.85) / TILE));
        const c1 = Math.min(st.totalCols - 2, Math.floor((dy.x + dy.blastR * 0.85) / TILE));
        for (let rr = r0; rr <= r1; rr++) {
          for (let cc = c0; cc <= c1; cc++) {
            const cell = st.grid[rr][cc];
            if (!cell || cell.type === B_EMPTY || cell.type === B_WALL) continue;
            if (Math.hypot(cc * TILE + TILE / 2 - dy.x, rr * TILE + TILE / 2 - dy.y) <= dy.blastR * 0.85) {
              this.onBlockBroken(rr, cc, cell, true);
            }
          }
        }
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - dy.x, e.y - dy.y) <= dy.blastR) {
            this.damageEnemy(e, dy.dmg, { isExplosion: true, isFire: true, isCluster: !!dy.isCluster, stun: dy.isCluster ? 0.45 : 0.8 });
          }
        }
        if (this.hasSynergy('demolition_king')) {
          st.runGold += 5;
        }
        st.dynamites.splice(i, 1);
      }
    }

    // Оновлення магматичних зон, кілець та блискавок
    for (const e of st.enemies) e.inMagma = false;
    for (let i = st.magmaZones.length - 1; i >= 0; i--) {
      const z = st.magmaZones[i];
      z.life -= dt;
      if (z.life <= 0) { st.magmaZones.splice(i, 1); continue; }
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
          e.inMagma = true;
          this.damageEnemy(e, z.dps * dt, { isFire: true, isExplosion: true, burn: 1.5, burnDps: z.dps * 0.65 });
        }
      }
    }
    for (let i = st.rings.length - 1; i >= 0; i--) {
      const rg = st.rings[i];
      rg.life -= dt;
      if (rg.life <= 0) { st.rings.splice(i, 1); continue; }
      const t = 1 - rg.life / rg.maxLife;
      rg.r = 12 + (rg.maxR - 12) * t;
    }
    for (let i = st.arcs.length - 1; i >= 0; i--) {
      st.arcs[i].life -= dt;
      if (st.arcs[i].life <= 0) st.arcs.splice(i, 1);
    }

    if (window.RIG) {
      const ro = this.rigOpts(p);
      window.RIG.emitTracks(st.trackDecals, ro, dt, hasInput);
      if (p.drillingBlock && Math.random() < 0.55) {
        const tip = window.RIG.drillTipWorld(ro);
        this.spawnParticles(tip.x, tip.y, Math.random() < 0.5 ? '#fde68a' : '#fb923c', 1, 150, 2.2);
      }
    }

    // Розумна башта без мертвої зони: пріоритет ворогам у прямому прострілі або впритул до корпусу!
    if (p.fireCd > 0) p.fireCd -= dt;
    let nearestVisible = null;
    let bestVisDist = 330;
    let nearestAny = null;
    let bestAnyDist = 180;

    for (const e of st.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestAnyDist) {
        bestAnyDist = d;
        nearestAny = e;
      }
      if (d < bestVisDist && (d < bodyRadius + e.r + 18 || this.hasLineOfSight(p.x, p.y, e.x, e.y))) {
        bestVisDist = d;
        nearestVisible = e;
      }
    }
    // Авто-наведення також на відкриті портали / нори жуків (щоб не доводилось таранити їх буром!)
    if (!nearestVisible && st.burrows) {
      let bestBrwDist = 360;
      for (const brw of st.burrows) {
        if (!brw.alive || brw.sealed) continue;
        const d = Math.hypot(brw.x - p.x, brw.y - p.y);
        if (d < bestBrwDist && (d < bodyRadius + brw.radius + 32 || this.hasLineOfSight(p.x, p.y, brw.x, brw.y))) {
          bestBrwDist = d;
          nearestVisible = brw;
        }
      }
    }
    const targetEnemy = nearestVisible || (bestAnyDist < bodyRadius + 30 ? nearestAny : null);

    // Десктоп: башта вільно обертається на курсор — Math.atan2(mouseY - turretY, mouseX - turretX),
    // де (turretX, turretY) — світова позиція якоря башти (+10, 0). На тачі — автонаведення.
    const mouseAim = this.mouse.inside && !(this.pointer.active && this.pointer.id === 'mouse');
    let fireAngle = null;
    if (mouseAim) {
      const mw = this.screenToWorld(this.mouse.x, this.mouse.y);
      p.turretAngle = window.RIG ? window.RIG.aimAt(this.rigOpts(p), mw.x, mw.y) : Math.atan2(mw.y - p.y, mw.x - p.x);
      // Вогонь, коли видимий ворог або портал у конусі прицілу (±16°), або жук упритул до корпусу
      for (const e of st.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bodyRadius + e.r + 18) { fireAngle = Math.atan2(e.y - p.y, e.x - p.x); break; }
        if (d > 330) continue;
        let diff = Math.atan2(e.y - p.y, e.x - p.x) - p.turretAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.28 && this.hasLineOfSight(p.x, p.y, e.x, e.y)) fireAngle = p.turretAngle;
      }
      if (fireAngle === null && st.burrows) {
        for (const brw of st.burrows) {
          if (!brw.alive || brw.sealed) continue;
          const d = Math.hypot(brw.x - p.x, brw.y - p.y);
          if (d > 360) continue;
          let diff = Math.atan2(brw.y - p.y, brw.x - p.x) - p.turretAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 0.30 && this.hasLineOfSight(p.x, p.y, brw.x, brw.y)) {
            fireAngle = p.turretAngle;
            break;
          }
        }
      }
      if (fireAngle !== null) p.turretAngle = fireAngle;
    } else if (targetEnemy) {
      p.turretAngle = Math.atan2(targetEnemy.y - p.y, targetEnemy.x - p.x);
      fireAngle = p.turretAngle;
    } else {
      p.turretAngle = p.angle + Math.PI;
    }

    p.muzzleFlash = Math.max(0, p.muzzleFlash - dt * 14);
    p.flameActive = Math.max(0, (p.flameActive || 0) - dt);
    if (p.cryoBeam) {
      p.cryoBeam.life -= dt;
      if (p.cryoBeam.life <= 0) p.cryoBeam = null;
    }

    const rapidMult = 1 + p.perks.rapid * 0.30;
    const rateMult = rapidMult * this.getBerserkMult() * ((p.overdriveBurstTimer || 0) > 0 ? 1.4 : 1);

    if (p.weapon === 'flamethrower') {
      // Піроман: спрямований вогнеметний конус (178px, 60°) з живим WebGL-струменем полум'я та підпалом!
      if (p.fireCd <= 0) {
        p.fireCd = 0.16 / rateMult;
        const aimAng = fireAngle !== null ? fireAngle : p.turretAngle;
        const range = 178;
        const coneHalf = 0.56;
        let hitAny = false;
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d > range + e.r) continue;
          let diff = Math.atan2(e.y - p.y, e.x - p.x) - aimAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= coneHalf || d < 52) {
            this.damageEnemy(e, p.baseTurretDmg * 0.58 * (p.fireBonus || 1.25), {
              isFire: true,
              burn: 3.4,
              burnDps: 16 * (p.fireBonus || 1.25),
              cryo: p.perks.cryo > 0
            });
            hitAny = true;
          }
        }
        if (st.burrows) {
          for (const brw of st.burrows) {
            if (!brw.alive || brw.sealed) continue;
            const d = Math.hypot(brw.x - p.x, brw.y - p.y);
            if (d <= range + brw.radius) {
              brw.hp -= p.baseTurretDmg * 0.60 * (p.fireBonus || 1.25);
              brw.flash = 0.12;
              this.spawnParticles(brw.x, brw.y, '#fb923c', 3, 95, 3.0, 'spark');
              if (brw.hp <= 0) {
                brw.alive = false;
                st.runBurrows = (st.runBurrows || 0) + 1;
                const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
                st.runGold += reward;
                if (st.goldStats) st.goldStats.burrows += reward;
                this.gainRunXp(8);
                this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
                this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
                this.beep(140, 0.18, 'sawtooth', 0.06, -80);
              }
              hitAny = true;
            }
          }
        }
        if (hitAny || fireAngle !== null) {
          p.flameActive = 0.28;
          p.muzzleFlash = 0.9;
          p.turretRecoil = 0.45;
          for (let k = 0; k < 5; k++) {
            const a = aimAng + (Math.random() - 0.5) * 0.72;
            const dist = 26 + Math.random() * 68;
            this.spawnParticles(p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, k % 2 === 0 ? '#fb923c' : '#fde047', 1, 210, 4.6, 'spark');
          }
          if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('flame');
        }
      }
    } else if (p.weapon === 'cryo_beam' && fireAngle !== null && p.fireCd <= 0) {
      // Кріо-Різак: безперервний крижаний промінь (245px) + заморозка 60% + рикошет променя за перком ricochet!
      p.fireCd = 0.18 / rateMult;
      p.muzzleFlash = 0.8;
      p.turretRecoil = 0.35;
      const range = 245;
      const x2 = p.x + Math.cos(fireAngle) * range;
      const y2 = p.y + Math.sin(fireAngle) * range;
      let hitTarget = null;
      let minDist = range;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (this.pointToSegmentDist(e.x, e.y, p.x, p.y, x2, y2) <= e.r + 12) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < minDist) { minDist = d; hitTarget = e; }
          this.damageEnemy(e, p.baseTurretDmg * 0.64, { isCryo: true, cryo: true, cryoDuration: 3.6 });
          this.spawnParticles(e.x, e.y, '#67e8f9', 3, 95, 2.8, 'spark');
        }
      }
      if (st.burrows) {
        for (const brw of st.burrows) {
          if (!brw.alive || brw.sealed) continue;
          if (this.pointToSegmentDist(brw.x, brw.y, p.x, p.y, x2, y2) <= brw.radius + 10) {
            brw.hp -= p.baseTurretDmg * 0.60;
            brw.flash = 0.12;
            if (brw.hp <= 0) {
              brw.alive = false;
              st.runBurrows = (st.runBurrows || 0) + 1;
              const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
              st.runGold += reward;
              if (st.goldStats) st.goldStats.burrows += reward;
              this.gainRunXp(8);
              this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
              this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
            }
          }
        }
      }
      const bx2 = hitTarget ? hitTarget.x : x2;
      const by2 = hitTarget ? hitTarget.y : y2;
      let bx3 = null, by3 = null;
      if (hitTarget && p.perks.ricochet > 0) {
        let bestE = null, bestD = 180;
        for (const e2 of st.enemies) {
          if (e2 === hitTarget || e2.hp <= 0) continue;
          const d2 = Math.hypot(e2.x - bx2, e2.y - by2);
          if (d2 < bestD) { bestD = d2; bestE = e2; }
        }
        if (bestE) {
          bx3 = bestE.x; by3 = bestE.y;
          this.damageEnemy(bestE, p.baseTurretDmg * 0.55, { isCryo: true, cryo: true, cryoDuration: 3.6 });
        }
      }
      p.cryoBeam = { x2: bx2, y2: by2, x3: bx3, y3: by3, life: 0.22, maxLife: 0.22 };
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('laser');
    } else if (p.weapon === 'tesla_arc' && fireAngle !== null && p.fireCd <= 0) {
      // Тесла-Кріт: котушка б’є ланцюговою блискавкою одразу по 3–4 найближчих ворогах!
      p.fireCd = 0.36 / rateMult;
      p.muzzleFlash = 1;
      p.turretRecoil = 0.5;
      let primary = null, bestD = 260;
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD && this.hasLineOfSight(p.x, p.y, e.x, e.y)) { bestD = d; primary = e; }
      }
      if (primary) {
        const arcDmg = p.baseTurretDmg * 0.92;
        this.damageEnemy(primary, arcDmg, { isArc: true, cryo: p.perks.cryo > 0 });
        st.arcs.push({ x1: p.x, y1: p.y, x2: primary.x, y2: primary.y, life: 0.20, maxLife: 0.20 });
        const jumps = 3 + Math.min(4, p.perks.arc || 0);
        this.triggerChainLightning(primary.x, primary.y, primary, arcDmg * 0.78, jumps);
        if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('laser');
      } else if (st.burrows) {
        for (const brw of st.burrows) {
          if (!brw.alive || brw.sealed) continue;
          if (Math.hypot(brw.x - p.x, brw.y - p.y) <= 260) {
            brw.hp -= p.baseTurretDmg * 0.95;
            brw.flash = 0.14;
            st.arcs.push({ x1: p.x, y1: p.y, x2: brw.x, y2: brw.y, life: 0.20, maxLife: 0.20 });
            if (brw.hp <= 0) {
              brw.alive = false;
              st.runBurrows = (st.runBurrows || 0) + 1;
              const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
              st.runGold += reward;
              if (st.goldStats) st.goldStats.burrows += reward;
              this.gainRunXp(8);
              this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
              this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
            }
            if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('laser');
            break;
          }
        }
      }
    } else if (p.weapon === 'plasma_laser' && fireAngle !== null && p.fireCd <= 0) {
      // Лазерний Прохідник: пробивний імпульсний плазмовий промінь наскрізь через усю чергу жуків!
      p.fireCd = 0.42 / rateMult;
      p.muzzleFlash = 1;
      p.turretRecoil = 1.1;
      const len = 340;
      const x2 = p.x + Math.cos(fireAngle) * len;
      const y2 = p.y + Math.sin(fireAngle) * len;
      st.lasers.push({ x1: p.x, y1: p.y, x2, y2, life: 0.24, maxLife: 0.24, width: 7.5 });
      for (const e of st.enemies) {
        if (e.hp <= 0) continue;
        if (this.pointToSegmentDist(e.x, e.y, p.x, p.y, x2, y2) <= e.r + 12) {
          this.damageEnemy(e, p.baseTurretDmg * 1.38, {
            isLaser: true,
            isFire: p.perks.magma > 0,
            burn: p.perks.magma > 0 ? 2.5 : 0,
            cryo: p.perks.cryo > 0
          });
          this.spawnParticles(e.x, e.y, '#fb7185', 4, 120, 3.0, 'spark');
        }
      }
      if (st.burrows) {
        for (const brw of st.burrows) {
          if (!brw.alive || brw.sealed) continue;
          if (this.pointToSegmentDist(brw.x, brw.y, p.x, p.y, x2, y2) <= brw.radius + 10) {
            brw.hp -= p.baseTurretDmg * 1.35;
            brw.flash = 0.14;
            if (brw.hp <= 0) {
              brw.alive = false;
              st.runBurrows = (st.runBurrows || 0) + 1;
              const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
              st.runGold += reward;
              if (st.goldStats) st.goldStats.burrows += reward;
              this.gainRunXp(8);
              this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
              this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
            }
          }
        }
      }
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('laser');
    } else if (p.weapon === 'mortar' && fireAngle !== null && p.fireCd <= 0) {
      // Сейсмо-Бульдозер: вибуховий міномет, що розносить і жуків, і породу!
      p.fireCd = 0.62 / rateMult;
      p.muzzleFlash = 1;
      p.turretRecoil = 1.4;
      st.bullets.push({
        x: p.x + Math.cos(fireAngle) * 8,
        y: p.y + Math.sin(fireAngle) * 8,
        vx: Math.cos(fireAngle) * 390,
        vy: Math.sin(fireAngle) * 390,
        dmg: p.baseTurretDmg * 1.65,
        r: 7.5,
        color: '#f59e0b',
        life: 0.95,
        bouncesLeft: 0,
        bounces: 0,
        isMortar: true,
        isCryo: p.perks.cryo > 0
      });
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('turret');
    } else if (p.weapon === 'saw_launcher' && fireAngle !== null && p.fireCd <= 0) {
      // Магнітний Жнець: пускова установка дискових пилок-бумерангів, що повертаються!
      p.fireCd = 0.56 / rateMult;
      p.muzzleFlash = 0.85;
      p.turretRecoil = 0.8;
      st.boomerangs.push({
        x: p.x + Math.cos(fireAngle) * 10,
        y: p.y + Math.sin(fireAngle) * 10,
        vx: Math.cos(fireAngle) * 360,
        vy: Math.sin(fireAngle) * 360,
        dmg: p.baseTurretDmg * 1.15,
        r: 15,
        life: 1.55,
        maxLife: 1.55,
        returning: false,
        spin: 0,
        hitCd: {}
      });
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('minigun');
    } else if (p.weapon === 'grav_cannon' && fireAngle !== null && p.fireCd <= 0) {
      // Граві-Колапсер: стріляє гравітаційними сферами, що створюють чорну діру!
      p.fireCd = 0.72 / rateMult;
      p.muzzleFlash = 0.95;
      p.turretRecoil = 1.0;
      st.bullets.push({
        x: p.x + Math.cos(fireAngle) * 8,
        y: p.y + Math.sin(fireAngle) * 8,
        vx: Math.cos(fireAngle) * 410,
        vy: Math.sin(fireAngle) * 410,
        dmg: p.baseTurretDmg * 1.15,
        r: 7.5,
        color: '#c084fc',
        life: 0.9,
        bouncesLeft: 0,
        bounces: 0,
        isGravOrb: true,
        isCryo: p.perks.cryo > 0
      });
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot('laser');
    } else if (fireAngle !== null && p.fireCd <= 0) {
      // Стандартная турель и сдвоенная турель Двухбура (twin_turret)
      p.fireCd = 0.28 / rateMult;
      p.muzzleFlash = 1;
      p.turretRecoil = 1;
      this.spawnCasing(p.x, p.y, fireAngle);
      const hasCryo = p.perks.cryo > 0;
      const isTwinGun = p.weapon === 'twin_turret';
      const offsets = isTwinGun ? [-7, 7] : [0];
      const perpX = -Math.sin(fireAngle);
      const perpY = Math.cos(fireAngle);
      for (const off of offsets) {
        st.bullets.push({
          x: p.x + Math.cos(fireAngle) * 3 + perpX * off,
          y: p.y + Math.sin(fireAngle) * 3 + perpY * off,
          vx: Math.cos(fireAngle) * 580,
          vy: Math.sin(fireAngle) * 580,
          dmg: isTwinGun ? p.baseTurretDmg * 0.66 : p.baseTurretDmg,
          r: isTwinGun ? 4.0 : 4.5,
          color: hasCryo ? '#67e8f9' : '#38bdf8',
          life: p.perks.ricochet > 0 ? 1.4 : 0.85,
          bouncesLeft: p.perks.ricochet > 0 ? Math.min(6, Math.round(1 + this.getPerkPower('ricochet'))) : 0,
          bounces: 0,
          isCryo: hasCryo
        });
      }
      if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.turretShot(isTwinGun ? 'minigun' : p.weapon);
      else this.beep(360, 0.04, 'sawtooth', 0.02, -110);
    }

    // Кулі: перевірка влучання по ВІДРІЗКУ руху (prevX,prevY -> x,y) ПЕРЕД стіною, з підтримкою рикошету, кріо та блискавки
    for (let i = st.bullets.length - 1; i >= 0; i--) {
      const b = st.bullets[i];
      const prevX = b.x;
      const prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        if (b.isMortar) this.detonateRigMortar(b.x, b.y, b.dmg);
        st.bullets.splice(i, 1);
        continue;
      }

      let hitEnemy = null;
      for (const e of st.enemies) {
        if (b.lastHit === e) continue;
        if (this.pointToSegmentDist(e.x, e.y, prevX, prevY, b.x, b.y) <= e.r + b.r + 3) {
          this.damageEnemy(e, b.dmg, {
            isBullet: true,
            cryo: b.isCryo,
            cryoDuration: this.hasSynergy('frost_shatter') ? (3.6 + this.getPerkPower('cryo') * 0.55) : undefined,
            isRicochet: (b.bounces || 0) > 0
          });
          e.flash = 0.1;
          const bd = Math.hypot(b.vx, b.vy) || 1;
          const kbMult = 1 - (e.kbResist || 0);
          e.knockVx = (e.knockVx || 0) + (b.vx / bd) * 28 * kbMult;
          e.knockVy = (e.knockVy || 0) + (b.vy / bd) * 28 * kbMult;
          this.spawnParticles(e.x, e.y, b.isCryo ? '#67e8f9' : '#f87171', 4, 90, 2.5);
          hitEnemy = e;
          // Плазмова дуга
          if (p.perks.arc > 0 && !b.isShrapnel) {
            const pwr = this.getPerkPower('arc');
            const jumps = Math.min(5, 1 + Math.round(pwr));
            this.triggerChainLightning(e.x, e.y, e, b.dmg * (0.45 + pwr * 0.15), jumps);
          }
          break;
        }
      }
      // Влучання куль у нору (лігво жуків)
      if (!hitEnemy && st.burrows) {
        let hitBurrow = false;
        for (const brw of st.burrows) {
          if (!brw.alive) continue;
          if (this.pointToSegmentDist(brw.x, brw.y, prevX, prevY, b.x, b.y) <= brw.radius + b.r + 2) {
            brw.hp -= b.dmg;
            brw.flash = 0.12;
            this.spawnParticles(brw.x, brw.y, '#c084fc', 4, 90, 2.8);
            if (brw.hp <= 0) {
              brw.alive = false;
              st.runBurrows = (st.runBurrows || 0) + 1;
              const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
              st.runGold += reward;
                if (st.goldStats) st.goldStats.burrows += reward;
              this.gainRunXp(8);
              this.spawnParticles(brw.x, brw.y, '#a855f7', 20, 180, 5);
              this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
              this.beep(140, 0.18, 'sawtooth', 0.06, -80);
            }
            hitBurrow = true;
            break;
          }
        }
        if (hitBurrow) {
          if (b.isMortar) this.detonateRigMortar(b.x, b.y, b.dmg);
          else if (b.isGravOrb) this.spawnRigGravWell(b.x, b.y, b.dmg);
          st.bullets.splice(i, 1);
          continue;
        }
        // Кулі можуть підпалити газову кишеню або пошкодити Кристал Ядра
        if (st.pocketNodes && st.pocketNodes.length) {
          let hitPocket = false;
          for (const pn of st.pocketNodes) {
            if (pn.collected || pn.kind !== 'gas_pocket' || pn.armed) continue;
            if (Math.hypot(pn.x - b.x, pn.y - b.y) <= pn.r + b.r + 4) {
              pn.armed = true;
              pn.fuse = Math.min(pn.fuse || 0.65, 0.45);
              this.spawnParticles(pn.x, pn.y, '#fb923c', 8, 120, 3);
              this.beep(480, 0.12, 'sawtooth', 0.05, 160);
              hitPocket = true;
              break;
            }
          }
          if (hitPocket) {
            if (b.isMortar) this.detonateRigMortar(b.x, b.y, b.dmg);
            else if (b.isGravOrb) this.spawnRigGravWell(b.x, b.y, b.dmg);
            st.bullets.splice(i, 1);
            continue;
          }
        }
        if (st.coreCrystal && !st.coreCrystal.broken) {
          const cc = st.coreCrystal;
          if (Math.hypot(cc.x - b.x, cc.y - b.y) <= cc.r + b.r + 4) {
            if (cc.shielded) {
              this.spawnParticles(b.x, b.y, '#ef4444', 5, 110, 2.6, 'spark');
            } else {
              cc.hp -= b.dmg;
              cc.flash = 0.1;
              this.spawnParticles(b.x, b.y, '#fde047', 6, 110, 2.8);
            }
            if (b.isMortar) this.detonateRigMortar(b.x, b.y, b.dmg);
            else if (b.isGravOrb) this.spawnRigGravWell(b.x, b.y, b.dmg);
            st.bullets.splice(i, 1);
            continue;
          }
        }
      }
      if (hitEnemy) {
        if (b.isMortar) {
          this.detonateRigMortar(b.x, b.y, b.dmg);
          st.bullets.splice(i, 1);
          continue;
        }
        if (b.isGravOrb) {
          this.spawnRigGravWell(b.x, b.y, b.dmg);
          st.bullets.splice(i, 1);
          continue;
        }
        if (b.bouncesLeft > 0) {
          b.bouncesLeft -= 1;
          b.bounces = (b.bounces || 0) + 1;
          b.dmg *= 1.25;
          b.lastHit = hitEnemy;
          // Спроба рикошету в найближчого іншого жука
          let nextE = null, nextD = 220;
          for (const e2 of st.enemies) {
            if (e2 === hitEnemy || e2.hp <= 0) continue;
            const d2 = Math.hypot(e2.x - b.x, e2.y - b.y);
            if (d2 < nextD) { nextD = d2; nextE = e2; }
          }
          const spd = Math.hypot(b.vx, b.vy) || 560;
          if (nextE) {
            const a = Math.atan2(nextE.y - b.y, nextE.x - b.x);
            b.vx = Math.cos(a) * spd;
            b.vy = Math.sin(a) * spd;
          } else {
            b.vx = -b.vx + (Math.random() - 0.5) * 160;
            b.vy = -b.vy + (Math.random() - 0.5) * 160;
          }
        } else {
          st.bullets.splice(i, 1);
        }
        continue;
      }

      const bSr = Math.floor(b.y / SUB_CELL);
      const bSc = Math.floor(b.x / SUB_CELL);
      const hitRock = st.subHp
        ? (bSr < 0 || bSr >= st.subRows || bSc < 0 || bSc >= st.subCols || st.subHp[bSr * st.subCols + bSc] > 0)
        : (st.grid[Math.floor(b.y / TILE)] && st.grid[Math.floor(b.y / TILE)][Math.floor(b.x / TILE)] && st.grid[Math.floor(b.y / TILE)][Math.floor(b.x / TILE)].type !== B_EMPTY);
      if (hitRock && !b.lobOverWalls) {
        if (b.isMortar) {
          this.detonateRigMortar(b.x, b.y, b.dmg);
          st.bullets.splice(i, 1);
          continue;
        }
        if (b.isGravOrb) {
          this.spawnRigGravWell(b.x, b.y, b.dmg);
          st.bullets.splice(i, 1);
          continue;
        }
        if (b.bouncesLeft > 0) {
          b.bouncesLeft -= 1;
          b.bounces = (b.bounces || 0) + 1;
          b.dmg *= 1.25;
          b.lastHit = null;
          const pSr = Math.floor(prevY / SUB_CELL);
          const pSc = Math.floor(prevX / SUB_CELL);
          if (pSc !== bSc) b.vx = -b.vx;
          if (pSr !== bSr) b.vy = -b.vy;
          if (pSc === bSc && pSr === bSr) { b.vx = -b.vx; b.vy = -b.vy; }
          b.x = prevX;
          b.y = prevY;
          this.spawnParticles(b.x, b.y, '#bae6fd', 2, 70, 2);
        } else {
          this.spawnParticles(b.x, b.y, '#bae6fd', 2, 70, 2);
          st.bullets.splice(i, 1);
        }
      }
    }

    // Оновлення ворожих кислотних снарядів (від Кислотників)
    for (let i = st.enemyBullets.length - 1; i >= 0; i--) {
      const eb = st.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      // Таранний ривок (Boost) збиває ворожі снаряди на підльоті!
      if (p.boostTimer > 0 && Math.hypot(eb.x - p.x, eb.y - p.y) <= 44) {
        this.spawnParticles(eb.x, eb.y, '#38bdf8', 7, 135, 3.0, 'spark');
        this.beep(520, 0.05, 'triangle', 0.035, 180);
        st.enemyBullets.splice(i, 1);
        continue;
      }
      if (eb.life <= 0) {
        if (eb.isLavaBomb && st.enemyHazards.length < 32) {
          st.enemyHazards.push({ kind: 'lava', x: eb.x, y: eb.y, r: 44, life: 4.8, maxLife: 4.8, dmg: eb.dmg * 0.45, tickCd: 0 });
        }
        st.enemyBullets.splice(i, 1);
        continue;
      }
      const ebSr = Math.floor(eb.y / SUB_CELL);
      const ebSc = Math.floor(eb.x / SUB_CELL);
      const ebHitRock = st.subHp
        ? (ebSr < 0 || ebSr >= st.subRows || ebSc < 0 || ebSc >= st.subCols || st.subHp[ebSr * st.subCols + ebSc] > 0)
        : (st.grid[Math.floor(eb.y / TILE)] && st.grid[Math.floor(eb.y / TILE)][Math.floor(eb.x / TILE)] && st.grid[Math.floor(eb.y / TILE)][Math.floor(eb.x / TILE)].type !== B_EMPTY);
      if (ebHitRock) {
        this.spawnParticles(eb.x, eb.y, eb.isLavaBomb ? '#fb923c' : '#a3e635', 5, 95, 2.8);
        if ((eb.isAcid || eb.isLavaBomb) && st.enemyHazards.length < 32) {
          st.enemyHazards.push({
            kind: eb.isLavaBomb ? 'lava' : 'acid',
            x: eb.x, y: eb.y,
            r: eb.isLavaBomb ? 44 : 28,
            life: eb.isLavaBomb ? 4.8 : 3.2,
            maxLife: eb.isLavaBomb ? 4.8 : 3.2,
            dmg: eb.dmg * 0.42,
            tickCd: 0
          });
        }
        st.enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - p.x, eb.y - p.y) <= bodyRadius + eb.r) {
        if ((eb.isAcid || eb.isLavaBomb) && st.enemyHazards.length < 32) {
          st.enemyHazards.push({
            kind: eb.isLavaBomb ? 'lava' : 'acid',
            x: eb.x, y: eb.y,
            r: eb.isLavaBomb ? 44 : 28,
            life: eb.isLavaBomb ? 4.8 : 3.2,
            maxLife: eb.isLavaBomb ? 4.8 : 3.2,
            dmg: eb.dmg * 0.42,
            tickCd: 0.35
          });
        }
        if (p.invuln <= 0) {
          if (this.absorbAegisHit()) { st.enemyBullets.splice(i, 1); continue; }
          const died = this.onPlayerHullHit(eb.dmg, eb.x, eb.y, {
            invuln: 0.45,
            floaterColor: eb.isLavaBomb ? '#fdba74' : '#bef264',
            sparkColor: eb.isLavaBomb ? '#fb923c' : '#fde047',
            extraColor: eb.isLavaBomb ? '#fb923c' : '#a3e635'
          });
          st.enemyBullets.splice(i, 1);
          if (died) return;
          continue;
        }
        st.enemyBullets.splice(i, 1);
      }
    }

    // Оновлення небезпечних зон ворогів (калюжі кислоти, сліди лави, крижані шипи Кріо-Левіафана)
    if (st.enemyHazards && st.enemyHazards.length > 0) {
      for (let i = st.enemyHazards.length - 1; i >= 0; i--) {
        const hz = st.enemyHazards[i];
        hz.life -= dt;
        if (hz.kind === 'ice_spike') {
          if (hz.life <= 0) {
            st.rings.push({ x: hz.x, y: hz.y, r: 8, maxR: hz.r, life: 0.3, maxLife: 0.3, color: '#38bdf8', width: 5 });
            this.spawnParticles(hz.x, hz.y, '#bae6fd', 14, 180, 3.8, 'spark');
            if (Math.hypot(p.x - hz.x, p.y - hz.y) <= hz.r + bodyRadius * 0.7 && p.invuln <= 0) {
              if (!this.absorbAegisHit()) {
                p.chillTimer = Math.max(p.chillTimer || 0, 2.2);
                if (this.onPlayerHullHit(hz.dmg, hz.x, hz.y, { invuln: 0.55, heavy: true, floaterColor: '#7dd3fc', sparkColor: '#7dd3fc' })) return;
              }
            }
            st.enemyHazards.splice(i, 1);
          }
          continue;
        }
        if (hz.life <= 0) { st.enemyHazards.splice(i, 1); continue; }
        if (hz.tickCd > 0) hz.tickCd -= dt;
        if (hz.tickCd <= 0 && Math.hypot(p.x - hz.x, p.y - hz.y) <= hz.r + bodyRadius * 0.65) {
          hz.tickCd = 0.52;
          if (p.invuln <= 0 && !this.absorbAegisHit()) {
            if (this.onPlayerHullHit(hz.dmg, hz.x, hz.y, { invuln: 0.25, light: true, floaterColor: hz.kind === 'lava' ? '#fb923c' : '#a3e635', sparkColor: hz.kind === 'lava' ? '#fb923c' : '#a3e635' })) return;
          }
        }
      }
    }

    // Яйця Матки рою: розчави буром або розстріляй за 3.2с, інакше вилупляться 2 швидкі ройовики!
    if (st.enemyEggs && st.enemyEggs.length > 0) {
      for (let i = st.enemyEggs.length - 1; i >= 0; i--) {
        const egg = st.enemyEggs[i];
        egg.life -= dt;
        // Роздавити буром
        if (Math.hypot(p.x - egg.x, p.y - egg.y) <= bodyRadius + egg.r + 8) {
          this.spawnParticles(egg.x, egg.y, '#c084fc', 12, 150, 3.6);
          this.gainRunXp(3);
          st.enemyEggs.splice(i, 1);
          continue;
        }
        // Попадання куль гравця в яйце
        let crushed = false;
        for (let bi = st.bullets.length - 1; bi >= 0; bi--) {
          const b = st.bullets[bi];
          if (Math.hypot(b.x - egg.x, b.y - egg.y) <= egg.r + b.r + 4) {
            egg.hp -= b.dmg;
            st.bullets.splice(bi, 1);
            if (egg.hp <= 0) {
              this.spawnParticles(egg.x, egg.y, '#c084fc', 12, 150, 3.6);
              this.gainRunXp(3);
              crushed = true;
              break;
            }
          }
        }
        if (crushed) { st.enemyEggs.splice(i, 1); continue; }
        if (egg.life <= 0) {
          for (let s = 0; s < 2 && st.enemies.length < 48; s++) {
            const a = Math.random() * Math.PI * 2;
            this.spawnMonster(false, { x: egg.x + Math.cos(a) * 12, y: egg.y + Math.sin(a) * 12, type: 'rusher', mini: true });
          }
          this.spawnParticles(egg.x, egg.y, '#e879f9', 14, 160, 3.8, 'spark');
          st.enemyEggs.splice(i, 1);
        }
      }
    }

    // Електро-пілони Вольт-Сколопендри: лучи-пастки між сусідніми пілонами!
    if (st.bossPylons && st.bossPylons.length > 0) {
      for (let i = st.bossPylons.length - 1; i >= 0; i--) {
        const bp = st.bossPylons[i];
        bp.life -= dt;
        if (bp.life <= 0) { st.bossPylons.splice(i, 1); continue; }
      }
      if (st.bossPylons.length >= 2 && p.invuln <= 0) {
        for (let i = 0; i < st.bossPylons.length; i++) {
          const a = st.bossPylons[i];
          const b = st.bossPylons[(i + 1) % st.bossPylons.length];
          if (this.pointToSegmentDist(p.x, p.y, a.x, a.y, b.x, b.y) <= bodyRadius * 0.72) {
            if (!this.absorbAegisHit()) {
              if (this.onPlayerHullHit(a.dmg, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, { invuln: 0.55, floaterColor: '#67e8f9', sparkColor: '#22d3ee' })) return;
            }
            break;
          }
        }
      }
    }

    // Нори жуків: запечатані арени мовчать, поки гравець сам не прорубає стіну; сундуки дають золото + рідкісний перк!
    const maxEnemiesGlobal = 136;
    const colsB = st.totalCols;
    for (const brw of st.burrows) {
      if (!brw.alive) continue;
      if (brw.flash > 0) brw.flash -= dt;
      const dToP = Math.hypot(brw.x - p.x, brw.y - p.y);
      const connected = st.distMap && st.distMap[brw.r * colsB + brw.c] !== -1;

      if (brw.sealed) {
        // Запечатана 10x10 арена мовчить, поки гравець САМ не прорубає тунель або пряму видимість у її камеру!
        if (connected || (dToP < TILE * 8.5 && this.hasLineOfSight(p.x, p.y, brw.x, brw.y))) {
          brw.sealed = false;
          st.shake = Math.max(st.shake, 9);
          this.beep(130, 0.28, 'sawtooth', 0.08, -70);
          this.spawnParticles(brw.x, brw.y, '#c084fc', 18, 160, 4.5);
          this.addFloater(brw.x, brw.y - 22, window.I18N.t('float.burrow_breached'), '#e879f9', 15);
          for (const e of st.enemies) {
            if (e.burrowId === brw.id) {
              e.sealed = false;
              e.patrol = false;
            }
          }
        }
        continue;
      }

      if (dToP < TILE * 11.5) {
        brw.spawnCd -= dt * (st.hiveFrenzy ? 2.0 : 1.0);
        if (brw.spawnCd <= 0 && st.enemies.length < maxEnemiesGlobal) {
          brw.spawnCd = Math.max(3.2, 5.8 - brw.depthFactor * 1.6);
          this.spawnMonster(false, { x: brw.x, y: brw.y });
          this.spawnParticles(brw.x, brw.y, '#c084fc', 6, 90, 3);
        }
      }
      // Бур може розтрощити нору тараном/шнеком упритул
      if (dToP < bodyRadius + brw.radius + 8 && hasInput) {
        brw.hp -= p.baseDrillDps * dt * 1.25;
        brw.flash = 0.1;
        if (brw.hp <= 0) {
          brw.alive = false;
          st.runBurrows = (st.runBurrows || 0) + 1;
          const reward = Math.round((15 + brw.depthFactor * 25) * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
          st.runGold += reward;
                if (st.goldStats) st.goldStats.burrows += reward;
          this.gainRunXp(8);
          this.spawnParticles(brw.x, brw.y, '#a855f7', 22, 190, 5);
          this.addFloater(brw.x, brw.y - 12, window.I18N.t('float.burrow_destroyed', { val: reward }), '#e879f9', 14);
        }
      }
    }
    if (st.supplyPod && !st.supplyPod.collected) {
      if (Math.hypot(st.supplyPod.x - p.x, st.supplyPod.y - p.y) <= bodyRadius + 30) {
        const sp = st.supplyPod;
        sp.collected = true;
        const healAmt = Math.round(p.maxHp * 0.30);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.spawnParticles(sp.x, sp.y, '#34d399', 26, 220, 4.8);
        this.beep(660, 0.2, 'triangle', 0.08, 320);
        this.addFloater(sp.x, sp.y - 16, `+${healAmt} HP`, '#34d399', 15);
        if (sp.tier >= 2) {
          st.overdriveTimer = Math.max(st.overdriveTimer || 0, 12);
          p.boostTimer = Math.max(p.boostTimer || 0, 12);
          this.addFloater(sp.x, sp.y - 34, window.I18N.t('supply.overdrive_toast'), '#38bdf8', 13);
        }
        if (sp.tier >= 3) {
          const bonusGold = Math.round(140 * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel || 1) : 1));
          st.runGold += bonusGold;
          if (st.goldStats) st.goldStats.chests = (st.goldStats.chests || 0) + bonusGold;
          this.addFloater(sp.x, sp.y - 52, `+${bonusGold} G`, '#fde047', 14);
        }
      }
    }
    if (st.overdriveTimer > 0) st.overdriveTimer = Math.max(0, st.overdriveTimer - dt);

    // Інтерактивні мікро-об'єкти в породі: газові кишені, магніти драйву/досвіду, термальні рем-кристали
    if (st.pocketNodes && st.pocketNodes.length) {
      for (let i = 0; i < st.pocketNodes.length; i++) {
        const pn = st.pocketNodes[i];
        if (pn.collected) continue;
        const dToP = Math.hypot(pn.x - p.x, pn.y - p.y);
        if (pn.kind === 'gas_pocket') {
          if (!pn.armed && dToP <= bodyRadius + pn.r + 14) {
            pn.armed = true;
            pn.fuse = 0.65;
            this.spawnParticles(pn.x, pn.y, '#fb923c', 10, 120, 3.2);
            this.beep(480, 0.14, 'sawtooth', 0.06, 180);
            this.addFloater(pn.x, pn.y - 18, window.I18N && window.I18N.lang === 'en' ? 'GAS IGNITED!' : 'ГАЗ ЗАПАЛЕНО!', '#fb923c', 13);
          }
          if (pn.armed) {
            pn.fuse -= dt;
            if (Math.random() < 0.45) {
              this.spawnParticles(pn.x, pn.y, '#f97316', 1, 90, 3.0, 'spark');
            }
            if (pn.fuse <= 0) {
              pn.collected = true;
              const blastR = 120;
              this.carveSubCircle(pn.x, pn.y, blastR * 0.78);
              st.rings.push({ x: pn.x, y: pn.y, r: 12, maxR: blastR, color: '#f97316', life: 0.36, maxLife: 0.36, width: 7 });
              this.spawnParticles(pn.x, pn.y, '#fb923c', 26, 230, 5.2, 'spark');
              this.spawnParticles(pn.x, pn.y, '#78716c', 10, 110, 9.0, 'smoke');
              st.shake = Math.max(st.shake, 8);
              this.beep(95, 0.24, 'sawtooth', 0.1, -60);
              const gasDmg = p.baseTurretDmg * 3.5;
              for (let ei = st.enemies.length - 1; ei >= 0; ei--) {
                const e = st.enemies[ei];
                if (!e || e.hp <= 0) continue;
                const ed = Math.hypot(e.x - pn.x, e.y - pn.y);
                if (ed <= blastR + e.r) {
                  this.damageEnemy(e, gasDmg * (1 - 0.3 * (ed / (blastR + e.r))), { isExplosion: true, isFire: true, stun: 0.9 });
                }
              }
            }
          }
        } else if (pn.kind === 'magnet_crystal') {
          if (dToP <= bodyRadius + pn.r + 12) {
            pn.collected = true;
            this.carveSubCircle(pn.x, pn.y, pn.r + 10);
            this.addMomentum(45);
            this.gainRunXp(24);
            st.rings.push({ x: pn.x, y: pn.y, r: 10, maxR: 96, color: '#a855f7', life: 0.34, maxLife: 0.34, width: 5.5 });
            this.spawnParticles(pn.x, pn.y, '#c084fc', 20, 190, 4.2, 'spark');
            this.beep(740, 0.18, 'triangle', 0.08, 320);
            this.addFloater(pn.x, pn.y - 16, '+45% DRIVE · +24 XP', '#e879f9', 14);
          }
        } else if (pn.kind === 'heal_crystal') {
          if (dToP <= bodyRadius + pn.r + 12) {
            pn.collected = true;
            this.carveSubCircle(pn.x, pn.y, pn.r + 10);
            const healAmt = Math.max(15, Math.round(p.maxHp * 0.25));
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            p.speedSurgeTimer = Math.max(p.speedSurgeTimer || 0, 6.0);
            st.rings.push({ x: pn.x, y: pn.y, r: 10, maxR: 92, color: '#34d399', life: 0.34, maxLife: 0.34, width: 5.5 });
            this.spawnParticles(pn.x, pn.y, '#34d399', 22, 195, 4.4, 'spark');
            this.beep(680, 0.2, 'sine', 0.08, 360);
            const surgeLbl = window.I18N && window.I18N.lang === 'en' ? `+${healAmt} HP · SPEED!` : `+${healAmt} HP · ПРИСКОРЕННЯ!`;
            this.addFloater(pn.x, pn.y - 16, surgeLbl, '#6ee7b7', 14);
          }
        }
      }
    }

    // Кристал Ядра на самому дні шахти: охороняється Босом-Охоронцем і 2-шаровою стіною (+1 тір породи)!
    if (st.coreCrystal && !st.coreCrystal.broken) {
      const cc = st.coreCrystal;
      if (cc.flash > 0) cc.flash = Math.max(0, cc.flash - dt);
      if (cc.shieldWarnCd > 0) cc.shieldWarnCd = Math.max(0, cc.shieldWarnCd - dt);
      const dCore = Math.hypot(cc.x - p.x, cc.y - p.y);
      // Наближення до фортеці Ядра пробуджує Боса-Охоронця прямо всередині зали!
      if (!cc.guardianSpawned && dCore <= TILE * 7.2) {
        cc.guardianSpawned = true;
        const beforeLen = st.enemies.length;
        this.spawnMonster(true, { type: 'brood', boss: true, x: cc.x, y: cc.y - 24 });
        if (st.enemies.length > beforeLen) {
          cc.guardianRef = st.enemies[st.enemies.length - 1];
          cc.guardianRef.isCoreGuardian = true;
          cc.shielded = true;
        }
        st.shake = Math.max(st.shake, 10);
        this.beep(78, 0.35, 'sawtooth', 0.12, -35);
        st.rings.push({ x: cc.x, y: cc.y, r: 16, maxR: 155, color: '#ef4444', life: 0.42, maxLife: 0.42, width: 7 });
        st.eventBanner = {
          text: window.I18N && window.I18N.lang === 'en'
            ? 'CORE GUARDIAN AWAKENED! DEFEAT THE BOSS!'
            : 'ОХОРОНЕЦЬ ЯДРА ПРОКИНУВСЯ! ЗНИЩ БОСА!',
          color: '#f87171',
          life: 3.8
        };
      }
      // Щит тримається, доки живий Бос-Охоронець
      const wasShielded = Boolean(cc.shielded);
      const bossAlive = Boolean(cc.guardianRef && cc.guardianRef.hp > 0 && st.enemies.includes(cc.guardianRef));
      cc.shielded = bossAlive;
      if (wasShielded && !cc.shielded) {
        st.rings.push({ x: cc.x, y: cc.y, r: 14, maxR: 130, color: '#38bdf8', life: 0.38, maxLife: 0.38, width: 6 });
        this.spawnParticles(cc.x, cc.y, '#38bdf8', 22, 180, 4.2, 'spark');
        this.beep(660, 0.22, 'triangle', 0.09, 260);
        st.eventBanner = {
          text: window.I18N && window.I18N.lang === 'en'
            ? 'CORE SHIELD DOWN! SHATTER THE CRYSTAL!'
            : 'ЩИТ ЯДРА ЗНЯТО! РОЗБИЙ КРИСТАЛ!',
          color: '#38bdf8',
          life: 3.2
        };
      }
      if (dCore <= bodyRadius + cc.r + 18) {
        if (cc.shielded) {
          if (cc.shieldWarnCd <= 0) {
            cc.shieldWarnCd = 1.1;
            this.spawnParticles(cc.x, cc.y, '#ef4444', 8, 120, 3.0, 'spark');
            this.addFloater(cc.x, cc.y - 26, window.I18N && window.I18N.lang === 'en' ? 'DEFEAT GUARDIAN!' : 'ЗНИЩ БОСА!', '#fca5a5', 13);
          }
        } else {
          const odDrill = (p.overdriveBurstTimer || 0) > 0 ? 1.35 : 1.0;
          cc.hp -= p.baseDrillDps * dt * 1.45 * odDrill;
          cc.flash = 0.12;
          if (Math.random() < 0.65) {
            this.spawnParticles(cc.x + (Math.random() - 0.5) * 26, cc.y + (Math.random() - 0.5) * 26, '#fde047', 2, 130, 3.2, 'spark');
          }
        }
      }
      if (cc.hp <= 0) {
        cc.broken = true;
        const coreGold = Math.round(120 * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel || 1) : 1));
        st.runGold += coreGold;
        if (st.goldStats) st.goldStats.chests = (st.goldStats.chests || 0) + coreGold;
        st.runIngots = (st.runIngots || 0) + 1;
        this.gainRunXp(40);
        this.carveSubCircle(cc.x, cc.y, 88);
        st.rings.push({ x: cc.x, y: cc.y, r: 16, maxR: 165, color: '#facc15', life: 0.45, maxLife: 0.45, width: 8 });
        st.rings.push({ x: cc.x, y: cc.y, r: 10, maxR: 120, color: '#38bdf8', life: 0.36, maxLife: 0.36, width: 5 });
        this.spawnParticles(cc.x, cc.y, '#fde047', 36, 260, 5.6, 'spark');
        this.spawnParticles(cc.x, cc.y, '#38bdf8', 22, 210, 4.4, 'spark');
        st.shake = Math.max(st.shake, 12);
        this.beep(880, 0.28, 'triangle', 0.12, 440);
        this.addFloater(cc.x, cc.y - 24, `+${coreGold} G · +1 INGOT`, '#fde047', 16);
        st.eventBanner = {
          text: window.I18N && window.I18N.lang === 'en'
            ? 'CORE SHATTERED! +1 INGOT · EXTRACTION READY!'
            : 'ЯДРО ПРОБИТО! +1 ЗЛИТОК · КАПСУЛА СКИНУТА!',
          color: '#fde047',
          life: 4.0
        };
        if (!st.extraction) {
          this.spawnExtractionPod();
        }
      }
    }
    for (const ch of st.chests) {
      if (ch.opened) continue;
      if (Math.hypot(ch.x - p.x, ch.y - p.y) <= bodyRadius + 24) {
        ch.opened = true;
        st.runChests = (st.runChests || 0) + 1;
        st.runGold += ch.gold;
        if (st.goldStats) st.goldStats.chests += ch.gold;
        this.spawnParticles(ch.x, ch.y, '#facc15', 26, 220, 5.0);
        this.beep(720, 0.18, 'triangle', 0.08, 340);
        this.addFloater(ch.x, ch.y - 12, window.I18N.t('float.chest_gold', { val: ch.gold }), '#fde047', 16);
        // Відкриття сундука тривожить лише жуків у цій самій камері (а не через глуху стіну в іншій норі)
        for (const e of st.enemies) {
          if (Math.hypot(e.x - ch.x, e.y - ch.y) < TILE * 5.2) { e.sealed = false; e.patrol = false; }
        }
        // Сундук із нори одразу дає вибір рідкісного/епічного перку!
        if (ch.grantsPerk && this.onPerkPrompt && !this.paused) {
          this.paused = true;
          this.pointer.active = false;
          this.onPerkPrompt(p.runLvl, { boostedRarity: true, fromChest: true });
        }
      }
    }
    // Надійний підбір реліквій (артефактів): спрацьовує одразу при проїзді по артефакту або розкопуванні його центру!
    if (st.artifactCoords && st.artifactCoords.length) {
      const magBonus = (p.perks && p.perks.magnet > 0 ? p.perks.magnet * 18 : 0) + (st.magnetRunBonus ? 28 : 0);
      for (const ac of st.artifactCoords) {
        if (ac.collected) continue;
        const ax = ac.c * TILE + TILE * 0.5;
        const ay = ac.r * TILE + TILE * 0.5;
        const dist = Math.hypot(ax - p.x, ay - p.y);
        let centerExposed = false;
        if (st.subHp) {
          const baseSr = ac.r * SUB;
          const baseSc = ac.c * SUB;
          // Якщо розкопано хоча б 1 із 4 центральних 12px суб-клітинок артефакту — він відкритий!
          if (
            st.subHp[(baseSr + 1) * st.subCols + (baseSc + 1)] <= 0 ||
            st.subHp[(baseSr + 1) * st.subCols + (baseSc + 2)] <= 0 ||
            st.subHp[(baseSr + 2) * st.subCols + (baseSc + 1)] <= 0 ||
            st.subHp[(baseSr + 2) * st.subCols + (baseSc + 2)] <= 0
          ) {
            centerExposed = true;
          }
        }
        if (dist <= bodyRadius + 24 || (centerExposed && dist <= bodyRadius + 46 + magBonus)) {
          this.collectArtifact(ac, ax, ay);
        }
      }
    }

    // Темп-директор виживання: Приливи Рою + Підземні Прориви-Засідки + щільні зграї з 4-ї секунди!
    const progress = st.elapsed / st.totalDuration;
    const isLv1Swarm = (st.mineLevel || 1) === 1;
    const isStalling = p.stallOnStoneSec > 2.2 || p.lowMoveSec > 5.5;
    let activeSwarmCount = 0;
    for (let i = st.enemies.length - 1; i >= 0; i--) {
      const en = st.enemies[i];
      if (!en.sealed && !en.patrol) {
        // Якщо звичайний ройовик відстав на >38 тайлів позаду — прибираємо, щоб не блокував спавн нових хвиль!
        if (!en.boss && Math.hypot(en.x - p.x, en.y - p.y) > TILE * 38) {
          st.enemies.splice(i, 1);
          continue;
        }
        activeSwarmCount++;
      }
    }

    // Приливи Рою (Swarm Surges): 13с інтенсивного натиску кожні ~32с + нескінченний натиск під час евакуації!
    if ((st.surgeTimer || 0) > 0) st.surgeTimer = Math.max(0, st.surgeTimer - dt);
    if (!st.extraction && st.elapsed >= (st.nextSurgeAt || 26) && curDepthM >= 3) {
      st.surgeTimer = 13.0;
      st.nextSurgeAt = st.elapsed + (isLv1Swarm ? 33 : 29);
      st.breachTimer = Math.min(st.breachTimer || 12, 0.8); // одразу готуємо прорив попереду!
      st.shake = Math.max(st.shake, 5);
      this.beep(165, 0.24, 'sawtooth', 0.065, -70);
      if (!st.eventBanner || st.eventBanner.life <= 0.4) {
        st.eventBanner = {
          text: window.I18N && window.I18N.lang === 'en' ? 'SWARM SURGE! HOLD THE LINE!' : 'ПРИЛИВ РОЮ! ТРИМАЙ ОБОРОНУ!',
          color: '#fb923c',
          life: 2.6
        };
      }
    }
    const inSurge = (st.surgeTimer || 0) > 0 || Boolean(st.extraction);

    // Підземні прориви-засідки строго попереду по курсу бура (конус ±25°, 1.8-2.5 довжини корпусу -> органічний розлом породи + 4-6 жуків!)
    if (!st.breaches) st.breaches = [];
    if (curDepthM >= 4 && st.elapsed > (isLv1Swarm ? 11 : 8)) {
      const breachPace = isStalling ? 1.65 : (inSurge ? 1.55 : 1.0);
      st.breachTimer = (st.breachTimer !== undefined ? st.breachTimer : 11) - dt * breachPace;
      if (st.breachTimer <= 0 && st.breaches.length < 2 && activeSwarmCount < 54 && st.enemies.length < maxEnemiesGlobal - 6) {
        const moveMag = Math.hypot(p.vx || 0, p.vy || 0);
        const moveAng = moveMag > 12 ? Math.atan2(p.vy, p.vx) : (p.angle || Math.PI * 0.5);
        const coneRad = (25 * Math.PI) / 180; // строго ±25° по курсу!
        const ang = moveAng + (Math.random() * 2 - 1) * coneRad;
        const hullLen = Math.max(54, bodyRadius * 2.6);
        const distPx = hullLen * (1.8 + Math.random() * 0.7); // 1.8–2.5 довжини корпусу перед носом
        const bx = Math.max(TILE * 2.5, Math.min((st.totalCols - 2.5) * TILE, p.x + Math.cos(ang) * distPx));
        const by = Math.max((st.surfaceOffset + 2.5) * TILE, Math.min((st.totalRows - 3.5) * TILE, p.y + Math.sin(ang) * distPx));
        const bRow = Math.max(0, Math.min(st.totalRows - 1, Math.floor(by / TILE)));
        const bCol = Math.max(0, Math.min(st.totalCols - 1, Math.floor(bx / TILE)));
        const bCell = st.grid[bRow] && st.grid[bRow][bCol];
        const bChip = (bCell && BLOCK_DEFS[bCell.type]) ? BLOCK_DEFS[bCell.type].chip : '#a8a29e';
        st.breaches.push({
          x: bx,
          y: by,
          timer: 1.15,
          maxTimer: 1.15,
          seed: Math.random() * 100,
          chipColor: bChip,
          count: inSurge ? (isLv1Swarm ? 5 : 6) : (isLv1Swarm ? 4 : 5)
        });
        st.shake = Math.max(st.shake, 3.2);
        if (window.GameAudio && window.AppState && window.AppState.save.soundOn && typeof window.GameAudio.ambushRift === 'function') {
          window.GameAudio.ambushRift();
        } else {
          this.beep(72, 0.20, 'sawtooth', 0.06, -30);
        }
        st.breachTimer = inSurge ? (11 + Math.random() * 4) : (16 + Math.random() * 6);
      }
    }
    for (let bi = st.breaches.length - 1; bi >= 0; bi--) {
      const br = st.breaches[bi];
      br.timer -= dt;
      const bProg = 1 - Math.max(0, Math.min(1, br.timer / Math.max(0.1, br.maxTimer || 1.15)));
      // Кам'яна крихта та пил сиплються з тріскаючого розлому під час відкриття!
      if (Math.random() < 0.45 + bProg * 0.45) {
        this.spawnParticles(br.x + (Math.random() - 0.5) * 34, br.y + (Math.random() - 0.5) * 34, br.chipColor || '#a8a29e', 2, 75 + bProg * 55, 3.2, 'shard');
      }
      if (Math.random() < 0.30 + bProg * 0.30) {
        this.spawnParticles(br.x + (Math.random() - 0.5) * 26, br.y + (Math.random() - 0.5) * 26, '#57534e', 1, 45, 5.5, 'smoke');
      }
      if (br.timer <= 0) {
        st.breaches.splice(bi, 1);
        // Вирізаємо органічну нерівну порожнину навколо розлому (кілька зміщених кіл — без ідеального круга)
        this.carveSubCircle(br.x, br.y, 38);
        const s0 = br.seed || 1.3;
        for (let l = 0; l < 5; l++) {
          const la = (l / 5) * Math.PI * 2 + s0;
          const lr = 16 + ((l * 7) % 3) * 5;
          this.carveSubCircle(br.x + Math.cos(la) * lr, br.y + Math.sin(la) * lr, 24 + (l % 2) * 6);
        }
        st.rings.push({ x: br.x, y: br.y, r: 10, maxR: 72, color: '#d97706', life: 0.30, maxLife: 0.30, width: 4.5 });
        this.spawnParticles(br.x, br.y, br.chipColor || '#a8a29e', 18, 170, 4.2, 'shard');
        this.spawnParticles(br.x, br.y, '#57534e', 10, 95, 7.8, 'smoke');
        this.spawnParticles(br.x, br.y, '#fb923c', 8, 145, 3.2, 'spark');
        st.shake = Math.max(st.shake, 6.0);
        if (window.GameAudio && window.AppState && window.AppState.save.soundOn) {
          window.GameAudio.rockBreak(3);
        } else {
          this.beep(98, 0.22, 'sawtooth', 0.08, -50);
        }
        for (let k = 0; k < br.count && st.enemies.length < maxEnemiesGlobal; k++) {
          const sa = (k / br.count) * Math.PI * 2 + Math.random() * 0.4;
          const sx = br.x + Math.cos(sa) * (10 + Math.random() * 14);
          const sy = br.y + Math.sin(sa) * (10 + Math.random() * 14);
          const bType = (k === 0 || k === 1) ? 'digger' : (k === 2 && progress > 0.22 ? 'kamikaze' : (k === 3 && progress > 0.30 ? 'spitter' : 'rusher'));
          // Жуки із засідки короткий час можуть прогризатися напряму до гравця, перекриваючи курс!
          this.spawnMonster(true, {
            x: sx,
            y: sy,
            type: bType,
            ambushBurrowTimer: bType === 'digger' ? 4.4 : 3.2
          });
        }
      }
    }

    // Щільний спавн активного рою (хвилями по 2-5 тонких жуків, жваво вже з 4-ї секунди!)
    const surgeSpeedMult = inSurge ? 1.85 : 1.0;
    st.spawnTimer -= dt * (isStalling ? 2.0 : 1.0) * surgeSpeedMult;
    const baseMaxSwarm = isLv1Swarm
      ? Math.min(34, 12 + Math.floor(progress * 22))
      : Math.min(44, 16 + Math.floor(progress * 28));
    const maxActiveSwarm = baseMaxSwarm + (inSurge ? 10 : 0) + (isStalling ? 6 : 0);
    const startDelay = isLv1Swarm ? 3.5 : 2.0;
    if (st.spawnTimer <= 0 && activeSwarmCount < maxActiveSwarm && st.enemies.length < maxEnemiesGlobal && curDepthM >= 1 && st.elapsed > startDelay) {
      const packSize = inSurge
        ? (isLv1Swarm ? 4 : 5)
        : (isLv1Swarm ? (progress > 0.35 ? 3 : 2) : (progress > 0.3 ? 4 : 3));
      for (let pk = 0; pk < packSize && activeSwarmCount + pk < maxActiveSwarm && st.enemies.length < maxEnemiesGlobal; pk++) {
        this.spawnMonster(isStalling || inSurge);
      }
      const pace = st.spawnPaceMult || 1;
      st.spawnTimer = isLv1Swarm
        ? Math.max(1.1, 2.35 - progress * 1.1)
        : Math.max(0.65, (1.85 - progress * 0.95) * pace);
    }

    // Рух ворогів + ТВЕРДЕ ВИШТОВХУВАННЯ з корпусу бура (жук ніколи не заїде всередину!)
    const cols = st.totalCols;
    const noseDirX = Math.cos(p.angle);
    const noseDirY = Math.sin(p.angle);

    for (let i = st.enemies.length - 1; i >= 0; i--) {
      const e = st.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.atkCd > 0) e.atkCd -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.cryoTimer > 0) e.cryoTimer -= dt;
      if (e.ambushBurrowTimer > 0) e.ambushBurrowTimer = Math.max(0, e.ambushBurrowTimer - dt);
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        const bDps = e.burnDps || 12;
        e.hp -= bDps * dt;
      }
      if (e.acidTimer > 0) {
        e.acidTimer -= dt;
        const aDps = e.acidDps || (p.baseTurretDmg * 0.3);
        e.hp -= aDps * dt;
        if (Math.random() < dt * 5.0) {
          this.spawnParticles(e.x + (Math.random() - 0.5) * e.r, e.y + (Math.random() - 0.5) * e.r, '#84cc16', 1, 55, 2.8);
        }
      }

      if (e.hp <= 0) {
        this.addMomentum(15);
        this.spawnParticles(e.x, e.y, e.fill || (e.heavy ? '#fb923c' : '#ef4444'), 10, 140, 3.8);
        this.beep(110, 0.06, 'square', 0.03, -40);
        if (st.runKills) {
          st.runKills[e.type] = (st.runKills[e.type] || 0) + 1;
        }
        const bLoot = (st.bestiarySave && window.getBestiaryBonuses)
          ? window.getBestiaryBonuses(st.bestiarySave, e.type).lootMult
          : 1.0;
        this.gainRunXp(Math.round((e.xp || (e.heavy ? 4 : 2)) * bLoot));
        // Кріо-Різак: заморожений жук при смерті розколюється на крижані осколки по сусідах!
        if (p.rigId === 'cryo' && e.cryoTimer > 0) {
          st.rings.push({ x: e.x, y: e.y, r: 8, maxR: 62, color: '#67e8f9', life: 0.24, maxLife: 0.24, width: 3.5 });
          this.spawnParticles(e.x, e.y, '#bae6fd', 12, 180, 3.6, 'spark');
          for (const e2 of st.enemies) {
            if (e2 === e || e2.hp <= 0) continue;
            if (Math.hypot(e2.x - e.x, e2.y - e.y) <= 62 + e2.r) {
              this.damageEnemy(e2, p.baseTurretDmg * 0.55, { isCryo: true, cryo: true, cryoDuration: 2.5 });
            }
          }
        }
        // Камікадзе вибухає при смерті, розносячи породу навколо!
        if (e.explodes) {
          this.detonateKamikaze(e);
        }
        // Бос-жук (Альфа-Копач / Королева) скидає золото і миттєвий рідкісний/епічний перк!
        if (e.boss) {
          st.runBosses = (st.runBosses || 0) + 1;
          const bossGold = Math.round(55 * (window.getMineGoldMult ? window.getMineGoldMult(st.mineLevel) : 1));
          st.runGold += bossGold;
          if (st.goldStats) st.goldStats.boss += bossGold;
          const bossIngots = window.getBossIngotReward ? window.getBossIngotReward(st.mineLevel) : 1;
          st.runIngots = (st.runIngots || 0) + bossIngots;
          this.addFloater(e.x, e.y - 18, window.I18N.t('float.boss_gold', { val: bossGold }), '#facc15', 16);
          this.addFloater(e.x, e.y - 38, window.I18N.t('float.boss_ingot', { val: bossIngots }), '#fb923c', 16);
          if (this.onPerkPrompt && !this.paused) {
            this.paused = true;
            this.pointer.active = false;
            this.onPerkPrompt(p.runLvl, { boostedRarity: true, fromChest: true });
          }
        }
        // Матка нори після смерті розпадається на 2 швидких дрібних ройовиків
        if (e.splits && st.enemies.length < maxEnemiesGlobal) {
          for (let s = 0; s < 2; s++) {
            const sa = Math.random() * Math.PI * 2;
            this.spawnMonster(false, {
              x: e.x + Math.cos(sa) * 14,
              y: e.y + Math.sin(sa) * 14,
              type: 'rusher',
              mini: true
            });
          }
        }
        // Збалансований шанс ремкомплекту (+5 ХП), щоб ухиляння і перк вампіризму мали сенс
        if (p.hp < p.maxHp && Math.random() < (e.heavy ? 0.18 : 0.06)) {
          p.hp = Math.min(p.maxHp, p.hp + 5);
          this.addFloater(e.x, e.y - 8, window.I18N.t('float.heal', { val: 5 }), '#4ade80', 12);
        }
        st.enemies.splice(i, 1);
        continue;
      }

      const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
      const er = Math.floor(e.y / TILE);
      const ec = Math.floor(e.x / TILE);
      const curD = (st.distMap && er >= 0 && er < st.totalRows && ec >= 0 && ec < cols)
        ? st.distMap[er * cols + ec]
        : -1;

      // Якщо жук патрулював тунель (не запечатану нору!) — активується, коли гравець близько або підключив його тунель
      if (e.patrol && !e.sealed && (distToPlayer < TILE * 9.5 || (curD !== -1 && curD <= 13))) {
        e.patrol = false;
      }

      let targetX = p.x;
      let targetY = p.y;
      if (e.patrol) {
        e.patrolCd -= dt;
        if (e.patrolCd <= 0) {
          e.patrolCd = 1.6 + Math.random() * 2.0;
          const homeD = Math.hypot(e.homeX - e.x, e.homeY - e.y);
          if (homeD > TILE * 4.5) {
            e.patrolAng = Math.atan2(e.homeY - e.y, e.homeX - e.x);
          } else {
            e.patrolAng = Math.random() * Math.PI * 2;
          }
        }
        targetX = e.x + Math.cos(e.patrolAng) * 40;
        targetY = e.y + Math.sin(e.patrolAng) * 40;
      } else if (e.canDig || (e.ambushBurrowTimer || 0) > 0) {
        // Жук-Копач та жуки із засідки (тимчасово) йдуть НАПРЯМУ до гравця й прогризають суб-породу на шляху!
        targetX = p.x;
        targetY = p.y;
        if (e.digCd > 0) e.digCd -= dt;
        if (e.digCd <= 0 && distToPlayer > 32) {
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          const probeX = e.x + Math.cos(ang) * (e.r + 12);
          const probeY = e.y + Math.sin(ang) * (e.r + 12);
          const psr = Math.floor(probeY / SUB_CELL);
          const psc = Math.floor(probeX / SUB_CELL);
          const isSolidSub = st.subHp && psr >= st.surfaceOffset * SUB && psr < st.subRows - SUB && psc >= SUB && psc < st.subCols - SUB && st.subHp[psr * st.subCols + psc] > 0;
          if (isSolidSub) {
            e.digCd = (e.ambushBurrowTimer || 0) > 0 ? 0.16 : 0.22;
            e.diggingTimer = 0.26;
            const pr = Math.floor(probeY / TILE);
            const pc = Math.floor(probeX / TILE);
            const cell = st.grid[pr] && st.grid[pr][pc];
            const chipCol = (cell && BLOCK_DEFS[cell.type]) ? BLOCK_DEFS[cell.type].chip : '#a8a29e';
            this.carveSubCircle(probeX, probeY, (e.ambushBurrowTimer || 0) > 0 ? 17 : 15);
            this.spawnParticles(probeX, probeY, chipCol, 3, 85, 2.8, 'shard');
          }
        }
      } else {
        const ft = this.getEnemyFlowTarget(e, p);
        targetX = ft.x;
        targetY = ft.y;
      }

      // Унікальні поведінки всіх 8 звичайних жуків (щоб кожен тип миттєво читався на маленькому екрані!)
      let pauseForSpit = false;
      let kiteBack = false;
      let ramDash = false;
      let ramFreeze = false;
      e.spitCharge = 0;
      e.armed = false;

      if (!e.boss && !e.patrol && !e.sealed && e.stunTimer <= 0) {
        if (e.type === 'rusher') {
          // Ройовик: короткі рвані стрибки-ривки в натовпі
          if (e.lungeTimer > 0) {
            e.lungeTimer -= dt;
          } else {
            e.lungeCd = (e.lungeCd || 2.0) - dt;
            if (e.lungeCd <= 0 && distToPlayer < 240) {
              e.lungeTimer = 0.28;
              e.lungeCd = 2.1 + Math.random() * 1.1;
            }
          }
        } else if (e.type === 'kamikaze') {
          // Камікадзе: при наближенні <145px загоряється червоним колом вибуху та прискорюється!
          if (distToPlayer < 145) {
            e.armed = true;
            if (Math.random() < 0.35) this.spawnParticles(e.x, e.y, '#ef4444', 1, 90, 2.4, 'spark');
          }
        } else if (e.type === 'pyro') {
          // Пірожук: лишає вогняний слід лави в тунелі, відрізаючи шлях відступу!
          e.hazardCd = (e.hazardCd || 0.6) - dt;
          if (e.hazardCd <= 0 && distToPlayer < 340 && st.enemyHazards.length < 30) {
            e.hazardCd = 0.72;
            st.enemyHazards.push({ kind: 'lava', x: e.x, y: e.y, r: 20, life: 2.3, maxLife: 2.3, dmg: e.dmg * 0.35, tickCd: 0.2 });
          }
        } else if (e.type === 'frost') {
          // Кріожук: крижана аура навколо нього сповільнює бур на 35%!
          if (distToPlayer <= 60 + bodyRadius) {
            p.chillTimer = Math.max(p.chillTimer || 0, 1.8);
          }
        } else if (e.type === 'brood') {
          // Матка рою: тримається трохи позаду й раз на 5.5с відкладає пульсуюче яйце-кокон!
          if (distToPlayer < 135) kiteBack = true;
          e.eggCd = (e.eggCd || 4.5) - dt;
          if (e.eggCd <= 0 && distToPlayer < 340 && st.enemyEggs.length < 8) {
            e.eggCd = 5.6;
            st.enemyEggs.push({ x: e.x, y: e.y, r: 13, hp: Math.max(15, e.maxHp * 0.22), life: 3.2, maxLife: 3.2 });
            this.spawnParticles(e.x, e.y, '#c084fc', 8, 110, 3.0);
          }
        } else if (e.type === 'armored') {
          // Бронежук: має передній щит (-72% лобових куль) + раз на 4.5с короткий таран із телеграфом!
          if (e.ramState === 'windup') {
            ramFreeze = true;
            e.ramTimer -= dt;
            if (e.ramTimer <= 0) {
              e.ramState = 'dash';
              e.ramTimer = 0.42;
            }
          } else if (e.ramState === 'dash') {
            ramDash = true;
            e.ramTimer -= dt;
            if (e.ramTimer <= 0) {
              e.ramState = 'idle';
              e.ramCd = 4.4;
            }
          } else {
            e.ramCd = (e.ramCd || 3.5) - dt;
            if (e.ramCd <= 0 && distToPlayer > 75 && distToPlayer < 210 && this.hasLineOfSight(e.x, e.y, p.x, p.y)) {
              e.ramState = 'windup';
              e.ramTimer = 0.62;
              e.ramAng = Math.atan2(p.y - e.y, p.x - e.x);
            }
          }
        }
      }

      // Кислотник (spitter): тримає дистанцію (відступає, якщо під'їхати!), телеграф заряду + калюжа кислоти!
      if (e.ranged && !e.patrol && e.stunTimer <= 0) {
        if (distToPlayer < 125) kiteBack = true;
        e.spitCd -= dt;
        if (distToPlayer > 75 && distToPlayer < 275 && this.hasLineOfSight(e.x, e.y, p.x, p.y)) {
          if (!kiteBack) pauseForSpit = true;
          if (e.spitCd < 0.60 && e.spitCd > 0) {
            e.spitCharge = 1 - e.spitCd / 0.60;
          }
          if (e.spitCd <= 0) {
            e.spitCd = Math.max(1.6, 2.4 - progress * 0.65);
            e.spitRecoil = 1.0;
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            st.enemyBullets.push({
              x: e.x + Math.cos(ang) * (e.r + 3),
              y: e.y + Math.sin(ang) * (e.r + 3),
              vx: Math.cos(ang) * 235,
              vy: Math.sin(ang) * 235,
              dmg: e.dmg * 0.85,
              r: 5.5,
              color: '#84cc16',
              isAcid: true,
              life: 1.65
            });
            this.spawnParticles(e.x + Math.cos(ang) * (e.r + 2), e.y + Math.sin(ang) * (e.r + 2), '#a3e635', 5, 110, 2.8);
            this.beep(260, 0.06, 'sine', 0.03, -90);
          }
        }
      }

      // Бойовий ШІ всіх 6 Босів (LV.1 Альфа-Копач, LV.2 Королева Вулика, LV.3 Кріо-Левіафан, LV.4 Магма-Голем, LV.5 Вольт-Сколопендра, LV.6 Титан-Броненосец + Mk.II/III)
      let bossFreeze = false;
      let bossDash = false;
      if (e.boss && !e.patrol && !e.sealed && e.stunTimer <= 0) {
        const tierCdScale = Math.max(0.55, 1 - ((e.bossTier || 1) - 1) * 0.16);
        if (e.bossState === 'idle') {
          e.bossCd = (e.bossCd || 0) - dt;
          if (e.bossCd <= 0 && distToPlayer < 400) {
            e.bossAng = Math.atan2(p.y - e.y, p.x - e.x);
            const bk = e.bossKind || 'alpha';
            if (bk === 'queen') {
              if (Math.random() < 0.55 || st.enemies.length >= maxEnemiesGlobal - 3) {
                e.bossState = 'windup_volley'; e.bossTimer = 0.78; e.bossMaxTimer = 0.78;
              } else {
                e.bossState = 'windup_summon'; e.bossTimer = 0.88; e.bossMaxTimer = 0.88;
              }
            } else if (bk === 'cryo') {
              if (Math.random() < 0.55) {
                e.bossState = 'windup_cryo_sweep'; e.bossTimer = 0.75; e.bossMaxTimer = 0.75;
                e.bossAng = Math.atan2(p.y - e.y, p.x - e.x) - 0.75;
              } else {
                e.bossState = 'windup_ice_spikes'; e.bossTimer = 0.65; e.bossMaxTimer = 0.65;
              }
            } else if (bk === 'magma') {
              if (distToPlayer < 165 && Math.random() < 0.55) {
                e.bossState = 'windup_fire_nova'; e.bossTimer = 0.90; e.bossMaxTimer = 0.90;
              } else {
                e.bossState = 'windup_magma_lob'; e.bossTimer = 0.75; e.bossMaxTimer = 0.75;
              }
            } else if (bk === 'volt') {
              if (Math.random() < 0.55 && st.bossPylons.length < 3) {
                e.bossState = 'windup_pylons'; e.bossTimer = 0.75; e.bossMaxTimer = 0.75;
              } else {
                e.bossState = 'windup_blink'; e.bossTimer = 0.65; e.bossMaxTimer = 0.65;
              }
            } else if (bk === 'titan') {
              if (Math.random() < 0.50 && st.enemies.length < maxEnemiesGlobal - 3) {
                e.bossState = 'windup_mines'; e.bossTimer = 0.82; e.bossMaxTimer = 0.82;
              } else {
                e.bossState = 'windup_dash'; e.bossTimer = 0.90; e.bossMaxTimer = 0.90;
              }
            } else {
              if (distToPlayer < 145 && Math.random() < 0.55) {
                e.bossState = 'windup_slam'; e.bossTimer = 0.92; e.bossMaxTimer = 0.92;
              } else {
                e.bossState = 'windup_dash'; e.bossTimer = 0.85; e.bossMaxTimer = 0.85;
              }
            }
            this.beep(150, 0.14, 'sawtooth', 0.05, -40);
          }
        } else {
          e.bossTimer -= dt;
          if (e.bossState === 'windup_dash') {
            bossFreeze = true;
            if (e.bossTimer > e.bossMaxTimer * 0.45) e.bossAng = Math.atan2(p.y - e.y, p.x - e.x);
            if (e.bossTimer <= 0) {
              e.bossState = 'dashing'; e.bossTimer = 0.62; e.bossMaxTimer = 0.62;
              st.shake = Math.max(st.shake, 7);
              if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.boost();
            }
          } else if (e.bossState === 'dashing') {
            bossDash = true;
            this.carveSubCircle(e.x + Math.cos(e.bossAng) * (e.r + 10), e.y + Math.sin(e.bossAng) * (e.r + 10), e.r + 6);
            if (Math.random() < 0.7) this.spawnParticles(e.x, e.y, '#fb923c', 2, 130, 3.2, 'spark');
            if (e.bossTimer <= 0) { e.bossState = 'idle'; e.bossCd = 4.4 * tierCdScale; }
          } else if (e.bossState === 'windup_slam' || e.bossState === 'windup_fire_nova') {
            bossFreeze = true;
            if (e.bossTimer <= 0) {
              const isFireNova = e.bossState === 'windup_fire_nova';
              const slamR = isFireNova ? 155 : 128;
              st.rings.push({ x: e.x, y: e.y, r: e.r, maxR: slamR, life: 0.4, maxLife: 0.4, color: isFireNova ? '#ef4444' : '#f97316', width: 6.5 });
              this.triggerImpact(9, 0.028, 0.7);
              if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.explosion();
              this.spawnParticles(e.x, e.y, '#fb923c', 22, 220, 4.4, 'spark');
              if (distToPlayer <= slamR + bodyRadius && p.invuln <= 0 && !this.absorbAegisHit()) {
                const slamDmg = e.dmg * 1.15;
                if (this.onPlayerHullHit(slamDmg, e.x, e.y, { invuln: 0.7, heavy: true, floaterColor: '#f87171', sparkColor: '#fb923c' })) return;
              }
              e.bossState = 'idle'; e.bossCd = 4.6 * tierCdScale;
            }
          } else if (e.bossState === 'windup_volley') {
            bossFreeze = true;
            e.bossAng = Math.atan2(p.y - e.y, p.x - e.x);
            if (e.bossTimer <= 0) {
              for (let k = -2; k <= 2; k++) {
                const a = e.bossAng + k * 0.22;
                st.enemyBullets.push({ x: e.x + Math.cos(a) * (e.r + 4), y: e.y + Math.sin(a) * (e.r + 4), vx: Math.cos(a) * 245, vy: Math.sin(a) * 245, dmg: e.dmg * 0.8, r: 6.2, color: '#d946ef', isAcid: true, life: 1.85 });
              }
              this.spawnParticles(e.x, e.y, '#e879f9', 14, 150, 3.6, 'spark');
              e.bossState = 'idle'; e.bossCd = 4.3 * tierCdScale;
            }
          } else if (e.bossState === 'windup_summon' || e.bossState === 'windup_mines') {
            bossFreeze = true;
            if (e.bossTimer <= 0) {
              const isMines = e.bossState === 'windup_mines';
              st.rings.push({ x: e.x, y: e.y, r: e.r, maxR: 110, life: 0.4, maxLife: 0.4, color: isMines ? '#f59e0b' : '#c084fc', width: 5 });
              for (let s = 0; s < 3 && st.enemies.length < maxEnemiesGlobal; s++) {
                const sa = (s / 3) * Math.PI * 2 + Math.random() * 0.4;
                this.spawnMonster(false, { x: e.x + Math.cos(sa) * (e.r + 24), y: e.y + Math.sin(sa) * (e.r + 24), type: isMines ? 'kamikaze' : 'rusher', mini: !isMines });
              }
              this.spawnParticles(e.x, e.y, isMines ? '#f59e0b' : '#c084fc', 18, 170, 4.0, 'spark');
              e.bossState = 'idle'; e.bossCd = 5.8 * tierCdScale;
            }
          } else if (e.bossState === 'windup_cryo_sweep') {
            bossFreeze = true;
            if (e.bossTimer <= 0) { e.bossState = 'cryo_sweep'; e.bossTimer = 1.35; e.bossMaxTimer = 1.35; }
          } else if (e.bossState === 'cryo_sweep') {
            bossFreeze = true;
            e.bossAng += dt * 1.15;
            const bx2 = e.x + Math.cos(e.bossAng) * 230;
            const by2 = e.y + Math.sin(e.bossAng) * 230;
            if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, bx2, by2) <= bodyRadius + 10) {
              p.chillTimer = Math.max(p.chillTimer || 0, 2.2);
              if (p.invuln <= 0 && !this.absorbAegisHit()) {
                const dC = e.dmg * 0.65;
                if (this.onPlayerHullHit(dC, e.x, e.y, { invuln: 0.45, floaterColor: '#7dd3fc', sparkColor: '#7dd3fc' })) return;
              }
            }
            if (e.bossTimer <= 0) { e.bossState = 'idle'; e.bossCd = 4.2 * tierCdScale; }
          } else if (e.bossState === 'windup_ice_spikes') {
            bossFreeze = true;
            if (e.bossTimer <= 0) {
              for (let k = 0; k < 3; k++) {
                const ang = (k / 3) * Math.PI * 2 + Math.random();
                const dist = k === 0 ? 15 : 65 + Math.random() * 45;
                st.enemyHazards.push({ kind: 'ice_spike', x: p.x + Math.cos(ang) * dist, y: p.y + Math.sin(ang) * dist, r: 44, life: 0.95, maxLife: 0.95, dmg: e.dmg * 1.05, tickCd: 0 });
              }
              e.bossState = 'idle'; e.bossCd = 4.4 * tierCdScale;
            }
          } else if (e.bossState === 'windup_magma_lob') {
            bossFreeze = true;
            e.bossAng = Math.atan2(p.y - e.y, p.x - e.x);
            if (e.bossTimer <= 0) {
              for (let k = -1; k <= 1; k++) {
                const a = e.bossAng + k * 0.34;
                st.enemyBullets.push({ x: e.x + Math.cos(a) * (e.r + 6), y: e.y + Math.sin(a) * (e.r + 6), vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, dmg: e.dmg * 0.95, r: 9.0, color: '#f97316', isLavaBomb: true, life: 1.4 });
              }
              this.spawnParticles(e.x, e.y, '#fb923c', 16, 170, 4.0, 'spark');
              e.bossState = 'idle'; e.bossCd = 4.2 * tierCdScale;
            }
          } else if (e.bossState === 'windup_pylons') {
            bossFreeze = true;
            if (e.bossTimer <= 0) {
              st.bossPylons = [];
              for (let k = 0; k < 3; k++) {
                const a = (k / 3) * Math.PI * 2 + st.elapsed;
                st.bossPylons.push({ x: p.x + Math.cos(a) * 115, y: p.y + Math.sin(a) * 115, life: 5.0, maxLife: 5.0, dmg: e.dmg * 0.7 });
              }
              this.spawnParticles(e.x, e.y, '#22d3ee', 16, 180, 3.8, 'spark');
              e.bossState = 'idle'; e.bossCd = 5.4 * tierCdScale;
            }
          } else if (e.bossState === 'windup_blink') {
            bossFreeze = true;
            if (e.bossTimer <= 0) {
              const ba = p.angle + Math.PI + (Math.random() - 0.5) * 0.8;
              const nx = Math.max(TILE * 1.8, Math.min((st.totalCols - 1.8) * TILE, p.x + Math.cos(ba) * 118));
              const ny = Math.max((st.surfaceOffset + 1.2) * TILE, Math.min((st.totalRows - 1.8) * TILE, p.y + Math.sin(ba) * 118));
              st.arcs.push({ x1: e.x, y1: e.y, x2: nx, y2: ny, life: 0.28, maxLife: 0.28 });
              e.x = nx; e.y = ny;
              this.carveSubCircle(e.x, e.y, e.r + 8);
              st.rings.push({ x: e.x, y: e.y, r: 10, maxR: 92, life: 0.32, maxLife: 0.32, color: '#22d3ee', width: 5 });
              e.bossState = 'idle'; e.bossCd = 4.0 * tierCdScale;
            }
          }
        }
      }

      const dx = bossDash ? Math.cos(e.bossAng) : (ramDash ? Math.cos(e.ramAng) : (kiteBack ? (e.x - p.x) : (targetX - e.x)));
      const dy = bossDash ? Math.sin(e.bossAng) : (ramDash ? Math.sin(e.ramAng) : (kiteBack ? (e.y - p.y) : (targetY - e.y)));
      const d = Math.hypot(dx, dy) || 1;
      let spdMult = e.stunTimer > 0 ? 0.15 : (e.patrol ? 0.52 : (isStalling ? 1.32 : 1.0));
      if (e.cryoTimer > 0 && !e.cryoImmune) {
        const cryoSlow = p.perks.cryo > 0 ? Math.max(0.32, 0.64 - this.getPerkPower('cryo') * 0.06) : 0.60;
        spdMult *= cryoSlow;
      }
      if (e.inMagma && e.fireResist) spdMult *= 1.25;        // Вогнежук прискорюється в магмі!
      if (e.lungeTimer > 0) spdMult *= 1.85;
      if (e.armed) spdMult *= 1.38;
      if (kiteBack) spdMult *= 0.72;
      if (pauseForSpit) spdMult *= 0.25;
      if (bossFreeze || ramFreeze) spdMult = 0.05;
      if (ramDash) spdMult = 2.55;
      if (bossDash) spdMult = 3.15;

      let vx = (dx / d) * e.speed * spdMult + (e.knockVx || 0);
      let vy = (dy / d) * e.speed * spdMult + (e.knockVy || 0);

      // М'яке відштовхування від ближніх стін і залишених острівців породи — жуки обтікають виступи без застрягань!
      if (!e.canDig && !(e.ambushBurrowTimer > 0) && !e.patrol && !pauseForSpit && st.subHp) {
        const subHp = st.subHp;
        const subCols = st.subCols;
        const subRows = st.subRows;
        const repR = e.r * 0.72 + 9;
        const rMin = Math.max(0, Math.floor((e.y - repR) / SUB_CELL));
        const rMax = Math.min(subRows - 1, Math.floor((e.y + repR) / SUB_CELL));
        const cMin = Math.max(0, Math.floor((e.x - repR) / SUB_CELL));
        const cMax = Math.min(subCols - 1, Math.floor((e.x + repR) / SUB_CELL));
        let pushX = 0, pushY = 0;
        for (let sr = rMin; sr <= rMax; sr++) {
          const rowOff = sr * subCols;
          const cy = (sr + 0.5) * SUB_CELL;
          for (let sc = cMin; sc <= cMax; sc++) {
            if (subHp[rowOff + sc] <= 0) continue;
            const cx = (sc + 0.5) * SUB_CELL;
            const rx = e.x - cx;
            const ry = e.y - cy;
            const rd = Math.hypot(rx, ry);
            if (rd > 0.1 && rd < repR) {
              const w = (1 - rd / repR);
              pushX += (rx / rd) * w;
              pushY += (ry / rd) * w;
            }
          }
        }
        const pMag = Math.hypot(pushX, pushY);
        if (pMag > 0.05) {
          const repStrength = e.speed * spdMult * Math.min(0.65, pMag * 0.38);
          vx += (pushX / pMag) * repStrength;
          vy += (pushY / pMag) * repStrength;
        }
      }

      // Якщо жука тимчасово притиснуло на повороті — додаємо боковий маневр уздовж дотичної
      if ((e.stuckTimer || 0) > 0.16 && !pauseForSpit) {
        const sgn = e.slideSign || (e.slideSign = Math.random() < 0.5 ? 1 : -1);
        const slideBoost = Math.min(0.95, e.stuckTimer * 2.2) * e.speed * spdMult * 0.8;
        vx += (-dy / d) * sgn * slideBoost;
        vy += (dx / d) * sgn * slideBoost;
      }

      e.knockVx = (e.knockVx || 0) * Math.pow(0.05, dt);
      e.knockVy = (e.knockVy || 0) * Math.pow(0.05, dt);

      for (const o of st.enemies) {
        if (o === e) continue;
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const sd = Math.hypot(sx, sy);
        if (sd > 0 && sd < e.r + o.r + 2) {
          vx += (sx / sd) * 70;
          vy += (sy / sd) * 70;
        }
      }

      const prevEX = e.x;
      const prevEY = e.y;
      e.x += vx * dt;
      e.y += vy * dt;

      // Плавна фізика анімації кожного жука (хід лап від реальної швидкості, плавний поворот, віддача)
      const moveSpd = Math.hypot(vx, vy);
      e.gaitPhase = (e.gaitPhase || Math.random() * 6.28) + moveSpd * dt * (e.heavy ? 0.13 : 0.18);
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 6.5);
      if (e.spitRecoil > 0) e.spitRecoil = Math.max(0, e.spitRecoil - dt * 5.0);
      if (e.diggingTimer > 0) e.diggingTimer = Math.max(0, e.diggingTimer - dt);
      const desiredFacing = pauseForSpit
        ? Math.atan2(p.y - e.y, p.x - e.x)
        : (e.patrol ? e.patrolAng : (moveSpd > 8 ? Math.atan2(vy, vx) : Math.atan2(p.y - e.y, p.x - e.x)));
      if (typeof e.facing !== 'number') {
        e.facing = desiredFacing;
      } else {
        let adiff = desiredFacing - e.facing;
        while (adiff > Math.PI) adiff -= Math.PI * 2;
        while (adiff < -Math.PI) adiff += Math.PI * 2;
        e.facing += adiff * Math.min(1, dt * 11);
      }
      if (e.type === 'pyro' || e.burnTimer > 0) {
        if (Math.random() < dt * (e.burnTimer > 0 ? 7.5 : 3.5)) {
          const ox = (Math.random() - 0.5) * e.r * 1.1;
          const oy = (Math.random() - 0.5) * e.r * 0.7;
          st.particles.push({
            x: e.x + ox, y: e.y + oy - e.r * 0.2,
            vx: (Math.random() - 0.5) * 24,
            vy: -38 - Math.random() * 48,
            life: 0.28 + Math.random() * 0.22,
            maxLife: 0.5,
            size: 2.2 + Math.random() * 1.8,
            color: Math.random() < 0.45 ? '#fef08a' : '#f97316',
            kind: 'spark',
            drag: 0.94
          });
        }
      }
      if (e.type === 'frost' || e.cryoTimer > 0) {
        if (Math.random() < dt * (e.cryoTimer > 0 ? 6.0 : 2.5)) {
          const ang = Math.random() * Math.PI * 2;
          const rad = e.r * (0.45 + Math.random() * 0.55);
          st.particles.push({
            x: e.x + Math.cos(ang) * rad, y: e.y + Math.sin(ang) * rad,
            vx: (Math.random() - 0.5) * 16,
            vy: 14 + Math.random() * 22,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
            size: 1.8 + Math.random() * 1.4,
            color: Math.random() < 0.5 ? '#e0f2fe' : '#38bdf8',
            kind: 'spark',
            drag: 0.95
          });
        }
      }

      // 1) Тверде фізичне виштовхування жука за межі корпусу бура (minDist = bodyRadius + e.r)
      let relX = e.x - p.x;
      let relY = e.y - p.y;
      let pd = Math.hypot(relX, relY);
      const minSep = bodyRadius + e.r;

      if (pd < minSep) {
        // Якщо жук раптом опинився точно в центрі (pd == 0) — штовхаємо назад від носа бура
        const nx = pd > 0.01 ? relX / pd : -noseDirX;
        const ny = pd > 0.01 ? relY / pd : -noseDirY;
        const pushOut = minSep - pd + 1.5;
        e.x += nx * pushOut;
        e.y += ny * pushOut;
        relX = e.x - p.x;
        relY = e.y - p.y;
        pd = Math.hypot(relX, relY) || minSep;
      }

      // Звичайні жуки НЕ прогризають породу (лише Копач з e.canDig або жуки із засідки під час короткого прориву!)
      const canChewRock = Boolean((e.canDig || (e.ambushBurrowTimer || 0) > 0) && !e.sealed);
      const hitWall = this.resolveSolidBlocks(e, e.r * 0.65, canChewRock);
      this.clampToMineBounds(e, e.r * 0.65);
      const actualMoved = Math.hypot(e.x - prevEX, e.y - prevEY);
      if (actualMoved > 0.25) {
        const moveAng = Math.atan2(e.y - prevEY, e.x - prevEX);
        let aDiff = moveAng - (e.faceAngle !== undefined ? e.faceAngle : moveAng);
        while (aDiff > Math.PI) aDiff -= Math.PI * 2;
        while (aDiff < -Math.PI) aDiff += Math.PI * 2;
        e.faceAngle = (e.faceAngle !== undefined ? e.faceAngle : moveAng) + aDiff * Math.min(1, dt * 11);
      }
      if (hitWall && !pauseForSpit && actualMoved < e.speed * spdMult * dt * 0.35) {
        e.stuckTimer = (e.stuckTimer || 0) + dt;
        if (e.stuckTimer > 0.50) {
          if (canChewRock) {
            // Лише Жук-Копач може прогризати шлях крізь породу
            this.carveSubCircle(e.x + (dx / d) * (e.r + 6), e.y + (dy / d) * (e.r + 6), 14);
          }
          // Звичайний жук просто міняє напрям ковзання вздовж існуючого тунелю
          e.slideSign = -(e.slideSign || 1);
          e.stuckTimer = 0.12;
        }
      } else {
        e.stuckTimer = Math.max(0, (e.stuckTimer || 0) - dt * 2.5);
      }

      // Повторна перевірка після стіни: якщо жука затисло між буром і стіною — виштовхуємо вздовж дотичної, а не всередину бура!
      relX = e.x - p.x;
      relY = e.y - p.y;
      pd = Math.hypot(relX, relY);
      if (pd < minSep * 0.92) {
        const nx = pd > 0.01 ? relX / pd : -noseDirX;
        const ny = pd > 0.01 ? relY / pd : -noseDirY;
        e.x = p.x + nx * minSep;
        e.y = p.y + ny * minSep;
        this.clampToMineBounds(e, e.r * 0.65);
        pd = minSep;
      }

      // 2) Контакт із буром: якщо увімкнений РИВОК або жук потрапив просто під обертовий шнек спереду — бур сам рве і відкидає жука!
      const dirToBugX = (e.x - p.x) / (pd || 1);
      const dirToBugY = (e.y - p.y) / (pd || 1);
      const frontDot = dirToBugX * noseDirX + dirToBugY * noseDirY;

      if (pd <= minSep + 4) {
        if (e.explodes) {
          e.hp = 0;
          this.detonateKamikaze(e);
        } else if (p.boostTimer > 0 || (hasInput && frontDot > 0.55)) {
          // Шнек / Ривок перемелює жука спереду і відкидає його!
          const ramDmg = p.boostTimer > 0 ? Math.max(24, p.baseDrillDps * 1.8) : p.baseDrillDps * 0.85;
          const kbMult = 1 - (e.kbResist || 0);
          this.damageEnemy(e, ramDmg, { isDrill: true, stun: 0.35 });
          e.knockVx = dirToBugX * 220 * kbMult;
          e.knockVy = dirToBugY * 220 * kbMult;
          this.spawnParticles(e.x, e.y, '#fde047', 6, 130, 3, 'spark');
          if (window.GameAudio && window.AppState && window.AppState.save.soundOn) window.GameAudio.bugHit();
          else this.beep(150, 0.07, 'sawtooth', 0.04, -40);
          if (window.GameHaptics) window.GameHaptics.enemyKill(false);
        } else if (e.atkCd <= 0 && p.invuln <= 0) {
          if (this.absorbAegisHit()) { e.atkCd = 0.85; continue; }
          // Укус корпусу з відскоком жука назад і повноцінним вікном невразливості (0.65с)
          e.atkCd = 0.85;
          e.stunTimer = 0.4;
          e.knockVx = dirToBugX * 185;
          e.knockVy = dirToBugY * 185;
          const bDef = (st.bestiarySave && window.getBestiaryBonuses)
            ? window.getBestiaryBonuses(st.bestiarySave, e.type).defMult
            : 1.0;
          const thornsPwr = p.perks.thorns > 0 ? this.getPerkPower('thorns') : 0;
          const thornsDef = thornsPwr > 0 ? (1 - Math.min(0.35, 0.08 + thornsPwr * 0.05)) : 1.0;
          const hitDmg = e.dmg * bDef * thornsDef;
          if (thornsPwr > 0) {
            const refMult = this.hasSynergy('iron_fortress') ? 1.5 : 1.0;
            const refDmg = p.baseTurretDmg * (0.80 + thornsPwr * 0.45) * refMult;
            this.damageEnemy(e, refDmg, { isDrill: true, stun: 0.45 });
            e.knockVx = dirToBugX * 310;
            e.knockVy = dirToBugY * 310;
            st.rings.push({ x: p.x, y: p.y, r: 12, maxR: 58, color: '#cbd5e1', life: 0.22, maxLife: 0.22, width: 4 });
            this.spawnParticles(e.x, e.y, '#e2e8f0', 7, 160, 3.0, 'spark');
          }
          const died = this.onPlayerHullHit(hitDmg, e.x, e.y, {
            invuln: 0.65,
            heavy: !!e.boss || !!e.elite,
            floaterColor: '#f87171',
            sparkColor: '#fde047',
            extraColor: '#ef4444'
          });
          if (died) return;
          if (thornsPwr > 0 && this.hasSynergy('iron_fortress') && (p.thornsHealCd || 0) <= 0 && p.hp > 0) {
            p.thornsHealCd = 2.0;
            const heal = Math.max(3, Math.round(p.maxHp * 0.03));
            p.hp = Math.min(p.maxHp, p.hp + heal);
            this.addFloater(p.x, p.y - 34, `+${heal} HP`, '#34d399', 12);
          }
        }
      }
    }

    // Фізичні частинки (2.5D підстрибування по дузі Z + відскок від підлоги) та написи
    const dragPow = Math.max(0.5, dt * 60);
    for (let i = st.particles.length - 1; i >= 0; i--) {
      const pt = st.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const df = Math.pow(pt.drag || 0.9, dragPow);
      pt.vx *= df;
      pt.vy *= df;
      if (pt.kind === 'shard' || pt.kind === 'casing') {
        pt.vz = (pt.vz || 0) - 560 * dt;
        pt.z = (pt.z || 0) + pt.vz * dt;
        if (pt.z < 0) {
          pt.z = 0;
          if (Math.abs(pt.vz) > 42) {
            pt.vz = -pt.vz * 0.44;
            pt.vx *= 0.74;
            pt.vy *= 0.74;
          } else {
            pt.vz = 0;
          }
        }
      }
      if (pt.vrot) pt.rot = (pt.rot || 0) + pt.vrot * dt;
      pt.life -= dt;
      if (pt.life <= 0) st.particles.splice(i, 1);
    }

    // Золоті й янтарні самородки: підстрибують по 2.5D-дузі з відскоком і з прискоренням примагнічуються в корпус бура!
    if (st.nuggetSfxCd > 0) st.nuggetSfxCd = Math.max(0, st.nuggetSfxCd - dt);
    if (p.nuggetFlash > 0) p.nuggetFlash = Math.max(0, p.nuggetFlash - dt);
    if (st.goldNuggets && st.goldNuggets.length > 0) {
      for (let i = st.goldNuggets.length - 1; i >= 0; i--) {
        const n = st.goldNuggets[i];
        n.age += dt;
        n.rot += n.vrot * dt;
        if (n.delay > 0) {
          n.delay -= dt;
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          const ndf = Math.pow(0.92, dragPow);
          n.vx *= ndf;
          n.vy *= ndf;
          n.vz = (n.vz || 0) - 640 * dt;
          n.z = (n.z || 0) + n.vz * dt;
          if (n.z < 0) {
            n.z = 0;
            n.vz = Math.abs(n.vz) > 45 ? -n.vz * 0.48 : 0;
            n.vx *= 0.76;
            n.vy *= 0.76;
          }
        } else {
          const dx = p.x - n.x;
          const dy = p.y - n.y;
          const d = Math.hypot(dx, dy);
          if (d <= 22 || n.age > 2.0) {
            st.goldNuggets.splice(i, 1);
            p.nuggetFlash = 0.14;
            this.spawnParticles(p.x + (Math.random() - 0.5) * 14, p.y + (Math.random() - 0.5) * 14, n.isAmber ? '#fdba74' : '#fef08a', 2, 95, 2.8, 'spark');
            if (st.nuggetSfxCd <= 0) {
              st.nuggetSfxCd = 0.048;
              const pitch = (n.isAmber ? 780 : 660) + Math.min(280, Math.floor(n.age * 320));
              this.beep(pitch, 0.055, 'triangle', 0.036, 120);
            }
            continue;
          }
          const nx = dx / Math.max(0.001, d);
          const ny = dy / Math.max(0.001, d);
          const pullSpd = Math.min(920, 310 + n.age * 1180);
          const steer = Math.min(1, dt * (11 + n.age * 14));
          n.vx += (nx * pullSpd - n.vx) * steer;
          n.vy += (ny * pullSpd - n.vy) * steer;
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          n.z = (n.z || 0) + (8 - (n.z || 0)) * Math.min(1, dt * 10);
        }
      }
    }
    for (let i = st.floaters.length - 1; i >= 0; i--) {
      const fl = st.floaters[i];
      if (fl.vx) fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      if (fl.gy) fl.vy += fl.gy * dt;
      fl.life -= dt;
      if (fl.life <= 0) st.floaters.splice(i, 1);
    }
    if (st.shake > 0) st.shake = Math.max(0, st.shake - 26 * dt);
    if (st.shaderPulse > 0) st.shaderPulse = Math.max(0, st.shaderPulse - 3.6 * dt);
    if (st.shockwave) {
      st.shockwave.t += dt;
      if (st.shockwave.t >= st.shockwave.dur) st.shockwave = null;
    }
    st.camKickX = (st.camKickX || 0) * Math.max(0, 1 - dt * 14);
    st.camKickY = (st.camKickY || 0) * Math.max(0, 1 - dt * 14);

    // Плавна камера без підстрибування та коливань (критично-демпфоване слідування)
    const worldW = st.totalCols * TILE;
    const worldH = st.totalRows * TILE;
    const leadX = Math.cos(p.angle) * 20 + (p.vx || 0) * 0.14;
    const leadY = Math.sin(p.angle) * 28 + (p.vy || 0) * 0.14;
    let targetCamX = p.x + leadX;
    let targetCamY = p.y + leadY;

    if (worldW > this.viewW) {
      const halfW = this.viewW / 2;
      targetCamX = Math.max(halfW, Math.min(worldW - halfW, targetCamX));
    } else {
      targetCamX = worldW / 2;
    }
    const halfH = this.viewH / 2;
    targetCamY = Math.max(halfH, Math.min(worldH - halfH, targetCamY));

    const camAlpha = 1 - Math.exp(-8.5 * dt);
    st.camX += (targetCamX - st.camX) * camAlpha;
    st.camY += (targetCamY - st.camY) * camAlpha;

    if (window.GameAudio && typeof window.GameAudio.setBgmMode === 'function') {
      const hasBoss = st.enemies && st.enemies.some(e => e.boss);
      const isIntense = Boolean(st.extraction || st.hiveFrenzy || (st.enemies && st.enemies.length >= 16));
      window.GameAudio.setBgmMode(hasBoss ? 'mine_boss' : (isIntense ? 'mine_intense' : 'mine_calm'));
    }

    if (window.AppUI) {
      window.AppUI.syncMineHUD(st, isStalling);
    }
  },

  finishRun(won) {
    this.active = false;
    this.paused = false;
    this.pointer.active = false;
    if (window.GameAudio) {
      window.GameAudio.stopDrillLoop();
      if (typeof window.GameAudio.setBgmMode === 'function') window.GameAudio.setBgmMode('town');
    }
    const st = this.state;
    const finalGold = won ? st.runGold : Math.floor(st.runGold * 0.5);
    if (this.onRunEnd) {
      this.onRunEnd({
        won,
        mineLevel: st.mineLevel || 1,
        isDailyRun: Boolean(st.isDailyRun),
        rigId: (st.player && st.player.rigId) || 'standard',
        synergiesCount: (st.player && st.player.activeSynergies) ? st.player.activeSynergies.size : 0,
        goldEarned: finalGold,
        rawGold: st.runGold,
        goldStats: Object.assign({ veins: 0, chests: 0, burrows: 0, boss: 0, extraction: 0 }, st.goldStats || {}),
        dmgStats: Object.assign({}, st.dmgStats || {}),
        elapsed: st.elapsed || 0,
        ingotsEarned: st.runIngots || 0,
        killsByType: Object.assign({}, st.runKills || {}),
        veinsMined: st.runVeins || 0,
        burrowsDestroyed: st.runBurrows || 0,
        chestsOpened: st.runChests || 0,
        bossesKilled: st.runBosses || 0,
        artifactsFound: [...st.runArtifacts],
        maxDepth: st.maxDepthReached
      });
    }
  },

  ensureBackdropPatterns(ctx) {
    const tfImg = window.getLoadedImage('blocks.tunnelFloor');
    if (tfImg && !this.tunnelFloorFromArt) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const tctx = c.getContext('2d');
      tctx.drawImage(tfImg, 0, 0, 256, 256);
      // Приглушений пильно-коричневий/сланцевий відтінок (орієнтир #38302A) для чіткого контрасту жуків і слідів гусениць
      try {
        const imgData = tctx.getImageData(0, 0, 256, 256);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i]     = Math.min(255, Math.round(d[i] * 0.92 + 12));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.96 + 12));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * 1.02 + 12));
        }
        tctx.putImageData(imgData, 0, 0);
      } catch (e) {
        tctx.fillStyle = 'rgba(138, 122, 108, 0.24)';
        tctx.fillRect(0, 0, 256, 256);
      }
      this.tunnelFloorPat = ctx.createPattern(c, 'repeat');
      this.tunnelFloorFromArt = true;
    }
    const swImg = window.getLoadedImage('blocks.shaftWall');
    if (swImg && !this.wallPlateFromArt) {
      const c = document.createElement('canvas');
      c.width = 192; c.height = 192;
      c.getContext('2d').drawImage(swImg, 0, 0, 192, 192);
      this.wallPlatePat = ctx.createPattern(c, 'repeat');
      this.wallPlateFromArt = true;
    }
    if (!this.tunnelFloorPat) {
      this.tunnelFloorPat = '#38302a';
    }
    if (!this.wallPlatePat) {
      this.wallPlatePat = '#1b2027';
    }
  },

  markChunkDirty(r) {
    const st = this.state;
    if (!st || !st.chunks) return;
    const cMin = Math.max(0, Math.floor((r - 1) / CHUNK_ROWS));
    const cMax = Math.floor((r + 1) / CHUNK_ROWS);
    for (let ci = cMin; ci <= cMax; ci++) {
      const chunk = st.chunks.get(ci);
      if (chunk) chunk.needsRebuild = true;
    }
  },

  carveSubCircle(wx, wy, radius) {
    const st = this.state;
    if (!st || !st.subHp) return;
    const subHp = st.subHp;
    const subCols = st.subCols;
    const subRows = st.subRows;
    const minSr = Math.max(st.surfaceOffset * SUB, Math.floor((wy - radius) / SUB_CELL));
    const maxSr = Math.min(subRows - SUB - 1, Math.floor((wy + radius) / SUB_CELL));
    const minSc = Math.max(SUB, Math.floor((wx - radius) / SUB_CELL));
    const maxSc = Math.min(subCols - SUB - 1, Math.floor((wx + radius) / SUB_CELL));
    let carvedAny = false;
    for (let sr = minSr; sr <= maxSr; sr++) {
      const rowOff = sr * subCols;
      const cy = (sr + 0.5) * SUB_CELL;
      for (let sc = minSc; sc <= maxSc; sc++) {
        const idx = rowOff + sc;
        if (subHp[idx] <= 0) continue;
        const cx = (sc + 0.5) * SUB_CELL;
        if (Math.hypot(cx - wx, cy - wy) <= radius) {
          subHp[idx] = 0;
          carvedAny = true;
        }
      }
    }
    if (carvedAny) {
      this.stampChunkCarve(wx, wy, radius + 3);
    }
  },

  stampChunkCarve(wx, wy, radius) {
    const st = this.state;
    if (!st || !st.chunks) return;
    const pad = radius + 12;
    const cMin = Math.max(0, Math.floor((wy - pad) / (CHUNK_ROWS * TILE)));
    const cMax = Math.floor((wy + pad) / (CHUNK_ROWS * TILE));
    for (let ci = cMin; ci <= cMax; ci++) {
      const chunk = st.chunks.get(ci);
      if (!chunk) continue;
      const ly = wy - ci * CHUNK_ROWS * TILE;
      const cctx = chunk.ctx;
      cctx.save();
      // 1) Чіткий об'ємний ободок-кромка породи по краю тунелю (замість розмитої чорної тіні)
      cctx.globalCompositeOperation = 'source-atop';
      cctx.fillStyle = 'rgba(20, 14, 9, 0.26)';
      cctx.beginPath();
      cctx.arc(wx + 0.9, ly + 1.3, radius + 6.4, 0, Math.PI * 2);
      cctx.fill();
      cctx.fillStyle = 'rgba(244, 218, 178, 0.36)';
      cctx.beginPath();
      cctx.arc(wx - 1.3, ly - 1.6, radius + 4.4, 0, Math.PI * 2);
      cctx.fill();
      cctx.fillStyle = 'rgba(24, 16, 11, 0.84)';
      cctx.beginPath();
      cctx.arc(wx + 0.5, ly + 0.7, radius + 2.3, 0, Math.PI * 2);
      cctx.fill();
      // 2) Плавний органічний виріз породи
      cctx.globalCompositeOperation = 'destination-out';
      cctx.fillStyle = '#000';
      cctx.beginPath();
      cctx.arc(wx, ly, radius, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
      chunk.dirty = true;
    }
  },

  getDeepRockTexture(bType, def) {
    if (!this._deepRockCache) this._deepRockCache = {};
    if (this._deepRockCache[bType]) return this._deepRockCache[bType];

    const S = 288; // 6 * 48px — matches tilesPerTex = 6 seamlessly
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const ctx = cv.getContext('2d');

    // Deterministic PRNG per rock type
    let seed = (bType * 2654435761) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Base fill
    ctx.fillStyle = def.fill;
    ctx.fillRect(0, 0, S, S);

    // Helper for seamless edge wrapping
    const wrapDraw = (x, y, margin, fn) => {
      const xs = [0];
      const ys = [0];
      if (x < margin) xs.push(S);
      else if (x > S - margin) xs.push(-S);
      if (y < margin) ys.push(S);
      else if (y > S - margin) ys.push(-S);
      for (let i = 0; i < xs.length; i++) {
        for (let j = 0; j < ys.length; j++) {
          fn(x + xs[i], y + ys[j]);
        }
      }
    };

    // Soft organic mottled patches (shade & hi)
    for (let i = 0; i < 42; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 16 + rand() * 34;
      const col = i % 3 === 0 ? def.hi : def.shade;
      const alpha = i % 3 === 0 ? 0.14 : 0.24;
      wrapDraw(x, y, r + 2, (wx, wy) => {
        const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    if (bType >= 18 && bType <= 22) {
      // Crystalline / Gem layers: faceted crystal clusters with bright specular edges
      for (let i = 0; i < 28; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const rx = 10 + rand() * 18;
        const ry = 6 + rand() * 12;
        const ang = rand() * Math.PI * 2;
        wrapDraw(x, y, rx + 6, (wx, wy) => {
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(-rx, 0);
          ctx.lineTo(-rx * 0.3, -ry);
          ctx.lineTo(rx * 0.65, -ry * 0.7);
          ctx.lineTo(rx, 0);
          ctx.lineTo(rx * 0.45, ry);
          ctx.lineTo(-rx * 0.5, ry * 0.75);
          ctx.closePath();
          ctx.globalAlpha = 0.42;
          ctx.fillStyle = i % 2 === 0 ? def.shade : def.hi;
          ctx.fill();
          ctx.globalAlpha = 0.68;
          ctx.strokeStyle = def.chip;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // Inner specular ridge
          ctx.beginPath();
          ctx.moveTo(-rx * 0.55, 0);
          ctx.lineTo(rx * 0.55, -ry * 0.25);
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
        });
      }
    } else if (bType >= 23) {
      // Magmatic / Exotic Core layers: dark armored plates + glowing energy fissures
      ctx.save();
      for (let i = 0; i < 18; i++) {
        let x = rand() * S;
        let y = rand() * S;
        let ang = rand() * Math.PI * 2;
        const segs = 4 + Math.floor(rand() * 4);
        const pts = [[x, y]];
        for (let s = 0; s < segs; s++) {
          ang += (rand() - 0.5) * 1.1;
          const len = 14 + rand() * 22;
          x += Math.cos(ang) * len;
          y += Math.sin(ang) * len;
          pts.push([x, y]);
        }
        for (let ox = -S; ox <= S; ox += S) {
          for (let oy = -S; oy <= S; oy += S) {
            ctx.beginPath();
            ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
            for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] + ox, pts[k][1] + oy);
            ctx.globalAlpha = 0.32;
            ctx.strokeStyle = def.hi;
            ctx.lineWidth = 5.5;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.globalAlpha = 0.85;
            ctx.strokeStyle = def.chip;
            ctx.lineWidth = 1.7;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    } else if (bType >= 9) {
      // Metallic / Ore layers: fractured strata + gleaming mineral veins & flecks
      for (let i = 0; i < 20; i++) {
        const y = rand() * S;
        const h = 4 + rand() * 10;
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = i % 2 === 0 ? def.shade : def.hi;
        ctx.fillRect(0, y, S, h);
        ctx.restore();
      }
      for (let i = 0; i < 56; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const sz = 2.5 + rand() * 6;
        const ang = rand() * Math.PI;
        wrapDraw(x, y, sz + 4, (wx, wy) => {
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(ang);
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = i % 3 === 0 ? def.chip : def.hi;
          ctx.fillRect(-sz, -sz * 0.45, sz * 2, sz * 0.9);
          ctx.restore();
        });
      }
    } else {
      // Sedimentary / Slate / Granite / Basalt (5..8): layered rock bands & angular cracks
      for (let i = 0; i < 24; i++) {
        const y = rand() * S;
        const h = 5 + rand() * 14;
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = i % 2 === 0 ? def.shade : def.hi;
        ctx.fillRect(0, y, S, h);
        ctx.restore();
      }
    }

    // Universal geological fractures & fine mineral grit for tactile depth
    ctx.save();
    for (let i = 0; i < 26; i++) {
      let x = rand() * S;
      let y = rand() * S;
      let ang = rand() * Math.PI * 2;
      const pts = [[x, y]];
      for (let s = 0; s < 3; s++) {
        ang += (rand() - 0.5) * 1.25;
        const len = 10 + rand() * 18;
        x += Math.cos(ang) * len;
        y += Math.sin(ang) * len;
        pts.push([x, y]);
      }
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          ctx.beginPath();
          ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] + ox, pts[k][1] + oy);
          ctx.globalAlpha = 0.46;
          ctx.strokeStyle = def.shade;
          ctx.lineWidth = 2.0;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pts[0][0] + ox + 1, pts[0][1] + oy + 1);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] + ox + 1, pts[k][1] + oy + 1);
          ctx.globalAlpha = 0.22;
          ctx.strokeStyle = def.hi;
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }
      }
    }
    for (let i = 0; i < 160; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 0.8 + rand() * 2.2;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = i % 3 === 0 ? def.hi : def.shade;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this._deepRockCache[bType] = cv;
    return cv;
  },

  getRockPatternCanvas(bType) {
    if (!this._rockCanvasCache) this._rockCanvasCache = {};
    const def = BLOCK_DEFS[bType] || BLOCK_DEFS[B_SAND];
    const img = (def.asset && window.getLoadedImage(def.asset)) || this.getDeepRockTexture(bType, def);
    const cached = this._rockCanvasCache[bType];
    if (cached && cached.img === img) return cached.canvas;
    const S = 288; // 6 * TILE (48px) — безшовний 1:1 світовий масштаб
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const tctx = cv.getContext('2d');
    if (img && (img.naturalWidth || img.width) > 0) {
      tctx.drawImage(img, 0, 0, S, S);
      // Приглушуємо надто яскраві жовто-золотисті цятки у фоновій породі (сірка тощо), щоб справжні багаті жили золота чітко виділялись!
      if (bType === 13 || bType === 9 || bType === 30) {
        try {
          const imgData = tctx.getImageData(0, 0, S, S);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            if (r > 135 && g > 110 && (r - b) > 55) {
              const lum = r * 0.34 + g * 0.52 + b * 0.14;
              d[i]     = Math.round(r * 0.56 + lum * 0.32);
              d[i + 1] = Math.round(g * 0.54 + lum * 0.33);
              d[i + 2] = Math.round(b * 0.72 + lum * 0.24);
            }
          }
          tctx.putImageData(imgData, 0, 0);
        } catch (e) {
          tctx.fillStyle = 'rgba(42, 36, 28, 0.22)';
          tctx.fillRect(0, 0, S, S);
        }
      }
    } else {
      tctx.fillStyle = def.fill;
      tctx.fillRect(0, 0, S, S);
    }
    this._rockCanvasCache[bType] = { img, canvas: cv };
    return cv;
  },

  ensureChunk(chunkIdx) {
    const st = this.state;
    const r0 = chunkIdx * CHUNK_ROWS;
    const r1 = Math.min(st.totalRows, r0 + CHUNK_ROWS);
    const rCheckStart = Math.max(st.surfaceOffset, r0 - 2);
    const rCheckEnd = Math.min(st.totalRows - 1, r1 + 1);

    // Збираємо ключ готовності ВСІХ порід, що реально присутні в цьому чанку та сусідніх рядах
    const seenTypes = new Set();
    for (let r = rCheckStart; r <= rCheckEnd; r++) {
      const row = st.grid[r];
      if (!row) continue;
      for (let c = 1; c < st.totalCols - 1; c++) {
        const bt = row[c].type;
        if (bt > 0 && bt !== B_WALL) seenTypes.add(bt);
      }
    }
    let artReadyKey = '';
    const sortedTypes = Array.from(seenTypes).sort((a, b) => a - b);
    for (let i = 0; i < sortedTypes.length; i++) {
      const bt = sortedTypes[i];
      const def = BLOCK_DEFS[bt];
      artReadyKey += `${bt}:${(def && def.asset && window.getLoadedImage(def.asset)) ? 1 : 0},`;
    }

    const existing = st.chunks.get(chunkIdx);
    if (existing && !existing.needsRebuild && existing.artReadyKey === artReadyKey) return existing;

    const chunkW = st.totalCols * TILE;
    const chunkH = Math.max(TILE, (r1 - r0) * TILE);

    const canvas = existing ? existing.canvas : document.createElement('canvas');
    if (canvas.width !== chunkW) canvas.width = chunkW;
    if (canvas.height !== chunkH) canvas.height = chunkH;
    const cctx = canvas.getContext('2d');
    cctx.clearRect(0, 0, chunkW, chunkH);

    // Локальний кеш CanvasPattern для цього контексту (1:1 безшовна заливка без квадратних стиків)
    const patCache = {};
    const getPat = (bType) => {
      if (patCache[bType] !== undefined) return patCache[bType];
      const cv = this.getRockPatternCanvas(bType);
      const p = cctx.createPattern(cv, 'repeat');
      patCache[bType] = p;
      return p;
    };

    // Детермінована домінуюча порода ряду (однакова в сусідніх чанках)
    const domCache = {};
    const getRowDomType = (rowIdx) => {
      if (domCache[rowIdx] !== undefined) return domCache[rowIdx];
      const row = st.grid[rowIdx];
      if (!row || rowIdx < st.surfaceOffset) { domCache[rowIdx] = B_SAND; return B_SAND; }
      const counts = {};
      let domType = B_SAND, domCnt = 0;
      for (let c = 1; c < st.totalCols - 1; c++) {
        const bt = row[c].type;
        if (bt > 0 && bt !== B_WALL) {
          counts[bt] = (counts[bt] || 0) + 1;
          if (counts[bt] > domCnt) { domCnt = counts[bt]; domType = bt; }
        }
      }
      domCache[rowIdx] = domType;
      return domType;
    };

    const chunkY = r0 * TILE;
    const playLeft = TILE;
    const playW = (st.totalCols - 2) * TILE;

    // 1а) Суцільна безшовна заливка базових шарів породи в єдиній світовій системі координат (без потайлового обрізання!)
    cctx.save();
    cctx.translate(0, -chunkY);
    let runStartR = -1;
    let runType = -1;
    const flushBaseRun = (endR) => {
      if (runStartR < 0 || runType <= 0) return;
      const pat = getPat(runType);
      cctx.fillStyle = pat || (BLOCK_DEFS[runType] ? BLOCK_DEFS[runType].fill : '#57534e');
      cctx.fillRect(playLeft, runStartR * TILE, playW, (endR - runStartR) * TILE);
      runStartR = -1;
      runType = -1;
    };
    for (let r = r0; r < r1; r++) {
      if (r < st.surfaceOffset) continue;
      // Перевіряємо чи ряд не є нижнім незруйновним дном (B_WALL)
      if (r >= st.totalRows - 1) {
        flushBaseRun(r);
        continue;
      }
      const domType = getRowDomType(r);
      if (domType !== runType) {
        flushBaseRun(r);
        runStartR = r;
        runType = domType;
      }
    }
    flushBaseRun(Math.min(r1, st.totalRows - 1));

    // 1б) Природні хвилясті геологічні межі між шарами та органічні виходи інших порід (без розмитих градієнтних плям і без обрізання по сітці!)
    cctx.globalCompositeOperation = 'source-atop';
    const seamStep = 16;
    const playRight = playLeft + playW;
    for (let r = Math.max(st.surfaceOffset + 1, rCheckStart); r <= Math.min(st.totalRows - 2, rCheckEnd); r++) {
      const prevDom = getRowDomType(r - 1);
      const curDom = getRowDomType(r);
      if (prevDom === curDom) continue;
      const baseY = r * TILE;
      if (baseY + 34 < chunkY || baseY - 34 > chunkY + chunkH) continue;
      // Верхній шар хвилясто заходить униз
      const patPrev = getPat(prevDom);
      cctx.fillStyle = patPrev || (BLOCK_DEFS[prevDom] ? BLOCK_DEFS[prevDom].fill : '#57534e');
      cctx.beginPath();
      cctx.moveTo(playLeft, baseY - 28);
      for (let wx = playLeft; wx <= playRight; wx += seamStep) {
        const wy = baseY + Math.sin(wx * 0.017 + r * 1.9) * 14 + Math.cos(wx * 0.043 - r * 0.8) * 7 + Math.sin(wx * 0.088 + r * 3.1) * 3.5;
        cctx.lineTo(wx, wy);
      }
      cctx.lineTo(playRight, baseY - 28);
      cctx.closePath();
      cctx.fill();

      // Нижній шар хвилясто заходить угору
      const patCur = getPat(curDom);
      cctx.fillStyle = patCur || (BLOCK_DEFS[curDom] ? BLOCK_DEFS[curDom].fill : '#57534e');
      cctx.beginPath();
      cctx.moveTo(playLeft, baseY + 28);
      for (let wx = playLeft; wx <= playRight; wx += seamStep) {
        const wy = baseY + Math.sin(wx * 0.017 + r * 1.9) * 14 + Math.cos(wx * 0.043 - r * 0.8) * 7 + Math.sin(wx * 0.088 + r * 3.1) * 3.5;
        cctx.lineTo(wx, wy);
      }
      cctx.lineTo(playRight, baseY + 28);
      cctx.closePath();
      cctx.fill();
    }

    // Органічні скельні включення (зберігаємо гряди та жили іншої породи, прибираємо зайвий дрібний поодинокий шум)
    for (let r = rCheckStart; r <= Math.min(st.totalRows - 2, rCheckEnd); r++) {
      const row = st.grid[r];
      if (!row) continue;
      const domType = getRowDomType(r);
      const cyBase = (r + 0.5) * TILE;
      if (cyBase + 46 < chunkY || cyBase - 46 > chunkY + chunkH) continue;
      for (let c = 1; c < st.totalCols - 1; c++) {
        const bt = row[c].type;
        if (bt <= 0 || bt === B_WALL || bt === domType) continue;
        const h = Math.imul(r * 73856093 ^ c * 19349663, 2654435761) >>> 0;
        // Якщо це поодинокий ізольований блок без сусідів тієї ж породи — залишаємо лише ~25% для чистого фону
        const hasSameNeighbor =
          (row[c - 1] && row[c - 1].type === bt) ||
          (row[c + 1] && row[c + 1].type === bt) ||
          (st.grid[r - 1] && st.grid[r - 1][c] && st.grid[r - 1][c].type === bt) ||
          (st.grid[r + 1] && st.grid[r + 1][c] && st.grid[r + 1][c].type === bt);
        if (!hasSameNeighbor && (h & 3) !== 0) continue;
        const jx = (((h & 255) / 255) - 0.5) * 14;
        const jy = ((((h >> 8) & 255) / 255) - 0.5) * 14;
        const cx = (c + 0.5) * TILE + jx;
        const cy = cyBase + jy;
        const baseRad = 27 + (((h >> 16) & 63) / 63) * 10;
        const pat = getPat(bt);
        cctx.fillStyle = pat || (BLOCK_DEFS[bt] ? BLOCK_DEFS[bt].fill : '#57534e');
        cctx.beginPath();
        const verts = 10;
        for (let vi = 0; vi < verts; vi++) {
          const ang = (vi / verts) * Math.PI * 2 + ((h >> 22) & 15) * 0.08;
          const n = Math.sin(ang * 3 + (h & 31)) * 0.16 + Math.cos(ang * 2 - ((h >> 5) & 31)) * 0.12;
          const rr = baseRad * (1 + n);
          const vx = cx + Math.cos(ang) * rr;
          const vy = cy + Math.sin(ang) * rr;
          if (vi === 0) cctx.moveTo(vx, vy);
          else cctx.lineTo(vx, vy);
        }
        cctx.closePath();
        cctx.fill();
      }
    }
    cctx.restore();

    // 2) Вирізаємо всі прориті мікро-комірки (subHp === 0) плавними органічними колами + чітким ободком-кромкою породи!
    const subHp = st.subHp;
    const subCols = st.subCols;
    const subRows = st.subRows;
    const sr0 = Math.max(st.surfaceOffset * SUB, r0 * SUB - 2);
    const sr1 = Math.min(subRows - 1, r1 * SUB + 2);

    // Збираємо граничні порожні мікро-комірки один раз для чіткого 3D-ободка породи
    const rimPts = [];
    for (let sr = sr0; sr <= sr1; sr++) {
      const rowOff = sr * subCols;
      const ly = (sr + 0.5) * SUB_CELL - chunkY;
      for (let sc = SUB; sc < subCols - SUB; sc++) {
        if (subHp[rowOff + sc] !== 0) continue;
        if (
          sr > 0 && sr < subRows - 1 &&
          subHp[rowOff + sc - 1] === 0 && subHp[rowOff + sc + 1] === 0 &&
          subHp[rowOff - subCols + sc] === 0 && subHp[rowOff + subCols + sc] === 0
        ) continue;
        rimPts.push((sc + 0.5) * SUB_CELL, ly);
      }
    }

    cctx.save();
    cctx.globalCompositeOperation = 'source-atop';
    if (rimPts.length > 0) {
      // Прохід 2а-1: компактне заземлення кромки без широкої чорної розмитої тіні
      cctx.fillStyle = 'rgba(20, 14, 9, 0.26)';
      cctx.beginPath();
      for (let i = 0; i < rimPts.length; i += 2) {
        const wx = rimPts[i] + 1.0, ly = rimPts[i + 1] + 1.4;
        cctx.moveTo(wx + 19.0, ly);
        cctx.arc(wx, ly, 19.0, 0, Math.PI * 2);
      }
      cctx.fill();

      // Прохід 2а-2: чіткий світлий обідок-скол породи по контуру вирізаного тунелю (об'єм!)
      cctx.fillStyle = 'rgba(244, 218, 178, 0.36)';
      cctx.beginPath();
      for (let i = 0; i < rimPts.length; i += 2) {
        const wx = rimPts[i] - 1.4, ly = rimPts[i + 1] - 1.7;
        cctx.moveTo(wx + 16.6, ly);
        cctx.arc(wx, ly, 16.6, 0, Math.PI * 2);
      }
      cctx.fill();

      // Прохід 2а-3: виразна темна кромка зрізу породи на самому стику з підлогою
      cctx.fillStyle = 'rgba(24, 16, 11, 0.84)';
      cctx.beginPath();
      for (let i = 0; i < rimPts.length; i += 2) {
        const wx = rimPts[i] + 0.5, ly = rimPts[i + 1] + 0.7;
        cctx.moveTo(wx + 14.8, ly);
        cctx.arc(wx, ly, 14.8, 0, Math.PI * 2);
      }
      cctx.fill();
    }

    // Прохід 2б: плавне органічне вирізання породи
    cctx.globalCompositeOperation = 'destination-out';
    cctx.fillStyle = '#000';
    cctx.beginPath();
    for (let sr = sr0; sr <= sr1; sr++) {
      const rowOff = sr * subCols;
      const ly = (sr + 0.5) * SUB_CELL - chunkY;
      for (let sc = SUB; sc < subCols - SUB; sc++) {
        if (subHp[rowOff + sc] !== 0) continue;
        const wx = (sc + 0.5) * SUB_CELL;
        const j = (((sr * 73856093) ^ (sc * 19349663)) & 7) - 3.5;
        const rad = 12.6 + j * 0.35;
        cctx.moveTo(wx + rad, ly);
        cctx.arc(wx, ly, rad, 0, Math.PI * 2);
      }
    }
    cctx.fill();
    cctx.restore();

    const chunkObj = { canvas, ctx: cctx, artReadyKey, chunkY, dirty: true, needsRebuild: false };
    st.chunks.set(chunkIdx, chunkObj);

    // Вивантажуємо далекі чанки, щоб економити пам'ять на телефоні
    if (st.chunks.size > 10) {
      for (const k of st.chunks.keys()) {
        if (Math.abs(k - chunkIdx) > 5) st.chunks.delete(k);
      }
    }
    return chunkObj;
  },

  draw() {
    if (!this.state) return;
    if (this.usePixi && window.MinePixiEngine && window.MinePixiEngine.ready) {
      window.MinePixiEngine.render(this);
      return;
    }
    if (!this.ctx) return;
    const ctx = this.ctx;
    const st = this.state;
    const p = st.player;
    const w = this.viewW || this.canvas.width;
    const h = this.viewH || this.canvas.height;
    this.ensureBackdropPatterns(ctx);

    ctx.fillStyle = '#14100d';
    ctx.fillRect(0, 0, w, h);

    const sx = (Math.random() - 0.5) * st.shake * 2;
    const sy = (Math.random() - 0.5) * st.shake * 2;

    ctx.save();
    ctx.translate(Math.floor(w / 2 - st.camX + sx), Math.floor(h / 2 - st.camY + sy));

    const startR = Math.max(0, Math.floor((st.camY - h / 2) / TILE) - 1);
    const endR = Math.min(st.totalRows - 1, Math.ceil((st.camY + h / 2) / TILE) + 1);
    const startC = Math.max(0, Math.floor((st.camX - w / 2) / TILE) - 1);
    const endC = Math.min(st.totalCols - 1, Math.ceil((st.camX + w / 2) / TILE) + 1);

    // 1) Безшовна текстура підземної породи-підлоги (відкривається під кожним зруйнованим шаром!)
    ctx.fillStyle = this.tunnelFloorPat || '#38302a';
    ctx.fillRect(startC * TILE, startR * TILE, (endC - startC + 1) * TILE, (endR - startR + 1) * TILE);

    // 2) Стартовий індустріальний шлюз спуску з анімованими броневоротами (ряди 0..surfaceOffset-1)
    const midC = Math.ceil((st.totalCols - 2) / 2);
    const bayX = (midC - 3) * TILE;
    const bayW = 7 * TILE;
    const bayH = st.surfaceOffset * TILE;
    const bayImg = window.getLoadedImage('blocks.launchBay');
    if (startR < st.surfaceOffset) {
      if (bayImg) {
        ctx.drawImage(bayImg, bayX, 0, bayW, bayH);
        // Анімація розсувних броневоріт у верхній частині шлюзу (з оригінального арту!)
        const open = st.doorOpen || 0;
        if (open > 0.005) {
          const iw = bayImg.naturalWidth;
          const ih = bayImg.naturalHeight;
          const dx0 = bayX + bayW * 0.335;
          const dy0 = bayH * 0.055;
          const dw = bayW * 0.330;
          const dh = bayH * 0.135;
          const shift = open * (dw * 0.48);

          ctx.save();
          ctx.beginPath();
          ctx.rect(dx0, dy0, dw, dh);
          ctx.clip();
          // Глибокий освітлений ангарний коридор за відкритими воротами (без глухої чорної діри)
          const gateGrad = ctx.createLinearGradient(dx0, dy0, dx0, dy0 + dh);
          gateGrad.addColorStop(0, '#2a1f16');
          gateGrad.addColorStop(0.55, '#191410');
          gateGrad.addColorStop(1, '#221c17');
          ctx.fillStyle = gateGrad;
          ctx.fillRect(dx0, dy0, dw, dh);
          // Продовження рейок всередині шлюзу
          ctx.fillStyle = 'rgba(180, 140, 90, 0.25)';
          ctx.fillRect(dx0 + dw * 0.36, dy0, 2, dh);
          ctx.fillRect(dx0 + dw * 0.64 - 2, dy0, 2, dh);
          // Ліва стулка броневоріт їде вліво
          ctx.drawImage(bayImg, iw * 0.335, ih * 0.055, iw * 0.165, ih * 0.135, dx0 - shift, dy0, dw * 0.5, dh);
          // Права стулка броневоріт їде вправо
          ctx.drawImage(bayImg, iw * 0.500, ih * 0.055, iw * 0.165, ih * 0.135, dx0 + dw * 0.5 + shift, dy0, dw * 0.5, dh);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#242930';
        ctx.fillRect(bayX, 0, bayW, bayH);
      }
    }

    // 3) Суцільний органічний масив породи по чанках (0 квадратних сходинок, об'ємна кромка тунелів!)
    const firstChunk = Math.max(0, Math.floor(startR / CHUNK_ROWS));
    const lastChunk = Math.floor(endR / CHUNK_ROWS);
    for (let ci = firstChunk; ci <= lastChunk; ci++) {
      const chunk = this.ensureChunk(ci);
      if (chunk) {
        ctx.drawImage(chunk.canvas, 0, chunk.chunkY);
      }
    }

    // 4) Вбудовані золоті та янтарні жили прямо в товщі породи
    if (st.veins && st.veins.length > 0) {
      const goldImg = window.getLoadedImage('blocks.goldOverlay');
      const amberImg = window.getLoadedImage('blocks.amberVein');
      const minVisY = st.camY - h / 2 - 48;
      const maxVisY = st.camY + h / 2 + 48;
      const minVisX = st.camX - w / 2 - 48;
      const maxVisX = st.camX + w / 2 + 48;
      for (let i = 0; i < st.veins.length; i++) {
        const v = st.veins[i];
        if (v.collected) continue;
        if (v.y < minVisY || v.y > maxVisY || v.x < minVisX || v.x > maxVisX) continue;
        const img = v.type === 'amber' ? amberImg : goldImg;
        const pulse = 0.94 + Math.sin(st.elapsed * 3.8 + i * 1.3) * 0.06;
        const sz = v.r * 2.15 * (v.flash > 0 ? 1.12 : pulse);
        ctx.save();
        ctx.translate(v.x, v.y);
        // М'яке внутрішнє сяйво жили, щоб гравець бачив її в товщі породи й закладав віраж
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, v.r * 1.45);
        glow.addColorStop(0, v.type === 'amber' ? 'rgba(251, 146, 60, 0.34)' : 'rgba(250, 204, 21, 0.28)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, v.r * 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(v.rot);
        if (img) {
          ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
        } else {
          ctx.fillStyle = v.type === 'amber' ? '#fb923c' : '#facc15';
          ctx.beginPath();
          ctx.arc(0, 0, v.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 5) Незруйновні сталеві стіни шахти та рідкісні артефакти у блоках
    for (let r = startR; r <= endR; r++) {
      for (let c = startC; c <= endC; c++) {
        const cell = st.grid[r][c];
        const x = c * TILE;
        const y = r * TILE;

        if (cell.type === B_WALL) {
          ctx.fillStyle = this.wallPlatePat || '#1b2027';
          ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
          const rightPlay = c < st.totalCols - 1 && st.grid[r][c + 1].type !== B_WALL;
          const leftPlay = c > 0 && st.grid[r][c - 1].type !== B_WALL;
          const botPlay = r < st.totalRows - 1 && st.grid[r + 1][c].type !== B_WALL;
          if (rightPlay) {
            ctx.fillStyle = '#0f1318';
            ctx.fillRect(x + TILE - 6, y, 6, TILE);
            ctx.fillStyle = r % 2 === 0 ? '#a16207' : '#334155';
            ctx.fillRect(x + TILE - 4, y + 4, 2.5, TILE - 8);
          }
          if (leftPlay) {
            ctx.fillStyle = '#0f1318';
            ctx.fillRect(x, y, 6, TILE);
            ctx.fillStyle = r % 2 === 0 ? '#a16207' : '#334155';
            ctx.fillRect(x + 1.5, y + 4, 2.5, TILE - 8);
          }
          if (botPlay) {
            ctx.fillStyle = '#0f1318';
            ctx.fillRect(x, y + TILE - 5, TILE, 5);
          }
          continue;
        }

        if (cell.artifact) {
          this.drawArtifactRelic(ctx, x + TILE / 2, y + TILE / 2, cell.artifact, st.elapsed, r * 0.7 + c * 1.3);
        }
      }
    }

    // Бур-Титан з поточним скіном (зміна строго кожні 5 рівнів усіх систем!)
    const rigDrawOpts = Object.assign(this.rigOpts(p), {
      spinPhase: p.spinPhase,
      isDrilling: Boolean(p.drillingBlock),
      invulnFlash: p.invuln > 0,
      heat: p.heat,
      muzzleFlash: p.muzzleFlash,
      trackDecals: st.trackDecals,
      time: st.elapsed
    });
    // Шари 0–1 (тінь + сліди гусениць) — на ґрунті, під кулями та ворогами
    window.drawDrillRig(ctx, Object.assign({}, rigDrawOpts, { layers: 'ground' }));

    // Нори жуків (лігва / портали) — двошарова анімація: дихаючий хітин + зустрічний енергетичний вихор
    const burrowImg = window.getLoadedImage('enemies.burrow');
    for (const brw of st.burrows) {
      if (!brw.alive) continue;
      const pulse = 1 + Math.sin(st.elapsed * 4.2 + brw.id) * 0.065;
      ctx.save();
      ctx.translate(brw.x, brw.y);
      if (burrowImg) {
        // Зовнішнє м'яке фіолетове світіння порталу
        const glowR = brw.radius * 1.95 * pulse;
        const g = ctx.createRadialGradient(0, 0, brw.radius * 0.25, 0, 0, glowR);
        g.addColorStop(0, 'rgba(192, 132, 252, 0.32)');
        g.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();

        const sz = brw.radius * 2.85 * pulse;
        ctx.save();
        ctx.rotate(st.elapsed * 0.22 + brw.id);
        ctx.drawImage(burrowImg, -sz / 2, -sz / 2, sz, sz);
        if (brw.flash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.85, brw.flash * 7.5);
          ctx.drawImage(burrowImg, -sz / 2, -sz / 2, sz, sz);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }
        ctx.restore();

        // Внутрішні енергетичні дуги вихору, що крутяться у зворотний бік
        ctx.save();
        ctx.rotate(-st.elapsed * 1.85 + brw.id);
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const a0 = k * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, brw.radius * 0.52, a0, a0 + 1.15);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = brw.flash > 0 ? '#ffffff' : '#3b0764';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, brw.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(0, 0, brw.radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (brw.hp < brw.maxHp) {
        const bw = 42;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(brw.x - bw / 2, brw.y - brw.radius - 11, bw, 4.5);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(brw.x - bw / 2, brw.y - brw.radius - 11, bw * Math.max(0, brw.hp / brw.maxHp), 4.5);
      }
    }

    // Сундуки із золотом усередині нір
    const chestImg = window.getLoadedImage('blocks.chest');
    for (const ch of st.chests) {
      if (ch.opened) continue;
      const glow = 0.55 + Math.sin(st.elapsed * 5 + ch.id) * 0.25;
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.fillStyle = `rgba(250, 204, 21, ${glow * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      if (chestImg) {
        const sc = 1 + Math.sin(st.elapsed * 4 + ch.id) * 0.04;
        const cw = 38 * sc;
        const chH = cw * (chestImg.naturalHeight / (chestImg.naturalWidth || 1));
        ctx.drawImage(chestImg, -cw / 2, -chH / 2, cw, chH);
      } else {
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-13, -10, 26, 20);
        ctx.strokeRect(-13, -10, 26, 20);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-13, -2, 26, 3);
        ctx.fillRect(-3, -4, 6, 7);
      }
      ctx.restore();
    }

    // Граві-воронки (чорні діри)
    for (const g of st.gravWells) {
      const a = Math.max(0, Math.min(1, g.life / g.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.22)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r * (0.75 + Math.sin(st.elapsed * 8) * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Тесла-кілки та електро-дуги між сусідніми
    for (let i = 0; i < st.pylons.length; i++) {
      for (let j = i + 1; j < st.pylons.length; j++) {
        const a = st.pylons[i], b = st.pylons[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= 210) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo((a.x + b.x) / 2 + (Math.random() - 0.5) * 14, (a.y + b.y) / 2 + (Math.random() - 0.5) * 14);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    for (const py of st.pylons) {
      ctx.save();
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(py.x, py.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Міні-турелі в тунелі
    for (const s of st.sentries) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = '#44403c';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(s.angle);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, -2.5, 13, 5);
      ctx.restore();
    }

    // Динамітні заряди
    for (const dy of st.dynamites) {
      const blink = Math.sin(st.elapsed * 22) > 0;
      ctx.save();
      ctx.fillStyle = blink ? '#ef4444' : '#991b1b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.fillRect(dy.x - 6, dy.y - 9, 12, 18);
      ctx.strokeRect(dy.x - 6, dy.y - 9, 12, 18);
      ctx.restore();
    }

    // Бумеранг-пили
    for (const bm of st.boomerangs) {
      ctx.save();
      ctx.translate(bm.x, bm.y);
      ctx.rotate(bm.spin);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, bm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Пробивні лазери
    for (const lz of st.lasers) {
      const a = Math.max(0, Math.min(1, lz.life / lz.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = lz.width + 5;
      ctx.beginPath();
      ctx.moveTo(lz.x1, lz.y1);
      ctx.lineTo(lz.x2, lz.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, lz.width * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    // Мікро-ракети
    for (const ms of st.missiles) {
      ctx.save();
      ctx.translate(ms.x, ms.y);
      ctx.rotate(Math.atan2(ms.vy, ms.vx));
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -4);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Енерго-щит (Aegis) навколо бура
    if (p.aegisReady) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Сейсмо-міни
    for (const m of st.mines) {
      const blink = Math.sin(st.elapsed * 10) > 0;
      ctx.save();
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = blink ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = blink ? '#ef4444' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Магматичний шлейф
    for (const z of st.magmaZones) {
      const a = Math.max(0, Math.min(1, z.life / z.maxLife));
      ctx.save();
      ctx.globalAlpha = a * 0.65;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ударні / звукові / вогняні кільця
    for (const rg of st.rings) {
      const a = Math.max(0, Math.min(1, rg.life / rg.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.width || 5;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ланцюгова блискавка (Плазмова дуга)
    for (const arc of st.arcs) {
      const a = Math.max(0, Math.min(1, arc.life / arc.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo((arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 18, (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 18);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Дрон-перехоплювач (циркулярні пили на орбіті; еволюція Кривава пила = x1.5 розмір і багряне сяйво!)
    if (p.perks.drone > 0) {
      const pwr = this.getPerkPower('drone');
      const sawEvo = this.hasEvolution('blood_saw');
      const count = Math.min(3, Math.max(1, Math.ceil(pwr / 1.8)));
      const orbitR = sawEvo ? 60 : 54;
      const sawR = sawEvo ? 15 : 10;
      for (let dIdx = 0; dIdx < count; dIdx++) {
        const da = p.droneAngle + (dIdx * Math.PI * 2) / count;
        const dx = p.x + Math.cos(da) * orbitR;
        const dy = p.y + Math.sin(da) * orbitR;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(p.droneAngle * (sawEvo ? 9 : 6));
        ctx.fillStyle = sawEvo ? '#f43f5e' : '#fbbf24';
        ctx.strokeStyle = sawEvo ? '#ffe4e6' : '#451a03';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, sawR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0c0a09';
        ctx.beginPath();
        ctx.arc(0, 0, sawEvo ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Кулі
    for (const b of st.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ворожі кислотні снаряди
    for (const eb of st.enemyBullets) {
      ctx.save();
      ctx.fillStyle = 'rgba(163, 230, 53, 0.35)';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Вороги (8 унікальних типів: чиста Canvas 2D процедурна фізика анімації, 0 CSS-трюків)
    for (const e of st.enemies) {
      const enemyImg = window.getLoadedImage(`enemies.${e.type}`);
      const baseAng = typeof e.facing === 'number'
        ? e.facing
        : (e.patrol ? e.patrolAng : Math.atan2(p.y - e.y, p.x - e.x));
      const seed = ((e.id || 0) * 1.73) % 6.28;
      const gait = e.gaitPhase || (st.elapsed * 12 + seed);
      const isFrozen = e.cryoTimer > 0 && !e.cryoImmune;
      const isStunned = e.stunTimer > 0;
      const motionAmp = isStunned ? 0.15 : (isFrozen ? 0.45 : 1.0);
      const wobble = Math.sin(gait) * (e.heavy ? 0.08 : 0.13) * motionAmp;
      const swayLat = Math.cos(gait) * (e.heavy ? 1.0 : 1.6) * motionAmp;

      // Пружинисте стискання/розтягування + віддача від влучання + унікальна анімація архетипу
      const rec = e.recoil || 0;
      const sRec = e.spitRecoil || 0;
      const sChg = e.spitCharge || 0;
      let sx = 1 + Math.sin(gait * 2) * 0.055 * motionAmp - rec * 0.14 - sRec * 0.12 + sChg * 0.14;
      let sy = 1 - Math.sin(gait * 2) * 0.048 * motionAmp + rec * 0.12 + sRec * 0.10 + sChg * 0.14;

      let jitterX = -rec * 3.5 - sRec * 3.0;
      let jitterY = swayLat;
      if (e.diggingTimer > 0) {
        jitterX += (Math.random() - 0.5) * 3.2;
        jitterY += (Math.random() - 0.5) * 3.2;
      }

      const distP = Math.hypot(p.x - e.x, p.y - e.y);
      let kamikazeDanger = 0;
      if (e.type === 'kamikaze') {
        kamikazeDanger = Math.max(0, 1 - distP / 135);
        const kFreq = 16 + kamikazeDanger * 18;
        const kp = 1 + Math.sin(st.elapsed * kFreq + seed) * (0.08 + kamikazeDanger * 0.10);
        sx *= kp; sy *= kp;
      } else if (e.type === 'brood' || e.boss) {
        const bp = 1 + Math.sin(st.elapsed * 4.5 + seed) * 0.05;
        sx *= bp; sy *= bp;
      }

      ctx.save();
      ctx.translate(e.x, e.y);

      // Телеграф вибуху Камікадзе (пульсуюче червоно-помаранчеве кільце небезпеки!)
      if (kamikazeDanger > 0.05) {
        const kRing = 0.25 + Math.abs(Math.sin(st.elapsed * 22)) * 0.55;
        ctx.strokeStyle = `rgba(249, 115, 22, ${kRing * kamikazeDanger})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 3.4 * (0.85 + kamikazeDanger * 0.2), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Аура боса (подвійне зустрічне золоте кільце)
      if (e.boss) {
        ctx.save();
        ctx.rotate(st.elapsed * 1.4);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([9, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 1.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.rotate(baseAng + wobble);

      if (enemyImg) {
        // М'яка тінь на землі під жуком
        ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
        ctx.beginPath();
        ctx.ellipse(-2, 3.5, e.r * 1.25, e.r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();

        // Стихійне світіння під корпусом для унікальних видів
        if (e.type === 'pyro') {
          ctx.fillStyle = `rgba(249, 115, 22, ${0.22 + Math.sin(st.elapsed * 9 + seed) * 0.08})`;
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 1.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'frost') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.20)';
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (sChg > 0) {
          ctx.fillStyle = `rgba(163, 230, 53, ${0.35 * sChg})`;
          ctx.beginPath();
          ctx.arc(e.r * 0.2, 0, e.r * (1.2 + sChg * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }

        const drawSize = e.r * 3.18;
        const aspect = (enemyImg.naturalWidth || 1) / (enemyImg.naturalHeight || 1);
        const dw = aspect >= 1 ? drawSize : drawSize * aspect;
        const dh = aspect >= 1 ? drawSize / aspect : drawSize;
        ctx.translate(jitterX, jitterY);
        ctx.scale(sx, sy);
        ctx.drawImage(enemyImg, -dw / 2, -dh / 2, dw, dh);

        // Влучання (адитивний спалах + стискання)
        if (e.flash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.85, e.flash * 7.5);
          ctx.drawImage(enemyImg, -dw / 2, -dh / 2, dw, dh);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }
        // Кріо-заморозка (крижані грані навколо жука)
        if (isFrozen) {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const rx = Math.cos(a) * e.r * 1.25;
            const ry = Math.sin(a) * e.r * 1.1;
            if (k === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.closePath();
          ctx.stroke();
        }
        // Горіння (живі язики полум'я)
        if (e.burnTimer > 0) {
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.7 + Math.sin(st.elapsed * 20 + seed) * 0.25})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, e.r * (1.2 + Math.sin(st.elapsed * 18 + seed) * 0.08), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const baseFill = e.flash > 0 ? '#ffffff' : (isFrozen ? '#38bdf8' : (e.fill || '#dc2626'));
        ctx.fillStyle = baseFill;
        ctx.beginPath();
        ctx.ellipse(0, 0, e.r * 1.15, e.r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = e.burnTimer > 0 ? '#fb923c' : (e.stroke || '#450a0a');
        ctx.lineWidth = e.type === 'armored' ? 3.2 : 2;
        ctx.stroke();

        // Унікальні деталі кожного типу
        if (e.type === 'armored') {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-e.r * 0.4, -e.r * 0.7);
          ctx.lineTo(-e.r * 0.4, e.r * 0.7);
          ctx.moveTo(e.r * 0.2, -e.r * 0.75);
          ctx.lineTo(e.r * 0.2, e.r * 0.75);
          ctx.stroke();
        } else if (e.type === 'spitter') {
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(-e.r * 0.35, 0, e.r * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'pyro') {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 0.38, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'frost') {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-e.r * 0.5, 0); ctx.lineTo(e.r * 0.5, 0);
          ctx.moveTo(0, -e.r * 0.5); ctx.lineTo(0, e.r * 0.5);
          ctx.stroke();
        } else if (e.type === 'brood') {
          ctx.fillStyle = '#f0abfc';
          ctx.beginPath();
          ctx.arc(-e.r * 0.3, -e.r * 0.25, 3.2, 0, Math.PI * 2);
          ctx.arc(-e.r * 0.3, e.r * 0.25, 3.2, 0, Math.PI * 2);
          ctx.arc(-e.r * 0.6, 0, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'digger') {
          // Бур-різці Копача спереду
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(e.r * 0.7, -e.r * 0.6);
          ctx.lineTo(e.r * 1.55, 0);
          ctx.lineTo(e.r * 0.7, e.r * 0.6);
          ctx.closePath();
          ctx.fill();
        } else if (e.type === 'kamikaze') {
          // Пульсуюче вибухове черевце Камікадзе
          const kp = 0.55 + Math.sin(st.elapsed * 18) * 0.45;
          ctx.fillStyle = `rgba(254, 240, 138, ${kp})`;
          ctx.beginPath();
          ctx.arc(-e.r * 0.2, 0, e.r * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        if (e.boss) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 1.32, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Щелепи
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(e.r * 0.8, -4);
        ctx.lineTo(e.r * 1.35, -6);
        ctx.lineTo(e.r * 0.95, -1);
        ctx.moveTo(e.r * 0.8, 4);
        ctx.lineTo(e.r * 1.35, 6);
        ctx.lineTo(e.r * 0.95, 1);
        ctx.fill();
      }
      ctx.restore();

      if (e.hp < e.maxHp) {
        const bw = e.r * 2.1;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 7, bw, 3.5);
        ctx.fillStyle = e.fill || '#ef4444';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 7, bw * Math.max(0, e.hp / e.maxHp), 3.5);
      }
    }

    // Шари 2–6: бортові модулі → бур → корпус → башта → ефекти
    window.drawDrillRig(ctx, Object.assign({}, rigDrawOpts, { layers: 'body' }));

    // Верхня перекладина броневоріт малюється ПОВЕРХ бура під час виїзду — реалістичний ефект проїзду крізь ворота!
    if (bayImg && p.y < bayH * 0.45) {
      const iw = bayImg.naturalWidth;
      const ih = bayImg.naturalHeight;
      ctx.drawImage(bayImg, 0, 0, iw, ih * 0.068, bayX, 0, bayW, bayH * 0.068);
    }

    // Стрілка-радар на близький артефакт (у радіусі 7 блоків)
    for (const a of st.artifactCoords) {
      if (a.collected) continue;
      const ax = a.c * TILE + TILE / 2;
      const ay = a.r * TILE + TILE / 2;
      const distBlocks = Math.hypot(ax - p.x, ay - p.y) / TILE;
      if (distBlocks <= 7.5 && distBlocks > 1.3) {
        const ang = Math.atan2(ay - p.y, ax - p.x);
        const mx = p.x + Math.cos(ang) * 46;
        const my = p.y + Math.sin(ang) * 46;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Сонар крізь породу для запечатаних нір (гравець бачить пульсацію нори й золото крізь стіни — ризик vs. жадібність!)
    for (const brw of st.burrows) {
      if (!brw.alive || !brw.sealed) continue;
      const distBlocks = Math.hypot(brw.x - p.x, brw.y - p.y) / TILE;
      if (distBlocks <= 12.5) {
        const wave = (st.elapsed * 0.85 + brw.id * 0.37) % 1;
        const fade = Math.max(0.15, 1 - distBlocks / 13.5);
        ctx.save();
        // Фіолетова пульсуюча хвиля запечатаної нори
        ctx.strokeStyle = `rgba(192, 132, 252, ${(1 - wave) * 0.7 * fade})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(brw.x, brw.y, 14 + wave * 54, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(168, 85, 247, ${0.28 * fade})`;
        ctx.beginPath();
        ctx.arc(brw.x, brw.y, 20, 0, Math.PI * 2);
        ctx.fill();

        // Золотий блиск сундука всередині запечатаної нори
        const ch = st.chests.find(c => c.burrowId === brw.id && !c.opened);
        if (ch) {
          const glint = 0.55 + Math.sin(st.elapsed * 6 + brw.id) * 0.35;
          ctx.fillStyle = `rgba(250, 204, 21, ${glint * fade})`;
          ctx.beginPath();
          ctx.moveTo(ch.x, ch.y - 10);
          ctx.lineTo(ch.x + 8, ch.y);
          ctx.lineTo(ch.x, ch.y + 10);
          ctx.lineTo(ch.x - 8, ch.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (st.pocketNodes && st.pocketNodes.length) {
      for (const pn of st.pocketNodes) {
        if (pn.collected) continue;
        ctx.save();
        if (pn.kind === 'gas_pocket') {
          if (pn.armed) {
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(pn.x, pn.y, 120, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = pn.armed ? '#ef4444' : '#ea580c';
          ctx.beginPath();
          ctx.arc(pn.x, pn.y, pn.r * 0.82, 0, Math.PI * 2);
          ctx.fill();
        } else if (pn.kind === 'magnet_crystal') {
          ctx.fillStyle = '#9333ea';
          ctx.beginPath();
          ctx.moveTo(pn.x, pn.y - pn.r);
          ctx.lineTo(pn.x + pn.r * 0.7, pn.y);
          ctx.lineTo(pn.x, pn.y + pn.r);
          ctx.lineTo(pn.x - pn.r * 0.7, pn.y);
          ctx.closePath();
          ctx.fill();
        } else if (pn.kind === 'heal_crystal') {
          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.arc(pn.x, pn.y, pn.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ecfdf5';
          ctx.fillRect(pn.x - 2, pn.y - 6, 4, 12);
          ctx.fillRect(pn.x - 6, pn.y - 2, 12, 4);
        }
        ctx.restore();
      }
    }

    if (st.coreCrystal && !st.coreCrystal.broken) {
      const cc = st.coreCrystal;
      ctx.save();
      ctx.fillStyle = cc.flash > 0 ? '#ffffff' : '#f59e0b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cc.x, cc.y - cc.r);
      ctx.lineTo(cc.x + cc.r * 0.85, cc.y);
      ctx.lineTo(cc.x, cc.y + cc.r);
      ctx.lineTo(cc.x - cc.r * 0.85, cc.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (st.breaches && st.breaches.length) {
      for (const br of st.breaches) {
        const prog = 1 - Math.max(0, Math.min(1, br.timer / Math.max(0.1, br.maxTimer || 1.15)));
        const seed = br.seed || 1.7;
        const jx = (Math.random() - 0.5) * 3.5 * prog;
        const jy = (Math.random() - 0.5) * 3.5 * prog;
        const bx = br.x + jx, by = br.y + jy;
        const holeR = 14 + prog * 24;
        ctx.save();
        // Тріщини в породі навколо розлому
        ctx.strokeStyle = 'rgba(18, 12, 9, 0.90)';
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + seed;
          const len = holeR + 12 + prog * 18;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(a + 0.16) * (len * 0.55), by + Math.sin(a + 0.16) * (len * 0.55));
          ctx.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len);
          ctx.stroke();
        }
        // Рвана темна нора з кам'яним краєм і приглушеним глибинним сяйвом
        ctx.beginPath();
        for (let v = 0; v < 12; v++) {
          const a = (v / 12) * Math.PI * 2 + seed;
          const rr = holeR * (0.82 + 0.28 * Math.sin(v * 2.7 + seed));
          const vx = bx + Math.cos(a) * rr;
          const vy = by + Math.sin(a) * rr;
          if (v === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(10, 7, 8, 0.94)';
        ctx.strokeStyle = '#5c4d41';
        ctx.lineWidth = 3.2;
        ctx.fill();
        ctx.stroke();
        const ig = ctx.createRadialGradient(bx, by, 2, bx, by, holeR * 0.85);
        ig.addColorStop(0, `rgba(194, 65, 12, ${0.38 * prog})`);
        ig.addColorStop(0.55, `rgba(107, 33, 168, ${0.22 * prog})`);
        ig.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ig;
        ctx.fill();
        ctx.restore();
      }
    }

    // Капсула Евакуації (зелена зона утримання + промінь + навігаційна стрілка з будь-якої точки карти!)
    if (st.extraction) {
      const ext = st.extraction;
      const pulse = 0.65 + Math.sin(st.elapsed * 6) * 0.25;
      ctx.save();
      ctx.fillStyle = `rgba(16, 185, 129, ${0.18 * pulse})`;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ext.x, ext.y, ext.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Корпус капсули в центрі
      const podImg = window.getLoadedImage('blocks.extractionPod');
      if (podImg) {
        const psz = 64 * (0.97 + pulse * 0.05);
        ctx.drawImage(podImg, ext.x - psz / 2, ext.y - psz / 2, psz, psz);
      } else {
        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ext.x, ext.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Кільце прогресу евакуації (4.0с)
      if (ext.holdSec > 0) {
        const pct = Math.min(1, ext.holdSec / ext.holdNeed);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(ext.x, ext.y, ext.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.restore();

      // Зелена стрілка-маяк на Капсулу Евакуації навколо бура
      const distExt = Math.hypot(ext.x - p.x, ext.y - p.y);
      if (distExt > ext.radius) {
        const ang = Math.atan2(ext.y - p.y, ext.x - p.x);
        const mx = p.x + Math.cos(ang) * 52;
        const my = p.y + Math.sin(ang) * 52;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#064e3b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-6, -7);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 360°-стрілки Радарної вишки навколо бура (сундуки, жили, нори, артефакти)
    const rLvl = st.radarLvl || 0;
    const drawBeacon = (tx, ty, color, distPx, size = 7.5) => {
      const d = Math.hypot(tx - p.x, ty - p.y);
      const ang = Math.atan2(ty - p.y, tx - p.x);
      const mx = p.x + Math.cos(ang) * (distPx + 28);
      const my = p.y + Math.sin(ang) * (distPx + 28);
      const distAlpha = d > 420 ? Math.max(0.42, 0.85 - (d - 420) / 900) : 0.88;
      ctx.save();
      ctx.globalAlpha = distAlpha;
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(12, 10, 9, 0.82)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.55, -size * 0.58);
      ctx.lineTo(-size * 0.55, size * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Сундуки у норах (базово 8.5 бл., з Радаром LV.2 — 18 бл.)
    const chestRadarRange = rLvl >= 2 ? 18 : 8.5;
    for (const ch of st.chests) {
      if (ch.opened) continue;
      const distBlocks = Math.hypot(ch.x - p.x, ch.y - p.y) / TILE;
      if (distBlocks <= chestRadarRange && distBlocks > 1.5) {
        drawBeacon(ch.x, ch.y, '#facc15', 46, 8);
      }
    }

    // Радар LV.1+: найближча золота/янтарна жила (у радіусі 10.5 блоків)
    if (rLvl >= 1 && st.veins && st.veins.length > 0) {
      let bestV = null, bestVd = 10.5;
      for (let i = 0; i < st.veins.length; i++) {
        const v = st.veins[i];
        if (v.collected) continue;
        const db = Math.hypot(v.x - p.x, v.y - p.y) / TILE;
        if (db < bestVd && db > 1.6) { bestVd = db; bestV = v; }
      }
      if (bestV) {
        drawBeacon(bestV.x, bestV.y, bestV.type === 'amber' ? '#fb923c' : '#fde047', 40, 6.5);
      }
    }

    // Радар LV.2+: найближча жива нора жуків (фіолетовий маяк, до 16 блоків)
    if (rLvl >= 2 && st.burrows && st.burrows.length > 0) {
      let bestB = null, bestBd = 16;
      for (const b of st.burrows) {
        if (!b.alive) continue;
        const db = Math.hypot(b.x - p.x, b.y - p.y) / TILE;
        if (db < bestBd && db > 2.2) { bestBd = db; bestB = b; }
      }
      if (bestB) {
        drawBeacon(bestB.x, bestB.y, '#c084fc', 50, 7);
      }
    }

    // Радар LV.3: найближчий рідкісний артефакт (бірюзовий маяк, до 18 блоків)
    if ((rLvl >= 3 || st.hasRelicScanner) && st.artifactCoords && st.artifactCoords.length > 0) {
      let bestA = null, bestAd = 18;
      for (const a of st.artifactCoords) {
        if (a.collected) continue;
        const ax = a.c * TILE + TILE / 2;
        const ay = a.r * TILE + TILE / 2;
        const db = Math.hypot(ax - p.x, ay - p.y) / TILE;
        if (db < bestAd && db > 1.5) { bestAd = db; bestA = { x: ax, y: ay }; }
      }
      if (bestA) {
        drawBeacon(bestA.x, bestA.y, '#38bdf8', 54, 8.5);
      }
    }

    // Блискучі золоті/янтарні 2.5D самородки, що підстрибують над тінню й летять у корпус бура
    if (st.goldNuggets && st.goldNuggets.length > 0) {
      for (const n of st.goldNuggets) {
        const z = Math.max(0, n.z || 0);
        const s = n.size || 5.2;
        const shScale = Math.max(0.45, 1 - z / 72);
        ctx.save();
        ctx.fillStyle = `rgba(10, 7, 5, ${(0.45 * shScale).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 4, s * 1.1 * shScale, s * 0.58 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(n.x, n.y - z);
        ctx.rotate(n.rot);
        ctx.fillStyle = n.isAmber ? '#fb923c' : '#facc15';
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(s * 0.25, -s * 0.85);
        ctx.lineTo(-s * 0.85, -s * 0.45);
        ctx.lineTo(-s * 0.65, s * 0.72);
        ctx.lineTo(s * 0.4, s * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s * 0.15, -s * 0.2, s * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2.5D частинки з дугою підстрибування та маленькою тінню на підлозі
    for (const pt of st.particles) {
      const a = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
      const z = Math.max(0, pt.z || 0);
      if (pt.kind === 'shard' || pt.kind === 'casing') {
        const shS = Math.max(0.45, 1 - z / 68);
        ctx.globalAlpha = a * 0.42 * shS;
        ctx.fillStyle = '#0c0a09';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 3, pt.size * 0.7 * shS, pt.size * 0.4 * shS, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - z - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    for (const fl of st.floaters) {
      ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
      ctx.font = `bold ${fl.size}px system-ui, sans-serif`;
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;

    // Теплий конус фар бура вперед по курсу (об'ємне світло підземелля!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const beamGrad = ctx.createRadialGradient(14, 0, 8, 105, 0, 175);
    beamGrad.addColorStop(0, 'rgba(255, 224, 150, 0.24)');
    beamGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.11)');
    beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(220, -96);
    ctx.arc(10, 0, 225, -0.42, 0.42);
    ctx.lineTo(8, 10);
    ctx.closePath();
    ctx.fill();
    // М'який теплий ореол навколо самого бура
    const haloGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 72);
    haloGrad.addColorStop(0, 'rgba(255, 210, 120, 0.14)');
    haloGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Тонка дієгетична шкала броні під буром (2D фолбек)
    const hpRatio2d = Math.max(0, Math.min(1, (p.hp || 0) / Math.max(1, p.maxHp || 1)));
    const trailRatio2d = Math.max(hpRatio2d, Math.min(1, (p.hpTrail !== undefined ? p.hpTrail : p.hp) / Math.max(1, p.maxHp || 1)));
    if (hpRatio2d < 0.995 || trailRatio2d > hpRatio2d + 0.005 || (p.hpHitTimer || 0) > 0) {
      const bw = 48, bh = 4.5;
      const bx = p.x + (p.hitKickX || 0) - bw * 0.5;
      const by = p.y + (p.hitKickY || 0) + 30;
      ctx.fillStyle = 'rgba(12,10,9,0.85)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      if (trailRatio2d > hpRatio2d + 0.004) {
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(bx, by, bw * trailRatio2d, bh);
      }
      ctx.fillStyle = hpRatio2d > 0.55 ? '#22c55e' : (hpRatio2d > 0.28 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(bx, by, Math.max(2, bw * hpRatio2d), bh);
    }

    ctx.restore();

    // Атмосферна віньєтка підземелля по краях екрану
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.30, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 5, 3, 0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Клепана дизельпанк-шкала Драйву внизу по центру (без системних емодзі)
    if ((p.momentum || 0) > 1) {
      const pct = Math.min(1, p.momentum / 100);
      const multStr = this.getComboMult().toFixed(2);
      const gw = 160;
      const gx = (w - gw) / 2;
      const gy = h - 34;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 14, 11, 0.90)';
      ctx.fillRect(gx, gy, gw, 20);
      const fillGrad = ctx.createLinearGradient(gx + 2, gy, gx + gw - 2, gy);
      if (pct > 0.75) {
        fillGrad.addColorStop(0, '#b91c1c');
        fillGrad.addColorStop(1, '#f97316');
      } else if (pct > 0.4) {
        fillGrad.addColorStop(0, '#b45309');
        fillGrad.addColorStop(1, '#fbbf24');
      } else {
        fillGrad.addColorStop(0, '#0369a1');
        fillGrad.addColorStop(1, '#38bdf8');
      }
      ctx.fillStyle = fillGrad;
      ctx.fillRect(gx + 2, gy + 2, (gw - 4) * pct, 16);
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(gx, gy, gw, 20);
      // 4 кутові заклепки
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(gx + 3, gy + 3, 2, 2);
      ctx.fillRect(gx + gw - 5, gy + 3, 2, 2);
      ctx.fillRect(gx + 3, gy + 15, 2, 2);
      ctx.fillRect(gx + gw - 5, gy + 15, 2, 2);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`DRIVE ×${multStr}`, w / 2, gy + 10.5);
      ctx.restore();
    }

    // Банер хвилі / перегріву / боса / евакуації (основний рендер у DOM #hudEventBannerWrap строго нижче полоски XP!)
    if (st.eventBanner && !document.getElementById('hudEventBannerWrap')) {
      const eb = st.eventBanner;
      const alpha = Math.min(1, eb.life * 1.4, (eb.maxLife - eb.life) * 4 + 0.1);
      let bannerTop = 182;
      const anchorEl = document.getElementById('mineHudXpWrap') || document.getElementById('mineHudTop');
      if (anchorEl && this.canvas) {
        const aRect = anchorEl.getBoundingClientRect();
        const cvRect = this.canvas.getBoundingClientRect();
        if (aRect.height > 0) bannerTop = Math.max(132, Math.round(aRect.bottom - cvRect.top + 14));
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '900 15px system-ui, sans-serif';
      const tw = Math.min(w - 24, ctx.measureText(eb.text).width + 28);
      const bx = (w - tw) / 2;
      const by = bannerTop;
      ctx.fillStyle = 'rgba(12, 10, 9, 0.88)';
      ctx.strokeStyle = eb.color || '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.fillRect(bx, by, tw, 32);
      ctx.strokeRect(bx, by, tw, 32);
      ctx.fillStyle = eb.color || '#fbbf24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(eb.text, w / 2, by + 16, tw - 14);
      ctx.restore();
    }

    // Візуал плаваючого джойстика під пальцем (тонкий і напівпрозорий 30-40%, не перетягує увагу)
    if (this.pointer.active) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.30)';
      ctx.fillStyle = 'rgba(12, 10, 9, 0.12)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(this.pointer.startX, this.pointer.startY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const kx = this.pointer.startX + this.pointer.dx * this.pointer.mag * 36;
      const ky = this.pointer.startY + this.pointer.dy * this.pointer.mag * 36;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.34)';
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(kx, ky, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },

  drawArtifactRelic(ctx, gx, gy, artDef, elapsed, seed) {
    const col = (artDef && artDef.color) || '#38bdf8';
    const id = (artDef && artDef.id) || 'core_shard';
    const pulse = 0.72 + Math.sin(elapsed * 5.2 + seed) * 0.28;
    const bob = Math.sin(elapsed * 3.4 + seed) * 1.8;

    ctx.save();
    ctx.translate(gx, gy + bob);

    // 1. Wide luminous aura in relic's signature color so it stands out through rock
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
    aura.addColorStop(0, col + 'bb');
    aura.addColorStop(0.45, col + '44');
    aura.addColorStop(1, col + '00');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    // 2. Expanding sonar ping ring
    const ping = (elapsed * 0.85 + seed * 0.37) % 1;
    ctx.strokeStyle = col;
    ctx.globalAlpha = (1 - ping) * 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + ping * 22, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Rotating 4-ray diamond star flare behind socket
    ctx.save();
    ctx.rotate(elapsed * 0.9 + seed);
    ctx.globalAlpha = 0.55 * pulse;
    ctx.fillStyle = '#fef9c3';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.lineTo(2.4, -8);
      ctx.lineTo(0, 0);
      ctx.lineTo(-2.4, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4. High-contrast dark stone relic socket with glowing beveled rim
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Bespoke vector relic icon
    if (id === 'amber_fossil') {
      // Faceted glowing amber gemstone with trapped fossil silhouette
      const g = ctx.createLinearGradient(-9, -11, 9, 11);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#f59e0b');
      g.addColorStop(1, '#9a3412');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -11.5);
      ctx.lineTo(8.5, -5);
      ctx.lineTo(7, 8);
      ctx.lineTo(0, 11.5);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-8.5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Fossil beetle core inside
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 3, 4.8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Specular glint
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-3.5, -5.5, 1.8, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'ancient_gear') {
      // Ancient clockwork bronze/cyan cog
      ctx.save();
      ctx.rotate(elapsed * 0.7);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.1;
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? 11.5 : 8.2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (id === 'obsidian_idol') {
      // Carved violet-obsidian totem mask with glowing eyes
      const g = ctx.createLinearGradient(0, -11, 0, 11);
      g.addColorStop(0, '#c084fc');
      g.addColorStop(0.55, '#581c87');
      g.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-6, -10.5);
      ctx.lineTo(0, -12);
      ctx.lineTo(6, -10.5);
      ctx.lineTo(8.5, -2);
      ctx.lineTo(6, 10);
      ctx.lineTo(0, 11.5);
      ctx.lineTo(-6, 10);
      ctx.lineTo(-8.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Glowing idol eyes
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-5, -4, 3.2, 2.2);
      ctx.fillRect(1.8, -4, 3.2, 2.2);
      // Brow & mouth rune
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(-3.5, 3, 7, 1.8);
    } else if (id === 'star_compass') {
      // Brass star compass with glowing 4-point rose
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -10.5); ctx.lineTo(2.6, -2.6); ctx.lineTo(10.5, 0); ctx.lineTo(2.6, 2.6);
      ctx.lineTo(0, 10.5); ctx.lineTo(-2.6, 2.6); ctx.lineTo(-10.5, 0); ctx.lineTo(-2.6, -2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -10.5); ctx.lineTo(2.4, -2.4); ctx.lineTo(-2.4, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#422006';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // core_shard (default): radiant crystalline diamond prism
      const g = ctx.createLinearGradient(-8, -11, 8, 11);
      g.addColorStop(0, '#ecfeff');
      g.addColorStop(0.4, '#22d3ee');
      g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(9, -2);
      ctx.lineTo(0, 12);
      ctx.lineTo(-9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#cffafe';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Inner crystal facet
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(4, -2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, -2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  },

  loop(now) {
    this.rafId = null;
    if (!this.active) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    try {
      if (this.state && this.state.hitStop > 0 && !this.paused) {
        this.state.hitStop = Math.max(0, this.state.hitStop - dt);
        if (this.state.shaderPulse > 0) this.state.shaderPulse = Math.max(0, this.state.shaderPulse - dt * 3.6);
      } else {
        this.update(dt);
      }
      this.draw();
    } catch (err) {
      console.error('MineGame loop error:', err);
    } finally {
      if (this.active) {
        this.rafId = requestAnimationFrame(ts => this.loop(ts));
      }
    }
  }
};
