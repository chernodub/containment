import {isBroodSpecies, SPECIES_RIG} from '../../game/enemies/species';
import * as T from 'three';

const CORE: Record<string, readonly string[]> = {
  marine:['hips','spine','ribs','head'], crawler:['chest'],
  stalker:['torso','chest','neck_lo','head'], spitter:['bum','spine2','head'],
  carrier:['body','body001','body002','head'], brute:['chest','tail','neck','head'],
};

/** Same anatomical owners drive rigid frost pieces and ordinary ragdoll bodies. */
export function isAnatomicalBone(name: string, family: string) {
  if (family === 'viper') return /^(vertebra|girdle|chord|nape|headCrest|coil|whip|rattle)$/.test(name);
  if (isBroodSpecies(family)) family = SPECIES_RIG[family];
  const n = name.replaceAll('.', '');
  if (CORE[family]?.includes(n)) return true;
  if (family === 'marine') return /^(upper_arm|forearm|thigh|shin|ankle|foot)[RL]$/.test(n);
  if (family === 'crawler') return /^leg\d_(upper|lower)$/.test(n);
  if (family === 'stalker') return /^(leg_(back|front)_(up|mid)|arm_(up|mid))[LR]$/.test(n);
  if (family === 'spitter') return /^(leg_[bm]1?|hand1?)[LR]$/.test(n);
  if (family === 'carrier') return /^(leg_(front|middle|back)(001)?|upper_arm(001)?)[LR]$/.test(n);
  return /^(leg(back|front)|foot(back|front)|shoulder|forearm)[rl]$/.test(n);
}

type SkinVariant = {mesh: T.SkinnedMesh; original: T.BufferGeometry; frost: T.BufferGeometry};

/**
 * Prepared rigid triangle islands, still in the original single skinned draw.
 * Each triangle follows one anatomical part. Frost can separate these parts
 * without rubber bridges between the corpse pieces. Source buffers are read-only.
 */
export class AnatomicalFrost {
  private readonly variants: SkinVariant[] = [];

  constructor(root: T.Object3D, family: string) {
    root.traverse(object => {
      if (!(object instanceof T.SkinnedMesh)) return;
      const mesh = object, original = mesh.geometry;
      const indices = original.getAttribute('skinIndex'), weights = original.getAttribute('skinWeight');
      if (!indices || !weights) return;
      const skeleton = mesh.skeleton.bones;
      const fallback = Math.max(0, skeleton.findIndex(bone => isAnatomicalBone(bone.name, family)));
      const owners = skeleton.map(bone => {
        let owner: T.Object3D | null = bone;
        while (owner && !isAnatomicalBone(owner.name, family)) owner = owner.parent;
        const index = skeleton.indexOf(owner as T.Bone);
        return index >= 0 ? index : fallback;
      });
      const scores = new Float32Array(skeleton.length);
      // A triangle belongs to exactly one rigid island. Only split a vertex
      // when a neighbouring triangle needs a different owner. Keep corner
      // order identical so a missing plate stays missing across the swap.
      const corners = original.index?.count ?? indices.count;
      const first = new Int32Array(indices.count).fill(-1);
      const next = new Int32Array(corners);
      const vertices = new Uint32Array(corners);
      const triangles = new Uint32Array(corners);
      const rigid = new Uint16Array(corners);
      let count = 0;
      for (let at = 0; at < corners; at += 3) {
        scores.fill(0);
        let owner = fallback, best = -1;
        for (let corner = at; corner < at + 3; corner++) {
          const v = original.index?.getX(corner) ?? corner;
          for (let lane = 0; lane < 4; lane++) {
            const bone = owners[indices.getComponent(v, lane)];
            scores[bone] += weights.getComponent(v, lane);
            if (scores[bone] > best) {best = scores[bone]; owner = bone;}
          }
        }
        for (let corner = at; corner < at + 3; corner++) {
          const v = original.index?.getX(corner) ?? corner;
          let slot = first[v];
          while (slot >= 0 && rigid[slot] !== owner) slot = next[slot];
          if (slot < 0) {
            slot = count++;
            vertices[slot] = v;
            rigid[slot] = owner;
            next[slot] = first[v];
            first[v] = slot;
          }
          triangles[corner] = slot;
        }
      }
      // Gather the compact stream through Three's own attribute copier.
      // This temporary view never enters a scene or owns source buffers.
      const view = new T.BufferGeometry();
      view.attributes = original.attributes;
      view.morphAttributes = original.morphAttributes;
      view.morphTargetsRelative = original.morphTargetsRelative;
      view.groups = original.groups;
      view.setIndex(new T.BufferAttribute(vertices.subarray(0, count), 1));
      const frost = view.toNonIndexed();
      frost.setIndex(new T.BufferAttribute(count < 65535 ? new Uint16Array(triangles) : triangles, 1));
      const joints = frost.getAttribute('skinIndex'), weight = frost.getAttribute('skinWeight');
      for (let slot = 0; slot < count; slot++) {
        joints.setXYZW(slot, rigid[slot], 0, 0, 0);
        weight.setXYZW(slot, 1, 0, 0, 0);
      }
      frost.userData.sharedAsset = false;
      frost.name = `${original.name || mesh.name}-anatomical-frost`;
      // Inactive geometry remains lifecycle-owned without creating another
      // drawable or retaining a second skeleton/material/program variant.
      (mesh.userData.geometryVariants ??= []).push(frost);
      this.variants.push({mesh, original, frost});
    });
  }

  use() {for (const variant of this.variants) variant.mesh.geometry = variant.frost;}
  reset() {for (const variant of this.variants) variant.mesh.geometry = variant.original;}
}
