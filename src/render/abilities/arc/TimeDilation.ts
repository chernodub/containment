import * as T from 'three';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { hash1 } from '../../vfx/core/VfxMotion';

// Heading at the tip, angular length (sign sets handedness), radius, half-width,
// rise above the deck, and the amount of cyan along the charged leading edge.
// The width bounds the full spread of the streamers, including the forks.
// Leave space between the currents for the moving suit and its borrowed pose.
const CUTS = [
  [-.15,  2.32, 1.24, .214, .69, .32],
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
varying vec4 pigment;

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
  // Both banks of a joint carry the same seeded lateral displacement.
  // Let the charge flex that bend without rolling new positions each frame.
  float ridge = position.z * (.084 + .045 * sin(drift * 3.2 + t * 9.1 + seed));
  float bias = (seed-.5)*.49*(t-.5);
  radius += (1. - mainStroke) * (.13 + bias) + ridge * bend * (1. - .43 * mainStroke);
  radius *= (1. + surge * 1.35 * follow) * (1. - .43 * fold);
  radius += wing * width * 1.55;
  float rise = style.x * (.32 + .67 * t + .18 * wave);
  float height = .09 + rise * (1. - .52 * surge) + width * wing * .27;
  vec3 pos = vec3(cos(a) * radius, max(.067, height), sin(a) * radius);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
  trail = vec2(t, wing);
  pigment = vec4(seed, style.y, mainStroke, abs(cut.y));
}
`;

const FRAGMENT = /* glsl */ `
uniform float time;
uniform float surge;
uniform float fade;
uniform float excess;
varying vec2 trail;
varying vec4 pigment;

float knee(float x){ return 4.*abs(fract(x)-.5)-1.; }

// Preserve the intensity of subpixel tips by scaling their coverage.
float strand(float d, float w, float aa){
  return (1.-smoothstep(w-aa,w+aa,abs(d))) * min(1.,w/aa);
}

void main(){
  float t = trail.x;
  float y = trail.y;
  float phase = pigment.x * 17. + time * 1.72;
  float major = pigment.z;
  // A long reach, a sharp return and the fine kinks ride on different
  // scales. The shorter strands have proportionally fewer elbows.
  float p = t * (.45 + 1.54 * pigment.w);
  float drift = sin(4.6*p - phase);
  float elbow = knee(p - .084*phase + .11*drift);
  float nick = knee(2.73*p + .079*phase + .16*elbow);
  float fray = knee(6.41*p - .14*phase + .10*nick);
  float axis = .22*elbow + .118*nick + .058*fray + .025*knee(13.71*p + .21*phase);
  float d = y - axis;
  float aa = clamp(.56*fwidth(d), .009, .39);
  float envelope = sqrt(max(0.,sin(t*3.141593))) * (.57+.58*t);
  float notch = smoothstep(.031,.153,abs(t - .41 - .13*sin(phase + t*2.7)));
  float charge = mix(notch * (.62 + .38*sin(phase + 2.41*t)),1.,major);
  float gleam = pow(max(0.,cos(8.7*t - 3.7*time + pigment.x*9.)),6.);
  float weight = envelope * (.79 + .18*nick + .12*drift + .48*gleam);
  float width = mix(.266,.18,major) * weight;
  float channel = strand(d, width, aa);
  float rim = strand(d, width * 1.31, aa);
  float core = strand(d - .19*width*fray, width * (.39+.19*gleam), aa);

  // Opposing side discharges grow out of the parent channel, lose charge
  // along their length and split again at the outside of a bend. Their
  // reach and launch points slip relative to each other as the field turns.
  float a = fract(.82*p + .09*drift - .08*phase);
  float b = fract(.53*p + .03*nick + .093*phase);
  float inner = mix(axis, -.74 + .13*fray + .10*nick, a);
  float outer = mix(axis, .71 + .15*elbow - .10*fray, b);
  float twig = mix(inner, -.82+.115*fray-.05*nick, clamp((a-.37)*2.1,0.,1.));
  float fine = envelope * mix(.106,.055,major);
  float split = strand(y-inner,fine*(1.-a),aa);
  split = max(split,strand(y-outer,fine*.78*(1.-b),aa));
  split = max(split,strand(y-twig,fine*max(0.,.86-a),aa) * smoothstep(.37,.44,a));
  split *= smoothstep(.14,.56,pigment.w);
  float halo = .29 * exp2(-7.*abs(d)) * envelope;
  vec3 edge = mix(vec3(.54,.18,1.),vec3(.11,.76,1.),pigment.y);
  vec3 pigmentEdge = mix(vec3(.086,.015,.42),edge,smoothstep(-width-.001,width+.001,d));
  vec3 plasma = mix(edge,vec3(.94,.97,1.),.43+.23*surge+.24*gleam);
  vec3 color = mix(vec3(.032,.009,.15),pigmentEdge,max(halo,channel));
  color = mix(color,mix(edge,plasma,.49),split);
  color = mix(color,plasma*(1.+excess*(.14+.49*surge+.27*gleam)),core);
  float alpha = max(max(halo,rim*(.86+.14*core)),.89*split);
  alpha *= charge * fade * (.91+.09*surge) * smoothstep(.0,.13,envelope);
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
          positions.push(k / n, side, hash1(i * 83.3 + k * 5.7) * 2 - 1);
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
