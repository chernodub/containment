// r41: Firebreak (Flight Deck + Thermal) and Kiln Door (Fieldworks + Thermal). Cards, Details, the pause checklist, and each
// trigger as setup, payment, aftermath in a horde. Setup functions run in the page, so they are self-contained.
const trigger = async ({link}) => {
  const d=window.__containmentDebug,g=d.game,step=1000/60;
  const begin=()=>{d.invulnerable(true);g.skipStory();g.pending=[];g.guardianGroundUntil=g.elapsed+30;g.enemies.reset();g.bullets=[];};
  const spawn=(at,stagger=4000,healthScale=4)=>{
    const s=g.enemies.spawn('crawler',at.x,at.y,false,{healthScale});
    if(!s.spawned)return undefined;
    if(stagger)g.enemies.stagger(s.enemy.id,stagger);
    return s.enemy.id;
  };
  const body=id=>g.targets().find(t=>t.id===id);
  const burn=(id,tick=4)=>g.mutations.applyAbilityStatus(body(id),'burn',1,tick,undefined,true,'pyro');
  const receipt=()=>d.events.find(e=>e.stationReceipt?.link===link)?.stationReceipt;
  const swarm=(centre,count,keep)=>{
    let placed=0;
    for(let i=0;i<count*4&&placed<count;i++){
      const a=i*2.399963,r=90+((i*37)%240),at={x:centre.x+Math.cos(a)*r,y:centre.y+Math.sin(a)*r};
      if(keep(at)&&spawn(at,i%3?5000:2600)!==undefined)placed++;
    }
  };
  const sequence=(first,second)=>{d.events.length=0;d.settlePresentation(9);window.__r41Frame=frame=>{(frame===1?first:second)();};};
  if(link==='firebreak'){
    await d.gotoRoom('awakening-bay');
    d.setKit({dash:'evade',tactical:'flashfire'});
    d.grantStationCards(['return-pad']);d.grantBoons(['incendiary']);d.grantStationCards(['firebreak']);begin();
    // The pad needs floor behind it for the chaser and on both sides for the jets.
    const home={x:g.player.x,y:g.player.y};
    let lane;
    for(let n=0;n<600&&!lane;n++){
      const angle=(n%8)*Math.PI/4,ring=Math.floor(n/8),r=(ring%25)*28,b=ring*2.399963;
      const start={x:home.x+Math.cos(b)*r,y:home.y+Math.sin(b)*r},x=Math.cos(angle),y=Math.sin(angle);
      const at=(along,side=0)=>({x:start.x+x*along-y*side,y:start.y+y*along+x*side});
      if([[0,0],[-120,0],[150,0],[0,200],[0,-200],[0,110],[0,-110]].every(([a,s])=>d.canStand(at(a,s).x,at(a,s).y,24)))lane={angle,start};
    }
    if(!lane)throw Error('No open lane for the pad');
    const {angle,start}=lane,x=Math.cos(angle),y=Math.sin(angle);
    g.player.x=start.x;g.player.y=start.y;
    d.setInput({x,y,angle,fire:false});d.step(17);g.useAbility('dash');
    for(let i=0;i<35&&!g.flightDeckSite;i++)d.step(17);
    const site=g.flightDeckSite;
    if(!site)throw Error('No pad was laid');
    d.setInput({x:0,y:0,angle});
    const pad=(along,side)=>({x:site.at.x+x*along-y*side,y:site.at.y+y*along+x*side});
    [[-8,96],[20,140],[-30,188],[4,-92],[-26,-132],[18,-182],[-64,44],[-70,-48]].forEach(([a,s])=>spawn(pad(a,s)));
    swarm(site.at,14,at=>Math.abs((at.x-site.at.x)*x+(at.y-site.at.y)*y)>90);
    d.step(330);
    const seed=spawn(pad(-108,6),0);
    if(seed===undefined)throw Error('No room for the chaser');
    burn(seed);d.step(90);
    // Attack-slot rules can leave a lone chaser circling in a crowd, so the fixture walks it onto the pad.
    sequence(()=>{for(let i=0;i<60&&!receipt();i++){
        const t=body(seed);
        if(t){if(i%40===0)burn(seed);const gap=Math.hypot(site.at.x-t.x,site.at.y-t.y)||1;g.enemies.moveBy(seed,(site.at.x-t.x)/gap*3,(site.at.y-t.y)/gap*3);}
        d.step(step);}
      if(!receipt())throw Error('Firebreak did not pay');d.step(150);},()=>d.step(420));
    return;
  }
  await d.gotoRoom('awakening-bay');
  d.setKit({dash:'evade',tactical:'cryo-nova',power:'napalm-charge'});
  d.grantBoons(['incendiary']);d.grantStationCards(['survey-post','kiln-door']);begin();
  const p={x:g.player.x,y:g.player.y};
  let line;
  for(let i=0;i<32&&!line;i++){
    const a=i*Math.PI/16,dir={x:Math.cos(a),y:Math.sin(a)};
    const at=(along,side=0)=>({x:p.x+dir.x*along-dir.y*side,y:p.y+dir.y*along+dir.x*side});
    if([110,200,260,320,380].every(n=>d.canStand(at(n).x,at(n).y,24))&&d.clearShot(at(360).x,at(360).y))line={a,at};
  }
  if(!line)throw Error('No clear line for the post');
  d.setInput({x:0,y:0,angle:line.a,fire:false});
  g.setAimPoint(line.at(100));
  if(!g.useAbility('power'))throw Error('Power placement denied');
  d.step(g.abilities.snapshot.slots.power.castRemainingMs+40);
  if(!g.surveyPostSite)throw Error('No post was set');
  const post=g.surveyPostSite.at,dir={x:Math.cos(line.a),y:Math.sin(line.a)};
  const from=(along,side=0)=>({x:post.x+dir.x*along-dir.y*side,y:post.y+dir.y*along+dir.x*side});
  // Out of the napalm, down the line the jet will take.
  [[152,8],[176,-38],[204,34],[232,-6],[262,44],[282,-40]].forEach(([a,s])=>spawn(from(a,s)));
  swarm(post,12,at=>{const x=at.x-post.x,y=at.y-post.y;return Math.hypot(x,y)>150&&Math.abs(x*dir.y-y*dir.x)>110;});
  const seed=spawn(from(128),6000,1);
  if(seed===undefined)throw Error('No room for the burning foe');
  d.step(60);
  sequence(()=>{for(let i=0;i<150&&!receipt();i++){if(i%30===0&&body(seed))burn(seed,40);d.step(step);}
    if(!receipt())throw Error('Kiln Door did not pay');d.step(150);},()=>d.step(420));
};
// Survey Post alone: a foe that slipped past the post, on the marine's side, is shoved back through it.
const shove = async () => {
  const d=window.__containmentDebug,g=d.game;
  await d.gotoRoom('awakening-bay');
  d.setKit({dash:'evade',tactical:'cryo-nova',power:'napalm-charge'});d.grantStationCards(['survey-post']);
  d.invulnerable(true);g.skipStory();g.pending=[];g.guardianGroundUntil=g.elapsed+30;g.enemies.reset();g.bullets=[];
  const p={x:g.player.x,y:g.player.y};
  const line=Array.from({length:32},(_,i)=>i*Math.PI/16).find(a=>[70,160,240,320].every(n=>d.canStand(p.x+Math.cos(a)*n,p.y+Math.sin(a)*n,24)));
  if(line===undefined)throw Error('No clear line for the post');
  const at=(along,side=0)=>({x:p.x+Math.cos(line)*along-Math.sin(line)*side,y:p.y+Math.sin(line)*along+Math.cos(line)*side});
  d.setInput({x:0,y:0,angle:line,fire:false});g.setAimPoint(at(170));
  if(!g.useAbility('power'))throw Error('Power placement denied');
  for(const [along,side] of [[300,40],[320,-60],[350,10]]){const e=g.enemies.spawn('crawler',at(along,side).x,at(along,side).y,false,{healthScale:4});if(e.spawned)g.enemies.stagger(e.enemy.id,4000);}
  d.step(g.abilities.snapshot.slots.power.castRemainingMs+40);
  d.events.length=0;d.settlePresentation(9);
  const spot=at(128,18);g.enemies.spawn('crawler',spot.x,spot.y,false,{healthScale:4});
  window.__r43Frame=frame=>{if(frame===1)for(let i=0;i<60&&!g.surveyPostSite?.kick;i++)d.step(1000/60);if(frame===1&&!g.surveyPostSite?.kick)throw Error('The post did not shove');d.step(frame===1?50:150);};
};
const card = async ({source,kit,boons,stationCards,offerKey}) => {
  const d=window.__containmentDebug;
  await d.stageDraft({source,depth:6,kit,boons,stationCards,offerKey});
  for(let i=0;i<900&&!document.querySelector(`[data-mutation="${offerKey}"]`);i++)await new Promise(requestAnimationFrame);
  document.querySelector(`[data-mutation="${offerKey}"]`).focus();
};
const loadout = async ({kit,boons,stationCards}) => {
  const d=window.__containmentDebug;
  await d.gotoRoom('awakening-bay');
  d.setKit(kit);d.grantBoons(boons);d.grantStationCards(stationCards);
  d.game.pause();d.refresh();
  for(let i=0;i<900&&!document.querySelector('[data-pause-tab=loadout]');i++)await new Promise(requestAnimationFrame);
  document.querySelector('[data-pause-tab=loadout]').click();
  for(let i=0;i<900&&!document.querySelector('.loadout-recipes');i++)await new Promise(requestAnimationFrame);
  document.querySelector('.loadout-recipes').open=true;
};
const LINKS=[
  {name:'firebreak',card:{source:'flight-deck',kit:{dash:'evade',tactical:'flashfire'},boons:['incendiary'],stationCards:['return-pad'],offerKey:'firebreak'}},
  {name:'kiln-door',card:{source:'fieldworks',kit:{dash:'evade',power:'napalm-charge'},boons:['incendiary'],stationCards:['survey-post'],offerKey:'kiln-door'}},
];
const wide={width:1920,height:1080};
export const R41_SCENARIOS=[{id:'r43-post-shove',burst:true,frameCount:3,state:'playing',setup:shove,advanceFrame:frame=>window.__r43Frame(frame),viewport:wide},...LINKS.flatMap(({name,card:fixture})=>{
  const paid={state:'playing',setup:trigger,setupArgument:{link:name},advanceFrame:frame=>window.__r41Frame(frame),viewport:wide};
  return [
    {id:`r41-${name}-card`,state:'reward',setup:card,setupArgument:fixture,required:[`[data-mutation="${name}"]`],viewport:wide},
    {id:`r41-${name}-details`,state:'reward',setup:card,setupArgument:fixture,nativeKeys:[['i',0]],required:[`[data-mutation="${name}"] .boon-inspect-detail:visible`],viewport:wide},
    {id:`r41-${name}-loadout`,state:'paused',allowPanelScroll:true,setup:loadout,viewport:wide,required:['.loadout-recipes'],
      setupArgument:{kit:fixture.kit,boons:fixture.boons,stationCards:[...fixture.stationCards,name]}},
    {id:`r41-${name}-trigger`,burst:true,frameCount:3,...paid},
    {id:`r41-${name}-reduced`,burst:true,frameCount:2,reducedMotion:true,...paid},
  ];
})];
