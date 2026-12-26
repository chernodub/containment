import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hardware,pose} from './hardware';

type Pieces=[T.BufferGeometry,number][];
type Edge=[number,number][];
const rubber=0x101c27,weave=0x263744,steel=0x526d7c,ceramic=0xb3c8cc,ochre=0xe6a534;
const smooth=T.MathUtils.smoothstep;

/** Work in the bit's frame. +X runs down the grip towards the right wrist,
 * +Z is the thumb side. Leave both brass witness marks clear of the glove. */
function pad(x:number,y:number,z:number,w:number,h:number,d:number,r:number,pitch=0){
 return new RoundedBoxGeometry(w,h,d,1,r).rotateX(pitch).translate(x,y,z);
}
function shield(edge:Edge,y:number,height:number,bevel=0){
 const outline=new T.Shape(edge.map(([x,z])=>new T.Vector2(x,-z)));
 return new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:bevel>0,bevelSize:bevel,
  bevelThickness:bevel,bevelSegments:1}).rotateX(-Math.PI/2).translate(0,y,0);
}

/** Dorsal ceramic, yellow safety lip and the same stamped berth as the
 * pressure glove against the canopy. All the marks are part of the batch. */
function gauntlet(){
 const parts:Pieces=[
  [pad(.481,.755,-.024,.508,.178,.409,.084),weave],
  [pad(.612,.719,-.018,.344,.212,.357,.095),rubber],
  [pad(.506,.688,.102,.316,.145,.145,.069),weave],
  [shield([[.294,.104],[.263,.013],[.283,-.118],[.336,-.181],[.533,-.21],[.655,-.131],
   [.676,.059],[.516,.15],[.35,.16]],.797,.052,.022),rubber],
  [shield([[.306,.092],[.285,.012],[.307,-.11],[.346,-.153],[.516,-.167],[.62,-.116],
   [.64,.038],[.51,.115],[.349,.14]],.849,.032,.014),ceramic],
  [shield([[.336,-.17],[.53,-.193],[.634,-.127],[.564,-.133],[.51,-.153]],.844,.032,.007),ochre],
  [shield([[.393,.143],[.533,.116],[.651,.034],[.526,.136]],.836,.028,.006),steel],
 ];
 const digit=(z:number,edge:Edge)=>parts.push([shield(edge.map(([x,y])=>[.417+.0095*y,z-.0095*x]),.89,.013),rubber]);
 digit(.096,[[0,0],[1.7,0],[1.7,6],[3.1,6],[3.1,3],[5,3],[5,10],[3.1,10],[3.1,7.8],[0,7.8]]);
 const one:Edge=[[0,1.4],[2,0],[3,0],[3,10],[1,10],[1,2.7],[0,3.3]];
 digit(.033,one);digit(-.012,one);
 digit(-.06,[[0,0],[5,0],[5,5],[2,6.6],[2,8],[5,8],[5,10],[0,10],[0,5.6],[3,4],[3,1.9],[0,1.9]]);
 for(const x of [.355,.568]){
  parts.push([new T.CylinderGeometry(.017,.017,.024,8).translate(x,.888,-.011),steel],
   [new T.CylinderGeometry(.009,.009,.013,6).translate(x,.9,-.011),rubber]);
 }
 return hardware('bathys-right-glove',parts);
}

/** Two saddles to a hinge. The distal pads hook under the bar, with their
 * fingertips stopping short of the stem. The little finger leaves first. */
function fingers(inner:boolean){
 const parts:Pieces=[];
 for(const i of inner?[0,1]:[2,3]){
  const x=[.189,.303,.419,.526][i],w=[.114,.119,.113,.099][i];
  const tip=i===3?.037:0;
  parts.push(
   [pad(x,.719,-.14,w,.134,.192,.055,-.49),weave],
   [pad(x,.739,-.17,w*.98,.113,.151,.041,-.69),rubber],
   [pad(x,.772,-.191,w*.85,.066,.123,.021,-.69),ceramic],
   [pad(x,.593+tip,-.217,w,.234-tip*2,.128,.052),rubber],
   [pad(x,.625+tip,-.263,w*.87,.116,.067,.028,-.08),steel],
   [pad(x,.628+tip,-.29,w*.68,.082,.026,.012,-.08),ceramic],
   [pad(x,.46+tip,-.18,w*.94,.127,.146,.048,-.65),weave],
   [pad(x,.418+tip,-.111-tip,w*.87,.106,.166-tip,.048),rubber],
  );
 }
 const mesh=hardware(inner?'index-grip':'outer-grip',parts);
 mesh.position.set(0,.745,-.135);
 mesh.geometry.translate(0,-.745,.135);
 return mesh;
}

