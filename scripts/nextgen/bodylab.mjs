#!/usr/bin/env node
// Body lab: see and measure ragdolls, launches and hit reactions (diagnostic viewer, not a test or gate).
//
//   node scripts/nextgen/bodylab.mjs --dist-dir=dist --label=before --cases=core|all|<ids> [--tier=high|low] [--frames=16]
//   node scripts/nextgen/bodylab.mjs --dist-dir=dist --label=before --bench
//
// Output: artifacts/nextgen/bodylab/<label>/ (<case>.png, <case>.game.png, <case>.json, summary.json, bench.json).
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';

import rigs from '../../src/game/enemies/speciesRigs.json' with {type:'json'};

const FAMILIES=['crawler','stalker','spitter','brute','carrier',...Object.keys(rigs)];
const CASES=[
 ...FAMILIES.flatMap(family=>[
  ...['rifle','shotgun','rocket'].map(weapon=>({id:`${family}-${weapon}`,kind:'kill',family,weapon})),
  {id:`${family}-wall`,kind:'kill',family,weapon:'shotgun',wall:true},
  {id:`hits-${family}`,kind:'hits',family},
  {id:`live-launch-${family}`,kind:'live',family,weapon:'shotgun'},
 ]),
 {id:'pile',kind:'pile'},{id:'marine-death',kind:'marine',family:'marine'},
];
// Keep the core comparison stable across revisions. Named cases and all include every species.
const CORE=['crawler-shotgun','crawler-wall','stalker-rocket','stalker-rifle','spitter-shotgun','brute-rifle','brute-rocket','carrier-shotgun','hits-brute','hits-stalker','live-launch-spitter','pile','marine-death'];
const KNOWN=['dist-dir','label','cases','tier','frames','bench','seed','out','headed','bench-seconds','bench-repeats'];
const options=Object.fromEntries(process.argv.slice(2).map(arg=>{const [k,...v]=arg.replace(/^--/,'').split('=');if(!KNOWN.includes(k))throw Error(`Unknown option ${arg}`);return [k,v.length?v.join('='):'true'];}));
const label=options.label??'lab',tier=options.tier??'high',frames=Number(options.frames??16),seed=Number(options.seed??1729);
if(!/^[\w.-]+$/.test(label)||!['high','low'].includes(tier)||!(frames>=8&&frames<=48))throw Error('Check --label, --tier=high|low and --frames=8..48');
const wanted=options.cases??'core',ids=wanted==='all'?CASES.map(c=>c.id):wanted==='core'?CORE:wanted.split(',');
const cases=ids.map(id=>CASES.find(c=>c.id===id)??(()=>{throw Error(`Unknown case ${id}. Known: ${CASES.map(c=>c.id).join(', ')}`);})());
const distRoot=resolve(options['dist-dir']??'dist'),outDir=resolve(options.out??`artifacts/nextgen/bodylab/${label}`);
await stat(resolve(distRoot,'index.html'));await mkdir(outDir,{recursive:true});

