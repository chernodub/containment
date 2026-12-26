import * as T from 'three';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { hash1 } from '../../vfx/core/VfxMotion';

// Heading at the tip, angular length (sign sets handedness), radius, half-width,
// rise above the deck, and the amount of cyan along the charged leading edge.
// Long, unequal strokes are bounded by thin, detached brush hairs. Keep an
// opening between them so the moving marine never reads as a stationary zone.
const CUTS = [
  // The wide, continuous front carries the eye. A short countercurrent
  // and a handful of torn streamers leave the borrowed silhouette open.
  [-.15,  2.46, 1.24, .225, .69, .28],
  [2.26,  1.12, 1.18, .132, .69, .52],
  [3.36,  -.89, 1.43, .092, .27, .88],
  [ .46,   .93, 1.42, .067, .53, .78],
  [2.05,   .61, 1.32, .055, .39, .48],
  [-.80,  1.03, 1.64, .055, .24, .32],
  [1.32,  -.52, 1.51, .069, .33, .77],
  [2.52,   .64, 1.18, .061, .97, .75],
  [ .02,   .73, 1.03, .063, .91, .61],
  [1.74,   .32, 1.69, .052, .76, .93],
  [2.92,  -.17, 1.42, .067, .41, .47],
  [-1.64,  .23, 1.74, .051, .64, .89],
  [-1.05, -.30, 1.59, .043, .99, .73],
  [ .17,   .19, 1.51, .052, .36, .34],
] as const;

const VERTEX = /* glsl */ `
attribute vec4 cut;
attribute vec3 style;
uniform float time;
uniform float surge;
uniform float turn;
uniform float fold;
varying vec2 trail;
varying vec3 pigment;

void main(){
  float t = position.x;
  float wing = position.y;
  float spin = sign(cut.y);
  float seed = style.z;
  float sliver = 1. - step(.4, abs(cut.y));
  float mainStroke = step(.16, cut.w);
  float drift = time * (1.12 + seed * .36 + sliver * .48);
  // A surge shears the head outward while the tail still clings to the suit.
  float follow = mix(.34, 1., t * (2. - t));
  float bend = sin(t * 3.141593);
  float wave = sin(t * 5.3 - drift * 2. + seed * 12.);
  float a = cut.x + (t - 1.) * cut.y + spin * (drift + turn * follow);
  float width = cut.w * (1.12 + surge * .63);
  width *= 1. + sliver * (.43 * sin(time * 4.7 + seed * 12.));
  float radius = cut.z * (.70 + t * .41 + wave * .07 + bend * .08);
  radius = mix(radius, cut.z * (.96 + t * .13 + wave * .04), sliver);
  // Fine streaks fork at moving, angular elbows, leaving clear air
  // between the countercurrent and the edge of the suit.
  float ridge = abs(fract(3.1*t + seed*5.7 - .46*time) - .5) - .25;
  float bias = (seed-.5)*.49*(t-.5);
  radius += (1. - mainStroke) * (.13 + bias + ridge*.24*bend);
  radius *= (1. + surge * 1.35 * follow) * (1. - .43 * fold);
  radius += wing * width * 1.55;
  float rise = style.x * (.32 + .67 * t + .18 * wave);
  float height = .09 + rise * (1. - .52 * surge) + width * wing * .27;
  vec3 pos = vec3(cos(a) * radius, max(.067, height), sin(a) * radius);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
  trail = vec2(t, wing);
  pigment = vec3(seed, style.y, mainStroke);
}
`;

