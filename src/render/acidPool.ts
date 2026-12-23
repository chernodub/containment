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

/** RGB-only wet detail: geometry and the standard material still own coverage. */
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
     float radius=mix(0.025,0.17,phase),d=length(p-center);
     float ring=1.0-smoothstep(0.006,0.024,abs(d-radius));
     float bubble=1.0-smoothstep(radius*.64,radius,d);
     float collapse=smoothstep(.44,.67,phase);
     float life=sin(phase*3.14159265);
     // A tiny off-center glint suggests a bubble without a raised mesh.
     float glint=1.0-smoothstep(0.008,0.033,length(p-center-vec2(-radius*0.4,radius*0.55)));
     return (ring*(.72+.38*collapse)+(glint*1.24-bubble*.41)*(1.-collapse))*life*life;
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 acidP=acidPosition;
    float acidMottle=acidNoise(acidP*5.0+acidSeed);
    float acidFilm=acidNoise(acidP*11.0+acidSeed+vec2(acidTime*0.035,-acidTime*0.025));
    float acidDetail=0.0;
    for(int i=0;i<4;i++){acidDetail+=acidRipple(acidP,float(i));}
    // Keep the full original perimeter visible; only interior RGB varies.
    float acidInterior=1.0-smoothstep(0.82,0.98,length(acidP));
    float acidWet=mix(1.0,clamp(0.38+acidMottle*0.85+acidFilm*0.25+acidDetail,0.38,1.60),acidInterior);
    float film=acidFilm*.64+acidMottle*.36;
    float scum=1.-smoothstep(.014,.059,abs(film-.49));
    vec3 slurry=mix(vec3(.045,.13,.025),diffuseColor.rgb,smoothstep(.18,.69,film));
    diffuseColor.rgb=mix(diffuseColor.rgb,slurry*acidWet+vec3(.21,.32,.035)*scum
      +vec3(.58,.66,.28)*max(0.,acidDetail),acidInterior);
    float acidRim=smoothstep(.82,.94,length(acidP));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.012,.008),acidRim);
    // The fixed boundary carries the same dark-backed orange grammar as enemy
    // warnings. Teeth point inward; the green reactive liquid remains inside.
    float acidAngle=atan(acidP.y,acidP.x)/6.2831853;
    float acidSegment=fract(acidAngle*18.0);
    float toothWidth=.36*(length(acidP)-.77)/.19;
    float acidTeeth=1.-smoothstep(toothWidth-.044,toothWidth+.044,abs(acidSegment-.5));
    float acidWarning=acidTeeth*smoothstep(.79,.84,length(acidP))*(1.0-smoothstep(.95,.985,length(acidP)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.22,.08),acidWarning);
    diffuseColor.a=max(diffuseColor.a,acidRim*min(1.0,diffuseColor.a*3.2));
   `);
  };
 }
 override customProgramCacheKey(){return 'acid-pool-surface-v5-meniscus';}
}
