import type { Form } from '../../game/roguelike/evolutions';
import { Color, MathUtils } from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
import type { Signature, SignatureSink } from '../../game/roguelike/EvolutionRuntime';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE } from './BoonPalette';
import type { BoonMeshPool } from './BoonMeshPool';
import type { BoonFeedback } from './BoonVisuals';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import { ShellMode } from './VolumetricVfxShaders';
import type { HeroCelSink } from './heroCelFx';
import {
  spawnArcCelBolt,
  spawnArcCelBurst,
  spawnCryoCelBurst,
  spawnLogisticsCelBurst,
  spawnOrdnanceCelBurst,
  spawnPyroCelBurst,
  spawnPyroCelPillar,
  spawnPyroCelSteamBurst,
} from './divisionCelFx';
import {
  drawCryoLiveSignature,
  drawCryoMuzzle,
  drawCryoStroke,
  spawnTimeDebtEntry,
} from './cryoFx';
import {
  drawPyroEvolvedMuzzle,
  drawPyroEvolutionLive,
  drawPyroEvolutionStroke,
  type PyroDrawContext,
} from './pyroFx';
import {
  drawArcEvolutionStroke,
  drawArcLiveSignature,
  drawArcMuzzle,
  type ArcDrawContext,
} from './arcFx';
import {
  drawOrdnanceLiveSignature,
  drawOrdnanceMuzzle,
  drawOrdnanceStroke,
  type OrdnanceDrawContext,
} from './ordnanceFx';

const amber = new Color(BOON_PALETTE.pyro.primary),
  white = new Color(BOON_PALETTE.pyro.core),
  ice = new Color(BOON_PALETTE.cryo.primary),
  pale = new Color(BOON_PALETTE.cryo.core);
const arc = new Color(BOON_PALETTE.arc.primary),
  hot = new Color(BOON_PALETTE.pyro.primary),
  plasma = new Color(BOON_PALETTE.arc.rim),
  emerald = new Color(BOON_PALETTE.logistics.primary);
const tau = 2 * Math.PI;
const sides = [-1, 1] as const;
class Stroke {
  kind: Signature = 'wave';
  x = 0;
  z = 0;
  u = 0;
  v = 0;
  r = 0;
  age = 0;
  life = 0;
  meshSpawned = false;
  meta?: BoonVisualMeta;
}

/** One bounded pool for paid hits. Moving builds submit their current
 * silhouette directly into the same masked instanced pass as the other boons. */
