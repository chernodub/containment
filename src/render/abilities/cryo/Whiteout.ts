import * as T from 'three';
import type { AbilityZoneSnapshot } from '../../../game/abilities/contract';
import { abilityStat } from '../../../game/abilities/abilityStats';
import { DECK_Y_ZONE, hash1 } from '../../vfx/core/VfxMotion';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { ICE_SURFACE } from '../../vfx/cryoShaders';
import { UNIT } from '../types';
import { FIELD_VISIBILITY } from '../CasterVisibility';

const PERIOD = abilityStat('whiteout', 'freeze-interval') / 1000;
const RELEASE = .44;

/**
 * One indexed draw. Each strip has an authored flight path, and the spindrift
 * uses camera-facing quads advected along the same paths. Only uniforms change
 * during play. The footprint is attached, the underlying fractures stay in
 * world space, and the flurries can rise above the deck and behind cover.
 */
const VERTEX = /* glsl */ `
attribute vec4 flight;
uniform float time;
uniform float radius;
uniform float opening;
uniform float surge;
uniform float release;
varying vec3 coord;
varying vec3 detail;
varying vec2 world;

void main(){
  coord = position;
  detail = vec3(flight.w,1.,1.);
  vec3 pos;
  vec2 offset = vec2(0.);
  float spread = opening * (1. + release * .09);
  if(position.z < .5){
    pos = vec3(position.x,0.,position.y) * radius * 1.075;
  }else if(position.z < 1.5){
    // Wakes roll from thin upwind tails into thick, lifted leading curls.
    float u = position.x, v = position.y;
    float seed = flight.w;
    float turn = flight.x + time * (1.18 + .73 * seed);
    float hook = smoothstep(.70,1.,u) * (.5+.5*cos(time*1.6+seed*28.));
    float phi = turn + (u - .64) * flight.y + .115 * sin(u*4. + seed*14. + time);
    float gust = sin(2. * phi - time * 1.46 + seed * 13.);
    float lift = .5 + .5 * cos(3.1 * u - time * 1.84 + seed * 7.);
    float r = flight.z + .063 * gust + .135 * (u*u - .45) - .055 * release - .15*hook;
    float roll = sin(u * 5.3 + seed * 26. + time * 1.23);
    float width = .051 + .042 * lift + .033 * seed;
    r += v * width * (.76 + roll * .23);
    float h = .09 + (.29 + seed * 1.65 + surge * .55) * (.17 + .83 * lift);
    h += min(.62*width*radius,.77*h)*v*roll + .46*hook;
    h += release * (.35 + seed * .72);
    vec2 dir = vec2(cos(phi),sin(phi));
    pos = vec3(dir.x * r * radius * spread,max(.028,h),dir.y * r * radius * spread);
    detail.yz = vec2(lift,roll);
  }else if(position.z > 4.5){
    // Thin, bowed flakes of deck ice peel off in the lee of a gust. As
    // they roll, the folded cross-section turns edge on, then glints.
    float u = position.x, v = position.y, k = flight.w;
    float life = fract(time*(.61+.28*k)+flight.z);
    float hull = smoothstep(.015,.23,life)*(1.-smoothstep(.59,.98,life));
    float spin = time*(2.19+1.6*k)+flight.x*7.+u*.64;
    float roll = sin(spin);
    float lift = sin(3.14159*life);
    float size = (.38+.76*k)*(.86+.46*surge);
    float width = size*(.17+.12*k)*hull;
    float phi = flight.x + time*flight.y + (u-.5)*size*.28;
    float orbit = .56+.29*k + .058*sin(flight.x+time*1.7) + .048*(u*u-.45);
    float ridge = (1.-abs(v))*.69;
    float r = orbit*radius*spread + width*(v*roll+ridge*cos(spin));
    float h = .07+lift*(.41+.84*k+surge*.42)+release*.67+u*.16;
    h += width*(v*cos(spin)-ridge*roll);
    pos = vec3(cos(phi)*r,max(.046,h),sin(phi)*r);
    detail.yz = vec2(hull,roll);
  }else{
    // Alternating small grains, wind-aligned slivers, and rare stellar flakes.
    float seed = flight.w;
    float cycle = fract(flight.x + time * flight.y);
    float phi = 6.2831853 * flight.x + time * (1.08 + seed * .92);
    float drift = sin(3. * phi - time * 1.7 + seed * 77.);
    float r = (.21 + .74 * flight.z + .047 * drift) * spread;
    float h = .10 + (1.-cycle) * (1.32 + seed * 1.95) + .36 * surge + release * .72;
    vec2 dir = vec2(cos(phi),sin(phi));
    pos = vec3(dir.x*r*radius,h,dir.y*r*radius);
    vec2 tangent = normalize((viewMatrix * vec4(-dir.y,-.12,dir.x,0.)).xy);
    if(position.z > 3.5){
      float a = seed * 44. + time * (.35 + seed);
      tangent = vec2(cos(a),sin(a));
    }
    float size = (.026 + .058 * seed * seed) * (1. + .48 * surge);
    if(position.z > 3.5) size = .097 + .121 * seed;
    float lengthScale = position.z < 2.5 ? 1.0 : position.z < 3.5 ? 4.65 : 1.;
    offset = size * (tangent*position.x*lengthScale + vec2(-tangent.y,tangent.x)*position.y);
    detail.y = smoothstep(0.,.16,cycle) * (1. - smoothstep(.70,1.,cycle));
    detail.z = .5 + .5 * sin(seed*82. + time*4.6);
  }
  world = pos.xz + modelMatrix[3].xz;
  vec4 mv = modelViewMatrix * vec4(pos,1.);
  mv.xy += offset;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
uniform float time;
uniform float opening;
uniform float surge;
uniform float release;
uniform float wave;
uniform float opacity;
uniform float excess;
uniform bool low;
varying vec3 coord;
varying vec3 detail;
varying vec2 world;
${ICE_SURFACE}
${FIELD_VISIBILITY}

vec4 iceFloor(vec2 p){
  float r = length(p);
  if(r > 1.02) discard;
  float a = atan(p.y,p.x);
  float aa = max(.0016,fwidth(r));
  float fluting = sin(6.*a + 9.*r - time*2.7 + .55*sin(3.*a - time));
  float ribbon = cos(3.*a + r*13. - time*2.65);
  float grain = iceNoise(world * 1.27);
  float chip = low ? grain : iceNoise(world * 5.42);
  // Shear the surface into slivers. Expose a few seams through the
  // powder instead of outlining each cell of a regular ice sheet.
  vec2 planeUV = mat2(.46,.51,-.22,1.18) * world;
  vec3 plate = icePlates(planeUV + .056 * chip);
  float bare = smoothstep(.40,.79,grain*.68 + chip*.32 + .13 * plate.z);
  float cut = iceLine(plate.x,.010,aa*6.4) * bare;
  float vein = iceLine(plate.x - .038,.027,aa*6.4) * bare;
  float edge = r - (.93 + .040 * grain + .017 * fluting + .018 * chip) * opening;
  float feather = smoothstep(-.34,-.012,edge) * (1.-smoothstep(-.019,.051,edge));
  float eye = smoothstep(.06,.53,r);
  float mask = 1. - smoothstep(-.19, .035, edge + .033 * chip);
  float frost = smoothstep(.47,.80, grain * .47 + chip * .31 + plate.y * .16 + .14 * ribbon);
  // Combed snow streams in the opposite direction to the high, lifted
  // gusts. The swell carries a narrow luminous wake over a blue trough.
  float breaker = 5.*a + 16.*r + .62*fluting - time*3.1 + .83*grain;
  float wash = .5 + .5 * sin(breaker);
  float wind = (.36 + .64 * smoothstep(-.72,.87,fluting)) * (.56 + .44 * ribbon);
  float snow = low ? chip : iceNoise(vec2(21.*r + .66*fluting, 1.4*wash + .63*ribbon + time*.41));
  float trail = smoothstep(.53,.87, wash*.64 + snow*.37) * (.73 + .27*fluting);
  float shoulder = smoothstep(.24,.87,plate.z + .52 * plate.y);
  float glint = cut * (.54 + .46 * wash);
  // A short, irregular travelling freeze front marks the real damage cadence.
  float front = r + .042 * (chip - .5) + .021 * fluting - wave;
  float freeze = iceLine(front,.006,.034) * surge * (.16 + .75 * frost + .36 * trail) * mask;
  float rim = iceLine(edge + .021,.0029,aa*1.35) * (.09 + .65 * frost + .26 * trail);
  vec3 deep = vec3(.002,.011,.106);
  vec3 blue = mix(vec3(.004,.075,.53),vec3(.008,.44,1.02),grain);
  vec3 lit = mix(deep,blue,.09 + .10 * eye + .10 * shoulder + .22 * wind);
  lit = mix(lit,vec3(.07,.55,.95),.39 * frost + .29 * vein);
  lit = mix(lit,vec3(.21,.74,1.),clamp(.17 * trail + feather * (.21 + .32 * wind + .32 * trail) + .74 * glint,0.,1.));
  lit += vec3(.63,.9,1.04) * (rim + freeze + .23 * trail * frost);
  float alpha = mask * (.075 + .42 * eye + .063 * wind + .16 * frost);
  alpha += mask * (.46 * cut + .044 * shoulder + .12 * trail);
  alpha += feather * (.18 + .18 * frost + .19 * trail) + .26 * rim + .43 * freeze;
  return vec4(lit, min(.88,alpha) * (1.-.73*release));
}

// Several veins share one curved surface. Their divergent tails and negative
// space give the gusts a broken brush edge without cutting holes across actors.
vec4 gale(vec2 p){
  float u = p.x;
  float k = detail.x, lift = detail.y;
  float advect = u * 10. - time * (2.1 + k) + k * 48.;
  float n = iceNoise(vec2(advect, k*11. + p.y*.85)) - .5;
  float hair = iceNoise(vec2(advect * 2.6, p.y * 6. + k*3.));
  float shoulder = .52 + .31*k;
  float reach = smoothstep(.015,shoulder,u) * (1. - smoothstep(shoulder,1.,u));
  float fade = smoothstep(.005,.22,u) * (1.-smoothstep(.88,1.,u));
  float taper = sqrt(reach);
  float v = p.y + n*.26 + .085*sin(14.*u + k * 18. - time*2.);
  float width = taper * (.18 + .19*lift + .23*n + .12*k);
  float aa = max(.012, fwidth(v) * .72);
  float wash = 1. - smoothstep(.02,.85,abs(v + .13 * reach));
  float body = iceLine(v + .045*hair,width,aa);
  float spine = iceLine(v - width*.57, (.036+.044*k)*taper, aa);
  float notch = smoothstep(.23,.84,hair + .43*reach - .44*abs(v));
  float gap = sin(6.6*u + k*11. + time*1.14);
  float wake = iceLine(v + width*.95 + .17 + .14*gap,.034*taper,aa) * notch;
  float lace = iceLine(v - width*.82 - .17*hair - .18*gap, .017 + .026*reach, aa);
  float split = iceLine(v + width*.35 + .17*sin(8.*u + 30.*k),.039 + .087*hair,aa);
  float slash = max(spine*(.5+.5*reach), max(wake*max(.0,gap),lace * notch));
  float high = .5 + .5 * cos(advect*.66 + detail.z);
  float wisp = body * notch * (.51 + .49 * high) * (1. - .91*split);
  float crest = max(slash * (.26 + .74*high), wisp * reach);
  vec3 aqua = mix(vec3(.002,.015,.19),vec3(.006,.45,.97),.49 + .45 * detail.z);
  float bevel = smoothstep(-.27,.14,v + .2*n);
  vec3 col = mix(aqua * (.26 + .74*bevel),vec3(.08,.72,1.24), wisp * (.5 + .5*bevel));
  col = mix(col,vec3(1.52,1.94,2.16), crest * (.41 + .38 * lift));
  float alpha = .34 * wash * reach + .56 * wisp + .78 * slash;
  alpha *= fade * (.56 + .28 * lift + .16 * surge) * (1. - smoothstep(.78,.97,abs(p.y)));
  return vec4(col, min(.91,alpha));
}

vec4 spindrift(vec2 p){
  float seed = detail.x;
  float r = length(p);
  float alpha;
  if(coord.z > 3.5){
    // Six radial arms with asymmetric branches and a tiny central prism.
    float a = mod(atan(p.y,p.x) + .5235988,1.04719755) - .5235988;
    vec2 q = vec2(cos(a),abs(sin(a))) * r;
    float aa = max(.022,fwidth(q.y) * .69);
    float stem = iceLine(q.y,.044,aa);
    float wing = iceLine(q.y - (q.x - .40)*.83,.038,aa) * (1.-smoothstep(.66,.75,q.x));
    float inner = iceLine(q.y - (q.x - .19)*.76,.036,aa) * (1.-smoothstep(.36,.48,q.x));
    alpha = max(max(stem,wing),max(inner,1.-smoothstep(.07,.22,r))) * (1.-smoothstep(.73,.96,r));
  }else if(coord.z > 2.5){
    alpha = (1. - smoothstep(.02,.45,abs(p.y) + abs(p.x)*.34)) * (1. - smoothstep(.51,.97,abs(p.x)));
  }else{
    float fleck = 1.-smoothstep(.06,.68,r);
    float ray = (1.-smoothstep(.003,.089,abs(p.x*p.y)))*(1.-smoothstep(.34,.95,r));
    alpha = max(fleck,ray*detail.z*seed);
  }
  vec3 color = mix(vec3(.31,.77,1.02),vec3(1.18,1.58,1.88),seed*.44 + detail.z*.56);
  return vec4(color,alpha*detail.y*(.69 + detail.z*.28));
}

vec4 windIce(vec2 p){
  float u = p.x, v = p.y;
  float fold = detail.z;
  float flare = smoothstep(.48,.97,cos(u*2.9+fold*3.+detail.x*32.));
  float width = smoothstep(.01,.36,u)*(1.-smoothstep(.38,1.,u));
  float aa = clamp(fwidth(v)*.65,.015,.47);
  float d = v + (.39-.72*detail.x)*width;
  float wing = iceLine(d,width*.94,aa);
  float glint = iceLine(d+width*.64,.079,aa);
  float ridge = iceLine(d-.15*width,.044,aa);
  float facet = smoothstep(-.06,.07,v)*.62+fold*.38;
  vec3 dark = vec3(.005,.017,.127);
  vec3 ice = mix(vec3(.016,.14,.48),vec3(.11,.7,1.1),clamp(.27+facet,0.,1.));
  vec3 color = mix(dark,ice,iceLine(d,width*.64,aa));
  color = mix(color,vec3(1.37,1.91,2.1), max(.69*ridge,glint)*(.56+.44*flare));
  float alpha = min(.93,wing+.54*glint)*smoothstep(.02,.23,width)*detail.y;
  return vec4(color,alpha);
}

void main(){
  vec4 paint;
  if(coord.z < .5) paint = iceFloor(coord.xy*1.075);
  else if(coord.z < 1.5) paint = gale(coord.xy);
  else if(coord.z > 4.5) paint = windIce(coord.xy);
  else paint = spindrift(coord.xy);
  // Wind can carry a little loose snow over a wall. The damaging ice
  // and its high-contrast leading edge stop where sight is blocked.
  float windborne = coord.z > 4.5 ? 0. : coord.z > 1.5 ? .17 : coord.z > .5 ? .065 : 0.;
  paint.a *= opacity * mix(windborne,1.,fieldCoverage(world,0));
  if(paint.a < .008) discard;
  vec3 lit = min(vec3(1.),paint.rgb) + max(vec3(0.),paint.rgb - 1.) * excess;
  gl_FragColor = vec4(lit,paint.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Azimuth, sweep, mean radius, profile. The gaps leave room to read threats.
const GUSTS = [
  [.0, 2.23, .79, .29], [2.67, 1.69, .85, .65], [4.57, 1.93, .69, .38],
  [1.73, 1.65, .48, .92], [5.82, 1.39, .87, .31], [3.81, 1.37, .55, .81],
  [.76, 1.42, .65, .57], [2.21, 1.07, .88, .11],
];

function blizzardGeometry() {
  const vertices: number[] = [], flights: number[] = [], indices: number[] = [];
  function strip(kind: number, slices: number, a: number, b: number, c: number, seed: number) {
    for (let i = 0; i <= slices; i++) {
      const cursor = vertices.length / 3;
      const u = slices === 1 ? i * 2 - 1 : i / slices;
      vertices.push(u,-1,kind,u,1,kind);
      flights.push(a,b,c,seed,a,b,c,seed);
      if (i) indices.push(cursor-2,cursor-1,cursor,cursor-1,cursor+1,cursor);
    }
  }
  function flake(angle: number, speed: number, phase: number, seed: number) {
    for (let i = 0; i <= 8; i++) {
      for (let side = -1; side <= 1; side++) {
        const n = vertices.length / 3;
        vertices.push(i/8, side, 5);
        flights.push(angle, speed, phase, seed);
        if (i && side > -1) indices.push(n-4,n-3,n-1,n-3,n,n-1);
      }
    }
  }
  strip(0, 1, 0, 0, 0, 0);
  let lowCount = 0;
  for (let i = 0; i < GUSTS.length; i++) {
    const [a, arc, r, seed] = GUSTS[i];
    strip(1, 72, a, arc, r, seed);
    const speed = 1.18 + .73 * seed;
    flake(a + .28*arc, speed, hash1(i+1), .32+.63*hash1(i+50));
    if (i % 3 !== 2) flake(a + .38*arc, speed, hash1(i+1)+.07, .19+.45*hash1(i+50));
    for (let j = 0; j < 46; j++) {
      const n = i * 46 + j + 1;
      const kind = n % 23 === 0 ? 4 : n % 3 === 0 ? 3 : 2;
      strip(kind, 1, hash1(n), .38 + .48 * hash1(n + 61), Math.sqrt(hash1(n + 212)), hash1(n + 826));
    }
    if (i === 3) lowCount = indices.length;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('flight', new T.Float32BufferAttribute(flights, 4));
  geometry.setIndex(indices);
  return { geometry, lowCount };
}

export class Whiteout {
  private readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private readonly lowCount: number;
  private zoneId = -1;
  private phase = 0;
  private release = 0;

  constructor(parent: T.Object3D) {
    const { geometry, lowCount } = blizzardGeometry();
    this.lowCount = lowCount;
    const material = new T.ShaderMaterial({
      name: 'whiteout-storm',
      uniforms: {
        time: { value: 0 }, radius: { value: 1 }, opening: { value: 0 },
        surge: { value: 0 }, wave: { value: 0 }, opacity: { value: 0 },
        release: { value: 0 }, excess: { value: 0 }, low: { value: false },
        casterCover: { value: null }, fieldOrigins: { value: new Float32Array(3) },
      },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    });
    this.mesh = new T.Mesh(geometry,material);
    this.mesh.name = 'whiteout-storm';
    this.mesh.visible = false;
    this.mesh.renderOrder = 31;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  get live(): boolean { return this.mesh.visible; }

  update(zone: AbilityZoneSnapshot | undefined, vfx: VfxEngine, dt: number): void {
    if (!zone && !this.live) return;
    const u = this.mesh.material.uniforms;
    u.casterCover.value = vfx.casterVisibility.texture;
    u.fieldOrigins.value = vfx.casterVisibility.casterOrigin;
    const smooth = T.MathUtils.smoothstep;
    if (zone) {
      if (zone.id !== this.zoneId) {
        this.zoneId = zone.id;
        this.phase = 0;
      }
      this.release = 0;
      this.mesh.position.set(zone.x / UNIT, DECK_Y_ZONE, zone.y / UNIT);
      u.radius.value = zone.radius / UNIT;
    } else {
      this.release += dt;
      if (this.release >= RELEASE) { this.clear(); return; }
    }
    const age = zone ? (zone.durationMs - zone.remainingMs) * .001 : this.release;
    const beat = age % PERIOD;
    const motion = vfx.isReducedMotion ? .24 : 1;
    this.phase += dt * motion;
    u.time.value = this.phase;
    u.surge.value = zone ? (1 - smooth(beat,.12,.52)) * motion : 0;
    u.wave.value = .06 + 1.06 * (1 - (1 - Math.min(1,beat / .48)) ** 2);
    u.opening.value = zone ? (1 - .86 * motion * (1 - smooth(age,0,.26))) : 1;
    u.release.value = smooth(this.release,0,RELEASE);
    u.opacity.value = (zone ? smooth(age,0,.13) : 1) * (1 - smooth(this.release,.025,RELEASE));
    u.low.value = vfx.isLow;
    u.excess.value = vfx.currentFlashScale * (vfx.isLow ? .12 : .88);
    this.mesh.geometry.setDrawRange(0, vfx.isLow ? this.lowCount : Infinity);
    this.mesh.visible = true;
  }

  clear(): void { this.mesh.visible = false; this.zoneId = -1; }
  dispose(): void {
    this.clear();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
