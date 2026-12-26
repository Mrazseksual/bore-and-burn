// Мета-прогресія, збереження, Торговець, Майстерня (4 пункти по 25 рівнів = 100 покращень)
// та зміна візуального скіна бура СТРОГО коли всі 4 пункти прокачані кожні 5 разів (5, 10, 15, 20, 25).

const SAVE_KEY = 'bur_titan_mvp_save_v1';

window.ARTIFACTS_CATALOG = [
  { id: 'amber_fossil', icon: 'amber_fossil', color: '#f59e0b', value: 45 },
  { id: 'ancient_gear', icon: 'ancient_gear', color: '#38bdf8', value: 60 },
  { id: 'obsidian_idol', icon: 'obsidian_idol', color: '#c084fc', value: 85 },
  { id: 'core_shard', icon: 'core_shard', color: '#22d3ee', value: 115 },
  { id: 'star_compass', icon: 'star_compass', color: '#facc15', value: 150 }
];

// Єдиний множник економіки золота за рівнем шахти (синхронізований із кривою цін Майстерні 1.22^L,
// щоб на КОЖНОМУ рівні від 1 до 30+ один переможний заїзд давав ~3-4 апгрейди без обривів і без гринд-стіни!)
window.getMineGoldMult = function getMineGoldMult(mineLevel) {
  const lvl = Math.max(1, mineLevel || 1);
  if (lvl <= 25) return Math.pow(1.22, lvl - 1);
  return Math.pow(1.22, 24) * Math.pow(1.12, lvl - 25);
};

window.WORKSHOP_UPGRADES = [
  {
    id: 'drillDmg',
    max: 999,
    icon: 'drillDmg',
    baseCost: 80,
    costMult: 1.22,
    getValue(lvl) {
      const base = 10 + lvl * 4.5 + lvl * lvl * 0.12;
      const deepBoost = lvl > 10 ? Math.pow(1.19, lvl - 10) * 14 : 0;
      return Math.round((base + deepBoost) * 10) / 10;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.drillDmg.stat', { val: this.getValue(lvl) });
    }
  },
  {
    id: 'speed',
    max: 35,
    icon: 'speed',
    baseCost: 75,
    costMult: 1.21,
    getValue(lvl) {
      return Math.round((3.0 + lvl * 0.15) * 10) / 10;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.speed.stat', { val: this.getValue(lvl).toFixed(1) });
    }
  },
  {
    id: 'drillSize',
    max: 25,
    icon: 'drillSize',
    baseCost: 90,
    costMult: 1.22,
    getValue(lvl) {
      return Math.round((1.0 + lvl * 0.034) * 100) / 100;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.drillSize.stat', { val: this.getValue(lvl).toFixed(2) });
    }
  },
  {
    id: 'turretDmg',
    max: 999,
    icon: 'turretDmg',
    baseCost: 80,
    costMult: 1.22,
    getValue(lvl) {
      return Math.round(20 + lvl * 4 + lvl * lvl * 0.08);
    },
    formatStat(lvl) {
      return window.I18N.t('upg.turretDmg.stat', { val: this.getValue(lvl) });
    }
  }
];

// Налаштування Плавильні: 450 золота -> 1 злиток за 5 хв реального часу (1..3 тиглі залежно від рівня)
window.SMELTER_CONFIG = {
  goldCost: 450,
  durationMs: 5 * 60 * 1000,
  maxSlots: 3
};

// Дослідження Лабораторії (Рероли карток, Бани зайвих перків, Шанс рідкісних/епічних)
window.LAB_UPGRADES = [
  { id: 'reroll', icon: 'reroll', max: 4, baseCost: 220, costMult: 1.85 },
  { id: 'ban',    icon: 'ban',    max: 4, baseCost: 250, costMult: 1.85 },
  { id: 'luck',   icon: 'luck',   max: 5, baseCost: 200, costMult: 1.75 }
];

window.getLabUpgradeCost = function getLabUpgradeCost(def, curLvl) {
  return Math.round(def.baseCost * Math.pow(def.costMult, curLvl));
};

window.BESTIARY_LIST = ['rusher', 'spitter', 'armored', 'pyro', 'frost', 'brood', 'digger', 'kamikaze'];
window.BESTIARY_TIERS = [25, 100, 300];

