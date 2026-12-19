import * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {block,clay,greybox,type Box} from './greybox';
import {hatchGlow} from './hatches';

const U=32,lockX=24;

// Keep the greybox hull, replacing the continuous west run with two short returns.
function cutLock(root:T.Group,plan:MapPlan){
 const walls=root.getObjectByName('walls') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
 const {boundary,exit}=plan;
 const returns:Box[]=[];
 const index=walls.geometry.getIndex()!;
 // greybox merges one indexed box per boundary edge, in plan order.
 const stride=index.count/boundary.length;
 const positions=walls.geometry.getAttribute('position');
 const kept:number[]=[];
 boundary.forEach((a,i)=>{
  const b=boundary[(i+1)%boundary.length];
  if(a.x===lockX&&b.x===lockX&&a.y>exit.y-62&&b.y<exit.y+62){
   for(const [lo,hi] of [[b.y,exit.y-62],[exit.y+62,a.y]]){
    if(hi>lo)returns.push([lockX/U-.15,0,(lo+hi)/2/U,.3,2.1,(hi-lo)/U]);
   }
  }else{
   for(let j=i*stride;j<(i+1)*stride;j++){
    const vertex=index.getX(j);
    // Keep an upstand beside the exposed east hatch to catch bodies.
    if(b.x<=a.x&&positions.getY(vertex)>0)positions.setY(vertex,a.x===b.x&&a.x===1256?2.1:.39);
    kept.push(vertex);
   }
  }
 });
 walls.geometry.setIndex(kept);
 if(returns.length)block(root,walls.material,returns,'lock-returns');
}

export const safetyInterlockStation:MapBuilder=plan=>{
 const root=greybox({...plan,solids:[]});
 cutLock(root,plan);
 const steel=clay(0x697984),dark=clay(0x27323b);
 const [heel,recorder]=plan.cover;
 const bases:Box[]=[],masses:Box[]=[];
 for(const r of [...plan.solids,heel,recorder]){
  const x=(r.x+r.width/2)/U,w=r.width/U;
  bases.push([x,0,(r.y+r.height/2)/U,w,.38,r.height/U]);
  if(r!==recorder&&r.height>26){
   // Recess the upper wall 26 units from its north edge, one from the south.
   const near=r.y+r.height-1,far=r.y+26;
   masses.push([x,.35,(near+far)/2/U,w-.07,.8,(near-far)/U]);
  }
 }
 block(root,steel,bases,'cutaway');
 block(root,clay(0x89979e),masses,'strongroom');

 // Slope the back of the press down to the cutaway. A body thrown against
 // the reader can slide off, with no hidden shelf behind a vertical riser.
 const bed=block(root,dark,[[832/U,.34,654/U,132/U,.82,62/U]],'press-bed');
 const vertices=bed.geometry.getAttribute('position');
 for(let i=0;i<vertices.count;i++){
  if(vertices.getY(i)<.38&&vertices.getZ(i)<654/U)vertices.setZ(i,(recorder.y+1)/U);
 }
 bed.geometry.computeVertexNormals();
 block(root,dark,[
  [869/U,1.12,654/U,53/U,.48,54/U],
  [809/U,1.12,654/U,72/U,.22,52/U],
 ],'press');
 const drum=new T.Mesh(new T.CylinderGeometry(.68,.68,1.6,20).rotateX(Math.PI/2),clay(0x1b2025));
 drum.position.set(869/U,1.69,654/U);
 drum.castShadow=drum.receiveShadow=true;
 root.add(drum);
 block(root,clay(0xffe6af,.24),[[812/U,1.31,654/U,72/U,.08,36/U]],'web');
 // Reserve both impression locations for title and HUD clearance checks.
 block(root,dark,[
  [795/U,1.37,654/U,.32,.045,.30],
  [826/U,1.37,654/U,.42,.045,.26],
 ],'impressions');

 const x=lockX,{y}=plan.exit;
 for(const sign of [-1,1]){
  block(root,steel,[[(x-16)/U,0,(y+sign*31)/U,8/U,2.1,62/U]],sign<0?'door-left':'door-right');
 }
 block(root,dark,[[x/U-.215,0,(y-75)/U,.46,1.9,.56]],'signal-post');
 const signal=new T.MeshBasicMaterial();
 const lens=block(root,signal,[[(x+1)/U,1.55,(y-75)/U,.09,.18,.55]],'door-lamp');
 lens.userData.ragdollCollision=false;
 lens.castShadow=lens.receiveShadow=false;
 const door=slidingDoor(root,62/U,'z');
 signal.dispose();
 block(root,dark,[[(x-48)/U,-.3,y/U,96/U,.3,124/U]],'lock-deck');

 block(root,dark,plan.hatches.flatMap(h=>[-2,-1,0,1,2].map((i):Box=>
  [h.x/U,-.04,h.y/U+i*.16,1.08,.055,.12])),'grates');
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xc2d7e3,ground:0x59646c,intensity:.83},
   key:{color:0xe5f2ff,intensity:1.45,from:[-8,17,-8]},
   fill:{color:0xb5cddd,intensity:.78,from:[10,8,7]},
   rim:{color:0xb7e6ea,intensity:.55,from:[0,8,-11]},
   actors:.96,outside:0x09131f,
  },
  // The relay is inland. The temporary shutter rides just inside the hull track.
  sealedGates:{x:(x-5.5)/U,z:y/U,yaw:Math.PI/2,halfWidth:58/U,depthScale:.46,timer:[(x+26)/U,.017,(y-63)/U]},
  lamps:[
   {x:825/U,y:2.8,z:678/U,color:0xffd49a,power:18,distance:4.3},
   {x:(x-36)/U,y:1.9,z:y/U,color:0x91defa,power:26,distance:4},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   return door.update(dt,exitOpen,snapExit);
  },
  dispose(){
   glow.dispose();
   glow.mesh.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{if(o instanceof T.Mesh)materials.add(o.material);});
   materials.forEach(m=>m.dispose());
  },
 };
};
