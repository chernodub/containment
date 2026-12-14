import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {applySurfacePolygonOffset} from './surfaceDepthLayers';

/** Flush segmented threshold and upward guidance; never adds a visual obstruction. */
export function addExitSignal(exit:T.Group){
  const parts:T.BufferGeometry[]=[];
  for(const side of [-1,1])for(const z of [-.8,.8]){
    const g=new T.BoxGeometry(.36,.015,.055);g.translate(side*.72,.055,z);parts.push(g);
    const end=new T.BoxGeometry(.055,.015,.28);end.translate(side*.87,.055,z-Math.sign(z)*.12);parts.push(end);
  }
  for(let n=0;n<3;n++)for(const side of [-1,1]){
    const g=new T.BoxGeometry(.26,.015,.06);g.rotateY(side*.6);g.translate(.35+n*.28,.055,side*.1);parts.push(g);
  }
  const geometry=mergeGeometries(parts,false)!;parts.forEach(g=>g.dispose());
  const material=new T.ShaderMaterial({uniforms:{exitMotion:{value:1},exitTime:{value:0},exitReady:{value:0},doorSignal:{value:0}},vertexShader:'varying vec3 exitPosition;void main(){exitPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`
uniform float exitTime;
uniform float exitReady;
uniform float doorSignal;
uniform float exitMotion;
varying vec3 exitPosition;
void main(){
  // The door lamp stays steady. One travelling highlight leads the eye
  // through the three deck chevrons only once the route is open.
  float runner=.5+.5*cos(exitTime*3.1-exitPosition.x*3.8);
  float sweep=pow(runner,5.)*exitReady*exitMotion*(1.-step(.4,exitPosition.y));
  float idle=.88+.08*exitMotion*sin(exitTime*1.85);
  vec3 color=mix(vec3(.42,.27,.12),vec3(.38,.82,1.),exitReady);
  color=mix(color,mix(vec3(.60,.07,.035),vec3(.09,.52,.22),exitReady),doorSignal);
  color=color*mix(.65*idle,1.48,exitReady)+sweep*(color*1.6+vec3(.36,.44,.38));
  gl_FragColor=vec4(color,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});material.name='exit-guidance';material.userData.actorMaterial=true;applySurfacePolygonOffset(material,'flushOverlay');
  const mesh=new T.Mesh(geometry,material);mesh.name='exit-guidance';exit.add(mesh);exit.userData.signal=material;
}
export function updateExitSignal(exit:T.Group|null|undefined,time:number,ready:boolean,reducedMotion:boolean){
  const material=exit?.userData.signal as T.ShaderMaterial|undefined;if(!material)return;
  material.uniforms.doorSignal.value=exit?.userData.room40Door?1:0;
  material.uniforms.exitMotion.value=reducedMotion?0:1;
  material.uniforms.exitTime.value=reducedMotion?0:time;material.uniforms.exitReady.value=ready?1:0;
}
