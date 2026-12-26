import * as T from 'three';
import type { Point } from '../game/roguelike/types';
import { clipToConvexPolygon } from '../game/world/voidParity';

/** Coplanar-safe acid pool deck elevation (above DECK_Y_ZONE=0.036, below DECK_Y_BURST=0.046). */
export const ACID_POOL_Y = 0.041;

/** Generated decks have a convex hull. Clip fixed pools once at creation, in
 * deck space, and keep the original unit coordinates for the wet surface shader. */
export function acidPoolGeometry(pool: Point & {radius: number}, hull?: readonly Point[]) {
 const segments = 40;
 if (!hull) return new T.CircleGeometry(1, segments);
 const ring = Array.from({length: segments}, (_, i) => {
  const angle = 2 * Math.PI * i / segments;
  return {x: pool.x + pool.radius * Math.cos(angle), y: pool.y + pool.radius * Math.sin(angle)};
 });
 const rim = clipToConvexPolygon(ring, hull).map(p =>
  new T.Vector2((p.x - pool.x) / pool.radius, (pool.y - p.y) / pool.radius));
 return new T.ShapeGeometry(rim.length ? new T.Shape(rim) : []);
}

/** The pool keeps its native footprint. Only the liquid and corrosion move. */
export class AcidPoolMaterial extends T.MeshBasicMaterial {
 readonly surfaceTime={value:0};
 constructor(id:number){
  super({color:0x99cf56,transparent:true,opacity:.72,depthWrite:false});
  this.name='acid-pool-surface';
  const seed={value:(id%997)*.137};
  this.onBeforeCompile=shader=>{
   shader.uniforms.acidTime=this.surfaceTime;shader.uniforms.acidSeed=seed;
   shader.vertexShader='varying vec2 acidPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nacidPosition = position.xy;');
   shader.fragmentShader=`
    varying vec2 acidPosition;
    uniform float acidTime;
    uniform float acidSeed;
    float acidHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float acidNoise(vec2 p){
     vec2 cell=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
     return mix(mix(acidHash(cell),acidHash(cell+vec2(1.0,0.0)),f.x),mix(acidHash(cell+vec2(0.0,1.0)),acidHash(cell+vec2(1.0)),f.x),f.y);
    }
    float acidRipple(vec2 p,float index){
     float angle=acidHash(vec2(index,acidSeed))*6.2831853;
     vec2 center=vec2(cos(angle),sin(angle))*(0.18+0.46*acidHash(vec2(acidSeed,index+9.0)));
     float phase=fract(acidTime*0.43+acidHash(vec2(index+4.0,acidSeed)));
     float radius=mix(.022,.142,phase);
     vec2 offset=p-center;
     float d=length(offset);
     float bevel=clamp(dot(offset,vec2(-.53,.81))/radius,-1.,1.);
     float ring=1.0-smoothstep(.003,.011,abs(d-radius));
     float bubble=1.0-smoothstep(radius*.53,radius,d);
     float collapse=smoothstep(.44,.67,phase);
     float life=sin(phase*3.14159265);
     // A short crescent catches the light before the film splits.
     float glint=(1.-smoothstep(.004,.012,abs(d-radius*.77)))*smoothstep(.28,.65,bevel);
     float split=smoothstep(-.82,.38,bevel+.45*sin(angle*5.+offset.y*54.));
     return (ring*(.28+split*.82)+(glint*2.7-bubble*.41)*(1.-collapse))*life*life;
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 acidP=acidPosition;
    float reach=length(acidP);
    vec2 eddy=sin(acidP.yx*vec2(6.7,8.4)+acidSeed+acidTime*vec2(-1.28,1.14));
    vec2 flow=acidP+eddy*.058+sin(acidP.yx*16.+eddy.yx*3.)*.017;
    float acidMottle=acidNoise(flow*3.6+acidSeed);
    float acidFilm=acidNoise(flow*10.4+acidMottle*1.83+acidSeed+vec2(acidTime*.26,-acidTime*.19));
    float acidDetail=0.0;
    for(int i=0;i<4;i++){acidDetail+=acidRipple(acidP,float(i));}
    float film=acidFilm*.41+acidMottle*.59;
    float scum=1.-smoothstep(.007,.036,abs(film-.51));
    float seam=1.-smoothstep(.008,.025,abs(film-.69));
    vec3 slurry=mix(vec3(.014,.048,.024),diffuseColor.rgb,smoothstep(.31,.67,film));
    slurry+=vec3(.49,.69,.038)*(scum*(.32+.91*acidFilm)+seam*.44);
    slurry+=vec3(1.,1.24,.42)*max(0.,acidDetail)+vec3(.31,.4,.06)*min(0.,acidDetail);

    // Keep a dark outer key at the real limit. An irregular hot front
    // eats into the liquid. Dense folds pick up a second, fine reflection.
    float foam=smoothstep(.19,.89,acidFilm*.76+acidMottle*.24+.081*eddy.y);
    float depth=.968-reach;
    float fizz=acidNoise(acidP*26.+acidSeed+eddy*.68);
    float fold=depth-.014-.148*foam*foam-.046*(fizz-.45);
    float skin=1.-smoothstep(.006,.041,fold);
    float burn=1.-smoothstep(.003,.014,abs(fold-.008));
    float lip=(1.-smoothstep(.009,.028+.037*fizz,depth))*smoothstep(-.017,.002,depth);
    float acidRim=smoothstep(.84,.966,reach);
    vec3 corrosion=vec3(.018,.006,.003);
    vec3 heat=mix(vec3(.81,.057,.006),vec3(1.,.52,.045),foam*.73+fizz*.27);
    corrosion=mix(corrosion,heat,max(lip*(.55+.45*fizz),skin*smoothstep(-.009,.025,depth)*(.18+.62*foam)));
    corrosion+=burn*foam*vec3(1.34,.99,.38);
    diffuseColor.rgb=mix(max(slurry,vec3(.005)),corrosion,max(skin,acidRim));

    // Fine bubbles cluster where the hot edge folds back on itself. Their
    // centres drift less than a radius so each pop stays inside its cell.
    vec2 cellP=acidP*10.6+eddy*.14;
    float seed=acidHash(floor(cellP)+acidSeed);
    vec2 drop=fract(cellP)-.5-.21*sin(vec2(42.,31.)*seed);
    float age=fract(acidTime*.73+seed*3.1);
    float size=.045+.136*age;
    float dist=length(drop);
    float caps=1.-smoothstep(size-.035,size+.044,dist);
    float glint=1.-smoothstep(.021,.088,length(drop+size*vec2(.31,-.42)));
    float wet=sin(age*3.14159265);
    float clump=(1.-smoothstep(.05,.2,abs(fold)))*smoothstep(.14,.66,foam);
    float pale=max(clump,.46*scum)*wet*wet*smoothstep(.002,.059,depth);
    diffuseColor.rgb+=vec3(1.35,1.33,.58)*pale*(caps+glint*1.52);
    diffuseColor.a=max(diffuseColor.a,acidRim*min(1.0,diffuseColor.a*3.2));
   `);
  };
 }
 override customProgramCacheKey(){return 'acid-pool-surface-v6-corrosion';}
}
