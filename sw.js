// Fast two-tier Service Worker for BORE & BURN:
// - CODE_CACHE updates on every release (only HTML + JS -> installs in <0.3s)
// - ASSET_CACHE persists across JS updates so WebP sprites & WAV sounds load instantly from disk!
const CODE_CACHE = 'bore-and-burn-code-v20261230g';
const ASSET_CACHE = 'bore-and-burn-assets-v2';

const CORE_CODE = [
  './',
  './index.html',
  './manifest.json',
  './js/vendor/pixi.min.js?v=20261230g',
  './js/i18n.js?v=20261230g',
  './js/assets.js?v=20261230g',
  './js/rig.js?v=20261230g',
  './js/meta.js?v=20261230g',
  './js/perks.js?v=20261230g',
  './js/audio_haptics.js?v=20261230g',
  './js/pixi_engine.js?v=20261230g',
  './js/mine.js?v=20261230g',
  './js/app.js?v=20261230g'
];

// Only the ~18 critical town & menu assets are pre-cached on install; mine assets cache lazily on first fetch
const PRIORITY_ASSETS = [
  './assets/ui/menu_bg.webp?v=20261229m',
  './assets/ui/town_bg.webp?v=20261229m',
  './assets/ui/town_hud.webp?v=20261229m',
  './assets/ui/hub_dock_bar.webp?v=20261229m',
  './assets/ui/hub_dock_btn.webp?v=20261229m',
  './assets/ui/hub_launch_btn.webp?v=20261229m',
  './assets/town/mine.webp?v=20261229m',
  './assets/town/workshop.webp?v=20261229m',
  './assets/town/merchant.webp?v=20261229m',
  './assets/town/smelter.webp?v=20261229m',
  './assets/town/lab.webp?v=20261229m',
  './assets/town/hangar.webp?v=20261229m',
  './assets/town/radar.webp?v=20261229m',
  './assets/town/automine.webp?v=20261229m',
  './assets/town/vault.webp?v=20261229m',
  './assets/town/guild.webp?v=20261229m',
  './assets/town/arsenal.webp?v=20261229m',
  './assets/town/updates.webp?v=20261229m',
  './assets/town/ruins.webp?v=20261229m'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const codeCache = await caches.open(CODE_CACHE);
    await Promise.all(CORE_CODE.map(async url => {
      try {
        const resp = await fetch(url, { cache: 'no-cache' });
        if (resp && resp.status === 200) await codeCache.put(url, resp);
      } catch (e) {}
    }));
    try {
      const twReq = new Request('https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js', { mode: 'no-cors' });
      const twRes = await fetch(twReq);
      await codeCache.put(twReq, twRes);
    } catch (e) {}
    // Warm priority town/menu sprites in persistent ASSET_CACHE (skip already cached ones)
    try {
      const assetCache = await caches.open(ASSET_CACHE);
      await Promise.all(PRIORITY_ASSETS.map(async url => {
        const hit = await assetCache.match(url);
        if (!hit) {
          try {
            const resp = await fetch(url);
            if (resp && resp.status === 200) await assetCache.put(url, resp);
          } catch (e) {}
        }
      }));
    } catch (e) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CODE_CACHE && k !== ASSET_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' }).then(resp => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CODE_CACHE).then(c => c.put('./index.html', clone));
        }
        return resp;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Persistent Cache-First for all /assets/ (sprites, UI, SFX) -> instant load on repeat visits
  if (reqUrl.pathname.includes('/assets/')) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async cache => {
        const exact = await cache.match(event.request, { ignoreSearch: false });
        if (exact) return exact;
        try {
          const resp = await fetch(event.request);
          if (resp && resp.status === 200) {
            cache.put(event.request, resp.clone());
          }
          return resp;
        } catch (e) {
          return cache.match(event.request, { ignoreSearch: true });
        }
      })
    );
    return;
  }

  // Code & external scripts
  event.respondWith(
    caches.match(event.request, { ignoreSearch: false }).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(resp => {
        if (resp && (resp.status === 200 || resp.type === 'opaque')) {
          const clone = resp.clone();
          caches.open(CODE_CACHE).then(c => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => caches.match(event.request, { ignoreSearch: true }));
    })
  );
});
