import {actorSkinPosition} from '../ActorSkinning';
import * as T from 'three';
import {projectBody} from '../world/OriginalInteriorCutaways';

// Draw only the two visible suit skins into a native-density patch. Its depth
// test selects the nearest part of the suit before any alpha compositing.
const skinVertex = `
#include <common>
#include <skinning_pars_vertex>
attribute float marinePaint;
varying float shoulder;
varying vec2 suitUv;
void main(){
  suitUv=uv;
  shoulder=float(marinePaint>.5 && marinePaint<1.5);
  #include <begin_vertex>
  ${actorSkinPosition}
  gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
}`;
const revealFragment = `
uniform sampler2D suitDepth, optics, sceneDepth, sceneGeometry;
uniform vec2 screenSize;
uniform vec4 patchRect;
uniform vec3 rigColor;
uniform bool classified;
void main(){
  vec2 uv=(gl_FragCoord.xy-patchRect.xy)/patchRect.zw;
  float depth=texture2D(suitDepth,uv).r;
  if(depth>=1.)discard;
  vec2 screen=gl_FragCoord.xy/screenSize;
  float hostile=0.;
  if(classified){
    float kind=mod(floor(texture2D(sceneGeometry,screen).a*255.+.5),8.);
    hostile=step(3.5,kind)*step(kind,6.5);
    if(kind==3.||kind==7.||depth<=texture2D(sceneDepth,screen).r+.000001)discard;
  }
  gl_FragDepth=depth-.000001;
  vec2 px=1.5/patchRect.zw;
  float outside=max(max(texture2D(suitDepth,uv+vec2(px.x,0)).r,texture2D(suitDepth,uv-vec2(px.x,0)).r),
                    max(texture2D(suitDepth,uv+vec2(0,px.y)).r,texture2D(suitDepth,uv-vec2(0,px.y)).r));
  float edge=step(1.,outside);
  vec2 paint=texture2D(optics,uv).rg;
  // Frozen carapaces are pale blue like the visor. Keep the obscured
  // torso dark enough to separate the two, retaining the rig shoulder.
  vec3 base=mix(vec3(.16,.23,.27),vec3(.035,.065,.09),hostile);
  vec3 suit=mix(base,rigColor,paint.g);
  suit=mix(suit,vec3(.08,.83,.94),paint.r);
  gl_FragColor=vec4(mix(suit,vec3(.008,.014,.018),edge),mix(1.,max(edge*.95,.73+.23*max(paint.r,paint.g)),hostile));
  #include <colorspace_fragment>
}`;

// The reveal shader reads only visor and shoulder coverage from optics.
function maskTarget(width:number,height:number) {
  return new T.WebGLRenderTarget(width,height,{
    format:T.RGFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
  });
}

// The small facing patch and the annulus share one program. Local metres
// keep the brush width independent of screen size and the HUD's camera roll.
const locatorPaint = `
  float radius=length(local);
  vec3 ice=vec3(.66,.93,1.);
  vec3 shade=vec3(.003,.008,.016);
  vec3 tint;
  float alpha;
  if(radius<.3){
    // A curled, split root gathers into one sharp tip along local +Y.
    float t=clamp(local.y/.28+.5,0.,1.);
    float x=local.x/.14;
    float aa=clamp(.65*fwidth(x),.035,.25);
    float spine=.09*sin(t*5.7+time*.94)*(1.-t);
    float width=(.56+.21*sin(5.*t))*sqrt(1.-t);
    float ink=stroke(x-spine,width,aa);
    float cut=stroke(x-spine+.21*(1.-t),.19*(1.-t),aa);
    float split=cut*(1.-smoothstep(.21,.57,t));
    float flare=smoothstep(.15,.83,t)*(.76+.24*sin(time*1.9));
    tint=mix(vec3(.13,.46,.54),ice,.63+.37*flare);
    alpha=ink*(1.-.91*split)*smoothstep(.0,.24,t)*(1.-smoothstep(.93,1.,t));
  }else{
    float a=atan(local.y,local.x);
    // Let the glints drift within three unequal pools of reflected light.
    float weave=sin(3.*a+.61*sin(2.*a)+.23*sin(time*.89));
    float grain=sin(11.*a+1.4*weave+.35*cos(time*1.2));
    float sheen=smoothstep(.5,.99,weave)*(.54+.46*sin(2.*a-time*1.73));
    float glint=sheen*smoothstep(-.3,.96,grain);
    float d=radius-.568-.007*weave-.003*grain;
    float aa=clamp(.65*fwidth(radius),.003,.022);
    float band=stroke(d,.031+.007*grain+.008*sheen,aa);
    float bristle=stroke(d-.048-.011*grain,.008,aa)*sheen;
    float wash=smoothstep(.50,.523,radius)*(1.-smoothstep(.512,.647,radius));
    float light=max(band*(.82+.21*weave+.18*glint),.82*bristle);
    tint=mix(shade,mix(ice,vec3(1.),glint),max(band,bristle));
    alpha=max(.29*wash,light);
  }
  gl_FragColor=vec4(tint,opacity*.34*min(1.,alpha));
`;