/** Runs in the page. Lab-only: wraps renderer instances at runtime, never production code. */
function installLab(speciesRigs){
 const d=window.__containmentDebug,g=d.game,r=d.renderer,UNIT=32,DT=1/60,STEP_MS=1000/60,DEG=180/Math.PI;
 const ROOM='armory'; // long open deck, neutral light, nothing overhead
 // The room fixture deals a full Breacher kit whose perk throws every direct kill. Judge the weapons alone.
 const PLAIN_KIT={dash:'evade'};
 const CELL_W=640,CELL_H=360;
 const TORSO={viper:'vertebra',crawler:'chest',stalker:'chest',spitter:'spine2',carrier:'body002',brute:'chest',marine:'ribs'};
 const LIMB={viper:/^(girdle|chord|nape|coil|whip|rattle)$/,marine:/^(upper_arm|forearm|thigh|shin|foot|ankle)[RL]$/,crawler:/^leg\d_(upper|lower)$/,stalker:/^(leg_(back|front)_(up|mid)|arm_(up|mid))[LR]$/,
  spitter:/^(leg_[bm]1?|hand1?)[LR]$/,carrier:/^(leg_(front|middle|back)(001)?|upper_arm(001)?)[LR]$/,brute:/^(leg(back|front)|foot(back|front)|shoulder|forearm)[rl]$/};
 const MARINE=-2147483648;
 // ---- determinism: the renderer's solver budget and VFX must not read the host clock or entropy.
 const realNow=performance.now.bind(performance),realRandom=Math.random;let clock=1e6,random=1729;
 const fixed=fn=>{performance.now=()=>clock;Math.random=()=>(random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296;try{return fn();}finally{performance.now=realNow;Math.random=realRandom;}};
 // ---- lab camera: swapped in around the world draw only, with the room fill lifted so limbs read.
 let view=null;
 const draw=r.post.render;
 r.post.render=function(...args){
  if(!view)return draw.apply(this,args);
  const c=r.camera,saved={p:c.position.clone(),q:c.quaternion.clone(),fov:c.fov,zoom:c.zoom,near:c.near,far:c.far,aspect:c.aspect},lights=[];
  c.fov=view.fov;c.zoom=1;c.aspect=CELL_W/CELL_H;c.near=Math.max(.2,view.dist-view.width*.75);c.far=Math.max(c.far,view.dist+60);
  c.position.set(...view.eye);c.lookAt(...view.focus);c.updateProjectionMatrix();c.updateMatrixWorld();
  r.scene.traverse(o=>{if(o.isDirectionalLight||o.isHemisphereLight||o.isAmbientLight){lights.push([o,o.intensity]);o.intensity*=view.fill;}});
  const env=r.scene.environmentIntensity;r.scene.environmentIntensity=env*view.fill;
  const visibility=view.subjects.flatMap(s=>s.model?[[s.model.root,s.model.root.visible]]:[]);
  for(const [root] of visibility)root.visible=true;
  try{return draw.apply(this,args);}finally{
   for(const [root,visible] of visibility)root.visible=visible;
   for(const [light,value] of lights)light.intensity=value;r.scene.environmentIntensity=env;
   Object.assign(c,{fov:saved.fov,zoom:saved.zoom,near:saved.near,far:saved.far,aspect:saved.aspect});c.position.copy(saved.p);c.quaternion.copy(saved.q);c.updateProjectionMatrix();c.updateMatrixWorld();
  }
 };
 // ---- held targets have no heading of their own: keep them facing the marine, or side-on for flank hits.
 let facing=null;
 const pincer=r.pincerPresentation,retreat=pincer?.retreatPose;
 if(retreat)pincer.retreatPose=function(model,game,enemy,...rest){const pose=retreat.call(this,model,game,enemy,...rest);return facing?.ids.includes(enemy.id)?{...pose,angle:facing.angle}:pose;};

 const modelOf=s=>s.id===MARINE?r.player:r.actors.get(s.id)??r.corpses.find(c=>c.id===s.id)?.model;
 const bare=name=>name.replaceAll('.','');
 function rig(model,family){
  const bones=[];model.root.traverse(o=>{if(o.isBone)bones.push(o);});
  const anatomy=family==='viper'?'viper':speciesRigs[family]??family;
  const torso=bones.find(b=>bare(b.name)===TORSO[anatomy]);if(!torso)throw Error(`No ${TORSO[anatomy]} torso bone on ${family}`);
  return {model,torso,head:bones.find(b=>bare(b.name)===(anatomy==='viper'?'headCrest':'head'))??torso,limbs:bones.filter(b=>LIMB[anatomy].test(bare(b.name)))};
 }
 // Cuts share position buffers with the intact skin. Preserve the sample
 // stride across cuts, but only count vertices still used by drawn triangles.
 const masks=new WeakMap();
 function drawn(g,n){
  const index=g.index,{start,count}=g.drawRange,end=Math.min(start+count,index?.count??n);
  if(!index&&start===0&&end===n)return null;
  const old=masks.get(g);
  if(old&&old.index===index&&old.version===index?.version&&old.start===start&&old.end===end)return old.mask;
  const mask=new Uint8Array(n);
  for(let i=start;i<end;i++)mask[index?index.getX(i):i]=1;
  masks.set(g,{index,version:index?.version,start,end,mask});
  return mask;
 }
 /** Lowest rendered skin point: every visible skinned mesh, at most ~2500 CPU-skinned vertices each. */
 function lowest(model,point){
  let low=Infinity;
  model.root.traverseVisible(o=>{
   if(!o.isSkinnedMesh)return;
   const materials=Array.isArray(o.material)?o.material:[o.material];if(materials.every(m=>!m.visible||m.opacity===0))return;
   const n=o.geometry.getAttribute('position').count,stride=Math.max(1,Math.floor(n/2500)),roles=o.geometry.getAttribute('identityRole');
   const mask=drawn(o.geometry,n);
   for(let i=0;i<n;i+=stride){if((mask&&!mask[i])||(roles&&roles.getX(i)>0))continue;const y=o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld).y;if(y<low)low=y;}
  });
  return low;
 }
 /** World rotation with scale and shear removed: ragdoll bones keep their captured shear, which a plain decompose misreads. */
 const quat=b=>{
  const m=b.matrixWorld,v=()=>b.position.clone(),x=v().setFromMatrixColumn(m,0).normalize(),y=v().setFromMatrixColumn(m,1);
  y.addScaledVector(x,-x.dot(y)).normalize();const q=b.quaternion.clone().setFromRotationMatrix(m.clone().makeBasis(x,y,x.clone().cross(y))).normalize();return [q.x,q.y,q.z,q.w];
 };
 const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])))*DEG;
 // inverse(a)*b: a limb's orientation as seen from the torso.
 const relative=([x,y,z,w],[X,Y,Z,W])=>[w*X-x*W-y*Z+z*Y,w*Y+x*Z-y*W-z*X,w*Z-x*Y+y*X-z*W,w*W+x*X+y*Y+z*Z];
 function sample(s){
  const model=modelOf(s);if(!model||!model.root.parent)return null;
  s.model=model;if(s.rig?.model!==model)s.rig=rig(model,s.family);
  const {torso,head,limbs}=s.rig,point=s.point??=model.root.position.clone();
  model.root.visible=true;model.root.updateWorldMatrix(true,true);
  const at=b=>[b.matrixWorld.elements[12],b.matrixWorld.elements[13],b.matrixWorld.elements[14]];
  const all=[torso,...limbs].map(at),mean=[0,1,2].map(k=>all.reduce((sum,p)=>sum+p[k],0)/all.length),q=quat(torso);
  const active=s.id===MARINE||!r.actors.has(s.id);
  return {torso:at(torso),mean,low:lowest(model,point),q,head:quat(head),limbs:limbs.map(b=>relative(q,quat(b))),corpse:active};
 }

 // ---- staging
 const lane=()=>{
  // The longest straight run of deck with nothing beside it, and extra room on the lab camera's side.
  const b=g.geometry.bounds,runs=[];
  for(let y=b.y+60;y<b.y+b.height-60;y+=16){let from=null;for(let x=b.x+16;x<=b.x+b.width;x+=8){const ok=x<b.x+b.width&&[-60,-30,0,30,60,90,110].every(k=>d.canStand(x,y+k,24));if(ok)from??=x;else if(from!==null){runs.push({y,from,to:x-8});from=null;}}}
  return runs.sort((p,q)=>(q.to-q.from)-(p.to-p.from)||Math.abs(p.y-b.y-b.height/2)-Math.abs(q.y-b.y-b.height/2))[0];
 };
 async function stage(spec,seed,tier){
  facing=null;view=null;d.realtime(false);d.presentation(false);
  if(r.qualityTier!==tier)r.setQuality(tier);
  await d.gotoRoom(ROOM,{seed});d.setKit(PLAIN_KIT);
  d.presentation(true);d.invulnerable(true);random=1729;clock=1e6;r.time=10;
  g.director.update=()=>[]; // the room's own waves stay away from the subject
  const run=lane(),b=g.geometry.bounds;
  const radius=spec.family&&spec.family!=='marine'?d.spawnClearance(spec.family):20;
  let wallX=null;
  if(spec.wall){wallX=run.to;while(d.canStand(wallX+1,run.y,radius))wallX++;wallX+=radius;}
  const start=run.from+24;
  return {run,bounds:{...b},wallX,origin:start,y:run.y};
 }
 const place=(x,y)=>Object.assign(g.player,{x,y,vx:0,vy:0});
 const chip=(id,left)=>{const e=g.enemies.getSnapshot(id),total=e.health+e.armor;if(total>left)g.enemies.applyDamage(id,total-left);};
 const spawn=(family,x,y,healthScale=1)=>{const made=g.enemies.spawn(family,x,y,false,{healthScale});if(!made.spawned)throw Error(`Spawn rejected: ${family} ${made.reason}`);return {id:made.enemy.id,family};};
 const DIST={rifle:215,shotgun:84,rocket:165,plasma:140};
 const LEFT={rifle:100,shotgun:44,rocket:60};

 /** One full fixed-step run. `plan` maps frame -> cell index for the picture pass; `still` is the unhit control. */
 async function run(spec,{seed,tier,plan=null,camera=null,still=false}){
  const st=await stage(spec,seed,tier);
  const cells={lab:[],game:[]};
  return fixed(()=>{
   g.enemies.reset();g.pending.length=0;
   const subjects=[],frames=[],marks={shots:[],hits:[],kills:[]};let targetId=null,hold=false,max=420;
   const aim=(fire,angle=0)=>d.setInput({x:0,y:0,fire,angle,autoAim:false});
   aim(false);let script;
   if(spec.kind==='kill'||spec.kind==='live'){
    // The fallback is for captures against a pre-expansion build.
    const nominal=d.enemyBaseSpeed?.(spec.family)??({crawler:150,stalker:125,spitter:78,brute:60,carrier:70})[spec.family];
    const D=DIST[spec.weapon],lead=20,speed=spec.wall||spec.kind==='live'?0:nominal;
    const x=spec.wall?st.wallX-88:st.origin+D+80;
    place(x-D,st.y);const s=spawn(spec.family,x+speed*lead/60,st.y,spec.kind==='live'?40:1);subjects.push(s);targetId=s.id;hold=!speed;
    if(spec.kind==='kill')chip(s.id,Math.min(LEFT[spec.weapon],g.enemies.getSnapshot(s.id).maxHealth));
    else{const e=g.enemies.getSnapshot(s.id);if(e.armor)g.enemies.applyDamage(s.id,e.armor);}
    g.switchWeapon(spec.weapon);max=spec.kind==='live'?200:460;
    script=f=>{const e=g.enemies.getSnapshot(s.id),done=spec.kind==='live'?marks.shots.length>0:!e||e.health<=0;aim(f>=lead&&!done,e?Math.atan2(e.y-g.player.y,e.x-g.player.x):0);};
   }else if(spec.kind==='hits'){
    const s=spawn(spec.family,st.origin+300,st.y,60);subjects.push(s);targetId=s.id;hold=true;
    const armor=g.enemies.getSnapshot(s.id).armor;if(armor)g.enemies.applyDamage(s.id,armor);
    // Front first, then the same three blows into the flank that faces away from the camera.
    const blows=[0,1].flatMap(side=>[['rifle',50,5],['shotgun',160,1],['plasma',290,1]].map(([weapon,at,shots])=>({weapon,at:at+side*400,shots,side})));
    spec.blows=blows;max=800;
    script=f=>{
     const blow=[...blows].reverse().find(b=>f>=b.at-25)??blows[0],e=g.enemies.getSnapshot(s.id);
     if(f===0||f===375||blows.some(b=>f===b.at-25)){
      if(f===375)g.enemies.moveBy(s.id,st.origin+300-e.x,st.y-e.y);
      place(g.enemies.getSnapshot(s.id).x-DIST[blow.weapon],st.y);g.switchWeapon(blow.weapon);
     }
     facing.angle=f<375?Math.PI:Math.PI/2;
     aim(!still&&f>=blow.at&&marks.shots.filter(x=>x>=blow.at).length<blow.shots);
    };
   }else if(spec.kind==='pile'){
    const x=st.origin+260,kinds=['crawler','stalker','spitter','brute','carrier','crawler','stalker','crawler'];place(x-180,st.y);
    kinds.forEach((family,i)=>{const s=spawn(family,x+(i%3)*50-30,st.y+(Math.floor(i/3)-1)*50);chip(s.id,9);subjects.push(s);});
    hold=true;max=400;g.switchWeapon('rifle');
    script=f=>{
     const alive=subjects.map(s=>g.enemies.getSnapshot(s.id)).filter(e=>e&&e.health>0).sort((a,b)=>a.x-b.x||a.y-b.y),blasted=marks.weapons?.has('shotgun'),weapon=alive.length>6||blasted?'rifle':'shotgun';
     if(g.combat.snapshot.weaponId!==weapon)g.switchWeapon(weapon);
     aim(f>=20&&alive.length>0,alive[0]?Math.atan2(alive[0].y-g.player.y,alive[0].x-g.player.x):0);
    };
   }else{
    const x=st.origin+260;place(x,st.y);subjects.push({id:MARINE,family:'marine'});const foe=spawn('brute',x-74,st.y);hold=true;targetId=foe.id;max=300;
    g.combat.restoreRunResources({...g.combat.getRunResources(),health:1,armor:0});
    script=f=>{aim(false,Math.PI);if(f===20){d.invulnerable(false);const e=g.enemies.getSnapshot(foe.id);g.hurt(90,{x:e.x,y:e.y},{source:'enemy-contact',enemyFamily:'brute'});marks.kills.push({frame:f,id:MARINE});}};
   }
   if(hold)facing={ids:spec.kind==='marine'?[targetId]:subjects.map(s=>s.id),angle:spec.kind==='marine'?0:Math.PI};
   const own=new Set([...subjects.map(s=>s.id),targetId]);
   const purge=()=>{g.pending.length=0;g.pickups.reset();for(const e of g.enemies.snapshot.enemies)if(!own.has(e.id))g.enemies.remove(e.id,'fixture');};
   const origin={x:0,z:0};
   for(let f=0;f<max;f++){
    script(f);purge();if(hold)for(const s of subjects)if(s.id>0)g.enemies.setSlow(s.id,0);if(spec.kind==='marine')g.enemies.setSlow(targetId,0);
    d.events.length=0;clock+=STEP_MS;d.step(STEP_MS);
    for(const e of d.events){
     if(e.type==='shot'){(marks.weapons??=new Set()).add(e.weapon);if(marks.shots.at(-1)!==f)marks.shots.push(f);}
     if(e.type==='hit'&&own.has(e.targetId)&&e.damage)marks.hits.push({frame:f,id:e.targetId,weapon:e.weapon,damage:e.damage});
     if(e.type==='corpse'&&own.has(e.id))marks.kills.push({frame:f,id:e.id});
    }
    const rows=subjects.map(sample);frames.push(rows);
    if(f===0)Object.assign(origin,{x:rows[0].mean[0],z:rows[0].mean[2]});
    if(plan?.includes(f)){
     const cell=()=>{const c=document.createElement('canvas');c.width=CELL_W;c.height=CELL_H;return c;},source=r.renderer.domElement;
     // step() has already drawn the game. A refresh also resynchronizes the
     // actors, which can change the pose used to start the next death.
     const real=cell();real.getContext('2d').drawImage(source,0,0,CELL_W,CELL_H);cells.game.push(real);
     const cursor=random;
     view={...camera.at(f),subjects};
     try{
      r.post.render(0);
      const close=cell();close.getContext('2d').drawImage(source,0,0,CELL_W,CELL_H);cells.lab.push(close);
     }finally{view=null;random=cursor;}
    }
    // Stop once every body has been motionless for a while.
    if((!plan||f>=plan.at(-1))&&spec.kind!=='hits'&&spec.kind!=='live'&&marks.kills.length===subjects.length&&f>marks.kills.at(-1).frame+60&&frames.length>50){
     const then=frames[f-45];if(rows.every((row,i)=>row&&then[i]&&Math.hypot(...row.mean.map((v,k)=>v-then[i].mean[k]))<.004&&angle(row.q,then[i].q)<.4))break;
    }
   }
   facing=null;
   return {frames,marks,cells,subjects:subjects.map(({id,family,model})=>({id,family,height:model.height})),wallX:st.wallX,overflow:r.ragdolls.snapshot?.().overflow??null};
  });
 }

 // ---- metrics
 const round=(v,n=2)=>v===null||!Number.isFinite(v)?null:+v.toFixed(n);
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 function bodyMetrics(frames,index,kill,hit,end){
  const rows=frames.map(f=>f[index]),AIR=.06;
  const ms=f=>round((f-kill)*1000/60,0);
  let takeoff=null,contact=null;
  // Airborne: the skin stays clear of the deck, or the body is thrown: it climbs 12 cm and travels 25 cm within 8 frames,
  // even if a limb still clips the deck.
  const vy=f=>rows[f]&&rows[f-1]?(rows[f].mean[1]-rows[f-1].mean[1])/DT:0,clear=f=>rows[f]?.low>AIR;
  const thrown=f=>{const a=rows[f]?.mean,b=rows[f+8]?.mean;return a&&b&&b[1]-a[1]>.12&&Math.hypot(b[0]-a[0],b[2]-a[2])>.25;};
  for(let f=hit;f<Math.min(end-8,hit+40);f++)if([0,1,2,3,4].every(k=>clear(f+k))||thrown(f)){takeoff=f;break;}
  // Contact: after the climb, skin on the deck while descending, or a fall that loses most of its speed just above it
  // (a corpse landing on oversized proxies).
  let fastest=0,top=takeoff;
  if(takeoff!==null){
   top=Math.min(end-1,takeoff+5); // past the hit-stop and the flinch that can dip the body before it climbs
   while(top<end-1&&vy(top)>=-.1)top++;
   for(let f=top;f<end;f++){if(!rows[f])continue;fastest=Math.min(fastest,vy(f));if(rows[f].low<=AIR&&vy(f)<-.1||fastest<-.6&&rows[f].low<.3&&vy(f)>.35*fastest){contact=f;break;}}
  }
  const ground=takeoff===null?hit:contact??end-1,base=rows[hit-1]??rows[hit];
  const live=rows.slice(hit,end).filter(Boolean);
  // Fastest fall of the mean bone in the last four frames before contact.
  const impact=contact===null?null:Math.min(...[0,1,2,3].map(k=>vy(contact-k)));
  // A rebound lifts the whole body at least 4 cm off its lowest point since contact. Hovering is counted apart.
  let rebounds=0,rebound=0,floor=Infinity,up=false,hover=0,hoverM=0;
  if(contact!==null)for(let f=contact;f<end;f++){
   const low=rows[f]?.low??0;if(low<floor||up&&low<floor+.015){floor=low;up=false;}
   if(low-floor>.04){if(!up){up=true;rebounds++;}rebound=Math.max(rebound,low-floor);}
   if(low>AIR&&Math.abs(vy(f))<.3){hover++;hoverM=Math.max(hoverM,low);}
  }
  let rest=null;
  for(let f=end-1;f>hit;f--){const a=rows[f],b=rows[f-1];if(!a||!b)continue;const limb=a.limbs.reduce((m,q,i)=>Math.max(m,angle(q,b.limbs[i])),0);if(dist(a.mean,b.mean)>.003||limb>.6||angle(a.q,b.q)>.6){rest=f+1;break;}}
  const settled=rest!==null&&rest<end-3;
  let articulation=null;
  if(takeoff!==null){let sum=0,n=0;const from=rows[takeoff].limbs;for(let f=takeoff+1;f<(contact??end);f++)rows[f]?.limbs.forEach((q,i)=>{sum+=angle(q,from[i])**2;n++;});articulation=n?Math.sqrt(sum/n):0;}
  // A jump is motion no neighbouring frame agrees with: a launch or stop matches one side, a teleport neither.
  let pop=0,popAt=null,turn=0,turnAt=null;
  const step=f=>rows[f]&&rows[f-1]?rows[f].torso.map((v,k)=>v-rows[f-1].torso[k]):null;
  for(let f=hit;f<end-1;f++){
   const a=step(f-1),b=step(f),c=step(f+1);if(!a||!b||!c)continue;
   const jump=Math.min(dist(b,a),dist(b,c)),size=Math.hypot(...b);if(size>Math.hypot(...a)&&size>Math.hypot(...c)&&jump>pop){pop=jump;popAt=f;}
   const t=angle(rows[f].q,rows[f-1].q),excess=t-Math.max(angle(rows[f-1].q,rows[f-2].q),angle(rows[f+1].q,rows[f].q));if(excess>turn){turn=excess;turnAt=f;}
  }
  const lows=live.map(row=>row.low),deepest=Math.min(...lows),last=rows[Math.min(end,rest??end)-1]??live.at(-1);
  return {frames:{hit,kill,takeoff,contact,rest:settled?rest:null,end},
   apexM:round(Math.max(0,...lows)),torsoRiseM:round(Math.max(...live.map(row=>row.torso[1]))-base.torso[1]),
   airMs:takeoff===null?0:round(((contact??end)-takeoff)*1000/60,0),contactVyMps:round(impact),rebounds,reboundM:round(rebound),
   flightM:round(Math.hypot(rows[ground].mean[0]-base.mean[0],rows[ground].mean[2]-base.mean[2])),
   slideM:round(Math.hypot(last.mean[0]-rows[ground].mean[0],last.mean[2]-rows[ground].mean[2])),
   restMs:settled?ms(rest):null,hoverMs:round(hover*1000/60,0),hoverM:round(hoverM),articulationDeg:round(articulation,1),penetrationM:round(Math.max(0,-deepest)),
   penetrationMs:ms(hit+rows.slice(hit,end).findIndex(row=>row?.low===deepest)),popM:round(pop,3),popMs:popAt===null?null:ms(popAt),turnPopDeg:round(turn,1),turnPopMs:turnAt===null?null:ms(turnAt)};
 }
 function blowMetrics(spec,data,control){
  return spec.blows.map((blow,i)=>{
   const end=Math.min(spec.blows[i+1]?.at-26||data.frames.length,blow.at+(i===2?84:130)),hits=data.marks.hits.filter(h=>h.frame>=blow.at&&h.frame<end),first=hits[0]?.frame;
   if(first===undefined)return {...blow,missed:true};
   const part=key=>{
    const delta=f=>angle(data.frames[f][0][key],control.frames[f][0][key]);
    let noise=0;for(let f=first-10;f<first;f++)noise=Math.max(noise,delta(f));
    let peak=0,at=first;for(let f=first;f<end;f++)if(delta(f)>peak){peak=delta(f);at=f;}
    const calm=Math.max(3,noise+.15*peak);let back=null;
    for(let f=at+1,n=0;f<end;f++){n=delta(f)<calm?n+1:0;if(n===6){back=f-5;break;}}
    return {peakDeg:round(peak,1),peakMs:peak<1?null:round((at-first)*1000/60,0),recoverMs:peak<1||back===null?null:round((back-first)*1000/60,0),noiseDeg:round(noise,1),peakFrame:at};
   };
   const at=data.frames[first-1][0].mean,to=data.frames[end-1][0].mean;
   return {weapon:blow.weapon,from:blow.side?'side':'front',first,end,landedHits:hits.length,torso:part('q'),head:part('head'),pushM:round(Math.hypot(to[0]-at[0],to[2]-at[2]))};
  });
 }

 // ---- which frames to show: dense at the blow and the landing, sparse in the tail
 function chooseFrames(spec,data,summary,count){
  const last=data.frames.length-1,clamp=f=>Math.max(0,Math.min(last,Math.round(f)));
  if(spec.kind==='hits'){
   const per=Math.max(4,Math.round(count/6));
   return [...new Set(summary.blows.flatMap(b=>b.missed?[clamp(b.at)]:[-1,2,...Array.from({length:per-2},(_,i)=>{const p=Math.max(6,b.torso.peakFrame-b.first);return i===0?p:p+(b.end-b.first-p-4)*(i/(per-2))**1.6*.6;})].map(o=>clamp(b.first+o))))].sort((a,b)=>a-b);
  }
  const m=summary.bodies[0].frames,t0=m.kill,t1=m.contact??t0+14,end=Math.min(last,Math.max(t0+40,(summary.bodies.reduce((v,b)=>Math.max(v,b.frames.rest??last),0))+8)),from=Math.max(0,m.hit-1);
  const density=f=>f<t0?0:.045+1*Math.exp(-Math.abs(f-t0)/3.5)+.8*Math.exp(-Math.abs(f-t1-1)/5)+.28*Math.exp(-Math.max(0,f-t1)/22)+(f>t0&&f<t1?.22:0);
  const pick=new Set([from,t0,t1,end].map(clamp));let total=0;for(let f=from;f<=end;f++)total+=density(f);
  for(let want=4;pick.size<count&&want<200;want++){
   const trial=new Set([from,t0,t1,end].map(clamp));let sum=0,k=0;
   for(let f=from;f<=end;f++){sum+=density(f);while(k<want&&sum>=total*(k+.5)/want){trial.add(f);k++;}}
   if(trial.size>count)break;pick.clear();trial.forEach(f=>pick.add(f));
  }
  while(pick.size<Math.min(count,end-from+1)){
   const list=[...pick].sort((a,b)=>a-b);let gap=0,at=0;
   for(let i=1;i<list.length;i++){let w=0;for(let f=list[i-1]+1;f<list[i];f++)w+=density(f);if(w>gap){gap=w;at=Math.round((list[i-1]+list[i])/2);}}
   pick.add(at);
  }
  return [...pick].sort((a,b)=>a-b);
 }
 function makeCamera(spec,data,plan){
  const rows=plan.map(f=>data.frames[f].filter(Boolean)),all=rows.flat().map(row=>row.mean),size=Math.max(...data.subjects.map(s=>s.height))*1.25+.9;
  const span=Math.max(...all.map(p=>p[0]))-Math.min(...all.map(p=>p[0])),pile=spec.kind==='pile';
  const width=pile?Math.max(6,Math.min(8.5,span+3)):Math.max(2.6,size*1.75,span+size*1.4<size*2.1?span+size*1.4:0),follow=!pile&&span+size>width;
  const mid=[0,2].map(k=>pile?all.reduce((sum,p)=>sum+p[k],0)/all.length:(Math.max(...all.map(p=>p[k]))+Math.min(...all.map(p=>p[k])))/2),ground=all[0][1];
  const fov=24,el=32/DEG,yaw=24/DEG,depth=width/(2*Math.tan(fov/DEG/2)*CELL_W/CELL_H),y=Math.max(.35,size*.26);
  const dir=[-Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el)];
  return {width,follow,at(f){const p=data.frames[f][0]?.mean??all[0],focus=follow?[p[0],y+.7*Math.max(0,p[1]-ground),p[2]]:[mid[0],y,mid[1]];return {focus,eye:focus.map((v,k)=>v+dir[k]*depth),dist:depth,width,fov,fill:2.6};}};
 }
 function project(v,p){
  // Same pinhole as the lab camera, kept separate so the overlay needs no engine types.
  const sub=(a,b)=>a.map((x,k)=>x-b[k]),norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const fwd=norm(sub(v.focus,v.eye)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd),q=sub(p,v.eye),z=dot(q,fwd),s=CELL_H/2/Math.tan(v.fov/DEG/2)/z;
  return [CELL_W/2+dot(q,right)*s,CELL_H/2-dot(q,up)*s];
 }
 function strip(spec,data,plan,cells,camera,summary,tier){
  const cols=4,rows=Math.ceil(plan.length/cols),head=64,out=document.createElement('canvas');out.width=cols*CELL_W;out.height=head+rows*CELL_H;
  const c=out.getContext('2d');c.fillStyle='#0a0d10';c.fillRect(0,0,out.width,out.height);
  const font=(px,w=600)=>{c.font=`${w} ${px}px Barlow,system-ui,sans-serif`;};
  const t0=summary.zero,m=summary.bodies?.[0],tags=f=>{
   const list=[];
   if(spec.kind==='hits'){const b=summary.blows.filter(b=>!b.missed&&f>=b.first-1).at(-1);if(b)return [`${b.weapon.toUpperCase()} · ${b.from}`,f-b.first,f===b.torso.peakFrame?'PEAK':''];return ['',f-t0,''];}
   for(const k of data.marks.kills)if(k.frame===f)list.push('KILL');if(spec.kind==='live'&&f===m.frames.hit)list.push('HIT');if(f===m.frames.contact)list.push('DECK CONTACT');if(f===m.frames.rest)list.push('REST');
   return [list.join(' + '),f-t0,''];
  };
  font(30,700);c.fillStyle='#fff';c.fillText(spec.id,16,42);font(20,500);c.fillStyle='#9fb3c0';
  c.fillText(spec.kind==='pile'?`${tier} · 8 bodies · killed within ${Math.round((data.marks.kills.at(-1).frame-data.marks.kills[0].frame)*1000/60)} ms · ragdoll overflow ${data.overflow} · worst below deck ${Math.max(...summary.bodies.map(b=>b.penetrationM))} m · worst hover ${Math.max(...summary.bodies.map(b=>b.hoverMs))} ms · worst pop ${Math.max(...summary.bodies.map(b=>b.popM))} m`:m?`${tier} · apex ${m.apexM} m · air ${m.airMs} ms · contact ${m.contactVyMps??'–'} m/s · rebounds ${m.rebounds} (${m.reboundM} m) · flight ${m.flightM} m · slide ${m.slideM} m · hover ${m.hoverMs} ms · rest ${m.restMs??'–'} ms · air articulation ${m.articulationDeg??'–'}° · below deck ${m.penetrationM} m · pop ${m.popM} m`:`${tier} · time from first hit of each blow`,300,40);
  const start=data.frames[Math.max(0,(m?.frames.hit??1)-1)][0].mean;
  plan.forEach((f,i)=>{
   const x=i%cols*CELL_W,y=head+Math.floor(i/cols)*CELL_H;c.save();c.beginPath();c.rect(x,y,CELL_W,CELL_H);c.clip();c.drawImage(cells[i],x,y);
   if(camera){
    const v=camera.at(f),at=p=>{const [u,w]=project(v,p);return [x+u,y+w];},z=start[2]+camera.width*(spec.kind==='pile'?.3:.17);
    // Deck ruler from the launch point, and the torso path so far.
    c.strokeStyle='rgba(255,255,255,.55)';c.fillStyle='rgba(255,255,255,.8)';c.lineWidth=1.5;font(13,600);c.beginPath();
    for(let k=-4;k<=40;k++){const a=at([start[0]+k*.5,.02,z]);if(a[0]<x-200||a[0]>x+CELL_W+200)continue;const b=at([start[0]+k*.5,.02,z+(k%2?.06:.14)]);c.moveTo(...a);c.lineTo(...b);const n=at([start[0]+(k+1)*.5,.02,z]);c.moveTo(...a);c.lineTo(...n);if(k%2===0)c.fillText(`${k/2} m`,b[0]-8,b[1]+14);}
    c.stroke();
    if(spec.kind!=='pile'&&spec.kind!=='hits'){c.fillStyle='rgba(255,205,70,.85)';for(let k=m.frames.hit-1;k<=f;k++){const row=data.frames[k][0];if(!row)continue;const p=at(row.torso);c.fillRect(p[0]-1.5,p[1]-1.5,3,3);}}
   }
   const [tag,offset,extra]=tags(f),time=`${offset>=0?'+':'−'}${Math.abs(Math.round(offset*1000/60))} ms`;
   font(24,700);const w=c.measureText(time).width;c.fillStyle='rgba(0,0,0,.72)';c.fillRect(x+8,y+8,w+18,34);c.fillStyle='#fff';c.fillText(time,x+17,y+33);
   if(tag||extra){const text=[tag,extra].filter(Boolean).join(' · ');font(18,700);const n=c.measureText(text).width;c.fillStyle=spec.kind==='hits'&&!extra?'#31566b':'#b8421e';c.fillRect(x+w+32,y+8,n+18,34);c.fillStyle='#fff';c.fillText(text,x+w+41,y+32);}
   c.restore();c.strokeStyle='#0a0d10';c.lineWidth=2;c.strokeRect(x,y,CELL_W,CELL_H);
  });
  return out.toDataURL('image/png').split(',')[1];
 }
 const pack=data=>data.frames.map(rows=>rows.map(row=>row&&[...row.torso,...row.mean,row.low,...row.q,...row.limbs.flat()]));

 function summarize(spec,data,control,tier){
  const summary={id:spec.id,kind:spec.kind,family:spec.family??'mixed',cause:spec.wall?'wall':spec.weapon??spec.kind,tier,shots:data.marks.shots.length};
  if(spec.kind==='hits'){summary.blows=blowMetrics(spec,data,control);summary.zero=summary.blows.find(b=>!b.missed)?.first??0;}
  else{
   const end=data.frames.length;
   summary.bodies=data.subjects.map((s,i)=>{
    const hit=data.marks.hits.filter(h=>h.id===s.id)[0]?.frame,kill=data.marks.kills.find(k=>k.id===s.id)?.frame;
    if(spec.kind!=='live'&&kill===undefined)throw Error(`${spec.id}: ${s.family} survived`);if(spec.kind==='live'&&(kill!==undefined||hit===undefined))throw Error(`${spec.id}: the target must be hit and survive`);
    const zero=kill??hit;return {family:s.family,...bodyMetrics(data.frames,i,zero,zero,end)};
   });
   summary.zero=Math.min(...summary.bodies.map(b=>b.frames.kill));summary.overflow=data.overflow;
  }
  return summary;
 }

 async function study(spec,{seed,tier,count}){
  // Use the first pass only to frame the camera and select the time samples.
  // Piles can settle differently on replay. The visible pose, metrics, and
  // exported trajectory must describe the very same run.
  const scout=await run(spec,{seed,tier}),control=spec.kind==='hits'?await run(spec,{seed,tier,still:true}):null;
  const plan=chooseFrames(spec,scout,summarize(spec,scout,control,tier),spec.kind==='hits'?Math.max(24,count):count);
  const camera=makeCamera(spec,scout,plan),data=await run(spec,{seed,tier,plan,camera});
  const summary=summarize(spec,data,control,tier);
  const a=pack(scout),b=pack(data);let drift=0;
  a.slice(0,b.length).forEach((rows,f)=>rows.forEach((row,i)=>{if(!!row!==!!b[f][i])drift=Infinity;else if(row)for(let k=0;k<7;k++)drift=Math.max(drift,Math.abs(row[k]-(b[f][i]?.[k]??Infinity)));}));
  summary.repeatDriftM=round(drift,4)??'body lost';
  if(a.length!==b.length)summary.pictureFrames={scout:a.length,pictured:b.length};
  if(summary.repeatDriftM!==0||summary.pictureFrames)summary.pictureWarning='Replay differed from the camera scout. Measurements follow the pictured pass.';
  return {summary,plan,lab:strip(spec,data,plan,data.cells.lab,camera,summary,tier),game:strip(spec,data,plan,data.cells.game,null,summary,tier),
   trace:data.frames.map((rows,f)=>({f,bodies:rows.map(row=>row&&{torso:row.torso.map(v=>round(v,4)),mean:row.mean.map(v=>round(v,4)),low:round(row.low,4),q:row.q.map(v=>round(v,4)),limbs:row.limbs.map(q=>q.map(v=>round(v,3)))})}))};
 }

 async function bench({seed,tier,seconds}){
  view=facing=null;d.realtime(false);d.presentation(false);if(r.qualityTier!==tier)r.setQuality(tier);
  await d.gotoRoom(ROOM,{seed});d.setKit(PLAIN_KIT);d.invulnerable(true);g.director.update=()=>[];g.enemies.reset();g.pending.length=0;
  const b=g.geometry.bounds,run=lane();place((run.from+run.to)/2,run.y);d.setInput({x:0,y:0,fire:false,angle:0,autoAim:false});d.step(300);
  let state=seed;const rnd=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296,kinds=['crawler','crawler','stalker','spitter','crawler','brute','stalker','carrier'];
  const series={add:[],update:[],sync:[],cpu:[],frame:[],heap:[]},undo=[];let post=0,addMs=0,kills=0,bodies=0,bodyMax=0,active=0,activeMax=0,ticks=0;
  const wrap=(owner,key,after)=>{const own=Object.hasOwn(owner,key),original=owner[key];owner[key]=function(...args){const t=performance.now();try{return original.apply(this,args);}finally{after(performance.now()-t);}};undo.push(()=>{if(own)owner[key]=original;else delete owner[key];});};
  wrap(r.ragdolls,'add',ms=>{series.add.push(ms);addMs+=ms;});wrap(r.ragdolls,'update',ms=>series.update.push(ms));wrap(r.post,'render',ms=>{post+=ms;});wrap(r,'render',ms=>{series.sync.push(ms-post);post=0;});
  const overflow0=r.ragdolls.snapshot().overflow;let kind=0;
  const point=()=>{for(let i=0;i<60;i++){const a=rnd()*6.283,q=110+rnd()*300,x=g.player.x+Math.cos(a)*q,y=g.player.y+Math.sin(a)*q;if(x>b.x+40&&x<b.x+b.width-40&&y>b.y+40&&y<b.y+b.height-40&&d.canStand(x,y,44))return [x,y];}return null;};
  const fill=()=>{g.pending.length=0;for(let n=g.enemies.snapshot.enemies.length;n<24;n++){const p=point();if(p)d.spawn(kinds[kind++%kinds.length],...p);}};
  const tick=()=>{
   fill();const alive=g.enemies.snapshot.enemies.filter(e=>e.health>0);
   // Three deaths per 100 ms: a grounded drop, a body thrown by a blast, and one finished in flight.
   for(let i=0;i<3&&alive.length;i++){const e=alive.splice(Math.floor(rnd()*alive.length),1)[0],force=[0,900,2000][i]*(.7+rnd()*.6),a=Math.atan2(e.y-g.player.y,e.x-g.player.x)+rnd()-.5;
    if(force){const t=g.targets().find(t=>t.id===e.id);if(t)g.mutations.launchAbility(t,Math.cos(a)*force,Math.sin(a)*force);}
    g.damageOutsideMutation(e.id,e.health+e.armor+1,'status');kills++;}
   const s=r.ragdolls.snapshot();bodies+=s.bodies;active+=s.active;bodyMax=Math.max(bodyMax,s.bodies);activeMax=Math.max(activeMax,s.active);ticks++;
  };
  fill();const heap=()=>performance.memory?.usedJSHeapSize??0;
  await new Promise(done=>{
   let start=null,next=0,warm=false;
   d.observePerformance(x=>{if(warm){series.cpu.push(x.update+x.render+x.hud);series.frame.push(x.frame);series.heap.push(heap());}});
   d.realtime(true);
   const loop=now=>{
    start??=now;const t=now-start;
    if(!warm&&t>=1500){warm=true;for(const key of Object.keys(series))series[key].length=0;kills=bodies=active=ticks=0;bodyMax=activeMax=0;}
    while(next<=t){tick();next+=100;}
    if(t>=1500+seconds*1000)done();else requestAnimationFrame(loop);
   };requestAnimationFrame(loop);
  });
  d.realtime(false);d.observePerformance(undefined);undo.reverse().forEach(f=>f());
  const overflow=r.ragdolls.snapshot().overflow-overflow0,q=list=>{const s=[...list].sort((x,y)=>x-y),p=f=>round(s[Math.max(0,Math.ceil(s.length*f)-1)]??null,3);return {n:s.length,p50:p(.5),p95:p(.95),p99:p(.99),max:p(1)};};
  let grown=0;for(let i=1;i<series.heap.length;i++)grown+=Math.max(0,series.heap[i]-series.heap[i-1]);
  return {tier,seconds,kills,ragdollAdd:q(series.add),ragdollUpdate:q(series.update),rendererSync:q(series.sync),frameCpu:q(series.cpu),frameInterval:q(series.frame),
   ragdolls:{mean:round(active/ticks,1),max:activeMax},rigidBodies:{mean:round(bodies/ticks,1),max:bodyMax},overflow,allocMBps:round(grown/1048576/seconds,1),netHeapMBps:round((series.heap.at(-1)-series.heap[0])/1048576/seconds,2)};
 }
 window.__bodyLab={study,bench};
}

