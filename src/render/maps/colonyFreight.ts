import * as T from 'three';
import type {MapWash} from './contract';
import {Fittings,place,print,smooth,spot,stage,text} from './campaignProps';
import {pose} from './hardware';

/** An old seed catalogue illustration sewn to the inside of the flap. The
 * cross-section makes the eight little brown pips recognisable in close-up. */
function pearCutting(){
 const leaf=print('pear-cutting',.886,.372,0xdacb9f,c=>{
  c.strokeStyle='#7d5125';c.lineWidth=4;c.setLineDash([6,7]);c.strokeRect(10,10,492,236);
  c.setLineDash([]);c.lineWidth=6;
  const twig=new Path2D('M72 96 Q119 52 210 66 Q274 75 356 44 M206 63 Q193 81 173 86 M322 46 L324 91');
  c.stroke(twig);
  c.fillStyle='#336038';
  c.fill(new Path2D('M147 66 Q85 40 56 60 Q84 91 147 66 M220 63 Q192 25 139 32 Q160 61 220 63 M270 60 Q294 29 360 35 Q326 67 270 60 M349 48 Q400 40 438 94 Q385 99 349 48Z'));
  c.lineWidth=2;c.strokeStyle='#b8b960';
  c.stroke(new Path2D('M63 61 L141 67 M155 38 L218 62 M342 39 L271 61 M353 50 L422 88'));
  for(const [x,cut] of [[169,false],[326,true]] as const){
   c.save();c.translate(x,82);c.rotate(cut?-.14:.18);
   const pear=new Path2D('M1 -4 C-29 -6 -23 34 -46 53 C-91 102 -53 145 -8 134 C34 146 84 106 47 58 C26 36 30 -1 1 -4Z');
   c.lineWidth=7;c.strokeStyle='#5e642e';c.stroke(pear);
   c.fillStyle=cut?'#f7e7b6':'#abb13b';c.fill(pear);
   if(cut){
    c.fillStyle='#d2b571';
    c.fill(new Path2D('M0 5 Q-1 48 -19 68 Q-43 92 -4 105 Q19 124 31 88 Q36 75 12 58Z'));
    c.fillStyle='#54331e';
    c.fill(new Path2D('M-3 65 Q-32 84 -12 95 Q-1 93 -3 65 M7 64 Q4 97 20 94 Q35 87 7 64Z'));
   }else{
    c.fillStyle='#e7d95a';c.fill(new Path2D('M-38 91 Q-42 64 -19 58 L-20 78 -27 104Z'));
   }
   c.restore();
  }
 });
 leaf.position.set(.535,0,-.027);
 leaf.rotation.y=Math.PI;
 return leaf;
}

/** An oiled-canvas folio, not the contents of the other cargo crates. Eight
 * individual propagation plugs are still guarded by their stitched dividers. */
