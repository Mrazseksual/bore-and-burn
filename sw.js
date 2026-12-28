// Offline-first Service Worker for BORE & BURN (caches entire game for instant offline load)
const CACHE_NAME = 'bore-and-burn-v20261229i';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './js/vendor/pixi.min.js?v=20261229i',
  './js/i18n.js?v=20261229i',
  './js/assets.js?v=20261229i',
  './js/rig.js?v=20261229i',
  './js/meta.js?v=20261229i',
  './js/perks.js?v=20261229i',
  './js/audio_haptics.js?v=20261229i',
  './js/pixi_engine.js?v=20261229i',
  './js/mine.js?v=20261229i',
  './js/app.js?v=20261229i',
  './assets/sfx/shot_turret.wav',
  './assets/sfx/shot_minigun.wav',
  './assets/sfx/shot_flame.wav',
  './assets/sfx/shot_laser.wav',
  './assets/sfx/rock_sand.wav',
  './assets/sfx/rock_stone.wav',
  './assets/sfx/vein_gold.wav',
  './assets/sfx/artifact.wav',
  './assets/sfx/explosion.wav',
  './assets/sfx/bug_hit.wav',
  './assets/sfx/bug_kill.wav',
  './assets/sfx/hull_hit.wav',
  './assets/sfx/boost.wav',
  './assets/sfx/door_slam.wav',
  './assets/sfx/level_up.wav',
  './assets/sfx/pickup.wav',
  './assets/sfx/drill_loop.wav',
  './assets/ui/menu_bg.webp',
  './assets/ui/town_bg.webp',
  './assets/ui/town_hud.webp',
  './assets/ui/mine_hud.webp',
  './assets/ui/boost_btn.webp',
  './assets/ui/pause_btn.webp',
  './assets/ui/button_frame.webp',
  './assets/ui/modal_frame.webp',
  './assets/ui/mine_select_frame.webp',
  './assets/ui/pause_frame.webp',
  './assets/ui/result_frame.webp',
  './assets/ui/card_common.webp',
  './assets/ui/card_rare.webp',
  './assets/ui/card_epic.webp',
  './assets/ui/card_synergy.webp',
  './assets/town/mine.webp',
  './assets/town/workshop.webp',
  './assets/town/merchant.webp',
  './assets/town/smelter.webp',
  './assets/town/lab.webp',
  './assets/town/hangar.webp',
  './assets/town/radar.webp',
  './assets/town/automine.webp',
  './assets/town/vault.webp',
  './assets/town/guild.webp',
  './assets/town/arsenal.webp',
  './assets/town/ruins.webp',
  './assets/rig/chassis.webp',
  './assets/rig/drill.webp',
  './assets/rig/turret.webp',
  './assets/rig/chassis_twin.webp',
  './assets/rig/chassis_pyro.webp',
  './assets/rig/chassis_cryo.webp',
  './assets/rig/chassis_tesla.webp',
  './assets/rig/chassis_laser.webp',
  './assets/rig/chassis_seismo.webp',
  './assets/rig/chassis_harvester.webp',
  './assets/rig/chassis_gravity.webp',
  './assets/enemies/rusher.webp',
  './assets/enemies/spitter.webp',
  './assets/enemies/armored.webp',
  './assets/enemies/pyro.webp',
  './assets/enemies/frost.webp',
  './assets/enemies/brood.webp',
  './assets/enemies/digger.webp',
  './assets/enemies/kamikaze.webp',
  './assets/enemies/burrow.webp',
  './assets/enemies/boss_alpha.webp',
  './assets/enemies/boss_queen.webp',
  './assets/enemies/boss_cryo.webp',
  './assets/enemies/boss_magma.webp',
  './assets/enemies/boss_volt.webp',
  './assets/enemies/boss_titan.webp',
  './assets/blocks/sand.webp',
  './assets/blocks/clay.webp',
  './assets/blocks/gravel.webp',
  './assets/blocks/stone.webp',
  './assets/blocks/limestone.webp',
  './assets/blocks/slate.webp',
  './assets/blocks/granite.webp',
  './assets/blocks/basalt.webp',
  './assets/blocks/copper.webp',
  './assets/blocks/iron.webp',
  './assets/blocks/quartzite.webp',
  './assets/blocks/obsidian.webp',
  './assets/blocks/sulfur.webp',
  './assets/blocks/malachite.webp',
  './assets/blocks/cobalt.webp',
  './assets/blocks/titanium.webp',
  './assets/blocks/tungsten.webp',
  './assets/blocks/amethyst.webp',
  './assets/blocks/ruby.webp',
  './assets/blocks/emerald.webp',
  './assets/blocks/sapphire.webp',
  './assets/blocks/diamond.webp',
  './assets/blocks/gabbro.webp',
  './assets/blocks/uranium.webp',
  './assets/blocks/mythril.webp',
  './assets/blocks/adamantite.webp',
  './assets/blocks/abyssal.webp',
  './assets/blocks/iridium.webp',
  './assets/blocks/neutron.webp',
  './assets/blocks/titancore.webp',
  './assets/blocks/gold_vein.webp',
  './assets/blocks/amber_vein.webp',
  './assets/blocks/tunnel_floor.webp',
  './assets/blocks/shaft_wall.webp',
  './assets/blocks/launch_bay.webp',
  './assets/blocks/chest.webp',
  './assets/blocks/extraction_pod.webp',
  './assets/blocks/supply_pod.webp',
  './assets/blocks/artifact_glow.webp',
  './assets/rig/side_saw.webp',
  './assets/ui/badge_reward.webp',
  './assets/ui/badge_build.webp',
  './assets/ui/bg_workshop.webp',
  './assets/ui/bg_smelter.webp',
  './assets/ui/bg_hangar.webp',
  './assets/ui/bg_lab.webp',
  './assets/ui/bg_merchant.webp',
  './assets/ui/bg_radar.webp',
  './assets/ui/bg_automine.webp',
  './assets/ui/bg_vault.webp',
  './assets/ui/bg_arsenal.webp',
  './assets/ui/bg_guild.webp',
  './assets/ui/bg_mine.webp',
  './assets/ui/plate_common.webp',
  './assets/ui/plate_active.webp',
  './assets/ui/btn_primary.webp',
  './assets/ui/btn_secondary.webp',
  './assets/ui/header_plate.webp',
  './assets/ui/xp_bar_frame.webp',
  './assets/fx/flame_puff.webp',
  './assets/fx/smoke_cloud.webp',
  './assets/fx/floor_crack.webp',
  './assets/fx/scorch_splat.webp',
  './assets/icons/magma_vein.webp',
  './assets/icons/permafrost.webp',
  './assets/icons/unstable.webp',
  './assets/icons/digger_nest.webp',
  './assets/icons/elite_swarm.webp',
  './assets/icons/repair_kit.webp',
  './assets/icons/nitro_pack.webp',
  './assets/icons/gold_magnet.webp',
  './assets/icons/berserk.webp',
  './assets/icons/drillDmg.webp',
  './assets/icons/speed.webp',
  './assets/icons/drillSize.webp',
  './assets/icons/turretDmg.webp',
  './assets/icons/flamethrower.webp',
  './assets/icons/magma.webp',
  './assets/icons/overheat.webp',
  './assets/icons/arc.webp',
  './assets/icons/tesla_pylon.webp',
  './assets/icons/cryo.webp',
  './assets/icons/laser.webp',
  './assets/icons/aegis.webp',
  './assets/icons/phase_dash.webp',
  './assets/icons/gravity.webp',
  './assets/icons/sonic.webp',
  './assets/icons/overload.webp',
  './assets/icons/drone.webp',
  './assets/icons/boomerang.webp',
  './assets/icons/missiles.webp',
  './assets/icons/dynamite.webp',
  './assets/icons/mines.webp',
  './assets/icons/shrapnel.webp',
  './assets/icons/ricochet.webp',
  './assets/icons/sentry.webp',
  './assets/icons/greed_engine.webp',
  './assets/icons/gold_armor.webp',
  './assets/icons/leech.webp',
  './assets/props/mine_seismic.webp',
  './assets/props/sentry_turret.webp',
  './assets/props/saw_boomerang.webp',
  './assets/props/tesla_pylon.webp',
  './assets/props/dynamite.webp',
  './assets/props/missile.webp',
  './assets/props/drone.webp',
  './assets/props/bullet.webp',
  './assets/props/mortar_shell.webp',
  './assets/props/grav_orb.webp',
  './assets/props/spit_acid.webp',
  './assets/props/lava_bomb.webp',
  './assets/enemies/bug_egg.webp',
  './assets/artifacts/amber_fossil.webp',
  './assets/artifacts/ancient_gear.webp',
  './assets/artifacts/obsidian_idol.webp',
  './assets/artifacts/core_shard.webp',
  './assets/artifacts/star_compass.webp',
  './assets/rig/side_shield.webp',
  './assets/rig/side_coil.webp',
  './assets/props/hazard_acid.webp',
  './assets/props/hazard_lava.webp',
  './assets/props/hazard_ice_spike.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_ASSETS);
      try {
        const twReq = new Request('https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js', { mode: 'no-cors' });
        const twRes = await fetch(twReq);
        await cache.put(twReq, twRes);
      } catch (e) {}
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(resp => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put('./index.html', clone));
        }
        return resp;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: false }).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(resp => {
        if (resp && (resp.status === 200 || resp.type === 'opaque')) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => caches.match(event.request, { ignoreSearch: true }));
    })
  );
});
