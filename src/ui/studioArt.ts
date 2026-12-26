const base = `${import.meta.env.BASE_URL}assets/ui/studio/`;

/** Studio files are addressed by subject and decoded during startup. */
export function studioImage(id: string, className = '', width = 640, height = 360): string {
  return `<img class="${className}" src="${base}${id}.webp" width="${width}" height="${height}" alt="" decoding="async">`;
}

/** Elite cards use the same camera as the first recovered specimen. */
export function specimenImage(id: string, elite: boolean) {
  return elite && id !== 'matron' && id !== 'warden'
    ? studioImage('specimen-elite-' + id, '', 480, 270)
    : studioImage('specimen-' + id, '', 800, 450);
}
