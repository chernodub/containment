import * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import {block,clay} from './greybox';
import {slidingDoor} from './door';

const U=32,half=60/U;

/** Review 1 cutaway. Local -Z points outside each clockwise wall run. */
export function coolantShell(root:T.Group,plan:MapPlan){
 const wall=clay(0x697984),gate=clay(0x394954),dry=clay(0x505e66);
 const dark=new T.MeshBasicMaterial({color:0x090e13}),duct=clay(0x23303a);
 const pipe=new T.MeshBasicMaterial({color:0x151e25});
 const {boundary,exit,spawn}=plan;
 const west=Math.min(...boundary.map(p=>p.x)),east=Math.max(...boundary.map(p=>p.x));
 const visual=(mesh:T.Mesh)=>{mesh.userData.ragdollCollision=false;mesh.castShadow=false;return mesh;};
 function run(x:number,y:number,bx:number,by:number){
  const dx=bx-x,dz=by-y,len=Math.hypot(dx,dz)/U;
  if(!len)return;
  const frame=new T.Group();
  frame.position.set((x+bx)/(2*U),0,(y+by)/(2*U));
  frame.rotation.y=-Math.atan2(dz,dx);root.add(frame);
  const north=dx>0&&dx>=Math.abs(dz),south=dx<0&&-dx>=Math.abs(dz);
  const h=north?3.3:south ? .5 : .75;
  if(north||dz>0)visual(block(frame,duct,[[0,-.85,-1.7,len,.4,2.6]],'closed jacket'));
  block(frame,wall,[[0,-.6,-.2,len,h+.6,.4]],'walls');
  visual(block(frame,dark,[[0,-5,-2,len,.3,4],[0,-5,-3.8,len,5,.4]],'service trench'));
  visual(block(frame,south?pipe:duct,[[0,-1.7,-.95,len,.65,.65],[0,-2.25,-2,len,.85,.85]],'service ducts'));
 }
 boundary.forEach((a,i)=>{
  const b=boundary[(i+1)%boundary.length];
  if(a.x===west&&b.x===west&&a.y>=exit.y+60&&b.y<=exit.y-60){
   run(west,a.y,west,exit.y+60);run(west,exit.y-60,west,b.y);
  }else run(a.x,a.y,b.x,b.y);
 });

 const lift=new T.Group();lift.position.set(west/U,0,exit.y/U);root.add(lift);
 block(lift,dry,[[-2.5,-.6,0,5,.6,2*half]],'lift deck');
 visual(block(lift,dark,[[-5.2,-.6,0,.4,3.8,2*half+.8],
  [-2.85,-.6,-half-.2,4.3,3.8,.4],[-2.85,-.6,half+.2,4.3,1.1,.4]],'lift guides'));
 for(const sign of [-1,1]){
  visual(block(lift,gate,[[-.55,0,sign*half/2,.25,2.7,half]],sign<0?'door-left':'door-right'));
 }
 const lens=new T.MeshBasicMaterial();
 visual(block(lift,lens,[[.02,.58,-half-.18,.08,.12,.25]],'door-lamp'));
 const door=slidingDoor(lift,62/U,'z');lens.dispose();

 const x=east/U,z=spawn.y/U;
 visual(block(root,gate,[[x-.06,0,z,.12,2.7,2*half]],'sealed pressure gate'));
 visual(block(root,wall,[[x-.13,0,z-half,.2,2.85,.22],[x-.13,0,z+half,.2,2.85,.22],
  [x-.13,2.7,z,.2,.2,2*half]],'pressure frame'));
 return door;
}
