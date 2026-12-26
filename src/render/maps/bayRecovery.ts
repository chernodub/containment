import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RIFLE} from '../../game/campaign/screenplay';
import type {MapFrame, MapWash} from './contract';
import {litByMap, setMapWashes} from './light';

/** A security case unlatched in a hurry. The rifle itself belongs to the marine. */
function openCase(){
 const parts:T.BufferGeometry[]=[];
 function part(shape:T.BufferGeometry, color:number){
  const n=shape.getAttribute('position').count, tint=new T.Color(color);
  const c=new T.BufferAttribute(new Float32Array(n*3),3);
  for(let i=0;i<n;i++)c.setXYZ(i,tint.r,tint.g,tint.b);
  shape.setAttribute('color',c);
  if(shape.index){parts.push(shape.toNonIndexed());shape.dispose();}
  else parts.push(shape);
 }
 const shell=0x9b4727, enamel=0xdf8540, gasket=0x15222a, foam=0x33404a, nickel=0xb3c3c0;
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=.014)=>{
  part(new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z),c);
 };
 // Impact shell, cut foam, carrying grip. Overlapping lips avoid light leaks.
 box(0,.046,0,1.91,.146,.72,shell,.064);
 box(0,.119,0,1.77,.044,.598,foam,.02);
 for(const sign of [-1,1]){
  box(sign*.914,.114,0,.082,.058,.66,gasket);
  box(0,.115,sign*.314,1.84,.045,.099,enamel);
  box(sign*.178,.085,.393,.05,.083,.15,nickel);
  for(const z of [-.30,.30])box(sign*.817,.084,z,.106,.133,.16,gasket);
  box(sign*.626,.113,.373,.122,.081,.094,nickel);
  box(sign*.626,.082,.438,.098,.038,.113,gasket);
 }
 box(0,.088,.465,.38,.086,.07,gasket);
 for(const z of [-.23,.23])box(0,.139,z,1.68,.041,.063,gasket);
 // A drop lid on the far side. A white medical cross made out of tape.
 box(0,.028,-.742,1.91,.11,.73,shell,.055);
 box(0,.076,-.742,1.773,.04,.613,foam);
 for(const x of [-.736,-.621,-.506,.506,.621,.736])box(x,.096,-.741,.06,.025,.5,gasket);
 for(const x of [-.53,.53])box(x,.088,-.37,.314,.11,.101,nickel);
 box(0,.1,-.745,.106,.012,.392,0xffedc5);
 box(0,.109,-.745,.395,.011,.106,0xffedc5);
 const geometry=mergeGeometries(parts)!;
 parts.forEach(g=>g.dispose());
 const material=litByMap(new T.MeshStandardMaterial({name:'watch-case',vertexColors:true,metalness:.09,roughness:.72}));
 const mesh=new T.Mesh(geometry,material);
 mesh.name='4112-security-kit';
 mesh.position.set(RIFLE.x/32+.255,0,RIFLE.y/32+.10);
 mesh.rotation.y=1.2-Math.PI/2;
 mesh.userData.ragdollCollision=false;
 mesh.visible=false;
 return mesh;
}

/** One overhead service lamp shares the second deck wash on both presets.
 * The beam moves from the lift to the gun, then leads along the exit hall. */
export function bayRecovery(root:T.Group,ordinary:readonly MapWash[]){
 const kit=openCase();
 root.add(kit);
 const lamp={x:0,z:0,width:1.55,depth:.87,soft:2.08,color:0xffaf55,strength:0};
 const lights=[ordinary[0],lamp];
 let active=false;
 function update(scene:MapFrame['campaign'],reduced:boolean){
  const beat=scene?.beat, time=scene?.seconds??0;
  kit.visible=!!scene;
  const hall=beat==='bay-exit';
  if(!hall&&beat!=='rifle'&&beat!=='armed'){
   if(active)setMapWashes(ordinary);
   active=false;
   return;
  }
  active=true;
  const smooth=T.MathUtils.smoothstep;
  const t=reduced||beat==='armed'?1:smooth(time,0,hall?2.45:.86);
  lamp.x=hall?T.MathUtils.lerp(28.8,31.9,t):T.MathUtils.lerp(16.56,RIFLE.x/32,t);
  lamp.z=hall?T.MathUtils.lerp(19.2,2.1,t):T.MathUtils.lerp(18.6,RIFLE.y/32,t);
  lamp.depth=hall?3.4:.87;
  lamp.color=hall?0x73f4d0:0xffaf55;
  lamp.strength=beat==='armed'?3.4*(1-smooth(time,.4,1.8)):3.4+(reduced?0:.39*Math.cos(3*time));
  setMapWashes(lights);
 }
 return {update};
}
