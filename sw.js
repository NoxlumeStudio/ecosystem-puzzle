/* Cosmic Ecosystem Lab — Scoped Service Worker for PWA, Offline Play & Atomic Updates.
 * Auto-managed version and asset lists are updated via `npm run pwa:sync` (or `npm run build`).
 */
'use strict';

const APP_ID = 'cosmic-ecosystem-lab';
// === PWA_SYNC_START ===
const CACHE_VERSION = "1.0.0-d17a8b1c19";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./game.html",
  "./ui-paper.css",
  "./viewport.js",
  "./pwa.js",
  "./manifest.webmanifest",
  "./audio/sound.js",
  "./story/stills.js",
  "./assets/fonts/zen-maru-title-700.ttf",
  "./assets/web/apple-touch-icon.png",
  "./assets/web/icon-192.png",
  "./assets/web/icon-512.png",
  "./assets/web/icon-maskable-192.png",
  "./assets/web/icon-maskable-512.png"
];
const MEDIA_ASSETS = [
  "./assets/web/aphid.webp",
  "./assets/web/bee.webp",
  "./assets/web/bird.webp",
  "./assets/web/caterpillar.webp",
  "./assets/web/doctor_boruboru.webp",
  "./assets/web/earthworm.webp",
  "./assets/web/event_birth.webp",
  "./assets/web/event_poison_death.webp",
  "./assets/web/event_predation.webp",
  "./assets/web/event_starvation.webp",
  "./assets/web/flower_bloom.webp",
  "./assets/web/flower_bud.webp",
  "./assets/web/frog.webp",
  "./assets/web/grass.webp",
  "./assets/web/grasshopper.webp",
  "./assets/web/ladybird.webp",
  "./assets/web/mushroom.webp",
  "./assets/web/pipi.webp",
  "./assets/web/poison_mushroom.webp",
  "./assets/web/remains.webp",
  "./assets/web/rock.webp",
  "./assets/web/seed.webp",
  "./assets/web/slug.webp",
  "./assets/web/spider.webp",
  "./assets/web/status_breeding.webp",
  "./assets/web/status_hungry.webp",
  "./assets/web/still_chapter2_frog.webp",
  "./assets/web/still_chapter3_poison.webp",
  "./assets/web/still_chapter4_birth.webp",
  "./assets/web/still_chapter5_finalresearch.webp",
  "./assets/web/still_ending_nextjourney.webp",
  "./assets/web/still_opening_lab.webp",
  "./assets/web/still_stage14_threeflowers.webp",
  "./assets/web/still_stage15_beforefinal.webp",
  "./assets/web/still_stage15_clear.webp",
  "./assets/web/tab_dialogue_icon.webp",
  "./assets/web/tab_goal_icon.webp",
  "./assets/web/tab_hint_icon.webp",
  "./assets/web/tab_history_icon.webp",
  "./assets/web/tab_observe_icon.webp",
  "./assets/web/tab_rules_icon.webp",
  "./assets/web/title_screen.png",
  "./assets/web/ui_background.webp",
  "./assets/web/ui_board_frame.webp",
  "./assets/web/ui_botanical_decor.webp",
  "./assets/web/ui_button_paper.webp",
  "./assets/web/ui_control_paper.webp",
  "./assets/web/ui_dialogue_card.webp",
  "./assets/web/ui_objectives_frame.webp",
  "./assets/web/ui_pressed_flower_note.webp",
  "./assets/web/ui_research_notebook.webp",
  "./assets/web/ui_title_label.webp",
  "./assets/web/ui_turn_button.webp",
  "./assets/web/ui_turn_counter_frame.webp",
  "./assets/web/water.webp"
];
// === PWA_SYNC_END ===

function hashScopePath(scopeHref) {
  let pathname = '/';
  try {
    pathname = new URL(scopeHref).pathname || '/';
  } catch (_) {}
  let h = 2166136261;
  for (let i = 0; i < pathname.length; i += 1) {
    h ^= pathname.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function getCachePrefix() {
  const scopeHref = (self.registration && self.registration.scope) || self.location.href;
  return `${APP_ID}::${hashScopePath(scopeHref)}::`;
}

function getCacheNames() {
  const prefix = getCachePrefix();
  return {
    prefix,
    core: `${prefix}core::${CACHE_VERSION}`,
    media: `${prefix}media::${CACHE_VERSION}`,
  };
}

function resolveScopeUrl() {
  const scope = (self.registration && self.registration.scope) || new URL('./', self.location.href).href;
  return scope.endsWith('/') ? scope : `${scope}/`;
}

function toScopedUrl(relPath) {
  return new URL(relPath, resolveScopeUrl()).href;
}

function isBypassPath(pathname) {
  return pathname.endsWith('/sw.js') || pathname.endsWith('/pwa-manifest.json');
}

function isCorePath(urlHref) {
  const scopeUrl = resolveScopeUrl();
  if (urlHref === scopeUrl) return true;
  const clean = urlHref.split('?')[0].split('#')[0];
  return CORE_ASSETS.some((rel) => toScopedUrl(rel).split('?')[0] === clean);
}

async function broadcastMessage(payload) {
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage(payload);
    }
  } catch (_) {}
}

