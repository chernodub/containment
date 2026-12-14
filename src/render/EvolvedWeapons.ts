import * as T from 'three';
import { FORMS, type Form } from '../game/roguelike/evolutions';
import { batch, box, ring, rod } from './meshParts';
import type { GunModel } from './weapons';

/** Silhouettes in grip space, independent of the artist's socket rotation.
 * Build alongside the base prop so preparation sees all geometry and materials. */
export function evolvedWeapons(gun: GunModel) {
  const muzzle = gun.slide.worldToLocal(gun.muzzle.getWorldPosition(new T.Vector3()));
  const trim = new T.MeshStandardMaterial({ color: 0x606a76, roughness: 0.36, metalness: 0.68 });
  trim.userData.actorMaterial = true;
  const forms = new Map<Form, T.Group>();
  for (const [owner, [name]] of Object.entries(FORMS[gun.id])) {
    const g = new T.Group();
    g.name = 'form-' + name;
    const tint = owner === 'arc' ? 0xb375ff : owner === 'cryo' ? 0x53dfff : owner === 'pyro' ? 0xff6019 : 0xffbc41;
    const emitter = new T.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 2 });
    emitter.userData.actorMaterial = true;
    const length = gun.id === 'pistol' ? 0.32 : gun.id === 'rocket' ? 0.62 : 0.5;
    const radius = gun.id === 'rocket' ? 0.21 : gun.id === 'pistol' ? 0.092 : 0.15;
    if (owner === 'cryo') {
      const spread = name === 'Hail' ? 0.22 : name === 'Prism' ? 0.18 : 0.105;
      for (const sign of [-1, 1]) {
        const base = new T.Vector3(sign * 0.075, 0, -length);
        const point = new T.Vector3(sign * spread, 0.035, 0.075);
        rod(g, base, point, 0.074, 0.006, emitter);
        box(g, sign * 0.096, 0.02, -length * 0.58, 0.07, 0.155, length * 0.52, trim, 0.012).rotation.y = sign * 0.21;
      }
      if (name === 'Sleet' || name === 'Prism') box(g, 0, 0.12, -0.22, 0.056, 0.06, 0.42, emitter, 0.01);
    } else if (owner === 'arc') {
      if (name === 'Halo') for (const z of [-0.26, -0.09, 0.04]) ring(g, 0, 0, z, radius + 0.025, 0.024, emitter);
      else
        for (const sign of [-1, 1]) {
          const x = sign * (name === 'Fork' ? 0.17 : 0.112);
          box(g, x, 0, -0.17, 0.085, 0.12, length, trim, 0.015);
          box(g, x, 0.07, -0.12, 0.054, 0.032, length + 0.095, emitter, 0.009);
        }
      ring(g, 0, 0, -length * 0.72, radius + 0.012, 0.045, trim);
    } else if (owner === 'breacher') {
      if (name === 'Gravity') {
        ring(g, 0, 0, -0.12, 0.234, 0.062, trim);
        ring(g, 0, 0, -0.05, 0.227, 0.028, emitter);
      } else
        for (const sign of [-1, 1]) {
          box(g, sign * radius, 0, -0.19, 0.114, 0.21, length, trim, 0.018);
          for (let i = 0; i < 3; i++)
            box(g, sign * radius, 0.11, -0.04 - 0.134 * i, 0.088, 0.024, 0.054, emitter, 0.006);
        }
    } else {
      const n = name === 'Daybreak' ? 6 : name === 'Fuse' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n;
        const x = Math.cos(a),
          y = Math.sin(a);
        rod(
          g,
          new T.Vector3(x * 0.055, y * 0.055, -length),
          new T.Vector3(x * (radius + 0.052), y * (radius + 0.052), -0.055),
          0.038,
          0.059,
          trim,
        );
      }
      for (const z of [-0.16, -0.05]) ring(g, 0, 0, z, radius + 0.035, 0.033, emitter);
    }
    batch(g);
    g.position.copy(muzzle);
    g.visible = false;
    gun.slide.add(g);
    forms.set(name, g);
  }
  let active: T.Group | undefined;
  return (name?: Form) => {
    const next = name && forms.get(name);
    if (next === active) return;
    if (active) active.visible = false;
    if (next) next.visible = true;
    active = next;
  };
}
