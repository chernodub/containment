const base = `${import.meta.env.BASE_URL}assets/ui/flight-deck/`;

export const insignia = `<img class="deck-insignia" alt="Containment Depth" width="1536" height="1024" src="${base}insignia.webp">`;

/** Keep the encounter in place during startup and while switching destinations. */
export function titleKeyArt(still = false): string {
  return `<div class="title-key-art" aria-hidden="true">
    <img class="encounter" src="${base}pressure-door.jpg" fetchpriority="high" alt="">
    ${still ? '' : `<img class="horde" src="${base}infinite.jpg" alt="">
    <img class="hangar" src="${base}berth-13.jpg" alt="">`}
  </div>`;
}

/** Startup fetched these two images before the service worker took control.
 * Parse the first menu inertly so its new tags cannot start a second request. */
export function mountFirstMenu(root: HTMLElement, html: string) {
  const menu = document.createElement('template');
  menu.innerHTML = html;
  const swaps: [HTMLImageElement, HTMLImageElement][] = [];
  for (const selector of ['img.encounter', 'img.deck-insignia']) {
    const loaded = root.querySelector<HTMLImageElement>(selector);
    const slot = menu.content.querySelector<HTMLImageElement>(selector);
    if (!loaded?.naturalWidth || !slot || loaded.getAttribute('src') !== slot.getAttribute('src')) continue;
    slot.removeAttribute('src');
    swaps.push([slot, loaded]);
  }
  // Keep the decoded nodes in their original document throughout the swap.
  root.replaceChildren(menu.content);
  for (const [slot, loaded] of swaps) slot.replaceWith(loaded);
}