let warmingPromise = null;

async function warmMediaAssets() {
  if (warmingPromise) return warmingPromise;
  warmingPromise = (async () => {
    const { media } = getCacheNames();
    const total = MEDIA_ASSETS.length;
    if (!total) {
      await broadcastMessage({ type: 'PWA_CACHE_PROGRESS', version: CACHE_VERSION, cached: 0, total: 0, complete: true });
      return { cached: 0, total: 0, complete: true };
    }
    const cache = await caches.open(media);
    let cachedCount = 0;
    const missing = [];
    for (const rel of MEDIA_ASSETS) {
      const url = toScopedUrl(rel);
      const hit = await cache.match(url, { ignoreSearch: true });
      if (hit) cachedCount += 1;
      else missing.push(url);
    }

    const BATCH_SIZE = 4;
    for (let i = 0; i < missing.length; i += BATCH_SIZE) {
      const batch = missing.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (url) => {
          try {
            const res = await fetch(new Request(url, { cache: 'no-cache' }));
            if (res && res.ok) {
              await cache.put(url, res.clone());
              cachedCount += 1;
            }
          } catch (_) {
            // Offline or storage quota tight — keep going safely without failing the app.
          }
        })
      );
      await broadcastMessage({
        type: 'PWA_CACHE_PROGRESS',
        version: CACHE_VERSION,
        cached: cachedCount,
        total,
        complete: cachedCount >= total,
      });
    }

    const complete = cachedCount >= total;
    await broadcastMessage({
      type: 'PWA_CACHE_PROGRESS',
      version: CACHE_VERSION,
      cached: cachedCount,
      total,
      complete,
    });
    return { cached: cachedCount, total, complete };
  })().finally(() => {
    warmingPromise = null;
  });
  return warmingPromise;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const { core } = getCacheNames();
      const cache = await caches.open(core);
      // Atomically fetch all core app shell & code files from network so HTML/CSS/JS
      // versions can never be mismatched. If any request fails, install aborts cleanly
      // and the previously installed version remains active.
      for (const rel of CORE_ASSETS) {
        const url = toScopedUrl(rel);
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (!res || !res.ok) {
          throw new Error(`Core asset precache failed (${res ? res.status : 'network'}): ${rel}`);
        }
        await cache.put(url, res);
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const { prefix, core, media } = getCacheNames();
      const keys = await caches.keys();
      // Delete ONLY outdated caches belonging to THIS game & THIS scope.
      // Never delete other apps' caches or touch localStorage save data.
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== core && key !== media)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
      await broadcastMessage({ type: 'PWA_ACTIVATED', version: CACHE_VERSION });
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'WARM_OFFLINE_ASSETS') {
    event.waitUntil(warmMediaAssets());
    return;
  }
  if (data.type === 'GET_VERSION') {
    const reply = {
      type: 'PWA_VERSION',
      appId: APP_ID,
      version: CACHE_VERSION,
      coreCount: CORE_ASSETS.length,
      mediaCount: MEDIA_ASSETS.length,
    };
    if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
    else if (event.source && typeof event.source.postMessage === 'function') event.source.postMessage(reply);
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const scopeUrl = resolveScopeUrl();
  // Limit interception strictly to same-origin requests within this game's scope.
  if (url.origin !== self.location.origin || !url.href.startsWith(scopeUrl)) return;
  if (isBypassPath(url.pathname)) return;

  const { core, media } = getCacheNames();

  // 1. Navigation requests (index.html / game.html) & core code files: serve from atomic
  //    active core cache so code/UI never mismatch across updates; fall back to network if uncached.
  if (req.mode === 'navigate' || isCorePath(url.href)) {
    event.respondWith(
      (async () => {
        const coreCache = await caches.open(core);
        const exactOrClean = await coreCache.match(req, { ignoreSearch: true });
        if (exactOrClean) return exactOrClean;
        try {
          const netRes = await fetch(req);
          if (netRes && netRes.ok) {
            coreCache.put(req, netRes.clone()).catch(() => {});
          }
          return netRes;
        } catch (_) {
          const fallbackTarget = url.pathname.endsWith('/game.html') ? './game.html' : './index.html';
          const fallback = await coreCache.match(toScopedUrl(fallbackTarget), { ignoreSearch: true });
          if (fallback) return fallback;
          return new Response('オフラインのためページを読み込めませんでした。', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  // 2. Media & static assets inside scope: Cache-first in current versioned media cache,
  //    then network + store in versioned media cache.
  event.respondWith(
    (async () => {
      const mediaCache = await caches.open(media);
      const cached = await mediaCache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const netRes = await fetch(req);
        if (netRes && netRes.ok && netRes.type !== 'opaque') {
          mediaCache.put(req, netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch (_) {
        const coreCache = await caches.open(core);
        const coreHit = await coreCache.match(req, { ignoreSearch: true });
        if (coreHit) return coreHit;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
