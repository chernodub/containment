import * as T from 'three';
import type {MapWash} from './contract';
import {pose} from './hardware';
import {Fittings,place,print,shaft,smooth,spot,stage,text} from './campaignProps';

/** Mara's pear in pencil on address stock and again on her place card. */
export function pear(c:CanvasRenderingContext2D,x:number,y:number,scale:number){
 c.save();
 c.translate(x,y);c.scale(scale,scale);
 c.beginPath();
 c.moveTo(-2,-49);c.bezierCurveTo(-40,-47,-21,-28,-48,1);
 c.bezierCurveTo(-76,44,-34,78,0,66);c.bezierCurveTo(45,76,71,41,46,3);
 c.bezierCurveTo(28,-19,27,-54,-2,-49);
 c.strokeStyle='#344227';c.lineWidth=9;c.stroke();
 c.fillStyle='#b8c932';c.fill();
 c.fillStyle='#445c22';
 c.fill(new Path2D('M-3 -41 L-17 -77 -5 -80 2 -56 Q28 -77 60 -68 Q47 -47 5 -51 L5 -42Z'));
 c.fillStyle='#fffcc5';
 c.fill(new Path2D('M-40 29 Q-38 10 -24 7 L-28 15 -34 39Z'));
 c.restore();
}

/** Oren sketched their new house number on his luggage and place card. */
export function orchardHouse(c:CanvasRenderingContext2D,x:number,y:number,scale:number){
 c.save();
 c.translate(x,y);c.scale(scale,scale);
 c.lineCap='round';c.lineJoin='round';
 const house=new Path2D('M-51 -12 L-1 -57 51 -13 50 54 -50 53Z');
 c.fillStyle='#ffcf7e';c.fill(house);
 c.strokeStyle='#54311d';c.lineWidth=8;c.stroke(house);
 c.stroke(new Path2D('M-68 1 L-1 -59 68 0'));
 c.strokeStyle='#202e36';c.lineWidth=9;
 c.stroke(new Path2D('M-36 4 L-21 -6 -21 35 M22 36 L23 -7 2 21 35 21'));
 c.restore();
}

/** Matching cut ends on the two partitions. Copper shows where the outer
 * jacket is missing. The torn lengths hang into the passage at ankle height. */
function cutLeads(){
 const leads=new Fittings();
 for(const x of [886/32,1166/32])for(const side of [-1,1]){
  const z=(side>0?116:284)/32;
  const loose=x<30?1:-1;
  leads.tube(0x24343f,.064,[x-.15,.68,z-.17*side],[x-.15,.68,z+.11*side],
   [x-.26,.47,z+.35*side],[x-.11,.259,z+.48*side],[x+.21,.302,z+.61*side]);
  leads.tube(0xc4934e,.076,[x-.137,.68,z-.08*side],[x-.153,.68,z+.127*side]);
  for(let i=0;i<3;i++){
   const az=z+(.87+.16*i)*side;
   leads.tube(i===1?0x80382a:0xbf7836,.017,[x+.172,.3,z+.599*side],[x+.281,.29+i*.028,z+.75*side],
    [x+.175+.126*i*loose,.166+i*.091,az]);
  }
 }
 return leads.mesh('two-cut-bundles');
}

