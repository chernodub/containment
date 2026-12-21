import * as T from 'three';
import { GRAPHIC_COMBUSTION_GLSL } from './GraphicLanguage';

/** Immutable tile addresses emitted by tools/assets/vfx/build_atlas.py. */
export const EFFECT_TILES = Object.freeze({
  fire: 0, smoke: 64, explosion: 128, glow: 153, ember: 154, star: 155,
  frost: 156, crystal: 157, crack: 158, scorch: 159, ring: 160, caustic: 161,
  hex: 162, scan: 163, snow: 164, shard: 165, mist: 168, bolt: 176,
  spark: 184, impact: 185, dust: 186, shockwave: 187,
});

/** One image/GPU texture per kit. Preparation is idempotent across graphics recovery. */
export class EffectAtlas {
  readonly texture: T.Texture;
  private work?: Promise<void>;
  private disposed = false;
  loaded = false;

  constructor() {
    // An unuploaded Texture binds Three's empty sampler until decode. Uploading a
    // 1x1 placeholder would allocate immutable storage that cannot later grow.
    this.texture = typeof document === 'undefined'
      ? new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
      : new T.Texture();
    this.texture.name = 'ability-elements-cc0-v6';
    this.texture.colorSpace = T.NoColorSpace;
    this.texture.minFilter = T.LinearMipmapLinearFilter;
    this.texture.magFilter = T.LinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.flipY = true;
    if (typeof document === 'undefined') this.texture.needsUpdate = true;
  }

  /** Await before first-room material warmup; safe to call again after room changes. */
  prepare(): Promise<void> {
    if (this.work) return this.work;
    if (this.disposed || typeof document === 'undefined') return Promise.resolve();
    this.work = new Promise<void>((resolve, reject) => {
      new T.ImageLoader().load(`${import.meta.env.BASE_URL}assets/vfx/containment-v6/elements.png`, image => {
        if (this.disposed) { resolve(); return; }
        // Keep the same uniform/Texture identity and program key through decode.
        this.texture.image = image;
        this.texture.needsUpdate = true;
        this.loaded = true;
        resolve();
      }, undefined, reject);
    });
    return this.work;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.texture.dispose();
  }
}

/** Padded tile sampling; frame clocks never depend on wall time or source motion. */
export const EFFECT_ATLAS_GLSL = `
${GRAPHIC_COMBUSTION_GLSL}
uniform sampler2D map;
vec4 effectTile(float frame,vec2 uv){
 vec2 cell=vec2(mod(frame,16.),15.-floor(frame/16.));
 return texture2D(map,(cell+(vec2(2.5)+clamp(uv,0.,1.)*123.)/128.)/16.);
}
// The original texture/source hashes stay unchanged. Coarse mip sampling removes
// photographic grain only from combustion; crystals, bolts and field detail stay crisp.
vec4 effectGraphicTile(float frame,vec2 uv){
 vec2 cell=vec2(mod(frame,16.),15.-floor(frame/16.));
 return texture2D(map,(cell+(vec2(2.5)+clamp(uv,0.,1.)*123.)/128.)/16.,1.5);
}
vec4 effectGraphicSequence(float first,float count,float fps,float seed,vec2 uv){
 float f=mod(abilityTime*fps+seed,count);
 return mix(effectGraphicTile(first+floor(f),uv),effectGraphicTile(first+mod(floor(f)+1.,count),uv),fract(f));
}
vec4 effectSequence(float first,float count,float fps,float seed,vec2 uv){
 float f=mod(abilityTime*fps+seed,count);
 // Temporal interpolation prevents a stop-motion look without new instances/draws.
 return mix(effectTile(first+floor(f),uv),effectTile(first+mod(floor(f)+1.,count),uv),fract(f));
}
`;

