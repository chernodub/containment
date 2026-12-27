import * as T from 'three';

type Guide = { chain: T.Bone[]; local: T.Vector3; pad: number };
type Pivot = {
  joint: T.Bone;
  chain: T.Object3D[];
  guides: Guide[];
  original: T.Quaternion;
  adjusted: boolean;
  plant: number;
};

const up = new T.Vector3(), v = new T.Vector3(), axis = new T.Vector3();
const inverse = new T.Quaternion(), turn = new T.Quaternion();

/** Contact guides are baked in the tip bone's local space. The swing
 * stays on its authored arc until the cutting edge actually hits the
 * actor-local floor. Keep the leg or wrist at full length and rotate only
 * its last joint, leaving body height, strike timing and root travel alone. */
export function broodGround(root: T.Object3D, skin: T.SkinnedMesh) {
  const pivots: Pivot[] = [];
  for (const bone of skin.skeleton.bones) {
    const contact = bone.userData.deckContact;
    if (!contact) continue;
    // Resolve from the tip back to the articulation once. The longer
    // serial pads roll as one piece at the shin during a gait transition.
    const chain: T.Bone[] = [];
    let joint: T.Object3D | null = bone;
    const depth = contact.depth ?? (contact.parent ? 1 : 0);
    for (let i = 0; i < depth && joint instanceof T.Bone; i++) {
      chain.push(joint);
      joint = joint.parent;
    }
    if (!(joint instanceof T.Bone)) continue;
    let pivot = pivots.find(p => p.joint === joint);
    if (!pivot) {
      const chain: T.Object3D[] = [];
      for (let node = joint.parent; node && node !== root; node = node.parent) chain.push(node);
      pivot = {joint, chain: chain.reverse(), guides: [], original: new T.Quaternion(), adjusted: false, plant: contact.plant ?? 0};
      pivots.push(pivot);
    }
    for (const xyz of contact.local) {
      pivot.guides.push({chain, local: new T.Vector3().fromArray(xyz), pad: xyz[3] ?? 0});
    }
  }
  if (!pivots.length) return;
  // The elbow seats the wrist before that wrist can roll the blade.
  pivots.sort((a, b) => a.chain.length - b.chain.length);
  return {
    release() {
      for (const p of pivots) {
        if (!p.adjusted) continue;
        p.joint.quaternion.copy(p.original);
        p.joint.updateMatrix();
        p.adjusted = false;
      }
    },
    apply(stance: 'walk' | 'flight' | 'ranked' = 'walk') {
      for (const p of pivots) {
        if (p.plant && stance === 'ranked') continue;
        // Pull the deck plane down the chain. This needs only the live
        // pose, including manually composed locals, with no hierarchy
        // update, skin scan or assumptions about scale or stage placement.
        let height = 0;
        up.set(0, 1, 0);
        for (const node of p.chain) {
          height += up.dot(node.position);
          up.applyQuaternion(inverse.copy(node.quaternion).conjugate()).multiply(node.scale);
        }
        const {joint} = p;
        height += up.dot(joint.position);
        const scale = up.length();
        if (scale < 1e-7) continue;
        up.multiplyScalar(1 / scale);
        const floor = -height / scale;
        // A heavy forearm bears weight only near the floor. Ease the
        // heel into its stance and keep the original height on the swing.
        // A rolling pad can touch on opposite corners. After the first
        // contact, check the other points in the corrected frame. Only
        // the first pass may lower a heel towards the deck.
        for (let pass = 0; pass < 3; pass++) {
          let pitch = 0;
          for (const {chain, local, pad} of p.guides) {
            v.copy(local);
            for (let i = 0; i < chain.length; i++) {
              const child = chain[i];
              v.multiply(child.scale).applyQuaternion(child.quaternion).add(child.position);
            }
            v.multiply(joint.scale).applyQuaternion(joint.quaternion);
            const level = up.dot(v);
            const gap = level - (floor + pad);
            const heel = pass === 0 && stance === 'walk' && p.plant > 0 && local === p.guides[0].local;
            if (gap >= 0 && ((!heel && pitch >= 0) || gap >= 2 * p.plant)) continue;
            const length = v.length();
            if (length < 1e-6) continue;
            // A short inner hook can require more rotation than a long
            // point even when the latter penetrates farther.
            let lift = Math.asin(T.MathUtils.clamp((floor + pad) / length, -1, 1))
              - Math.asin(T.MathUtils.clamp(level / length, -1, 1));
            if (heel && lift < 0)
              lift = Math.max(-.12, lift) * (1 - T.MathUtils.smoothstep(gap, p.plant, 2 * p.plant));
            if (heel || lift > pitch) {
              pitch = lift;
              axis.copy(v);
            }
          }
          if (Math.abs(pitch) < .00001) break;
          axis.cross(up);
          if (axis.lengthSq() < 1e-12) break;
          if (!pass) p.original.copy(joint.quaternion);
          p.adjusted = true;
          joint.quaternion.premultiply(turn.setFromAxisAngle(axis.normalize(), Math.min(1.17, pitch)));
          if (p.guides.length === 1) break;
        }
        if (p.adjusted) joint.updateMatrix();
      }
    },
  };
}
