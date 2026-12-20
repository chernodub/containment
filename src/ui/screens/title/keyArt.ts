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