window.getBestiaryBonuses = function getBestiaryBonuses(save, enemyType) {
  const kills = (save && save.kills && save.kills[enemyType]) || 0;
  const tiers = window.BESTIARY_TIERS;
  let tier = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (kills >= tiers[i]) tier = i + 1;
  }
  const nextGoal = tier < tiers.length ? tiers[tier] : tiers[tiers.length - 1];
  return {
    kills,
    tier,
    nextGoal,
    dmgMult: tier >= 1 ? 1.10 : 1.0,  // Етап 1 (25): +10% урону по виду
    defMult: tier >= 2 ? 0.85 : 1.0,  // Етап 2 (100): -15% урону від виду
    lootMult: tier >= 3 ? 1.25 : 1.0  // Етап 3 (300): +25% досвіду з виду
  };
};

// Класи машин-бурів (купівля за злитки в Ангарі)
window.RIG_CLASSES = [
  { id: 'standard', icon: 'standard', ingotCost: 0, drillCount: 1, weapon: 'turret',       hpMult: 1.0, speedMult: 1.0,  fireBonus: 1.0 },
  { id: 'twin',     icon: 'twin',     ingotCost: 3, drillCount: 2, weapon: 'turret',       hpMult: 1.2, speedMult: 0.92, fireBonus: 1.0 },
  { id: 'pyro',     icon: 'pyro',     ingotCost: 5, drillCount: 1, weapon: 'flamethrower', hpMult: 1.1, speedMult: 1.04, fireBonus: 1.15 }
];

window.getSelectedRigClass = function getSelectedRigClass(save) {
  const id = (save && save.selectedRig) || 'standard';
  return window.RIG_CLASSES.find(r => r.id === id) || window.RIG_CLASSES[0];
};

// Передбойові витратники Торговця (діють на наступний спуск, купуються за золото)
window.MERCHANT_CONSUMABLES = [
  { id: 'repair_kit',  icon: 'repair_kit',  cost: 140 },
  { id: 'nitro_pack',  icon: 'nitro_pack',  cost: 160 },
  { id: 'gold_magnet', icon: 'gold_magnet', cost: 190 }
];

// Апгрейди Радарної вишки (LV.1..3: підсвітка жил, сундуків, нір і артефактів)
window.RADAR_UPGRADES = [
  { lvl: 1, cost: 120 },
  { lvl: 2, cost: 280 },
  { lvl: 3, cost: 550 }
];

// Автошахта (пасивний видобуток золота в реальному часі, відкривається на LV.15 шахти)
window.AUTOMINE_CONFIG = {
  unlockLevel: 15,
  maxLvl: 5,
  maxHours: 8,
  baseUpgradeCost: 450,
  costMult: 1.75
};

// Економіка будівництва та прокачки будівель бази (золото для старту -> злитки для апгрейдів і міду/ендгейму)
window.BUILDING_ECONOMY = {
  merchant: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 150 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 2 },
      { lvl: 3, currency: 'ingots', cost: 5 }
    ]
  },
  workshop: {
    maxLvl: 5,
    build: { currency: 'gold', cost: 250 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 2 },
      { lvl: 3, currency: 'ingots', cost: 3 },
      { lvl: 4, currency: 'ingots', cost: 5 },
      { lvl: 5, currency: 'ingots', cost: 7 }
    ]
  },
  smelter: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 600 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 3 },
      { lvl: 3, currency: 'ingots', cost: 6 }
    ]
  },
  radar: {
    maxLvl: 3,
    build: { currency: 'ingots', cost: 2 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 4 },
      { lvl: 3, currency: 'ingots', cost: 6 }
    ]
  },
  lab: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 4 },
    upgrades: []
  },
  hangar: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 6 },
    upgrades: []
  },
  automine: {
    maxLvl: 5,
    reqMineLvl: 15,
    build: { currency: 'ingots', cost: 10 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 4 },
      { lvl: 3, currency: 'ingots', cost: 7 },
      { lvl: 4, currency: 'ingots', cost: 10 },
      { lvl: 5, currency: 'ingots', cost: 15 }
    ]
  }
};

