const base = `${import.meta.env.BASE_URL}assets/ui/studio/`;

/** Studio files are addressed by subject and decoded during startup. */
export function studioImage(id: string, className = '', width = 640, height = 360): string {
  return `<img class="${className}" src="${base}${id}.webp" width="${width}" height="${height}" alt="" decoding="async">`;
}
