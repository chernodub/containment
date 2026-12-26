import * as T from 'three';
import { hash1 } from '../vfx/core/VfxMotion';
import { worldMarkerMaterial } from './MarkerArt';

type Ramp = readonly [haze: number, body: number, light: number];
type Knot = readonly [x: number, height: number, z: number, width: number];
type Section = { x: number; y: number; z: number; phase: number; flow: number; flex: number };
export const MINT: Ramp = [0x037372, 0x36edc5, 0xe6fff8];
export const FROST: Ramp = [0x185397, 0x59d7fb, 0xe4fdff];
export const EMBER: Ramp = [0xad3f0b, 0xff9b1a, 0xfff5cc];
const EDGE = [-.68, -.32, -.148, -.031, .105, .29, .59];
const ALPHA = [0, .39, .87, .97, .8, .36, 0];
const TONE = [0, 0, 1, 2, 1, 1, 0];

/**
 * A painted ribbon in world space. A dark, diffuse heel rolls up into a
 * narrow broken lip of light, then frays out on the opposite edge. The
 * sections flex about their authored spine so the roots stay on the deck.
 */
export class StationWisps {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly sections: Section[] = [];
  private previousTime = -1;
  readonly mesh = new T.Mesh(new T.BufferGeometry(), worldMarkerMaterial());

  constructor(private seed: number, private readonly lane = false) {}

  curl(knots: readonly Knot[], ramp: Ramp, opacity: number, flex: number, steps = 18) {
    const curve = new T.CatmullRomCurve3(knots.map(([x, y, z]) => new T.Vector3(x, y, z)), false, 'catmullrom', .39);
    const p = new T.Vector3(), tangent = new T.Vector3(), cross = new T.Vector3(), last = new T.Vector3();
    const color = new T.Color();
    const phase = hash1(this.seed++) * Math.PI * 2, flow = 2.4 + hash1(this.seed++) * 2.9;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      curve.getPoint(t, p);
      curve.getTangent(t, tangent);
      // Stay against the floor on flat strokes. Lift the edge where the
      // current leaves the deck, including on nearly vertical tongues.
      const rise = T.MathUtils.smoothstep(p.y, .025, .24);
      cross.set(.58 * rise * tangent.y - tangent.z, -.58 * rise * tangent.x, tangent.x);
      if (cross.lengthSq() < 1e-6) cross.copy(last);
      if (cross.dot(last) < 0) cross.negate();
      last.copy(cross.normalize());
      const q = t * (knots.length - 1), k = Math.min(knots.length - 2, Math.floor(q));
      const pressure = T.MathUtils.lerp(knots[k][3], knots[k + 1][3], q - k);
      const broken = hash1(this.seed++), bristle = hash1(this.seed++);
      const width = pressure * (.57 + .74 * broken + .23 * Math.sin(phase + 15 * t));
      const alpha = opacity * (.59 + .41 * bristle) * Math.min(1, t * 7, (1 - t) * 9);
      const base = this.positions.length / 3;
      this.sections.push({x:p.x, y:p.y, z:p.z, phase:phase - t * 7, flow, flex:flex * Math.sin(Math.PI * t)});
      for (let j = 0; j < EDGE.length; j++) {
        const across = width * (EDGE[j] + .09 * (bristle - .5));
        this.positions.push(p.x + across * cross.x, Math.max(0, p.y + across * cross.y), p.z + across * cross.z);
        color.setHex(ramp[TONE[j]]);
        this.colors.push(color.r, color.g, color.b, alpha * ALPHA[j]);
        if (i && j) {
          const b = base + j, a = b - EDGE.length;
          this.indices.push(a - 1, b - 1, a, a, b - 1, b);
        }
      }
    }
    return this;
  }

  finish(order = 25) {
    const g = this.mesh.geometry;
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 4));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += .28;
    this.colors.length = this.indices.length = 0;
    // Floor haze sits beneath hostile warnings. Airborne tips use 33 so
    // a simultaneous fire zone at 32 cannot swallow the charge cue.
    this.mesh.renderOrder = order;
    return this;
  }

  move(seconds: number, opacity: number) {
    this.mesh.material.opacity = opacity;
    if (seconds === this.previousTime) return;
    this.previousTime = seconds;
    const pos = this.mesh.geometry.getAttribute('position');
    const out = pos.array;
    let j = 0;
    for (const section of this.sections) {
      const {x, y, z, phase, flow, flex} = section;
      const a = phase + seconds * flow, wind = Math.sin(a), twist = Math.cos(a * 1.34);
      const width = 1 + .21 * wind + .11 * twist;
      const dx = x + flex * wind, dy = y + flex * (.53 + .53 * twist), dz = z + flex * twist * .62;
      for (let i = 0; i < EDGE.length; i++) {
        out[j] = dx + (this.positions[j] - x) * width;
        out[j + 1] = Math.max(0, dy + (this.positions[j + 1] - y) * width);
        out[j + 2] = dz + (this.positions[j + 2] - z) * width;
        if (this.lane) {
          out[j] = T.MathUtils.clamp(out[j], 0, 1);
          out[j + 2] = T.MathUtils.clamp(out[j + 2], -.5, .5);
        }
        j += 3;
      }
    }
    pos.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A scattering of soft light caught on deck grit, with a few bright tips
 * at the actual reach. Leave broad gaps between the eddies. */
export function groundEddies(seed: number, ramp: Ramp, count: number, sparse = false) {
  const ink = new StationWisps(seed);
  const weight = sparse ? .23 : 1;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + hash1(seed++) * .95;
    const x = Math.cos(a), z = Math.sin(a), u = hash1(seed++), v = hash1(seed++);
    const r = .98 - .17 * v, bend = (.086 + u * .26) * weight;
    const pt = (along: number, side: number, h: number, w: number): Knot =>
      [x * along - z * side, h, z * along + x * side, w * weight];
    if (sparse) {
      // The kiln reaches across much of the room. Keep only isolated
      // coals and ash lifting from the deck at that distance.
      ink.curl([pt(r - .046, -bend, .01, 0), pt(r, -.01, .048, .11),
        pt(i % 3 ? r + .02 : 1, .013, .12 + .25 * v, .031),
        pt(r - .009, .028, .22 + .26 * v, 0)], ramp, .61, .004, 10);
      for (let j = 0; j < 3; j++) {
        const d = .91 + .09 * hash1(seed++), h = hash1(seed++) * .56, offset = .07 * hash1(seed++);
        ink.curl([pt(d, offset, h, 0), pt(d + .005, offset + .004, h + .074, .036),
          pt(d + .012, offset, h + .19, 0)], ramp, .96, .006, 5);
      }
      continue;
    }
    ink.curl([
      pt(r - .38 * weight, -bend * 1.3, .003, .004),
      pt(r - .13 * weight, -bend, .012, .13),
      pt(r, -.054 * weight, .032, .046),
      pt(i % 3 ? r : 1, .085 * weight, .018, .059),
      pt(r - .046 * weight, .17 * weight, .085, .001),
    ], ramp, .58 + u * .27, .018 * weight, 15);
    if (i % 2 === 0) {
      ink.curl([pt(.09, .04, 0, 0), pt(.34, -bend, .002, .52), pt(.61, -bend, .006, .28),
        pt(.88, -.12, .014, 0)], ramp, .26, .011, 14);
    }
    if (i % 3) {
      ink.curl([pt(r, .09 * weight, .09, 0), pt(r + .03 * weight, .13 * weight, .147, .053),
        pt(r + .04 * weight, .149 * weight, .215 + .12 * v, 0)], ramp, .78, .025 * weight, 6);
    }
  }
  return ink.finish(24);
}