window.getBuildingLevel = function getBuildingLevel(save, id) {
  if (id === 'mine') return 1;
  if (!save || !save.buildings) return 0;
  return Math.max(0, Math.floor(save.buildings[id] || 0));
};

window.getBuildingNextCost = function getBuildingNextCost(save, id) {
  const econ = window.BUILDING_ECONOMY[id];
  if (!econ) return null;
  const cur = window.getBuildingLevel(save, id);
  if (cur === 0) {
    return { nextLvl: 1, currency: econ.build.currency, cost: econ.build.cost, reqMineLvl: econ.reqMineLvl || 1 };
  }
  const upg = econ.upgrades.find(u => u.lvl === cur + 1);
  if (!upg) return null;
  return { nextLvl: upg.lvl, currency: upg.currency, cost: upg.cost, reqMineLvl: 1 };
};

window.buildOrUpgradeBuilding = function buildOrUpgradeBuilding(save, id, nowMs = Date.now()) {
  const info = window.getBuildingNextCost(save, id);
  if (!info) return { ok: false, reason: 'max' };
  if (info.reqMineLvl && (save.mineLevel || 1) < info.reqMineLvl) {
    return { ok: false, reason: 'mine_lvl', req: info.reqMineLvl };
  }
  if (info.currency === 'gold') {
    if ((save.gold || 0) < info.cost) return { ok: false, reason: 'gold' };
    save.gold -= info.cost;
  } else {
    if ((save.ingots || 0) < info.cost) return { ok: false, reason: 'ingots' };
    save.ingots -= info.cost;
  }
  if (!save.buildings) save.buildings = {};
  save.buildings[id] = info.nextLvl;
  if (id === 'radar') save.radarLvl = info.nextLvl;
  if (id === 'automine') {
    if (!save.automine) save.automine = { lvl: 1, lastClaimAt: nowMs };
    save.automine.lvl = info.nextLvl;
    if (!save.automine.lastClaimAt) save.automine.lastClaimAt = nowMs;
  }
  window.writeSave(save);
  return { ok: true, newLvl: info.nextLvl };
};

window.getSmelterConfigForSave = function getSmelterConfigForSave(save) {
  const lvl = Math.max(1, Math.min(3, window.getBuildingLevel(save, 'smelter') || 1));
  const mins = lvl === 1 ? 5 : (lvl === 2 ? 4 : 3);
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const mult = window.getMineGoldMult ? window.getMineGoldMult(mineLvl) : 1;
  // Плавне масштабування ціни переплавки (~1 переможний заїзд за злиток на будь-якому рівні шахти)
  const scaledGoldCost = Math.round(350 * Math.pow(mult, 0.78) / 10) * 10;
  return {
    goldCost: Math.max(350, scaledGoldCost),
    maxSlots: lvl,
    durationMs: mins * 60 * 1000,
    durationMin: mins,
    lvl
  };
};

window.getWorkshopStatCap = function getWorkshopStatCap(save) {
  const lvl = Math.max(1, Math.min(5, window.getBuildingLevel(save, 'workshop') || 1));
  return [5, 10, 15, 20, 999][lvl - 1];
};

window.getMerchantModifiers = function getMerchantModifiers(save) {
  const lvl = Math.max(1, Math.min(3, window.getBuildingLevel(save, 'merchant') || 1));
  return {
    lvl,
    sellMult: [1.0, 1.25, 1.50][lvl - 1],
    supplyMult: [1.0, 0.85, 0.70][lvl - 1]
  };
};

window.getConsumableCost = function getConsumableCost(save, consDef) {
  if (!consDef) return 0;
  const mods = window.getMerchantModifiers(save);
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const mult = window.getMineGoldMult ? window.getMineGoldMult(mineLvl) : 1;
  return Math.max(50, Math.round((consDef.cost * mods.supplyMult * Math.pow(mult, 0.72)) / 5) * 5);
};

