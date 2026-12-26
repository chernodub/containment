import * as T from 'three';
import type {MapWash} from './contract';
import {Fittings,place,print,shaft,smooth,spot,stage,text} from './campaignProps';
import {reactorKey} from './reactorKey';

/** The two parallel fixtures on the east of the desk carry a spring cassette.
 * Its dogs pull clear in succession. The empty profile stays in the foam. */
function custody(){
 const casework=new Fittings();
 casework.box(0x263344,0,-.071,0,1.44,.124,1.02,.049);
 casework.box(0x55616d,0,-.041,0,1.385,.057,.96,.027);
 casework.box(0x192334,0,-.019,0,1.344,.038,.902,.012);
 casework.box(0x080f1c,0,.005,-.265,1.234,.013,.307,.006);
 casework.box(0x080f1c,0,.005,.112,.413,.011,.504,.004);
 for(const side of [-1,1]){
  casework.box(0xb48353,side*.664,.016,0,.036,.034,.89);
  casework.box(0xcc9b5b,0,.016,side*.464,1.32,.031,.038);
  casework.box(0x495663,side*.469,.023,.037,.387,.058,.105);
  casework.box(0x9ca9af,side*.494,.059,.037,.21,.03,.046);
  casework.box(0x9ca9af,side*.595,.027,.037,.19,.075,.229,.024);
  casework.box(0x273b4a,side*.59,.061,.037,.11,.047,.155,.018);
  for(const z of [-.418,.418])casework.drum(0xe4c28a,side*.634,.022,z,.034,.041,6);
 }
 const bed=place(casework.mesh('watch-cassette'),1044,176,1.261);
 const dogs=[-1,1].map(side=>{
  const dog=new Fittings();
  dog.box(0x3b4149,0,.19,0,.12,.324,.178,.026);
  dog.box(0xbf7a35,-.091*side,.338,0,.281,.071,.213,.023);
  dog.box(0xf8d488,-.077*side,.375,0,.052,.025,.201);
  dog.drum(0x6a7280,0,.365,0,.04,.036,6);
  return dog.mesh('watch-dog');
 });
 // This is the real second key, down to the two brass witness marks.
 const key=reactorKey();
 key.castShadow=key.receiveShadow=false;
 const mark=print('handover',1.104,.539,0xd1c4a0,c=>{
  c.fillStyle='#752b21';c.fillRect(0,0,512,83);
  text(c,'REACTOR    II',256,67,72,433,'#ffecb3');
  text(c,'OKORO',109,190,75,182,'#202634');
  text(c,'REYES',403,190,75,169,'#202634');
  c.fillStyle='#852f1c';
  c.fill(new Path2D('M213 150 H273 V129 L309 160 273 190 V169 H213Z'));
  c.fillRect(12,223,488,5);
 });
 // Inset into the 24-degree terminal on the west half of the watch desk.
 place(mark,991,175.82,1.117,-1.152);
 return {bed,dogs,key,mark};
}

export function okoro(model:T.Group,ordinary:readonly MapWash[]){
 const {bed,dogs,key,mark}=custody();
 const fallen=shaft('flood-on-the-reload',[26.07,.226,16.66],[30.53,.022,16.13],1.223,0xfffcf4);
 const grille=shaft('plenum-cut',[25.695,3.55,9.28],[26.25,.04,13.07],1.768,0x88ccff);
 // The trail turns away from the southern barricade towards the ripped grille.
 const shells=new Fittings();
 for(let i=0;i<32;i++){
  const t=(i/31)**2,x=844-19*t+27*Math.sin(i*61.48),y=502-119*t+7*Math.cos(i*13.39);
  const a=i*37.16;
  const casing=(r:number,h:number,n:number,offset:number,color:number)=>{
   shells.part(new T.CylinderGeometry(r,r,h,n).rotateZ(Math.PI/2).translate(offset,0,0)
    .rotateY(a).translate(x/32,.039,y/32),color);
  };
  casing(.024,.125,7,0,0xd0954f);
  casing(.027,.018,7,.056,0xffcc79);
  casing(.018,.012,7,-.063,0x29354a);
 }
 const brass=shells.mesh('spent-cases');
 return stage(model,ordinary,'watch',[bed,...dogs,key,mark,brass,fallen,grille],({beat,seconds:t},reduced,focus,edge,settled)=>{
  const handover=beat==='watch-reyes'||settled,lift=beat==='watch-lift';
  grille.visible=fallen.visible=beat!=='combat';
  const open=handover?2:lift?(reduced?2:t):0;
  for(const [i,dog] of dogs.entries()){
   const retract=smooth(open,.08+.094*i,.31+.094*i);
   place(dog,1044+(i?1:-1)*(.46+.134*retract)*32,177.2,1.296,0,0,(i?-1:1)*retract*.84);
  }
  const up=smooth(open,.38,.91),take=smooth(open,.98,1.49);
  key.visible=take<1;
  place(key,1044-take*13,186+take*42,1.442+up*.117-.96*take,-Math.PI/2+up*1.35-take*.6,up*.163,-take*.72);
  if(beat==='watch-line'){
   const reveal=reduced?1:smooth(t,.69,2.4);
   fallen.material.opacity=.27-.16*reveal;
   grille.material.opacity=.03+.24*reveal;
   spot(focus,854-32*reveal,544-213*reveal,2.45,2,2.68,0xb5e7ff,2.64);
   spot(edge,844,571,3.91,2.5,2.7,0xffde9d,.97);
  }else{
   grille.material.opacity=.122;fallen.material.opacity=.13;
   spot(focus,handover?991:1044,177,1.79,1.2,2,0xffbe5b,beat==='watch-key'?3.52:1.034);
  }
 });
}

