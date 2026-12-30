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
    mineSelectFrame: 'assets/ui/mine_select_frame.webp', // рамка вибору рівня шахти
    pauseFrame: 'assets/ui/pause_frame.webp',            // рамка меню паузи
    resultFrame: 'assets/ui/result_frame.webp',          // рамка звіту/статистики заїзду
    townBg: 'assets/ui/town_bg.webp',           // панорамна карта шахтарської бази
    townHud: 'assets/ui/town_hud.webp',         // верхній дизельпанк-HUD городка
    mineHud: 'assets/ui/mine_hud.webp',         // верхній бойовий HUD шахти
    boostBtn: 'assets/ui/boost_btn.webp',       // кругла кнопка ривка / форсажу
    pauseBtn: 'assets/ui/pause_btn.webp',       // сталева кнопка паузи в шахті
    badgeReward: 'assets/ui/badge_reward.webp', // емблема готових нагород над Штабом гільдії
    badgeBuild: 'assets/ui/badge_build.webp'    // емблема будівництва над руїнами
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
    vault: 'assets/town/vault.webp',     // Склад артефактів
    guild: 'assets/town/guild.webp',     // Штаб гільдії
    arsenal: 'assets/town/arsenal.webp', // Арсенал
    updates: 'assets/town/updates.webp', // Вісник оновлень
    ruins: 'assets/town/ruins.webp'
  },
  blocks: {
    sand: 'assets/blocks/sand.webp',     // Пісок (10 ХП)
    clay: 'assets/blocks/clay.webp',     // Глина (20 ХП)
    gravel: 'assets/blocks/gravel.webp', // Гравій (50 ХП)
    stone: 'assets/blocks/stone.webp',   // Камінь (базальт/сланець)
    limestone: 'assets/blocks/limestone.webp', // Вапняк (порода #5)
    slate: 'assets/blocks/slate.webp',         // Сланець (порода #6)
    granite: 'assets/blocks/granite.webp',     // Граніт (порода #7)
    basalt: 'assets/blocks/basalt.webp',       // Базальт (порода #8)
    copper: 'assets/blocks/copper.webp',       // Мідна порода (порода #9)
    iron: 'assets/blocks/iron.webp',           // Залізна руда (порода #10)
    quartzite: 'assets/blocks/quartzite.webp', // Кварцит (порода #11)
    obsidian: 'assets/blocks/obsidian.webp',   // Обсидіан (порода #12)
    sulfur: 'assets/blocks/sulfur.webp',       // Сірчана порода (порода #13)
    malachite: 'assets/blocks/malachite.webp', // Малахіт (порода #14)
    cobalt: 'assets/blocks/cobalt.webp',       // Кобальт (порода #15)
    titanium: 'assets/blocks/titanium.webp',   // Титан (порода #16)
    tungsten: 'assets/blocks/tungsten.webp',   // Вольфрам (порода #17)
    amethyst: 'assets/blocks/amethyst.webp',   // Аметист (порода #18)
    ruby: 'assets/blocks/ruby.webp',           // Рубін (порода #19)
    emerald: 'assets/blocks/emerald.webp',     // Смарагд (порода #20)
    sapphire: 'assets/blocks/sapphire.webp',   // Сапфір (порода #21)
    diamond: 'assets/blocks/diamond.webp',     // Алмазна порода (порода #22)
    gabbro: 'assets/blocks/gabbro.webp',       // Габро (порода #23)
    uranium: 'assets/blocks/uranium.webp',     // Уранова порода (порода #24)
    mythril: 'assets/blocks/mythril.webp',     // Міфрил (порода #25)
    adamantite: 'assets/blocks/adamantite.webp', // Адамантит (порода #26)
    abyssal: 'assets/blocks/abyssal.webp',     // Абіссаль (порода #27)
    iridium: 'assets/blocks/iridium.webp',     // Іридій (порода #28)
    neutron: 'assets/blocks/neutron.webp',     // Нейтронна порода (порода #29)
    titancore: 'assets/blocks/titancore.webp', // Ядро Титана (порода #30)
    tunnelFloor: 'assets/blocks/tunnel_floor.webp', // Безшовна текстура проритого дна тунелю
    shaftWall: 'assets/blocks/shaft_wall.webp',     // Сталеві клепані боки шахти
    launchBay: 'assets/blocks/launch_bay.webp',     // Стартовий шлюз із броневоротами
    chest: 'assets/blocks/chest.webp',              // Сундук із золотом у норах жуків
    extractionPod: 'assets/blocks/extraction_pod.webp', // Капсула евакуації
    supplyPod: 'assets/blocks/supply_pod.webp',         // Капсула постачання (Антена)
    goldOverlay: 'assets/blocks/gold_vein.webp',    // Вкраплення золотих самородків у породі
    amberVein: 'assets/blocks/amber_vein.webp',     // Рідкісна янтарно-рудна жила в породі
    artifactOverlay: 'assets/blocks/artifact_glow.webp' // Мерехтіння артефакту в блоці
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
    twin: 'assets/rig/chassis_twin.webp',
    pyro: 'assets/rig/chassis_pyro.webp',
    cryo: 'assets/rig/chassis_cryo.webp',
    tesla: 'assets/rig/chassis_tesla.webp',
    laser: 'assets/rig/chassis_laser.webp',
    seismo: 'assets/rig/chassis_seismo.webp',
    harvester: 'assets/rig/chassis_harvester.webp',
    gravity: 'assets/rig/chassis_gravity.webp',
    sideSaw: 'assets/rig/side_saw.webp', // бортова пила
    sideShield: 'assets/rig/side_shield.webp',
    sideCoil: 'assets/rig/side_coil.webp'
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
    burrow: 'assets/enemies/burrow.webp',
    bug_egg: 'assets/enemies/bug_egg.webp',
    boss_alpha: 'assets/enemies/boss_alpha.webp',
    boss_queen: 'assets/enemies/boss_queen.webp',
    boss_cryo: 'assets/enemies/boss_cryo.webp',
    boss_magma: 'assets/enemies/boss_magma.webp',
    boss_volt: 'assets/enemies/boss_volt.webp',
    boss_titan: 'assets/enemies/boss_titan.webp',
    boss_guardian: 'assets/enemies/boss_guardian.webp'
  },
  props: {
    sawBoomerang: 'assets/props/saw_boomerang.webp',
    mineSeismic: 'assets/props/mine_seismic.webp',
    sentryTurret: 'assets/props/sentry_turret.webp',
    teslaPylon: 'assets/props/tesla_pylon.webp',
    dynamite: 'assets/props/dynamite.webp',
    missile: 'assets/props/missile.webp',
    drone: 'assets/props/drone.webp',
    bullet: 'assets/props/bullet.webp',
    mortarShell: 'assets/props/mortar_shell.webp',
    gravOrb: 'assets/props/grav_orb.webp',
    spitAcid: 'assets/props/spit_acid.webp',
    lavaBomb: 'assets/props/lava_bomb.webp',
    hazardAcid: 'assets/props/hazard_acid.webp',
    hazardLava: 'assets/props/hazard_lava.webp',
    hazardIceSpike: 'assets/props/hazard_ice_spike.webp',
    gasPocket: 'assets/props/gas_pocket.webp',
    magnetCrystal: 'assets/props/magnet_crystal.webp',
    healCrystal: 'assets/props/heal_crystal.webp',
    coreCrystal: 'assets/props/core_crystal.webp'
  },
  artifacts: {
    amber_fossil: 'assets/artifacts/amber_fossil.webp',
    ancient_gear: 'assets/artifacts/ancient_gear.webp',
    obsidian_idol: 'assets/artifacts/obsidian_idol.webp',
    core_shard: 'assets/artifacts/core_shard.webp',
    star_compass: 'assets/artifacts/star_compass.webp'
  },
  fx: {
    flamePuff: 'assets/fx/flame_puff.webp',
    smokeCloud: 'assets/fx/smoke_cloud.webp',
    floorCrack: 'assets/fx/floor_crack.webp',
    scorchSplat: 'assets/fx/scorch_splat.webp',
    coreShield: 'assets/fx/core_shield.webp'
  }
};

