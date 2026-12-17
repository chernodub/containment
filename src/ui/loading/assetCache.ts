const META_NAME = 'containment-asset-manifest';

function waitForController(timeoutMs: number): Promise<ServiceWorker | null> {
  if (navigator.serviceWorker.controller) {
    return Promise.resolve(navigator.serviceWorker.controller);
  }
  return new Promise(resolve => {
    let settled = false;
    const finish = (worker: ServiceWorker | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      resolve(worker);
    };
    const onChange = () => finish(navigator.serviceWorker.controller);
    const timer = setTimeout(() => finish(navigator.serviceWorker.controller), timeoutMs);
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
  });
}

function sendSyncMessage(worker: ServiceWorker, version: string, timeoutMs: number): Promise<void> {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      channel.port1.onmessage = null;
      channel.port1.close();
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    channel.port1.onmessage = finish;
    try {
      worker.postMessage({type: 'SYNC_MANIFEST', version}, [channel.port2]);
    } catch {
      finish();
    }
  });
}

/**
 * Registers the content-addressed asset Service Worker and synchronizes its
 * active file-hash manifest before the game fetches runtime assets.
 * Never throws: if Service Workers are unavailable or blocked, loading proceeds
 * normally over the network.
 */
export async function syncAssetCache(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const params = new URLSearchParams(location.search);
  if (params.get('debug') === '1' && params.get('sw') !== '1') return;

  const version = document.querySelector<HTMLMetaElement>(`meta[name="${META_NAME}"]`)?.content?.trim();
  if (!version) return;

  try {
    const swUrl = new URL('sw.js', document.baseURI);
    const scopeUrl = new URL('./', document.baseURI);
    const existing = await navigator.serviceWorker.getRegistration(scopeUrl.pathname);
    const registration = await navigator.serviceWorker.register(swUrl.href, {
      scope: scopeUrl.pathname,
      updateViaCache: 'none',
    });

    // On a genuine first install, wait briefly for clients.claim() so the initial
    // asset download populates Cache Storage immediately. On a hard refresh
    // (Shift+Reload), an existing registration is active while controller stays
    // null by browser spec, so do not stall waiting for controllerchange.
    if (!navigator.serviceWorker.controller && !existing?.active) {
      await waitForController(2500);
    }

    const target = navigator.serviceWorker.controller ?? registration.active;
    if (target) {
      await sendSyncMessage(target, version, 4000);
    }
  } catch {
    // Caching is strictly an optimization; startup proceeds normally on failure.
  }
}
