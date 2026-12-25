// Єдиний централізований словник локалізації.
// Щоб додати нову мову (наприклад, 'de'), достатньо скопіювати блок 'en',
// перекласти значення — і 100% інтерфейсу, будівель, блоків та апгрейдів працюватимуть автоматично.

window.LOCALES = {
  uk: {
    'meta.lang_name': 'Українська',
    'meta.lang_short': 'UA',

    // Головне меню
    'menu.title': 'БУР-ТИТАН',
    'menu.subtitle': 'Підземна експедиція',
    'menu.play': 'Почати гру',
    'menu.continue': 'Продовжити',
    'menu.language': 'Мова: Українська',
    'menu.sound_on': 'Звук: Увімк.',
    'menu.sound_off': 'Звук: Вимк.',
    'menu.reset': 'Скинути прогрес',
    'menu.reset_confirm': 'Точно скинути весь прогрес?',
    'menu.reset_done': 'Прогрес скинуто',
    'menu.art_hint': 'Слоти під твій AI-арт меню та рамок кнопок готові в js/assets.js',

    // Містечко
    'town.title': 'Шахтарське містечко',
    'town.to_menu': 'Меню',
    'town.gold': 'Золото',
    'town.artifacts': 'Артефакти',
    'town.drill_lvl': 'Рівень бура: {lvl}/100',
    'town.first_hint': 'Усі будівлі зачинені. Здійсни перший спуск у шахту!',
    'town.unlocked_banner': 'Торговець та Майстерня відчинилися у містечку!',

    // Будівлі містечка
    'building.locked': 'Зачинено',
    'building.locked_after_run': 'Відкриється після 1-го спуску',
    'building.coming_soon': 'Скоро',

    'building.mine.name': 'Спуск у шахту',
    'building.mine.desc': 'Глибина: {depth} бл. · Вижити: {time}',
    'building.mine.action': 'Спуститися',

    'building.merchant.name': 'Торговець',
    'building.merchant.desc': 'Скуповує рідкісні підземні артефакти за золото',
    'building.merchant.badge': 'У сумці: {n}',

    'building.workshop.name': 'Майстерня',
    'building.workshop.desc': 'Покращення бура, швидкості, корпусу та гармат',
    'building.workshop.badge': 'Рів. {lvl}',

    'building.smelter.name': 'Плавильня',
    'building.smelter.desc': 'Переплавка руди у злитки (відкриється далі)',

    'building.lab.name': 'Лабораторія',
    'building.lab.desc': 'Дослідження трофеїв босів (відкриється далі)',

    // Модальне вікно Торговця
    'merchant.title': 'Лавка Торговця',
    'merchant.subtitle': 'Артефакти зберігаються навіть після загибелі бура.',
    'merchant.empty': 'У тебе поки немає артефактів. Шукай мерехтливі блоки у шахті!',
    'merchant.sell_one': 'Продати за +{val}',
    'merchant.sell_all': 'Продати все (+{val})',
    'merchant.sold_toast': 'Продано за +{val} золота!',
    'common.close': 'Закрити',

    // Артефакти
    'artifact.amber_fossil': 'Бурштиновий скарб',
    'artifact.ancient_gear': 'Реліктова шестерня',
    'artifact.core_shard': 'Уламок прадавнього ядра',
    'artifact.obsidian_idol': 'Обсидіановий ідол',
    'artifact.star_compass': 'Зоряний компас глибин',

    // Модальне вікно Майстерні та Скіни бура (зміна кожні 5 рівнів УСІХ характеристик)
    'workshop.title': 'Майстерня Бура',
    'workshop.total_level': 'Модифікація Mk.{tier} · Покращень: {lvl}/100',
    'workshop.evo_rule': 'Новий корпус — коли ВСІ 4 пункти досягнуть {target}-го рівня:',
    'workshop.max_skin': 'Максимальна еволюція корпусу (25/25)!',
    'workshop.replay_evo': 'Огляд 360°',
    'workshop.buy': 'Покращити ({cost})',
    'workshop.maxed': 'МАКС.',

    'skin.tier1': 'Старий іржавий бур',
    'skin.tier2': 'Укріплений шахтар',
    'skin.tier3': 'Хромований прохідник',
    'skin.tier4': 'Плазмовий проривник',
    'skin.tier5': 'Абсолютний Ядролом',
    'skin.tier6': 'Легендарний Титан Безодні',

    // Вікно анімації еволюції бура (обертання + порівняння)
    'evo.badge': 'МОДЕРНІЗАЦІЯ БУРА!',
    'evo.title': 'Новий корпус: {name}',
    'evo.subtitle': 'Усі характеристики прокачано до рівня {milestone}!',
    'evo.before': 'Було',
    'evo.after': 'Стало',
    'evo.bonus': 'Бонус корпусу Mk.{tier}: +25 до міцності (ХП)',
    'evo.confirm': 'Прийняти модернізацію!',

    // Класи машин бура
    'rig.section_title': 'Машина бура',
    'rig.standard.name': 'Стандартний прохідник',
    'rig.standard.desc': '1 бур + авто-турель. Збалансована швидкість і маневреність.',
    'rig.twin.name': 'Двошнековий (Twin-Bore)',
    'rig.twin.desc': '2 бури одночасно (риє 2 блоки завширшки!), +20% ХП, −8% швидкості.',
    'rig.pyro.name': 'Вогнеметник (Pyro-Rig)',
    'rig.pyro.desc': 'Замість турелі — постійний ближній вогнемет, що підпалює все поруч (+15% вогню).',
    'rig.equipped': 'Обрано ✓',
    'rig.select': 'Обрати',
    'rig.unlock': 'Купити ({cost} 🪙)',

    // 4 постійні покращення в Майстерні
    'upg.drillDmg.name': 'Потужність бура',
    'upg.drillDmg.stat': '{val} ХП/сек',
    'upg.drillDmg.desc': 'Швидше руйнує пісок (10 ХП), глину (20 ХП) та гравій (50 ХП).',

    'upg.speed.name': 'Швидкість ходу',
    'upg.speed.stat': '{val} м/с',
    'upg.speed.desc': 'Швидкість руху тунелями та маневреність від рою.',

    'upg.drillSize.name': 'Довжина та розмір бура',
    'upg.drillSize.stat': '{val} м',
    'upg.drillSize.desc': 'Збільшує довжину шнека і ширину проходу.',

    'upg.turretDmg.name': 'Базовий урон гармат',
    'upg.turretDmg.stat': '{val} урону',
    'upg.turretDmg.desc': 'Посилює бортову турель проти підземних тварюк.',

    // Блоки шахти
    'block.sand': 'Пісок',
    'block.clay': 'Глина',
    'block.gravel': 'Гравій',
    'block.stone': 'Камінь',
    'block.limestone': 'Вапняк',
    'block.slate': 'Сланець',
    'block.granite': 'Граніт',
    'block.basalt': 'Базальт',
    'block.copper': 'Мідна руда',
    'block.iron': 'Залізна жила',
    'block.quartzite': 'Кварцит',
    'block.obsidian': 'Обсидіан',
    'block.sulfur': 'Сірчаний туф',
    'block.malachite': 'Малахіт',
    'block.cobalt': 'Кобальтова порода',
    'block.titanium': 'Титанова плита',
    'block.tungsten': 'Вольфрам',
    'block.amethyst': 'Аметистова друза',
    'block.ruby': 'Рубінова жила',
    'block.emerald': 'Смарагдовий шар',
    'block.sapphire': 'Сапфіровий щит',
    'block.diamond': 'Алмазна порода',
    'block.gabbro': 'Магматичний габро',
    'block.uranium': 'Урановий сланець',
    'block.mythril': 'Міфрил',
    'block.adamantite': 'Адамантит',
    'block.abyssal': 'Кристал Безодні',
    'block.iridium': 'Зоряний іридій',
    'block.neutron': 'Нейтронна кора',
    'block.titancore': 'Ядро Титана',

    // Модифікатори глибин (безкінечна прогресія з 2-го рівня)
    'mutator.banner': 'РІВЕНЬ {lvl} · {name}',
    'mutator.magma_vein': 'Магматична жила (+25% зол.)',
    'mutator.permafrost': 'Вічна мерзлота (+25% досвіду)',
    'mutator.unstable': 'Нестабільна порода (+2 нори)',
    'mutator.digger_nest': 'Гніздо копачів (+35% зол.)',
    'mutator.elite_swarm': 'Елітний рій (+40% зол.)',

    // Шахта (HUD та ігролад)
    'hud.hull': 'Корпус',
    'hud.survive': 'Вижити',
    'hud.depth': 'Глибина: {d}/{max} м',
    'hud.run_gold': 'Золото рейду: {g}',
    'hud.run_art': 'Артефакти: {a}',
    'hud.radar': 'Артефакт поруч ({d} м)!',
    'hud.stall_warn': 'Тверда порода! Рій наздоганяє!',
    'hud.controls_mobile': 'Тягни пальцем будь-де — керуй буром · Гармата б’є сама',
    'hud.controls_pc': 'WASD / Стрілки або затисни мишу — керуй буром · Гармата прикриває',
    'hud.boost_btn': 'РИВОК',

    // Тимчасові польові модулі в шахті (щоб бій був живим)
    'perk.modal_title': 'Польовий модуль (Рів. {lvl})',
    'perk.modal_sub': 'Обери підсилення на цей спуск',
    'perk.lvl_badge': 'Рів. {lvl}',
    'perk.synergy_unlock': 'СИНЕРГІЯ: {name}',
    'rarity.common': 'Звичайний',
    'rarity.rare': 'Рідкісний',
    'rarity.epic': 'Епічний',

    'perk.ricochet.name': 'Рикошетний дріб',
    'perk.ricochet.desc': 'Кулі турелі відскакують від стін і жуків (+25% урону за кожен відскок).',
    'perk.magma.name': 'Магматичний шлейф',
    'perk.magma.desc': 'Гусениці лишають розпечену колію, яка підпалює рій позаду.',
    'perk.shrapnel.name': 'Осколкове буріння',
    'perk.shrapnel.desc': 'Кожен розбитий блок вибухає шрапнеллю в бік ворогів (гравій б’є сильніше).',
    'perk.overheat.name': 'Термоудар',
    'perk.overheat.desc': 'При перегріві або втраті 10% ХП корпус випускає вогняну хвилю 360°.',
    'perk.drone.name': 'Дрон-перехоплювач',
    'perk.drone.desc': 'Навколо бура літає циркулярна пила і ріже найближчих жуков.',
    'perk.arc.name': 'Плазмова дуга',
    'perk.arc.desc': 'Влучання турелі пускає ланцюгову блискавку ще в найближчих жуків.',
    'perk.collapse.name': 'Сейсмо-обвал',
    'perk.collapse.desc': 'Під час буріння позаду періодично б’є хвиля, оглушаючи і відкидаючи рій.',
    'perk.cryo.name': 'Кріо-ядра',
    'perk.cryo.desc': 'Постріли сповільнюють жуків на 40% і роблять їх крихкими (+30% урону).',
    'perk.leech.name': 'Бур-вампір',
    'perk.leech.desc': 'Кожен 5-й убитий упритул жук або блок із золотом відновлює міцність.',
    'perk.sonic.name': 'Резонансне буріння',
    'perk.sonic.desc': 'Під час буріння звукові кільця пробивають сусідні блоки й б’ють жуків поруч.',
    'perk.flamethrower.name': 'Вогнемет',
    'perk.flamethrower.desc': 'Поруч із корпусом періодично б’є струмінь полум’я, підпалюючи жуків.',
    'perk.mines.name': 'Сейсмо-міни',
    'perk.mines.desc': 'Лишає в тунелі міни позаду — вибухають, коли рій набігає на них.',
    'perk.magnet.name': 'Турбо-досвід',
    'perk.magnet.desc': '+35% досвіду за кожен рівень і періодичний імпульс по дрібних жуках.',
    'perk.overload.name': 'Ланцюговий вибух',
    'perk.overload.desc': 'Підпалені або заморожені жуки вибухають після смерті, зачіпаючи сусідів.',
    'perk.sentry.name': 'Міні-турель',
    'perk.sentry.desc': 'Ставить у тунелі позаду стаціонарну гармату на 12с, яка прикриває тил.',
    'perk.tesla_pylon.name': 'Тесла-кілки',
    'perk.tesla_pylon.desc': 'Лишає електро-стовпи; між сусідніми тягнеться дуга струму, що смажить рій.',
    'perk.gravity.name': 'Граві-воронка',
    'perk.gravity.desc': 'Скидає позаду міні-чорну діру, яка стягує жуків в одну точку.',
    'perk.boomerang.name': 'Бумеранг-пила',
    'perk.boomerang.desc': 'Запускає тунелем величезну пилу, що прорізає всіх наскрізь і повертається.',
    'perk.laser.name': 'Пробивний лазер',
    'perk.laser.desc': 'Періодично б’є плазмовим променем крізь усіх жуків і пошкоджує блоки.',
    'perk.missiles.name': 'Мікро-ракети',
    'perk.missiles.desc': 'Випускає залп самонавідних ракет, що дістають жуків за кутами.',
    'perk.dynamite.name': 'Динамітний бур',
    'perk.dynamite.desc': 'Кожен 8-й зламаний блок стає бомбою, що за 1.2с розносить кімнату 3×3.',
    'perk.phase_dash.name': 'Фазовий ривок',
    'perk.phase_dash.desc': 'Прискорює Ривок (-30% КД) і лишає вибухову хвилю, пробиваючи породу.',
    'perk.aegis.name': 'Енерго-щит',
    'perk.aegis.desc': 'Раз на 14с заряджає щит на 1 удар; при пробитті відкидає та оглушає рій.',
    'perk.greed_engine.name': 'Жадібний двигун',
    'perk.greed_engine.desc': '+60% золота за все, але жуки рухаються на 20% швидше.',
    'perk.gold_armor.name': 'Золота броня',
    'perk.gold_armor.desc': 'Кожні 50 золота в цьому спуску дають +10% до всього урону (до +80%).',
    'perk.berserk.name': 'Берсерк-реактор',
    'perk.berserk.desc': 'Чим менше ХП, тим швидше буріння та стрільба (до +85%).',

    'synergy.frost_shatter': 'Крижаний град',
    'synergy.hell_tunnel': 'Пекельний тунель',
    'synergy.storm_core': 'Штормове ядро',
    'synergy.living_forge': 'Жива кузня',
    'synergy.blood_saw': 'Кривава пила',
    'synergy.fortress_line': 'Лінія оборони',
    'synergy.void_shredder': 'Вихор лез',
    'synergy.rail_barrage': 'Ракетний промінь',
    'synergy.demolition_king': 'Король підривів',
    'synergy.midas_fury': 'Лють Мідаса',

    'perk.rapid.name': 'Форсаж турелі',
    'perk.rapid.desc': '+30% швидкострільності гармати на цей спуск.',
    'perk.repair.name': 'Польове зварювання',
    'perk.repair.desc': '+35 ХП корпусу та +15 до макс. міцності.',
    'perk.overdrive.name': 'Перегрів шнека',
    'perk.overdrive.desc': '+25% урону бура під час безперервного буріння.',

    // Спливаючі написи в шахті
    'float.gold': '+{val} зол.',
    'float.chest_gold': 'СУНДУК +{val} зол.!',
    'float.burrow_destroyed': 'НОРУ ЗНИЩЕНО +{val} зол.',
    'float.burrow_breached': 'НОРУ РОЗКРИТО!',
    'float.boss_gold': 'БОС +{val} зол.!',
    'float.boss_ingot': 'БОС +{val} ЗЛИТОК!',
    'event.wave1': '⚠️ НАБІГ ЗГРАЇ!',
    'event.wave2': '⛏️ ШТУРМ КОПАЧІВ! СТІНИ НЕ ВРЯТУЮТЬ!',
    'event.wave3': '🟣 ПРОБУДЖЕННЯ НІР (×2 СПАВН)!',
    'event.wave4': '👑 КОРОЛЕВА РОЮ НАБЛИЖАЄТЬСЯ!',
    'event.extraction': '🟢 КАПСУЛА ЕВАКУАЦІЇ! ПРОБИЙСЯ ДО МАЯКА!',
    'event.evolution': '🌟 ЕВОЛЮЦІЯ: {name}!',
    'perk.chest_title': 'Трофейний сундук нори!',
    'perk.chest_sub': 'Гарантований рідкісний або епічний модуль',
    'float.heal': '+{val} ХП',
    'float.artifact': 'АРТЕФАКТ: {name}!',

    // Плавильня та Ангар (Злитки)
    'building.hangar.name': 'Ангар',
    'building.radar.name': 'Радарна вишка',
    'building.automine.name': 'Автошахта',
    'smelter.title': 'Плавильня сплавів',
    'smelter.subtitle': '{cost} G -> 1 злиток за 5 хв реального часу (до 3 тиглів).',
    'smelter.boss_tip': 'Злитки також падають прямо з босів у шахті (+1 за кожного боса).',
    'smelter.slot_title': 'Тигель #{n}',
    'smelter.slot_empty': 'Вільний · {cost} G -> 1 злиток (5:00)',
    'smelter.slot_ready': 'ГОТОВО! +1 Злиток сплаву',
    'smelter.load_btn': 'Плавка ({cost}G)',
    'smelter.claim_one': 'Забрати +1',
    'smelter.claim_all': 'Забрати злитки (+{n})',
    'smelter.badge_ready': 'ГОТОВО +{n}',
    'smelter.badge_idle': '{cost}G -> 1 злиток',
    'smelter.no_gold': 'Потрібно {cost} золота для плавки!',
    'smelter.full_toast': 'Усі 3 тиглі зайняті!',
    'smelter.started_toast': '🔥 Плавку запущено! Злиток буде готовий за 5 хв.',
    'smelter.claimed_toast': '🔶 Отримано злитків: +{n}!',
    'hangar.title': 'Ангар машин',
    'hangar.subtitle': 'Купуй унікальні бурові машини за злитки з Плавильні або босів.',
    'hangar.buy_ingots': '🔶 {cost} зл.',
    'hangar.need_ingots': 'Потрібно {need} злитків! Переплав золото у Плавильні.',

    // Підсумки спуску
    'result.win_title': 'Вижив! Евакуація успішна!',
    'result.win_sub': 'Ти протримався весь час і підняв увесь видобуток у містечко.',
    'result.lose_title': 'Бур знищено!',
    'result.lose_sub': 'Рій розірвав корпус. Монети втрачено, але знайдені артефакти врятовано!',
    'result.gold_kept': 'Збережено золота: +{val}',
    'result.gold_lost': 'Втрачено золота: {val} (згоріло)',
    'result.ingots_kept': 'Злитків з босів: +{n}',
    'result.artifacts_kept': 'Піднято артефактів: {n}',
    'result.depth_reached': 'Макс. глибина: {d} м',
    'result.to_town': 'Повернутися в містечко'
  },

  en: {
    'meta.lang_name': 'English',
    'meta.lang_short': 'EN',

    // Main Menu
    'menu.title': 'DRILL TITAN',
    'menu.subtitle': 'Subterranean Expedition',
    'menu.play': 'Start Game',
    'menu.continue': 'Continue',
    'menu.language': 'Language: English',
    'menu.sound_on': 'Sound: On',
    'menu.sound_off': 'Sound: Off',
    'menu.reset': 'Reset Progress',
    'menu.reset_confirm': 'Really reset all progress?',
    'menu.reset_done': 'Progress reset',
    'menu.art_hint': 'Slots for your AI menu art & button frames are ready in js/assets.js',

    // Town
    'town.title': 'Mining Town',
    'town.to_menu': 'Menu',
    'town.gold': 'Gold',
    'town.artifacts': 'Artifacts',
    'town.drill_lvl': 'Drill Level: {lvl}/100',
    'town.first_hint': 'All buildings are closed. Complete your first mine descent!',
    'town.unlocked_banner': 'Merchant & Workshop are now open in Town!',

    // Town Buildings
    'building.locked': 'Locked',
    'building.locked_after_run': 'Unlocks after 1st descent',
    'building.coming_soon': 'Coming Soon',

    'building.mine.name': 'Mine Shaft',
    'building.mine.desc': 'Depth: {depth} bl. · Survive: {time}',
    'building.mine.action': 'Descend',

    'building.merchant.name': 'Merchant',
    'building.merchant.desc': 'Buys rare underground artifacts for gold',
    'building.merchant.badge': 'In bag: {n}',

    'building.workshop.name': 'Workshop',
    'building.workshop.desc': 'Upgrade drill power, speed, size & turret damage',
    'building.workshop.badge': 'Lvl {lvl}',

    'building.smelter.name': 'Smelter',
    'building.smelter.desc': 'Smelts ore into bars (unlocks later)',

    'building.lab.name': 'Laboratory',
    'building.lab.desc': 'Researches boss trophies (unlocks later)',

    // Merchant Modal
    'merchant.title': 'Merchant Shop',
    'merchant.subtitle': 'Artifacts are kept even if your drill gets destroyed.',
    'merchant.empty': 'No artifacts yet. Look for shimmering blocks in the mine!',
    'merchant.sell_one': 'Sell for +{val}',
    'merchant.sell_all': 'Sell All (+{val})',
    'merchant.sold_toast': 'Sold for +{val} gold!',
    'common.close': 'Close',

    // Artifacts
    'artifact.amber_fossil': 'Amber Relic',
    'artifact.ancient_gear': 'Ancient Cogwheel',
    'artifact.core_shard': 'Primal Core Shard',
    'artifact.obsidian_idol': 'Obsidian Idol',
    'artifact.star_compass': 'Deep Star Compass',

    // Workshop Modal & Drill Skins (changes every 5 levels across ALL 4 stats)
    'workshop.title': 'Drill Workshop',
    'workshop.total_level': 'Model Mk.{tier} · Upgrades: {lvl}/100',
    'workshop.evo_rule': 'New hull unlocks when ALL 4 stats reach level {target}:',
    'workshop.max_skin': 'Maximum hull evolution reached (25/25)!',
    'workshop.replay_evo': '360° View',
    'workshop.buy': 'Upgrade ({cost})',
    'workshop.maxed': 'MAX',

    'skin.tier1': 'Old Rusty Drill',
    'skin.tier2': 'Reinforced Miner',
    'skin.tier3': 'Chrome Tunneler',
    'skin.tier4': 'Plasma Breacher',
    'skin.tier5': 'Apex Corebreaker',
    'skin.tier6': 'Legendary Abyss Titan',

    // Drill Evolution Showcase Modal (rotating + before/after comparison)
    'evo.badge': 'DRILL UPGRADED!',
    'evo.title': 'New Hull: {name}',
    'evo.subtitle': 'All stats upgraded to level {milestone}!',
    'evo.before': 'Before',
    'evo.after': 'After',
    'evo.bonus': 'Mk.{tier} Hull Bonus: +25 Max Hull HP',
    'evo.confirm': 'Equip New Hull!',

    // Drill rig classes
    'rig.section_title': 'Drill Rig Class',
    'rig.standard.name': 'Standard Bore',
    'rig.standard.desc': '1 drill + auto-turret. Balanced speed and handling.',
    'rig.twin.name': 'Twin-Bore',
    'rig.twin.desc': '2 parallel drills (mines 2 blocks wide!), +20% Hull HP, −8% speed.',
    'rig.pyro.name': 'Pyro-Rig',
    'rig.pyro.desc': 'Replaces bullet turret with a close-range flamethrower (+15% fire dmg).',
    'rig.equipped': 'Active ✓',
    'rig.select': 'Equip',
    'rig.unlock': 'Unlock ({cost} 🪙)',

    // 4 Workshop Upgrades
    'upg.drillDmg.name': 'Drill Damage',
    'upg.drillDmg.stat': '{val} HP/sec',
    'upg.drillDmg.desc': 'Breaks Sand (10 HP), Clay (20 HP) & Gravel (50 HP) faster.',

    'upg.speed.name': 'Move Speed',
    'upg.speed.stat': '{val} m/s',
    'upg.speed.desc': 'Tunnel driving speed and maneuverability against the swarm.',

    'upg.drillSize.name': 'Drill Length & Size',
    'upg.drillSize.stat': '{val} m',
    'upg.drillSize.desc': 'Increases auger length and tunnel carving width.',

    'upg.turretDmg.name': 'Base Turret Damage',
    'upg.turretDmg.stat': '{val} dmg',
    'upg.turretDmg.desc': 'Boosts onboard turret firepower against tunnel monsters.',

    // Mine Blocks
    'block.sand': 'Sand',
    'block.clay': 'Clay',
    'block.gravel': 'Gravel',
    'block.stone': 'Stone',
    'block.limestone': 'Limestone',
    'block.slate': 'Iron Slate',
    'block.granite': 'Granite',
    'block.basalt': 'Basalt',
    'block.copper': 'Copper Vein',
    'block.iron': 'Iron Core',
    'block.quartzite': 'Quartzite',
    'block.obsidian': 'Obsidian',
    'block.sulfur': 'Sulfur Tuff',
    'block.malachite': 'Malachite',
    'block.cobalt': 'Cobalt Rock',
    'block.titanium': 'Titanium Slab',
    'block.tungsten': 'Tungsten',
    'block.amethyst': 'Amethyst Crust',
    'block.ruby': 'Ruby Seam',
    'block.emerald': 'Emerald Bed',
    'block.sapphire': 'Sapphire Shell',
    'block.diamond': 'Diamond Crust',
    'block.gabbro': 'Magma Gabbro',
    'block.uranium': 'Uranium Slate',
    'block.mythril': 'Mythril',
    'block.adamantite': 'Adamantite',
    'block.abyssal': 'Abyssal Crystal',
    'block.iridium': 'Star Iridium',
    'block.neutron': 'Neutron Crust',
    'block.titancore': 'Titan Core',

    // Endless depth mutators (Level 2+)
    'mutator.banner': 'LEVEL {lvl} · {name}',
    'mutator.magma_vein': 'Magma Vein (+25% gold)',
    'mutator.permafrost': 'Permafrost (+25% XP)',
    'mutator.unstable': 'Unstable Crust (+2 burrows)',
    'mutator.digger_nest': 'Digger Nest (+35% gold)',
    'mutator.elite_swarm': 'Elite Swarm (+40% gold)',

    // Mine HUD
    'hud.hull': 'Hull',
    'hud.survive': 'Survive',
    'hud.depth': 'Depth: {d}/{max} m',
    'hud.run_gold': 'Run Gold: {g}',
    'hud.run_art': 'Artifacts: {a}',
    'hud.radar': 'Artifact nearby ({d} m)!',
    'hud.stall_warn': 'Hard rock! The swarm is closing in!',
    'hud.controls_mobile': 'Drag anywhere to steer drill · Turret auto-fires',
    'hud.controls_pc': 'WASD / Arrows or drag mouse to steer · Turret covers you',
    'hud.boost_btn': 'BOOST',

    // Temporary in-run field perks
    'perk.modal_title': 'Field Module (Lvl {lvl})',
    'perk.modal_sub': 'Pick a boost for this descent',
    'perk.lvl_badge': 'Lv. {lvl}',
    'perk.synergy_unlock': 'SYNERGY: {name}',
    'rarity.common': 'Common',
    'rarity.rare': 'Rare',
    'rarity.epic': 'Epic',

    'perk.ricochet.name': 'Ricochet Shards',
    'perk.ricochet.desc': 'Turret rounds bounce off walls and bugs (+25% dmg per bounce).',
    'perk.magma.name': 'Magma Tracks',
    'perk.magma.desc': 'Your tracks leave a molten trail that burns chasing bugs.',
    'perk.shrapnel.name': 'Shrapnel Bore',
    'perk.shrapnel.desc': 'Broken blocks explode shrapnel toward enemies (gravel hits harder).',
    'perk.overheat.name': 'Overheat Nova',
    'perk.overheat.desc': 'On overheat or every 10% hull lost, unleash a 360° fire wave.',
    'perk.drone.name': 'Orbital Saw-Drone',
    'perk.drone.desc': 'A saw orbits your drill, slicing nearby bugs.',
    'perk.arc.name': 'Arc Lightning',
    'perk.arc.desc': 'Turret hits chain lightning to nearby bugs.',
    'perk.collapse.name': 'Tunnel Collapse',
    'perk.collapse.desc': 'While drilling, periodic shockwaves stun and knock back the swarm behind.',
    'perk.cryo.name': 'Cryo Rounds',
    'perk.cryo.desc': 'Shots slow bugs by 40% and mark them brittle (+30% dmg).',
    'perk.leech.name': 'Leech Drill',
    'perk.leech.desc': 'Every 5th close kill or gold block broken repairs your hull.',
    'perk.sonic.name': 'Sonic Bore',
    'perk.sonic.desc': 'While drilling, sonic rings crack adjacent blocks and hit nearby bugs.',
    'perk.flamethrower.name': 'Flamethrower',
    'perk.flamethrower.desc': 'Periodically blasts close-range fire at nearby bugs, igniting them.',
    'perk.mines.name': 'Proximity Mines',
    'perk.mines.desc': 'Drops mines behind you in the tunnel that detonate on the swarm.',
    'perk.magnet.name': 'Turbo XP',
    'perk.magnet.desc': '+35% XP gain per level and periodically pulses damage at nearby bugs.',
    'perk.overload.name': 'Chain Detonation',
    'perk.overload.desc': 'Burning or frozen bugs explode on death, damaging nearby enemies.',
    'perk.sentry.name': 'Tunnel Sentry',
    'perk.sentry.desc': 'Deploys a stationary mini-turret behind you for 12s to guard your tail.',
    'perk.tesla_pylon.name': 'Tesla Pylons',
    'perk.tesla_pylon.desc': 'Drops electric pylons; nearby pylons link with a lightning fence.',
    'perk.gravity.name': 'Gravity Well',
    'perk.gravity.desc': 'Drops a mini black hole behind you that pulls chasing bugs together.',
    'perk.boomerang.name': 'Boomerang Saw',
    'perk.boomerang.desc': 'Hurls a giant piercing sawblade down the tunnel that returns to you.',
    'perk.laser.name': 'Piercing Laser',
    'perk.laser.desc': 'Periodically fires a plasma beam piercing all bugs and cracking blocks.',
    'perk.missiles.name': 'Micro-Missiles',
    'perk.missiles.desc': 'Launches homing micro-rockets that curve around corners after bugs.',
    'perk.dynamite.name': 'Dynamite Bore',
    'perk.dynamite.desc': 'Every 8th broken block becomes a 1.2s bomb blasting a 3×3 room.',
    'perk.phase_dash.name': 'Phase Dash',
    'perk.phase_dash.desc': '-30% Dash cooldown and blasts nearby blocks & bugs on activation.',
    'perk.aegis.name': 'Energy Aegis',
    'perk.aegis.desc': 'Every 14s charges a 1-hit shield that knocks back & stuns attackers.',
    'perk.greed_engine.name': 'Greed Engine',
    'perk.greed_engine.desc': '+60% gold from all sources, but bugs move +20% faster.',
    'perk.gold_armor.name': 'Golden Armor',
    'perk.gold_armor.desc': 'Every 50 gold earned this run grants +10% all damage (up to +80%).',
    'perk.berserk.name': 'Berserk Reactor',
    'perk.berserk.desc': 'The lower your Hull HP, the faster your drill & fire rate (up to +85%).',

    'synergy.frost_shatter': 'Frost Shatter',
    'synergy.hell_tunnel': 'Hell Tunnel',
    'synergy.storm_core': 'Storm Core',
    'synergy.living_forge': 'Living Forge',
    'synergy.blood_saw': 'Blood Saw',
    'synergy.fortress_line': 'Fortress Line',
    'synergy.void_shredder': 'Void Shredder',
    'synergy.rail_barrage': 'Rail Barrage',
    'synergy.demolition_king': 'Demolition King',
    'synergy.midas_fury': 'Midas Fury',

    'perk.rapid.name': 'Turret Overclock',
    'perk.rapid.desc': '+30% turret fire rate for this run.',
    'perk.repair.name': 'Field Weld',
    'perk.repair.desc': '+35 Hull HP and +15 Max Hull.',
    'perk.overdrive.name': 'Auger Overheat',
    'perk.overdrive.desc': '+25% drill damage while continuously drilling.',

    // Floating labels
    'float.gold': '+{val} gold',
    'float.chest_gold': 'CHEST +{val} gold!',
    'float.burrow_destroyed': 'BURROW CLEARED +{val} gold',
    'float.burrow_breached': 'BURROW BREACHED!',
    'float.boss_gold': 'BOSS +{val} gold!',
    'float.boss_ingot': 'BOSS +{val} INGOT!',
    'event.wave1': '⚠️ SWARM SURGE!',
    'event.wave2': '⛏️ DIGGER ASSAULT! WALLS WON’T HOLD!',
    'event.wave3': '🟣 HIVE AWAKENING (×2 SPAWN)!',
    'event.wave4': '👑 SWARM QUEEN INCOMING!',
    'event.extraction': '🟢 EXTRACTION POD DROPPED! REACH THE BEACON!',
    'event.evolution': '🌟 EVOLUTION: {name}!',
    'perk.chest_title': 'Burrow Treasure Chest!',
    'perk.chest_sub': 'Guaranteed Rare or Epic field module',
    'float.heal': '+{val} HP',
    'float.artifact': 'ARTIFACT: {name}!',

    // Smelter & Hangar (Ingots)
    'building.hangar.name': 'Hangar',
    'building.radar.name': 'Radar Tower',
    'building.automine.name': 'Auto-Mine',
    'smelter.title': 'Alloy Smelter',
    'smelter.subtitle': '{cost} G -> 1 Ingot in 5 min real time (up to 3 crucibles).',
    'smelter.boss_tip': 'Boss bugs in the mine also drop +1 Alloy Ingot directly.',
    'smelter.slot_title': 'Crucible #{n}',
    'smelter.slot_empty': 'Idle · {cost} G -> 1 Ingot (5:00)',
    'smelter.slot_ready': 'READY! +1 Alloy Ingot',
    'smelter.load_btn': 'Smelt ({cost}G)',
    'smelter.claim_one': 'Claim +1',
    'smelter.claim_all': 'Claim Ingots (+{n})',
    'smelter.badge_ready': 'READY +{n}',
    'smelter.badge_idle': '{cost}G -> 1 Ingot',
    'smelter.no_gold': 'Need {cost} gold to start smelting!',
    'smelter.full_toast': 'All 3 crucibles are busy!',
    'smelter.started_toast': '🔥 Smelting started! Ingot ready in 5 min.',
    'smelter.claimed_toast': '🔶 Claimed +{n} Alloy Ingot(s)!',
    'hangar.title': 'Rig Hangar',
    'hangar.subtitle': 'Unlock unique drill rigs with Alloy Ingots from Smelter or bosses.',
    'hangar.buy_ingots': '🔶 {cost} Ing.',
    'hangar.need_ingots': 'Need {need} Ingots! Smelt gold in the Smelter.',

    // Run Result
    'result.win_title': 'Survived! Extraction Complete!',
    'result.win_sub': 'You lasted the full timer and brought all loot back to Town.',
    'result.lose_title': 'Drill Destroyed!',
    'result.lose_sub': 'The swarm tore your hull apart. Coins lost, but found artifacts were saved!',
    'result.gold_kept': 'Gold secured: +{val}',
    'result.gold_lost': 'Gold lost: {val} (dropped)',
    'result.ingots_kept': 'Boss Ingots secured: +{n}',
    'result.artifacts_kept': 'Artifacts recovered: {n}',
    'result.depth_reached': 'Max depth: {d} m',
    'result.to_town': 'Return to Town'
  }
};

window.I18N = {
  lang: localStorage.getItem('bt_lang') || 'uk',
  supported: Object.keys(window.LOCALES),

  setLang(nextLang) {
    if (window.LOCALES[nextLang]) {
      this.lang = nextLang;
      localStorage.setItem('bt_lang', nextLang);
      document.documentElement.lang = nextLang;
    }
  },

  cycleLang() {
    const idx = this.supported.indexOf(this.lang);
    const next = this.supported[(idx + 1) % this.supported.length];
    this.setLang(next);
  },

  t(key, params = {}) {
    const dict = window.LOCALES[this.lang] || window.LOCALES.uk;
    let str = dict[key];
    if (str === undefined) {
      str = window.LOCALES.en[key] || key;
    }
    return str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : `{${k}}`));
  },

  // Автоперевірка цілісності словників при запуску (щоб при додаванні нової мови не забути жодного ключа)
  validate() {
    const baseKeys = Object.keys(window.LOCALES.uk);
    const missing = {};
    for (const code of this.supported) {
      const dict = window.LOCALES[code];
      const miss = baseKeys.filter(k => dict[k] === undefined);
      if (miss.length > 0) missing[code] = miss;
    }
    return missing;
  }
};
