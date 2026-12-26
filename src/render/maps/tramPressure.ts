import * as T from 'three';
import {Fittings,place,smooth,spot} from './campaignProps';
import type {MapFrame,MapWash} from './contract';
import {pose} from './hardware';
import {setMapWashes} from './light';

const U=32;

/** The pressure sensors from the Junction recording. One is clamped to
 * the tram's removable roof hatch, with its probe still in the tendon. */
function pressureMeter(){
 const parts=new Fittings();
 parts.box(0x324247,0,0,0,1.14,.135,.55,.04);
 parts.box(0xdac994,0,.053,0,1.066,.093,.48,.034);
 parts.box(0x151d27,0,.093,0,.938,.058,.34);
 for(let i=0;i<11;i++)parts.box(i>7?0xf05728:0xd9e4da,.08*(i-5),.127,-.093,.025,.014,i%5?.046:.085);
 for(const side of [-1,1]){
  parts.drum(0x879697,side*.493,.098,0,.034,.045,6);
  parts.tube(0x2a2c39,.045,[.51,.01,side*.106],[.75,.024,side*.122],[.89,.155,side*.165],
   [1.32,.206,side*.19],[1.84,.025,side*.238]);
 }
 const meter=place(parts.mesh('tram-pressure'),394.36,347.21,2.095,0,Math.atan(1/3));
 parts.box(0xff9a46,.404,0,0,.808,.023,.104);
 const bar=parts.mesh('tram-pressure-column');
 bar.position.set(-.404,.138,.027);
 meter.add(bar);
 meter.visible=false;
 return {meter,bar};
}

/** The GLB has separate skins for soft tissue and its luminous lines. Relax
 * both with the same displacement, leaving the bone, steel hoops, torn roof
 * and deck unmoved. Cache the original packed positions for a fresh run.
 * Only the last contraction writes to the buffers, never a combat frame. */
function relaxation(model:T.Group){
 const bundles:((t:number)=>void)[]=[];
 for(const name of ['membrane','throat','return-vein','outer-vein']){
  const mesh=model.getObjectByName(name);
  if(!(mesh instanceof T.Mesh))continue;
  const position=mesh.geometry.getAttribute('position') as T.BufferAttribute|T.InterleavedBufferAttribute;
  const point=new T.Vector3(),scale=mesh.matrixWorld.elements[5];
  const rest=new Float32Array(position.count),delay=new Float32Array(position.count),drop=new Float32Array(position.count);
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
   const x=point.x*U,z=point.z*U;
   const distance=Math.hypot(x-485,z-350);
   // Fasten the western edge to the car. Tissue in the torn rear bay
   // has much more room to subside than the strands on the wall liners.
   const car=(1-smooth(distance,47,114))*smooth(x,428,486);
   rest[i]=position.getY(i);
   delay[i]=.46+Math.min(1.34,distance*.0026);
   drop[i]=(.086+.48*car)*smooth(point.y,.06,2.12)/scale;
  }
  bundles.push(t=>{
   for(let i=0;i<position.count;i++){
    const age=t-delay[i];
    const slack=smooth(age,0,1.14)-.11*smooth(age,.79,1.08)*(1-smooth(age,1.12,1.52));
    position.setY(i,rest[i]-drop[i]*slack);
   }
   position.needsUpdate=true;
  });
 }
 let previous=0;
 return (t:number)=>{
  const age=T.MathUtils.clamp(t,0,3.35);
  if(previous===age)return false;
  previous=age;
  for(const update of bundles)update(age);
  return true;
 };
}

export function tramPressure(model:T.Group,ordinary:readonly MapWash[],lining:T.MeshStandardMaterial,
 cores:T.MeshBasicMaterial[],swell:T.IUniform<number>){
 const settle=relaxation(model),{meter,bar}=pressureMeter();
 model.add(meter);
 const lamp={...ordinary[0]},lights=[lamp,ordinary[1]];
 const color=lining.color.clone(),warm=new T.Color(0xff8343),cold=new T.Color(0x9ccfdb),tint=new T.Color();
 function update({campaign:scene,reducedMotion:reduced,time,cleared}:MapFrame){
  if(!scene){
   if(meter.visible){
    setMapWashes(ordinary);
    lining.color.copy(color);lining.roughness=.235;
    meter.visible=false;
   }
   const breath=swell.value=reduced?.5:.5+.5*Math.cos(time*1.14);
   for(const core of cores)core.color.setScalar(1.36+2.25*breath);
   lining.emissive.setRGB(.037,.009,.003).multiplyScalar(.13+breath);
   return settle(0);
  }
  meter.visible=true;
  const dying=scene.beat==='matron-still';
  const elapsed=dying?scene.seconds:scene.stage==='after'||cleared?4.5:0;
  const phase=(dying?elapsed:time)%2.18;
  // A steep rise, a second, smaller contraction, and a long release.
  const beat=smooth(phase,0,.23)*(1-smooth(phase,.23,.69))+.49*smooth(phase,.57,.8)*(1-smooth(phase,.8,1.38));
  const life=1-smooth(elapsed,.38,1.72);
  const pulse=swell.value=life*(reduced?.5:beat);
  bar.scale.x=.028+(.18*life+.79*pulse);
  bar.material.emissive.setRGB(1,.27,.03).multiplyScalar(.32*life+2.45*pulse);
  pose(bar);
  for(let i=0;i<cores.length;i++){
   const off=smooth(elapsed,.92+.49*i,1.86+.49*i);
   cores[i].color.setScalar((.89+4.4*pulse)*(1-off)+.045*off);
  }
  const dead=smooth(elapsed,.84,3.24);
  lining.emissive.setRGB(.16,.027,.006).multiplyScalar(pulse);
  lining.color.copy(color).multiplyScalar(1-.48*dead);
  lining.roughness=.235+.46*dead;
  spot(lamp,469-69*dead,355,2.4,1.15,3.75,tint.copy(warm).lerp(cold,dead).getHex(),
   .44+2.87*pulse+.82*dead);
  setMapWashes(lights);
  return settle(reduced?(elapsed>=1.72?4.5:0):elapsed);
 }
 return {update};
}