const contactPaint = `
  // Signed angle is measured from the real incoming bearing. The contact
  // stays fixed as heat spreads outwards along the two ragged ends.
  float x=atan(local.y,local.x)/.55;
  float y=(length(local)-.775)/.135;
  float aa=clamp(.62*fwidth(y),.025,.21);
  float u=abs(x);
  float tooth=sin(17.*x+1.35*sin(8.*x)-time*2.7);
  float grain=sin(33.*x+tooth*1.2+time*3.1);
  float taper=sqrt(max(0.,1.-u))*(1.-smoothstep(.62,1.,u));
  float shoulder=.56+.065*tooth+.034*grain+.074*x;
  float axis=.064*tooth+.034*grain+.095*x;
  float d=y-axis;
  float pressure=1.-smoothstep(.06,.77,time);
  float width=taper*(shoulder+.085*pressure);
  float rim=stroke(d,width+.109*taper,aa);
  float paint=stroke(d,width,aa);
  float flare=1.-smoothstep(.02,.38,abs(u-.48*time));
  float hot=stroke(d-.16*width,width*(.29+.15*flare),aa);
  // Two fine hairs peel away from opposite sides of the hot centre.
  float upper=1.-smoothstep(.09,.57,abs(x-.39));
  float lower=1.-smoothstep(.04,.48,abs(x+.37));
  float flick=stroke(y-.38-.47*x-.075*grain,.10*upper,aa);
  flick=max(flick,stroke(y+.24-.52*x-.063*tooth,.08*lower,aa));
  vec3 base=mix(vec3(.15,.008,.004),vec3(1.,.165,.027),paint);
  vec3 heat=mix(vec3(1.,.29,.072),vec3(1.,.78,.37),flare*(.32+.68*pressure));
  vec3 tint=mix(base,heat,max(hot,.86*flick));
  float alpha=max(rim,.89*flick)*(1.-smoothstep(.86,1.,u));
  gl_FragColor=vec4(tint,opacity*alpha);
`;

function beaconPaint(name:string,paint:string){
  const material=new T.ShaderMaterial({
    name,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0},opacity:{value:1}},
    vertexShader:`varying vec2 local;
      void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 local;
      uniform float time,opacity;
      float stroke(float distanceToSpine,float width,float aa){
        return (1.-smoothstep(width-aa,width+aa,abs(distanceToSpine)))*min(1.,width/aa);
      }
      void main(){
        ${paint}
        #include <colorspace_fragment>
      }`,
  });
  // Keep the material opacity used by the body-only review and warning fade.
  material.onBeforeRender=()=>{material.uniforms.opacity.value=material.opacity;};
  return material;
}

