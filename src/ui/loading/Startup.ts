import {endingSources} from '../screens/endingTransmission';
import {insignia,titleKeyArt} from '../screens/title/keyArt';
import {el} from '../shell';

// Generated from the shipping UI folders, including the responsive image sizes.
declare const __UI_ART__: string[];
const plates: HTMLImageElement[] = [];

export async function prepareInterface(progress: (fraction: number) => void) {
  const fonts = ['400 16px Barlow', '600 16px Barlow', '600 32px "Barlow Condensed"', '700 32px "Barlow Condensed"', '700 18px "IBM Plex Mono"', '700 20px Kalam'];
  await Promise.all(fonts.map(font => document.fonts.load(font)));
  await document.fonts.ready;
  // The loading screen already owns the encounter and insignia requests.
  const loading = new Map(Array.from(document.querySelectorAll<HTMLImageElement>('.asset-loading-art img'),
    image => [image.src, image] as const));
  const base = import.meta.env.BASE_URL + 'assets/ui/';
  // Choose only the transmission plate this desktop needs, just like the ending.
  const art = __UI_ART__.filter(path => !path.startsWith('u10/ending-'));
  const total = art.length + 1;
  let next = 0, finished = 0;
  await Promise.all(Array.from({length: 6}, async () => {
    while (next < total) {
      const index = next++;
      const url = index < art.length ? new URL(base + art[index], document.baseURI).href : '';
      const image = loading.get(url) ?? new Image();
      if (!url) {
        image.sizes = '100vw';
        image.srcset = endingSources;
      } else if (!image.src) image.src = url;
      try {
        await image.decode();
        if (!image.isConnected) plates.push(image);
      } catch {
        console.warn('Optional illustration unavailable', image.currentSrc || image.src);
      }
      progress(++finished / total);
    }
  }));
}

// A failed illustration must leave the live controls usable. Retry a mounted
// image once, falling back to the original JPEG if a picture source failed.
function recoverIllustration(event: Event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.src.includes('/assets/ui/')) return;
  const retry = new URL(image.src);
  if (retry.searchParams.has('retry')) {
    image.style.visibility = 'hidden';
    image.addEventListener('load', () => image.style.removeProperty('visibility'), {once: true});
    return;
  }
  retry.searchParams.set('retry', '1');
  image.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
  image.removeAttribute('srcset');
  image.src = retry.href;
}

/** Weight completed work, never elapsed time. Leave the last step for GPU preparation. */
export function showStartup() {
  document.addEventListener('error', recoverIllustration, true);
  el('overlay').innerHTML = `<main class="asset-loading-art">${titleKeyArt(true)}
    <section class="asset-loading" aria-labelledby="loading-title">
      <div class="loading-brand">${insignia}</div>
      <h1 id="loading-title">Loading game</h1>
      <p>Preparing the ship and your equipment. This can take a minute.</p>
      <div class="loading-readout"><span role="status" id="asset-stage">Starting up</span><strong id="asset-percent">0%</strong></div>
      <div role="progressbar" aria-label="Loading game" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="asset-track"><i id="asset-progress"></i></div>
      <small id="asset-detail">The main menu will open automatically.</small>
    </section>
  </main>`;
  const track = el('asset-track'), bar = el('asset-progress'), value = el('asset-percent');
  const stage = el('asset-stage'), detail = el('asset-detail');
  function report(percent: number, label: string, note?: string) {
    const n = Math.floor(percent);
    value.textContent = n + '%';
    bar.style.width = percent + '%';
    track.setAttribute('aria-valuenow', String(n));
    if (stage.textContent !== label) stage.textContent = label;
    if (note) detail.textContent = note;
  }
  const done = {models: 0, art: 0, audio: 0};
  return {
    audioWait(muted: boolean) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Continue while sound loads';
      let timer = 0;
      const close = () => {
        clearTimeout(timer);
        button.remove();
      };
      const skip = new Promise<void>(resolve => {
        if (muted) return resolve();
        button.onclick = () => { close(); resolve(); };
        timer = window.setTimeout(() => detail.after(button), 3500);
      });
      return {skip, close};
    },
    assets(group: keyof typeof done, fraction: number) {
      done[group] = fraction;
      const label = done.models < 1 ? 'Loading characters' : done.art < 1 ? 'Loading artwork' : 'Preparing audio';
      report(16 * done.models + 6 * done.art + 8 * done.audio, label);
    },
    report,
  };
}
