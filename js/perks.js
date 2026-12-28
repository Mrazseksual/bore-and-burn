// Рогалик-система бойових підсилень: 10 унікальних перків, рарність, стакаємість та 5 синергій.

window.PERK_RARITIES = {
  common: { id: 'common', weight: 60, mult: 1.0,  border: 'border-stone-500/70', badge: 'bg-stone-700 text-stone-200', glow: '' },
  rare:   { id: 'rare',   weight: 30, mult: 1.45, border: 'border-sky-400/80',   badge: 'bg-sky-700/80 text-sky-100',  glow: 'shadow-[0_0_16px_rgba(56,189,248,0.28)]' },
  epic:   { id: 'epic',   weight: 10, mult: 2.0,  border: 'border-fuchsia-400/90', badge: 'bg-fuchsia-700/80 text-fuchsia-100', glow: 'shadow-[0_0_22px_rgba(232,121,249,0.38)]' }
};

window.PERK_DEFS = [
  { id: 'ricochet', icon: 'ricochet', maxLvl: 5 },
  { id: 'magma',    icon: 'magma', maxLvl: 5 },
  { id: 'shrapnel', icon: 'shrapnel', maxLvl: 5 },
  { id: 'overheat', icon: 'overheat', maxLvl: 5 },
  { id: 'drone',    icon: 'drone', maxLvl: 5 },
  { id: 'arc',      icon: 'arc', maxLvl: 5 },
  { id: 'collapse', icon: 'collapse', maxLvl: 5 },
  { id: 'cryo',     icon: 'cryo', maxLvl: 5 },
  { id: 'leech',    icon: 'leech', maxLvl: 5 },
  { id: 'sonic',    icon: 'sonic', maxLvl: 5 },
  { id: 'flamethrower', icon: 'flamethrower', maxLvl: 5 },
  { id: 'mines',    icon: 'mines', maxLvl: 5 },
  { id: 'magnet',       icon: 'magnet', maxLvl: 5 },
  { id: 'overload',     icon: 'overload', maxLvl: 5 },
  { id: 'sentry',       icon: 'sentry', maxLvl: 5 },
  { id: 'tesla_pylon',  icon: 'tesla_pylon', maxLvl: 5 },
  { id: 'gravity',      icon: 'gravity', maxLvl: 5 },
  { id: 'boomerang',    icon: 'boomerang', maxLvl: 5 },
  { id: 'laser',        icon: 'laser', maxLvl: 5 },
  { id: 'missiles',     icon: 'missiles', maxLvl: 5 },
  { id: 'dynamite',     icon: 'dynamite', maxLvl: 5 },
  { id: 'phase_dash',   icon: 'phase_dash', maxLvl: 5 },
  { id: 'aegis',        icon: 'aegis', maxLvl: 5 },
  { id: 'greed_engine', icon: 'greed_engine', maxLvl: 5 },
  { id: 'gold_armor',   icon: 'gold_armor', maxLvl: 5 },
  { id: 'berserk',      icon: 'berserk', maxLvl: 5 },
  { id: 'acid_gel',     icon: 'acid_gel', maxLvl: 5 },
  { id: 'harpoon',      icon: 'harpoon', maxLvl: 5 },
  { id: 'mortar',       icon: 'mortar', maxLvl: 5 },
  { id: 'thorns',       icon: 'thorns', maxLvl: 5 },
  { id: 'cryo_nova',    icon: 'cryo_nova', maxLvl: 5 },
  { id: 'cluster_bomb', icon: 'cluster_bomb', maxLvl: 5 },
  { id: 'emp_pulse',    icon: 'emp_pulse', maxLvl: 5 },
  { id: 'drill_vortex', icon: 'drill_vortex', maxLvl: 5 },
  { id: 'nano_shield',  icon: 'nano_shield', maxLvl: 5 },
  { id: 'crit_core',    icon: 'crit_core', maxLvl: 5 }
];

window.SYNERGY_DEFS = [
  { id: 'frost_shatter',   pair: ['ricochet', 'cryo'] },
  { id: 'hell_tunnel',     pair: ['magma', 'collapse'] },
  { id: 'storm_core',      pair: ['arc', 'overheat'] },
  { id: 'living_forge',    pair: ['shrapnel', 'sonic'] },
  { id: 'blood_saw',       pair: ['drone', 'leech'] },
  { id: 'fortress_line',   pair: ['sentry', 'tesla_pylon'] },
  { id: 'void_shredder',   pair: ['gravity', 'boomerang'] },
  { id: 'rail_barrage',    pair: ['laser', 'missiles'] },
  { id: 'demolition_king', pair: ['dynamite', 'mines'] },
  { id: 'midas_fury',      pair: ['greed_engine', 'gold_armor'] },
  { id: 'toxic_rain',      pair: ['acid_gel', 'mortar'] },
  { id: 'shatter_storm',   pair: ['cryo_nova', 'cluster_bomb'] },
  { id: 'iron_fortress',   pair: ['thorns', 'nano_shield'] },
  { id: 'rail_vortex',     pair: ['drill_vortex', 'harpoon'] },
  { id: 'overclock_crit',  pair: ['emp_pulse', 'crit_core'] }
];

