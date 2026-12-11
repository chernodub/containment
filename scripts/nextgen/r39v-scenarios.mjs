// r39v: the build is visible in every shot. Each scene gives the marine a build through the debug fixture API,
// then fires the equipped weapon (or dashes) into a horde of fodder crawlers. Setup functions run in the page,
// so they are self-contained. The same scene ids are captured on a before and an after dist.
const CORE={breacher:'breacher',cryo:'cryogenic',pyro:'incendiary',arc:'arc-filament'};
const AMP={breacher:'ricochet-rounds',cryo:'shattershot',pyro:'scavenger',arc:'crossfire'};
const stage = async ({division, boons, weapon, kit, low, crowd, dash, motion, link}) => {
  const d=window.__containmentDebug,g=d.game,tick=1000/60;
  if(low){d.renderer.setQuality('low');await d.prepare();}
  await d.gotoRoom('crew-checkpoint',{seed:1729});
  d.invulnerable(true);g.skipStory?.();g.enemies.reset();g.bullets=[];
  // Replace the build outright: only the cards under test decide the look.
  const base=g.expedition.build,build={...base,mutations:[...boons],kit:{dash:'evade',...kit},ranks:{}};
  g.expedition=Object.freeze({...g.expedition,build});g.combat.setBuild(build);
  g.abilities.setKit({dash:'evade',...kit},0,null);
  d.refresh();
  // Find a firing lane with the most clear floor for the horde ahead of the marine.
  const bounds=g.geometry.bounds;let best=null;
  const fan=(x,y,angle)=>{
    const c=Math.cos(angle),s=Math.sin(angle),pts=[];
    for(let i=0;i<crowd;i++){
      const f=120+(i%5)*52+((i*13)%17),side=(((i*7)%9)-4)*30;
      const px=x+c*f-s*side,py=y+s*f+c*side;
      if(d.canStand(px,py,16)&&d.clearShot(px,py,{x,y}))pts.push({x:px,y:py});
    }
    return pts;
  };
  for(let y=bounds.y+120;y<bounds.y+bounds.height-120;y+=40)for(let x=bounds.x+120;x<bounds.x+bounds.width-120;x+=40){
    if(!d.canStand(x,y,30))continue;
    for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      const pts=fan(x,y,angle);
      const centre=Math.hypot(x-bounds.x-bounds.width/2,y-bounds.y-bounds.height/2);
      const score=pts.length*10-centre*.02;
      if(!best||score>best.score)best={x,y,angle,pts,score};
    }
  }
  if(!best||best.pts.length<Math.min(crowd,8))throw Error('No horde lane: '+(best?.pts.length??0));
  Object.assign(g.player,{x:best.x,y:best.y,vx:0,vy:0,angle:best.angle});
  d.setInput({x:0,y:0,fire:false,angle:best.angle,autoAim:false});
  d.step(1200);g.enemies.reset();g.bullets=[];
  for(const p of best.pts){
    const s=g.enemies.spawn('crawler',p.x,p.y,false,{healthScale:8});
    if(s.spawned)g.enemies.stagger(s.enemy.id,60000);
  }
  if(weapon==='plasma'||weapon==='rocket')g.combat.grantRouteAmmo(weapon,weapon==='rocket'?12:200);
  g.switchWeapon(weapon);
  window.__r39vLane=best;
  if(dash){
    d.setInput({x:Math.cos(best.angle),y:Math.sin(best.angle),fire:false,angle:best.angle,autoAim:false});
    d.step(tick);g.useAbility('dash');
    window.__r39vFrame=frame=>{d.step(motion??70);};
  }else{
    d.setInput({x:0,y:0,fire:true,angle:best.angle,autoAim:false});
    d.step(tick*3);
    window.__r39vFrame=frame=>{d.step(motion??90);};
  }
  d.refresh();
};
const scenes=[];
const add=(id,argument,extra={})=>scenes.push({id:'r39v-'+id,state:'playing',burst:true,frameCount:4,stepMs:90,diagnosticOnly:true,setup:stage,setupArgument:{crowd:14,...argument},advanceFrame:frame=>window.__r39vFrame(frame),viewport:{width:1920,height:1080},...extra});
for(const division of ['breacher','cryo','pyro','arc']){
  for(const weapon of ['rifle','shotgun','plasma','rocket'])add(`${division}-${weapon}`,{division,weapon,boons:[CORE[division],AMP[division]],kit:{},motion:weapon==='plasma'||weapon==='rocket'?140:90});
}
// Baselines with no Division card: the stock look.
for(const weapon of ['rifle','shotgun','plasma'])add(`stock-${weapon}`,{division:null,weapon,boons:[],kit:{}});
// Two Divisions on the weapon: core colour from one, trail from the other.
add('blend-cryo-pyro',{weapon:'rifle',boons:['cryogenic','shattershot','thermal-shock','scavenger'],kit:{}});
add('blend-pyro-arc',{weapon:'rifle',boons:['incendiary','scavenger','plasma-arc','crossfire'],kit:{}});
add('blend-arc-breacher',{weapon:'rifle',boons:['arc-filament','crossfire','ground-fault','ricochet-rounds'],kit:{}});
add('blend-breacher-cryo',{weapon:'rifle',boons:['breacher','ricochet-rounds','brittle-impact','shattershot'],kit:{}});
// Dash slot: the dash Core's Division.
for(const [division,dash] of [['breacher','ram'],['cryo','frost-trail'],['pyro','afterburn'],['arc','static-step']])
  add(`dash-${division}`,{weapon:'rifle',boons:[],kit:{dash},dash:true,crowd:8},{frameCount:5,stepMs:50});
// A strong build: every Singular and several Cross-links held at once.
add('capstones',{weapon:'rifle',boons:['cryogenic','shattershot','flashover','cold-circuit','avalanche','live-fuse','zero-kelvin','firestorm'],kit:{dash:'frost-trail'},crowd:10});
// Busy horde: a full Cross-link build firing into the biggest horde the room holds.
add('horde-cryo',{weapon:'rifle',boons:['cryogenic','shattershot','flashover','zero-kelvin'],kit:{},crowd:40});
add('horde-pyro',{weapon:'shotgun',boons:['incendiary','scavenger','plasma-arc','firestorm'],kit:{},crowd:40});
add('horde-arc',{weapon:'rifle',boons:['arc-filament','crossfire','live-fuse','storm-network'],kit:{},crowd:40});
add('horde-breacher',{weapon:'shotgun',boons:['breacher','ricochet-rounds','comet-trail','demolition-protocol'],kit:{},crowd:40});
// Low graphics versions.
for(const division of ['cryo','pyro','arc','breacher'])add(`low-${division}-rifle`,{division,weapon:'rifle',boons:[CORE[division],AMP[division]],kit:{},low:true});
add('low-capstones',{weapon:'rifle',boons:['cryogenic','shattershot','flashover','cold-circuit','avalanche','live-fuse','zero-kelvin','firestorm'],kit:{dash:'frost-trail'},crowd:10,low:true});
add('low-horde-cryo',{weapon:'rifle',boons:['cryogenic','shattershot','flashover','zero-kelvin'],kit:{},crowd:40,low:true});
export const R39V_SCENARIOS=scenes;
