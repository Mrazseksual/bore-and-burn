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
    max: 50,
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
    max: 50,
    icon: 'speed',
    baseCost: 75,
    costMult: 1.23,
    getValue(lvl) {
      // Плавна керована швидкість: 3.0 -> ~5.1 на LV.25 -> стеля ~5.8 бл/сек (без хаотичного телепорту на 12+ рівнях)
      const v = 3.0 + 2.8 * (1 - Math.exp(-Math.max(0, lvl) / 18));
      return Math.round(v * 10) / 10;
    },
    formatStat(lvl) {
      return window.I18N.t('upg.speed.stat', { val: this.getValue(lvl).toFixed(1) });
    }
  },
  {
    id: 'drillSize',
    max: 50,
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
    max: 50,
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

// Налаштування Плавильні: ~1.15 заїзду золота -> 1 злиток (фіксовані тиглі 6/10/15 хв)
window.SMELTER_CONFIG = {
  goldCost: 600,
  durationMs: 6 * 60 * 1000,
  maxSlots: 3
};

// Дослідження Лабораторії (Рероли карток, Бани зайвих перків, Шанс рідкісних/епічних)
window.LAB_UPGRADES = [
  { id: 'reroll', icon: 'reroll', max: 4, baseCost: 260, costMult: 1.85 },
  { id: 'ban',    icon: 'ban',    max: 4, baseCost: 300, costMult: 1.85 },
  { id: 'luck',   icon: 'luck',   max: 5, baseCost: 240, costMult: 1.75 }
];

window.getLabUpgradeCost = function getLabUpgradeCost(def, curLvl, save) {
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const mult = window.getMineGoldMult ? Math.pow(window.getMineGoldMult(mineLvl), 0.52) : 1;
  const gold = Math.round((def.baseCost * Math.pow(def.costMult, curLvl) * mult) / 10) * 10;
  const ingots = curLvl >= 4 ? 6 : (curLvl === 3 ? 4 : (curLvl === 2 ? 2 : 0));
  return { gold, ingots };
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
  { id: 'repair_kit',    icon: 'repair_kit',    cost: 140 },
  { id: 'nitro_pack',    icon: 'nitro_pack',    cost: 160 },
  { id: 'gold_magnet',   icon: 'gold_magnet',   cost: 190 },
  { id: 'relic_scanner', icon: 'star_compass',  cost: 240 }
];

// Апгрейди Радарної вишки (LV.1..3: підсвітка жил, скринь, нір і артефактів)
window.RADAR_UPGRADES = [
  { lvl: 1, cost: 120 },
  { lvl: 2, cost: 280 },
  { lvl: 3, cost: 550 }
];

// Автошахта (пасивний видобуток золота в реальному часі, відкривається на LV.8 шахти)
window.AUTOMINE_CONFIG = {
  unlockLevel: 8,
  maxLvl: 5,
  maxHours: 8,
  baseUpgradeCost: 450,
  costMult: 1.75
};

// Економіка будівництва та покращення будівель бази (драйвовий старт -> глибокий ендгейм)
window.BUILDING_ECONOMY = {
  merchant: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 150 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 4 },
      { lvl: 3, currency: 'ingots', cost: 10 }
    ]
  },
  workshop: {
    maxLvl: 5,
    build: { currency: 'gold', cost: 250 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 3 },
      { lvl: 3, currency: 'ingots', cost: 8 },
      { lvl: 4, currency: 'ingots', cost: 22 },
      { lvl: 5, currency: 'ingots', cost: 55 }
    ]
  },
  smelter: {
    maxLvl: 3,
    build: { currency: 'gold', cost: 500 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 6 },
      { lvl: 3, currency: 'ingots', cost: 14 }
    ]
  },
  radar: {
    maxLvl: 3,
    build: { currency: 'ingots', cost: 4 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 8 },
      { lvl: 3, currency: 'ingots', cost: 14 }
    ]
  },
  lab: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 6 },
    upgrades: []
  },
  hangar: {
    maxLvl: 1,
    build: { currency: 'ingots', cost: 5 },
    upgrades: []
  },
  automine: {
    maxLvl: 5,
    reqMineLvl: 8,
    build: { currency: 'ingots', cost: 12 },
    upgrades: [
      { lvl: 2, currency: 'ingots', cost: 10 },
      { lvl: 3, currency: 'ingots', cost: 16 },
      { lvl: 4, currency: 'ingots', cost: 24 },
      { lvl: 5, currency: 'ingots', cost: 36 }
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
    build: { currency: 'ingots', cost: 10 },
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

// Арсенал: покращення ВІДКРИТИХ перків до 3-го стартового рівня (довгострокова ціль без зламу рогалика)
// Значення в save.arsenalPerks[id]: 0 = старт LV.1, 1 = старт LV.2 (10 зл.), 2 = старт LV.3 (24 зл.)
window.ARSENAL_COSTS = { 1: 10, 2: 24 };

// Нагороди злитками за Боса та за перше проходження нового рівня шахти
window.getBossIngotReward = function getBossIngotReward(mineLevel) {
  const L = Math.max(1, Math.floor(mineLevel || 1));
  if (L >= 20) return 4;
  if (L >= 12) return 3;
  if (L >= 6) return 2;
  return 1;
};

window.getFirstClearIngots = function getFirstClearIngots(mineLevel) {
  const L = Math.max(1, Math.floor(mineLevel || 1));
  return L % 5 === 0 ? 5 : 2;
};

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
  const cost = window.ARSENAL_COSTS[cur + 1] || 24;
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
  // Однакова ціна для всіх 3 тиглів (~1.15 переможного заїзду золота)
  const scaledGoldCost = Math.round((620 * mult * discount) / 50) * 50;
  // Фіксовані тиглі за часом: Тигель 1 = 6 хв, Тигель 2 = 10 хв, Тигель 3 = 15 хв
  const slotMins = [6, 10, 15];
  const mins = slotMins[0];
  return {
    goldCost: Math.max(550, scaledGoldCost),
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
      totalWins: 0,
      totalSynergies: 0,
      totalDailyWins: 0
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
    clearedLevels: [],
    daily: { date: '', done: false },
    streak: { day: 0, lastClaimDate: '', ranTodayDate: '' },
    rigMastery: {},
    firstSeenAt: Date.now(),
    readUpdates: (window.GAME_UPDATES || []).filter(u => u.category === 'archive').map(u => u.id)
  };
};

// Журнал оновлень гри (українською та англійською). Нові записи додаються зверху!
window.GAME_UPDATES = [
  {
    id: '2026-12-29-swarm-survival',
    date: '29.12.2026',
    time: '18:25',
    ts: Date.UTC(2026, 11, 29, 16, 25),
    category: 'major',
    uk: {
      title: 'Режим Виживання: Щільний Рій, Прориви та Арени 10×10',
      tags: 'Геймплей · Баланс · Графіка · Виправлення',
      summary: 'Звичайні жуки стали тоншими, але тепер атакують щільними зграями вже з 4-ї секунди; додано підземні прориви-засідки, Приливи Рою, великі арени 10×10 та нове контрастне освітлення.',
      sections: [
        {
          heading: 'Драйв виживання у шахті',
          items: [
            'Баланс «Зграя замість губок»: звичайні ройовики мають -38% HP (соковито розлітаються від залпів і вибухів), але їх у 2.5× більше, а перший контакт починається вже на 4-й секунді.',
            'Підземні прориви-засідки: кожні ~20с попереду чи збоку по курсу бура порода тріскається й світиться 1.25с, після чого вилазить засідка з 4–6 жуків, затискаючи в кліщі.',
            'Приливи Рою (Swarm Surges): кожні ~30с починається 13-секундний натиск із ×1.85 темпом спавну та миттєвим проривом, після якого є коротке вікно для здобичі.',
            'Великі печери-арени 10×10: нори зі скринями розширено в просторі зали, де тебе чекають 7–10 охоронців із фланговим оточенням і місцем для маневрів.'
          ]
        },
        {
          heading: 'Освітлення та стабільність',
          items: [
            'Нове освітлення шахти: чистий теплий робочий світ навколо бура й прожектор фари, читабельний прохолодний напівморок печери, S-крива контрасту та підсвітка жил і кристалів.',
            'Виправлено критичне зависання біля енергощита Кристала Ядра та перезапуск ігрового циклу після дострокового виходу із заїзду.'
          ]
        }
      ]
    },
    en: {
      title: 'Survival Overhaul: Dense Swarms, Breaches & 10×10 Arenas',
      tags: 'Gameplay · Balance · Lighting · Bugfixes',
      summary: 'Regular swarmers are 38% punchier but attack in dense packs from second 4; added telegraphed Underground Breaches, Swarm Surges, huge 10×10 burrow arenas, and upgraded lighting.',
      sections: [
        {
          heading: 'High-Tension Underground Survival',
          items: [
            'Swarm Rebalance: regular bugs have -38% HP for crisp, juicy kills while swarming in 2.5× denser packs starting at second 4.',
            'Underground Breach Ambushes: every ~20s rock ahead or flanking your rig trembles and cracks for 1.25s before 4–6 ambush bugs burst through into your path.',
            'Swarm Surges: 13-second high-pressure surges every ~30s with ×1.85 spawn pace and an immediate breach, followed by brief mining windows.',
            'Huge 10×10 Arena Caverns: burrow treasure rooms expanded into spacious arenas guarded by 7–10 flanking enemies with full 360° room to kite and dodge.'
          ]
        },
        {
          heading: 'Lighting & Stability Fixes',
          items: [
            'Upgraded mine lighting with a clean warm rig work-light, forward headlight punch, readable cool-slate dusk, filmic S-curve contrast, and glowing veins/crystals.',
            'Fixed a freeze when approaching the Core Crystal energy shield and hardened loop restart after ending a run early.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-29-core-fortress',
    date: '29.12.2026',
    time: '17:20',
    ts: Date.UTC(2026, 11, 29, 15, 20),
    category: 'major',
    uk: {
      title: 'Фортеця Ядра, Широкі Шахти (70–100м) і Нові Спрайти',
      tags: 'Контент · Графіка · Оптимізація · Виправлення',
      summary: 'Шахти розширено до 70–100м, Кристал Ядра тепер у 2-шаровій фортеці під охороною Боса-Охоронця з енергощитом, додано 14 нових спрайтів, прискорено запуск і виправлено спавн жуків.',
      sections: [
        {
          heading: 'Широка шахта та Фортеця Ядра',
          items: [
            'Ширину шахт збільшено з 25м до 70м на LV.1 і до 100м на LV.7+ — більше простору для маневрів, жил і знахідок.',
            'Кристал Ядра тепер ховається випадково в лівому або правому крилі біля дна, а навколо нього — 2-шарова стіна породи на +1 рівень міцніша за максимум поточного рівня.',
            'При підході до фортеці пробуджується унікальний Бос-Охоронець Ядра, а сам кристал закривається обертовим червоним енергощитом, доки Боса не знищено.'
          ]
        },
        {
          heading: 'Нова мальована графіка та інтерфейс',
          items: [
            'Додано 11 нових мальованих спрайтів: Кристал Ядра, Червоний Енергощит, Бос-Охоронець, Газовий карман, Магнітний кристал, Термальний гейзер, Сканер реліквій та іконки Заводу, Гільдії, Оновлень і Налаштувань.',
            'Нижня панель міста отримала дизельпанк-плашки та розжарену кнопку СПУСК; усі 12 будівель вирівняно точно по бетонних майданчиках, а Штаб гільдії перенесено вище дока.',
            'Натискання на вже обрані перки у смужці білду (6 слотів) показує їхній повний опис і стати; повторний тап у будь-яке місце закриває підказку.',
            'Зелені індикатори в доці тепер точні по кожній вкладці й одразу відкривають потрібну вкладку з дією.'
          ]
        },
        {
          heading: 'Прискорення та виправлення спавну',
          items: [
            'Дворівневий Service Worker (окремий постійний кеш спрайтів і швидкий кеш коду) + пріоритетне завантаження екрану міста — гра відкривається в рази швидше.',
            'Виправлено 4 баги спавну жуків: закриті нори більше не блокують глобальний ліміт рою, хвилі та боси не зникають на поверхні, жуки не застрягають на краях суб-клітин, а відсталі ройовики очищуються.'
          ]
        }
      ]
    },
    en: {
      title: 'Core Fortress, Wide Mines (70–100m) & New Sprites',
      tags: 'Content · Art · Performance · Bugfixes',
      summary: 'Mines widened to 70–100m, Core Crystal fortified behind a 2-layer +1 tier rock wall and Shielded Boss Guardian, 14 new hand-painted sprites, faster loading, and bug-spawning fixes.',
      sections: [
        {
          heading: 'Wide Mines & Core Fortress',
          items: [
            'Mine width expanded from 25m to 70m on LV.1 and up to 100m on LV.7+ with scaled veins, burrows, and rock pockets.',
            'Core Crystal now hides randomly in the left or right wing near the bottom inside a 2-layer rock fortress wall (+1 tier tougher than the level maximum).',
            'Approaching the fortress awakens the unique Core Guardian Boss and shields the crystal with a rotating crimson energy barrier until the boss is defeated.'
          ]
        },
        {
          heading: 'Hand-Painted Art & UI Polish',
          items: [
            'Added 11 new hand-painted sprites: Core Crystal, Crimson Energy Shield, Boss Guardian, Gas Pocket, Magnet Crystal, Healing Spring, Relic Scanner, and town dock/utility icons.',
            'Upgraded the bottom Town Hub dock with riveted dieselpunk metal plates, aligned all 12 buildings onto their concrete pads, and moved Guild HQ clear above the dock.',
            'Tap any owned perk in the 6-slot build strip to inspect its description and stats; tap anywhere to dismiss.',
            'Smart per-tab dock notification dots now jump straight to the actionable tab.'
          ]
        },
        {
          heading: 'Faster Startup & Spawn Fixes',
          items: [
            'Two-tier Service Worker caching (persistent asset cache + fast code cache) and two-phase priority loading make the town screen appear almost instantly.',
            'Fixed 4 bug-spawning issues: sealed burrows no longer starve the active swarm cap, deep-mine waves/bosses never fall back to the surface bay, sub-cell edge spawning fixed, and distant stragglers recycle cleanly.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-28-gameplay-2',
    date: '28.12.2026',
    time: '21:25',
    ts: Date.UTC(2026, 11, 28, 21, 25),
    category: 'major',
    uk: {
      title: 'Геймплей 2.0 і Новий Хаб Міста',
      tags: 'Геймплей · Інтерфейс · Баланс',
      summary: 'Нижня панель швидкого доступу в місті, Кристал Ядра на дні шахти, інтерактивні кишені в породі, режим OVERDRIVE, покращений таранний ривок і навігаційні стрілки.',
      sections: [
        {
          heading: 'Оновлений екран міста',
          items: [
            'Додано нижній 5-слотовий док: Гараж · Завод · [СПУСК LV.X] · Перки · Гільдія — перехід у будь-який розділ в 1 дотик.',
            'Усередині згрупованих будівель працюють миттєві вкладки без повернення в місто.',
            'Кнопки «Оновлення» та «Налаштування» винесено у правий верхній кут із живими лічильниками.'
          ]
        },
        {
          heading: 'Динаміка та об’єкти в шахті',
          items: [
            'Таймер заїзду стиснуто до 3:00–4:30 хв, а хвилі ворогів прив’язано до відсотків часу (22% / 46% / 70% / 88%) — без просідань темпу.',
            'Кристал Ядра на дні шахти: розбий його буром чи туреллю, щоб зірвати джекпот золота, +1 злиток і достроково викликати капсулу евакуації.',
            '3 типи мікро-об’єктів у породі: Газові кишені (підривають породу й оглушують жуків), Магнітні кристали (+45% Драйву і +24 XP) та Термальні рем-кристали (+25% HP і 6 с прискорення).',
            'Режим OVERDRIVE на 100% Драйву (8 с): ×1.6 швидкості буріння, ×1.4 темпу турелі та ×1.5 золота з жил.',
            'Таранний ривок тепер збиває ворожі снаряди на підльоті, додано навігаційні стрілки навколо бура та смужку 6 слотів білду при виборі перків.'
          ]
        }
      ]
    },
    en: {
      title: 'Gameplay 2.0 & Town Hub Redesign',
      tags: 'Gameplay · UI · Balance',
      summary: '1-tap Town Hub dock, Depth Core Crystal at mine bottom, interactive rock pockets, OVERDRIVE mode, projectile-deflecting Boost, and directional edge arrows.',
      sections: [
        {
          heading: 'Streamlined Town Hub',
          items: [
            'New 5-slot bottom dock: Garage · Foundry · [LAUNCH LV.X] · Perks · Guild for instant 1-tap access.',
            'Grouped building screens now have instant tab switchers without returning to the town map.',
            'Updates and Settings pills moved to the top-right corner with live notification badges.'
          ]
        },
        {
          heading: 'Mine Pacing & World Interactives',
          items: [
            'Tighter 3:00–4:30 run timer with percentage-based enemy waves (22% / 46% / 70% / 88%) and richer deep veins.',
            'Depth Core Crystal at the bottom of the mine: shatter it for jackpot gold, +1 bonus ingot, and instant early Extraction Pod.',
            '3 interactive rock pockets: Gas Pockets (shatter rock & stun bugs), Magnet Crystals (+45% Drive & +24 XP), and Heal Crystals (+25% HP & 6s Speed Surge).',
            'OVERDRIVE mode at 100% Drive (8s): ×1.6 drill speed, ×1.4 turret fire rate, and ×1.5 vein gold.',
            'Ramming Boost now destroys incoming enemy projectiles, plus directional objective arrows around the rig and a 6-slot perk build strip.'
          ]
        }
      ]
    }
  },
  {
    id: '2026-12-28-economy-2',
    date: '28.12.2026',
    time: '20:55',
    ts: Date.UTC(2026, 11, 28, 20, 55),
    category: 'major',
    uk: {
      title: 'Економіка 2.0: Шахта дня, Серія 7 днів і Майстерність машин',
      tags: 'Економіка · Нові механіки · Виправлення',
      summary: 'Перебалансовано золото й злитки, додано щоденну експедицію, 7-денну серію постачання, майстерність машин і 3-рангові досягнення.',
      sections: [
        {
          heading: 'Нові системи прогресії',
          items: [
            'Шахта дня (Daily Expedition) — щодня новий виклик із подвійною аномалією за +3 злитки та ×1.6 золота.',
            'Серія постачання (7 днів) у Штабі гільдії — золото, витратники, злитки та скриня з реліквією на 7-й день без штрафів за пропуск.',
            'Майстерність машин — грай на кожній із 9 машин, відкривай +2 злитки й постійні глобальні бонуси (+2–3%) для всього гаража.',
            'Досягнення тепер мають 3 ранги (Бронза / Срібло / Золото) + додано 4 нові категорії досягнень.',
            'Новий витратник у Торговця — Сканер реліквій (+1 артефакт у шахті та підсвітка на радарі).'
          ]
        },
        {
          heading: 'Чесна економіка та виправлення багів',
          items: [
            'Виправлено стелю прокачки машин у Майстерні (T2–T9 тепер чесно качаються до 15..50 рівнів) і підключено бонус тиру в самому заїзді.',
            'Нормалізовано ціни Майстерні: швидкий догін 0→5 за ~2–4 заїзди та ~18–25 заїздів до максимуму без 500-заїздних стін.',
            'Додано бонус за 1-ше проходження кожного рівня (+2 злитки, а за LV.5/10/15/20 — +5 злитків) та масштабування злитків з босів (+1..+4).',
            'Знижено стартові ціни Ангара, Лабораторії, Антени, Плавильні та Арсеналу; Автошахта відкривається вже на LV.8.',
            'Виправлено індикатор готовності для високих машин та бонус Складу артефактів по босах.'
          ]
        }
      ]
    },
    en: {
      title: 'Economy 2.0: Daily Expedition, 7-Day Streak & Rig Mastery',
      tags: 'Economy · New Systems · Fixes',
      summary: 'Rebalanced gold & ingots, added Daily Expedition, 7-Day Guild Streak, Rig Mastery global bonuses, and 3-tier Achievements.',
      sections: [
        {
          heading: 'New Retention & Progression Systems',
          items: [
            'Daily Expedition — a fresh daily double-mutator challenge rewarding +3 ingots and ×1.6 gold.',
            '7-Day Supply Streak in Guild HQ — earn gold, consumables, ingots, and a Day 7 relic chest with zero streak-loss penalty.',
            'Rig Mastery — master each of the 9 rigs for +2 ingots and permanent global bonuses (+2–3%) across your entire fleet.',
            'Achievements upgraded to 3 tiers (Bronze / Silver / Gold) plus 4 new achievement tracks.',
            'New Merchant consumable — Relic Scanner (+1 guaranteed relic in the mine and radar highlight).'
          ]
        },
        {
          heading: 'Economy Rebalance & Bug Fixes',
          items: [
            'Fixed Workshop upgrade cap (T2–T9 rigs now properly upgrade up to LV.15–50) and applied effective tier stats inside runs.',
            'Normalized Workshop gold curve: fast 2–4 run catch-up (0→5) and smooth ~18–25 runs to max for every rig.',
            'Added First Clear ingot bonuses (+2 ingots per new level, +5 on LV.5/10/15/20) and depth-scaled Boss ingots (+1 to +4).',
            'Lowered early building & Arsenal ingot costs; Auto-Mine now unlocks at Mine LV.8.',
            'Fixed Mine Readiness power calculation for higher-tier rigs and activated Vault boss damage bonus.'
          ]
        }
      ]
    }
  },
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
    const rigTierOf = (rid) => {
      const rObj = (window.RIG_CLASSES || []).find(r => r.id === rid);
      return rObj ? rObj.tier : 1;
    };
    const rawRigUpg = parsed.rigUpgrades && typeof parsed.rigUpgrades === 'object' ? parsed.rigUpgrades : null;
    const rigUpgrades = {};
    if (rawRigUpg) {
      for (const [rid, ru] of Object.entries(rawRigUpg)) {
        if (!ru || typeof ru !== 'object') continue;
        const clean = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
        const rigCap = Math.min(window.getRigMaxStatLevel(rigTierOf(rid)), wsHardCap);
        for (const uDef of (window.WORKSHOP_UPGRADES || [])) {
          clean[uDef.id] = Math.max(0, Math.min(rigCap, Math.floor(ru[uDef.id] || 0)));
        }
        rigUpgrades[rid] = clean;
      }
    } else {
      // Legacy save migration: move old shared upgrades strictly to the currently selected rig
      const migrated = { drillDmg: 0, speed: 0, drillSize: 0, turretDmg: 0 };
      const rigCap = Math.min(window.getRigMaxStatLevel(rigTierOf(selectedRigId)), wsHardCap);
      for (const uDef of (window.WORKSHOP_UPGRADES || [])) {
        migrated[uDef.id] = Math.max(0, Math.min(rigCap, Math.floor(upgs[uDef.id] || 0)));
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
    const rawAch = parsed.achievements && typeof parsed.achievements === 'object' ? parsed.achievements : {};
    const achievements = {};
    for (const [ak, av] of Object.entries(rawAch)) {
      if (av === true) achievements[ak] = 1;
      else if (typeof av === 'number' && av > 0) achievements[ak] = Math.min(3, Math.floor(av));
    }
    const defaultCleared = [];
    for (let cl = 1; cl < mineLevel; cl++) defaultCleared.push(cl);
    const loaded = {
      ...def,
      ...parsed,
      soundOn: parsed.soundOn !== false,
      musicOn: parsed.musicOn !== false,
      hapticsOn: parsed.hapticsOn !== false,
      tutorialDone: Boolean(parsed.tutorialDone || runsDone >= 1),
      mineLevel,
      selectedRig: selectedRigId,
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
      achievements,
      rigUpgrades,
      upgrades: activeUpgrades,
      clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : defaultCleared,
      daily: parsed.daily && typeof parsed.daily === 'object' ? { date: parsed.daily.date || '', done: Boolean(parsed.daily.done) } : { date: '', done: false },
      streak: parsed.streak && typeof parsed.streak === 'object'
        ? { day: Math.max(0, Math.min(7, Math.floor(parsed.streak.day || 0))), lastClaimDate: parsed.streak.lastClaimDate || '', ranTodayDate: parsed.streak.ranTodayDate || '' }
        : { day: 0, lastClaimDate: '', ranTodayDate: '' },
      rigMastery: parsed.rigMastery && typeof parsed.rigMastery === 'object' ? parsed.rigMastery : {},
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
  const tierNum = Math.max(1, Math.floor(rigTier || 1));
  const maxLvl = window.getRigMaxStatLevel(tierNum);
  const approxL = (tierNum - 1) * 3 + 1;
  const econMult = window.getMineGoldMult ? window.getMineGoldMult(approxL) : 1;
  const p = Math.min(1, Math.max(0, (currentLvl || 0) / Math.max(1, maxLvl - 1)));
  // Нормалізована крива: 0->5 швидкий догін (~2-4 заїзди), 0->max стабільно ~18-25 заїздів для БУДЬ-ЯКОЇ машини T1..T9!
  const stepNorm = (10 / maxLvl) * (1 + (tierNum - 1) * 0.035);
  const base = (upgDef && upgDef.baseCost) ? upgDef.baseCost : 80;
  const cost = base * econMult * stepNorm * Math.pow(6.8, p);
  return Math.max(50, Math.round(cost / 5) * 5);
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
  const cols = Math.min(100, 70 + (level - 1) * 5);
  // Чесна формула рівнів: ширина 70->100м, глибина 150->320м (щільніший спуск), таймер 3:00->4:30 (+додатковий час за нори/босів/Ядро)
  const rows = Math.min(320, 150 + (level - 1) * 30);
  const displayDepth = rows;
  const surviveSec = Math.min(270, 180 + (level - 1) * 15);
  const depthScale = Math.min(1.5, 1 + Math.max(0, level - 5) * 0.025);
  // Геометричне посилення HP ворогів, але адекватний ріст їхнього урону (без миттєвого ваншоту на 12+ рівнях!)
  const enemyScale = Number(Math.pow(1.48, level - 1).toFixed(2));
  const enemyDmgScale = Number((1 + (level - 1) * 0.14 + Math.pow(Math.max(0, level - 1), 1.35) * 0.03).toFixed(2));
  const spawnPaceMult = Math.max(0.55, Number((1 - (level - 1) * 0.04).toFixed(2)));
  const mutator = level >= 2 ? window.MINE_MUTATORS[(level - 2) % window.MINE_MUTATORS.length] : null;
  return { level, maxUnlocked, cols, rows, displayDepth, surviveSec, depthScale, enemyScale, enemyDmgScale, spawnPaceMult, mutator };
};

// Оцінка готовності поточної машини до обраного рівня шахти (індикатор складності без блокування входу)
window.getMineReadiness = function getMineReadiness(save, level) {
  const L = Math.max(1, Math.floor(level || 1));
  const rig = window.getSelectedRigClass ? window.getSelectedRigClass(save) : { id: 'standard', tier: 1, dmgMult: 1, drillMult: 1, hpMult: 1 };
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

// ===================== 3-РАНГОВІ ДОСЯГНЕННЯ (Бронза / Срібло / Золото) =====================
window.ACHIEVEMENTS_CATALOG = [
  { id: 'first_blood',   stat: 'totalKills',     targets: [100, 500, 2000],  ingots: [1, 3, 6], bonusType: 'dmg',   bonusVals: [0.02, 0.03, 0.05], uk: 'Винищувач рою',     en: 'Swarm Slayer',     ukStat: 'жуків',        enStat: 'bugs',       ukBonus: 'шкоди турелі', enBonus: 'Turret DMG' },
  { id: 'gold_rusher',   stat: 'totalVeins',     targets: [30, 120, 400],    ingots: [1, 3, 6], bonusType: 'gold',  bonusVals: [0.02, 0.03, 0.05], uk: 'Золота лихоманка',  en: 'Gold Rush',        ukStat: 'жил',          enStat: 'veins',      ukBonus: 'золота',       enBonus: 'Gold' },
  { id: 'deep_diver',    stat: 'bestDepth',      targets: [120, 260, 440],   ingots: [1, 3, 6], bonusType: 'drill', bonusVals: [0.02, 0.03, 0.05], uk: 'Глибокий бур',      en: 'Deep Diver',       ukStat: 'м глибини',    enStat: 'm depth',    ukBonus: 'шкоди бура',   enBonus: 'Drill DMG' },
  { id: 'boss_hunter',   stat: 'totalBosses',    targets: [3, 12, 35],       ingots: [1, 3, 6], bonusType: 'hp',    bonusVals: [0.03, 0.04, 0.06], uk: 'Мисливець на босів',en: 'Boss Hunter',      ukStat: 'босів',        enStat: 'bosses',     ukBonus: 'макс. HP',     enBonus: 'Max HP' },
  { id: 'burrow_buster', stat: 'totalBurrows',   targets: [10, 40, 120],     ingots: [1, 3, 6], bonusType: 'speed', bonusVals: [0.02, 0.03, 0.04], uk: 'Підривник нір',     en: 'Burrow Buster',    ukStat: 'нір',          enStat: 'burrows',    ukBonus: 'швидкості',    enBonus: 'Speed' },
  { id: 'relic_seeker',  stat: 'totalRelics',    targets: [5, 20, 60],       ingots: [1, 3, 6], bonusType: 'gold',  bonusVals: [0.02, 0.03, 0.05], uk: 'Шукач реліквій',    en: 'Relic Seeker',     ukStat: 'реліквій',     enStat: 'relics',     ukBonus: 'золота',       enBonus: 'Gold' },
  { id: 'architect',     stat: 'buildings',      targets: [4, 7, 10],        ingots: [1, 3, 6], bonusType: 'hp',    bonusVals: [0.02, 0.04, 0.06], uk: 'Архітектор бази',   en: 'Base Architect',   ukStat: 'будівель',     enStat: 'buildings',  ukBonus: 'макс. HP',     enBonus: 'Max HP' },
  { id: 'rig_collector', stat: 'unlockedRigs',   targets: [2, 5, 9],         ingots: [2, 4, 8], bonusType: 'dmg',   bonusVals: [0.02, 0.04, 0.06], uk: 'Колекціонер машин', en: 'Fleet Commander',  ukStat: 'машин',        enStat: 'rigs',       ukBonus: 'шкоди турелі', enBonus: 'Turret DMG' },
  { id: 'synergy_master',stat: 'totalSynergies', targets: [2, 10, 30],       ingots: [1, 3, 6], bonusType: 'dmg',   bonusVals: [0.02, 0.03, 0.05], uk: 'Майстер синергій',  en: 'Synergy Master',   ukStat: 'синергій',     enStat: 'synergies',  ukBonus: 'шкоди турелі', enBonus: 'Turret DMG' },
  { id: 'daily_veteran', stat: 'totalDailyWins', targets: [1, 5, 15],        ingots: [2, 4, 8], bonusType: 'gold',  bonusVals: [0.03, 0.04, 0.06], uk: 'Ветеран експедицій',en: 'Daily Veteran',    ukStat: 'експедицій',   enStat: 'daily runs', ukBonus: 'золота',       enBonus: 'Gold' },
  { id: 'mine_conqueror',stat: 'mineLevel',      targets: [5, 12, 22],       ingots: [2, 4, 8], bonusType: 'drill', bonusVals: [0.03, 0.04, 0.06], uk: 'Підкорювач глибин', en: 'Depth Conqueror',  ukStat: 'рів. шахти',   enStat: 'mine LV',    ukBonus: 'шкоди бура',   enBonus: 'Drill DMG' }
];

window.getAchievementClaimedTier = function getAchievementClaimedTier(save, achId) {
  const raw = save && save.achievements ? save.achievements[achId] : 0;
  if (raw === true) return 1;
  return Math.max(0, Math.min(3, Math.floor(Number(raw) || 0)));
};

window.getAchievementValue = function getAchievementValue(save, ach) {
  if (!save || !ach) return 0;
  if (ach.stat === 'bestDepth') return save.bestDepth || 0;
  if (ach.stat === 'mineLevel') return save.mineLevel || 1;
  if (ach.stat === 'unlockedRigs') return Array.isArray(save.unlockedRigs) ? save.unlockedRigs.length : 1;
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
  const curTier = window.getAchievementClaimedTier(save, achId);
  if (curTier >= 3) return { ok: false };
  const target = ach.targets[curTier];
  if (window.getAchievementValue(save, ach) < target) return { ok: false };
  const rewardIngots = ach.ingots[curTier] || 1;
  save.achievements[achId] = curTier + 1;
  save.ingots = (save.ingots || 0) + rewardIngots;
  window.writeSave(save);
  return { ok: true, ach, newTier: curTier + 1, ingots: rewardIngots, bonusPct: Math.round((ach.bonusVals[curTier] || 0) * 100) };
};

window.getAchievementBonuses = function getAchievementBonuses(save) {
  const out = { goldMult: 1, dmgMult: 1, drillMult: 1, hpMult: 1, speedMult: 1 };
  for (const ach of (window.ACHIEVEMENTS_CATALOG || [])) {
    const tier = window.getAchievementClaimedTier(save, ach.id);
    if (tier <= 0) continue;
    let sum = 0;
    for (let i = 0; i < tier; i++) sum += (ach.bonusVals[i] || 0);
    if (ach.bonusType === 'gold') out.goldMult += sum;
    else if (ach.bonusType === 'dmg') out.dmgMult += sum;
    else if (ach.bonusType === 'drill') out.drillMult += sum;
    else if (ach.bonusType === 'hp') out.hpMult += sum;
    else if (ach.bonusType === 'speed') out.speedMult += sum;
  }
  // Додаємо глобальні бонуси від Майстерності машин!
  if (typeof window.getAllRigMasteryBonuses === 'function') {
    const rm = window.getAllRigMasteryBonuses(save);
    out.goldMult += rm.goldBonus;
    out.dmgMult += rm.dmgBonus;
    out.drillMult += rm.drillBonus;
    out.hpMult += rm.hpBonus;
    out.speedMult += rm.speedBonus;
  }
  return out;
};

// ===================== ЩОДЕННА ЕКСПЕДИЦІЯ («ШАХТА ДНЯ») =====================
window.getTodayKey = function getTodayKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

window.getDailyExpeditionInfo = function getDailyExpeditionInfo(save, nowMs = Date.now()) {
  const today = window.getTodayKey(nowMs);
  const maxUnlocked = Math.max(1, (save && save.mineLevel) || 1);
  // Детермінований хеш за датою (однаковий протягом доби)
  let h = 2166136261;
  for (let i = 0; i < today.length; i++) {
    h ^= today.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.abs(h);
  const level = maxUnlocked <= 1 ? 1 : (1 + (h % Math.max(1, maxUnlocked)));
  const muts = window.MINE_MUTATORS || [];
  const m1 = muts[h % muts.length] || null;
  const m2 = muts[(h + 2) % muts.length] || null;
  const done = Boolean(save && save.daily && save.daily.date === today && save.daily.done);
  return {
    date: today,
    level,
    mutators: m1 && m2 && m1.id !== m2.id ? [m1, m2] : (m1 ? [m1] : []),
    rewardIngots: 3,
    goldMult: 1.6,
    done
  };
};

// ===================== 7-ДЕННА СЕРІЯ ПОСТАЧАННЯ В ШТАБІ ГІЛЬДІЇ =====================
window.GUILD_STREAK_REWARDS = [
  { day: 1, type: 'gold',   baseGold: 350, ingots: 0, uk: 'Золото',          en: 'Gold' },
  { day: 2, type: 'ingots', baseGold: 0,   ingots: 2, uk: '+2 злитки',       en: '+2 Ingots' },
  { day: 3, type: 'cons',   consId: 'gold_magnet', ingots: 1, uk: 'Магніт +1 зл.', en: 'Magnet +1 ing.' },
  { day: 4, type: 'gold',   baseGold: 650, ingots: 1, uk: 'Золото +1 зл.',   en: 'Gold +1 ing.' },
  { day: 5, type: 'ingots', baseGold: 0,   ingots: 3, uk: '+3 злитки',       en: '+3 Ingots' },
  { day: 6, type: 'cons',   consId: 'relic_scanner', ingots: 2, uk: 'Сканер +2 зл.', en: 'Scanner +2 ing.' },
  { day: 7, type: 'chest',  baseGold: 900, ingots: 6, relic: true, uk: 'Скриня: +6 зл. + реліквія', en: 'Chest: +6 ing. + Relic' }
];

window.getStreakStatus = function getStreakStatus(save, nowMs = Date.now()) {
  const today = window.getTodayKey(nowMs);
  const st = (save && save.streak) ? save.streak : { day: 0, lastClaimDate: '', ranTodayDate: '' };
  const claimedToday = st.lastClaimDate === today;
  const ranToday = st.ranTodayDate === today;
  const nextDay = claimedToday ? st.day : ((st.day % 7) + 1);
  const canClaim = ranToday && !claimedToday;
  const mineLvl = Math.max(1, (save && save.mineLevel) || 1);
  const gMult = window.getMineGoldMult ? window.getMineGoldMult(mineLvl) : 1;
  const rewards = window.GUILD_STREAK_REWARDS.map(r => ({
    ...r,
    scaledGold: r.baseGold ? Math.round((r.baseGold * gMult) / 10) * 10 : 0
  }));
  return { day: st.day || 0, nextDay, ranToday, claimedToday, canClaim, rewards };
};

window.markRanTodayForStreak = function markRanTodayForStreak(save, nowMs = Date.now()) {
  if (!save) return;
  const today = window.getTodayKey(nowMs);
  if (!save.streak || typeof save.streak !== 'object') {
    save.streak = { day: 0, lastClaimDate: '', ranTodayDate: '' };
  }
  save.streak.ranTodayDate = today;
};

window.claimStreakReward = function claimStreakReward(save, nowMs = Date.now()) {
  const info = window.getStreakStatus(save, nowMs);
  if (!info.canClaim) return { ok: false };
  const today = window.getTodayKey(nowMs);
  const r = info.rewards[info.nextDay - 1];
  if (!r) return { ok: false };
  if (r.scaledGold > 0) save.gold = (save.gold || 0) + r.scaledGold;
  if (r.ingots > 0) save.ingots = (save.ingots || 0) + r.ingots;
  if (r.consId) {
    if (!Array.isArray(save.activeConsumables)) save.activeConsumables = [];
    if (!save.activeConsumables.includes(r.consId)) save.activeConsumables.push(r.consId);
  }
  let relicAdded = null;
  if (r.relic && Array.isArray(window.ARTIFACTS_CATALOG) && window.ARTIFACTS_CATALOG.length) {
    const pick = window.ARTIFACTS_CATALOG[Math.floor(Math.random() * window.ARTIFACTS_CATALOG.length)];
    relicAdded = pick;
    if (!save.vaultArtifacts || typeof save.vaultArtifacts !== 'object') save.vaultArtifacts = {};
    save.vaultArtifacts[pick.id] = (save.vaultArtifacts[pick.id] || 0) + 1;
    if (!Array.isArray(save.artifacts)) save.artifacts = [];
    save.artifacts.push(pick.id);
    if (save.artifacts.length >= 3) {
      save.ingots = (save.ingots || 0) + 1;
      save.artifacts = save.artifacts.slice(3);
    }
  }
  save.streak = { day: info.nextDay, lastClaimDate: today, ranTodayDate: today };
  window.writeSave(save);
  return { ok: true, reward: r, relicAdded };
};

// ===================== МАЙСТЕРНІСТЬ МАШИН (Глобальний бонус +2% за кожну машину) =====================
window.RIG_MASTERY_DEFS = {
  standard:  { stat: 'gold',  val: 0.02, uk: '+2% золота всім',        en: '+2% Gold (All)' },
  twin:      { stat: 'drill', val: 0.02, uk: '+2% шкоди бура всім',    en: '+2% Drill DMG (All)' },
  pyro:      { stat: 'dmg',   val: 0.02, uk: '+2% шкоди турелі всім',  en: '+2% Turret DMG (All)' },
  cryo:      { stat: 'hp',    val: 0.03, uk: '+3% макс. ХП всім',      en: '+3% Max HP (All)' },
  tesla:     { stat: 'speed', val: 0.02, uk: '+2% швидкості всім',     en: '+2% Speed (All)' },
  laser:     { stat: 'dmg',   val: 0.03, uk: '+3% шкоди турелі всім',  en: '+3% Turret DMG (All)' },
  seismo:    { stat: 'hp',    val: 0.03, uk: '+3% макс. ХП всім',      en: '+3% Max HP (All)' },
  harvester: { stat: 'gold',  val: 0.03, uk: '+3% золота всім',        en: '+3% Gold (All)' },
  gravity:   { stat: 'drill', val: 0.03, uk: '+3% шкоди бура всім',    en: '+3% Drill DMG (All)' }
};

window.RIG_MASTERY_GOALS = { kills: 150, veins: 30, wins: 3 };

window.getRigMasteryStatus = function getRigMasteryStatus(save, rigId) {
  const m = (save && save.rigMastery && save.rigMastery[rigId]) || { kills: 0, veins: 0, wins: 0, mastered: false };
  const g = window.RIG_MASTERY_GOALS;
  const doneKills = Math.min(g.kills, m.kills || 0);
  const doneVeins = Math.min(g.veins, m.veins || 0);
  const doneWins = Math.min(g.wins, m.wins || 0);
  const pct = Math.round(((doneKills / g.kills) + (doneVeins / g.veins) + (doneWins / g.wins)) / 3 * 100);
  const mastered = Boolean(m.mastered || (doneKills >= g.kills && doneVeins >= g.veins && doneWins >= g.wins));
  const def = window.RIG_MASTERY_DEFS[rigId] || window.RIG_MASTERY_DEFS.standard;
  return { kills: doneKills, veins: doneVeins, wins: doneWins, goals: g, pct, mastered, def };
};

window.updateRigMasteryFromRun = function updateRigMasteryFromRun(save, rigId, result) {
  if (!save || !rigId || !result) return false;
  if (!save.rigMastery || typeof save.rigMastery !== 'object') save.rigMastery = {};
  const cur = save.rigMastery[rigId] || { kills: 0, veins: 0, wins: 0, mastered: false };
  const wasMastered = Boolean(cur.mastered);
  const killsSum = result.killsByType ? Object.values(result.killsByType).reduce((a, b) => a + (Number(b) || 0), 0) : 0;
  cur.kills = (cur.kills || 0) + killsSum;
  cur.veins = (cur.veins || 0) + (result.veinsMined || 0);
  if (result.won) cur.wins = (cur.wins || 0) + 1;
  const g = window.RIG_MASTERY_GOALS;
  if (!wasMastered && cur.kills >= g.kills && cur.veins >= g.veins && cur.wins >= g.wins) {
    cur.mastered = true;
    save.rigMastery[rigId] = cur;
    save.ingots = (save.ingots || 0) + 2;
    return true;
  }
  save.rigMastery[rigId] = cur;
  return false;
};

window.getAllRigMasteryBonuses = function getAllRigMasteryBonuses(save) {
  const out = { goldBonus: 0, dmgBonus: 0, drillBonus: 0, hpBonus: 0, speedBonus: 0 };
  if (!save || !save.rigMastery) return out;
  for (const r of (window.RIG_CLASSES || [])) {
    const st = window.getRigMasteryStatus(save, r.id);
    if (!st.mastered) continue;
    const d = st.def;
    if (d.stat === 'gold') out.goldBonus += d.val;
    else if (d.stat === 'dmg') out.dmgBonus += d.val;
    else if (d.stat === 'drill') out.drillBonus += d.val;
    else if (d.stat === 'hp') out.hpBonus += d.val;
    else if (d.stat === 'speed') out.speedBonus += d.val;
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
  for (const a of (window.ACHIEVEMENTS_CATALOG || [])) {
    const tier = window.getAchievementClaimedTier(save, a.id);
    if (tier < 3 && window.getAchievementValue(save, a) >= a.targets[tier]) cnt++;
  }
  if (typeof window.getStreakStatus === 'function' && window.getStreakStatus(save).canClaim) cnt++;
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

