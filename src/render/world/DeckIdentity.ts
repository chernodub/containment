import {CRYO_BANKS} from '../../game/roguelike/authoredRoomTopologies';
import {paintDeckAftermath} from './DeckAftermath';
import {ROOM_STORY_ROUTE, type StoryTemplateId} from '../../game/roguelike/storyRooms';
import type {RoomTemplate} from '../../game/roguelike/types';
import {clipFightingDeck} from './FightingDeck';
import {deckSolidRectangles} from './DeckMarkings';
import type {InfiniteTile} from '../../game/infinite/arena';
import {infiniteDeck} from './InfiniteDeck';

// Room-space artwork for the existing wear atlas. Neutral grey leaves the
// steel intact, darker inks absorb light and lighter pigments pick up fill.
type Scheme = {
  legend:string; at:[number,number]; ink:string; lamp:string;
  runs:string[]; dial?:[number,number,number]; windows?:[number,number,number,number];
};
const plans:Record<StoryTemplateId,Scheme>={
  'awakening-bay':{legend:'THAW',at:[350,316],ink:'#65cbda',lamp:'#60f8ff',
    runs:['M204 478H565L608 521V691L660 743H940L984 699V536L1042 478H1120','M565 478H1042',
      'M608 691L556 743H456L394 805V908L454 968H784L844 908V793L894 743',
      'M984 556L1028 600H1168L1212 644V762L1156 818H908L844 882'],
    dial:[224,440,107],windows:[62,254,1.15,3]},
  'passenger-vault':{legend:'STASIS',at:[215,341],ink:'#69cbb9',lamp:'#83fff0',
    runs:['M54 396H920L962 438H1140','M253 396V644L305 696H932L962 666V438','M600 252V696',
      'M253 644L172 725V876L242 946H874L962 858V666'],windows:[76,258,1.13,3]},
  'residential-gallery':{legend:'HAB',at:[349,408],ink:'#edaf72',lamp:'#ffcf7e',
    runs:['M96 204H166L236 274V483L300 515H899L966 480H1408','M236 483V677L285 726H908L966 668V480',
      'M1060 480V244L1116 188H1260L1308 236V724L1260 772H1116L1060 716Z'],
    windows:[206,116,-.4,4]},
  'communal-atrium':{legend:'EDEN',at:[320,370],ink:'#afcf85',lamp:'#ffdc8d',
    runs:['M216 488H728Q839 488 900 422L974 348H1148L1220 420H1268','M390 488Q441 488 441 404V294Q441 231 506 231H738Q822 231 852 315L891 429',
      'M390 488Q441 488 441 554V625Q441 718 534 718H856Q932 718 932 642V506Q932 458 891 429'],
    dial:[579,357,185],windows:[332,161,-.34,6]},
  'crew-checkpoint':{legend:'SCREEN',at:[531,387],ink:'#e9ae51',lamp:'#93cfff',
    runs:['M48 479H620L665 434H1370','M556 479L616 539V665L674 723H953L997 679V479L952 434','M616 479V210L664 162H954L997 205V434'],windows:[300,94,-.25,4]},
  armory:{legend:'ISSUE',at:[115,351],ink:'#b7c8df',lamp:'#ffa759',
    runs:['M65 475H196L260 539V605L342 687H851L964 574V525L1014 475H1154','M196 475V305L280 221H330','M1014 475V305L930 221H877','M649 687V445L708 386'],dial:[600,440,300]},
  'freight-hold':{legend:'CARGO',at:[359,372],ink:'#f6b448',lamp:'#ffaf43',
    runs:['M52 400H194L274 320H871L990 439V674L1037 721H1160','M654 320L591 383V612L651 672H991'],windows:[26,330,1.17,4]},
  'breached-loading-bay':{legend:'DOCK',at:[166,368],ink:'#f9a464',lamp:'#ff9d4f',
    runs:['M102 481H296L495 680H876L1026 530H1092','M296 481V261L375 182H525'],windows:[59,399,1.1,3]},
  'relay-racks':{legend:'PATCH',at:[398,406],ink:'#61d7bd',lamp:'#4affda',
    runs:['M56 531H425L485 556H787L847 531H1270','M425 531L485 471V314L595 204H780L847 271V531','M485 556V758L565 838H767L847 758V531']},
  'transmission-chamber':{legend:'UPLINK',at:[453,500],ink:'#8fb6ed',lamp:'#82d9ff',
    runs:['M34 478H265L395 608H854L980 482H1175','M657 608V223H710L764 277H963'],dial:[701,521,225]},
  'diagnostic-gallery':{legend:'SCAN',at:[206,404],ink:'#80cad8',lamp:'#80f0ff',
    runs:['M36 519H592L655 582H912L982 512H1233','M592 519V394L646 340V162'],windows:[45,323,1.14,4]},
  'safety-interlock-station':{legend:'RECORD',at:[317,589],ink:'#eaba73',lamp:'#ffc979',
    runs:['M70 510H442L491 477H808L856 510H1238','M442 510V664L495 717H812L856 673V510'],dial:[647,438,180]},
  'coolant-plant':{legend:'RETURN',at:[304,394],ink:'#63d0bf',lamp:'#58ffe9',
    runs:['M55 510H1302','M468 510V302L557 213H848L941 306V679L856 764H506L468 726Z'],dial:[680,480,239]},
  'service-shaft-landing':{legend:'LIFT',at:[117,319],ink:'#ffc46c',lamp:'#ffb45c',
    runs:['M58 477H209V208L283 134H1160','M209 477V698L274 763H943L1000 706V189L945 134'],windows:[32,309,1.12,3]},
  'infested-workshop':{legend:'MILL',at:[134,432],ink:'#d9b469',lamp:'#b5ed83',
    runs:['M48 538H403L493 448H751L923 620H1216','M404 537V666L473 735H788L912 609'],windows:[60,388,1.03,4]},
  'swarm-junction':{legend:'VENT',at:[152,411],ink:'#bfc178',lamp:'#d2eb83',
    runs:['M40 488H429L492 551H989L1052 488H1160','M492 551L570 629V983','M570 551V62'],dial:[605,505,178]},
  'shielding-gate':{legend:'SHIELD',at:[169,384],ink:'#aface9',lamp:'#c7a6ff',
    runs:['M68 452H259L303 408H534L583 457H1354','M259 452V714L320 775H527L583 719V457','M698 457L823 325H1066L1191 457'],windows:[35,390,1.16,4]},
  'containment-annulus':{legend:'RING',at:[245,447],ink:'#b2a1e5',lamp:'#c4a0ff',
    runs:['M73 557H404L501 460V345L617 249H1018L1132 363V674L1021 785H614L404 575V557','M1132 557H1404'],dial:[800,520,309]},
  'manual-control-chamber':{legend:'MANUAL',at:[330,465],ink:'#e7b181',lamp:'#ffb36b',
    runs:['M70 512H495L607 624H779L891 512H1240','M640 623V855'],dial:[640,462,232],windows:[45,407,1.2,3]},
  'overload-floor':{legend:'CORE',at:[382,457],ink:'#f9a04f',lamp:'#ff842e',
    runs:['M108 568H327L543 784H850L1048 586V409L899 260H390L299 351V540L327 568','M1048 568H1191'],dial:[700,510,266]},
};