function linKo(){
 const wallet=new T.Group();
 const pouch=new Fittings();
 pouch.box(0x56352a,0,0,-.035,1.176,.675,.195,.072);
 pouch.box(0xc1904f,0,0,.051,1.128,.65,.104,.049);
 pouch.box(0x423626,0,-.041,.103,1.037,.462,.035,.017);
 for(const side of [-1,1]){
  pouch.box(0x39271f,side*.541,.014,.106,.066,.562,.058,.022);
  pouch.box(0xe4c57f,side*.538,.013,.141,.029,.538,.021);
  pouch.box(0x506447,0,side*.287,-.061,1.055,.086,.165,.029);
 }
 pouch.tube(0x8c5425,.034,[-.22,.313,-.06],[-.209,.429,-.071],[.209,.429,-.061],[.22,.313,-.05]);
 for(let i=0;i<8;i++){
  const x=(i%4-1.5)*.242, h=i<4 ? .069 : -.143;
  // A germination plug, recessed black seed and a glint on its wax skin.
  pouch.part(new T.CylinderGeometry(.091,.077,.055,12).rotateX(Math.PI/2).translate(x,h,.141),0xeecf8c);
  pouch.part(new T.TorusGeometry(.082,.011,4,12).translate(x,h,.168),0xb58445);
  const a=.43*Math.sin(1.71*i);
  const seed=new T.SphereGeometry(.054,10,7);
  const p=seed.attributes.position;
  for(let k=0;k<p.count;k++)p.setX(k,p.getX(k)*(.612-6.1*p.getY(k))+.09*p.getY(k));
  seed.computeVertexNormals();
  pouch.part(seed.scale(1,1.17,.54).rotateZ(a).translate(x,h,.178),0x493122);
  pouch.part(new T.SphereGeometry(.011,6,4).scale(.53,1.29,.49).translate(x-.013,h-.004,.205),0xd6914e);
 }
 const strip=print('gardener',.963,.143,0xeee2b8,c=>{
  text(c,'Lin Ko',171,197,196,272,'#213d33','Kalam');
  c.fillStyle='#8c5c37';c.fillRect(332,25,4,201);
  text(c,'119',418,191,169,121,'#7c3d2c');
 });
 strip.position.set(0,.248,.127);
 const fold=new T.Group();
 fold.position.set(-.516,-.033,.224);
 const cover=new Fittings();
 cover.box(0x6a4830,.511,0,0,1.045,.465,.029,.013);
 cover.box(0x8e783e,.515,0,.019,.994,.406,.022);
 for(const h of [-.173,.173])cover.box(0xcbb883,.515,h,.032,.919,.018,.018);
 cover.box(0xb6752d,.996,0,.035,.174,.144,.036);
 cover.box(0xe7d081,1.064,0,.048,.045,.104,.028);
 for(const h of [-.159,.159])cover.drum(0xc5ac78,.014,h,.01,.036,.105,10);
 const stamp=print('nursery-stamp',.73,.306,0xc3b379,c=>{
  c.strokeStyle='#2c4831';c.lineWidth=11;
  c.strokeRect(11,10,490,236);
  text(c,'PEAR',204,182,154,274,'#29412a');
  c.fillStyle='#324c27';
  c.fill(new Path2D('M394 203 Q395 124 429 61 L438 67 Q404 130 405 206Z M396 165 Q344 144 343 78 Q398 93 396 165Z M401 135 Q419 75 476 94 Q455 138 401 135Z'));
 });
 stamp.position.set(.49,0,.041);
 fold.add(cover.mesh('canvas-flap'),stamp,pearCutting());
 wallet.add(fold,pouch.mesh('eight-seeds'),strip);
 place(wallet,920,736,.522,-.77,.04);
 return {wallet,fold};
}

export function cargoInspection(model:T.Group,ordinary:readonly MapWash[]){
 const {wallet,fold}=linKo();
 // Three actual packing bays with their stripped-off clasps in resin cups.
 const cards=['HOME','SCHOOL','NURSERY'].map((name,i)=>{
  const panel=print('kit-'+name.toLowerCase(),1.257,.36,0xe3d3a9,c=>{
   c.fillStyle=['#984527','#325372','#467044'][i];
   c.fillRect(0,0,512,41);c.fillRect(0,215,512,41);
   text(c,name,256,181,140,461,'#2e3130');
  });
  const cleat=new Fittings();
  cleat.box(0x33231e,0,0,-.039,1.326,.409,.058,.019);
  for(const s of [-1,1])cleat.box(0xa8804c,.619*s,.003,-.128,.071,.405,.261);
  panel.add(cleat.mesh('holder'));
  return place(panel,275+62.4*(i-1),114.69,.537,-.38);
 });
 return stage(model,ordinary,'cargo',[wallet,...cards],({beat,seconds:t},reduced,bench,hook,settled)=>{
  const opening=beat==='cargo-lin',traced=beat==='cargo-tools'||settled;
  const open=opening?(reduced?1:smooth(t,.075,.94)):traced?1:0;
  fold.rotation.y=-2.936*open;
  pose(fold);
  const pass=reduced ? .5 : smooth(t,.18,2.77),x=212.6+124.8*pass;
  spot(bench,x,102,traced ? .53 : 1.55,traced ? .57 : 1.21,1.3,0xffdb94,traced?2.07:1.52);
  if(traced)spot(hook,275,101,4.52,.47,1.47,0xe77f4b,1.18);
  else spot(hook,922,737,1.27,.85,1.93,0xffcb70,opening ? .68 : 2.99);
 });
}

/** The visiting freight shell still carries a sealed, valid transfer plate.
 * It straddles the third rib, between the two recessed feed lines. */