/** A single rising tongue and its splitting, wind-sheared edge. Heights
 * are multiplied by stored energy. The foot stays pinned to its source. */
export function risingWisp(seed: number, ramp: Ramp) {
  const bend = .17 + hash1(seed) * .17;
  return new StationWisps(seed)
    .curl([[0, .01, 0, .01], [.08, .17, -.07, .29], [bend, .46, .08, .38],
      [bend * .83, .67, .18, .16], [.07, .85, .09, .124], [.14, 1.12, -.04, 0]], ramp, .94, .071, 26)
    .curl([[.02, .08, .03, 0], [bend + .12, .37, .1, .051], [bend + .1, .63, .18, .139],
      [bend - .04, .81, .21, 0]], ramp, .84, .056, 14)
    .curl([[.09, .6, .08, 0], [.009, .79, .019, .042], [.13, 1.02, -.04, .055],
      [.05, 1.24, -.07, 0]], ramp, .86, .037, 12)
    .curl([[.02, .14, .06, 0], [bend * .85, .42, .067, .53],
      [bend * .75, .7, .17, .44], [.069, .95, .04, 0]], ramp, .4, .037, 16)
    .finish(33);
}

/** A dash or a returning shot leaves two banks of wind-combed rime on the actual lane.
 * Each feather breaks away from its own spine. The spaces between them
 * leave the deck, the feet of the pursuers and their frost visible. */
export function rime(stitch = false) {
  const ice = new StationWisps(stitch ? 737 : 817, true);
  // Ice Stitch grows out of the mark, while a dash throws frost to the sides.
  const spines = stitch ? [
    [.045, .023, .84, -.32], [.01, -.084, .47, -.26], [.26, .184, .72, .12],
    [.09, -.12, .61, .22], [.41, -.16, .55, .082], [.071, .175, .38, .23],
  ] : [
    [.015, -.06, .44, -.31], [.072, .13, .57, .225], [.3, -.087, .61, .034],
    [.42, -.25, .48, -.19], [.57, .344, .41, -.083], [.2, .043, .3, .054],
  ];
  for (const [x, z, length, drift] of spines) {
    const sign = Math.sign(drift);
    // A broad translucent grain under the white, splintered leading faces.
    ice.curl([[x, .012, z, 0], [x + length * .35, .02, z + drift * .52, .23],
      [x + length * .68, .035, z + drift * .87, .135], [x + length, .02, z + drift, 0]], FROST, .35, .005, 20);
    ice.curl([[x, .024, z, 0], [x + length * .31, .038, z + drift * .55, .108],
      [x + length * .72, .078, z + drift * .86, .065], [x + length, .027, z + drift, 0]], FROST, .84, .008, 18);
    for (let i = 0; i < 6; i++) {
      const t = .131 + .095 * i + .064 * hash1(i + x), u = x + length * t, v = z + drift * (t + .14);
      const reach = .057 + .131 * hash1(i + length * 30);
      const off = sign * (i % 3 ? 1 : -.74) * (.045 + .091 * hash1(i + z * 7));
      const crest = T.MathUtils.clamp(v + off, -.487, .487);
      const high = .082 + .19 * hash1(i + x), split = v + (crest - v) * .59;
      ice.curl([[u, .017, v, .017], [u + reach * .32, .049, split, .088],
        [u + reach * .64, .064, split + (crest - split) * .32, .048],
        [u + reach, high, crest, 0]], FROST, .78, .005, 7);
      if (i % 2 === 0) {
        ice.curl([[u + .026, .03, v, 0], [u + reach * .49, .08, split, .042],
          [u + reach * .75, high * 1.12, crest, 0]], FROST, .93, .005, 4);
      }
    }
  }
  return ice.finish(25);
}