type Pen=CanvasRenderingContext2D;

function stroke(c:Pen,path:Path2D,color:string,width:number,alpha:number,dash:number[]=[]){
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.setLineDash(dash);c.stroke(path);
}

function castLight(c:Pen,x:number,y:number,rx:number,ry:number,color:string,strength:number,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.4,color+'88');g.addColorStop(1,color+'00');
  c.globalAlpha=strength;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

// Louvered clerestory. Foreshorten each cast pane, soften the far edge,
// and leave a broken line of dark mullions across the lit approach.
function skylight(c:Pen,[x,y,angle,count]:NonNullable<Scheme['windows']>,color:string){
  c.save();c.translate(x,y);c.rotate(-angle);
  const beam=c.createLinearGradient(0,0,0,368);
  beam.addColorStop(0,color+'00');beam.addColorStop(.10,color);
  beam.addColorStop(.38,color+'90');beam.addColorStop(1,color+'00');
  for(let i=0;i<count;i++){
    c.fillStyle=beam;
    // The projected jamb loses definition as it recedes across the plates.
    for(let k=0;k<6;k++){
      c.globalAlpha=.062;
      c.beginPath();c.moveTo(k-3,0);c.lineTo(46-k,0);
      c.lineTo(67-4*k,368);c.lineTo(-20+4*k,368);c.fill();
    }
    c.translate(62,0);
  }
  c.restore();
}

