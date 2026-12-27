/** A held desktop key supplies one signed unit per axis, regardless of aim or zoom. */
export function keyboardAxes(dx, dy) {
  return {x: Math.sign(dx) || 0, y: Math.sign(dy) || 0};
}

/** Forecast the same direction DepthGame walks after normalizing those keys. */
export function keyboardDirection(dx, dy) {
  const {x, y} = keyboardAxes(dx, dy);
  const length = Math.max(1, Math.hypot(x, y));
  return {x: x / length, y: y / length};
}
