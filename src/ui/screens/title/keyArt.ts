const base = `${import.meta.env.BASE_URL}assets/ui/u10/`;
const layers = ['background','midground','hero','foreground','fog'] as const;

function layerSources(layer: typeof layers[number]): string {
  return layer==='fog'
    ? `${base}fog-640.webp 640w, ${base}fog-1280.webp 1280w`
    : `${base}${layer}-1280.webp 1280w, ${base}${layer}-2560.webp 2560w`;
}

/** The startup image bank keeps every size available for desktop resizing. */
export function titleKeyArt(still = false): string {
  const composite = `${base}title-1280.webp 1280w, ${base}title-1920.webp 1920w, ${base}title-2560.webp 2560w`;
  return `<div class="title-key-art${still?' key-art-still':''}" aria-hidden="true"><picture class="ka-fallback"><source type="image/webp" srcset="${composite}" sizes="100vw"><img src="${base}title-1280.jpg" width="2560" height="1440" decoding="async" fetchpriority="high" alt=""></picture>${still?'':layers.map(layer=>`<picture class="ka-plane ka-${layer}"><source type="image/webp" srcset="${layerSources(layer)}" sizes="100vw"><img src="${base}${layer}-1280.png" width="2560" height="1440" decoding="async" fetchpriority="low" alt=""></picture>`).join('')}<div class="ka-breath"></div><div class="ka-grade"></div></div>`;
}

/** Swap the composite only after every optional plate decodes; actions stay live. */
export function revealTitleLayers(root: HTMLElement): void {
  const art = root.querySelector<HTMLElement>('.title-key-art:not(.key-art-still)');
  if (!art) return;
  const images = [...art.querySelectorAll<HTMLImageElement>('.ka-plane img')];
  void Promise.all(images.map(image => image.decode())).then(() => {
    if (art.isConnected) art.classList.add('key-art-layered');
  }).catch(() => { /* A missing optional plate leaves the complete static image. */ });
}