function indexRing(c:Pen,[x,y,r]:NonNullable<Scheme['dial']>,ink:string){
  c.save();c.translate(x,y);
  const arc=(radius:number,start:number,end:number)=>{
    const p=new Path2D();p.arc(0,0,radius,start,end);return p;
  };
  stroke(c,arc(r-9,0,Math.PI*2),'#344149',27,.48);
  for(let i=0;i<8;i++){
    stroke(c,arc(r,.028,.75),ink,3,.68);
    stroke(c,arc(r-18,.025,.75),'#cdd4cb',1.8,.33);
    stroke(c,arc(r-9,.035,.73),ink,9,.48,[2,9]);
    stroke(c,arc(r+6,.028,.18),ink,5,.65);
    c.rotate(Math.PI/4);
  }
  c.restore();
}

function station(c:Pen,{at:[x,y],legend,ink}:Scheme,index:number){
  c.save();c.translate(x,y);c.textAlign='center';c.textBaseline='middle';
  // Keep the stencilled identifier legible across line changes and scuffs.
  c.save();c.scale(1.95,1);
  const primer=c.createRadialGradient(0,0,29,0,0,53);
  primer.addColorStop(0,'#999999');primer.addColorStop(1,'#99999900');
  c.globalAlpha=.86;c.fillStyle=primer;c.fillRect(-53,-53,106,106);c.restore();
  c.globalAlpha=.79;c.fillStyle='#d5dfd9';c.font='600 62px "Barlow Condensed",sans-serif';
  c.fillText(String(index+1).padStart(2,'0'),-36,0,58);
  c.fillStyle=ink;c.fillRect(-1,-19,3,41);
  c.font='600 18px "Barlow Condensed",sans-serif';c.fillText(legend,41,9,65);
  for(let i=0;i<5;i++)c.fillRect(11+i*12,-12,8,4);
  c.restore();
}

/** Small service marks at the new turns. They share the baked wear layer
 * and use the local deck ink so they stay distinct from live warnings. */
function serviceMarks(c:Pen,id:string,ink:string,lamp:string){
  c.save();
  c.fillStyle=ink;
  c.font='600 17px "Barlow Condensed",sans-serif';
  c.textAlign='left';c.textBaseline='middle';
  switch(id){
    case 'awakening-bay':
      castLight(c,1136,679,106,82,lamp,.24);
      stroke(c,new Path2D('M1118 699h19l5 -7 6 14 7 -22 5 15h29'),ink,3,.68);
      c.fillText('RECOVERY',1118,719,71);
      break;
    case 'passenger-vault':
      castLight(c,787,878,162,100,lamp,.3);
      c.globalAlpha=.72;
      c.fillText('LIFE SUPPORT',728,901,107);
      for(let i=0;i<11;i++)c.fillRect(729+i*9,916,5,4);
      break;
    case 'residential-gallery':
      // Mirror the cabin signs across the short path to the exit.
      for(const [y,label] of [[420,'N 01–03'],[540,'S 01–03']] as const){
        c.globalAlpha=.66;
        c.fillText(label,1112,y,63);
        c.fillRect(1182,y-7,3,14);
      }
      break;
    case 'communal-atrium':
      castLight(c,711,649,142,88,lamp,.31);
      // The promenade paving echoes the elliptical leaves by the garden.
      c.translate(844,618);c.rotate(.3);c.globalAlpha=.42;
      c.fill(new Path2D('M0 24Q-43 9 -34 -19Q-2 -15 0 24M4 20Q-2 -18 22 -33Q30 -9 4 20M9 22Q20 5 39 5Q32 24 9 22'));
      break;
  }
  c.restore();
}