window.getAutoMineStatus = function getAutoMineStatus(save, nowMs = Date.now()) {
  const cfg = window.AUTOMINE_CONFIG;
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const builtLvl = window.getBuildingLevel(save, 'automine');
  const unlocked = builtLvl >= 1 && mineLvl >= cfg.unlockLevel;
  const am = (save && save.automine) || { lvl: 1, lastClaimAt: 0 };
  const lvl = Math.max(1, Math.min(cfg.maxLvl, builtLvl || am.lvl || 1));
  const econMult = window.getMineGoldMult ? window.getMineGoldMult(mineLvl) : 1;
  const ratePerHour = Math.round((85 + (lvl - 1) * 45) * econMult);
  const maxStorage = ratePerHour * cfg.maxHours;
  const lastAt = am.lastClaimAt > 0 ? am.lastClaimAt : nowMs;
  const elapsedHours = unlocked ? Math.min(cfg.maxHours, Math.max(0, (nowMs - lastAt) / 3600000)) : 0;
  const storedGold = unlocked ? Math.min(maxStorage, Math.floor(elapsedHours * ratePerHour)) : 0;
  const nextInfo = window.getBuildingNextCost(save, 'automine');
  return {
    unlocked,
    builtLvl,
    unlockLevel: cfg.unlockLevel,
    mineLvl,
    lvl,
    maxLvl: cfg.maxLvl,
    ratePerHour,
    storedGold,
    maxStorage,
    pct: maxStorage > 0 ? Math.min(1, storedGold / maxStorage) : 0,
    nextCost: nextInfo && builtLvl >= 1 ? nextInfo.cost : null
  };
};

window.claimAutoMine = function claimAutoMine(save, nowMs = Date.now()) {
  const st = window.getAutoMineStatus(save, nowMs);
  if (!st.unlocked || st.storedGold <= 0) return 0;
  save.gold = (save.gold || 0) + st.storedGold;
  if (!save.automine) save.automine = { lvl: st.lvl, lastClaimAt: nowMs };
  save.automine.lastClaimAt = nowMs;
  window.writeSave(save);
  return st.storedGold;
};

window.upgradeAutoMine = function upgradeAutoMine(save, nowMs = Date.now()) {
  const st = window.getAutoMineStatus(save, nowMs);
  if (!st.unlocked || !st.nextCost) return { ok: false, reason: 'max' };
  if (st.storedGold > 0) save.gold += st.storedGold;
  const res = window.buildOrUpgradeBuilding(save, 'automine', nowMs);
  if (!res.ok) return res;
  save.automine.lastClaimAt = nowMs;
  window.writeSave(save);
  return { ok: true, claimed: st.storedGold };
};

window.createDefaultSave = function createDefaultSave() {
  return {
    hasStarted: false,
    runsCompleted: 0,
    mineLevel: 1,
    selectedRig: 'standard',
    unlockedRigs: ['standard'],
    townUnlocked: false,
    justUnlockedTown: false,
    soundOn: true,
    gold: 0,
    ingots: 0,
    buildings: {
      merchant: 0,
      workshop: 0,
      smelter: 0,
      radar: 0,
      lab: 0,
      hangar: 0,
      automine: 0
    },
    smelter: { jobs: [] },
    lab: { reroll: 0, ban: 0, luck: 0, bannedPerks: [] },
    activeConsumables: [],
    radarLvl: 0,
    automine: { lvl: 1, lastClaimAt: 0 },
    kills: {},
    artifacts: [],
    upgrades: {
      drillDmg: 0,
      speed: 0,
      drillSize: 0,
      turretDmg: 0
    },
    tutorial: {
      intro: false,
      postRun: false,
      smelter: false
    },
    bestDepth: 0
  };
};

