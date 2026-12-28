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

window.RIG_UPGRADE_STEP = 5;

window.getRigMaxStatLevel = function getRigMaxStatLevel(rigOrTier) {
  const tier = typeof rigOrTier === 'number'
    ? Math.max(1, rigOrTier)
    : Math.max(1, (rigOrTier && rigOrTier.tier) || 1);
  return 10 + (tier - 1) * window.RIG_UPGRADE_STEP; // T1=10, T2=15, T3=20, ..., T9=50
};

window.getRigMaxTotalLevel = function getRigMaxTotalLevel(rigOrTier) {
  return window.getRigMaxStatLevel(rigOrTier) * 4; // T1=40, T2=60, T3=80, ..., T9=200
};

window.getEffectiveUpgradeLevel = function getEffectiveUpgradeLevel(rigOrTier, localLvl) {
  const tier = typeof rigOrTier === 'number'
    ? Math.max(1, rigOrTier)
    : Math.max(1, (rigOrTier && rigOrTier.tier) || 1);
  const maxLvl = window.getRigMaxStatLevel(tier);
  const l = Math.max(0, Math.min(maxLvl, Math.floor(localLvl || 0)));
  if (tier === 1) return l;
  const prevMax = window.getRigMaxStatLevel(tier - 1);
  const catchup = 5; // At local LV.5, the new rig equals the previous rig at its MAX!
  if (l <= catchup) {
    return (prevMax - catchup) + l;
  }
  const span = Math.max(1, maxLvl - catchup);
  return prevMax + ((l - catchup) / span) * window.RIG_UPGRADE_STEP;
};

window.WORKSHOP_UPGRADES = [
  {
    id: 'drillDmg',
    max: 10,
    icon: 'drillDmg',
    baseCost: 80,
    costMult: 1.24,
    getValue(lvl) {
      const at = (l) => {
        const base = 10 + l * 4.5 + l * l * 0.12;
        const deepBoost = l > 10 ? Math.pow(1.19, l - 10) * 14 : 0;
        return base + deepBoost;
      };
      // Після LV.25 зростання м'якше (+4% за рівень), щоб значення не вибухали до нескінченності
      const v = lvl <= 25 ? at(lvl) : at(25) * Math.pow(1.04, lvl - 25);
      return Math.round(v * 10) / 10;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.drillDmg.stat', { val: this.getValue(lvl) });
    }
  },
  {
    id: 'speed',
    max: 10,
    icon: 'speed',
    baseCost: 75,
    costMult: 1.23,
    getValue(lvl) {
      // До LV.25 лінійно (3.0 -> 6.75), далі плавно прямує до стелі ~8.75 бл/сек (інакше бур вилітає з керування)
      const v = lvl <= 25 ? 3.0 + lvl * 0.15 : 6.75 + 2.0 * (1 - Math.exp(-(lvl - 25) / 80));
      return Math.round(v * 10) / 10;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.speed.stat', { val: this.getValue(lvl).toFixed(1) });
    }
  },
  {
    id: 'drillSize',
    max: 10,
    icon: 'drillSize',
    baseCost: 90,
    costMult: 1.24,
    getValue(lvl) {
      // До LV.25 лінійно (1.00 -> 1.85), далі плавно прямує до стелі ~2.35x
      const v = lvl <= 25 ? 1.0 + lvl * 0.034 : 1.85 + 0.5 * (1 - Math.exp(-(lvl - 25) / 100));
      return Math.round(v * 100) / 100;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.drillSize.stat', { val: this.getValue(lvl).toFixed(2) });
    }
  },
  {
    id: 'turretDmg',
    max: 10,
    icon: 'turretDmg',
    baseCost: 80,
    costMult: 1.24,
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
  { id: 'standard',  tier: 1, icon: 'standard',  ingotCost: 0,  drillCount: 1, weapon: 'turret',       hpMult: 1.00, dmgMult: 1.00, drillMult: 1.00, speedMult: 1.00, fireBonus: 1.00, rarity: 'common', accent: '#f59e0b' },
  { id: 'twin',      tier: 2, icon: 'twin',      ingotCost: 8,  drillCount: 2, weapon: 'twin_turret',  hpMult: 1.15, dmgMult: 1.12, drillMult: 1.12, speedMult: 0.95, fireBonus: 1.00, rarity: 'rare',   accent: '#fbbf24' },
  { id: 'pyro',      tier: 3, icon: 'pyro',      ingotCost: 14, drillCount: 1, weapon: 'flamethrower', hpMult: 1.20, dmgMult: 1.24, drillMult: 1.18, speedMult: 1.02, fireBonus: 1.25, rarity: 'rare',   accent: '#f97316' },
  { id: 'cryo',      tier: 4, icon: 'cryo',      ingotCost: 20, drillCount: 1, weapon: 'cryo_beam',    hpMult: 1.25, dmgMult: 1.36, drillMult: 1.26, speedMult: 1.04, fireBonus: 1.00, rarity: 'rare',   accent: '#38bdf8' },
  { id: 'tesla',     tier: 5, icon: 'arc',       ingotCost: 28, drillCount: 1, weapon: 'tesla_arc',    hpMult: 1.32, dmgMult: 1.50, drillMult: 1.34, speedMult: 1.06, fireBonus: 1.00, rarity: 'epic',   accent: '#22d3ee' },
  { id: 'laser',     tier: 6, icon: 'laser',     ingotCost: 36, drillCount: 1, weapon: 'plasma_laser', hpMult: 1.35, dmgMult: 1.66, drillMult: 1.44, speedMult: 1.08, fireBonus: 1.10, rarity: 'epic',   accent: '#fb7185' },
  { id: 'seismo',    tier: 7, icon: 'collapse',  ingotCost: 46, drillCount: 1, weapon: 'mortar',       hpMult: 1.65, dmgMult: 1.82, drillMult: 1.56, speedMult: 0.94, fireBonus: 1.00, rarity: 'epic',   accent: '#eab308' },
  { id: 'harvester', tier: 8, icon: 'boomerang', ingotCost: 58, drillCount: 1, weapon: 'saw_launcher', hpMult: 1.55, dmgMult: 2.00, drillMult: 1.68, speedMult: 1.10, fireBonus: 1.00, rarity: 'epic',   accent: '#34d399' },
  { id: 'gravity',   tier: 9, icon: 'gravity',   ingotCost: 75, drillCount: 1, weapon: 'grav_cannon',  hpMult: 1.75, dmgMult: 2.25, drillMult: 1.85, speedMult: 1.14, fireBonus: 1.00, rarity: 'epic',   accent: '#c084fc' }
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

// Апгрейди Радарної вишки (LV.1..3: підсвітка жил, скринь, нір і артефактів)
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

// Економіка будівництва та покращення будівель бази (золото для старту -> рідкісні злитки для апгрейдів і ендгейму)
window.BUILDING_ECONOMY = {
  merchant: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 150 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 5 },
      { lvl: 3, currency: 'ingots', cost: 12 }
    ]
  },
  workshop: {
    maxLvl: 5,
    build: { currency: 'gold', cost: 250 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 4 },
      { lvl: 3, currency: 'ingots', cost: 8 },
      { lvl: 4, currency: 'ingots', cost: 45 },   // ~2-3 дні збору злитків
      { lvl: 5, currency: 'ingots', cost: 130 }
    ]
  },
  smelter: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 600 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 8 },
      { lvl: 3, currency: 'ingots', cost: 18 }
    ]
  },
  radar: {
    maxLvl: 3,
    build: { currency: 'ingots', cost: 5 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 10 },
      { lvl: 3, currency: 'ingots', cost: 18 }
    ]
  },
  lab: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 10 },
    upgrades: []
  },
  hangar: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 12 },
    upgrades: []
  },
  automine: {
    maxLvl: 5,
    reqMineLvl: 15,
    build: { currency: 'ingots', cost: 25 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 15 },
      { lvl: 3, currency: 'ingots', cost: 25 },
      { lvl: 4, currency: 'ingots', cost: 35 },
      { lvl: 5, currency: 'ingots', cost: 50 }
    ]
  },
  vault: {
    maxLvl: 1,
    build: { currency: 'gold', cost: 400 },
    upgrades: []
  },
  guild: {
    maxLvl: 1,
    build: { currency: 'gold', cost: 0 },
    upgrades: []
  },
  arsenal: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 15 },
    upgrades: []
  }
};

