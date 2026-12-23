import * as T from 'three';

export const enum CelStrip {
  FireBurst = 0,
  SmokeBillow = 1,
  SlashSmear = 2,
  ElectricVortex = 3,
  FrostShatter = 4,
  CrackDecal = 5,
  ElectricCrack = 6,
  ImpactFlash = 7,
}

export const enum CelInkPalette {
  Pyro = 0,
  Cryo = 1,
  Arc = 2,
  Ordnance = 3,
  Logistics = 4,
  Neutral = 5,
}

export const CEL_STRIP_FRAMES = 16;

let cachedTexture: T.Texture | null = null;
let pendingPromise: Promise<T.Texture | null> | null = null;
let disposed = false;

/** Tiny transparent 1x1 fallback texture so shader materials stay valid before atlas loads. */
export function createFallbackCelTexture(): T.DataTexture {
  const data = new Uint8Array([0, 0, 0, 0]);
  const tex = new T.DataTexture(data, 1, 1, T.RGBAFormat);
  tex.colorSpace = T.NoColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function getLoadedCelVfxAtlas(): T.Texture | null {
  return cachedTexture;
}

/**
 * Lazy singleton loader for `public/assets/vfx/cel-vfx-atlas.png`.
 * Stays idle on title/settings; awaited inside `prepareAbilityAssets()` before gameplay warmup.
 */
export function loadCelVfxAtlas(): Promise<T.Texture | null> {
  if (cachedTexture) return Promise.resolve(cachedTexture);
  if (pendingPromise) return pendingPromise;
  disposed = false;

  const url = `${import.meta.env.BASE_URL}assets/vfx/cel-vfx-atlas.png`;
  const loader = new T.TextureLoader();
  pendingPromise = new Promise<T.Texture | null>(resolve => {
    loader.load(
      url,
      tex => {
        if (disposed) {
          tex.dispose();
          resolve(null);
          return;
        }
        tex.name = 'containment-cel-vfx-atlas';
        tex.colorSpace = T.NoColorSpace;
        tex.minFilter = T.LinearFilter;
        tex.magFilter = T.LinearFilter;
        tex.wrapS = T.ClampToEdgeWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        cachedTexture = tex;
        resolve(tex);
      },
      undefined,
      err => {
        console.warn(`[CelVfxAssets] Failed to load ${url}; cel flipbooks will stay transparent.`, err);
        resolve(null);
      },
    );
  }).finally(() => {
    pendingPromise = null;
  });

  return pendingPromise;
}