window.IMAGES = {};

window.ASSET_VER = '20261229m';

window.loadConfiguredAssets = function loadConfiguredAssets() {
  const priorityQueue = [];
  const deferredQueue = [];
  const PRIORITY_ROOTS = new Set(['ui', 'buildings']);

  function walk(group, prefix, isPriority) {
    for (const [k, val] of Object.entries(group)) {
      const id = prefix ? `${prefix}.${k}` : k;
      const prio = prefix ? isPriority : PRIORITY_ROOTS.has(k);
      if (val && typeof val === 'object') {
        walk(val, id, prio);
      } else if (typeof val === 'string' && val.trim().length > 0) {
        (prio ? priorityQueue : deferredQueue).push([id, val]);
      }
    }
  }
  walk(window.ASSET_PATHS, '', false);

  function loadOne(id, val, highPrio) {
    return new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      if (highPrio && 'fetchPriority' in img) {
        try { img.fetchPriority = 'high'; } catch (e) {}
      }
      img.onload = img.onerror = () => resolve();
      const sep = val.includes('?') ? '&' : '?';
      img.src = `${val}${sep}v=${window.ASSET_VER}`;
      window.IMAGES[id] = img;
    });
  }

  // Phase 1: immediately load menu & town UI + building sprites so town screen opens without blank pop-in
  const p1 = Promise.all(priorityQueue.map(([id, val]) => loadOne(id, val, true)));

  // Phase 2: load mine sprites in gentle background batches so they never starve the town screen
  let phase2Started = false;
  const startPhase2 = () => {
    if (phase2Started) return;
    phase2Started = true;
    let idx = 0;
    const BATCH = 10;
    const pump = () => {
      const end = Math.min(deferredQueue.length, idx + BATCH);
      for (; idx < end; idx++) {
        const [id, val] = deferredQueue[idx];
        loadOne(id, val, false);
      }
      if (idx < deferredQueue.length) {
        setTimeout(pump, 30);
      }
    };
    pump();
  };

  p1.then(startPhase2);
  setTimeout(startPhase2, 450);
};