// Бонуси Складу артефактів (постійні пасивні підсилення за кількість зібраних реліквій)
window.VAULT_TIERS = [1, 3, 6, 10, 15];
window.VAULT_BONUSES = [
  { id: 'amber_fossil',  stat: 'goldPct',   perTier: 2, unit: '%' }, // +2..10% золота
  { id: 'ancient_gear',  stat: 'drillPct',  perTier: 2, unit: '%' }, // +2..10% швидкості бура
  { id: 'obsidian_idol', stat: 'hpPct',     perTier: 3, unit: '%' }, // +3..15% макс. ХП
  { id: 'core_shard',    stat: 'bossPct',   perTier: 3, unit: '%' }, // +3..15% шкоди по босах
  { id: 'star_compass',  stat: 'extraSec',  perTier: 4, unit: 's' }  // +4..20 сек часу заїзду
];

window.getVaultArtifactTier = function getVaultArtifactTier(count) {
  let tier = 0;
  for (let i = 0; i < window.VAULT_TIERS.length; i++) {
    if ((count || 0) >= window.VAULT_TIERS[i]) tier = i + 1;
  }
  return tier;
};

window.getVaultBonuses = function getVaultBonuses(save) {
  const out = { goldPct: 0, drillPct: 0, hpPct: 0, bossPct: 0, extraSec: 0 };
  if (!save || window.getBuildingLevel(save, 'vault') <= 0) return out;
  const va = (save.vaultArtifacts && typeof save.vaultArtifacts === 'object') ? save.vaultArtifacts : {};
  for (const b of window.VAULT_BONUSES) {
    const tier = window.getVaultArtifactTier(va[b.id] || 0);
    out[b.stat] += tier * b.perTier;
  }
  return out;
};

// Арсенал: дороге покращення ВІДКРИТИХ перків лише до 3-го стартового рівня (щоб не ламати рогалик!)
// Значення в save.arsenalPerks[id]: 0 = старт LV.1, 1 = старт LV.2 (18 зл.), 2 = старт LV.3 (40 зл.)
window.ARSENAL_COSTS = { 1: 18, 2: 40 };

window.getArsenalPerkLevel = function getArsenalPerkLevel(save, perkId) {
  if (!save || !save.arsenalPerks || typeof save.arsenalPerks !== 'object') return 0;
  return Math.max(0, Math.min(2, Math.floor(save.arsenalPerks[perkId] || 0)));
};

window.recordDiscoveredPerk = function recordDiscoveredPerk(save, perkId) {
  if (!save || !perkId) return;
  if (!Array.isArray(save.discoveredPerks)) save.discoveredPerks = [];
  if (!save.discoveredPerks.includes(perkId)) {
    save.discoveredPerks.push(perkId);
    window.writeSave(save);
  }
};

window.upgradeArsenalPerk = function upgradeArsenalPerk(save, perkId) {
  if (!save || window.getBuildingLevel(save, 'arsenal') <= 0) return { ok: false, reason: 'locked' };
  const discovered = Array.isArray(save.discoveredPerks) ? save.discoveredPerks : [];
  if (!discovered.includes(perkId)) return { ok: false, reason: 'undiscovered' };
  const cur = window.getArsenalPerkLevel(save, perkId);
  if (cur >= 2) return { ok: false, reason: 'max' };
  const cost = window.ARSENAL_COSTS[cur + 1] || 40;
  if ((save.ingots || 0) < cost) return { ok: false, reason: 'ingots', cost };
  save.ingots -= cost;
  if (!save.arsenalPerks || typeof save.arsenalPerks !== 'object') save.arsenalPerks = {};
  save.arsenalPerks[perkId] = cur + 1;
  window.writeSave(save);
  return { ok: true, startLvl: cur + 2, cost };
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
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const mult = window.getMineGoldMult ? window.getMineGoldMult(mineLvl) : 1;
  // Апгрейд Плавильні відкриває 2-й і 3-й тиглі + дає знижку на переплавку (-10% на LV.2, -20% на LV.3)
  const discount = lvl === 3 ? 0.80 : (lvl === 2 ? 0.90 : 1.00);
  // Однакова ціна для всіх 3 тиглів (~1.5–2 переможні заїзди золота)
  const scaledGoldCost = Math.round((900 * mult * discount) / 50) * 50;
  // Фіксовані тиглі за часом: Тигель 1 = 6 хв, Тигель 2 = 10 хв, Тигель 3 = 15 хв
  const slotMins = [6, 10, 15];
  const mins = slotMins[0];
  return {
    goldCost: Math.max(850, scaledGoldCost),
    maxSlots: lvl,
    slotMins,
    durationMs: mins * 60 * 1000,
    durationMin: mins,
    discountPct: Math.round((1 - discount) * 100),
    lvl
  };
};

window.getWorkshopStatCap = function getWorkshopStatCap(save) {
  const lvl = Math.max(1, Math.min(5, window.getBuildingLevel(save, 'workshop') || 1));
  return [5, 10, 15, 25, 50][lvl - 1];
};

window.getRigUpgrades = function getRigUpgrades(save, rigId) {
  const id = rigId || (save && save.selectedRig) || 'standard';
  if (!save.rigUpgrades || typeof save.rigUpgrades !== 'object') {
    save.rigUpgrades = {};
  }
  if (!save.rigUpgrades[id] || typeof save.rigUpgrades[id] !== 'object') {
    save.rigUpgrades[id] = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
  }
  return save.rigUpgrades[id];
};

