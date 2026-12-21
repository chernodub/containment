export type ElitePowerId = 'lance' | 'ring' | 'link' | 'charge';

/** World coordinates. Width is the full lane. Only a live link follows its endpoints. */
export type ElitePowerSnapshot = Readonly<{
  id: ElitePowerId;
  phase: 'ready' | 'warning' | 'active' | 'recovery';
  remainingMs: number;
  durationMs: number;
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  width?: number;
  innerRadius?: number;
  outerRadius?: number;
  targetId?: number;
}>;