export type InfiniteWear = { steel:HTMLImageElement; decals:HTMLImageElement };

/** Paint the existing steel deck's wear channel in tile coordinates. Every run
 * exits at a shared socket with a solid terminal so even negative sectors join. */
export function paintInfiniteTile(c:Pen, tile:InfiniteTile, wear?:InfiniteWear){
  const t=tile.template,seed=t.arenaSeed!;
  const {ink}=infiniteDeck(t),{x,y}=t.spawn;
  const start=tile.col===1&&tile.row===1;
  const dial=start||t.name.endsWith('Ring');
  c.save();
  c.fillStyle='#999999';c.fillRect(0,0,t.width,t.height);
  // Poly Haven's worn plate supplies the scuffs and oxidation. The existing
  // room decal atlas adds trolley tracks and spills near the machinery.
  if(wear){
    c.globalAlpha=.38;
    c.drawImage(wear.steel,0,0,t.width,t.height);
    c.globalAlpha=1;
  }
  const stamp=(index:number,row:number,x:number,y:number,width:number,depth:number,angle:number,opacity:number)=>{
    if(!wear)return;
    const cell=wear.decals.width/4;
    c.save();c.translate(x,y);c.rotate(angle);
    c.globalCompositeOperation='multiply';c.globalAlpha=opacity;
    c.drawImage(wear.decals,(index%4)*cell+1,row*cell+1,cell-2,cell-2,-width/2,-depth/2,width,depth);
    c.restore();
  };

  c.lineJoin='round';
  for(let i=0;i<4;i++){
    c.save();c.translate(x,y);c.rotate(i*Math.PI/2);
    const reach=i%2?y:x,side=(seed&(16<<i))?1:-1;
    const inset=48+((seed>>>(2*i))&3)*12;
    const trace=new Path2D();
    trace.moveTo(dial?141:68,0);
    trace.lineTo(163,0);
    trace.lineTo(163+inset,side*inset);
    trace.lineTo(reach-132,side*inset);
    trace.lineTo(reach-132+inset,0);
    trace.lineTo(reach,0);
    stamp(seed+i,3,reach*.59,-side*42,63,149,Math.PI*.42,.63);
    stroke(c,trace,'#172a34',21,.56);
    stroke(c,trace,ink,11,.65);
    stroke(c,trace,'#253541',6,.78);
    stroke(c,trace,ink,2.4,.56,[15,6]);
    const arrow=new Path2D();
    for(let n=0;n<3;n++){
      const u=reach-37-n*12;
      arrow.moveTo(u,side*13);arrow.lineTo(u+7,side*20);arrow.lineTo(u,side*27);
    }
    stroke(c,arrow,ink,4,.69);
    // Inset service lamps stitch small pockets of light to the lane.
    const socket=new Path2D();socket.moveTo(reach-94,-side*17);socket.lineTo(reach-43,-side*17);
    stroke(c,socket,'#13232d',9,.86);
    stroke(c,socket,ink,3.8,.87,[13,6]);
    castLight(c,reach-69,-side*17,60,30,ink,.24);
    c.restore();
  }
  const bank=seed&64?x-315:x+100;
  skylight(c,[bank,y-250,(seed&128?.36:-.34),2+seed%3],ink);
  if(dial)indexRing(c,[x,y,141],ink);
  const legend=start?'INFINITE':t.name.split(' ').pop()!.toUpperCase();
  station(c,{at:[x,start?y+71:y],legend,ink,lamp:ink,runs:[]},seed%99);
  // Faded skirt shadows and interrupted apron paint follow the actual bays.
  for(const [i,r] of t.obstacles.entries()){
    const cx=r.x+r.width/2,cy=r.y+r.height/2;
    const p=new Path2D();p.rect(r.x,r.y,r.width,r.height);
    castLight(c,cx,cy,r.width*.5+80,r.height*.5+76,'#0e1925',.78);
    stamp(seed+i,2,cx,cy+r.height*.5,119,63,.10,.46);
    stamp(seed+i+1,3,cx,cy-r.height*.5-32,109,66,.20,.63);
    stroke(c,p,'#13232d',44,.16);
    stroke(c,p,'#0c1820',14,.55);
    const frame=new Path2D();frame.rect(r.x-12,r.y-12,r.width+24,r.height+24);
    stroke(c,frame,ink,3,.68,[28,9,3,9]);
    const edge=new Path2D();edge.moveTo(cx-22,r.y-7);edge.lineTo(cx+22,r.y-7);
    stroke(c,edge,'#0d1d24',9,.9);
    stroke(c,edge,ink,4,.94);
    castLight(c,cx,r.y-7,66,42,ink,.36);
    const apron=new Path2D();
    for(let i=8;i<r.width-12;i+=15){
      apron.moveTo(r.x+i,r.y+r.height+18);
      apron.lineTo(r.x+i+9,r.y+r.height+27);
    }
    stroke(c,apron,i%2?ink:'#e9bf67',5,.58);
  }
  for(const p of t.breaches){
    const lip=new Path2D();lip.rect(p.x-28,p.y-22,56,44);
    stroke(c,lip,ink,3,.68,[18,8]);
    const grille=new Path2D();
    for(let k=-4;k<=4;k++){
      grille.moveTo(p.x+5*k,p.y-17);grille.lineTo(p.x+5*k,p.y+17);
    }
    stroke(c,grille,'#121d23',4,.94);
    castLight(c,p.x,p.y,44,40,ink,.19);
  }
  c.restore();
}

