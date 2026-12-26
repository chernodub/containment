import type * as T from 'three';
import { actorGlints } from './ActorGlints';

/** Keep the punish window visible above room dressing. A few uneven
 * streaks shake loose from the impact, with a shorter trailing glint. */
export function guardianStunIndicator(root: T.Group) {
  const light = actorGlints(root, 5);
  const { mesh } = light;
  function update(remaining: number, height: number, warden = false, calm = false, ageMs = 0) {
    mesh.visible = remaining > 0;
    if (!mesh.visible) return;
    // On the Warden there is a narrow strip between the rank crest and
    // the health bar. Keep the two outward streaks inside that strip.
    mesh.scale.setScalar(warden ? .79 : 1);
    mesh.material.opacity = warden ? .85 : 1;
    mesh.position.y = height + (warden ? .69 : .12);
    mesh.rotation.y = -root.rotation.y;
    const t = calm ? .14 : Math.max(0, ageMs) * .001;
    const kick = calm ? 0 : Math.max(0, 1 - t / .32) ** 2;
    const sway = .066 * Math.sin(14 * t) + kick * .11;
    const drift = .085 * Math.sin(8.7 * t + .45);
    light.spark(0, -.33 + sway, .09 + drift, -.07, -.34 - kick * .15, .12, -.18, .092);
    light.spark(1, .48 - sway, .035 - drift, .085, .41 + kick * .16, .085, -.05, .079);
    light.spark(2, .15 + drift, .21 + kick * .16, -.19, .092 + sway, .18, -.21, .061);
    light.spark(3, -.48 - drift, -.085, .14 - sway, -.17, .01, .072, .051);
    light.spark(4, .31 + sway, .13, -.18 + drift, .16, .084, -.12, .043);
    light.finish();
  }
  function reset() {
    mesh.visible = false;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.setScalar(1);
    mesh.material.opacity = 1;
  }
  reset();
  return { update, prepare(height: number) { update(1, height, false, true); }, reset };
}
