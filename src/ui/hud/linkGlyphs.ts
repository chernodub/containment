import '../styles/combat-icons.css';

/** Compact pictograms on a 28-unit grid for in-combat marks: the capstone silhouettes of CapstoneFeedback and the settlement
 *  shapes the world draws on a paid body (SettlementMarks), so a player who has seen the shape on a body knows it on the HUD.
 *  Each entry is a list of [path, accent?]; accent paths use the Division's second colour. Presentation only. */
type Path = readonly [d: string, accent?: true];
const PICTOGRAMS = {
    // The seven settlement families, in the shapes the world marks use.
    'ice-stitch': [['M2 14H26'], ['M8 7L5 21M14 7L11 21M20 7L17 21', true]],
    'pilot-light': [['M14 2C16 8 23 11 23 18A9 9 0 0 1 5 18C5 13 9 11 10 6C11 9 12 10 13 10C13 7 13 4 14 2Z'], ['M14 25A4 4 0 0 1 10 21C10 18 14 16 14 13C14 16 18 18 18 21A4 4 0 0 1 14 25Z', true]],
    switchyard: [['M10 3L6 13H12L8 25'], ['M20 3L16 13H22L18 25', true]],
    'bank-warrant': [['M5 5L13 14L5 23'], ['M14 5L22 14L14 23', true]],
    'return-round': [['M22 10A9 9 0 1 0 23 17'], ['M22 3V10H15', true]],
    'return-pad': [['M7 3L8.6 7.4L13 9L8.6 10.6L7 15L5.4 10.6L1 9L5.4 7.4Z M20 7L21.6 11.4L26 13L21.6 14.6L20 19L18.4 14.6L14 13L18.4 11.4Z'], ['M10 17L11.6 21.4L16 23L11.6 24.6L10 29L8.4 24.6L4 23L8.4 21.4Z', true]],
    'cold-crossing': [['M14 2L24 8V20L14 26L4 20V8Z'], ['M14 8V20M8.5 11L19.5 17M19.5 11L8.5 17', true]],
    // Firebreak: the pad on its dash line, with flame thrown both ways. Kiln Door: the post venting a wedge of fire.
    firebreak: [['M3 14H25M11 14A3 3 0 1 0 17 14A3 3 0 1 0 11 14'], ['M14 11C12 8 15 6 14 2M14 17C16 20 13 22 14 26', true]],
    'kiln-door': [['M3 10H8V18H3Z'], ['M8 14L26 5M8 14L26 14M8 14L26 23', true]],
    // The capstone silhouettes (CAPSTONE_MARKS).
    'return-bolt': [['M20 3L9 15H17L8 25'], ['M20 3V9M20 3H14', true]],
    'vise-jaws': [['M3 6L12 14L3 22'], ['M25 6L16 14L25 22', true]],
    'ice-teeth': [['M3 23L8 7L13 23M13 23L18 7L23 23'], ['M3 23H25', true]],
    'vent-strokes': [['M4 8H24M4 14H18'], ['M4 20H12', true]],
    steam: [['M8 25C3 19 12 17 8 11C6 8 9 5 9 3'], ['M18 25C13 19 22 17 18 11C16 8 19 5 19 3', true]],
    bolt: [['M17 2L7 15H14L10 26L21 11H14Z']],
    shards: [['M14 14L12 5L14 1L16 5Z M14 14L22 18L27 24L19 21Z M14 14L6 18L1 24L9 21Z']],
    orb: [['M24 14A10 10 0 1 1 4 14A10 10 0 1 1 24 14Z'], ['M10 12Q11 8 15 8', true]],
    fan: [['M14 25L3 8Q14 1 25 8Z'], ['M14 25L14 9M14 25L8 11M14 25L20 11', true]],
    echo: [['M2 14H26'], ['M7 9H21V19H7Z', true]],
    in: [['M14 3V10M14 25V18M3 14H10M25 14H18'], ['M12 12H16V16H12Z', true]],
    out: [['M14 10V3M14 18V25M10 14H3M18 14H25'], ['M12 12H16V16H12Z', true]],
    pillar: [['M14 1C17 9 21 13 21 20A7 7 0 0 1 7 20C7 13 11 9 14 1Z']],
    network: [['M5 6L22 8L23 22L6 20Z'], ['M5 6L23 22M22 8L6 20', true]],
    flare: [['M14 2L16.5 11.5L26 14L16.5 16.5L14 26L11.5 16.5L2 14L11.5 11.5Z']],
    crystal: [['M14 2L24 8V20L14 26L4 20V8Z']],
    wave: [['M3 8L14 3L25 8'], ['M3 15L14 10L25 15M3 22L14 17L25 22', true]],
    sparks: [['M14 14L14 3M14 14L5 22M14 14L24 21'], ['M14 14L24 8', true]],
    streak: [['M3 25L17 11'], ['M17 11L24 4L26 10L20 16Z', true]],
    cross: [['M5 5L23 23M23 5L5 23']],
    split: [['M14 26V15M14 15L6 5M14 15L22 5']],
    crescent: [['M20 4A11 11 0 1 0 20 24A8 8 0 1 1 20 4Z']],
    clamp: [['M4 6H10V22H4M24 6H18V22H24'], ['M10 14H18', true]],
    ram: [['M3 8H15V20H3Z'], ['M16 14H26M22 9L27 14L22 19', true]],
    diamond: [['M14 3L25 14L14 25L3 14Z']],
    // Encounter cues.
    flank: [['M4 25V13Q4 6 11 6H24'], ['M19 1L24 6L19 11', true]],
    sealed: [['M14 3A11 11 0 1 0 14.1 3Z'], ['M6 22L22 6', true]],
    leader: [['M4 22L5 8L10 14L14 5L18 14L23 8L24 22Z']],
    cover: [['M14 3L23 8V17L14 25L5 17V8Z']],
} as const satisfies Record<string, readonly Path[]>;
export type Pictogram = keyof typeof PICTOGRAMS;

/** SVG markup for a pictogram; the stroke follows `--division-a`, accents `--division-b` (set by the caller's colour hook). */
export function pictogramSvg(name: Pictogram | string): string {
    const parts = PICTOGRAMS[name as Pictogram] ?? PICTOGRAMS.diamond;
    const body = parts.map(([d, accent]) => `<path d="${d}"${accent ? ' class="accent"' : ''}/>`).join('');
    return `<svg class="pictogram" viewBox="0 0 28 28" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** The pictogram a settlement family or capstone shape name resolves to; anything unknown keeps the plain diamond. */
export function pictogramFor(id: string, shape?: string): Pictogram {
    if (id in PICTOGRAMS) return id as Pictogram;
    return shape && shape in PICTOGRAMS ? shape as Pictogram : 'diamond';
}
