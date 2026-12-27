import {insignia,titleKeyArt} from '../screens/title/keyArt';
import {el} from '../shell';

// Generated from the shipping UI folders, including the responsive image sizes.
declare const __UI_ART__: string[];
const plates: HTMLImageElement[] = [];

export async function prepareInterface(progress: (fraction: number) => void) {
  const fonts = ['400 16px Barlow', '600 16px Barlow', '600 32px "Barlow Condensed"', '700 32px "Barlow Condensed"', '700 18px "IBM Plex Mono"', '700 20px Kalam'];
  await Promise.all(fonts.map(font => document.fonts.load(font)));
  await document.fonts.ready;
  // The interface uses live text and controls. Illustrations are decorative.
  // A mounted plate gets its own request even if preload failed.
  document.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.src.includes('/assets/ui/')) return;
    if (image.dataset.retried) {
      image.style.visibility = 'hidden';
      return;
    }
    image.dataset.retried = 'true';
    const retry = new URL(image.currentSrc || image.src);
    retry.searchParams.set('retry', '1');
    image.removeAttribute('srcset');
    image.src = retry.href;
  }, true);
  let next = 0, finished = 0;
  await Promise.all(Array.from({length: 6}, async () => {
    while (next < __UI_ART__.length) {
      const image = new Image();
      image.src = import.meta.env.BASE_URL + 'assets/ui/' + __UI_ART__[next++];
      try {
        await image.decode();
        plates.push(image);
      } catch {
        console.warn('Optional illustration unavailable', image.src);
      }
      progress(++finished / __UI_ART__.length);
    }
  }));
}

/** Weight completed work, never elapsed time. Leave the last step for GPU preparation. */
export function showStartup() {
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
    assets(group: keyof typeof done, fraction: number) {
      done[group] = fraction;
      const label = done.models < 1 ? 'Loading characters' : done.art < 1 ? 'Loading artwork' : 'Preparing audio';
      report(16 * done.models + 6 * done.art + 8 * done.audio, label);
    },
    report,
  };
}