/** A broken powered ram, an intact *inside* override. The external dog sits
 * still on top of the case. Its two guide rails carry a manual crosspiece. */
export function wardensThrow(model:T.Group,ordinary:readonly MapWash[]){
 const bar=new Fittings();
 bar.box(0x252f35,0,0,0,.786,.293,.156,.033);
 bar.box(0x983722,0,-.054,.085,.768,.32,.101,.031);
 for(const s of [-1,1]){
  bar.box(0x9ea8ad,s*.3,0,-.079,.138,.25,.159,.033);
  bar.box(0xe38937,s*.297,.055,.083,.162,.133,.119,.022);
 }
 bar.part(new T.CylinderGeometry(.062,.062,.64,12).rotateZ(Math.PI/2).translate(0,.067,.137),0x241e1b);
 const release=bar.mesh('inside-throw');
 const stencil=print('inside-engraving',.69,.2,0xdfc689,c=>{
  text(c,'INSIDE RELEASE',256,176,128,473,'#391e15');
 });
 stencil.position.set(0,-.103,.139);
 release.add(stencil);
 const lamp=new Fittings();
 lamp.box(0x47261c,0,0,0,.76,.116,.061,.019);
 const indicator=place(lamp.mesh('release-stripe'),152,379.42,2.506);
 const strap=new Fittings();
 // The rubber standing pad lies below the flattened cotton. A torn live lead
 // droops from the clevis, leaving the doctor's own wrist loop on the mat.
 strap.box(0x101a24,.061,-.023,.139,1.26,.068,1.247,.029);
 for(const x of [-.492,.615])for(let i=0;i<7;i++)
  strap.box(0x35434c,x,.012,-.376+i*.17,.084,.013,.121,.005);
 strap.tube(0x192331,.052,[-.784,1.5,-.621],[-.571,1.284,-.587],[-.431,.721,-.446],
  [-.556,.326,-.33],[-.394,.186,-.177],[-.311,.312,-.242]);
 strap.tube(0xf79a39,.058,[-.444,.855,-.49],[-.427,.723,-.447]);
 for(const [i,tint] of [0xfba254,0x821b13,0x4ab4c1].entries())
  strap.tube(tint,.015,[-.336,.29,-.23],[-.275+i*.019,.372,-.248],[-.292+.056*i,.463,-.228-.05*i]);
 // A broken wrist loop and singed fastening lie against the existing empty glove.
 strap.tube(0x773b21,.028,[-.04,.04,.065],[-.086,.041,.19],[-.229,.028,.249],
  [-.33,.038,.385],[-.24,.039,.398],[-.239,.04,.325]);
 strap.tube(0x28262a,.014,[-.19,.042,.365],[-.235,.035,.479],[-.13,.027,.539],[.07,.03,.49]);
 strap.part(new T.BoxGeometry(.278,.025,.175).rotateY(.18).translate(.075,.034,.49),0xb09662);
 strap.part(new T.BoxGeometry(.248,.018,.152).rotateY(.18).translate(.075,.046,.49),0x982e1c);
 strap.part(new T.BoxGeometry(.135,.012,.044).rotateY(.18).translate(.075,.056,.49),0xf9eed6);
 strap.part(new T.BoxGeometry(.043,.013,.127).rotateY(.18).translate(.075,.062,.49),0xf9eed6);
 const loop=place(strap.mesh('torn-wrist-loop'),193,344,0);
 const ray=shaft('inside-task-light',[5.405,1.29,9.571],[5.87,.12,10.45],.47,0xb9edff);
 const red=new T.Color(0xff3e1a),mint=new T.Color(0x68ffbe);
 return stage(model,ordinary,'warden',[release,indicator,loop,ray],({beat,seconds},reduced,source,hall,settled)=>{
  const t=beat==='warden-door'||settled?3:beat==='warden-release'?(reduced?3:seconds):0;
  const lever=smooth(t,.67,1.19);
  place(release,152,380.4,2.183-.96*lever);
  indicator.material.emissive.copy(red).lerp(mint,lever).multiplyScalar(2.31);
  ray.visible=beat!=='combat';
  ray.material.opacity=.123;
  const travel=smooth(t,1.29,2.8);
  spot(source,151+8*lever,377-4*lever,.35,.32,.82,0xffbe75,.74+.41*lever);
  spot(hall,175+591*travel,346-250*travel,2.03,1.28,3.74,0x7affde,travel*2.95);
 });
}