export class EvolutionArt {
  private slots = Array.from({ length: 28 }, () => new Stroke());
  private cursor = 0;
  private readonly flare = { x: 0, y: 0, z: 0, a: 0, form: 'Rime' as Form, age: 1 };
  muzzle(x: number, y: number, z: number, a: number, form: Form) {
    const f = this.flare;
    f.x = x;
    f.y = y;
    f.z = z;
    f.a = a;
    f.form = form;
    f.age = 0;
  }
  private drawMuzzle(dt: number) {
    const f = this.flare;
    if (f.age >= 0.14) return;
    const { x, y, z, a, form } = f,
      q = this.q,
      t = f.age / 0.14;
    f.age += dt;
    if (drawCryoMuzzle(q, this.meshPool, x, y, z, a, form, t, this.low)) return;
    if (drawPyroEvolvedMuzzle(q, x, y, z, a, form, t)) return;
    if (drawArcMuzzle(q, x, y, z, a, form, t)) return;
    if (drawOrdnanceMuzzle(q, this.meshPool, x, y, z, a, form, t, this.low)) return;
    const frost = form === 'Rime' || form === 'Sleet' || form === 'Hail' || form === 'Prism';
    const spark = form === 'Circuit' || form === 'Fork' || form === 'Halo';
    const fire = form === 'Flare' || form === 'Fuse' || form === 'Daybreak';
    const color = frost ? ice : spark ? arc : fire ? hot : amber;
    const wide = form === 'Hail' || form === 'Fork' || form === 'Gravity';
    const n = wide ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const b = a + (i - (n - 1) * 0.5) * (wide ? 0.25 : 0.17),
        len = (0.76 + 0.74 * t) * (i % 2 ? 0.74 : 1);
      const u = x + len * Math.cos(b),
        v = z + len * Math.sin(b);
      q.line(x, y, z, u, y, v, spark ? 0.053 : 0.084, color, 1 - t, 1);
      if (frost && t < 0.2 && this.meshPool) {
        this.meshPool.spawn({
          kind: 'vfx_ice_shard', x: u, y, z: v,
          vx: Math.cos(b) * 5, vz: Math.sin(b) * 5,
          scale: [0.09, 0.22, 0.09], endScale: 0.35, rotY: -b, rotZ: -Math.PI / 2,
          life: 0.2, color: 0x2278bd, rimColor: 0xb8f8ff, roughness: 0.12, subsurface: 0.9, hdr: 2.1,
        });
      } else if (fire && t < 0.2 && this.meshPool && !this.low) {
        this.meshPool.spawn({
          kind: 'vfx_flame_lick', x: u, y: y - 0.06, z: v,
          scale: [0.36, 0.44, 0.36], endScale: 1.2, rotX: 0.65, rotY: Math.PI * 0.5 - b,
          life: 0.2, color: 0xe66800, rimColor: 0xffcf50, mode: ShellMode.Pyro, fresnel: 1.35, cover: 0.72, hdr: 2.25,
        });
      }
    }
    if (!fire && !frost)
      q.card(spark ? Cut.Coil : Cut.Fault, x, y, z, 0.29 + t * 0.46, 0.29 + t * 0.46, color, 1 - t, 0, t);
  }
  private time = 0;
  private low = false;
  private calm = false;
  private spare = 0;
  private debtWasLive = false;
  private debtLiveThisFrame = false;
  private readonly cryoFb = {
    flash: (x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number) =>
      this.feedback?.flash(x, y, z, color, intensity, radius, duration, priority),
    shock: (x: number, z: number, radius: number, strength: number, duration: number, heat = false) => {
      if (heat) this.feedback?.heat(x, z, radius, strength, duration);
      else this.feedback?.shockwave(x, z, radius, strength, duration);
    },
  };
  private readonly pyroCtx: PyroDrawContext;
  private readonly arcCtx: ArcDrawContext;
  private readonly ordCtx: OrdnanceDrawContext;
  constructor(
    private q: BoonBatch,
    readonly meshPool?: BoonMeshPool,
    readonly feedback?: BoonFeedback,
    readonly cel?: HeroCelSink,
  ) {
    this.pyroCtx = {
      batch: q,
      meshPool,
      cel,
      feedback: this.cryoFb,
      time: 0,
      low: false,
      calm: false,
      spawn3D: false,
    };
    this.arcCtx = {
      batch: q,
      meshPool,
      cel,
      feedback: this.cryoFb,
      time: 0,
      low: false,
      calm: false,
      spawn3D: false,
    };
    this.ordCtx = {
      batch: q,
      meshPool,
      cel,
      feedback: this.cryoFb,
      time: 0,
      low: false,
      calm: false,
      spawn3D: false,
    };
  }
  get active() {
    return this.flare.age < 0.14 || this.slots.some((s) => s.life > s.age);
  }
  clear() {
    this.flare.age = 1;
    this.debtWasLive = false;
    this.debtLiveThisFrame = false;
    for (const s of this.slots) s.life = 0;
    this.cursor = 0;
  }
  event(e: GameEffect) {
    if (!e.signature) return;
    const s = this.slots[this.cursor++ % this.slots.length];
    s.kind = e.signature;
    s.x = e.x / UNIT;
    s.z = e.y / UNIT;
    s.age = 0;
    s.life = (e.durationMs ?? 400) / 1000;
    s.u = (e.targetX ?? e.x) / UNIT;
    s.v = (e.targetY ?? e.y) / UNIT;
    s.r = (e.radius ?? 0) / UNIT;
    s.meshSpawned = false;
    s.meta = e.meta;
  }
  update(game: DepthGame | undefined, dt: number, time: number, low: boolean, calm: boolean) {
    this.time = time;
    this.low = low;
    this.calm = calm;
    this.pyroCtx.time = time;
    this.pyroCtx.low = low;
    this.pyroCtx.calm = calm;
    this.pyroCtx.spawn3D = false;
    this.arcCtx.time = time;
    this.arcCtx.low = low;
    this.arcCtx.calm = calm;
    this.arcCtx.spawn3D = false;
    this.ordCtx.time = time;
    this.ordCtx.low = low;
    this.ordCtx.calm = calm;
    this.ordCtx.spawn3D = false;
    this.spare = Math.max(0, this.q.remaining - (low ? 136 : 330));
    this.debtLiveThisFrame = false;
    this.drawMuzzle(dt);
    game?.forEachSignature(this.live);
    this.debtWasLive = this.debtLiveThisFrame;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[(this.cursor + this.slots.length - 1 - i) % this.slots.length];
      if (s.age >= s.life) continue;
      s.age += dt;
      if (s.age < s.life && this.q.remaining > this.spare) this.draw(s);
    }
  }
  private live: SignatureSink = (kind, p, radius, left, to, meta) => {
    const x = p.x / UNIT,
      z = p.y / UNIT,
      r = radius / UNIT,
      u = (to ?? p).x / UNIT,
      v = (to ?? p).y / UNIT;
    const q = this.q,
      t = this.time,
      fade = Math.min(1, left / 210),
      phase = t * 5;
    if (drawPyroEvolutionLive(this.pyroCtx, kind, x, z, r, left, u, v, !!to, meta)) return;
    if (drawArcLiveSignature(this.arcCtx, kind, x, z, r, left, u, v, !!to, meta)) return;
    if (drawOrdnanceLiveSignature(this.ordCtx, kind, x, z, u, v, left)) return;
    switch (kind) {
      case 'wire':
        if (to) q.line(x, .44, z, u, .44, v, .062, arc, .46 * fade, .32, Cut.Discharge);
        q.deck(Cut.Coil, x, z, 0.78, arc, 0.83 * fade, phase);
        q.card(Cut.Pearl, x, 1.14, z, 0.115, 0.115, plasma, fade);
        break;
      case 'orbit':
        q.line(x, 0.4, z, u, 0.55, v, 0.053, amber, 0.67 * fade);
        q.card(Cut.Plate, u, 0.58, v, 0.51, 0.51, amber, fade, phase);
        q.card(Cut.Pearl, u, 0.58, v, 0.32, 0.32, white, fade);
        break;
      case 'phoenix': {
        const a = Math.atan2(v - z, u - x);
        for (const side of sides) {
          const b = a + side * (0.83 + Math.sin(phase * 3) * 0.14);
          q.line(x + Math.cos(b) * 1.6, 0.96, z + Math.sin(b) * 1.6, x, 0.56, z, 0.27, hot, fade, 1);
          q.line(u, 0.4, v, x + Math.cos(b), 0.8, z + Math.sin(b), 0.12, amber, fade, 1);
        }
        if (this.meshPool) {
          this.meshPool.pushImmediate({
            kind: 'vfx_molten_core', x, y: 0.78, z, scale: 0.3, rotY: Math.PI / 2 - a,
            color: 0x221610, rimColor: 0xffcf50, roughness: 0.42, metallic: 0.2, emissiveCore: 1.9, hdr: 2.35,
          });
        }
        break;
      }
      case 'turret':
        q.deck(Cut.Coil, x, z, r, arc, 0.72 * fade, phase);
        q.card(Cut.Plate, x, 0.75, z, 0.44, 0.68, arc, fade, Math.PI / 2);
        q.card(Cut.Pearl, x, 0.74, z, 0.24, 0.24, plasma, fade);
        break;
      case 'vault':
        drawCryoLiveSignature(q, this.meshPool, 'vault', x, z, radius, left, t, this.low, this.calm);
        break;
      case 'debt':
        this.debtLiveThisFrame = true;
        if (!this.debtWasLive) spawnTimeDebtEntry(q, this.meshPool, this.cryoFb, x, z, this.low);
        drawCryoLiveSignature(q, this.meshPool, 'debt', x, z, r, left, t, this.low, this.calm);
        break;
      case 'sun':
      case 'twister': {
        const sun = kind === 'sun';
        q.deck(Cut.Vortex, x, z, r, hot, (sun ? 0.48 : 0.73) * fade, phase * 1.6);
        if (sun) {
          q.card(Cut.Glow, x, 1.04, z, 1.83, 1.83, hot, 0.8 * fade);
          q.card(Cut.Pearl, x, 1.04, z, 0.66, 0.66, amber, fade);
          q.card(Cut.Shock, x, 1.04, z, 0.64, 0.64, white, fade, 0, phase);
        }
        if (this.meshPool && (sun || !this.cel)) {
          this.meshPool.pushImmediate({
            kind: sun ? 'vfx_molten_core' : 'vfx_vortex_funnel',
            x, y: sun ? 0.85 : 0.06, z,
            scale: sun ? 0.52 : [r * 0.68, 2.1, r * 0.68],
            rotY: phase * 0.7,
            color: sun ? 0x140f0c : 0xff9e1b, rimColor: 0xffd452,
            ...(sun
              ? { roughness: 0.46, metallic: 0.18, emissiveCore: 1.95, scrollSpeed: 0.45 }
              : { mode: ShellMode.Pyro, fresnel: 1.45, cover: 0.76 }),
            hdr: 2.35,
          });
        }
        if (this.cel && !sun) {
          this.cel.ribbons.arcSmear(x, 0.34, z, Math.max(0.85, r * 0.65), phase, phase + 1.55, 0.24, 0xf57c00, 0xfff6cc, 0x28170e, 0.16, 2.5, 8);
          this.cel.ribbons.arcSmear(x, 0.58, z, Math.max(0.7, r * 0.52), -phase + 1.2, -phase + 2.65, 0.18, 0xffb703, 0xfff6cc, 0x28170e, 0.16, 2.6, 8);
        }
        // Offset rising ribbons wind around an open centre.
        const n = this.low ? 4 : 8;
        for (let i = 0; i < n; i++) {
          const a = (tau * i) / n - phase,
            h = 0.5 + 0.48 * Math.sin(a + phase * 1.53);
          const d = sun ? 0.83 : r * (0.28 + 0.47 * h);
          const px = x + d * Math.cos(a),
            pz = z + d * Math.sin(a);
          q.line(
            x + Math.cos(a + 0.92) * d * 0.74,
            0.14,
            z + Math.sin(a + 0.92) * d * 0.74,
            px,
            0.47 + h,
            pz,
            0.132,
            amber,
            0.85 * fade,
            1,
          );
        }
        break;
      }
    }
  };
  private gravity({ kind, x, z, r, age, life }: Stroke, t: number) {
    const q = this.q, calm = this.calm, release = kind === 'collapse';
    const turn = calm ? 0.16 : 1;
    const spin = turn * (age * 1.65 + t ** 3 * 0.42);
    const open = MathUtils.smoothstep(age, 0, 0.075);
    const close = MathUtils.smoothstep(life - age, 0, 0.11);
    const spread = 1 - (calm ? 0.25 : 1) * (1 - t) ** 4;
    const tilt = 0.24;
    if (release) {
      // The disk pinches into one hot seam. Only the pressure wave travels out.
      const flash = (calm ? 0.35 : 1) * Math.max(0, 1 - age / 0.16) ** 2;
      q.deck(Cut.Shock, x, z, r * (0.18 + 0.94 * spread), amber, 1 - t * t, 3 * t * turn);
      q.card(Cut.Glow, x, r * 0.18, z, r * 0.51, r * 0.51, hot, flash);
      q.card(Cut.Glow, x, r * 0.18, z, r * 0.94, r * 0.1, white, flash, tilt);
    } else {
      q.deck(Cut.Infall, x, z, r, amber, (0.52 + 0.48 * open) * close, spin);
    }

    // Stagger the embers so individual heads accelerate ahead of their tails.
    const count = this.low || calm ? 6 : 16;
    for (let i = 0; i < count; i++) {
      const k = (i * 0.394 + i * i * 0.031) % 1;
      const travel = (age * 1.9 * turn + k) % 1;
      const alpha = release ? (1 - t) ** 2 : Math.sin(travel * Math.PI) * close;
      const d = r * (release ? (0.6 + 0.39 * k) * spread : 1 - 0.74 * travel ** 1.5);
      const a = i * 2.4 - (release ? 0 : travel * (2.1 + (i % 3) * 0.52));
      const tail = a + (release ? 0.06 : 0.1 + 0.16 * travel) * turn;
      const back = d * (release ? 0.65 + 0.28 * k : 1.09);
      const h = 0.1 + (release ? (1 - spread) : travel) * (0.2 + k * 0.48);
      q.line(
        x + Math.cos(tail) * back, h, z + Math.sin(tail) * back,
        x + Math.cos(a) * d, h, z + Math.sin(a) * d,
        0.038 + k * 0.044, i % 4 ? amber : white, alpha, 1,
      );
    }
    if (!release) {
      const size = r * 0.82 * (calm ? 0.92 : (0.42 + 0.58 * open) * (0.12 + 0.88 * close));
      q.card(Cut.Lens, x, r * 0.225, z, size, size * 0.5, amber, calm ? open * close : 1, tilt, spin);
    }
  }

  private draw(s: Stroke) {
    const { x, z, u, v, kind, r } = s,
      q = this.q,
      t = s.age / s.life,
      fade = 1 - t * t;
    const ease = 1 - (1 - t) ** 3,
      turn = this.calm ? 0.2 : 1,
      phase = this.time * 6;
    if (
      drawCryoStroke(
        q,
        this.meshPool,
        this.cryoFb,
        { kind, x, z, u, v, r, t, age: s.age, life: s.life, meta: s.meta },
        this.low,
        this.calm,
        !s.meshSpawned,
        this.cel,
      )
    ) {
      s.meshSpawned = true;
      return;
    }
    this.pyroCtx.spawn3D = !s.meshSpawned;
    if (drawPyroEvolutionStroke(this.pyroCtx, { kind, x, z, u, v, r, t, age: s.age, life: s.life, meta: s.meta })) {
      s.meshSpawned = true;
      return;
    }
    this.arcCtx.spawn3D = !s.meshSpawned;
    if (drawArcEvolutionStroke(this.arcCtx, { kind, x, z, u, v, r, t, age: s.age, life: s.life, meta: s.meta })) {
      s.meshSpawned = true;
      return;
    }
    this.ordCtx.spawn3D = !s.meshSpawned;
    if (drawOrdnanceStroke(this.ordCtx, { kind, x, z, u, v, r, t, age: s.age, life: s.life, meta: s.meta })) {
      s.meshSpawned = true;
      return;
    }
    if (kind === 'pulse' || kind === 'icicle' || kind === 'drive' || kind === 'rail') {
      const frost = kind === 'icicle',
        electric = kind === 'pulse' || kind === 'rail';
      const c = frost ? ice : electric ? arc : amber;
      const len = Math.hypot(u - x, v - z) || 1,
        nx = (v - z) / len,
        nz = (x - u) / len;
      const width = kind === 'rail' ? 0.23 : kind === 'drive' ? 0.18 : 0.112;
      if (electric) {
        let px = x,
          pz = z;
        const n = this.low ? 4 : 8;
        for (let i = 1; i <= n; i++) {
          const d = i / n,
            k = i === n ? 0 : Math.sin(i * 17 + x + turn * t * 7) * Math.min(0.33, len * 0.09);
          const dx = x + (u - x) * d + nx * k,
            dz = z + (v - z) * d + nz * k;
          q.line(px, .64, pz, dx, .64, dz, width, c, fade, -k, Cut.Discharge);
          px = dx;
          pz = dz;
        }
      } else q.line(x, 0.6, z, u, 0.6, v, width, c, fade, 1);
      if (kind !== 'pulse')
        for (const side of sides) {
          const spread = side * (frost ? 0.12 : 0.29 + ease * 0.24);
          q.line(
            x + nx * spread,
            0.57,
            z + nz * spread,
            u + nx * spread * 0.5,
            0.57,
            v + nz * spread * 0.5,
            kind === 'rail' ? 0.104 : 0.073,
            kind === 'rail' ? amber : c,
            0.95 * fade,
            1,
          );
        }
      if (kind === 'rail') {
        // Moving pairs of brass fins bracket the arc along the dash axis.
        // Keep both the central bolt and the approach to each target open.
        const n = Math.min(this.low ? 3 : 6, Math.floor(len / 1.15));
        for (let i = 0; i < n; i++) {
          const d = (i + 0.35 + (this.calm ? 0.28 : t * 0.65)) / n;
          const px = x + (u - x) * d,
            pz = z + (v - z) * d;
          for (const side of sides) {
            const wing = side * (0.57 + 0.34 * ease);
            q.line(
              px + nx * wing + nz * 0.41,
              0.56,
              pz + nz * wing - nx * 0.41,
              px + nx * wing * 0.52,
              0.56,
              pz + nz * wing * 0.52,
              0.12,
              amber,
              fade,
              1,
            );
          }
        }
      }
      if (frost && !s.meshSpawned && this.meshPool) {
        this.meshPool.spawn({
          kind: 'vfx_crystal_obelisk', x: u, y: 0.02, z: v,
          scale: [0.16, 0.62, 0.16], endScale: 1.05, rotY: Math.atan2(z - v, x - u),
          life: 0.36, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, hdr: 2.2,
        });
      } else if (!frost) q.deck(electric ? Cut.Coil : Cut.Fault, u, v, 0.53 + ease * 0.78, c, fade, phase);
      q.card(Cut.Glow, u, 0.62, v, 0.91, 0.91, c, 0.67 * fade);
      return;
    }
    if (kind === 'well' || kind === 'collapse') {
      if (!s.meshSpawned && this.cel) {
        if (kind === 'collapse') spawnOrdnanceCelBurst(this.cel, x, z, Math.max(2.0, r), x + z, 2, 0.95);
        else spawnArcCelBurst(this.cel, x, z, Math.max(1.8, r * 0.72), x + z, 2, 0.85);
        s.meshSpawned = true;
      }
      this.gravity(s, t);
      return;
    }
    if (kind === 'meteor' || kind === 'thunder') {
      const bolt = kind === 'thunder',
        c = bolt ? arc : hot,
        h = bolt ? 6 : 5 * (1 - t * t);
      if (!s.meshSpawned && this.cel) {
        if (bolt) {
          spawnArcCelBolt(this.cel, x + 0.65, h + 1.6, z + 0.23, x, 0.24, z, x * 3 + z, 0.44, 0.36, 2, false);
          spawnArcCelBurst(this.cel, x, z, Math.max(1.8, r), x + z, 2, 0.95);
        } else {
          spawnPyroCelPillar(this.cel, x, z, Math.max(1.8, r), 3.6, x + z, 3);
        }
        s.meshSpawned = true;
      }
      q.deck(bolt ? Cut.Coil : Cut.Vortex, x, z, r, c, 0.74 * (bolt ? fade : 1), phase);
      if (bolt) q.line(x + .65, h + 1.6, z + .23, x, .24, z, .26, c, fade, -.68, Cut.Discharge);
      else q.line(x + .65, h + 1.6, z + .23, x, .24 + h, z, .26, c, fade, 1);
      if (bolt) q.card(Cut.Glow, x, 0.44, z, 0.67, 1.22, c, fade, 0, phase);
      else if (this.meshPool) {
        this.meshPool.pushImmediate({
          kind: 'vfx_molten_core', x, y: h, z, scale: 0.42, rotY: phase,
          color: 0x221610, rimColor: 0xffa81f, roughness: 0.46, metallic: 0.2, emissiveCore: 1.9, hdr: 2.35,
        });
      }
      return;
    }
    if (kind === 'echo' || kind === 'fuse') {
      const echo = kind === 'echo',
        c = echo ? plasma : hot;
      if (!s.meshSpawned && this.cel) {
        if (echo) spawnArcCelBurst(this.cel, x, z, Math.max(1.4, r), x + z, 1, 0.8);
        else spawnPyroCelBurst(this.cel, x, z, Math.max(1.4, r), x + z, 1, true, 0.85);
        s.meshSpawned = true;
      }
      q.deck(Cut.Coil, x, z, r * (1 - 0.43 * t), c, 0.89, phase);
      if (echo) {
        q.card(Cut.Glow, x, 0.98, z, 1.25, 1.6, arc, 0.62 * fade);
      } else if (this.meshPool) {
        this.meshPool.pushImmediate({
          kind: 'vfx_molten_core', x, y: 0.48, z, scale: 0.28, rotY: phase,
          color: 0x221610, rimColor: 0xffcf50, roughness: 0.44, metallic: 0.2, emissiveCore: 1.95, hdr: 2.3,
        });
      }
      return;
    }
    const burst = kind === 'fracture';
    const frost = burst || kind === 'wave' || kind === 'steam',
      fire = kind === 'fire' || kind === 'steam',
      shock = kind === 'halo';
    if (!s.meshSpawned && this.cel) {
      if (kind === 'steam') spawnPyroCelSteamBurst(this.cel, x, z, Math.max(1.8, r), x + z, 1.0);
      else if (frost) spawnCryoCelBurst(this.cel, x, z, Math.max(1.6, r), x + z, 2, true, 0.92);
      else if (fire) spawnPyroCelBurst(this.cel, x, z, Math.max(1.8, r), x + z, 2, true, 0.95);
      else if (shock) spawnArcCelBurst(this.cel, x, z, Math.max(2.0, r), x + z, 2, 0.92);
      else if (kind === 'paid') spawnLogisticsCelBurst(this.cel, x, z, Math.max(1.5, r), x + z, { step: 2 });
      else spawnOrdnanceCelBurst(this.cel, x, z, Math.max(1.8, r), x + z, 2, 0.9);
      s.meshSpawned = true;
    }
    const color = frost ? ice : fire ? hot : shock ? arc : kind === 'paid' ? emerald : amber;
    const d = r * (burst ? 0.54 + 0.46 * ease : frost ? t : ease);
    q.deck(
      frost ? Cut.Glacier : fire ? Cut.Vortex : shock ? Cut.Coil : Cut.Fault,
      x,
      z,
      d * 1.13,
      color,
      0.9 * fade,
      phase,
    );
    q.deck(Cut.Shock, x, z, d * 1.2, frost ? pale : shock ? plasma : white, 0.78 * fade, phase);
    if (!s.meshSpawned && this.meshPool && (frost || fire)) {
      this.meshPool.spawn({
        kind: fire ? 'vfx_flame_funnel' : 'vfx_crystal_cluster',
        x, y: 0.04, z,
        scale: fire ? [Math.min(1.1, r * 0.36), Math.min(1.9, r * 0.72), Math.min(1.1, r * 0.36)] : [1.0, 1.35, 1.0],
        endScale: fire ? 1.2 : 1.06,
        life: 0.48,
        color: fire ? 0xff9e1b : 0x165e9c,
        rimColor: fire ? 0xffd452 : 0x7ef2ff,
        ...(fire
          ? { mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.78, noiseScale: 2.1, dispAmp: 0.1 }
          : { roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.85, fresnel: 2.4, rimStrength: 0.95 }),
        hdr: 2.3,
        curve: fire ? 'burst' : 'hold',
      });
    }
    const n = this.low ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n + turn * t * (fire ? 0.67 : 0.09),
        dx = Math.cos(a),
        dz = Math.sin(a);
      const px = x + dx * d,
        pz = z + dz * d,
        scale = 0.65 + 0.35 * Math.cos(21 * i);
      const h = (this.calm ? 0.24 : Math.sin(Math.PI * t)) * scale;
      if (burst) q.line(x + dx * d * 0.63, 0.25, z + dz * d * 0.63, px, 0.17 + h * 1.32, pz, 0.091, pale, fade, 1);
      if (!frost && !fire) q.line(x + dx * d * 0.62, 0.08, z + dz * d * 0.62, px, 0.12 + h * 0.4, pz, 0.15, color, fade, 1);
    }
  }
}
