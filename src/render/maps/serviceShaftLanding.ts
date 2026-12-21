import * as T from 'three';
import {setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {litByMap} from './light';
import {loadMapModel,shine} from './model';
import {hatchGlow} from './hatches';

const U=32;

/** Rolled stock on the removable panels. The two wheels share an axle, so
 * their swept radii differ by the track width even on the turn into the lift. */
function runningSurface(){
 const plate=litByMap(new T.MeshStandardMaterial({
  name:'shaft-stock',vertexColors:true,roughness:.7,metalness:.18,
 }));
 plate.userData.mapFinish=true;
 const compile=plate.onBeforeCompile,key=plate.customProgramCacheKey();
 plate.customProgramCacheKey=()=>key+':shaft-stock';
 plate.onBeforeCompile=(shader,renderer)=>{
  compile.call(plate,shader,renderer);
  shader.vertexShader='varying vec2 vStock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vStock=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 vStock;
   float chip(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(chip(i),chip(i+vec2(1.,0.)),f.x),
               mix(chip(i+vec2(0.,1.)),chip(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vStock*32.;
   float mottling=grain(vStock*3.1);
   float brush=grain(vStock*vec2(8.,29.));
   float grit=grain(vStock*24.);
   vec2 east=max(p-vec2(806.,536.),0.);
   vec2 west=max(vec2(421.,729.)-p,0.);
   float radius=p.x<421. ? 101.-length(west) : length(east)-92.;
   float path=smoothstep(514.,530.,p.y)*(1.-smoothstep(733.,843.,p.y));
   float tyre=abs(abs(radius+2.6*(mottling-.5))-21.);
   float scrub=path*(1.-smoothstep(5.,14.,tyre));
   // Transverse slip leaves a dark, wide shoulder. Only intermittent
   // scratches at the centre of it polish through to the underlying steel.
   float score=grain(vec2((p.x+.4*p.y)*.056,radius*1.14));
   float polish=scrub*smoothstep(.71,1.3,score+.83*mottling+.26*grit)
              *(1.-smoothstep(1.6,6.,tyre));
   // Pressed cross ribs survive on the two bronze shoulders. Their rounded
   // crests disappear where boots step across to the wheel bed.
   vec2 q=abs(p-vec2(664.,628.));
   float shoulder=step(q.x,168.)*step(q.y,100.)*smoothstep(54.,60.,q.y);
   float tooth=fract((p.x+.35*q.y)/6.)-.5;
   float aa=clamp(fwidth(p.x)/6.,.04,.24);
   float grip=shoulder*(1.-smoothstep(.15-aa,.15+aa,abs(tooth)));
   // Shallow anti-slip teeth on the replaceable bed. Flecks are worn
   // level in the wheel tracks and left rough between them.
   vec2 cell=vec2(p.x+p.y,p.x-p.y)/7.;
   vec2 relief=abs(fract(cell)-.5);
   float bed=step(q.x,168.)*step(q.y,54.);
   float bite=(1.-smoothstep(.15,.31,relief.x+.4*relief.y))*bed*(1.-.91*scrub);
   // Only the first footfall within the pressure door still carries coolant.
   float film=length((p-vec2(1291.,448.))/vec2(53.,59.))+.38*(mottling-.5)+.1*(brush-.5);
   float wet=1.-smoothstep(.60,.76,film);
   float edge=1.-smoothstep(0.,.047,abs(.68-film));
   diffuseColor.rgb*=.72+.12*brush+.20*mottling+.24*grit+.29*grip+.23*bite-.35*scrub;
   diffuseColor.rgb+=vec3(.135,.119,.09)*polish;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.117,.127),.88*wet);
   diffuseColor.rgb+=vec3(.011,.047,.046)*edge;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.76-.29*polish-.45*wet-.12*brush,.25,.84);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float crown=.29*grip*clamp(tooth/aa,-1.,1.);
   float edgeSlope=bite*clamp(7.*(fract(cell.x)-.5),-1.,1.);
   normal=normalize(normal+viewMatrix[0].xyz*crown
                    +(viewMatrix[0].xyz+viewMatrix[2].xyz)*(.34*edgeSlope+.09*(grit-.5)));
  `);
 };
 return plate;
}

export const serviceShaftLanding:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const followers:{lead:T.Object3D;panel:T.Object3D;stop:number;left:boolean}[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const stock=model.getObjectByName('stock');
  if(stock instanceof T.Mesh){
   stock.material=runningSurface();
   // A resting body can span several bars while the final support ray
   // lands between them. The deck carries the transparent inserts too.
   const guards=model.getObjectByName('guards');
   if(guards instanceof T.Mesh){
    const glass=guards.material as T.MeshStandardMaterial;
    glass.side=T.FrontSide;
    glass.opacity=.085;
    glass.roughness=.4;
    guards.userData.ragdollCollision=false;
    setStaticColliderParts(stock,[
     {geometry:stock.geometry,matrix:new T.Matrix4(),name:stock.name},
     {geometry:guards.geometry,matrix:stock.matrixWorld.clone().invert().multiply(guards.matrixWorld),name:guards.name},
    ]);
   }
  }
  shine(model,'socket',2.2);
  model.getObjectByName('socket')?.traverse(o=>{o.userData.ragdollCollision=false;});
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  for(const name of ['door-left','door-right']){
   const lead=model.getObjectByName(name)!;
   for(const i of [1,2]){
    const panel=model.getObjectByName(name+'-'+i)!;
    followers.push({lead,panel,stop:panel.position.x,left:name==='door-left'});
   }
  }
  door=slidingDoor(model,48/U);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xdaefff,ground:0x8c9398,intensity:.69},
   key:{color:0xfff0d7,intensity:1.68,from:[-12,16,4]},
   fill:{color:0x99d5df,intensity:.69,from:[10,9,7]},
   rim:{color:0x98cce0,intensity:.81,from:[0,8,-11]},
   actors:.98,outside:0x040a11,
   washes:[
    {x:1008/U,z:516/U,width:1.7,depth:.48,soft:1.62,color:0xffca89,strength:1.69},
    {x:898/U,z:519/U,width:2.5,depth:1.3,soft:3.9,color:0xffdfa6,strength:1.06},
   ],
  },
  lamps:[
   {x:898/U,y:2.4,z:533/U,color:0xffdb9c,power:32,distance:4.7},
   {x:989/U,y:2.16,z:521/U,color:0xffbe71,power:7,distance:2.54},
   {x:696/U,y:-1.76,z:255/U,color:0xffae60,power:88,distance:6.8},
   {x:646/U,y:2.41,z:-13/U,color:0xacdfff,power:38,distance:5.8},
  ],
  // The landing shutter sits between the descending work lamp and the bridge.
  sealedGates:{x:898/U,z:526.25/U,yaw:0,halfWidth:46/U,depthScale:.16,timer:[842/U,.017,550/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   const moved=door?.update(dt,exitOpen,snapExit)??false;
   // The driven panel takes up each sliding stop in turn. On closing,
   // the followers stop at their own jamb while the lead keeps travelling.
   if(moved)for(const {lead,panel,stop,left} of followers){
    panel.position.x=left?Math.min(stop,lead.position.x):Math.max(stop,lead.position.x);
    panel.updateMatrix();panel.updateMatrixWorld(true);
   }
   return moved;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