window.loadSave = function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return window.createDefaultSave();
    const parsed = JSON.parse(raw);
    const def = window.createDefaultSave();
    const rawJobs = parsed.smelter && Array.isArray(parsed.smelter.jobs) ? parsed.smelter.jobs : [];
    const rawLab = parsed.lab && typeof parsed.lab === 'object' ? parsed.lab : {};
    const rawAm = parsed.automine && typeof parsed.automine === 'object' ? parsed.automine : {};
    const mineLevel = Math.max(1, parsed.mineLevel || 1);
    const upgs = { ...def.upgrades, ...(parsed.upgrades || {}) };
    const hasAnyUpg = (upgs.drillDmg || 0) + (upgs.speed || 0) + (upgs.drillSize || 0) + (upgs.turretDmg || 0) > 0;
    const rawB = parsed.buildings && typeof parsed.buildings === 'object' ? parsed.buildings : null;
    const buildings = rawB ? { ...def.buildings, ...rawB } : {
      merchant: 0,
      workshop: hasAnyUpg ? 1 : 0,
      smelter: (rawJobs.length > 0 || (parsed.ingots || 0) > 0) ? 1 : 0,
      radar: Math.max(0, Math.min(3, Math.floor(parsed.radarLvl || 0))),
      lab: ((rawLab.reroll || 0) + (rawLab.ban || 0) + (rawLab.luck || 0)) > 0 ? 1 : 0,
      hangar: (Array.isArray(parsed.unlockedRigs) && parsed.unlockedRigs.length > 1) ? 1 : 0,
      automine: 0
    };
    const rawTut = parsed.tutorial && typeof parsed.tutorial === 'object' ? parsed.tutorial : null;
    const runsDone = Math.max(0, Math.floor(parsed.runsCompleted || 0));
    const tutorial = rawTut ? { ...def.tutorial, ...rawTut } : {
      intro: runsDone >= 1,
      postRun: runsDone >= 2 && buildings.smelter >= 1,
      smelter: runsDone >= 2 && buildings.smelter >= 1
    };
    return {
      ...def,
      ...parsed,
      mineLevel,
      selectedRig: parsed.selectedRig || 'standard',
      unlockedRigs: Array.isArray(parsed.unlockedRigs) && parsed.unlockedRigs.length ? parsed.unlockedRigs : ['standard'],
      ingots: Math.max(0, Math.floor(parsed.ingots || 0)),
      buildings,
      tutorial,
      smelter: { jobs: rawJobs.filter(j => j && typeof j.startedAt === 'number') },
      lab: {
        reroll: Math.max(0, Math.min(4, Math.floor(rawLab.reroll || 0))),
        ban: Math.max(0, Math.min(4, Math.floor(rawLab.ban || 0))),
        luck: Math.max(0, Math.min(5, Math.floor(rawLab.luck || 0))),
        bannedPerks: Array.isArray(rawLab.bannedPerks) ? rawLab.bannedPerks : []
      },
      activeConsumables: Array.isArray(parsed.activeConsumables) ? parsed.activeConsumables : [],
      radarLvl: buildings.radar || 0,
      automine: {
        lvl: Math.max(1, Math.min(5, Math.floor(buildings.automine || rawAm.lvl || 1))),
        lastClaimAt: typeof rawAm.lastClaimAt === 'number' && rawAm.lastClaimAt > 0
          ? rawAm.lastClaimAt
          : (buildings.automine >= 1 ? Date.now() : 0)
      },
      kills: parsed.kills && typeof parsed.kills === 'object' ? parsed.kills : {},
      upgrades: upgs,
      artifacts: (() => {
        const rawArts = Array.isArray(parsed.artifacts) ? parsed.artifacts : [];
        return rawArts.slice(Math.floor(rawArts.length / 3) * 3);
      })(),
      ingots: Math.max(0, Math.floor(parsed.ingots || 0)) + Math.floor((Array.isArray(parsed.artifacts) ? parsed.artifacts.length : 0) / 3)
    };
  } catch (e) {
    return window.createDefaultSave();
  }
};

window.getSmelterStatus = function getSmelterStatus(save, nowMs = Date.now()) {
  const cfg = window.getSmelterConfigForSave(save);
  const rawJobs = (save && save.smelter && Array.isArray(save.smelter.jobs)) ? save.smelter.jobs : [];
  const jobs = rawJobs.map((j, idx) => {
    const dur = j.durationMs || cfg.durationMs;
    const elapsed = Math.max(0, nowMs - j.startedAt);
    const remainingMs = Math.max(0, dur - elapsed);
    const progress = Math.min(1, elapsed / dur);
    return { idx, startedAt: j.startedAt, durationMs: dur, remainingMs, progress, ready: remainingMs <= 0 };
  });
  const readyCount = jobs.filter(j => j.ready).length;
  const activeCount = jobs.length - readyCount;
  const freeSlots = Math.max(0, cfg.maxSlots - jobs.length);
  return { jobs, readyCount, activeCount, freeSlots, maxSlots: cfg.maxSlots, durationMin: cfg.durationMin, lvl: cfg.lvl };
};

