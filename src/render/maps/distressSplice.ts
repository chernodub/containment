import * as T from 'three';
import type {MapWash} from './contract';
import {pose} from './hardware';
import {Fittings,place,print,smooth,spot,stage,text} from './campaignProps';

/** Match the cut plane and strand coordinates of relay-racks/parts/trunk.py.
 * Each shoe runs out of its own gland. They meet in the centre of the gap,
 * so the last contact is on the long red lead under the work light. */
function bridge(north:number,up:number,metal:number,boot:number){
 const skew=.38*north-.70*up+.15;
 const left=new T.Vector3(719/32+skew,1.21+up,421/32-north);
 const right=new T.Vector3(787/32-skew,1.15+up,415/32-north);
 const run=left.distanceTo(right)*.5;
 const leftToRight=right.clone().sub(left).normalize();
 return [left,right].map((tip,index)=>{
  const axis=leftToRight.clone().multiplyScalar(index?-1:1);
  const fitting=new Fittings();
  const pin=(x:number,length:number,r:number,color:number,sides=12)=>{
   fitting.part(new T.CylinderGeometry(r,r,length,sides).rotateZ(-Math.PI/2).translate(x,0,0),color);
  };
  pin(.5*run,run+.009,.131,metal);
  pin(run*.297,.61*run,.159,boot);
  pin(run*.41,.095,.173,0x69767a);
  pin(run*.61,.038,.157,0x343b3c);
  pin(run-.102,.185,.179,0xc3894b);
  pin(run-.059,.044,.194,0xecc17c);
  const mesh=fitting.mesh('crimp-shoe');
  mesh.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),axis);
  const heat=new T.Color(0xff6f28);
  return {mesh,close:(t:number)=>{
   const pull=smooth(t,.034,.64);
   mesh.visible=pull>0;
   mesh.position.copy(tip).addScaledVector(axis,(pull-1)*run);
   mesh.material.emissive.copy(heat).multiplyScalar(.69*smooth(t,.56,.67)*(1-smooth(t,.67,1.09)));
   pose(mesh);
  }};
 });
}

// One signal on two independent receivers. The printed trace and the moving
// phosphor spot use the same coordinates, including the three clipped peaks.
const trace=[[24,132]];
for(const x of [72,224,376]){
 for(const [u,y] of [[0,132],[12,123],[19,132],[49,132],[56,149],[63,98],[70,159],[77,132],[90,132],[106,116],[119,132]])
  trace.push([x+u,y]);
}

function phosphor(){
 const face=new T.RingGeometry(0,.077,18,6);
 const p=face.attributes.position;
 const glow=[];
 for(let i=0;i<p.count;i++){
  const d=Math.hypot(p.getX(i),p.getY(i));
  const a=1.3*(1-smooth(d,.008,.024))+.56*(1-smooth(d,.006,.076));
  glow.push(a*.67,a,a*.91);
 }
 face.setAttribute('color',new T.Float32BufferAttribute(glow,3));
 const dot=new T.Mesh(face,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
  depthWrite:false,blending:T.AdditiveBlending}));
 dot.name='navigation-return';
 return dot;
}

