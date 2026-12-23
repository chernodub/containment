/** Stable presentation variation; independent of frame order and simulation RNG. */
export function authoredVariation(seed: number, lane = 0): number {
    const n = Math.sin(seed * 12.9898 + lane * 78.233) * 43758.5453;
    return n - Math.floor(n);
}

/** The hot beat lasts two to three 60Hz frames, then the body rapidly takes over. */
export function impactBeat(age: number): number {
    return age < .05 ? 1 : Math.max(0, 1 - (age - .05) / .12);
}
