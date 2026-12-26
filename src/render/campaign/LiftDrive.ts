import { MathUtils, type Vector3 } from 'three';

// The handle projects through the tilted rim. Pose the wheel and the
// operator's wrist from the same clock, including after a pause.
export const rimPitch = -.14;
export const liftTravel = (seconds: number, reduced: boolean) => reduced ? 1 : MathUtils.smoothstep(seconds,.42,1.79);
export const crankAngle = (travel: number) => -.66 - 2.67 * Math.PI * travel;

export function grabCrank(centre: Vector3, seconds: number, reduced: boolean) {
  const angle = crankAngle(liftTravel(seconds,reduced));
  const y = .36 * Math.sin(angle), z = .26;
  centre.x += .36 * Math.cos(angle);
  centre.y += y * Math.cos(rimPitch) - z * Math.sin(rimPitch);
  centre.z += y * Math.sin(rimPitch) + z * Math.cos(rimPitch);
}
