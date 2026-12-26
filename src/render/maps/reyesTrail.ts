import * as T from 'three';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';
import {Fittings,place,print,smooth,spot,text} from './campaignProps';
import type {MapFrame,MapWash} from './contract';
import {setMapWashes} from './light';

const U=32,ivory=0xffefcf;

/** Reyes used her carbon copy as a note for the second key holder. The
 * perforations, time and red impression match the interlock printer. */
function carbonCopy(){
 const slip=print('reyes-copy',1.33,.79,0xe6d9b3,c=>{
  c.fillStyle='#987d54';
  for(const x of [25,485]){
   c.fillRect(x,0,2,256);
   for(let y=16;y<256;y+=31){
    c.beginPath();c.arc(x<100?13:499,y,5,0,Math.PI*2);c.fill();
   }
  }
  c.fillRect(32,86,447,2);c.fillRect(32,150,447,2);
  text(c,'03:14:08   PURGE  /',159,134,48,244,'#272422');
  text(c,'0 SURVIVORS',382,134,48,182,'#991b13');
  c.translate(255,211);c.rotate(-.05);
  text(c,'I’ll wait.   – Reyes',0,0,62,397,'#213c49','Kalam');
 });
 slip.userData.ragdollCollision=false;
 return place(slip,550,632,2.209,-Math.PI/2,.045);
}

/** A broad torn strip pressed over the loader's picking beam. Hand-lettered
 * so the last letter, the arrow and even the crease belong to this prop. */
function message(){
 const tape=print('okoro-temporary-direction',1.57,.428,0xf7e6bd,c=>{
  for(let i=0;i<256;i+=3){
   c.fillStyle=i%2?'#845a1d1a':'#ffe6b022';
   c.fillRect(0,i,512,1);
  }
  c.lineCap='round';
  c.strokeStyle='#202e32';c.lineWidth=12;
  c.stroke(new Path2D('M75 49 C36 34 27 203 51 203 C88 208 106 60 75 49 '+
   'M119 45 L108 204 M159 35 L114 124 L149 212 '+
   'M214 54 C173 23 156 203 186 199 C222 202 238 63 214 54 '+
   'M253 42 L243 207 M255 46 C300 20 307 109 252 126 L288 204 '+
   'M344 51 C311 37 296 198 320 201 C354 206 373 62 344 51 '+
   'M385 137 Q440 117 481 92 M434 54 L481 92 L453 172'));
  c.strokeStyle='#bd503c';c.lineWidth=6;
  c.beginPath();c.moveTo(77,236);c.lineTo(353,221);c.stroke();
  c.strokeStyle='#fff9dc6e';c.lineWidth=5;
  c.beginPath();c.moveTo(184,0);c.lineTo(198,107);c.lineTo(155,256);c.stroke();
 });
 // The unsupported end above the gap lifts in the draught. The backing
 // closes all four edges, including the uneven tear across the arrow.
 tape.geometry.dispose();
 const strip=tape.geometry=new T.BoxGeometry(1.57,.428,.016,34,2,1);
 const {position,uv,normal}=strip.attributes;
 const rest=new Float32Array(position.count),loose=new Float32Array(position.count);
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i);
  if(normal.getZ(i)<.9)uv.setXY(i,.005,.995);
  const end=smooth(x,.46,.8);
  const tear=Math.abs(x)>.78?.068*y+.027*Math.sin(16*y):0;
  position.setX(i,x+tear);
  position.setY(i,y+.009*Math.sin(33*x+1.3)+.024*end);
  rest[i]=position.getZ(i)+.004*Math.sin(22*x)+.062*end-.141*smooth(-x,.565,.78);
  loose[i]=end*(.76+y);
  position.setZ(i,rest[i]);
 }
 strip.computeVertexNormals();
 place(tape,545,618,2.237,-Math.PI/2,.095);
 tape.userData.ragdollCollision=false;
 function lift(height:number){
  for(let i=0;i<position.count;i++)position.setZ(i,rest[i]+height*loose[i]);
  position.needsUpdate=true;
 }
 return {tape,lift};
}

/** Hand-cut witnesses on both sides of the seal. Nothing changes colour or
 * switches itself on after the shaft. Only the pool of torchlight moves. */
function markers(){
 const parts=new Fittings();
 parts.box(0x38414b,542/U,2.139,618/U,.69,.106,.392);
 parts.box(0x656663,555/U,2.146,617/U,.38,.102,.41);
 for(const [x,z,height,angle] of [
  [585,657,.004,.12],[621,649,.004,.305],[660,628,.004,.71],
  [686,604,.004,1.14],[704,540,.004,1.46],[711,498,.004,1.47],
  [732,441,.004,1.28],[754,387,.004,1.14],[788,316,.004,1.31],
  [842,166,.004,1.53],[851,123,.004,1.48],
 ]){
  const arrow=x===660||x===711||x===788||x===851;
  const length=arrow?.42:.63;
  const strip=(yaw:number,dz:number,ink:number,lift=0)=>{
   const bar=new T.BoxGeometry(length,.009,.101).rotateY(yaw).translate(0,lift,dz);
   parts.part(bar.rotateY(angle).translate(x/U,height,z/U),ink);
  };
  if(arrow){
   strip(.76,.142,ivory);
   strip(-.76,-.142,0xe8dcbb,.005);
  }else strip(0,0,ivory);
 }
 const trail=parts.mesh('reyes-tape-trail');
 applySurfacePolygonOffset(trail.material,'flushOverlay');
 return trail;
}

export function reyesTrail(model:T.Group,ordinary:readonly MapWash[]){
 const {tape,lift}=message();
 const group=new T.Group();
 group.name='gate-witnesses';group.visible=false;
 group.add(tape,carbonCopy(),markers());
 model.add(group);
 const lamp={...ordinary[1]},lights=[ordinary[0],lamp];
 let lastLift=0;
 function update({campaign:scene,reducedMotion:reduced}:MapFrame){
  if(!scene){
   if(group.visible)setMapWashes(ordinary);
   group.visible=false;
   return;
  }
  group.visible=true;
  const reading=scene.beat==='gate-gap',copy=scene.beat==='gate-copy';
  const t=reading?scene.seconds:0;
  const rise=reduced?0:.011*Math.sin(scene.time*3.1)+.054*Math.sin(smooth(t,.23,1.88)*Math.PI);
  if(rise!==lastLift)lift(rise);
  lastLift=rise;
  if(scene.beat!=='gate-tape'&&!reading&&!copy){setMapWashes(ordinary);return;}
  const lead=reduced?0:smooth(t,.23,3.8);
  const x=545+169*Math.sin(lead*Math.PI/2),z=618+30*Math.sin(lead*Math.PI*1.3)-50*lead;
  spot(lamp,x,z,.94,.61,1.45+lead,0xffd69a,1.66+.85*lead);
  setMapWashes(lights);
 }
 return {update};
}
