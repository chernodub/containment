import * as T from 'three';
import {block,clay} from './greybox';

export function blockArmoryProps(root:T.Group):void {
 // Keep the blockout in plan units, including elevations.
 const props=new T.Group();
 props.scale.setScalar(1/32);
 root.add(props);
 const steel=clay(0x53616b),dark=clay(0x202c35),slot=clay(0x090f14);
 const ivory=clay(0xd6d2bb),ochre=clay(0xca842d),warm=clay(0xffbf75,2);
 block(props,steel,[
  [452,0,407,144,6,82],[452,0,354,96,6,24],[452,0,460,96,6,24],
 ],'issue pad');

 const rack=new T.Group();
 rack.position.set(452,0,410);
 props.add(rack);
 function drum(radius:number,bottom:number,height:number,material:T.Material){
  const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,16),material);
  mesh.position.y=bottom+height/2;
  mesh.castShadow=mesh.receiveShadow=true;
  rack.add(mesh);
 }
 drum(54,5,12,dark);
 drum(22,12,50,steel);
 drum(17,61,11,dark);

 // The missing sector faces the entry. Keep the rear sill below eye level.
 for(let degrees=190;degrees<=430;degrees+=20){
  const station=new T.Group();
  station.rotation.y=-degrees*Math.PI/180;
  rack.add(station);
  block(station,ivory,[[49,15,0,12,10,16]]);
  if(degrees%40===10 && degrees>=330){
   block(station,steel,[[32,13,0,23,20,6]]);
   block(station,dark,[[39,32,0,12,5,11]]);
  }
 }
 const fork=new T.Group();
 fork.rotation.y=-Math.PI*.875;
 rack.add(fork);
 block(fork,slot,[[40,14,0,36,6,20]]);
 block(fork,ivory,[[39,10,-14,34,21,8],[39,10,14,34,21,8]]);
 block(fork,dark,[[49,30,-14,13,5,9],[49,30,14,13,5,9]]);

 block(rack,steel,[[45,8,0,38,47,41],[32,8,22,17,50,12],[-33,8,-23,18,40,10]],'index drive');
 block(rack,ivory,[[49,54,0,26,10,37],[-33,47,-23,21,8,11],[30,57,22,23,8,14]]);
 block(rack,warm,[[-33,49,-17,17,4,4],[28,59,29,18,4,4]]);
 // Last occupied rest immediately south of the fork.
 block(rack,dark,[[-17,11,37,14,24,12],[-17,34,37,9,22,8],[-17,55,37,4,16,4],[-11,42,37,7,6,7]],'seated carbine');
 block(rack,ochre,[[-13,48,41,7,9,5]]);

 block(props,dark,[[143,0,307,27,90,144],[152,0,621,44,12,50]],'gate pockets');
 block(props,steel,[[151,1,307,31,84,138]],'parked leaf');
 block(props,ivory,[[152,0,371,34,94,18],[152,11,606,42,13,12],[152,11,637,42,13,12]]);
 block(props,slot,[[152,10,622,32,4,18]]);
 block(props,steel,[[151,18,375,25,48,9]]);
 block(props,slot,[[144,27,378,7,9,5],[158,27,378,7,9,5]]);
 block(props,dark,[[167,32,331,6,23,26]]);
 block(props,ochre,[[170,42,309,6,8,78]]);
 const lever=block(props,ochre,[[0,-4,15,5,8,32]]);
 lever.position.set(171,46,331);
 lever.rotation.x=-.85;
}
