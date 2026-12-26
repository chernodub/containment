// Content-addressed asset cache for Containment / Depth.
// Unchanged assets are served straight from Cache Storage across deploys;
// only files whose SHA-256 content hash changed in asset-manifest.json are re-fetched.

const ASSET_CACHE = 'containment-assets-v1';
const META_CACHE = 'containment-meta-v1';
const CURRENT_CACHES = new Set([ASSET_CACHE, META_CACHE]);

let activeManifest = null;
let manifestLoad = null;
const inFlight = new Map();

function scopePath() {
  return new URL(self.registration.scope).pathname;
}

function manifestCacheKey() {
  return new URL('__containment_asset_manifest__.json', self.registration.scope).href;
}

function shellCacheKey() {
  return new URL('__containment_index__.html', self.registration.scope).href;
}

function relativePath(url) {
  const prefix = scopePath();
  if (!url.pathname.startsWith(prefix)) return null;
  const raw = url.pathname.slice(prefix.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function cacheUrlFor(url, hash) {
  const keyed = new URL(url.pathname, url.origin);
  keyed.searchParams.set('h', hash);
  return keyed.href;
}

function isValidManifest(data) {
  return Boolean(data && typeof data.version === 'string' && data.files && typeof data.files === 'object');
}

async function openCacheSafe(name) {
  try {
    return await caches.open(name);
  } catch {
    return null;
  }
}

async function readStoredManifest() {
  const meta = await openCacheSafe(META_CACHE);
  if (!meta) return null;
  try {
    const res = await meta.match(manifestCacheKey());
    if (!res) return null;
    const data = await res.json();
    return isValidManifest(data) ? data : null;
  } catch {
    return null;
  }
}

async function storeManifest(manifest) {
  const meta = await openCacheSafe(META_CACHE);
  if (!meta) return;
  try {
    await meta.put(
      manifestCacheKey(),
      new Response(JSON.stringify(manifest), {
        headers: {'content-type': 'application/json; charset=utf-8'},
      }),
    );
  } catch {
    // Storage full or unavailable; keep running with in-memory manifest.
  }
}

async function fetchManifest(expectedVersion) {
  const url = new URL('asset-manifest.json', self.registration.scope);
  if (expectedVersion) url.searchParams.set('v', expectedVersion);
  const res = await fetch(url.href, {cache: 'no-cache'});
  if (!res.ok) throw new Error(`Manifest fetch failed: ${res.status}`);
  const data = await res.json();
  if (!isValidManifest(data)) throw new Error('Invalid asset manifest');
  activeManifest = data;
  await storeManifest(data);
  void pruneObsoleteAssets(data);
  return data;
}

async function ensureManifest() {
  if (activeManifest) return activeManifest;
  if (!manifestLoad) {
    manifestLoad = (async () => {
      const stored = await readStoredManifest();
      if (stored) {
        activeManifest = stored;
        return stored;
      }
      try {
        return await fetchManifest();
      } catch {
        return null;
      }
    })().finally(() => {
      manifestLoad = null;
    });
  }
  return manifestLoad;
}

async function syncManifest(expectedVersion) {
  if (activeManifest && expectedVersion && activeManifest.version === expectedVersion) {
    return {version: activeManifest.version, updated: false};
  }
  if (!activeManifest && expectedVersion) {
    const stored = await readStoredManifest();
    if (stored && stored.version === expectedVersion) {
      activeManifest = stored;
      return {version: stored.version, updated: false};
    }
  }
  const fresh = await fetchManifest(expectedVersion);
  return {version: fresh.version, updated: true};
}

async function pruneObsoleteAssets(manifest) {
  const cache = await openCacheSafe(ASSET_CACHE);
  if (!cache) return;
  try {
    const keys = await cache.keys();
    await Promise.all(
      keys.map(req => {
        const url = new URL(req.url);
        const rel = relativePath(url);
        const expectedHash = rel ? manifest.files[rel] : undefined;
        if (!expectedHash || url.searchParams.get('h') !== expectedHash) {
          return cache.delete(req);
        }
        return Promise.resolve(false);
      }),
    );
  } catch {
    // Best-effort cleanup only.
  }
}

async function handleNavigate(request, rel) {
  const isRootShell = rel === '' || rel === 'index.html';
  try {
    const response = await fetch(request, {cache: 'no-cache'});
    if (isRootShell && response.ok && response.status === 200) {
      const meta = await openCacheSafe(META_CACHE);
      if (meta) {
        meta.put(shellCacheKey(), response.clone()).catch(() => {});
      }
    }
    return response;
  } catch (error) {
    if (isRootShell) {
      const meta = await openCacheSafe(META_CACHE);
      const fallback = meta ? await meta.match(shellCacheKey()) : null;
      if (fallback) return fallback;
    }
    throw error;
  }
}

async function handleAsset(request, url, rel) {
  const manifest = await ensureManifest();
  const hash = manifest?.files?.[rel];
  if (!hash) {
    return fetch(request);
  }

  const cacheKey = cacheUrlFor(url, hash);
  const cache = await openCacheSafe(ASSET_CACHE);
  // A decoder may have rejected an apparently successful response. Honor
  // an explicit reload at both cache layers and replace the old copy below.
  const reload = request.cache === 'reload';
  if (cache && !reload) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const existing = inFlight.get(cacheKey);
    if (existing) {
      await existing;
      const populated = await cache.match(cacheKey);
      if (populated) return populated;
    }
  }

  let releaseInFlight;
  if (cache && !inFlight.has(cacheKey)) {
    inFlight.set(
      cacheKey,
      new Promise(resolve => {
        releaseInFlight = resolve;
      }),
    );
  }

  try {
    const response = await fetch(cacheKey, {
      cache: reload ? 'reload' : 'no-cache',
      credentials: request.credentials,
    });
    if (cache && response.ok && response.status === 200) {
      try {
        await cache.put(cacheKey, response.clone());
      } catch {
        // QuotaExceededError or transient storage failure must not block loading.
      }
    }
    return response;
  } finally {
    if (releaseInFlight) {
      inFlight.delete(cacheKey);
      releaseInFlight();
    }
  }
}

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      try {
        const names = await caches.keys();
        await Promise.all(names.filter(name => !CURRENT_CACHES.has(name)).map(name => caches.delete(name)));
      } catch {
        // Ignore cache enumeration errors.
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', event => {
  const data = event.data;
  if (!data || data.type !== 'SYNC_MANIFEST') return;
  const replyPort = event.ports?.[0];
  event.waitUntil(
    syncManifest(typeof data.version === 'string' ? data.version : undefined)
      .then(result => replyPort?.postMessage({ok: true, ...result}))
      .catch(error => replyPort?.postMessage({ok: false, error: String(error)})),
  );
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const rel = relativePath(url);
  if (rel === null || rel === 'sw.js' || rel === 'asset-manifest.json') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request, rel));
    return;
  }

  if (rel.startsWith('assets/') || rel.startsWith('fonts/')) {
    event.respondWith(handleAsset(request, url, rel));
  }
});
