import * as T from 'three';
import {Fittings,place,print,smooth,text} from './campaignProps';
import type {MapFrame,MapWash} from './contract';
import {articulate,pivot,pose} from './hardware';
import {setMapWashes} from './light';

const U=32,steel=0xc4d6db,rust=0xe57132,dark=0x203138;

/** A turned rim with one balance weight. The single ivory stripe makes
 * the run-down legible at any frame rate. The rim bears on the rear pivot. */
function flywheel(){
 const parts=new Fittings();
 parts.drum(dark,0,-.041,0,.172,.181,16);
 parts.drum(steel,0,.035,0,.138,.092,18);
 parts.drum(rust,0,.098,0,.076,.084,6);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3;
  parts.part(new T.BoxGeometry(.37,.067,.074).translate(.293,0,0).rotateY(a),i?dark:0xffe6a8);
  parts.drum(steel,.441*Math.cos(a),.018,-.441*Math.sin(a),.026,.108,8);
 }
 for(const [r,thickness,h,ink] of [[.454,.073,0,rust],[.493,.03,.044,steel],[.41,.03,.051,dark]]){
  parts.part(new T.TorusGeometry(r,thickness,8,36).rotateX(-Math.PI/2).translate(0,h,0),ink);
 }
 parts.box(0xffe6a8,.453,.078,0,.151,.039,.127);
 parts.box(dark,-.389,.026,0,.132,.096,.264);
 const wheel=place(parts.mesh('mill-flywheel'),644.04,274.76,2.55);
 wheel.material.metalness=.46;
 return wheel;
}

/** The casting has even picked up the serial plate of the steel pattern.
 * One tooth has a nick. The copy has the same nick in the same place. */
function pattern(resin:boolean){
 const plate=print(resin?'copied-pod-stamp':'original-pod-stamp',.536,.327,resin?0xd4e083:0x183a47,c=>{
  const ink=resin?'#4e5b21':'#d7f0ee';
  c.strokeStyle=ink;c.lineWidth=11;c.strokeRect(17,17,478,222);
  text(c,'POD',296,183,181,300,ink);
  c.beginPath();c.roundRect(56,53,70,152,31);c.stroke();
  for(const y of [83,153]){
   c.fillStyle=ink;c.fillRect(44,y,29,19);c.fillRect(109,y,29,19);
  }
  c.beginPath();c.moveTo(398,6);c.lineTo(421,31);c.lineTo(435,8);c.fill();
 });
 return place(plate,resin?668.9:572.26,355.8,1.169,-Math.PI/2);
}

export function copyingMill(model:T.Group,ordinary:readonly MapWash[]){
 const wheel=flywheel(),parts=new Fittings();
 // The lathed steel inserts slide up into the original ivory and resin
 // sleeves. Only the exposed cutter and follower move together.
 const cutters=pivot('copy-heads',0,0,0);
 const activate=articulate(model,[cutters],(p,finish)=>{
  if(finish!=='metal'||p.y<1.13||p.y>2.178)return;
  const dx=Math.min(Math.abs(p.x*U-523.4),Math.abs(p.x*U-620.04));
  if(Math.hypot(dx,p.z*U-318.6)<8)return cutters;
 });
 parts.drum(steel,0,-.048,0,.086,.173,14);
 parts.drum(0x971f10,0,.017,0,.193,.085,18);
 parts.drum(0xf04119,0,.062,0,.174,.059,18);
 parts.box(0xffe6a8,0,.091,0,.187,.014,.032,.006);
 const button=place(parts.mesh('mill-cutout'),695.14,348.52,1.195);
 const rig=new T.Group();
 rig.name='copy-mill-drive';rig.visible=false;
 rig.add(wheel,button,pattern(false),pattern(true));
 rig.traverse(o=>o.userData.ragdollCollision=false);
 model.add(rig);
 const first={...ordinary[0]},second={...ordinary[1]},lights=[first,second];
 let stoppedAt=0,coast=0;
 function update({campaign:scene,reducedMotion:reduced,time,cleared}:MapFrame){
  const changed=activate(!!scene);
  if(!scene){
   if(rig.visible)setMapWashes(ordinary);
   rig.visible=false;
   coast=stoppedAt=0;
   return changed;
  }
  rig.visible=true;
  const stopping=scene.beat==='mill-stop';
  const stopped=scene.beat==='mill-clamp'||(scene.stage==='combat'&&cleared);
  const t=stopping?scene.seconds:stopped?2.8:0;
  // Integrate a linearly decreasing angular speed. Stop before the lens
  // settles on the two open forks, and never start again on a skipped line.
  coast=Math.min(t,2.54);
  if(t===0)stoppedAt=time;
  wheel.rotation.y=reduced?0:6.42*(stoppedAt+coast*(1-coast/5.08));
  button.position.y=1.195-.096*smooth(t,.06,.24);
  button.material.emissive.setRGB(.86,.052,.003).multiplyScalar((1-smooth(t,.12,.43))*
   (reduced?.5:.48+.23*Math.sin(time*2.9)));
  const lift=.2*smooth(t,.34,1.04);
  const moved=cutters.position.y!==lift;
  cutters.position.y=lift;
  pose(wheel);pose(button);
  if(moved)pose(cutters);
  // A pair of inspection spots resolves to the same silhouette on each bed.
  // Leave the work lamp burning when the feed and spindle have stopped.
  const reveal=smooth(t,.73,2.36);
  first.x=(695-148*reveal)/U;first.z=349/U;
  first.width=.44+1.23*reveal;first.depth=.5+.92*reveal;first.soft=1.05;
  first.color=reveal>0?0xc0e4ff:0xff6122;
  first.strength=1.86*(1-smooth(t,.05,.6))+1.64*reveal;
  second.x=(590+54*reveal)/U;second.z=(291+58*reveal)/U;
  second.color=0xffcf78;second.strength=1.36+.44*reveal;
  second.depth=.55+.86*reveal;second.soft=3.52-2.46*reveal;
  setMapWashes(lights);
  return changed||moved;
 }
 return {update,get coast(){return coast;}};
}