/** A quiet suit locator and borrowed-skin silhouette keep the marine findable in a crowd. */
export class PlayerBeacon {
  readonly root = new T.Group();
  readonly maskScene=new T.Scene();
  private activeMask=maskTarget(1,1);
  private spareMask?:T.WebGLRenderTarget;
  get target(){return this.activeMask;}
  private readonly skinMaterial=new T.ShaderMaterial({vertexShader:skinVertex,fragmentShader:`uniform sampler2D glow;varying vec2 suitUv;varying float shoulder;
    void main(){vec3 c=texture2D(glow,suitUv).rgb;gl_FragColor=vec4(smoothstep(.015,.12,c.b-c.r),shoulder,0.,1.);}`,uniforms:{glow:{value:null}},toneMapped:false});
  private readonly material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthFunc:T.GreaterDepth,toneMapped:false,
    uniforms:{patchRect:{value:new T.Vector4()},screenSize:{value:new T.Vector2()},suitDepth:{value:this.target.depthTexture},optics:{value:this.target.texture},sceneDepth:{value:null},sceneGeometry:{value:null},classified:{value:false},rigColor:{value:new T.Color()}},
    vertexShader:`uniform vec4 patchRect;uniform vec2 screenSize;void main(){gl_Position=vec4((patchRect.xy+uv*patchRect.zw)/screenSize*2.-1.,0.,1.);}`,fragmentShader:revealFragment});
  private readonly quad=new T.Mesh(new T.PlaneGeometry(2,2),this.material);
  private readonly sources:Array<{source:T.SkinnedMesh,copy:T.SkinnedMesh}>=[];
  private readonly projection=new Float64Array(6);
  private readonly point=new T.Vector3();
  renderMask(renderer:T.WebGLRenderer,camera:T.Camera,body:{x:number;y:number;radius:number},height:number,depth:T.DepthTexture|null,geometry:T.Texture|null,rig:number){
    const u=this.material.uniforms,screen=renderer.getDrawingBufferSize(u.screenSize.value);
    projectBody({...body,radius:body.radius+32},height+.45,camera,this.point,this.projection,0);
    const [left,bottom,right,top]=this.projection;
    const x=Math.floor((left+1)*screen.x*.5)-3,y=Math.floor((bottom+1)*screen.y*.5)-3;
    const w=Math.ceil(((right-left)*screen.x*.5+8)/64)*64,h=Math.ceil(((top-bottom)*screen.y*.5+8)/64)*64;
    // Camera motion often oscillates across a 64-pixel boundary. Keep
    // the previous allocation, never the previous pose or its screen UVs.
    if(this.activeMask.width!==w||this.activeMask.height!==h){
      if(this.activeMask.width===1){
        this.activeMask.setSize(w,h);
      }else{
        const next=this.spareMask??maskTarget(w,h);
        if(next.width!==w||next.height!==h)next.setSize(w,h);
        this.spareMask=this.activeMask;
        this.activeMask=next;
      }
      u.suitDepth.value=this.activeMask.depthTexture;
      u.optics.value=this.activeMask.texture;
    }
    this.target.viewport.set(-x,-y,screen.x,screen.y);
    u.patchRect.value.set(x,y,w,h);u.rigColor.value.setHex(rig);
    u.sceneDepth.value=depth;u.sceneGeometry.value=geometry;u.classified.value=!!depth&&!!geometry;
    this.material.depthTest=!u.classified.value;
    for(const {copy,source} of this.sources){
      copy.visible=source.visible;copy.matrix.copy(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;
      copy.bindMatrix.copy(source.bindMatrix);copy.bindMatrixInverse.copy(source.bindMatrixInverse);
    }
    const previous=renderer.getRenderTarget();renderer.setRenderTarget(this.target);
    try{renderer.render(this.maskScene,camera);}finally{renderer.setRenderTarget(previous);}
  }

  /** Only borrow post attachments for this HUD draw. A later warmup can
   * otherwise upload the retired scene depth again after a tier change. */
  releaseSceneTextures(){
    const u=this.material.uniforms;
    u.sceneDepth.value=null;
    u.sceneGeometry.value=null;
    u.classified.value=false;
  }

  private readonly locatorMaterial=beaconPaint('marine-locator',locatorPaint);
  private readonly ring = new T.Mesh(new T.RingGeometry(.50,.66,48),this.locatorMaterial);
  private readonly direction = new T.Mesh(new T.PlaneGeometry(.28,.28),this.locatorMaterial);
  private readonly hitMaterial=beaconPaint('marine-impact',contactPaint);
  private readonly hitArc=new T.Mesh(new T.RingGeometry(.64,.91,20,1,-.55,1.1),this.hitMaterial);
  get warmupMeshes() { return [this.root, this.ring, this.direction, this.hitArc]; }
  private hitLife=0;
  private locatorOpacity=1;
  private hitAngle=0;
  private hitStrength=1;
  private disposed = false;

  constructor(player:T.Object3D,scene?:T.Scene){
    this.root.name='marine-readability-beacon';this.root.renderOrder=0;
    player.updateWorldMatrix(true,true);
    player.traverse(object=>{
      if(!(object instanceof T.SkinnedMesh))return;
      const copy=new T.SkinnedMesh(object.geometry,this.skinMaterial);
      copy.bind(object.skeleton,object.bindMatrix);copy.matrixAutoUpdate=false;copy.frustumCulled=false;
      this.skinMaterial.uniforms.glow.value=(object.material as T.MeshStandardMaterial).emissiveMap;
      this.sources.push({source:object,copy});this.maskScene.add(copy);
    });
    this.quad.renderOrder=23;this.quad.frustumCulled=false;this.root.add(this.quad);
    this.ring.rotation.x=-Math.PI/2;this.ring.renderOrder=24;
    this.direction.renderOrder=26;
    this.hitMaterial.opacity=0;
    this.hitArc.rotation.x=-Math.PI/2;this.hitArc.renderOrder=27;
    this.root.add(this.ring,this.direction,this.hitArc);scene?.add(this.root);
  }

  /** Incoming side comes from the native damage receipt; the stable arc avoids motion flashes. */
  hit(angle:number,strength=1){this.hitAngle=angle;this.hitLife=.32;this.hitStrength=T.MathUtils.clamp(strength,0,1);}

  /** Place the locator and incoming-hit marker in the final HUD pass. */
  update(player:T.Object3D,angle:number,hidden=false,warning=false,dt=0,blackout=false,reveal=true,reducedMotion=false,overlap=0){
    this.quad.visible=reveal;
    this.root.visible=!hidden&&!this.disposed;if(!this.root.visible){this.hitLife=0;return;}
    // Warnings start and end constantly in a crowd; ease the locator so it dims instead of blinking.
    const locatorTarget=(warning?(blackout?.55:.22):1)+overlap*(warning?.84:1);
    this.locatorOpacity+=(locatorTarget-this.locatorOpacity)*Math.min(1,dt*(locatorTarget<this.locatorOpacity?14:overlap>0?24:5));
    if(Math.abs(locatorTarget-this.locatorOpacity)<.005)this.locatorOpacity=locatorTarget;
    this.locatorMaterial.opacity=this.locatorOpacity;
    if(!reducedMotion)this.locatorMaterial.uniforms.time.value+=dt;
    this.hitLife=Math.max(0,this.hitLife-dt);
    // HUD preparation compiles constructor-owned materials even while hidden.
    this.hitArc.visible=this.hitLife>0&&this.hitStrength>0;
    const hold=T.MathUtils.smoothstep(this.hitLife,0,.24);
    this.hitMaterial.opacity=this.hitStrength*hold*.92;
    this.hitMaterial.uniforms.time.value = reducedMotion ? .36 : 1 - this.hitLife / .32;
    this.hitArc.position.set(player.position.x,.09,player.position.z);
    this.hitArc.rotation.z=-this.hitAngle;
    this.ring.position.set(player.position.x,.055,player.position.z);
    this.direction.position.set(player.position.x+Math.cos(angle)*.78,.08,player.position.z+Math.sin(angle)*.78);
    this.direction.rotation.set(Math.PI/2,0,angle-Math.PI/2);
  }

  dispose(){
    if(this.disposed)return;this.disposed=true;
    this.hitArc.geometry.dispose();this.hitMaterial.dispose();
    this.maskScene.clear();this.sources.length=0;this.target.dispose();this.spareMask?.dispose();this.skinMaterial.dispose();this.quad.geometry.dispose();
    this.material.dispose();this.ring.geometry.dispose();this.direction.geometry.dispose();this.locatorMaterial.dispose();
    this.root.clear();this.root.removeFromParent();
  }
}