window.getActiveSynergies = function(perks) {
  const active = new Set();
  for (const s of window.SYNERGY_DEFS) {
    if ((perks[s.pair[0]] || 0) > 0 && (perks[s.pair[1]] || 0) > 0) {
      active.add(s.id);
    }
  }
  return active;
};

window.getUnlockedSynergiesIfPicked = function(perks, perkId) {
  const next = Object.assign({}, perks, { [perkId]: (perks[perkId] || 0) + 1 });
  const before = window.getActiveSynergies(perks);
  const after = window.getActiveSynergies(next);
  const out = [];
  after.forEach(id => { if (!before.has(id)) out.push(id); });
  return out;
};

window.rollPerkRarity = function(boosted = false, luckLvl = 0) {
  const luckBonus = Math.max(0, luckLvl || 0) * 0.06;
  if (boosted) {
    return Math.random() < Math.min(0.65, 0.35 + luckBonus) ? 'epic' : 'rare';
  }
  const commonW = Math.max(25, window.PERK_RARITIES.common.weight - luckLvl * 5);
  const rareW = window.PERK_RARITIES.rare.weight + luckLvl * 3.5;
  const epicW = window.PERK_RARITIES.epic.weight + luckLvl * 1.8;
  const total = commonW + rareW + epicW;
  let roll = Math.random() * total;
  if ((roll -= commonW) <= 0) return 'common';
  if ((roll -= rareW) <= 0) return 'rare';
  return 'epic';
};

window.MAX_ACTIVE_PERKS = 6;

window.rollPerkChoices = function(currentPerks, count = 3, opts = {}) {
  const banned = new Set(Array.isArray(opts.bannedPerks) ? opts.bannedPerks : []);
  const exclude = new Set(Array.isArray(opts.excludeIds) ? opts.excludeIds : []);
  const luckLvl = opts.luckLvl || 0;
  const maxSlots = window.MAX_ACTIVE_PERKS || 6;

  const ownedIds = new Set(
    Object.keys(currentPerks || {}).filter(id => (currentPerks[id] || 0) > 0)
  );
  const slotsFull = ownedIds.size >= maxSlots;

  // Якщо вже набрано 5 різних перків — пропонуємо ТІЛЬКИ покращення вже наявних (до maxLvl)
  let baseDefs = slotsFull
    ? window.PERK_DEFS.filter(d => ownedIds.has(d.id) && (currentPerks[d.id] || 0) < d.maxLvl)
    : window.PERK_DEFS.filter(d => (currentPerks[d.id] || 0) < d.maxLvl && !banned.has(d.id));

  let pool = baseDefs.filter(d => !exclude.has(d.id));
  if (pool.length < count && baseDefs.length > pool.length) {
    pool = baseDefs;
  }
  const src = pool.length > 0 ? pool : (slotsFull ? [] : window.PERK_DEFS);
  const copy = [...src];
  const picks = [];
  for (let i = 0; i < count && copy.length > 0; i++) {
    // Легкий пріоритет для перків, які закривають синергію або вже є в білді (щоб із 26 перків реально збирати комбо!)
    const weights = copy.map(d => {
      const owned = (currentPerks[d.id] || 0) > 0;
      const unlocksSyn = window.getUnlockedSynergiesIfPicked(currentPerks, d.id).length > 0;
      return 1.0 + (owned ? 0.65 : 0) + (unlocksSyn ? 1.15 : 0);
    });
    const totalW = weights.reduce((s, w) => s + w, 0);
    let r = Math.random() * totalW;
    let idx = 0;
    for (let k = 0; k < copy.length; k++) {
      r -= weights[k];
      if (r <= 0) { idx = k; break; }
    }
    const def = copy.splice(idx, 1)[0];
    const rarity = window.rollPerkRarity(!!opts.boostedRarity, luckLvl);
    const curLvl = currentPerks[def.id] || 0;
    const arsenalLvl = (opts.arsenalPerks && typeof opts.arsenalPerks === 'object')
      ? Math.max(0, Math.min(2, Math.floor(opts.arsenalPerks[def.id] || 0)))
      : 0;
    const nextLvl = curLvl === 0 ? Math.min(def.maxLvl, 1 + arsenalLvl) : Math.min(def.maxLvl, curLvl + 1);
    picks.push({
      id: def.id,
      icon: def.icon,
      rarity,
      nextLvl,
      arsenalBoosted: curLvl === 0 && arsenalLvl > 0,
      newSynergies: window.getUnlockedSynergiesIfPicked(currentPerks, def.id)
    });
  }
  return picks;
};
