import * as T from 'three';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {loadMapModel} from './model';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';
import {reyesTrail} from './reyesTrail';

const U=32;

/** World-space aggregate on the freight deck, honed ceramic north of the seal.
 * The bogie datum, tyre gauge and shoe pitch come from parts/loader.py. */
function compound(){
 const floor=litByMap(new T.MeshStandardMaterial({
  name:'gate-deck',vertexColors:true,metalness:.16,roughness:.65,
 }));
 floor.userData.mapFinish=true;
 const compile=floor.onBeforeCompile,key=floor.customProgramCacheKey();
 floor.customProgramCacheKey=()=>key+':gate-deck';
 floor.onBeforeCompile=(shader,renderer)=>{
  compile.call(floor,shader,renderer);
  shader.vertexShader='varying vec3 vDeck;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vDeck=(modelMatrix*vec4(transformed,1.)).xzy*vec3(32.,32.,1.);
  `);
  shader.fragmentShader=`
   varying vec3 vDeck;
   float fleck(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),
               mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
   }
   float falloff(vec2 d,vec2 span){
    return 1.-smoothstep(.06,1.,length(d/span));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vDeck.xy;
   float grit=grain(p*.77),binder=grain(p*.193),veil=grain(p*.032);
   float lift=step(.004,vDeck.z),finish=.63,relief=0.;
   if(p.y<518.){
    vec2 radial=p-vec2(850.,-240.);
    float radius=length(radial);
    float cut=sin(radius*.91+.41*binder);
    // Cold-pressed return over a darker annular plinth. The wider,
    // polished inner bay reflects the jambs, leaving the firing deck quiet.
    float crescent=1.-smoothstep(508.,515.,radius);
    float bed=smoothstep(426.,454.,radius)*(1.-smoothstep(514.,535.,radius));
    vec3 body=mix(vec3(.79,.89,1.02),vec3(1.16,1.19,1.17),crescent);
    body=mix(body,vec3(.36,.54,.71),bed*(1.-lift));
    float lip=abs(radius-481.);
    float bevel=1.-smoothstep(1.,4.,abs(lip-27.));
    // Long glancing reflections in the covers under the two diffusers.
    float buff=1.-smoothstep(3.,46.,abs(abs(radial.x+.18*(radius-481.))-84.));
    body*=1.-.18*bevel+.22*buff*lift;
    float land=step(.0175,vDeck.z)*lift;
    body=mix(body,vec3(.89,.882,.804)+.28*buff,land);
    float specularBand=falloff(radial-vec2(-52.,380.),vec2(88.,217.));
    diffuseColor.rgb*=body*(.92+.092*grit+.06*binder+.021*cut+.045*lift);
    finish=.51-.145*crescent-.10*lift+.069*(binder-.5);
    relief=.038*cut+.085*(grit-.5);
    totalEmissiveRadiance+=vec3(.064,.092,.114)*specularBand+vec3(.066,.082,.095)*buff*bed*(.32+.68*lift);
    float corner=falloff(p-vec2(673.,69.),vec2(94.,109.))
                +falloff(p-vec2(1096.,107.),vec2(133.,118.))
                +falloff(p-vec2(200.,176.),vec2(87.,77.));
    totalEmissiveRadiance+=vec3(.125,.138,.235)*corner;
   }else{
    vec2 truck=mat2(.8,-.6,-.6,-.8)*(p-vec2(490.,656.));
    float u=truck.x;
    // A small steering correction on leaving the lock. The inner shoulder
    // slips laterally on the last reverse lock, then grips before the axle.
    float turn=smoothstep(-462.,-270.,u)*(1.-smoothstep(-295.,-100.,u));
    float v=truck.y+13.*turn;
    float brake=smoothstep(-207.,-121.,u);
    float tyre=abs(v)-26.;
    float scar=grain(vec2(u*.029,tyre*.78));
    float edge=abs(tyre)+3.6*(binder-.5)+1.51*(grit-.5);
    float dust=smoothstep(.26,.71,.46*veil+.22*binder+.22*scar+.1*grit);
    float transfer=mix(.13+.79*dust,1.,smoothstep(-242.,-119.,u));
    float press=(1.-smoothstep(5.3,7.35,edge))*smoothstep(-473.,-439.,u)*(1.-smoothstep(-25.,-18.,u));
    float shoe=1.-smoothstep(.17,.39,abs(fract((u+.15*tyre)/5.34)-.5));
    float bite=mix(shoe,.84,brake)*(.26+.47*scar+.39*grit);
    float wipe=1.-smoothstep(5.,17.,edge);
    wipe*=smoothstep(-465.,-433.,u)*(1.-smoothstep(-118.,-87.,u));
    float mill=sin((p.x+.41*p.y)*1.47+.4*veil);
    float ridge=lift*smoothstep(.32,.93,mill);
    diffuseColor.rgb*=.679+.19*grit+.16*binder+.274*veil-.156*ridge;
    diffuseColor.rgb*=1.-transfer*(.22*wipe+press*(.21+.53*bite));
    float silver=smoothstep(.72,.93,scar+.11*grit)*wipe*brake;
    diffuseColor.rgb+=vec3(.088,.076,.057)*silver;
    float oil=falloff(p-vec2(962.,779.),vec2(126.,79.))+
              falloff(p-vec2(888.,747.),vec2(73.,53.));
    oil=smoothstep(.44,.82,oil+.36*(veil-.47)+.14*(binder-.5));
    float sap=falloff(p-vec2(1096.,659.),vec2(136.,74.));
    sap=smoothstep(.18,.79,sap+.29*(veil-.51)+.07*(grit-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.052,.054),.75*oil);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.044,.026),.68*sap);
    finish=clamp(.76-.17*grit-.29*wipe-.17*press-.41*oil-.33*sap,.18,.81);
    relief=.136*ridge+.128*(grit-.5);
    // Grazing throw down the step and the hot break at the shore terminal.
    float cone=falloff(truck-vec2(-129.,-32.),vec2(122.,50.));
    totalEmissiveRadiance+=vec3(.32,.161,.048)*cone*(.31+.51*scar)*(1.-.64*press);
    totalEmissiveRadiance+=vec3(.21,.105,.043)*falloff(truck-vec2(-446.,0.),vec2(80.,79.));
    totalEmissiveRadiance+=vec3(.19,.084,.043)*falloff(p-vec2(1124.,681.),vec2(77.,64.));
   }
   // The two opposed stacks cast narrow overlapping fans across the sill.
   vec2 sill=p-vec2(720.,572.);
   float fan=falloff(vec2(abs(sill.x)-111.,sill.y-8.),vec2(154.,67.));
   float centre=falloff(sill,vec2(184.,59.));
   totalEmissiveRadiance+=vec3(.19,.095,.46)*(fan+.51*centre);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=finish;
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   normal=normalize(normal+relief*(viewMatrix[0].xyz+.41*viewMatrix[2].xyz));
  `);
 };
 return floor;
}

export const shieldingGate:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let door:ReturnType<typeof slidingDoor>|undefined;
 const washes=[
  {x:720/U,z:575/U,width:6.7,depth:1.4,soft:2.21,color:0xa27bff,strength:2.32},
  {x:850/U,z:45/U,width:4.1,depth:1.75,soft:3.35,color:0xd9ceff,strength:2.35},
 ];
 let trail:ReturnType<typeof reyesTrail>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const deck=model.getObjectByName('compound'),glass=model.getObjectByName('sightglass');
  if(deck instanceof T.Mesh)deck.material=compound();
  const rootstock=model.getObjectByName('membrane');
  if(rootstock instanceof T.Mesh){
   rootstock.material=litByMap(new T.MeshStandardMaterial({
    name:'rootstock',vertexColors:true,metalness:.045,roughness:.24,
   }));
   rootstock.material.userData.mapFinish=true;
  }
  // These are load-bearing windows, flush with the lid shoulders.
  if(glass instanceof T.Mesh){
   glass.material.opacity=.51;
   glass.material.roughness=.17;
   glass.material.emissive.setRGB(.024,.068,.071);
   glass.material.side=T.FrontSide;
  }
  door=slidingDoor(model,58/U);
  trail=reyesTrail(model,washes);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // Violet light from the pinch reaches the last barricade. Beyond the breach is clean steel.
  deckLight:{
   beyond:0xc5bdff,
   shade:0x414462,
   pools:[[728,548,353,210,0x6935a9],[760,220,375,223,0x426681],[873,821,324,213,0x86432b],[280,847,228,208,0x36475b]],
   beams:[[807,460,547,962,235,2,0x967ad3]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.74},
   key:{color:0xfff0d7,intensity:1.76,from:[-8,16,9]},
   fill:{color:0x95c6e0,intensity:.65,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes,
  },
  lamps:[
   {x:599/U,y:1.88,z:606/U,color:0xb093ff,power:35,distance:2.98},
   {x:840/U,y:1.88,z:603/U,color:0xb093ff,power:35,distance:2.98},
   {x:444/U,y:1.88,z:684/U,color:0xffc477,power:41,distance:3.18},
   {x:1127/U,y:1.6,z:689/U,color:0xc2a0ff,power:19,distance:2.53},
  ],
  sealedGates:{x:850/U,z:30/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[922/U,.017,66/U]},
  update(frame){
   const {dt,exitOpen,snapExit}=frame;
   trail?.update(frame);
   glow.update(frame);
   return door?.update(dt,exitOpen,snapExit)??false;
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