window.startSmeltJob = function startSmeltJob(save, nowMs = Date.now()) {
  const cfg = window.getSmelterConfigForSave(save);
  if (!save.smelter || !Array.isArray(save.smelter.jobs)) save.smelter = { jobs: [] };
  if (save.smelter.jobs.length >= cfg.maxSlots) return { ok: false, reason: 'full' };
  if ((save.gold || 0) < cfg.goldCost) return { ok: false, reason: 'gold' };
  save.gold -= cfg.goldCost;
  save.smelter.jobs.push({ startedAt: nowMs, durationMs: cfg.durationMs });
  window.writeSave(save);
  return { ok: true };
};

window.claimSmeltJobs = function claimSmeltJobs(save, nowMs = Date.now()) {
  const cfg = window.SMELTER_CONFIG;
  if (!save.smelter || !Array.isArray(save.smelter.jobs)) return 0;
  let claimed = 0;
  const remaining = [];
  for (const j of save.smelter.jobs) {
    const dur = j.durationMs || cfg.durationMs;
    if (nowMs - j.startedAt >= dur) {
      claimed++;
    } else {
      remaining.push(j);
    }
  }
  if (claimed > 0) {
    save.smelter.jobs = remaining;
    save.ingots = (save.ingots || 0) + claimed;
    window.writeSave(save);
  }
  return claimed;
};

window.writeSave = function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (e) {}
};

window.resetSaveData = function resetSaveData() {
  const fresh = window.createDefaultSave();
  window.writeSave(fresh);
  return fresh;
};

// Сума куплених покращень від 0 до 100 (25 * 4 = 100)
window.getTotalDrillLevel = function getTotalDrillLevel(save) {
  const u = save.upgrades;
  return (u.drillDmg || 0) + (u.speed || 0) + (u.drillSize || 0) + (u.turretDmg || 0);
};

// Мінімальний рівень серед усіх 4 пунктів — саме він визначає рубіж кожні 5 рівнів!
window.getMinUpgradeLevel = function getMinUpgradeLevel(save) {
  const u = save.upgrades;
  return Math.min(u.drillDmg || 0, u.speed || 0, u.drillSize || 0, u.turretDmg || 0);
};

window.getSkinTierByNumber = function getSkinTierByNumber(tierNum) {
  const t = Math.max(1, Math.min(6, tierNum));
  const targetMilestone = t < 6 ? t * 5 : null;
  return {
    tier: t,
    milestone: (t - 1) * 5,
    nextMilestone: targetMilestone,
    key: `skin.tier${t}`,
    asset: `drillSkins.tier${t}`
  };
};

// Поточний скін бура за правилом: кожен із 4 пунктів має досягти 5 -> Mk.2, 10 -> Mk.3, 15 -> Mk.4, 20 -> Mk.5, 25 -> Mk.6
window.getSkinTierInfo = function getSkinTierInfo(saveOrMinLvl) {
  const minLvl = typeof saveOrMinLvl === 'number'
    ? saveOrMinLvl
    : window.getMinUpgradeLevel(saveOrMinLvl);
  const tier = 1 + Math.floor(minLvl / 5);
  return window.getSkinTierByNumber(tier);
};

window.getUpgradeCost = function getUpgradeCost(upgDef, currentLvl) {
  if (currentLvl <= 25) {
    return Math.round(upgDef.baseCost * Math.pow(upgDef.costMult, currentLvl));
  }
  // Плавне масштабування ціни після 25 рівня для безкінечної гри
  const base25 = upgDef.baseCost * Math.pow(upgDef.costMult, 25);
  return Math.round(base25 * Math.pow(1.12, currentLvl - 25));
};