export function valeLuggage(model:T.Group,ordinary:readonly MapWash[]){
 // Bottom-hinged address sleeve tucked inside the existing open family trunk.
 const card=print('first-address',1.045,.524,0xeee1bc,c=>{
  c.fillStyle='#ac4f2e';c.fillRect(0,0,512,32);c.fillRect(0,225,512,31);
  c.fillStyle='#8c6b4c';c.fillRect(20,99,337,3);
  text(c,'MARA + OREN VALE',185,88,60,322,'#3b3731');
  text(c,'14 Orchard Row',188,169,74,330,'#183b43','Kalam');
  text(c,'NEW EARTH',189,211,45,279,'#863d2a');
  pear(c,430,132,1.08);
 });
 const tag=new T.Group();
 card.position.y=.263;
 tag.add(card);
 const rim=new Fittings();
 rim.box(0x87523b,0,.261,-.019,1.10,.565,.035,.01);
 for(const sign of [-1,1]){
  rim.box(0xe4aa51,sign*.537,.262,0,.027,.541,.04);
  rim.box(0xb58545,sign*.39,0,-.013,.14,.071,.074,.02);
  rim.box(0x744831,sign*.34,.535,-.001,.13,.04,.05);
 }
 tag.add(rim.mesh('address-sleeve'));
 place(tag,572.8,652,.494);
 const ray=shaft('through-the-cut',[22.39,1.31,4.24],[39.97,.016,7.79],1.61,0xffb255);
 const slit=shaft('under-the-cable',[22.39,.37,4.54],[40.17,.028,8.81],.43,0xffcc82);
 // These are the map's own local lamp instances (already isolated by shine).
 const lamps:{color:T.Color;steady:T.Color}[]=[];
 model.getObjectByName('cabin-lamp')?.traverse(o=>{
  if(o instanceof T.Mesh&&o.material.name==='glow')lamps.push({color:o.material.color,steady:o.material.color.clone()});
 });
 const dim=(gain:number)=>{for(const {color,steady} of lamps)color.copy(steady).multiplyScalar(gain);};
 return stage(model,ordinary,'home',[tag,ray,slit,cutLeads()],({beat,seconds:t},reduced,caseLight,window,settled)=>{
  const up=beat==='home-tag'||(beat==='combat'&&!settled)?0:beat==='home-lift'&&!reduced?smooth(t,.14,.93):1;
  tag.rotation.x=-1.52+up*.76;
  pose(tag);
  const reveal=beat==='home-light';
  const power=reveal?smooth(t,.18,.72):beat==='home-address'?1:0;
  dim(.04+.96*power);
  const travel=reduced?1:smooth(t,.29,2.42);
  ray.visible=slit.visible=reveal;
  ray.material.opacity=power*(.28+.21*Math.sin(travel*Math.PI));
  slit.material.opacity=power*.67;
  spot(caseLight,573,650,1.42,.84,2.1,0xffbd66,beat==='home-tag'?2.8:.94);
  if(reveal){
   spot(caseLight,862+131*travel,175+22*travel,5.18+8.77*travel,.42,.95,0xffa74a,1.61*power);
   spot(window,754+445*travel,146+95*travel,1.46,1.08,1.67,0xffbd5e,4.86*power);
  }else window.strength*=power;
 },()=>dim(1));
}

function reservation(name:string,y:number){
 const card=print('place-'+name,.346,.166,0xffedc4,c=>{
  c.fillStyle='#995125';
  c.fillRect(9,8,494,9);c.fillRect(9,234,494,9);
  c.fillStyle='#20483c';c.fillRect(12,21,488,5);
  text(c,name,303,186,165,350,'#172a27','Kalam');
  if(name==='Mara')pear(c,75,137,.78);
  else orchardHouse(c,75,137,.78);
 });
 const rest=new Fittings();
 // Tuck the backing inside the fold, clear of the printed edge on both sides.
 rest.part(new T.BoxGeometry(.323,.166,.013).rotateX(.66).translate(0,.01,-.054),0xdab88a);
 card.add(rest.mesh('ticket-fold'));
 return place(card,352,y,.863,-.33,-1.34);
}

export function arrivalSunset(model:T.Group,ordinary:readonly MapWash[]){
 const west=shaft('between-the-branches',[14.4,4.04,21.8],[9.2,.1,27.3],1.28,0xff9752);
 const east=shaft('between-the-leaves',[25.1,5.71,16.3],[13.2,.1,26.37],1.41,0xffb256);
 const cards=[reservation('Mara',801.52),reservation('Oren',826.48)];
 const amber=new T.Color(0xffcd74),rose=new T.Color(0xfd5d50),sky=new T.Color();
 return stage(model,ordinary,'table',[...cards,west,east],({beat,seconds},reduced,table,canal)=>{
  const t=beat==='table-sunset'?(reduced ? .58 : smooth(seconds,.15,5.75)):1;
  const sun=Math.sin(Math.PI*t);
  // Long bars of golden hour cross the canal, the two names, then the chairs.
  const drift=4.4*(.5-t);
  for(const band of [west,east]){
   band.visible=beat!=='combat';
   band.position.x=drift;
   band.material.opacity=(band===west ? .054 : .083)+.175*sun;
   pose(band);
  }
  const crossing=smooth(t,.025,.92);
  spot(table,673-313*crossing,655+155*crossing,1.28,7.62,3.24,sky.copy(amber).lerp(rose,t).getHex(),.77+3.2*sun);
  spot(canal,672-96*t,651+42*t,7.15,4.8,5.08,0xff624d,.57+1.03*sun);
 });
}