/** Tapered original flame family; retained explosions still use their authored atlas. */
export const POOL_FLAME_PHASE = 164;
export const FIRE_FAN_PHASE = 500;
export const TEXTURED_FIRE_GLSL = `
 vec2 fireUv=uvLocal;
 float coverage;
 if(phase<-.5){
  // A cracked coal bonded to a joint, with a short flame curling off it.
  float t=fireUv.y;
  float bend=.19*sin(5.*t+abilityTime*8.-phase)*t;
  float width=mix(.63,.055,t);
  float edge=abs(p.x-bend)/width;
  coverage=(1.-smoothstep(.65,1.,edge))*smoothstep(.01,.13,t)*(1.-smoothstep(.82,1.,t));
  float coal=(1.-smoothstep(.18,.64,edge))*(1.-smoothstep(.36,.78,t));
  c=mix(vec3(1.45,.21,.012),vec3(7.,5.,2.8),coal);
 }else if(phase>=${FIRE_FAN_PHASE}.){
  bool peak=phase>=${FIRE_FAN_PHASE + 4}.;
  float halfArc=mod(phase-${FIRE_FAN_PHASE}.,4.);
  vec2 ray=vec2(p.x*sin(halfArc),fireUv.y);
  float t=length(ray),theta=atan(ray.x,max(.0001,ray.y))/halfArc;
  if(t>1.||abs(theta)>1.)discard;
  // Gaps open just beyond the nozzle. Each lane bends, narrows and
  // extinguishes separately, including the two that describe the cone sides.
  float grain=abilityNoise(vec2(t*18.-abilityTime*8.,theta*13.+17.));
  float wobble=.34*sin(t*10.+theta*8.-abilityTime*8.)+.17*sin(t*22.-theta*6.)
        +.19*(grain-.5);
  float lane=theta*3.4+wobble*smoothstep(.12,.55,t);
  float strand=floor(lane+.5);
  float seed=fract(sin(strand*41.7+1.)*734.31);
  float reach=peak ? .90+.10*seed : .77+.22*seed;
  float along=t/reach;
  float width=(.20+.15*seed)*(1.-smoothstep(.57,1.,along)) + (peak ? .13*(1.-smoothstep(.72,1.,t)) : 0.)
       +.09*sin(t*31.+seed*14.-abilityTime*9.)+.12*(grain-.48);
  float across=abs(lane-strand);
  // Advect fine detail downstream. Keep the edge of the gameplay cone fixed.
  float eddy=abilityNoise(vec2(theta*20.+grain*3.,t*27.-abilityTime*14.+seed*9.));
  width+=.18*(eddy-.5)*t;
  float tongue=(1.-smoothstep(width-.058,width+.082,across))*(1.-smoothstep(.84,1.,along));
  float muzzle=(1.-smoothstep(.10,.21,t))*(1.-smoothstep(.28,.90,abs(theta)));
  float tear=smoothstep(.38,.75,t)*smoothstep(.50,.62,grain)*smoothstep(.03,.20,across);
  coverage=max(tongue*(1.-tear),muzzle)*smoothstep(.01,.055,t)*(1.-smoothstep(.93,1.,abs(theta)));
  float lip=(1.-smoothstep(.008,.035,1.-t))*smoothstep(.18,.62,grain);
  if(peak)coverage=max(coverage,.76*lip);
  float spine=1.-smoothstep(.018,.28,across);
  float heat=clamp(.19+.37*spine+.52*eddy+.36*grain-.73*along,0.,1.);
  coverage*=.62+.38*smoothstep(.04,.44,heat);
  c=mix(vec3(.43,.039,.004),vec3(1.82,.38,.018),smoothstep(.05,.61,heat));
  c=mix(c,vec3(2.84,1.92,.56),smoothstep(.57,1.,heat));
  c=mix(c,vec3(2.8,2.52,1.95),muzzle*(peak?1.:.58));
 }else if(phase>=200.){
  vec4 fire=effectGraphicTile(floor(phase)-200.,fireUv);
  coverage=graphicCoverage(fire.a);
  c=graphicCombustion(fire);
 }else if(phase>=${POOL_FLAME_PHASE}.){
  // Fuel flames split and rejoin as hot gas rises past the rooted core.
  float h=fireUv.y, seed=phase-${POOL_FLAME_PHASE}.;
  #ifdef HAS_ABILITY_PRIORITY_MASK
  // Leave faint roots in the coals. The taller flames clear the warning.
  prioritySample*=mix(.68,1.,smoothstep(.08,.50,h));
  #endif
  float clock=abilityTime*(1.9+.38*sin(seed));
  float curl=abilityNoise(vec2(h*3.-clock,seed))-.5;
  float x=p.x-h*(.72*curl+.16*sin(h*9.-clock*4.+seed));
  float eddy=abilityNoise(vec2(x*2.7+seed,h*4.-clock*1.6));
  float tongue=abs(x)+h*(.74+.24*h)+(.53-eddy)*(.24+.63*h);
  float aa=clamp(fwidth(tongue),.028,.13);
  coverage=(1.-smoothstep(.85-aa,.85+aa,tongue))*smoothstep(.0,.13,h)
      *(1.-smoothstep(.86,1.,h))*(1.-smoothstep(.78,1.,abs(p.x)));
  float core=(1.-smoothstep(.12,.67,tongue))*(1.-smoothstep(.26,.65,h));
  c=mix(vec3(.83,.045,.002),vec3(2.8,.57,.012),1.-smoothstep(.48,.84,tongue));
  c=mix(c,vec3(4.5,2.95,.65),core*flash);
 }else if(phase>=100.){
  // Use the authored fire silhouette for flows aligned along a limb or a jet.
  vec4 fire=effectGraphicSequence(0.,64.,19.,phase-100.,fireUv);
  coverage=graphicCoverage(fire.a);
  float heat=smoothstep(.19,.84,fire.r);
  float core=smoothstep(.35,.72,ink.g)*(1.-smoothstep(.28,.92,fireUv.y));
  c=mix(vec3(.58,.15,.004),vec3(2.4,.88,.045),heat);
  c=mix(c,vec3(2.2,1.65,.31),core*heat);
 }else{
  // Three unequal tongues serve jets and suit exhaust.
  // Source alpha no longer decides the silhouette: broad photo-core islands
  // cannot turn the pressure body into floating yellow leaves.
  float t=fireUv.y;float seed=mod(phase,32.);
  float family=mod(floor(seed),3.);
  float clock=abilityTime*3.1;
  float bend=(sin(t*5.7+seed-clock)*.13+sin(t*13.3-seed+clock*.7)*.045)*t;
  float throat=.73;
  float envelope=mix(throat,1.,smoothstep(.015,.30,t))*pow(max(.001,1.-t),.52+family*.13);
  float lobe=.80+.16*sin(t*(11.+family*2.7)-clock+seed)+.075*sin(t*27.+clock*.6+seed);
  float width=max(.008,envelope*lobe);
  float signedSide=(p.x-bend)/width;
  // Unequal side cavities curl with the flow but stop outside the unbroken spine.
  float biteA=(1.-smoothstep(.025,.13,abs(t-(.36+family*.085+.045*sin(seed+clock)))));
  float biteB=(1.-smoothstep(.018,.095,abs(t-(.69-family*.04+.035*cos(seed-clock)))));
  float left=.82-.31*biteA+.045*sin(t*31.+seed-clock);
  float right=.79-.37*biteB+.055*cos(t*24.-seed+clock);
  float side=abs(signedSide)/mix(left,right,step(0.,signedSide));
  float aa=max(.014,min(.12,fwidth(side)));
  coverage=(1.-smoothstep(1.-aa,1.+aa,side))*smoothstep(.0,.035,t)*(1.-smoothstep(.94,1.,t));
  float body=smoothstep(.08,.23,t)*(1.-smoothstep(.82,1.,side));
  // A fuel-rich foot sheds smaller, cooling rolls along the edges of the jet.
  float roll=.5+.5*sin(signedSide*4.+sin(t*12.-clock)*1.6+t*18.-clock*2.);
  float heat=(1.-smoothstep(.19,.89,t+.13*side-.16*roll))*body;
  float spine=(1.-smoothstep(.08,.38,side))*heat;
  c=mix(vec3(.28,.041,.002),vec3(1.52,.32,.009),body*(.73+.27*roll));
  c=mix(c,vec3(2.68,1.36,.15),heat);
  c+=vec3(.56,1.18,1.44)*spine*flash;
 }
 a*=coverage;
 // Every path hides all four card edges, including the source end of a jet.
 a*=smoothstep(.015,.16,worldHeight);
`;