const FRAGMENT = /* glsl */ `
uniform float time;
uniform float surge;
uniform float fade;
uniform float excess;
varying vec2 trail;
varying vec3 pigment;

void main(){
  float t = trail.x;
  float phase = pigment.x * 17. + time * 2.;
  float major = pigment.z;
  // Broad dry underside, a torn midtone and an unbroken razor on the outside.
  // Both ends taper off at different rates like the start and flick of a pen.
  float envelope = pow(max(.0, sin(t * 3.141593)), .58) * (.44 + .55 * t);
  float wobble = .064 * sin(t * 13. - phase) + .038 * sin(t * 29. + phase * .61);
  float y = trail.y - wobble;
  // A migrating notch breaks the return current into two tapered hairs.
  // Stagger the short ion trails so they never become a second solid ring.
  float notch = t - .42 - .13*sin(phase + 2.3*t) + .051*trail.y;
  float broken = smoothstep(.042,.16,abs(notch));
  float flutter = .48 + .52*smoothstep(-.84,.68,cos(phase + 1.74*t));
  float charge = mix(broken * flutter, 1., major);
  envelope *= mix(.34,1.,charge);
  float tear = (.5 + .5 * sin(t * 38. + phase + 1.5 * sin(t * 19. - phase))) * major;
  // Two continuous triangular waves put lightning elbows in each broad cut.
  // The head stays sharp while the current crawls down the interior.
  float vein = abs(fract(t * 5.4 - phase * .093 + wobble) - .5) * 2.;
  float nick = abs(fract(t * 9.3 + phase * .067) - .5) * 2.;
  float fork = (vein * .71 + nick * .29) * mix(.68,1.,major);
  float outer = (.83 - fork * .16) * envelope;
  float inner = (-.95 + .29 * tear + .32 * fork) * envelope;
  float sd = max(y - outer, inner - y);
  // The cut splits into two hairline streamers behind the bright head.
  float slit = abs(y + .15 * envelope + wobble * 1.3) - (.035 + .13 * (1. - t)) * envelope;
  sd = max(sd, -slit * major - smoothstep(.34, .63, t) - (1. - major));
  float aa = clamp(fwidth(y) * .55, .012, .36);
  float silhouette = 1. - smoothstep(-aa, aa, sd);
  float inkEdge = 1. - smoothstep(-aa, aa, sd - envelope * (.09 + .055 * major));
  float ridge = abs(y - outer * (.78 - .58 * fork)) - envelope * mix(.36, .14, major);
  float barb = abs(y + envelope * (.45 - fork * .79)) - envelope * .045;
  ridge = min(ridge, barb + (1. - major) + smoothstep(.57, .81, t));
  float hot = 1. - smoothstep(-aa, aa, ridge);
  float gleam = pow(max(0., cos(t * 7.5 - time * 3. + phase * .36)), 6.);
  float ink = smoothstep(.0, .28, -sd) * .36;
  vec3 shade = mix(vec3(.053,.01,.23), vec3(.38,.057,1.), smoothstep(inner, outer + .001, y));
  vec3 edge = mix(vec3(.56,.24,1.), vec3(.14,.83,1.), pigment.y);
  vec3 base = mix(shade, edge, min(1., smoothstep(.05, .28, y) + ink * .42));
  vec3 plasma = mix(edge, vec3(.96,.97,1.), .16 + .34 * surge + .29 * gleam);
  vec3 color = mix(base, plasma * (1. + excess * (.18 + .58 * surge + .24 * gleam)), hot);
  float halo = .22 * (1. - smoothstep(.0, .52, max(.0, sd))) * (1. - abs(y)) * envelope;
  // A local indigo keyline keeps a pale titanium deck from washing out
  // the sustained silhouette once the activation light has subsided.
  color = mix(vec3(.029,.006,.12), color, max(silhouette, halo));
  float alpha = max(halo, inkEdge * (.81 + hot * .18));
  alpha *= charge * fade * (.86 + .14 * surge) * smoothstep(0., .12, envelope);
  if(alpha < .008) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** One retained, depth-tested draw for Time Dilation, registered and masked
 * at AbilityVisuals construction, hidden outside its presentation lifetime. */
export class TimeDilation {
  private readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private readonly lowCount: number;
  private age = -1;
  private release = 0;
  private phase = 0;

  constructor(root: T.Object3D) {
    const positions: number[] = [], cuts: number[] = [], styles: number[] = [], indices: number[] = [];
    let lowCount = 0;
    for (let i = 0; i < CUTS.length; i++) {
      const [heading, span, radius, width, lift, cyan] = CUTS[i];
      const n = Math.ceil(Math.abs(span) * 18);
      const base = positions.length / 3;
      for (let k = 0; k <= n; k++) {
        for (const side of [-1, 1]) {
          positions.push(k / n, side, 0);
          cuts.push(heading, span, radius, width);
          styles.push(lift, cyan, hash1(i + 73));
        }
        if (k === 0) continue;
        const j = base + (k - 1) * 2;
        indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
      }
      if (i === 3) lowCount = indices.length;
    }
    this.lowCount = lowCount;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('cut', new T.Float32BufferAttribute(cuts, 4));
    geometry.setAttribute('style', new T.Float32BufferAttribute(styles, 3));
    geometry.setIndex(indices);
    const material = new T.ShaderMaterial({
      name: 'time-dilation',
      uniforms: {
        time: { value: 0 }, surge: { value: 0 }, turn: { value: 0 },
        fold: { value: 0 }, fade: { value: 0 }, excess: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'time-dilation';
    this.mesh.renderOrder = 31;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    root.add(this.mesh);
  }

  start(x: number, z: number): void {
    this.mesh.position.set(x, 0, z);
    this.age = this.phase = this.release = 0;
  }

  get live(): boolean { return this.age >= 0; }

  update(vfx: VfxEngine, dt: number, active: boolean, x = this.mesh.position.x, z = this.mesh.position.z): void {
    if (!active && !this.live) return;
    if (!this.live) this.start(x, z);
    this.age += dt;
    // A cast can arrive before its first active snapshot. Preserve the opening
    // stroke even if a single large frame spans the whole buff.
    if (!active && this.age > .42) this.release += dt;
    if (this.release >= .32) { this.clear(); return; }
    const s = T.MathUtils.smoothstep;
    const motion = vfx.isReducedMotion ? .24 : 1;
    this.phase += dt * motion;
    const u = this.mesh.material.uniforms;
    u.time.value = this.phase;
    u.surge.value = motion * s(this.age, .018, .19) * (1 - s(this.age, .20, .74));
    u.turn.value = motion * (1.45 * s(this.age, 0, .33) - .56 * s(this.release, 0, .30));
    u.fold.value = s(this.release, 0, .32);
    u.fade.value = s(this.age, 0, .048) * (1 - s(this.release, .035, .32));
    u.excess.value = vfx.currentFlashScale * (vfx.isLow ? .14 : 1);
    this.mesh.geometry.setDrawRange(0, vfx.isLow ? this.lowCount : Infinity);
    this.mesh.position.set(x, 0, z);
    this.mesh.visible = true;
  }

  clear(): void { this.mesh.visible = false; this.age = -1; }
  dispose(): void {
    this.clear();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