const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wasm':'application/wasm','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=resolve(distRoot,pathname.slice('/containment/'.length)||'index.html');
 const asset=pathname.startsWith('/containment/')&&file.startsWith(distRoot+'/')?await readFile(file).catch(()=>null):null;
 if(!asset)return res.writeHead(404).end();
 // Isolation gives performance.now() 5 µs resolution, which single ragdoll calls need.
 res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}).end(asset);
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const table=(head,rows)=>{const all=[head,...rows].map(r=>r.map(v=>v===null||v===undefined?'–':String(v))),w=head.map((_,i)=>Math.max(...all.map(r=>r[i].length)));all.splice(1,0,w.map(n=>'-'.repeat(n)));return all.map(r=>'| '+r.map((v,i)=>v.padEnd(w[i])).join(' | ')+' |').join('\n');};
const browser=await chromium.launch({channel:'chromium',headless:options.headed!=='true',args:['--no-sandbox','--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info','--js-flags=--expose-gc',...(process.platform==='darwin'?['--use-angle=metal']:[])]});
const errors=[];
async function open(width,height){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});page.setDefaultTimeout(240000);page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(`http://127.0.0.1:${server.address().port}/containment/?debug=1&seed=${seed}`);
 await page.waitForFunction(()=>!!window.__containmentDebug);await page.evaluate(()=>document.fonts.ready.then(()=>{}));await page.evaluate(installLab,rigs);return page;
}
try{
 if(options.bench){
  const seconds=Number(options['bench-seconds']??12),repeats=Number(options['bench-repeats']??3),runs=[];
  for(const t of ['high','low'])for(let i=1;i<=repeats;i++){
   const page=await open(1920,1080);runs.push({repeat:i,...await page.evaluate(o=>{globalThis.gc?.();return window.__bodyLab.bench(o);},{seed,tier:t,seconds})});await page.close();console.log(`[bodylab] bench ${t} ${i}/${repeats}`);
  }
  const cell=q=>`${q.p50} / ${q.p95} / ${q.p99} / ${q.max}`,text=table(['tier','run','ragdolls.add ms p50/p95/p99/max','ragdolls.update ms','renderer sync ms','frame CPU ms','interval p50/p95','ragdolls mean/max','bodies mean/max','kills','overflow','alloc MB/s','net MB/s'],
   runs.map(x=>[x.tier,x.repeat,cell(x.ragdollAdd),cell(x.ragdollUpdate),cell(x.rendererSync),cell(x.frameCpu),`${x.frameInterval.p50} / ${x.frameInterval.p95}`,`${x.ragdolls.mean} / ${x.ragdolls.max}`,`${x.rigidBodies.mean} / ${x.rigidBodies.max}`,x.kills,x.overflow,x.allocMBps,x.netHeapMBps]));
  await writeFile(resolve(outDir,'bench.json'),JSON.stringify({label,seed,seconds,viewport:[1920,1080],runs,errors},null,1));console.log(text);
 }else{
  const page=await open(1280,720),summaries=[];
  for(const spec of cases){
   const started=Date.now();let result;
   try{result=await page.evaluate(([spec,o])=>window.__bodyLab.study(spec,o),[spec,{seed,tier,count:frames}]);}
   catch(error){errors.push(`${spec.id}: ${error.message}`);console.error(`[bodylab] ${spec.id} failed: ${error.message}`);continue;}
   const {summary,lab,game,trace,plan}=result;summaries.push(summary);
   if(summary.pictureWarning)console.warn(`[bodylab] ${spec.id}: ${summary.pictureWarning}`);
   await writeFile(resolve(outDir,`${spec.id}.png`),Buffer.from(lab,'base64'));await writeFile(resolve(outDir,`${spec.id}.game.png`),Buffer.from(game,'base64'));
   await writeFile(resolve(outDir,`${spec.id}.json`),JSON.stringify({summary,cells:plan,trace}));console.log(`[bodylab] ${spec.id} ${((Date.now()-started)/1000).toFixed(1)}s drift ${summary.repeatDriftM}`);
  }
  await writeFile(resolve(outDir,'summary.json'),JSON.stringify({label,tier,seed,stepHz:60,cases:summaries,errors},null,1));
  const bodies=summaries.flatMap(s=>(s.bodies??[]).map((b,i)=>[s.bodies.length>1?`${s.id}:${i+1} ${b.family}`:s.id,b.apexM,b.airMs,b.contactVyMps,`${b.rebounds} / ${b.reboundM}`,b.flightM,b.slideM,b.restMs,`${b.hoverMs} / ${b.hoverM}`,b.articulationDeg,b.penetrationM,`${b.popM} @${b.popMs??'–'}`,`${b.turnPopDeg} @${b.turnPopMs??'–'}`]));
  if(bodies.length)console.log(table(['case','apex m','air ms','contact m/s','rebounds / m','flight m','slide m','rest ms','hover ms / m','air artic °','below deck m','pop m @ms','turn pop ° @ms'],bodies));
  const hits=summaries.flatMap(s=>(s.blows??[]).map(b=>b.missed?[s.id,b.weapon,'missed']:[s.id,`${b.weapon} ${b.from}`,b.landedHits,b.torso.peakDeg,b.torso.peakMs,b.torso.recoverMs,b.head.peakDeg,b.head.peakMs,b.head.recoverMs,b.pushM,b.torso.noiseDeg]));
  if(hits.length)console.log(table(['case','blow','hits','torso peak °','at ms','recover ms','head peak °','at ms','recover ms','push m','idle noise °'],hits));
 }
 if(errors.length)console.error(`[bodylab] ${errors.length} error(s):\n${errors.join('\n')}`);console.log(`[bodylab] ${outDir}`);
}finally{await browser.close();server.close();}
