import * as T from 'three';
import {block,clay} from './greybox';

/** Test whether the transfer and sight ports read at combat zoom. */
export function addBayStudy(root:T.Group):void {
 const shell=clay(0xabc4d2,.09),rim=clay(0xd7e6ea,.13),steel=clay(0x506273);
 const pane=clay(0x040b19,.25),star=clay(0xbdeaff,2);
 const rubber=clay(0x120f1c),thread=clay(0x482854,.12),glint=clay(0xb798cb,.45);
 // Offsets across the berth, map northing and bottom elevation in game units.
 function box(mat:T.Material,x:number,z:number,b:number,w:number,d:number,h:number){
  const piece=block(root,mat,[[0,-h/64,0,w/32,h/32,d/32]]);
  piece.position.set((928+x)/32,(b+h/2)/32,z/32);
  return piece;
 }

 // The visitor has the same paired socket blocks as the freight in the hold.
 const cargo=clay(0x649da9),socket=clay(0xe4b471);
 box(steel,0,254,-5,155,162,70);
 box(cargo,0,242,62,149,140,11);
 box(shell,0,312,65,164,28,14);
 box(rubber,0,333,-4,168,24,82);
 box(shell,0,351,-6,182,21,87);
 box(rubber,0,361,-3,114,10,69);
 box(steel,0,370,-5,140,20,7);
 box(rim,0,191,68,146,14,11);
 box(rim,0,288,68,146,11,11);
 for(const side of [-1,1]){
  box(shell,side*46,243,71,11,132,7);
  box(socket,side*54,289,75,25,25,9);
  box(rubber,side*54,289,82,12,12,3);
  box(steel,side*66,193,70,20,24,12);

  const x=148*side;
  box(steel,x,277,-4,86,58,22);
  box(rim,x,296,12,83,14,12);
  box(rim,x,262,103,87,27,11);
  for(const edge of [-1,1]) box(shell,x+39*edge,275,14,10,60,94);
  // Recess the stars behind the front lips of the pressure frame.
  const glass=box(pane,x,274,11,72,12,98);
  glass.rotation.x=-.32;
  for(const [dx,height] of (side<0?[[-22,77],[6,42],[19,91]]:[[-18,48],[9,81],[23,35]])){
   const point=box(star,x+dx,281-(height-60)*Math.tan(.32),height-1.6,3.2,3,3.2);
   point.castShadow=false;
  }

  box(steel,side*90,335,-7,28,90,84);
  box(shell,side*88,345,66,31,44,21);
  box(rim,side*87,351,82,31,22,10);
  box(steel,side*66,361,-4,28,38,74);
  box(rim,side*47,366,1,13,31,60).rotation.y=side*.8;
 }

 for(let i=-4;i<=4;i++){
  const x=i*15;
  box(thread,x,333,76,8,35,11).rotation.y=.24;
  box(glint,x+2,341,86,6,5,2);
 }

 for(const i of [-1,0,1]){
  const length=i===0?78:64;
  const cord=new T.Mesh(new T.CylinderGeometry(.3/32,3/32,length/32,8),thread);
  cord.rotation.order='YXZ';
  cord.rotation.set(Math.PI/2+.033,i*.19,0);
  cord.position.set((928+i*19)/32,1.6/32,(362+length/2)/32);
  cord.receiveShadow=true;
  root.add(cord);
 }
}