window.preloadMineRockAssets = function preloadMineRockAssets(level) {
  const baseTier = (level || 1) <= 2 ? 1 : Math.min(27, (level || 1) - 1);
  const blockKeys = [
    'sand', 'clay', 'gravel', 'stone', 'limestone', 'slate', 'granite', 'basalt',
    'copper', 'iron', 'quartzite', 'obsidian', 'sulfur', 'malachite', 'cobalt', 'titanium',
    'tungsten', 'amethyst', 'ruby', 'emerald', 'sapphire', 'diamond', 'gabbro', 'uranium',
    'mythril', 'adamantite', 'abyssal', 'iridium', 'neutron', 'titancore'
  ];
  const ids = ['blocks.tunnelFloor', 'blocks.launchBay', 'blocks.goldOverlay', 'blocks.amberVein'];
  for (let t = baseTier; t <= Math.min(30, baseTier + 4); t++) {
    const k = blockKeys[t - 1];
    if (k) ids.push(`blocks.${k}`);
  }
  for (const id of ids) {
    if (window.IMAGES[id]) continue;
    const parts = id.split('.');
    const val = window.ASSET_PATHS[parts[0]] && window.ASSET_PATHS[parts[0]][parts[1]];
    if (!val) continue;
    const img = new Image();
    img.decoding = 'async';
    if ('fetchPriority' in img) {
      try { img.fetchPriority = 'high'; } catch (e) {}
    }
    const sep = val.includes('?') ? '&' : '?';
    img.src = `${val}${sep}v=${window.ASSET_VER}`;
    window.IMAGES[id] = img;
  }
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
  amber_fossil: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="12,1.5 20.5,6.5 19.5,17.5 12,22.5 4.5,17.5 3.5,6.5" fill="#b45309" stroke="#fef3c7" stroke-width="1.3"/><polygon points="12,3.8 18,7.5 17.2,16.2 12,19.8 6.8,16.2 6,7.5" fill="#f59e0b"/><polygon points="12,3.8 18,7.5 12,11 6,7.5" fill="#fde68a" fill-opacity="0.55"/><path d="M12 12.2a1.4 1.4 0 1 1 1.4-1.4 2.4 2.4 0 1 1-2.8 2.4 3.4 3.4 0 1 1 3.9-3.2" fill="none" stroke="#451a03" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  ancient_gear: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><path d="M10.4 2h3.2l.6 2.5a7.6 7.6 0 0 1 2 .8l2.2-1.3 2.3 2.3-1.3 2.2c.35.63.63 1.3.8 2l2.5.6v3.2l-2.5.6a7.6 7.6 0 0 1-.8 2l1.3 2.2-2.3 2.3-2.2-1.3a7.6 7.6 0 0 1-2 .8l-.6 2.5h-3.2l-.6-2.5a7.6 7.6 0 0 1-2-.8l-2.2 1.3-2.3-2.3 1.3-2.2a7.6 7.6 0 0 1-.8-2L2 13.6v-3.2l2.5-.6a7.6 7.6 0 0 1 .8-2L4 5.6 6.3 3.3l2.2 1.3a7.6 7.6 0 0 1 2-.8z" fill="#0284c7" stroke="#e0f2fe" stroke-width="1.1" stroke-linejoin="round"/><circle cx="12" cy="12" r="4.8" fill="#1c1917" stroke="#fbbf24" stroke-width="1.4"/><circle cx="12" cy="12" r="2.4" fill="#38bdf8"/><circle cx="11.3" cy="11.3" r="0.9" fill="#ffffff"/></svg>`,
  obsidian_idol: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="12,1.5 18.5,5.8 17.4,19.8 14.5,22.2 9.5,22.2 6.6,19.8 5.5,5.8" fill="#3b0764" stroke="#e9d5ff" stroke-width="1.25"/><polygon points="12,4 16,7 15.2,18.5 8.8,18.5 8,7" fill="#6b21a8"/><path d="M8 7.8L12 5.6l4 2.2" fill="none" stroke="#facc15" stroke-width="1.3" stroke-linecap="round"/><polygon points="8.3,10.5 11,9.7 10.6,12.2" fill="#f0abfc"/><polygon points="15.7,10.5 13,9.7 13.4,12.2" fill="#f0abfc"/><path d="M9.2 15.8l1.6-.9h2.4l1.6.9" fill="none" stroke="#d8b4fe" stroke-width="1.3" stroke-linecap="round"/></svg>`,
  core_shard: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><polygon points="6.5,7.5 10,12 8,19.5 4.2,16.5" fill="#0369a1" stroke="#bae6fd" stroke-width="1"/><polygon points="17.5,7.5 19.8,16.5 16,19.5 14,12" fill="#0891b2" stroke="#bae6fd" stroke-width="1"/><polygon points="12,1.5 17,9.5 15.2,19 12,22.5 8.8,19 7,9.5" fill="#22d3ee" stroke="#ecfeff" stroke-width="1.2"/><polygon points="12,4 14.3,10 12,17.5 9.7,10" fill="#ecfeff" fill-opacity="0.7"/></svg>`,
  star_compass: `<svg viewBox="0 0 24 24" class="w-6 h-6 shrink-0 inline-block" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="#1c1917" stroke="#facc15" stroke-width="1.6"/><polygon points="12,2.5 14.1,9.9 21.5,12 14.1,14.1 12,21.5 9.9,14.1 2.5,12 9.9,9.9" fill="#fbbf24" stroke="#fef9c3" stroke-width="0.9"/><polygon points="12,6.2 13.4,10.6 17.8,12 13.4,13.4 12,17.8 10.6,13.4 6.2,12 10.6,10.6" fill="#fef08a"/><circle cx="12" cy="12" r="2.6" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.8"/></svg>`
};