window.MINE_MUTATORS = [
  { id: 'magma_vein',  icon: 'magma_vein',  goldMult: 1.25, xpMult: 1.0,  enemyHpMult: 1.0,  extraBurrows: 0, boostType: 'pyro' },
  { id: 'permafrost',  icon: 'permafrost',  goldMult: 1.0,  xpMult: 1.25, enemyHpMult: 1.0,  extraBurrows: 0, boostType: 'frost' },
  { id: 'unstable',    icon: 'unstable',    goldMult: 1.15, xpMult: 1.0,  enemyHpMult: 1.0,  extraBurrows: 2, boostType: 'kamikaze' },
  { id: 'digger_nest', icon: 'digger_nest', goldMult: 1.35, xpMult: 1.0,  enemyHpMult: 1.05, extraBurrows: 1, boostType: 'digger' },
  { id: 'elite_swarm', icon: 'elite_swarm', goldMult: 1.40, xpMult: 1.15, enemyHpMult: 1.25, extraBurrows: 1, boostType: 'brood' }
];

window.getMineParams = function getMineParams(save, overrideLevel) {
  const maxUnlocked = Math.max(1, (save && save.mineLevel) || 1);
  const rawSel = overrideLevel !== undefined
    ? overrideLevel
    : ((save && save.selectedMineLevel) ? save.selectedMineLevel : maxUnlocked);
  const level = Math.max(1, Math.min(maxUnlocked, Math.floor(rawSel || maxUnlocked)));
  const cols = 25;
  // Безкінечна формула рівнів: +50м глибини (ігрова сітка до 450 рядів без лагів), +30с часу (стеля 8:00)
  const displayDepth = 150 + (level - 1) * 50;
  const rows = Math.min(450, displayDepth);
  const surviveSec = Math.min(480, 300 + (level - 1) * 30);
  const depthScale = 1 + Math.max(0, level - 5) * 0.25;
  const enemyScale = 1 + (level - 1) * 0.20;
  const mutator = level >= 2 ? window.MINE_MUTATORS[(level - 2) % window.MINE_MUTATORS.length] : null;
  return { level, maxUnlocked, cols, rows, displayDepth, surviveSec, depthScale, enemyScale, mutator };
};