function accord(){
 const plate=print('accord-transfer',2.92,1.095,0xe4dfc8,c=>{
  c.fillStyle='#254458';c.fillRect(0,0,512,20);
  c.fillStyle='#9f4b28';c.fillRect(0,168,512,88);
  text(c,'ACCORD',256,147,142,448,'#112e3c');
  text(c,'SCHEDULED TRANSFER',256,236,63,461,'#fff0d4');
 });
 const rail=new Fittings();
 rail.box(0x152432,0,0,-.038,3.126,1.281,.089,.04);
 rail.box(0x647177,0,0,-.014,3.077,1.197,.038,.017);
 for(const s of [-1,1]){
  rail.box(0x857763,1.397*s,0,-.118,.21,1.08,.154,.026);
  for(const t of [-1,1]){
   rail.part(new T.CylinderGeometry(.039,.039,.037,6).rotateX(Math.PI/2).translate(1.499*s,.535*t,.012),0xf3cb8b);
  }
 }
 plate.add(rail.mesh('transfer-flange'));
 return place(plate,928,200,2.594,-Math.PI/2);
}

/** Move a line of inspection light over the original irregular, wet seal.
 * A world-space band catches even the fine filaments down on the apron. */
function inspectionBand(model:T.Group){
 const material=model.getObjectByName('resin');
 const probe=new T.Uniform(new T.Vector2(-1,0));
 if(material instanceof T.Mesh){
  const m=material.material as T.MeshStandardMaterial;
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(shader,renderer)=>{
   compile.call(m,shader,renderer);
   shader.uniforms.seamProbe=probe;
   shader.fragmentShader='uniform vec2 seamProbe;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    if(seamProbe.y>0.){
     vec3 seam=transpose(mat3(viewMatrix))*(-vViewPosition)+cameraPosition;
     float d=seam.z-.35*seam.y-seamProbe.x;
     float stripe=1.-smoothstep(.028,.114,abs(d));
     float wake=smoothstep(-.15,.04,d)*(1.-smoothstep(.04,1.83,d));
     totalEmissiveRadiance+=seamProbe.y*vec3(.11,1.3,1.71)*(stripe+.29*wake);
    }
   `);
  };
  m.customProgramCacheKey=()=>key+':cargo-pressure-probe';
 }
 return probe.value;
}

export function pressureScan(model:T.Group,ordinary:readonly MapWash[]){
 const band=inspectionBand(model),plate=accord();
 const sensor=new Fittings();
 sensor.box(0x172b37,0,0,0,1.218,.326,.153,.045);
 sensor.box(0xca763e,0,-.024,.045,1.152,.209,.118,.026);
 for(const s of [-1,1]){
  sensor.box(0x25363d,s*.514,-.006,.082,.113,.351,.143);
  sensor.box(0x9ba9ad,s*.51,-.009,.149,.063,.224,.029);
 }
 const pickup=place(sensor.mesh('collar-pressure-probe'),928,365,1.929,-.31);
 const lens=new Fittings();
 for(let i=0;i<11;i++)lens.box(0x213d40,.071*(i-5),0,0,.052,.098,.034);
 const reading=place(lens.mesh('probe-gauge'),928,368.68,1.955,-.31);
 const amber=new T.Color(0xff5d10),cyan=new T.Color(0x35faff),green=new T.Color(0x6ffeb3);
 return stage(model,ordinary,'breach',[plate,pickup,reading],({beat,seconds:t},reduced,scanner,visitor,settled)=>{
  const scan=beat==='breach-scan',done=beat==='breach-accord'||settled;
  const pass=done?1:scan?smooth(t,.084,2.62):0;
  const held=done?1:scan?smooth(t,2.19,2.75):0;
  const seek=reduced ? .83 : pass;
  band.set(13.71-6.02*seek,scan?(reduced ? .64 : smooth(t,.1,.4)*(1-smooth(t,2.45,3.05))):0);
  reading.material.emissive.copy(amber).lerp(cyan,scan?smooth(t,.09,.38):0).lerp(green,held).multiplyScalar(2.1);
  spot(scanner,928,402-144*seek,3.78,.23,.97,0x68e4ff,scan?3.83:1);
  spot(visitor,928,done?200:373,3.15,1.14,2.28,0xffd48c,done ? .63 : 1.89*(1-pass));
 },()=>band.set(-1,0));
}
