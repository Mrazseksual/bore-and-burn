// Offline-first Service Worker for BORE & BURN (caches entire game for instant offline load)
const CACHE_NAME = 'bore-and-burn-v20261225zj';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './js/vendor/pixi.min.js?v=20261225zj',
  './js/i18n.js?v=20261225zj',
  './js/assets.js?v=20261225zj',
  './js/rig.js?v=20261225zj',
  './js/meta.js?v=20261225zj',
  './js/perks.js?v=20261225zj',
  './js/audio_haptics.js?v=20261225zj',
  './js/pixi_engine.js?v=20261225zj',
  './js/mine.js?v=20261225zj',
  './js/app.js?v=20261225zj',
  './assets/ui/menu_bg.webp',
  './assets/ui/town_bg.webp',
  './assets/ui/town_hud.webp',
  './assets/ui/mine_hud.webp',
  './assets/ui/boost_btn.webp',
  './assets/ui/button_frame.webp',
  './assets/ui/modal_frame.webp',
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
  './assets/town/ruins.webp',
  './assets/rig/chassis.webp',
  './assets/rig/drill.webp',
  './assets/rig/turret.webp',
  './assets/enemies/rusher.webp',
  './assets/enemies/spitter.webp',
  './assets/enemies/armored.webp',
  './assets/enemies/pyro.webp',
  './assets/enemies/frost.webp',
  './assets/enemies/brood.webp',
  './assets/enemies/digger.webp',
  './assets/enemies/kamikaze.webp',
  './assets/enemies/burrow.webp',
  './assets/blocks/sand.webp',
  './assets/blocks/clay.webp',
  './assets/blocks/gravel.webp',
  './assets/blocks/stone.webp',
  './assets/blocks/gold_vein.webp',
  './assets/blocks/amber_vein.webp',
  './assets/blocks/tunnel_floor.webp',
  './assets/blocks/shaft_wall.webp',
  './assets/blocks/launch_bay.webp',
  './assets/blocks/chest.webp',
  './assets/blocks/extraction_pod.webp'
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