export function paintDeckIdentity(c:Pen,t:RoomTemplate){
  const scheme=plans[t.id as StoryTemplateId];if(!scheme)return;
  const {ink,lamp,runs,dial,windows}=scheme;
  c.save();clipFightingDeck(c,t);c.globalCompositeOperation='source-over';c.lineJoin='round';
  if(dial)indexRing(c,dial,ink);
  for(const run of runs){
    const path=new Path2D(run);
    stroke(c,path,'#31434c',29,.32);
    stroke(c,path,ink,18,.48);
    stroke(c,path,'#394754',10,.75);
    stroke(c,path,ink,3,.68,[32,8,4,8]);
  }
  // Baked contact occlusion and reflected colour hug actual solid edges.
  const shapes=[...t.voids??[]].map(poly=>{
    const p=new Path2D();for(const v of poly)p.lineTo(v.x,v.y);p.closePath();return p;
  });
  for(const r of deckSolidRectangles(t)){
    const p=new Path2D();p.rect(r.x,r.y,r.width,r.height);shapes.push(p);
  }
  for(const p of shapes){
    stroke(c,p,'#1b2430',41,.12);stroke(c,p,'#0d1b27',20,.22);stroke(c,p,'#091625',9,.46);
  }
  serviceMarks(c,t.id,ink,lamp);
  paintDeckAftermath(c,t.id);
  if(windows)skylight(c,windows,lamp);
  for(const p of t.breaches){
    castLight(c,p.x,p.y,72,49,lamp,.24);
    const lip=new Path2D();lip.rect(p.x-27,p.y-22,54,44);
    stroke(c,lip,ink,3,.63,[17,8]);
  }
  castLight(c,t.spawn.x-50,t.spawn.y,148,91,lamp,.37);
  castLight(c,t.exit.x+24,t.exit.y,135,90,lamp,.32);
  if(t.id==='awakening-bay'){
    for(const bank of CRYO_BANKS)for(const {x,y} of bank.slots){
      castLight(c,x,y<t.spawn.y?356:520,67,86,lamp,.42);
    }
  }else if(t.id==='passenger-vault'){
    for(const z of [356,520])for(const x of [370,465,730,832])castLight(c,x,z,67,86,lamp,.42);
  }
  if(dial&&(t.id==='overload-floor'||t.id==='containment-annulus')){
    const [x,y]=dial;
    const radius=t.id==='overload-floor'?173:232;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      castLight(c,x+Math.cos(a)*radius,y+Math.sin(a)*radius,109,66,lamp,.34,a);
    }
  }
  station(c,scheme,ROOM_STORY_ROUTE.findIndex(room=>room.templateId===t.id));
  c.restore();
}
