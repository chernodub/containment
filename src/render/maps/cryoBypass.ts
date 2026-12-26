import * as T from 'three';
import type {MapFrame,MapWash} from './contract';
import {setMapWashes} from './light';
import {Fittings,print,smooth,text} from './campaignProps';
import {articulate,pivot,pose} from './hardware';

const U=32,steel=0xc7d7d2,gunmetal=0x304350,brass=0xe5ae5f,red=0xe75d2e;

/** Salvaged mechanical manometer threaded into the open drain. Its needle
 * can move even when the control circuit on the other side has been cut. */
function pressureGauge(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const dial=canvas.getContext('2d')!;
 dial.translate(128,128);
 dial.fillStyle='#0c2430';dial.fillRect(-128,-128,256,256);
 for(let i=0;i<=28;i++){
  dial.save();
  dial.rotate((i-14)*.146);
  dial.fillStyle=i<8?'#ff8b48':i<18?'#f3edc6':'#64ffde';
  dial.fillRect(-3,-121,6,i%4?15:27);
  dial.restore();
 }
 dial.font='700 54px "Barlow Condensed", sans-serif';
 dial.fillStyle='#e3f7ef';dial.textAlign='center';dial.fillText('CRYO',0,78,145);
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 const face=new T.Mesh(new T.CircleGeometry(.467,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:texture}));
 face.name='cryo-dial';
 face.userData.ragdollCollision=false;
 face.position.y=.127;
 const parts=new Fittings();
 parts.drum(gunmetal,0,-.116,0,.37,.295,32);
 parts.drum(steel,0,0,0,.527,.19,40);
 parts.drum(gunmetal,0,.098,0,.488,.046,40);
 parts.part(new T.TorusGeometry(.493,.031,7,40).rotateX(Math.PI/2).translate(0,.091,0),brass);
 for(let i=0;i<6;i++)parts.drum(brass,.409*Math.cos(i*Math.PI/3),-.101,.409*Math.sin(i*Math.PI/3),.038,.064,6);
 const body=parts.mesh('cryo-manometer');
 body.add(face);
 body.position.set(1017/U,1.746,479/U);
 body.rotation.x=.39;
 parts.box(red,0,.153,-.14,.043,.023,.515);
 parts.box(0xfff4c0,0,.156,-.347,.031,.026,.153);
 parts.drum(brass,0,.166,0,.076,.064,16);
 parts.drum(gunmetal,0,.193,0,.04,.043,8);
 const needle=parts.mesh('flow-needle');
 body.add(needle);
 return {body,needle,texture};
}

/** A line tag clamped around the vertical run of the graft. Cant the
 * enamel face out over the water so the raised seam remains visible. */
function brakeTag(mount:Fittings){
 const x=887/U,z=486/U;
 for(const side of [-1,1]){
  mount.part(new T.TorusGeometry(.292,.029,7,24).translate(x,1.09,z+side*.078),steel);
 }
 mount.box(gunmetal,x-.32,1.12,z,.215,.16,.265,.022);
 const parts=new Fittings();
 parts.box(steel,0,0,0,1.047,.096,.406,.033);
 parts.box(gunmetal,0,.04,0,1.019,.077,.374,.019);
 for(const side of [-1,1]){
  parts.drum(brass,side*.469,.081,0,.029,.04,6);
  parts.drum(gunmetal,side*.469,.098,0,.013,.019,6);
 }
 const tag=parts.mesh('brake-band');
 const face=print('brake-feed',.866,.311,0xf4c172,c=>{
  text(c,'BRAKE',256,191,181,429,'#132432');
 });
 face.rotation.x=-Math.PI/2;
 face.position.y=.082;
 tag.add(face);
 tag.position.set(x-.849,1.138,z);
 tag.rotation.x=.536;
 return tag;
}

/** The stitch in the original GLB is continuous around the elbow and
 * disappears below the grate. Follow the graft back to the copper tee. */