// Мальовані дизельпанк WebP-іконки для мутаторів, перків, витратників та майстерні
window.ICON_SPRITES = {
  magma_vein: 'magma_vein', permafrost: 'permafrost', unstable: 'unstable', collapse: 'unstable',
  digger_nest: 'digger_nest', elite_swarm: 'elite_swarm',
  repair_kit: 'repair_kit', nitro_pack: 'nitro_pack', gold_magnet: 'gold_magnet', magnet: 'gold_magnet',
  berserk: 'berserk', drillDmg: 'drillDmg', speed: 'speed', drillSize: 'drillSize', turretDmg: 'turretDmg',
  flamethrower: 'flamethrower', magma: 'magma', overheat: 'overheat', arc: 'arc', tesla_pylon: 'tesla_pylon',
  cryo: 'cryo', laser: 'laser', aegis: 'aegis', phase_dash: 'phase_dash', gravity: 'gravity',
  sonic: 'sonic', overload: 'overload', drone: 'drone', boomerang: 'boomerang',
  missiles: 'missiles', dynamite: 'dynamite', mines: 'mines', shrapnel: 'shrapnel',
  ricochet: 'ricochet', sentry: 'sentry', greed_engine: 'greed_engine', gold_armor: 'gold_armor', leech: 'leech',
  acid_gel: 'acid_gel', harpoon: 'harpoon', mortar: 'mortar', thorns: 'thorns', cryo_nova: 'cryo_nova',
  cluster_bomb: 'cluster_bomb', emp_pulse: 'emp_pulse', drill_vortex: 'drill_vortex', nano_shield: 'nano_shield', crit_core: 'crit_core',
  reroll: 'reroll', relic_scanner: 'relic_scanner',
  dock_plant: 'dock_plant', dock_guild: 'dock_guild',
  icon_settings: 'icon_settings', icon_updates: 'icon_updates'
};

