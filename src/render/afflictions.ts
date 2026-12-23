import * as T from 'three';
import type { AttackEffectOptions } from './AttackEffects';
import type { VfxEngine } from './vfx/core/VfxEngine';
import { ParticleKind } from './vfx/core/VfxParticlePool';
import { StampKind, StampOrient } from './vfx/core/VfxStampPool';
import { DECK_Y_BURST, hash1 } from './vfx/core/VfxMotion';

export type AfflictionStatus = { chilled: boolean; burning: boolean; poisoned?: boolean; chillStacks?: number; frozen?: boolean; shocked?: boolean };
export const NO_AFFLICTION: AfflictionStatus = { chilled: false, burning: false, poisoned: false, frozen: false, chillStacks: 0 };
type Attachment = { status: AfflictionStatus; span: number; height: number; phase: number };
let serial = 0;

/** Actor-local state only. GPU resources belong to the renderer, not pooled actors. */
export function afflictionEffects(root: T.Group, span: number, height: number) {
  const data: Attachment = { status: NO_AFFLICTION, span, height, phase: serial++ * .713 };
  root.userData.affliction = data;
  const frost = { value: 0 };
  root.traverse(o => {
    if (o instanceof T.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m instanceof T.MeshStandardMaterial) {
      if (m.defines?.BROOD_PLANES || m.defines?.BRUTE_PLANES) continue;
      const previous = m.onBeforeCompile, previousKey = m.customProgramCacheKey();
      m.onBeforeCompile = (shader, renderer) => {
        previous.call(m, shader, renderer);
        shader.uniforms.statusFrost = frost;
        shader.vertexShader = 'varying vec3 statusPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstatusPosition = position;');
        shader.fragmentShader = 'uniform float statusFrost; varying vec3 statusPosition;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    // Chilled palettes retain hue and categorical ink. Ice gathers at the feet;
    // upper anatomy receives only a restrained cool cast, never a pale cap.
    float frostAmount=.12*statusFrost;
    float frostLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    vec3 glaze=mix(diffuseColor.rgb,vec3(frostLuma),frostAmount)*mix(vec3(1.0),vec3(.70,1.0,1.18),statusFrost);
    float frostLower=${shader.vertexShader.includes('varying float vActorRegion;') ? 'step(4.5,vActorRegion)*step(vActorRegion,5.5)' : '0.0'};
    diffuseColor.rgb=mix(glaze,glaze*vec3(.76,1.04,1.16),frostLower*statusFrost*.24);
   `).replace('#include <opaque_fragment>', `
    float frostEdge=pow(1.0-clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),5.0);
    #ifdef HAS_CREATURE_LANTERN
    vec3 icyShell=max(outgoingLight-lanternEmission,vec3(0.));
    float iceValue=dot(icyShell,vec3(.2126,.7152,.0722));
    outgoingLight=lanternEmission+mix(icyShell,iceValue*vec3(.56,1.09,1.36),statusFrost*.52);
    #endif
    if(statusFrost>.001){
      vec3 nIce=normalize(normal);
      float up=dot(nIce,viewMatrix[1].xyz);
      float lit=dot(nIce,mat3(viewMatrix)*vec3(-.64,.72,-.27));
      float plate=smoothstep(.15,.96,up);
      float facets=smoothstep(.48,.98,lit);
      float value=dot(outgoingLight,vec3(.2126,.7152,.0722));
      float cavity=smoothstep(.012,.19,value);
      float frost=statusFrost*statusFrost;
      float glazeLight=(.15+.61*plate+.36*facets)*(.26+.74*cavity);
      vec3 ice=mix(vec3(.045,.15,.23),vec3(.48,.82,.97),glazeLight);
      outgoingLight*=1.-.30*(1.-plate)*statusFrost;
      outgoingLight=mix(outgoingLight,ice,frost*(.18+.48*plate));
      float sheen=smoothstep(.68,.96,lit)*plate;
      outgoingLight+=vec3(.31,.67,.91)*frost*(.32*sheen+.41*frostEdge);
    }
    #ifdef BRUTE_PLANES
    if(statusFrost>.01 && bruteBody){
      vec3 ice=band==1 ? vec3(.25,.43,.54) : vec3(.028,.074,.12);
      outgoingLight=mix(outgoingLight,ice+vec3(.09,.15,.17)*frostEdge,statusFrost);
    }
    #endif
    #ifdef BROOD_PLANES
    if(broodMark && statusFrost>.01){
      outgoingLight=lanternEmission*mix(vec3(1.),vec3(.74,.82,.91),statusFrost);
    }
    #endif
    #include <opaque_fragment>
   `);
      };
      m.customProgramCacheKey = () => previousKey + ':actor-frost-v8';
      m.needsUpdate = true;
    }
  });
  return {
    set(status: AfflictionStatus) {
      data.status = status;
      frost.value = status.frozen ? 1 : status.chilled ? Math.min(3, Math.max(1, status.chillStacks ?? 1)) * .29 : 0;
    },
    animate(_time: number) {},
    reset(frozenBody = false) {
      data.status = NO_AFFLICTION;
      frost.value = frozenBody ? 1 : 0;
    },
  };
}

/**
 * Lightweight zero-texture affliction cue emitter routed through the shared `VfxEngine`.
 * Eliminates all legacy Flame02 / WispySmoke02 / octahedron / sphere / ember sprite pools.
 */
export class AfflictionBatches {
  readonly root = new T.Group();
  private vfx?: VfxEngine;
  private options: AttackEffectOptions = {};
  private readonly pos = new T.Vector3();
  private lastEmitTime = -1;
  private fireCount = 0;
  private poisonCount = 0;
  private iceCount = 0;
  private seed = 1;

  constructor(_loader?: T.TextureLoader, private capacity = 128) {
    this.root.name = 'shared-affliction-batches';
  }

  setVfxEngine(vfx: VfxEngine): void {
    this.vfx = vfx;
  }

  setOptions(options: AttackEffectOptions): void {
    this.options = { ...this.options, ...options };
  }

  update(roots: Iterable<T.Object3D>, _camera: T.Camera, time: number, abilityOwners?: { has(root: T.Object3D): boolean }): void {
    this.fireCount = 0;
    this.poisonCount = 0;
    this.iceCount = 0;
    const vfx = this.vfx;
    if (!vfx) return;
    // Rate-limit periodic ambient status ticks cleanly (deterministic, no wall clock)
    if (this.lastEmitTime >= 0 && time - this.lastEmitTime < 0.095) return;
    this.lastEmitTime = time;

    const low = this.options.tier === 'low';
    const maxActors = low ? Math.min(24, this.capacity) : this.capacity;
    let actors = 0;

    for (const root of roots) {
      const d = root.userData.affliction as Attachment | undefined;
      if (!d || !root.visible) continue;
      const s = d.status;
      if (!(s.burning || s.poisoned || s.chilled || s.frozen || s.shocked)) continue;
      if (actors++ >= maxActors) break;

      root.getWorldPosition(this.pos);
      const { x, y, z } = this.pos;
      const r = d.span * 0.28;
      const h = d.height;
      const ang = hash1(this.seed++ + time) * Math.PI * 2;

      if (s.burning && !abilityOwners?.has(root)) {
        this.fireCount++;
        vfx.particles.spawn({
          kind: ParticleKind.Ember,
          palette: 'pyro',
          x: x + Math.cos(ang) * r,
          y: y + h * 0.52,
          z: z + Math.sin(ang) * r,
          vx: Math.cos(ang) * 0.45,
          vy: 1.65 + hash1(this.seed++) * 0.8,
          vz: Math.sin(ang) * 0.45,
          size: 0.09,
          life: 0.26,
          drag: 1.6,
        });
      }
      if (s.poisoned) {
        this.poisonCount++;
        vfx.particles.spawn({
          kind: ParticleKind.AcidDrop,
          palette: 'hostileAcid',
          x: x + Math.cos(ang) * r,
          y: y + h * 0.65,
          z: z + Math.sin(ang) * r,
          vx: Math.cos(ang) * 0.35,
          vy: -0.25,
          vz: Math.sin(ang) * 0.35,
          size: 0.085,
          life: 0.34,
          gravity: 4.5,
        });
      }
      if ((s.frozen || s.chilled) && !abilityOwners?.has(root)) {
        this.iceCount++;
        if (s.frozen) {
          vfx.stamps.spawn({
            kind: StampKind.FrostHex,
            palette: 'cryo',
            x, y: DECK_Y_BURST, z,
            scale0: r * 2.2,
            scale1: r * 2.25,
            life: 0.18,
            orient: StampOrient.Deck,
            erodeStart: 0.65,
            inkWidth: 0.068,
          });
        }
        vfx.particles.spawn({
          kind: ParticleKind.StarGlint,
          palette: 'cryo',
          x: x + Math.cos(ang) * r,
          y: y + h * (s.frozen ? 0.62 : 0.38),
          z: z + Math.sin(ang) * r,
          vx: Math.cos(ang) * 0.22,
          vy: 0.45,
          vz: Math.sin(ang) * 0.22,
          size: s.frozen ? 0.13 : 0.095,
          life: 0.22,
          hdr: 1.25,
        });
      }
      if (s.shocked) {
        if (hash1(this.seed++) > 0.62) {
          vfx.stamps.spawn({
            kind: StampKind.ElectricBurst,
            palette: 'arc',
            x: x + Math.cos(ang) * r * 0.8,
            y: y + h * 0.56,
            z: z + Math.sin(ang) * r * 0.8,
            scale0: 0.28, scale1: 0.52,
            life: 0.11, erodeStart: 0.35, inkWidth: 0.08,
          });
        } else {
          vfx.particles.spawn({
            kind: ParticleKind.Spark,
            palette: 'arc',
            x: x + Math.cos(ang) * r * 1.05,
            y: y + h * 0.58,
            z: z + Math.sin(ang) * r * 1.05,
            vx: (hash1(this.seed++) - 0.5) * 3.8,
            vy: (hash1(this.seed++) - 0.2) * 2.2,
            vz: (hash1(this.seed++) - 0.5) * 3.8,
            size: 0.072,
            life: 0.12,
            stretch: 2.6,
          });
        }
      }
    }
  }

  get counts() {
    return { fire: this.fireCount, poison: this.poisonCount, ice: this.iceCount, drops: 0, embers: this.fireCount };
  }

  clear(): void {
    this.lastEmitTime = -1;
    this.fireCount = this.poisonCount = this.iceCount = 0;
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }
}