function illuminateGraft(model:T.Group){
 const flow=new T.Uniform(new T.Vector2(-2,0));
 model.getObjectByName('sleeve')?.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.material.name!=='wet-resin')return;
  const m=o.material as T.MeshStandardMaterial;
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+':graft';
  m.onBeforeCompile=(shader,renderer)=>{
   previous.call(m,shader,renderer);
   shader.uniforms.graft=flow;
   shader.vertexShader='uniform vec2 graft;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(graft.x>-1.5){
     vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
     float run=clamp((max(0.,520.-p.z*32.)+max(0.,p.x*32.-887.))/123.,0.,1.);
     float chill=graft.x-.75*run;
     float crest=1.-smoothstep(.0,.25,abs(chill));
     vec3 flush=vec3(.69,.13,.024)*graft.y;
     vColor.rgb=mix(vColor.rgb+flush,vColor.rgb*.42+vec3(.02,.175,.235),smoothstep(-.05,.26,chill))
        +vec3(.17,1.33,1.18)*crest;
    }
   `);
  };
 });
 return flow.value;
}

export function cryoBypass(model:T.Group,ordinary:readonly MapWash[]){
 const hardware=new T.Group();
 hardware.name='watch-bypass';hardware.visible=false;
 model.add(hardware);
 const gauge=pressureGauge(),flow=illuminateGraft(model);
 const parts=new Fittings();
 parts.drum(brass,1017/U,.931,466/U,.116,.61,12);
 parts.drum(gunmetal,1017/U,.793,466/U,.2,.11,8);
 const elbow=new T.CatmullRomCurve3([
  new T.Vector3(1017/U,1.12,466/U),new T.Vector3(1017/U,1.36,466/U),
  new T.Vector3(1017/U,1.44,469/U),new T.Vector3(1017/U,1.54,477/U),
 ]);
 parts.part(new T.TubeGeometry(elbow,12,.098,10),steel);
 const tag=brakeTag(parts);
 const support=parts.mesh('cryo-gauge-feed');
 // A folding extension on the square drive of the lower handwheel.
 parts.drum(gunmetal,0,0,0,.142,.133,8);
 parts.drum(brass,0,.086,0,.092,.068,6);
 parts.box(red,0,.03,0,1.015,.104,.125,.023);
 for(const x of [-.45,.45]){
  parts.drum(steel,x,.083,0,.066,.213,12);
  parts.drum(0xf1d998,x,.135,0,.08,.113,12);
 }
 const key=pivot('cryo-handwheel',949/U,1.79,508/U);
 key.add(parts.mesh('cryo-valve-drive'));
 // The baked spokes, rim and square drive rotate. The witness strip
 // remains pinned to the stationary stop behind them.
 const activate=articulate(model,[key],(p,finish)=>{
  if(finish==='paint'&&p.y>1.56&&p.y<1.795&&Math.hypot(p.x*U-949,p.z*U-508)<12)return key;
 });
 hardware.add(gauge.body,support,tag);
 const lamp={x:949/U,z:508/U,width:.73,depth:.67,soft:1.55,color:0xff9f40,strength:1};
 const lights=[lamp,ordinary[0]];
 const warm=new T.Color(0xff9242),cold=new T.Color(0x66ffec),tint=new T.Color();
 let follow=0;
 function update(frame:MapFrame){
  const scene=frame.campaign;
  const changed=activate(!!scene);
  if(!scene){
   if(hardware.visible)setMapWashes(ordinary);
   hardware.visible=false;
   flow.x=-2;
   follow=0;
   return changed;
  }
  hardware.visible=true;
  const restoring=scene.beat==='brake-flow';
  const after=scene.beat==='brake-cold'||(scene.stage==='combat'&&frame.cleared);
  const t=restoring?scene.seconds:after?3:-1;
  const reduced=frame.reducedMotion;
  const turn=reduced?+(t>=.94):smooth(t,.14,.94),coldLine=smooth(t,1.4,2.77);
  const exert=reduced?0:Math.sin(smooth(t,.06,1.01)*Math.PI);
  const tremor=reduced?0:Math.sin(17*t)*(1-smooth(t,2.1,2.95))*coldLine;
  const angle=turn*Math.PI/2+.11*exert;
  const moved=angle!==key.rotation.y;
  key.rotation.y=angle;
  gauge.needle.rotation.y=1.69-coldLine*3.23+.085*tremor;
  pose(key);pose(gauge.needle);
  const clock=scene.stage==='combat'?frame.time:scene.time;
  const pulse=reduced?0:.5+.5*Math.sin(3.1*clock);
  flow.set(t-.74,(.23+.33*pulse)*(1-coldLine));
  // The key moves first. Light runs along the repaired line, across the
  // valves and finally up the gauge stem. The ship's eye follows the turn.
  const trail=smooth(t,.84,2.6);
  lamp.x=(reduced?949+68*coldLine:949-62*turn+130*trail)/U;
  lamp.z=(508-49*turn+20*trail)/U;
  lamp.color=tint.copy(warm).lerp(cold,smooth(t,.56,1.24)).getHex();
  lamp.strength=scene.stage==='combat'?.74:1.38+1.12*pulse*(1-coldLine)+3.1*turn*(1-coldLine);
  setMapWashes(lights);
  follow=reduced?0:-.27*smooth(t,1.96,2.94);
  return changed||moved;
 }
 return {update,get follow(){return follow;},dispose:()=>gauge.texture.dispose()};
}