function thumb(){
 const mesh=hardware('opposing-thumb',[
  [pad(0,0,0,.31,.169,.149,.063).rotateY(.31).translate(.49,.692,.139),weave],
  [pad(.336,.624,.185,.229,.164,.155,.066),rubber],
  [pad(.362,.659,.228,.151,.121,.106,.041,.32),steel],
  [pad(.349,.68,.249,.121,.089,.077,.034,.32),ceramic],
  [pad(.215,.553,.168,.135,.178,.138,.059),weave],
  [pad(.219,.556,.217,.113,.126,.069,.029),steel],
  [pad(.219,.489,.137,.129,.072,.097,.03),rubber],
 ]);
 mesh.position.set(.588,.715,.111);
 mesh.geometry.translate(-.588,-.715,-.111);
 return mesh;
}

/** Closed elliptical cuff rings, each socketed into the flexible throat.
 * The forearm swings about the wrist independently of the rotating palm. */
function sleeve(){
 const ring=(from:number,to:number,r:number,flare=0)=>{
  const profile=[[0,from],[r-.018,from],[r,from+.014],[r+flare,to-.014],[r+flare-.018,to],[0,to]];
  return new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),16)
   .rotateZ(-Math.PI/2).scale(1,.83,1);
 };
 const parts:Pieces=[
  [ring(-.094,.523,.171,.087),rubber],
  [ring(.034,.1,.22),steel],
  [ring(.111,.186,.234),weave],
  [ring(.192,.259,.245),0xb06036],
  [ring(.265,.32,.249),rubber],
  // Continue the sleeve beyond the tall desktop crop, including its
  // underside when the elbow is lifted for the approach.
  [ring(.307,2.52,.265,.1),ceramic],
  [ring(2.485,4.38,.354,.053),weave],
  [ring(.384,.478,.281,.005),ochre],
  [pad(1.309,.229,0,1.774,.113,.32,.036),rubber],
  [pad(1.319,.268,0,1.693,.08,.26,.028),weave],
  [pad(.743,.306,0,.113,.028,.174,.008),rubber],
  [pad(.741,.318,0,.029,.017,.133,.006),0x92d4e2],
 ];
 for(const z of [-.079,.079]){
  parts.push([new T.CylinderGeometry(.032,.032,.031,10).translate(.562,.304,z),rubber],
   [new T.CylinderGeometry(.023,.023,.022,6).translate(.562,.318,z),steel],
   [new T.CylinderGeometry(.011,.011,.021,6).translate(.562,.324,z),rubber]);
 }
 const arm=hardware('bathys-bracer',parts);
 arm.position.set(.723,.748,-.017);
 return arm;
}

export function operatorGlove(key:T.Mesh){
 const hand=gauntlet(),index=fingers(true),outer=fingers(false),opposed=thumb(),arm=sleeve();
 hand.add(index,outer,opposed,arm);
 hand.visible=false;
 key.add(hand);
 const axis=new T.Euler(0,0,0,'YXZ'),direction=new T.Quaternion();
 let loose=-1,release=-1,angle=-1,seat=-1;
 return (show:boolean,turn:number,insertion:number,clock:number,reduced:boolean)=>{
  const was=hand.visible;
  hand.visible=show;
  if(!show)return was;
  // Carry it tight, relax on seating, then squeeze before taking the load.
  const slack=reduced?0:smooth(insertion,1.17,1.35)*(1-smooth(turn,0,.091));
  const withdrawal=Math.max(0,clock-.37);
  if(was&&loose===slack&&release===withdrawal&&angle===turn&&seat===insertion)return false;
  loose=slack;release=withdrawal;angle=turn;seat=insertion;
  const lift=smooth(clock,.5,.75),away=smooth(clock,.62,1.04);
  index.rotation.x=.114*slack+1.21*smooth(clock,.407,.62);
  outer.rotation.x=.156*slack+1.29*smooth(clock,.37,.58);
  opposed.rotation.x=-.11*slack-.98*smooth(clock,.39,.61);
  hand.position.set(.017+1.91*away,.017*slack+.414*lift,2.37*away);
  // Aim the sleeve back towards the operator, including through the roll
  // as the bit is presented. A rigid extension of the bar would sweep it
  // sideways through the hinge of the desk.
  axis.set(-.084,-1.147+.581*turn-.19*away,-.119,'YXZ');
  arm.quaternion.copy(key.quaternion).invert().multiply(direction.setFromEuler(axis));
  index.updateMatrix();outer.updateMatrix();opposed.updateMatrix();arm.updateMatrix();
  pose(hand);
  return true;
 };
}