window.formatTimeMMSS = function formatTimeMMSS(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

// Візуальний рендер бура залежить СТРОГО від tier (1..6), щоб вигляд змінювався рівно кожні 5 рівнів усіх систем!
// Якщо модульні спрайти (assets/rig/*.png) завантажені — бур збирається по якорях у js/rig.js,
// інакше — запасний векторний рендер нижче.
window.drawDrillRig = function drawDrillRig(ctx, opts) {
  if (window.RIG && window.RIG.spritesReady()) {
    window.RIG.draw(ctx, opts);
    return;
  }
  if (opts.layers === 'ground') return;
  window.drawDrillRigLegacy(ctx, opts);
};

window.drawDrillRigLegacy = function drawDrillRigLegacy(ctx, opts) {
  const {
    x, y, angle, turretAngle,
    tier = 1,
    scale = 1.0,
    spinPhase = 0,
    isDrilling = false,
    invulnFlash = false
  } = opts;

  const skin = window.getSkinTierByNumber(tier);
  const customImg = window.getLoadedImage(skin.asset);

  // З кожним тіром (Mk.1 -> Mk.6) корпус стає масивнішим, довшим і отримує нові деталі!
  const tierVisualSize = 1.0 + (skin.tier - 1) * 0.11;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(angle);

  if (customImg) {
    const w = 72 * tierVisualSize;
    const h = 48 * (0.94 + (skin.tier - 1) * 0.06);
    ctx.drawImage(customImg, -w * 0.45, -h / 2, w, h);
    ctx.restore();
    return;
  }

  const palettes = {
    1: { hull: '#9a5b25', trim: '#5c3415', tread: '#292524', drill: '#a8a29e', glow: null, turret: '#78716c' },
    2: { hull: '#d97706', trim: '#78350f', tread: '#1f2937', drill: '#d6d3d1', glow: '#f59e0b', turret: '#0284c7' },
    3: { hull: '#cbd5e1', trim: '#334155', tread: '#0f172a', drill: '#f8fafc', glow: '#38bdf8', turret: '#0ea5e9' },
    4: { hull: '#312e81', trim: '#6366f1', tread: '#090d16', drill: '#67e8f9', glow: '#a855f7', turret: '#c084fc' },
    5: { hull: '#18181b', trim: '#eab308', tread: '#000000', drill: '#fef08a', glow: '#f59e0b', turret: '#facc15' },
    6: { hull: '#082f49', trim: '#22d3ee', tread: '#020617', drill: '#fef08a', glow: '#22d3ee', turret: '#fde047' }
  };
  const pal = palettes[skin.tier];
  const wScale = 1 + (skin.tier - 1) * 0.06;
  const noseLen = 21 + (skin.tier - 1) * 4.5;

  // Енергетична аура високих модифікацій (Mk.3+)
  if (pal.glow && skin.tier >= 3) {
    ctx.fillStyle = skin.tier >= 5 ? 'rgba(34, 211, 238, 0.22)' : 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(2, 0, 31 * wScale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Гусениці
  ctx.fillStyle = pal.tread;
  ctx.fillRect(-20, -19 * wScale, 34, 7);
  ctx.fillRect(-20, 12 * wScale, 34, 7);

  // Бокові бронепластини та закрилки на Mk.3+
  if (skin.tier >= 3) {
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-15, -22.5 * wScale, 26, 3.5);
    ctx.fillRect(-15, 19 * wScale, 26, 3.5);
  }
  // Крила-різаки на Mk.5+
  if (skin.tier >= 5) {
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.moveTo(-4, -22.5 * wScale);
    ctx.lineTo(-16, -28 * wScale);
    ctx.lineTo(8, -22.5 * wScale);
    ctx.moveTo(-4, 22.5 * wScale);
    ctx.lineTo(-16, 28 * wScale);
    ctx.lineTo(8, 22.5 * wScale);
    ctx.fill();
  }

  // Головний корпус
  ctx.fillStyle = invulnFlash ? '#fca5a5' : pal.hull;
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-21, -14 * wScale, 34, 28 * wScale, 5);
  ctx.fill();
  ctx.stroke();

  // Деталі на корпусі залежно від покоління
  if (skin.tier === 1) {
    ctx.fillStyle = '#6c3b14';
    ctx.fillRect(-15, -8, 8, 6);
    ctx.fillRect(-4, 3, 9, 5);
  } else {
    // Реактор у центрі
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(-6, 0, 4 + skin.tier * 0.65, 0, Math.PI * 2);
    ctx.fill();
    if (skin.tier >= 2) {
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-16, -10 * wScale, 22, 20 * wScale);
    }
  }

  // Задні турбіни / вихлоп
  ctx.fillStyle = skin.tier >= 4 ? pal.glow : pal.trim;
  ctx.fillRect(-25, -9 * wScale, 4, 6);
  ctx.fillRect(-25, 3 * wScale, 4, 6);

  // Носовий бур
  const jitter = isDrilling ? (Math.random() - 0.5) * 1.8 : 0;
  ctx.fillStyle = pal.drill;
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(13, -13.5 * wScale + jitter);
  ctx.lineTo(13 + noseLen, jitter);
  ctx.lineTo(13, 13.5 * wScale + jitter);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Витки шнека
  ctx.strokeStyle = skin.tier >= 4 ? pal.glow : '#52525b';
  ctx.lineWidth = 1.9;
  const wave = Math.sin(spinPhase) * 2.5;
  ctx.beginPath();
  ctx.moveTo(17, -9 * wScale + wave * 0.3);
  ctx.lineTo(18 + noseLen * 0.22, 9 * wScale - wave * 0.3);
  ctx.moveTo(17 + noseLen * 0.44, -5.5 * wScale - wave * 0.25);
  ctx.lineTo(18 + noseLen * 0.58, 5.5 * wScale + wave * 0.25);
  ctx.stroke();

  ctx.restore();

  // Незалежна башта зверху
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(turretAngle !== undefined ? turretAngle : angle);
  ctx.fillStyle = pal.turret;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5 + (skin.tier >= 4 ? 1 : 0), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  if (skin.tier <= 2) {
    ctx.fillRect(6, -2.5, 15, 5);
  } else if (skin.tier <= 4) {
    ctx.fillRect(5, -6, 16, 4);
    ctx.fillRect(5, 2, 16, 4);
  } else {
    ctx.fillRect(5, -8, 17, 3.5);
    ctx.fillRect(7, -1.8, 20, 3.6);
    ctx.fillRect(5, 4.5, 17, 3.5);
  }
  ctx.restore();
};