/** Twin navigation receivers, slotted into the still-powered distribution rack. */
function receiver(name:string,x:number){
 const screen=print('transponder-'+name,2.184,1.09,0x0c1d26,c=>{
  c.strokeStyle='#204144';c.lineWidth=1;c.beginPath();
  for(let i=8;i<512;i+=16){c.moveTo(i,0);c.lineTo(i,256);}
  for(let i=8;i<256;i+=16){c.moveTo(0,i);c.lineTo(512,i);}
  c.stroke();
  text(c,name,259,83,84,446,'#ebf2da');
  c.beginPath();
  for(const [x,y] of trace)c.lineTo(x,y);
  c.lineWidth=5;c.strokeStyle='#62ffd5';c.stroke();
  text(c,'PASSAGE SAFE',256,229,64,468,'#84ffe4');
 },true);
 const console=new Fittings();
 console.box(0x161f2a,0,0,-.183,2.507,1.405,.331,.074);
 console.box(0x6a818d,0,0,-.075,2.413,1.326,.115,.049);
 console.box(0x151f26,0,0,-.031,2.313,1.236,.051,.021);
 for(const side of [-1,1]){
  console.box(0xc3ac78,side*1.234,.09,-.061,.121,.46,.186,.029);
  console.box(0x25343c,0,.595*side,.026,2.24,.088,.106,.019);
  console.box(0x28374a,side*1.016,0,-.438,.165,.558,.61);
  for(const h of [-.543,.543])console.part(new T.CylinderGeometry(.033,.033,.049,6)
    .rotateX(Math.PI/2).translate(side*1.155,h,-.007),0xcbc8aa);
 }
 const bezel=console.mesh('receiver-housing');
 const pin=new Fittings();
 pin.box(0x143535,0,.599,.08,.56,.036,.014);
 const returnLamp=pin.mesh('return-contact');
 const dot=phosphor();
 screen.add(bezel,returnLamp,dot);
 place(screen,x,104,2.24,-.309);
 return {screen,returnLamp,dot};
}

export function relayRepair(model:T.Group,ordinary:readonly MapWash[]){
 const contacts=[
  bridge(.267,-.278,0xce995a,0xe2dfb6),
  bridge(-.348,-.135,0xb6c1c3,0x388697),
  bridge(.065,.345,0xe9a865,0xb13523),
 ];
 const report=[receiver('MERIDIAN',953),receiver('ACCORD',1040)];
 const tag=print('emergency-carrier',1.053,.218,0xd19654,c=>{
  text(c,'DISTRESS',256,196,180,469,'#232930');
 });
 place(tag,752,453.34,.644,-1.106);
 const needle=new Fittings();
 needle.box(0x123431,0,0,0,.522,.023,.052);
 const meter=place(needle.mesh('meter-telltale'),746,447.92,.687);
 const signal=new T.Color(0x80ffc6),fault=new T.Color(0xff4412);
 const brass=new T.Color(0xffb954),blue=new T.Color(0x64efff),wash=new T.Color();
 return stage(model,ordinary,'relay',[tag,meter,...contacts.flat().map(part=>part.mesh),...report.map(part=>part.screen)],
  ({beat,seconds},reduced,bench,wall,settled)=>{
   const read=beat==='relay-mirror'||settled;
   const t=read?3:beat==='relay-splice'?(reduced?3:seconds):0;
   for(let i=0;i<3;i++)for(const shoe of contacts[i])shoe.close(t-.13-.38*i);
   const live=smooth(t,1.51,1.76);
   meter.material.emissive.copy(fault).lerp(signal,live).multiplyScalar(2.2);
   // Both transmitters give the same answer on the same watch tick.
   const phase=seconds%1.02;
   const pulse=reduced?0:smooth(phase,0,.094)*(1-smooth(phase,.094,.44));
   const x=30+(105+(seconds-.094)*152/1.02)%456;
   let n=1;
   while(trace[n][0]<x)n++;
   const [x0,y0]=trace[n-1],[x1,y1]=trace[n];
   const y=T.MathUtils.lerp(y0,y1,(x-x0)/(x1-x0));
   for(const {returnLamp,dot} of report){
    returnLamp.material.emissive.copy(signal).multiplyScalar(1.02+2.6*pulse);
    dot.visible=read&&!reduced;
    if(!dot.visible)continue;
    dot.position.set(2.184*(x/512-.5),1.09*(.5-y/256),.015);
    dot.material.opacity=smooth(x,30,44)*(1-smooth(x,472,486));
    pose(dot);
   }
   spot(bench,752,read?421:443-20*smooth(t,0,.91),1.7,1.5,2.57,wash.copy(brass).lerp(blue,live).getHex(),read ? .92 : 1.88);
   spot(wall,996,93,4.76,.86,2.82,0x43f9d1,read?1.19+.23*pulse:.69);
  });
}
