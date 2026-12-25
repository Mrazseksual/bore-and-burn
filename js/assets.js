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
