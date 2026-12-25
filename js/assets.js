// Єдиний реєстр графічних ассетів під твій AI-арт.
// Поки шлях до файлу порожній (null), гра автоматично малює стилізовану векторну графіку.
// Щойно ти покладеш PNG у папку assets/ і вкажеш шлях (наприклад, 'assets/menu_bg.png'),
// гра сама підвантажить картинку без змін у коді!

window.ASSET_PATHS = {
  ui: {
    menuBg: 'assets/ui/menu_bg.webp',           // фон головного меню BORE & BURN
    buttonFrame: 'assets/ui/button_frame.webp', // прозора рамка під кнопки
    cardCommon: 'assets/ui/card_common.webp',   // рамка звичайного перку / апгрейду
    cardRare: 'assets/ui/card_rare.webp',       // рамка рідкісного перку
    cardEpic: 'assets/ui/card_epic.webp',       // рамка епічного перку
    cardSynergy: 'assets/ui/card_synergy.webp', // рамка синергії / еволюції
    modalFrame: 'assets/ui/modal_frame.webp',   // металева панель для модальних вікон
    townBg: 'assets/ui/town_bg.webp',           // панорамна карта шахтарської бази
    townHud: 'assets/ui/town_hud.webp',         // верхній дизельпанк-HUD городка
    mineHud: 'assets/ui/mine_hud.webp',         // верхній бойовий HUD шахти
    boostBtn: 'assets/ui/boost_btn.webp'        // кругла кнопка ривка / форсажу
  },
  buildings: {
    mine: 'assets/town/mine.webp',
    merchant: 'assets/town/merchant.webp',
    merchantLocked: 'assets/town/ruins.webp',
    workshop: 'assets/town/workshop.webp',
    workshopLocked: 'assets/town/ruins.webp',
    smelter: 'assets/town/smelter.webp',
    smelterLocked: 'assets/town/ruins.webp',
    lab: 'assets/town/lab.webp',
    labLocked: 'assets/town/ruins.webp',
    hangar: 'assets/town/hangar.webp',
    radar: 'assets/town/radar.webp',
    automine: 'assets/town/automine.webp',
    ruins: 'assets/town/ruins.webp'
  },
  blocks: {
    sand: 'assets/blocks/sand.webp',     // Пісок (10 ХП)
    clay: 'assets/blocks/clay.webp',     // Глина (20 ХП)
    gravel: 'assets/blocks/gravel.webp', // Гравій (50 ХП)
    stone: 'assets/blocks/stone.webp',   // Камінь (базальт/сланець)
    tunnelFloor: 'assets/blocks/tunnel_floor.webp', // Безшовна текстура проритого дна тунелю
    shaftWall: 'assets/blocks/shaft_wall.webp',     // Сталеві клепані боки шахти
    launchBay: 'assets/blocks/launch_bay.webp',     // Стартовий шлюз із броневоротами
    chest: 'assets/blocks/chest.webp',              // Сундук із золотом у норах жуків
    extractionPod: 'assets/blocks/extraction_pod.webp', // Капсула евакуації
    goldOverlay: 'assets/blocks/gold_vein.webp',    // Вкраплення золотих самородків у породі
    amberVein: 'assets/blocks/amber_vein.webp',     // Рідкісна янтарно-рудна жила в породі
    artifactOverlay: null               // 'assets/blocks/artifact_glow.png' — мерехтіння артефакту в блоці
  },
  drillSkins: {
    tier1: null,          // 'assets/drill/hull_tier1_rusty.png'  (старт)
    tier2: null,          // 'assets/drill/hull_tier2_miner.png'  (всі 4 пункти >= 5)
    tier3: null,          // 'assets/drill/hull_tier3_chrome.png' (всі 4 пункти >= 10)
    tier4: null,          // 'assets/drill/hull_tier4_plasma.png' (всі 4 пункти >= 15)
    tier5: null,          // 'assets/drill/hull_tier5_apex.png'   (всі 4 пункти >= 20)
    tier6: null           // 'assets/drill/hull_tier6_titan.png'  (всі 4 пункти = 25)
  },
  // Модульний бур (js/rig.js): шари, зібрані по якорях відносно центру шасі. Усі спрайти — носом вправо.
  rig: {
    chassis: 'assets/rig/chassis.webp', // корпус 192×128 su, центр (0,0)
    drill: 'assets/rig/drill.webp',     // носовий бур, основа на якорі (+80, 0)
    turret: 'assets/rig/turret.webp',   // башта, вісь на якорі (+10, 0)
    sideSaw: null,                      // 'assets/rig/side_saw.png'    — бортова пила
    sideShield: null,                   // 'assets/rig/side_shield.png' — бортовий щит
    sideCoil: null                      // 'assets/rig/side_coil.png'   — бортова котушка
  },
  enemies: {
    rusher: 'assets/enemies/rusher.webp',
    spitter: 'assets/enemies/spitter.webp',
    armored: 'assets/enemies/armored.webp',
    pyro: 'assets/enemies/pyro.webp',
    frost: 'assets/enemies/frost.webp',
    brood: 'assets/enemies/brood.webp',
    digger: 'assets/enemies/digger.webp',
    kamikaze: 'assets/enemies/kamikaze.webp',
    burrow: 'assets/enemies/burrow.webp'
  }
};