window.syncActiveRigUpgrades = function syncActiveRigUpgrades(save) {
  save.upgrades = window.getRigUpgrades(save, save.selectedRig || 'standard');
  return save.upgrades;
};

window.getRigUpgradeTotal = function getRigUpgradeTotal(save, rigId) {
  const u = window.getRigUpgrades(save, rigId);
  return (u.drillDmg || 0) + (u.speed || 0) + (u.drillSize || 0) + (u.turretDmg || 0);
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
    musicOn: true,
    hapticsOn: true,
    tutorialDone: false,
    gold: 0,
    ingots: 0,
    buildings: {
      merchant: 0,
      workshop: 0,
      smelter: 0,
      radar: 0,
      lab: 0,
      hangar: 0,
      automine: 0,
      vault: 0,
      guild: 1,
      arsenal: 0
    },
    smelter: { jobs: [] },
    lab: { reroll: 0, ban: 0, luck: 0, bannedPerks: [] },
    activeConsumables: [],
    radarLvl: 0,
    automine: { lvl: 1, lastClaimAt: 0 },
    kills: {},
    artifacts: [],
    vaultArtifacts: {},
    discoveredPerks: [],
    arsenalPerks: {},
    contracts: [],
    achievements: {},
    stats: {
      totalKills: 0,
      totalBosses: 0,
      totalVeins: 0,
      totalBurrows: 0,
      totalChests: 0,
      totalRelics: 0,
      totalWins: 0
    },
    rigUpgrades: {
      standard: { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 }
    },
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
    bestDepth: 0,
    firstSeenAt: Date.now(),
    readUpdates: (window.GAME_UPDATES || []).filter(u => u.category === 'archive').map(u => u.id)
  };
};