window.getIconSVG = function getIconSVG(id, sizeClass = 'w-4 h-4') {
  const spr = window.ICON_SPRITES && window.ICON_SPRITES[id];
  if (spr) {
    return `<img src="assets/icons/${spr}.webp?v=${window.ASSET_VER}" alt="" draggable="false" class="${sizeClass} shrink-0 inline-block object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />`;
  }
  if (window.UI_ICONS[id]) {
    return window.UI_ICONS[id].replace(/w-\d+(?:\.\d+)? h-\d+(?:\.\d+)?/, sizeClass);
  }
  const map = {
    // Майстерня
    drillDmg:    { c: '#fbbf24', d: 'M12 2L19 10L12 22L5 10Z' },
    speed:       { c: '#38bdf8', d: 'M4 17l5-5-3-3 10-4-4 10-3-3-5 5z' },
    drillSize:   { c: '#f97316', d: 'M4 12h16M12 4v16M7 7l10 10M17 7L7 17' },
    turretDmg:   { c: '#f43f5e', d: 'M12 3v18M3 12h18M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z' },
    // Класи машин
    standard:    { c: '#fbbf24', d: 'M4 8h11l5 4-5 4H4z' },
    twin:        { c: '#fb923c', d: 'M4 6h10l6 3-6 3H4zm0 6h10l6 3-6 3H4z' },
    pyro:        { c: '#ef4444', d: 'M12 2c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.5 1.5-4.5 3-6 0 2 1 3 2 3.5-1-2.5 0-5.5 1-8.5z' },
    // Витратники
    repair_kit:  { c: '#34d399', d: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z' },
    nitro_pack:  { c: '#facc15', d: 'M13 2L4 14h6l-1 8 9-12h-6z' },
    gold_magnet: { c: '#fbbf24', d: 'M6 4v8a6 6 0 0 0 12 0V4h-3v8a3 3 0 0 1-6 0V4z' },
    // Мутатори
    magma_vein:  { c: '#f97316', d: 'M12 3l8 16H4z' },
    permafrost:  { c: '#38bdf8', d: 'M12 2v20M2 12h20M5 5l14 14M19 5L5 19' },
    unstable:    { c: '#ef4444', d: 'M12 2l2.5 6.5L21 9l-5 4.5 1.5 6.5L12 16.5 6.5 20 8 13.5 3 9l6.5-.5z' },
    digger_nest: { c: '#eab308', d: 'M12 2L20 12L12 22L4 12Z' },
    elite_swarm: { c: '#c084fc', d: 'M3 18L5 7l4.5 4.5L12 4l2.5 7.5L19 7l2 11z' },
    // Бойові перки (унікальні силуети для кожного посилення)
    cryo:        { c: '#38bdf8', d: 'M12 2l1.5 4.2L17 4l-1.5 4.2L20 9.5l-4 2.5 4 2.5-4.5 1.3L17 20l-3.5-2.2L12 22l-1.5-4.2L7 20l1.5-4.2L4 14.5l4-2.5-4-2.5 4.5-1.3L7 4l3.5 2.2z' },
    flamethrower:{ c: '#fb923c', d: 'M12.5 2c2.5 3.6 6 6.2 6 10.6a6.5 6.5 0 1 1-13 0c0-2.6 1.2-4.8 3-6.5.2 1.8 1 3 2.2 3.4-.6-2.4-.1-5 1.8-7.5z' },
    magma:       { c: '#f97316', d: 'M4 18c1.5-4 3.5-8 8-14 4.5 6 6.5 10 8 14-2.5 2-5.2 3-8 3s-5.5-1-8-3z' },
    overheat:    { c: '#ef4444', d: 'M12 2l3 7h5l-4 4 2 8-6-4-6 4 2-8-4-4h5z' },
    arc:         { c: '#38bdf8', d: 'M14 2L5 13h6l-2 9 10-12h-6z' },
    tesla_pylon: { c: '#22d3ee', d: 'M12 2a3 3 0 0 1 2 5.2V11h4l-6 11-6-11h4V7.2A3 3 0 0 1 12 2z' },
    laser:       { c: '#67e8f9', d: 'M2 12h14M13 6l8 6-8 6v-4H2v-4h11z' },
    aegis:       { c: '#38bdf8', d: 'M12 2l8 4v6c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6z' },
    phase_dash:  { c: '#22d3ee', d: 'M3 7l7 5-7 5V7zm9 0l9 5-9 5V7z' },
    gravity:     { c: '#c084fc', d: 'M12 3a9 9 0 1 0 9 9 6 6 0 1 1-6-6 3 3 0 1 0 3 3' },
    sonic:       { c: '#a855f7', d: 'M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0 0 10v3a8 8 0 0 1-8-8zm9-5a5 5 0 0 1 0 10V7zm4-3a9 9 0 0 1 0 16v-3a6 6 0 0 0 0-10V4z' },
    overload:    { c: '#e879f9', d: 'M12 2l2.5 6.5L21 9l-5 4.5 1.5 6.5L12 16.5 6.5 20 8 13.5 3 9l6.5-.5z' },
    drone:       { c: '#38bdf8', d: 'M12 3l9 7-4 2 2 8-7-4-7 4 2-8-4-2z' },
    boomerang:   { c: '#fbbf24', d: 'M12 2l2.5 5.5 6-1.5-2.5 5.5 4.5 4-6 .5L15 22l-3-5-3 5-1.5-6-6-.5 4.5-4L3.5 6l6 1.5z' },
    missiles:    { c: '#f43f5e', d: 'M19 5l-5 1-8 8 4 4 8-8 1-5zM6 14l-3 5 5-3z' },
    dynamite:    { c: '#ef4444', d: 'M8 7h8v14H8zM12 7V4l3-2' },
    mines:       { c: '#f97316', d: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.5 2.5m9 9L19 19m0-14l-2.5 2.5m-9 9L5 19M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' },
    shrapnel:    { c: '#fb923c', d: 'M12 2l2 7 7-2-5 5 5 5-7-2-2 7-2-7-7 2 5-5-5-5 7 2z' },
    rapid:       { c: '#facc15', d: 'M4 6h10l3 2-3 2H4zm4 5h10l3 2-3 2H8zm-4 5h10l3 2-3 2H4z' },
    multi:       { c: '#fbbf24', d: 'M3 12l8-7v4h10v6H11v4z' },
    pierce:      { c: '#e2e8f0', d: 'M2 12h15m-4-5l8 5-8 5' },
    ricochet:    { c: '#38bdf8', d: 'M4 18L12 6l4 7 4-5' },
    sentry:      { c: '#38bdf8', d: 'M6 18h12l-2-7H8zm4-7V6h4v5z' },
    greed_engine:{ c: '#facc15', d: 'M12 2l7 6-3 12H8L5 8z' },
    gold_armor:  { c: '#fbbf24', d: 'M12 2l8 3.5v6c0 4.8-3.2 8-8 10.5-4.8-2.5-8-5.7-8-10.5v-6z' },
    magnet:      { c: '#facc15', d: 'M6 4v8a6 6 0 0 0 12 0V4h-3.5v8a2.5 2.5 0 0 1-5 0V4z' },
    leech:       { c: '#f43f5e', d: 'M12 21s-7.5-4.8-7.5-10.2A4.5 4.5 0 0 1 12 7.4a4.5 4.5 0 0 1 7.5 3.4C19.5 16.2 12 21 12 21z' },
    berserk:     { c: '#ef4444', d: 'M4 20L15 9l-2-5 7 7-5-2-11 11z' }
  };
  const m = map[id];
  if (m) {
    return `<svg viewBox="0 0 24 24" class="${sizeClass} shrink-0 inline-block" aria-hidden="true"><path d="${m.d}" fill="${m.c}" stroke="#1c1917" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  const col = '#fbbf24';
  return `<svg viewBox="0 0 24 24" class="${sizeClass} shrink-0 inline-block" aria-hidden="true"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="1.8"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="${col}"/></svg>`;
};