window.IMAGES = {};

window.loadConfiguredAssets = function loadConfiguredAssets() {
  function walk(group, prefix) {
    for (const [k, val] of Object.entries(group)) {
      const id = prefix ? `${prefix}.${k}` : k;
      if (val && typeof val === 'object') {
        walk(val, id);
      } else if (typeof val === 'string' && val.trim().length > 0) {
        const img = new Image();
        img.src = val;
        window.IMAGES[id] = img;
      }
    }
  }
  walk(window.ASSET_PATHS, '');
};

window.getLoadedImage = function getLoadedImage(id) {
  const img = window.IMAGES[id];
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
};

// Єдиний реєстр дизельпанк/індустріальних SVG-іконок (0 системних емодзі в усій грі!)
window.UI_ICONS = {
  // Ресурси та базовий UI
  coin: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#d97706" stroke="#fde68a" stroke-width="1.2"/><circle cx="8" cy="8" r="4" fill="#f59e0b" stroke="#92400e" stroke-width="0.9"/><path d="M8 5.2l1.6 2.8L8 10.8 6.4 8z" fill="#fef3c7"/></svg>`,
  ingot: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M2.2 11.8L4.4 5.2h7.2l2.2 6.6z" fill="#ea580c" stroke="#fed7aa" stroke-width="1.1" stroke-linejoin="round"/><path d="M4.8 6.2h6.4l1.1 2.3H3.7z" fill="#fb923c"/></svg>`,
  relic: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M8 1.5l4.2 5.2L8 14.5 3.8 6.7z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 2.8l2.2 3.9L8 12.6 5.8 6.7z" fill="#38bdf8"/></svg>`,
  lock: `<svg viewBox="0 0 16 16" class="w-3 h-3 shrink-0 inline-block align-[-1.5px] mr-0.5" aria-hidden="true"><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#d6d3d1" stroke-width="1.7" stroke-linecap="round"/><rect x="3.5" y="7" width="9" height="6.8" rx="1.4" fill="#57534e" stroke="#e7e5e4" stroke-width="1.1"/><circle cx="8" cy="10.4" r="1.1" fill="#fbbf24"/></svg>`,
  flame: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block align-[-1.5px]" aria-hidden="true"><path d="M8.5 1.8c1.8 2.4 4 4.3 4 7.3a4.5 4.5 0 1 1-9 0c0-1.9 1-3.5 2.2-4.7.2 1.2.8 2 1.6 2.3-.5-1.6-.2-3.4 1.2-4.9z" fill="#f97316" stroke="#fde68a" stroke-width="0.9"/></svg>`,
  crown: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M2 12L3.2 5l3.3 3L8 3.5 9.5 8l3.3-3L14 12z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1" stroke-linejoin="round"/></svg>`,
  shield: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M8 1.5l5.5 2.2v4.1c0 3.3-2.3 5.5-5.5 6.7C4.8 13.3 2.5 11.1 2.5 7.8V3.7z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.1"/></svg>`,
  reroll: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.8v2.6h-2.6" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ban: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><circle cx="8" cy="8" r="5.8" fill="none" stroke="#f87171" stroke-width="1.6"/><path d="M4 4l8 8" stroke="#f87171" stroke-width="1.6"/></svg>`,
  luck: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M8 1.5l1.9 4.6 4.6 1.9-4.6 1.9L8 14.5l-1.9-4.6L1.5 8l4.6-1.9z" fill="#34d399" stroke="#d1fae5" stroke-width="0.9"/></svg>`,
  depth: `<svg viewBox="0 0 16 16" class="w-3.5 h-3.5 shrink-0 inline-block" aria-hidden="true"><path d="M8 2v12M4.5 10.5L8 14l3.5-3.5" fill="none" stroke="#d6d3d1" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 5 унікальних висококонтрастних артефактів-реліквій
  amber_fossil: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="12,2 20,7 19,17 12,22 5,17 4,7" fill="#d97706" stroke="#fef3c7" stroke-width="1.4"/><polygon points="12,5 17,8.5 16.2,15.5 12,18.8 7.8,15.5 7,8.5" fill="#fbbf24"/><circle cx="12" cy="12" r="2.6" fill="#78350f"/><path d="M12 8.5v7M9.5 11l5 2M14.5 11l-5 2" stroke="#fef3c7" stroke-width="0.9"/></svg>`,
  ancient_gear: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="#0369a1" stroke="#bae6fd" stroke-width="1.6" stroke-dasharray="3.2 2.2"/><circle cx="12" cy="12" r="5.8" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1.2"/><circle cx="12" cy="12" r="2.5" fill="#1c1917" stroke="#fbbf24" stroke-width="1.2"/></svg>`,
  obsidian_idol: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="12,2 18,6 17,21 7,21 6,6" fill="#4c1d95" stroke="#e9d5ff" stroke-width="1.3"/><polygon points="12,4.5 15.5,7.2 14.8,19 9.2,19 8.5,7.2" fill="#7e22ce"/><circle cx="10" cy="10.5" r="1.4" fill="#f0abfc"/><circle cx="14" cy="10.5" r="1.4" fill="#f0abfc"/><path d="M9.5 15h5" stroke="#e9d5ff" stroke-width="1.3" stroke-linecap="round"/></svg>`,
  core_shard: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="12,1.5 19.5,10 12,22.5 4.5,10" fill="#0891b2" stroke="#cffafe" stroke-width="1.4"/><polygon points="12,4 16.5,10 12,19 7.5,10" fill="#22d3ee"/><polygon points="12,6.5 14.2,10 12,14.8 9.8,10" fill="#ecfeff"/></svg>`,
  star_compass: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="#292524" stroke="#facc15" stroke-width="1.6"/><polygon points="12,3 14.2,10 21,12 14.2,14 12,21 9.8,14 3,12 9.8,10" fill="#fbbf24" stroke="#fef9c3" stroke-width="0.9"/><circle cx="12" cy="12" r="2.2" fill="#38bdf8"/></svg>`
};

window.getIconSVG = function getIconSVG(id, sizeClass = 'w-4 h-4') {
  if (window.UI_ICONS[id]) {
    return window.UI_ICONS[id].replace(/w-\d+(?:\.\d+)? h-\d+(?:\.\d+)?/, sizeClass);
  }
  const map = {
    // Майстерня
    drillDmg:   { c: '#fbbf24', d: 'M12 2L19 10L12 22L5 10Z' },
    speed:      { c: '#38bdf8', d: 'M4 17l5-5-3-3 10-4-4 10-3-3-5 5z' },
    drillSize:  { c: '#f97316', d: 'M4 12h16M12 4v16M7 7l10 10M17 7L7 17' },
    turretDmg:  { c: '#f43f5e', d: 'M12 3v18M3 12h18M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z' },
    // Класи машин
    standard:   { c: '#fbbf24', d: 'M4 8h11l5 4-5 4H4z' },
    twin:       { c: '#fb923c', d: 'M4 6h10l6 3-6 3H4zm0 6h10l6 3-6 3H4z' },
    pyro:       { c: '#ef4444', d: 'M12 2c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.5 1.5-4.5 3-6 0 2 1 3 2 3.5-1-2.5 0-5.5 1-8.5z' },
    // Витратники
    repair_kit: { c: '#34d399', d: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z' },
    nitro_pack: { c: '#facc15', d: 'M13 2L4 14h6l-1 8 9-12h-6z' },
    gold_magnet:{ c: '#fbbf24', d: 'M6 4v8a6 6 0 0 0 12 0V4h-3v8a3 3 0 0 1-6 0V4z' },
    // Мутатори
    magma_vein: { c: '#f97316', d: 'M12 3l8 16H4z' },
    permafrost: { c: '#38bdf8', d: 'M12 2v20M2 12h20M5 5l14 14M19 5L5 19' },
    unstable:   { c: '#ef4444', d: 'M12 2l2.5 6.5L21 9l-5 4.5 1.5 6.5L12 16.5 6.5 20 8 13.5 3 9l6.5-.5z' },
    digger_nest:{ c: '#eab308', d: 'M12 2L20 12L12 22L4 12Z' },
    elite_swarm:{ c: '#c084fc', d: 'M3 18L5 7l4.5 4.5L12 4l2.5 7.5L19 7l2 11z' }
  };
  const m = map[id];
  if (m) {
    return `<svg viewBox="0 0 24 24" class="${sizeClass} shrink-0 inline-block" aria-hidden="true"><path d="${m.d}" fill="${m.c}" stroke="#1c1917" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  }
  // Для всіх 26 перків — чіткий індустріальний гексагон-емблема за типом перку
  const perkColors = {
    magma: '#f97316', overheat: '#ef4444', flamethrower: '#fb923c', dynamite: '#f97316', mines: '#ef4444', missiles: '#f43f5e',
    arc: '#38bdf8', tesla_pylon: '#22d3ee', laser: '#38bdf8', cryo: '#67e8f9', aegis: '#38bdf8', phase_dash: '#22d3ee',
    gravity: '#c084fc', sonic: '#a855f7', overload: '#e879f9',
    greed_engine: '#facc15', gold_armor: '#fbbf24', magnet: '#facc15',
    leech: '#f43f5e', berserk: '#ef4444'
  };
  const col = perkColors[id] || '#fbbf24';
  return `<svg viewBox="0 0 24 24" class="${sizeClass} shrink-0 inline-block" aria-hidden="true"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="1.8"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="${col}"/></svg>`;
};