// Журнал оновлень гри (українською та англійською). Нові записи додаються зверху!
window.GAME_UPDATES = [
  {
    id: '2026-12-28-perks-10',
    date: '28.12.2026',
    time: '19:30',
    ts: Date.UTC(2026, 11, 28, 19, 30),
    category: 'major',
    uk: {
      title: '10 нових перків, 5 синергій та дизельпанк-рерол',
      tags: 'Нові перки · Синергії · Інтерфейс',
      summary: 'Арсенал бойових перків розширено до 36, додано 5 комбо-синергій, чесне масштабування всіх рівнів і нову плашку реролу.',
      sections: [
        {
          heading: '10 нових бойових і бурових перків',
          items: [
            'Кислотний гель — роз’їдає броню жуків (DoT + до +42% вразливості до всієї шкоди).',
            'Гарпунний захват — пробиває найближчого жука електрогарпуном, оглушає та підтягує під бур.',
            'Авто-мортира — навісом накриває скупчення жуків фугасними снарядами прямо крізь стіни.',
            'Шипастий бампер — зменшує контактну шкоду та відбиває потужний удар назад у жука.',
            'Кріо-пульс — періодична крижана хвиля навколо корпусу заморожує весь рій поруч.',
            'Касетні заряди — серія вбивств (або таймер у бою з босом) розкидає вибухові мікро-гранати.',
            'ЕМІ-розрядник — знищує ворожі снаряди у повітрі та оглушає жуків в радіусі.',
            'Вихровий шнек — посилює ДПС бура та випускає ударний конус вперед під час буріння.',
            'Нано-регенерація — додає макс. ХП і поступово лагодить корпус під час руху.',
            'Критичне ядро — шанс критичного удару (до ×2.5) для турелі та всіх бойових перків.'
          ]
        },
        {
          heading: '5 нових синергій та аудит посилень',
          items: [
            'Додано синергії: Кислотний дощ, Крижаний шквал, Залізна фортеця, Вихровий гарпун і Перевантаження криту.',
            'Виправлено прокачку Кріо-ядер, Жадібного двигуна, Берсерк-реактора та Фазового ривка — тепер кожен рівень LV.1–LV.5 дає відчутний приріст.',
            'На картках вибору перків з’явились точні цифри посилення для всіх 36 перків, ліміт активних слотів піднято до 6.',
            'Додано мальовану дизельпанк-плашку та іконку Реролу (відкривається у Лабораторії).'
          ]
        }
      ]
    },
    en: {
      title: '10 New Perks, 5 Synergies & Dieselpunk Reroll',
      tags: 'New Perks · Synergies · UI',
      summary: 'Expanded the combat perk pool to 36, added 5 combo synergies, audited every level 1–5 upgrade, and painted a custom Reroll plate.',
      sections: [
        {
          heading: '10 New Combat & Drilling Perks',
          items: [
            'Acid Gel — corrodes bug armor with DoT and amplifies all incoming damage up to +42%.',
            'Harpoon Taser — skewers, stuns, and yanks the nearest bug straight toward your drill.',
            'Auto-Mortar — lobs explosive shells over rock walls onto bug clusters (2 shells at LV.4+).',
            'Spiked Bumper — reduces contact damage while reflecting heavy spikes and knockback.',
            'Cryo Pulse — periodic freezing shockwave around the rig chilling nearby swarms.',
            'Cluster Charges — kill streaks or boss-fight timer scatter bouncing micro-grenades.',
            'EMP Disruptor — erases enemy projectiles mid-air and stuns nearby enemies.',
            'Vortex Auger — boosts drill DPS and blasts forward rock-shredding cones while drilling.',
            'Nano-Regen — boosts Max HP and steadily repairs your hull while moving and drilling.',
            'Crit Core — grants critical strike chance (up to ×2.5) to turret shots and combat perks.'
          ]
        },
        {
          heading: '5 New Synergies & Scaling Audit',
          items: [
            'Added synergies: Toxic Rain, Shatter Storm, Iron Fortress, Vortex Harpoon, and Overclock Crit.',
            'Fixed Cryo Rounds, Greed Engine, Berserk Reactor, and Phase Dash so every level 1–5 gives real power.',
            'Added exact per-level stat previews on all 36 perk cards and raised active perk cap to 6.',
            'Added hand-painted dieselpunk Reroll button plate and icon (unlocked via Base Laboratory).'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-28-progression',
    date: '28.12.2026',
    time: '19:15',
    ts: Date.UTC(2026, 11, 28, 19, 15),
    category: 'balance',
    uk: {
      title: 'Чесна прогресія машин і баланс рівнів шахти',
      tags: 'Баланс · Прогресія · Геймплей',
      summary: 'Прибрано приховане підсилення жуків під прокачку гравця, додано індикатор готовності та перероблено дрони й тесла-кілки.',
      sections: [
        {
          heading: 'Прогресія та складність шахти',
          items: [
            'Повністю прибрано автопідлаштування ворогів під рівень машини — кожен апгрейд у Майстерні та нова машина в Ангарі дають 100% чесну перевагу.',
            'Запроваджено геометричне посилення ворогів за рівнем шахти: кожен новий рубіж вимагає апгрейдів або переходу на потужнішу машину.',
            'На екрані вибору рівня шахти додано індикатор готовності (Міць машини проти рекомендованої) без блокування спуску.'
          ]
        },
        {
          heading: 'Покращення перків і шкала досвіду',
          items: [
            'Дрон-перехоплювач тепер додає рівно +1 дрона на кожному рівні (від 1 до 5 дронів).',
            'Тесла-кілки перероблено: активно б’ють найближчих жуків і тягнуть живу електродугу прямо до бура під час руху.',
            'Усі перки переведено на відсоткове масштабування від базової шкоди, ДПС бура та макс. ХП.',
            'Додано мальовану шкалу досвіду під верхнім HUD і плавну криву набору рівнів у заїзді.'
          ]
        }
      ]
    },
    en: {
      title: 'Honest Rig Progression & Mine Scaling',
      tags: 'Balance · Progression · Gameplay',
      summary: 'Removed hidden enemy rubber-banding, added Mine Readiness indicator, and reworked Drones and Tesla Pylons.',
      sections: [
        {
          heading: 'Progression & Mine Difficulty',
          items: [
            'Removed player-upgrade rubber-banding so Workshop upgrades and new Hangar rigs always grant honest power.',
            'Added geometric enemy HP/DMG scaling per Mine Level so deeper tiers reward upgrading and unlocking stronger rigs.',
            'Added a Power Readiness indicator on the Mine Descent screen without locking out risky runs.'
          ]
        },
        {
          heading: 'Perk Reworks & XP Bar',
          items: [
            'Orbital Saw-Drones now scale cleanly 1-to-1 per level (1 up to 5 drones).',
            'Tesla Pylons now actively zap nearby bugs and tether a live electric arc straight to your moving rig.',
            'Converted all remaining flat perk damages, DoTs, and heals to scale as percentages of base stats.',
            'Added a painted dieselpunk XP bar under the top HUD and smoothed the in-run level-up curve.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-28-graphics-2',
    date: '28.12.2026',
    time: '18:15',
    ts: Date.UTC(2026, 11, 28, 18, 15),
    category: 'graphics',
    uk: {
      title: 'Графіка 2.1, Живе місто та 36 мальованих іконок',
      tags: 'Графіка · Ефекти · Місто',
      summary: 'Об’ємні 3D-тунелі, чисте освітлення без мила на Retina, мальовані ефекти вогню й диму, живе місто та повний набір іконок.',
      sections: [
        {
          heading: 'Графіка в шахті та оптимізація',
          items: [
            'Додано тришарові 3D-фаски тунелів, динамічне світло від пострілів та контактні тіні під технікою.',
            'Виправлено розмиття при русі на Retina-екранах і прибрано пересвітлення темних порід у шейдері.',
            'Замінено старі кодові кружки та полігони на мальовані спрайти полум’я, диму, тріщин та опіків на підлозі.',
            'Виправлено 360°-огляд еволюції машини: тепер показується саме обрана машина.'
          ]
        },
        {
          heading: 'Живе місто та іконки',
          items: [
            'У місті з’явились патрульні ремонтні дрони, хвилі радара, іскри зварювання, ліхтарі та тіні хмар.',
            'Усі 36 іконок перків, мутаторів, витратників і майстерні замінено на мальовані дизельпанк-спрайти.'
          ]
        }
      ]
    },
    en: {
      title: 'Graphics 2.1, Living Town & 36 Painted Icons',
      tags: 'Graphics · VFX · Town',
      summary: '3D sculptural tunnel bevels, crisp Retina rendering, painted flame/smoke/scorch VFX, living base animations, and 36 custom icons.',
      sections: [
        {
          heading: 'Mine Visuals & Sharpness',
          items: [
            'Added 3-layer sculptural 3D tunnel bevels, dynamic combat wall-bounce lighting, and grounded contact shadows.',
            'Fixed Retina motion blur and removed shader midtone washout for deep, crisp underground lighting.',
            'Replaced procedural circles and polygons with hand-painted flame jets, smoke clouds, floor cracks, and scorch decals.',
            'Fixed 360° evolution showcase to display your currently selected custom rig.'
          ]
        },
        {
          heading: 'Living Town & Icon Overhaul',
          items: [
            'Added patrolling repair drones, radar waves, welding flashes, streetlamp glows, and drifting canyon clouds in town.',
            'Replaced all 36 flat SVG icons for perks, mutators, consumables, and workshop stats with hand-painted WebP art.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-28-base-ui',
    date: '28.12.2026',
    time: '15:50',
    ts: Date.UTC(2026, 11, 28, 15, 50),
    category: 'major',
    uk: {
      title: 'Нові будівлі бази та дизельпанк-інтерфейс',
      tags: 'Нові будівлі · UI · База',
      summary: 'Додано Склад артефактів, Арсенал, Штаб гільдії, Антену постачання та повноцінні повноекранні інтер’єри будівель.',
      sections: [
        {
          heading: 'Нові будівлі на карті бази',
          items: [
            'Склад артефактів — зберігає колекцію знайдених реліквій і дає постійні пасивні бонуси.',
            'Арсенал — дозволяє прокачувати стартовий рівень відкритих перків (до LV.3) за злитки.',
            'Штаб гільдії — замінив стару нижню кнопку контрактів та досягнень на повноцінну будівлю.',
            'Антена постачання — скидає у кожен заїзд капсулу постачання з підсвіткою на міні-карті.',
            'Усі будівлі вирівняно по бетонних майданчиках бази, а невідкриті показано як недобудови.'
          ]
        },
        {
          heading: 'Повноекранні вікна та металеві рамки',
          items: [
            'Усі 11 екранів будівель і спуску в шахту переведено на повноекранний формат із власними фонами та 9-slice дизельпанк-рамками.'
          ]
        }
      ]
    },
    en: {
      title: 'New Base Buildings & Dieselpunk UI Frames',
      tags: 'Buildings · UI · Base',
      summary: 'Added Artifact Vault, Arsenal, Guild HQ, Supply Antenna, and full-screen building interiors with custom metal frames.',
      sections: [
        {
          heading: 'New Town Buildings',
          items: [
            'Artifact Vault — stores collected relics and grants permanent passive tier bonuses.',
            'Arsenal — permanently upgrades discovered perks to start at LV.2 or LV.3 during runs.',
            'Guild HQ — replaced the old bottom button with a dedicated base building for contracts & achievements.',
            'Supply Antenna — deploys a supply drop pod with radar ping into every descent.',
            'Aligned all town buildings onto concrete pads with construction-site ruins before unlocking.'
          ]
        },
        {
          heading: 'Full-Screen Interiors & 9-Slice Plates',
          items: [
            'Upgraded all 11 building screens and mine descent screen to full-screen layouts with custom backgrounds and riveted metal UI frames.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-27-strata-smelter',
    date: '27.12.2026',
    time: '20:00',
    ts: Date.UTC(2026, 11, 27, 20, 0),
    category: 'archive',
    uk: {
      title: 'Глибокі породи, плавильня та індивідуальна прокачка машин',
      tags: 'Породи · Плавильня · Виправлення',
      summary: '20+ нових спрайтів порід, фіксовані тиглі плавильні (6/10/15 хв), окремі стелі прокачки машин і виправлення спавну босів.',
      sections: [
        {
          heading: 'Коротко про зміни',
          items: [
            'Додано унікальні спрайти для всіх глибоких шарів порід (до 30-го рівня) і природне вкраплення блоків.',
            'Тиглі плавильні переведено на фіксований час (6 / 10 / 15 хв) з однаковою ціною.',
            'Кожна машина тепер має власну незалежну прокачку в Майстерні та свою стелю рівнів.',
            'Виправлено спавн босів, щоб вони не застрягали у суцільній породі.'
          ]
        }
      ]
    },
    en: {
      title: 'Deep Strata, Smelter Crucibles & Per-Rig Upgrades',
      tags: 'Strata · Smelter · Fixes',
      summary: '20+ deep rock strata sprites, fixed-time Smelter crucibles (6/10/15 min), independent rig upgrades, and boss spawn fix.',
      sections: [
        {
          heading: 'Summary',
          items: [
            'Added custom sprites for all deep rock strata up to level 30 with natural vein/pocket distribution.',
            'Reworked Smelter crucibles to fixed durations (6 / 10 / 15 min) with consistent cost.',
            'Separated Workshop upgrades per rig with tier-based level caps.',
            'Fixed boss spawning inside solid rock blocks.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-26-sprites-vfx',
    date: '26.12.2026',
    time: '18:00',
    ts: Date.UTC(2026, 11, 26, 18, 0),
    category: 'archive',
    uk: {
      title: 'Велике оновлення спрайтів і артефактів',
      tags: 'Спрайти · Артефакти · Візуал',
      summary: 'Замінено заглушки-кружки на повноцінні спрайти для динаміту, ракет, дронів, скринь, нір, капсули евакуації та артефактів.',
      sections: [
        {
          heading: 'Коротко про зміни',
          items: [
            'Додано мальовані спрайти для динаміту, ракет, дронів, мортир, гравішарів, скринь, нір, капсули евакуації та реліквій.',
            'Оновлено вигляд золотих та рідкісних жил, а також додано відмінне підсвічування для пілонів боса.'
          ]
        }
      ]
    },
    en: {
      title: 'Major Sprite & Artifact Overhaul',
      tags: 'Sprites · Artifacts · Visuals',
      summary: 'Replaced placeholder circles with custom sprites for dynamite, missiles, drones, chests, burrows, extraction pod, and artifacts.',
      sections: [
        {
          heading: 'Summary',
          items: [
            'Added painted sprites for dynamite, missiles, drones, mortar shells, gravity orbs, chests, burrows, extraction pod, and relics.',
            'Updated ore veins and added distinct visual glow for boss pylons.'
          ]
        }
      ]
    }
  }
];

window.getUnreadUpdatesCount = function getUnreadUpdatesCount(save) {
  const list = window.GAME_UPDATES || [];
  const readSet = new Set(Array.isArray(save && save.readUpdates) ? save.readUpdates : []);
  let cnt = 0;
  for (const u of list) {
    if (!readSet.has(u.id)) cnt++;
  }
  return cnt;
};

window.markUpdateRead = function markUpdateRead(save, updateId) {
  if (!save || !updateId) return false;
  if (!Array.isArray(save.readUpdates)) save.readUpdates = [];
  if (!save.readUpdates.includes(updateId)) {
    save.readUpdates.push(updateId);
    return true;
  }
  return false;
};

window.markAllUpdatesRead = function markAllUpdatesRead(save) {
  if (!save) return false;
  const list = window.GAME_UPDATES || [];
  const before = window.getUnreadUpdatesCount(save);
  save.readUpdates = list.map(u => u.id);
  return before > 0;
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
      automine: 0,
      vault: 0,
      guild: 1,
      arsenal: 0
    };
    buildings.guild = 1; // Штаб гільдії завжди відкритий замість старої нижньої кнопки Контрактів
    for (const [bId, bEcon] of Object.entries(window.BUILDING_ECONOMY || {})) {
      buildings[bId] = Math.max(0, Math.min(bEcon.maxLvl, Math.floor(buildings[bId] || 0)));
    }
    const wsHardCap = [5, 10, 15, 25, 50][Math.max(1, Math.min(5, buildings.workshop || 1)) - 1];
    const selectedRigId = parsed.selectedRig || 'standard';
    const rawRigUpg = parsed.rigUpgrades && typeof parsed.rigUpgrades === 'object' ? parsed.rigUpgrades : null;
    const rigUpgrades = {};
    if (rawRigUpg) {
      for (const [rid, ru] of Object.entries(rawRigUpg)) {
        if (!ru || typeof ru !== 'object') continue;
        const clean = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
        for (const uDef of (window.WORKSHOP_UPGRADES || [])) {
          const lim = Math.min(uDef.max, wsHardCap);
          clean[uDef.id] = Math.max(0, Math.min(lim, Math.floor(ru[uDef.id] || 0)));
        }
        rigUpgrades[rid] = clean;
      }
    } else {
      // Legacy save migration: move old shared upgrades strictly to the currently selected rig
      const migrated = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
      for (const uDef of (window.WORKSHOP_UPGRADES || [])) {
        const lim = Math.min(uDef.max, wsHardCap);
        migrated[uDef.id] = Math.max(0, Math.min(lim, Math.floor(upgs[uDef.id] || 0)));
      }
      rigUpgrades[selectedRigId] = migrated;
    }
    if (!rigUpgrades[selectedRigId]) {
      rigUpgrades[selectedRigId] = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
    }
    const activeUpgrades = rigUpgrades[selectedRigId];
    const rawTut = parsed.tutorial && typeof parsed.tutorial === 'object' ? parsed.tutorial : null;
    const runsDone = Math.max(0, Math.floor(parsed.runsCompleted || 0));
    const tutorial = rawTut ? { ...def.tutorial, ...rawTut } : {
      intro: runsDone >= 1,
      postRun: runsDone >= 2 && buildings.smelter >= 1,
      smelter: runsDone >= 2 && buildings.smelter >= 1
    };
    const rawKills = parsed.kills && typeof parsed.kills === 'object' ? parsed.kills : {};
    const sumKills = Object.values(rawKills).reduce((a, b) => a + (Number(b) || 0), 0);
    const rawStats = parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {};
    const stats = {
      ...def.stats,
      ...rawStats,
      totalKills: Math.max(sumKills, Number(rawStats.totalKills) || 0)
    };
    const loaded = {
      ...def,
      ...parsed,
      soundOn: parsed.soundOn !== false,
      musicOn: parsed.musicOn !== false,
      hapticsOn: parsed.hapticsOn !== false,
      tutorialDone: Boolean(parsed.tutorialDone || runsDone >= 1),
      mineLevel,
      selectedRig: parsed.selectedRig || 'standard',
      unlockedRigs: Array.isArray(parsed.unlockedRigs) && parsed.unlockedRigs.length ? parsed.unlockedRigs : ['standard'],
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
      kills: rawKills,
      stats,
      vaultArtifacts: parsed.vaultArtifacts && typeof parsed.vaultArtifacts === 'object' ? parsed.vaultArtifacts : {},
      discoveredPerks: Array.isArray(parsed.discoveredPerks) ? parsed.discoveredPerks : [],
      arsenalPerks: parsed.arsenalPerks && typeof parsed.arsenalPerks === 'object' ? parsed.arsenalPerks : {},
      contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [],
      achievements: parsed.achievements && typeof parsed.achievements === 'object' ? parsed.achievements : {},
      upgrades: upgs,
      artifacts: (() => {
        const rawArts = Array.isArray(parsed.artifacts) ? parsed.artifacts : [];
        return rawArts.slice(Math.floor(rawArts.length / 3) * 3);
      })(),
      ingots: Math.max(0, Math.floor(parsed.ingots || 0)) + Math.floor((Array.isArray(parsed.artifacts) ? parsed.artifacts.length : 0) / 3),
      firstSeenAt: typeof parsed.firstSeenAt === 'number' ? parsed.firstSeenAt : Date.UTC(2026, 11, 26, 0, 0),
      readUpdates: Array.isArray(parsed.readUpdates)
        ? parsed.readUpdates
        : (window.GAME_UPDATES || []).filter(u => u.category === 'archive').map(u => u.id)
    };
    if (typeof window.ensureContracts === 'function') window.ensureContracts(loaded);
    return loaded;
  } catch (e) {
    return window.createDefaultSave();
  }
};

window.getSmelterStatus = function getSmelterStatus(save, nowMs = Date.now()) {
  const cfg = window.getSmelterConfigForSave(save);
  const slotMins = cfg.slotMins || [6, 10, 15];
  const rawJobs = (save && save.smelter && Array.isArray(save.smelter.jobs)) ? save.smelter.jobs : [];
  const usedSlots = new Set();
  const slotJobs = Array.from({ length: cfg.maxSlots }, () => null);
  const jobs = rawJobs.map((j, idx) => {
    let slot = typeof j.slot === 'number' && j.slot >= 0 && j.slot < 3 ? j.slot : idx;
    while (usedSlots.has(slot) && slot < 3) slot++;
    if (usedSlots.has(slot)) slot = idx;
    usedSlots.add(slot);
    const durMin = slotMins[Math.min(2, slot)];
    const dur = j.durationMs || (durMin * 60 * 1000);
    const elapsed = Math.max(0, nowMs - j.startedAt);
    const remainingMs = Math.max(0, dur - elapsed);
    const progress = Math.min(1, elapsed / dur);
    const info = { idx, slot, startedAt: j.startedAt, durationMs: dur, durationMin: Math.round(dur / 60000), remainingMs, progress, ready: remainingMs <= 0 };
    if (slot >= 0 && slot < cfg.maxSlots) slotJobs[slot] = info;
    return info;
  });
  const readyCount = jobs.filter(j => j.ready).length;
  const activeCount = jobs.length - readyCount;
  const freeSlots = slotJobs.filter(s => !s).length;
  return { jobs, slotJobs, readyCount, activeCount, freeSlots, maxSlots: cfg.maxSlots, slotMins, durationMin: cfg.durationMin, lvl: cfg.lvl };
};

window.startSmeltJob = function startSmeltJob(save, slotIdx, nowMs = Date.now()) {
  const cfg = window.getSmelterConfigForSave(save);
  const slotMins = cfg.slotMins || [6, 10, 15];
  if (!save.smelter || !Array.isArray(save.smelter.jobs)) save.smelter = { jobs: [] };
  const sm = window.getSmelterStatus(save, nowMs);
  let targetSlot = (typeof slotIdx === 'number' && slotIdx >= 0 && slotIdx < cfg.maxSlots) ? slotIdx : -1;
  if (targetSlot >= 0) {
    if (sm.slotJobs[targetSlot]) return { ok: false, reason: 'full' };
  } else {
    targetSlot = sm.slotJobs.findIndex(s => !s);
    if (targetSlot < 0) return { ok: false, reason: 'full' };
  }
  if ((save.gold || 0) < cfg.goldCost) return { ok: false, reason: 'gold' };
  const durMin = slotMins[Math.min(2, targetSlot)];
  const durMs = durMin * 60 * 1000;
  save.gold -= cfg.goldCost;
  // Normalize existing jobs to keep their fixed slots intact
  save.smelter.jobs = sm.jobs.map(j => ({ slot: j.slot, startedAt: j.startedAt, durationMs: j.durationMs }));
  save.smelter.jobs.push({ slot: targetSlot, startedAt: nowMs, durationMs: durMs });
  save.smelter.jobs.sort((a, b) => a.slot - b.slot);
  window.writeSave(save);
  return { ok: true, slot: targetSlot, durationMin: durMin };
};

window.claimSmeltJobs = function claimSmeltJobs(save, nowMs = Date.now(), slotIdx) {
  if (!save.smelter || !Array.isArray(save.smelter.jobs)) return 0;
  const sm = window.getSmelterStatus(save, nowMs);
  const onlySlot = typeof slotIdx === 'number' && slotIdx >= 0 && slotIdx < 3 ? slotIdx : -1;
  let claimed = 0;
  const remaining = [];
  for (const j of sm.jobs) {
    const matchSlot = onlySlot < 0 || j.slot === onlySlot;
    if (matchSlot && j.ready) {
      claimed++;
    } else {
      remaining.push({ slot: j.slot, startedAt: j.startedAt, durationMs: j.durationMs });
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

window.getUpgradeCost = function getUpgradeCost(upgDef, currentLvl, rigTier = 1) {
  const tierMult = Math.pow(1.30, Math.max(0, (rigTier || 1) - 1));
  if (currentLvl <= 20) {
    return Math.round(upgDef.baseCost * tierMult * Math.pow(upgDef.costMult, currentLvl));
  }
  const base20 = upgDef.baseCost * tierMult * Math.pow(upgDef.costMult, 20);
  return Math.round(base20 * Math.pow(1.10, currentLvl - 20));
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
  // Чесна формула рівнів: +50м глибини (макс. 450м і у виборі рівня, і в шахті), +30с часу (стеля 8:00)
  const rows = Math.min(450, 150 + (level - 1) * 50);
  const displayDepth = rows;
  const surviveSec = Math.min(480, 300 + (level - 1) * 30);
  const depthScale = Math.min(1.5, 1 + Math.max(0, level - 5) * 0.025);
  // Геометричне посилення ворогів за рівнем шахти: +5 рівнів машини або нова машина кожні ~3 рівні
  const enemyScale = Number(Math.pow(1.48, level - 1).toFixed(2));
  const enemyDmgScale = Number(Math.pow(1.24, level - 1).toFixed(2));
  const spawnPaceMult = Math.max(0.55, Number((1 - (level - 1) * 0.04).toFixed(2)));
  const mutator = level >= 2 ? window.MINE_MUTATORS[(level - 2) % window.MINE_MUTATORS.length] : null;
  return { level, maxUnlocked, cols, rows, displayDepth, surviveSec, depthScale, enemyScale, enemyDmgScale, spawnPaceMult, mutator };
};

// Оцінка готовності поточної машини до обраного рівня шахти (індикатор складності без блокування входу)
window.getMineReadiness = function getMineReadiness(save, level) {
  const L = Math.max(1, Math.floor(level || 1));
  const rig = window.getSelectedRig ? window.getSelectedRig(save) : { id: 'standard', tier: 1, dmgMult: 1, drillMult: 1, hpMult: 1 };
  const rigUpg = window.getRigUpgrades ? window.getRigUpgrades(save, rig.id) : (save && save.upgrades) || {};
  const avgUpg = ((rigUpg.drillDmg || 0) + (rigUpg.speed || 0) + (rigUpg.drillSize || 0) + (rigUpg.turretDmg || 0)) / 4;
  // Потужність машини: базовий клас (tier) + прокачка в Майстерні
  const tierPower = Math.pow(1.42, Math.max(0, (rig.tier || 1) - 1));
  const upgPower = 1 + avgUpg * 0.145;
  const curPower = Math.round(100 * tierPower * upgPower);
  // Цільова потужність рівня: LV.1 = 100 (базова), LV.2 = ~165 (T1 ~5 ур.), LV.3 = ~235 (T1 ~9-10 ур.), LV.4 = ~325 (потрібна 2-га машина!)
  const recPower = Math.round(100 * Math.pow(1.48, L - 1) * (L === 1 ? 1.0 : 0.96));
  const pct = Math.round((curPower / Math.max(1, recPower)) * 100);
  const status = pct >= 95 ? 'ready' : (pct >= 70 ? 'challenging' : 'danger');
  return { status, pct, curPower, recPower };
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
  const rigId = opts.rigId || (window.AppState && window.AppState.save && window.AppState.save.selectedRig) || 'standard';
  if (rigId !== 'standard') {
    const customImg = window.getLoadedImage(`rig.${rigId}`);
    if (customImg) {
      if (opts.layers === 'ground') return;
      const tier = Math.max(1, Math.min(6, opts.tier || 1));
      const scale = (opts.scale || 1.0) * (0.94 + (tier - 1) * 0.055);
      const maxDim = 92;
      const asp = customImg.naturalWidth / Math.max(1, customImg.naturalHeight);
      const dw = asp >= 1 ? maxDim : maxDim * asp;
      const dh = asp >= 1 ? maxDim / asp : maxDim;
      ctx.save();
      ctx.translate(opts.x || 0, opts.y || 0);
      ctx.rotate(opts.angle || 0);
      ctx.scale(scale, scale);
      ctx.drawImage(customImg, -dw * 0.5, -dh * 0.5, dw, dh);
      ctx.restore();
      return;
    }
  }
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

// ===================== КОНТРАКТИ, ДОСЯГНЕННЯ ТА ЕКСПОРТ СЕЙВУ =====================

window.CONTRACT_TYPES = [
  { id: 'veins',   baseTarget: 12, maxTarget: 22, goldBase: 280, ingots: 0, uk: 'Видобудь золотих жил',   en: 'Mine gold veins' },
  { id: 'kills',   baseTarget: 45, maxTarget: 90, goldBase: 300, ingots: 0, uk: 'Знищ підземних жуків',   en: 'Eliminate bugs' },
  { id: 'burrows', baseTarget: 3,  maxTarget: 5,  goldBase: 360, ingots: 0, uk: 'Зруйнуй нір монстрів',   en: 'Destroy monster burrows' },
  { id: 'chests',  baseTarget: 3,  maxTarget: 5,  goldBase: 340, ingots: 0, uk: 'Відкрий скринь у норах', en: 'Open cave chests' },
  { id: 'boss',    baseTarget: 2,  maxTarget: 2,  goldBase: 420, ingots: 1, uk: 'Переможи Босів у шахті', en: 'Defeat Mine Bosses' },
  { id: 'extract', baseTarget: 3,  maxTarget: 3,  goldBase: 400, ingots: 1, uk: 'Успішно евакуюйся',      en: 'Extract safely' }
];

window.generateContract = function generateContract(save, excludeIds = []) {
  const pool = window.CONTRACT_TYPES.filter(c => !excludeIds.includes(c.id));
  const pick = pool[Math.floor(Math.random() * pool.length)] || window.CONTRACT_TYPES[0];
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const mult = typeof window.getMineGoldMult === 'function' ? window.getMineGoldMult(mineLvl) : 1;
  const span = Math.max(0, pick.maxTarget - pick.baseTarget);
  const target = pick.baseTarget + Math.floor(Math.random() * (span + 1));
  const rewardGold = Math.round((pick.goldBase * mult) / 10) * 10;
  return {
    id: pick.id,
    target,
    progress: 0,
    rewardGold,
    rewardIngots: pick.ingots || 0
  };
};

window.ensureContracts = function ensureContracts(save) {
  if (!save) return [];
  if (!Array.isArray(save.contracts)) save.contracts = [];
  save.contracts = save.contracts.filter(c => c && c.id && c.target > 0).slice(0, 3);
  while (save.contracts.length < 3) {
    const used = save.contracts.map(c => c.id);
    save.contracts.push(window.generateContract(save, used));
  }
  return save.contracts;
};

window.updateContractsFromRun = function updateContractsFromRun(save, result) {
  if (!save || !result) return;
  window.ensureContracts(save);
  const killsSum = result.killsByType
    ? Object.values(result.killsByType).reduce((a, b) => a + (Number(b) || 0), 0)
    : 0;
  const delta = {
    veins: result.veinsMined || 0,
    kills: killsSum,
    burrows: result.burrowsDestroyed || 0,
    chests: result.chestsOpened || 0,
    boss: result.bossesKilled || 0,
    extract: result.won ? 1 : 0
  };
  for (let i = 0; i < save.contracts.length; i++) {
    const c = save.contracts[i];
    const add = delta[c.id] || 0;
    if (add > 0) c.progress = Math.min(c.target, (c.progress || 0) + add);
  }
  if (!save.stats || typeof save.stats !== 'object') {
    save.stats = { totalKills: 0, totalBosses: 0, totalVeins: 0, totalBurrows: 0, totalChests: 0, totalRelics: 0, totalWins: 0 };
  }
  save.stats.totalKills = (save.stats.totalKills || 0) + killsSum;
  save.stats.totalBosses = (save.stats.totalBosses || 0) + (result.bossesKilled || 0);
  save.stats.totalVeins = (save.stats.totalVeins || 0) + (result.veinsMined || 0);
  save.stats.totalBurrows = (save.stats.totalBurrows || 0) + (result.burrowsDestroyed || 0);
  save.stats.totalChests = (save.stats.totalChests || 0) + (result.chestsOpened || 0);
  save.stats.totalRelics = (save.stats.totalRelics || 0) + (Array.isArray(result.artifactsFound) ? result.artifactsFound.length : 0);
  if (result.won) save.stats.totalWins = (save.stats.totalWins || 0) + 1;
};

window.claimContract = function claimContract(save, idx) {
  window.ensureContracts(save);
  const c = save.contracts[idx];
  if (!c || (c.progress || 0) < c.target) return { ok: false };
  save.gold = (save.gold || 0) + (c.rewardGold || 0);
  save.ingots = (save.ingots || 0) + (c.rewardIngots || 0);
  const used = save.contracts.filter((_, i) => i !== idx).map(x => x.id);
  used.push(c.id);
  save.contracts[idx] = window.generateContract(save, used);
  window.writeSave(save);
  return { ok: true, gold: c.rewardGold || 0, ingots: c.rewardIngots || 0 };
};

window.ACHIEVEMENTS_CATALOG = [
  { id: 'first_blood',   stat: 'totalKills',   target: 100, bonusType: 'dmg',   bonusVal: 0.03, uk: 'Перша кров',        ukDesc: 'Знищ 100 жуків',          en: 'First Blood',     enDesc: 'Eliminate 100 bugs',      ukBonus: '+3% шкоди турелі', enBonus: '+3% Turret DMG' },
  { id: 'bug_slayer',    stat: 'totalKills',   target: 500, bonusType: 'dmg',   bonusVal: 0.05, uk: 'Винищувач рою',     ukDesc: 'Знищ 500 жуків',          en: 'Swarm Slayer',    enDesc: 'Eliminate 500 bugs',      ukBonus: '+5% шкоди турелі', enBonus: '+5% Turret DMG' },
  { id: 'gold_rusher',   stat: 'totalVeins',   target: 40,  bonusType: 'gold',  bonusVal: 0.04, uk: 'Золота лихоманка',  ukDesc: 'Видобудь 40 жил',         en: 'Gold Rush',       enDesc: 'Mine 40 gold veins',      ukBonus: '+4% золота',       enBonus: '+4% Gold' },
  { id: 'deep_diver',    stat: 'bestDepth',    target: 120, bonusType: 'drill', bonusVal: 0.05, uk: 'Глибокий бур',      ukDesc: 'Досягни глибини 120м',    en: 'Deep Diver',      enDesc: 'Reach 120m depth',        ukBonus: '+5% шкоди бура',   enBonus: '+5% Drill DMG' },
  { id: 'boss_hunter',   stat: 'totalBosses',  target: 3,   bonusType: 'hp',    bonusVal: 0.06, uk: 'Мисливець на босів',ukDesc: 'Переможи 3 босів',        en: 'Boss Hunter',     enDesc: 'Defeat 3 bosses',         ukBonus: '+6% макс. HP',     enBonus: '+6% Max HP' },
  { id: 'burrow_buster', stat: 'totalBurrows', target: 10,  bonusType: 'speed', bonusVal: 0.04, uk: 'Підривник нір',     ukDesc: 'Зруйнуй 10 нір монстрів', en: 'Burrow Buster',   enDesc: 'Destroy 10 burrows',      ukBonus: '+4% швидкості',    enBonus: '+4% Speed' },
  { id: 'relic_seeker',  stat: 'totalRelics',  target: 6,   bonusType: 'gold',  bonusVal: 0.05, uk: 'Шукач реліквій',    ukDesc: 'Знайди 6 реліквій',       en: 'Relic Seeker',    enDesc: 'Collect 6 relics',        ukBonus: '+5% золота',       enBonus: '+5% Gold' },
  { id: 'architect',     stat: 'buildings',    target: 5,   bonusType: 'hp',    bonusVal: 0.05, uk: 'Архітектор бази',   ukDesc: 'Побудуй 5 будівель',      en: 'Base Architect',  enDesc: 'Build 5 base buildings',  ukBonus: '+5% макс. HP',     enBonus: '+5% Max HP' }
];

window.getAchievementValue = function getAchievementValue(save, ach) {
  if (!save || !ach) return 0;
  if (ach.stat === 'bestDepth') return save.bestDepth || 0;
  if (ach.stat === 'buildings') {
    const b = save.buildings || {};
    return Object.values(b).filter(v => (v || 0) > 0).length;
  }
  return (save.stats && save.stats[ach.stat]) || 0;
};

window.claimAchievement = function claimAchievement(save, achId) {
  const ach = (window.ACHIEVEMENTS_CATALOG || []).find(a => a.id === achId);
  if (!ach) return { ok: false };
  if (!save.achievements) save.achievements = {};
  if (save.achievements[achId]) return { ok: false };
  if (window.getAchievementValue(save, ach) < ach.target) return { ok: false };
  save.achievements[achId] = true;
  save.ingots = (save.ingots || 0) + 1;
  window.writeSave(save);
  return { ok: true, ach };
};

window.getAchievementBonuses = function getAchievementBonuses(save) {
  const out = { goldMult: 1, dmgMult: 1, drillMult: 1, hpMult: 1, speedMult: 1 };
  const unlocked = (save && save.achievements) || {};
  for (const ach of (window.ACHIEVEMENTS_CATALOG || [])) {
    if (!unlocked[ach.id]) continue;
    if (ach.bonusType === 'gold') out.goldMult += ach.bonusVal;
    else if (ach.bonusType === 'dmg') out.dmgMult += ach.bonusVal;
    else if (ach.bonusType === 'drill') out.drillMult += ach.bonusVal;
    else if (ach.bonusType === 'hp') out.hpMult += ach.bonusVal;
    else if (ach.bonusType === 'speed') out.speedMult += ach.bonusVal;
  }
  return out;
};

window.getClaimableRetentionCount = function getClaimableRetentionCount(save) {
  if (!save) return 0;
  window.ensureContracts(save);
  let cnt = 0;
  for (const c of save.contracts) {
    if ((c.progress || 0) >= c.target) cnt++;
  }
  const unlocked = save.achievements || {};
  for (const a of (window.ACHIEVEMENTS_CATALOG || [])) {
    if (!unlocked[a.id] && window.getAchievementValue(save, a) >= a.target) cnt++;
  }
  return cnt;
};

window.exportSaveCode = function exportSaveCode(save) {
  try {
    const json = JSON.stringify(save || window.loadSave());
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'BB1:' + btoa(bin);
  } catch (e) {
    return '';
  }
};

window.importSaveCode = function importSaveCode(rawCode) {
  try {
    const trimmed = String(rawCode || '').trim();
    if (!trimmed.startsWith('BB1:')) return { ok: false };
    const bin = atob(trimmed.slice(4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.gold !== 'number') return { ok: false };
    localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
    return { ok: true, save: window.loadSave() };
  } catch (e) {
    return { ok: false };
  }
};

