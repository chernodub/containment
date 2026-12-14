import * as T from 'three';
import type {AttackEffectOptions} from './AttackEffects';
import {GRAPHIC_COMBUSTION_GLSL} from './abilities/GraphicLanguage';
export type AfflictionStatus={chilled:boolean;burning:boolean;poisoned?:boolean;chillStacks?:number;frozen?:boolean;shocked?:boolean};
export const NO_AFFLICTION:AfflictionStatus={chilled:false,burning:false,poisoned:false,frozen:false,chillStacks:0};
type Attachment={status:AfflictionStatus;span:number;height:number;phase:number};
let serial=0;
/** Actor-local state only. GPU resources belong to the renderer, not pooled actors. */
export function afflictionEffects(root:T.Group,span:number,height:number){
 const data:Attachment={status:NO_AFFLICTION,span,height,phase:serial++*.713};root.userData.affliction=data;
 const frost={value:0};
 root.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial){
  if(m.defines?.BROOD_PLANES || m.defines?.BRUTE_PLANES)continue;
  const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey();
  m.onBeforeCompile=(shader,renderer)=>{previous.call(m,shader,renderer);shader.uniforms.statusFrost=frost;
   shader.vertexShader='varying vec3 statusPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstatusPosition = position;');
   shader.fragmentShader='uniform float statusFrost; varying vec3 statusPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // Chilled palettes retain hue and categorical ink. Ice gathers at the feet;
    // upper anatomy receives only a restrained cool cast, never a pale cap.
    float frostAmount=.12*statusFrost;
    float frostLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    vec3 glaze=mix(diffuseColor.rgb,vec3(frostLuma),frostAmount)*mix(vec3(1.0),vec3(.70,1.0,1.18),statusFrost);
    float frostLower=${shader.vertexShader.includes('varying float vActorRegion;')?'step(4.5,vActorRegion)*step(vActorRegion,5.5)':'0.0'};
    diffuseColor.rgb=mix(glaze,glaze*vec3(.76,1.04,1.16),frostLower*statusFrost*.24);
   `).replace('#include <opaque_fragment>',`
    float frostEdge=pow(1.0-clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),5.0);
    #ifdef HAS_CREATURE_LANTERN
    vec3 icyShell=max(outgoingLight-lanternEmission,vec3(0.));
    float iceValue=dot(icyShell,vec3(.2126,.7152,.0722));
    outgoingLight=lanternEmission+mix(icyShell,iceValue*vec3(.56,1.09,1.36),statusFrost*.52);
    #endif
    if(statusFrost>.001){
      // A dusting catches the tops of the plates. Keep the original painted
      // occlusion in the joints so overlapping frozen bodies stay distinct.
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
   `);};m.customProgramCacheKey=()=>previousKey+':actor-frost-v8';m.needsUpdate=true;
 }});
 return {set(status:AfflictionStatus){data.status=status;frost.value=status.frozen?1:status.chilled?Math.min(3,Math.max(1,status.chillStacks??1))*.29:0;},animate(_time:number){},reset(frozenBody=false){data.status=NO_AFFLICTION;frost.value=frozenBody?1:0;}};
}
const vertex=`attribute float particleAlpha;varying float opacity;attribute vec4 atlas; varying vec2 texUV; varying vec2 localUV;
void main(){opacity=particleAlpha;texUV=atlas.xy+uv*atlas.zw;localUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`;
/** Five shared draws at most: flame, toxic vapor, droplets, ice and embers. */
export class AfflictionBatches{
 readonly root=new T.Group();
 private meshes:T.InstancedMesh[]=[];private textures:T.Texture[]=[];private dummy=new T.Object3D();private pos=new T.Vector3();private color=new T.Color();
 private fire:T.InstancedMesh;private poison:T.InstancedMesh;private ice:T.InstancedMesh;private drops:T.InstancedMesh;private embers:T.InstancedMesh;
 private uploads:Array<{mesh:T.InstancedMesh;attributes:Array<{attribute:T.BufferAttribute;range:{start:number;count:number}}>}> = [];
 private options:AttackEffectOptions={};
 constructor(loader?:T.TextureLoader,private capacity=128){
  const atlas=(name:string,cols:number,rows:number,tint:T.Color,fire=false)=>{
   const texture=loader?.load(`${import.meta.env.BASE_URL}assets/vfx/${name}.png`)??new T.Texture();texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;this.textures.push(texture);
   const count=capacity*(fire?6:4),geometry=new T.PlaneGeometry(1,1);geometry.setAttribute('atlas',new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage));
   geometry.setAttribute('particleAlpha',new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage));
   // Authored RGBA contains bright RGB outside its silhouette. Never derive coverage from RGB.
   texture.colorSpace=fire?T.SRGBColorSpace:T.NoColorSpace;
   const material=new T.ShaderMaterial({uniforms:{map:{value:texture},tint:{value:tint},flashScale:{value:1}},vertexShader:vertex,fragmentShader:`uniform sampler2D map;uniform vec3 tint;uniform float flashScale;varying float opacity;varying vec2 texUV;varying vec2 localUV;
${GRAPHIC_COMBUSTION_GLSL}
void main(){vec4 s=texture2D(map,texUV,1.5);float edge=smoothstep(0.0,.12,localUV.y)*smoothstep(0.0,.06,localUV.x)*smoothstep(0.0,.06,1.0-localUV.x);float a=graphicCoverage(s.a)*${fire?'.68':'.48'}*edge*opacity;if(a<.008)discard;gl_FragColor=vec4(${fire?'graphicCombustion(s)*flashScale':'graphicSmoke(s,tint)'},a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,blending:T.NormalBlending});
   const mesh=this.batch(geometry,material,count);mesh.userData.grid=[cols,rows];return mesh;
  };
  this.fire=atlas('Flame02',16,4,new T.Color(1,.5,.1),true);this.poison=atlas('WispySmoke02',8,8,new T.Color(.08,.36,.012));
  this.ice=this.batch(new T.OctahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x74a5b4,roughness:.58,metalness:0,transparent:true,opacity:.58,flatShading:true,depthWrite:false}),capacity*10);
  this.drops=this.batch(new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({color:0x81b94b,emissive:0x345918,emissiveIntensity:.4,roughness:.2}),capacity*4);
  const emberGeometry=new T.PlaneGeometry(1,1);emberGeometry.setAttribute('particleAlpha',new T.InstancedBufferAttribute(new Float32Array(capacity*6),1).setUsage(T.DynamicDrawUsage));
  this.embers=this.batch(emberGeometry,new T.ShaderMaterial({vertexShader:`attribute float particleAlpha;varying float opacity;varying vec2 localUV;void main(){opacity=particleAlpha;localUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,fragmentShader:`varying float opacity;varying vec2 localUV;
void main(){vec2 p=localUV*2.0-1.0;float edge=.72+.12*sin(p.y*9.0+p.x*5.0);float a=(1.0-smoothstep(.15,edge,length(p)))*opacity*.5;if(a<.008)discard;gl_FragColor=vec4(1.0,.42,.08,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide}),capacity*6);
  this.root.name='shared-affliction-batches';
  for(const mesh of this.meshes){const attributes=[mesh.instanceMatrix,mesh.geometry.getAttribute('atlas'),mesh.geometry.getAttribute('particleAlpha')];if(mesh===this.ice&&mesh.instanceColor)attributes.push(mesh.instanceColor);
   this.uploads.push({mesh,attributes:attributes.filter((attribute):attribute is T.BufferAttribute=>attribute instanceof T.BufferAttribute).map(attribute=>({attribute,range:{start:0,count:0}}))});
  }
 }
 /** Low tier reduces sprites while preserving every status cue and frozen/chill distinction. */
 setOptions(options:AttackEffectOptions){this.options={...this.options,...options};(this.fire.material as T.ShaderMaterial).uniforms.flashScale.value=.35+.65*T.MathUtils.clamp(this.options.flashIntensity??1,0,1);}
 private batch(g:T.BufferGeometry,m:T.Material,n:number){const mesh=new T.InstancedMesh(g,m,n);mesh.count=0;mesh.setColorAt(0,new T.Color(0xffffff));mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(mesh);this.meshes.push(mesh);return mesh;}
 private put(mesh:T.InstancedMesh,x:number,y:number,z:number,sx:number,sy:number,sz:number,camera?:T.Camera,angle=0){
  const d=this.dummy;d.position.set(x,y,z);d.scale.set(sx,sy,sz);if(camera)d.quaternion.copy(camera.quaternion);else if(mesh===this.ice)d.rotation.set(0,angle,0);else d.rotation.set(angle*.3,angle,angle*.2);d.updateMatrix();mesh.setMatrixAt(mesh.count++,d.matrix);
 }
 private card(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,time:number,camera:T.Camera,alpha:number){
  const [cols,rows]=mesh.userData.grid,frame=Math.floor(time*24)%64,a=mesh.geometry.getAttribute('atlas') as T.InstancedBufferAttribute;
  // TextureLoader flips PNG vertically; authored frames run left-to-right, top-to-bottom.
  const image=(mesh.material as T.ShaderMaterial).uniforms.map.value.image;
  const ix=.5/(image?.width??2048),iy=.5/(image?.height??1024);
  a.setXYZW(mesh.count,(frame%cols)/cols+ix,1-(Math.floor(frame/cols)+1)/rows+iy,1/cols-2*ix,1/rows-2*iy);mesh.geometry.getAttribute('particleAlpha').setX(mesh.count,alpha);this.put(mesh,x,y,z,w,h,1,camera);
 }
 update(roots:Iterable<T.Object3D>,camera:T.Camera,time:number,abilityOwners?:{has(root:T.Object3D):boolean}){
  if(this.options.reducedMotion)time=0;const low=this.options.tier==='low',poisonCount=low?2:4,emberCount=low?2:6,dropCount=low?2:4;
  for(const mesh of this.meshes)mesh.count=0;let actors=0;
  for(const root of roots){const d=root.userData.affliction as Attachment|undefined;if(!d||!root.visible)continue;const s=d.status;if(!(s.burning||s.poisoned||s.chilled||s.frozen))continue;if(actors++>=this.capacity)break;
   root.getWorldPosition(this.pos);const {x,y,z}=this.pos,r=d.span*.29,h=d.height,t=time+d.phase;
   // Stagger short buoyant tongues and slower vapor wisps. Fade before wrapping the
   // presentation-clock cycle, so replenishment never pops a full rectangular card.
   if(s.burning&&!abilityOwners?.has(root)){
    // The ability owner has a finite target budget. Keep overflow burns local and legible.
    const phase=t%1;
    this.card(this.fire,x+Math.cos(d.phase)*r*.85,y+h*.46,z+Math.sin(d.phase)*r*.85,
     Math.min(.61,r*.89),Math.min(.83,h*.58),t,camera,.72+.18*Math.sin(phase*Math.PI*2));
    for(let i=0;i<emberCount;i++){const p=(t/(.55+(i%3)*.08)+i/emberCount)%1,a=i*2.4+d.phase,size=.018+(i%3)*.006;
    this.embers.geometry.getAttribute('particleAlpha').setX(this.embers.count,Math.sin(p*Math.PI)*(1-p));
    this.put(this.embers,x+Math.cos(a+p)*r*.7,y+h*(.55+p*.65),z+Math.sin(a+p*.4)*r*.6,size*(1-p*.4),size*1.7*(1-p*.4),1,camera);
   }}
   if(s.poisoned){for(let i=0;i<poisonCount;i++){const p=(t/(1.4+i*.15)+i/poisonCount)%1,a=i*2.399+d.phase,spread=.45+p*.25;
    this.card(this.poison,x+Math.cos(a)*r*spread,y+h*(.3+p*.4),z+Math.sin(a)*r*spread,d.span*(.22+p*.06),h*(.5+p*.2),t*.7+i*.7,camera,Math.sin(p*Math.PI));
   }for(let i=0;i<dropCount;i++){const p=(t*.65+i/dropCount)%1,a=i*2.4+d.phase;
    const bead=Math.sin(Math.PI*p)*.054;
    this.put(this.drops,x+Math.cos(a)*r*.93,y+h*(1-p*p)*.8+.05,z+Math.sin(a)*r*.93,bead,bead*(1+p*1.4),bead);}}
   if((s.frozen||s.chilled)&&!abilityOwners?.has(root)){
    const n=s.frozen?(low?6:10):Math.min(3,Math.max(1,s.chillStacks??1))*(low?1:2);
    for(let i=0;i<n;i++){
     const a=i*2.399+d.phase,large=s.frozen?1:.82+Math.sin(t*3.2+i*.8)*.08;
     // Reuse the same ice draw: one low patch and short outboard foot crystals.
     // No pale sleeves or crown can cover the family organ, head or mandibles.
     if(i===0)this.put(this.ice,x,y+.022,z,r*1.16*large,.018,r*1.04*large,undefined,a);
     else this.put(this.ice,x+Math.cos(a)*r,y+h*(.065+(i%2)*.025),z+Math.sin(a)*r,Math.min(.075,d.span*.05)*large,Math.min(.14,h*.13)*large,Math.min(.095,d.span*.065)*large,undefined,a);
     this.color.setHex(i%3?0x77b5c8:0xa6d3df);this.ice.setColorAt(this.ice.count-1,this.color);
    }
   }
  }
  // Only the live prefix was written. Reuse range records because Three clears the list
  // after uploading, and addUpdateRange would allocate a new object for every buffer/frame.
  for(const {mesh,attributes} of this.uploads){if(!mesh.count)continue;for(const {attribute,range} of attributes){range.count=mesh.count*attribute.itemSize;attribute.updateRanges[0]=range;attribute.updateRanges.length=1;attribute.needsUpdate=true;}}
 }
 get counts(){return{fire:this.fire.count,poison:this.poison.count,ice:this.ice.count,drops:this.drops.count,embers:this.embers.count};}
 clear(){for(const mesh of this.meshes)mesh.count=0;}
 dispose(){for(const mesh of this.meshes){mesh.geometry.dispose();(mesh.material as T.Material).dispose();}for(const t of this.textures)t.dispose();this.root.removeFromParent();}
}
