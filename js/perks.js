// Рогалик-система бойових підсилень: 10 унікальних перків, рарність, стакаємість та 5 синергій.

window.PERK_RARITIES = {
  common: { id: 'common', weight: 60, mult: 1.0,  border: 'border-stone-500/70', badge: 'bg-stone-700 text-stone-200', glow: '' },
  rare:   { id: 'rare',   weight: 30, mult: 1.45, border: 'border-sky-400/80',   badge: 'bg-sky-700/80 text-sky-100',  glow: 'shadow-[0_0_16px_rgba(56,189,248,0.28)]' },
  epic:   { id: 'epic',   weight: 10, mult: 2.0,  border: 'border-fuchsia-400/90', badge: 'bg-fuchsia-700/80 text-fuchsia-100', glow: 'shadow-[0_0_22px_rgba(232,121,249,0.38)]' }
};

window.PERK_DEFS = [
  { id: 'ricochet', icon: '⤴️', maxLvl: 5 },
  { id: 'magma',    icon: '🌋', maxLvl: 5 },
  { id: 'shrapnel', icon: '💥', maxLvl: 5 },
  { id: 'overheat', icon: '🔥', maxLvl: 5 },
  { id: 'drone',    icon: '⚙️', maxLvl: 5 },
  { id: 'arc',      icon: '⚡', maxLvl: 5 },
  { id: 'collapse', icon: '🪨', maxLvl: 5 },
  { id: 'cryo',     icon: '❄️', maxLvl: 5 },
  { id: 'leech',    icon: '🩸', maxLvl: 5 },
  { id: 'sonic',    icon: '🔊', maxLvl: 5 },
  { id: 'flamethrower', icon: '🧯', maxLvl: 5 },
  { id: 'mines',    icon: '💣', maxLvl: 5 },
  { id: 'magnet',   icon: '🧲', maxLvl: 5 },
  { id: 'overload', icon: '☄️', maxLvl: 5 }
];

window.SYNERGY_DEFS = [
  { id: 'frost_shatter', pair: ['ricochet', 'cryo'] },
  { id: 'hell_tunnel',   pair: ['magma', 'collapse'] },
  { id: 'storm_core',    pair: ['arc', 'overheat'] },
  { id: 'living_forge',  pair: ['shrapnel', 'sonic'] },
  { id: 'blood_saw',     pair: ['drone', 'leech'] }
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

window.rollPerkRarity = function(boosted = false) {
  if (boosted) {
    return Math.random() < 0.35 ? 'epic' : 'rare';
  }
  const list = Object.values(window.PERK_RARITIES);
  const total = list.reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * total;
  for (const r of list) {
    roll -= r.weight;
    if (roll <= 0) return r.id;
  }
  return 'common';
};

window.rollPerkChoices = function(currentPerks, count = 3, opts = {}) {
  const pool = window.PERK_DEFS.filter(d => (currentPerks[d.id] || 0) < d.maxLvl);
  const src = pool.length >= count ? pool : window.PERK_DEFS;
  const copy = [...src];
  const picks = [];
  for (let i = 0; i < count && copy.length > 0; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    const def = copy.splice(idx, 1)[0];
    const rarity = window.rollPerkRarity(!!opts.boostedRarity);
    const curLvl = currentPerks[def.id] || 0;
    picks.push({
      id: def.id,
      icon: def.icon,
      rarity,
      nextLvl: curLvl + 1,
      newSynergies: window.getUnlockedSynergiesIfPicked(currentPerks, def.id)
    });
  }
  return picks;
};
