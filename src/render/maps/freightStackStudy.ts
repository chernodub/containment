import * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import {block,clay} from './greybox';

const U=32;

export function freightStackStudy(root:T.Group,plan:MapPlan){
 const [,north,south,cross]=plan.cover;
 const shell=clay(0xa2947e),panel=clay(0x796f61),inside=clay(0x394550),bed=clay(0x758895);

 // Local depth starts at the end face and runs into the stack.
 function section(r:MapPlan['cover'][number],fromSouth:boolean,start:number,end:number,h:number,open=false){
  const w=r.width/U,d=(end-start)/U,x=(r.x+r.width/2)/U;
  const face=(r.y+(fromSouth?end:start))/U,sign=fromSouth?-1:1;
  const t=Math.min(.14,h*.18),recess=open ? .72 : .09;
  const z=(depth:number)=>face+sign*depth;
  block(root,shell,[
   [x,0,z(d/2),w,t,d],
   [x-(w-t)/2,t,z(d/2),t,h-2*t,d],
   [x+(w-t)/2,t,z(d/2),t,h-2*t,d],
  ],'freight-shell');
  block(root,open?inside:panel,[
   [x,t-.02,z((d+recess-.03)/2),w-2*t+.04,h-2*t+.04,d-recess-.03],
  ],open?'freight-cavity':'freight-sealed');
  if(!open){
   block(root,shell,[[x,h-t,z(d/2),w,t,d]],'freight-lid');
   return;
  }

  // Break the roof back into the cavity so the cut reads from above too.
  const edge=new T.Shape();
  edge.moveTo(-w/2,-z(d));
  for(const [u,v] of [[0,.09],[.24,.5],[.32,.31],[.67,.66],[.82,.22],[1,.12],[1,d]]){
   edge.lineTo((u-.5)*w,-z(v));
  }
  edge.closePath();
  const roof=new T.Mesh(new T.ExtrudeGeometry(edge,{depth:t,bevelEnabled:false})
   .rotateX(-Math.PI/2).translate(x,h-t,0),shell);
  roof.name='freight-cut';roof.castShadow=roof.receiveShadow=true;root.add(roof);
 }

 for(const r of [north,south,cross]){
  section(r,false,0,56,.54,r===south);
  section(r,true,56,r.height,1.55,r===north);
 }
 const factory=plan.solids[0];
 section(factory,true,0,factory.height,4.5);

 const a=north.y+north.height,b=south.y;
 const left=Math.max(north.x,south.x),right=Math.min(north.x+north.width,south.x+south.width);
 block(root,bed,[[(left+right)/(2*U),-.028,(a+b)/(2*U),(right-left)/U,.04,(b-a)/U]],'freight-exposed-floor');
}
