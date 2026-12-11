// r37h: combat reads in icons. Busy rooms (many fodder crawlers) with several payments landing at once.
// Each scene is setup, payment, aftermath (the gunnerySequence shape in scenarios.mjs). Setup functions run in the page,
// so they are self-contained.
const horde = async ({kind, extra}) => {
  const d=window.__containmentDebug,g=d.game,step=1000/60;
  const begin=()=>{d.invulnerable(true);g.skipStory();g.pending=[];g.guardianGroundUntil=g.elapsed+30;};
  const spawn=(type,at,options={},stagger=3000)=>{
    const s=g.enemies.spawn(type,at.x,at.y,false,{healthScale:4,...options});
    if(!s.spawned)throw Error('No room for a staged '+type);
    if(stagger)g.enemies.stagger(s.enemy.id,stagger);
    return s.enemy.id;
  };
  const body=id=>g.targets().find(t=>t.id===id);
  const sequence=act=>{d.events.length=0;d.settlePresentation(9);window.__r29cFrame=frame=>{if(frame===1)act();else d.step(420);};};
  const receipt=link=>d.events.find(e=>e.stationReceipt?.link===link)?.stationReceipt;
  // A ring of fodder around a point, in as many places as the room has floor for.
  const swarm=(centre,count,minRadius=70)=>{
    let placed=0;
    for(let i=0;i<count*3&&placed<count;i++){
      const a=i*2.399963,r=minRadius+((i*37)%230);
      try{spawn('crawler',{x:centre.x+Math.cos(a)*r,y:centre.y+Math.sin(a)*r},{},i%3?0:2600);placed++;}catch{}
    }
    return placed;
  };
  if(kind==='deck'){
    const {angle}=await d.stageFlightDeck(true);begin();g.enemies.reset();g.bullets=[];
    const x=Math.cos(angle),y=Math.sin(angle);
    d.setInput({x,y,angle,fire:false});d.step(17);g.useAbility('dash');
    for(let i=0;i<35&&!g.flightDeckSite;i++)d.step(17);
    const site=g.flightDeckSite;
    d.setInput({x:-x,y:-y,angle});
    while(Math.hypot(g.player.x-site.at.x,g.player.y-site.at.y)>55)d.step(17);
    d.setInput({x:0,y:0,angle});
    const pad=(along,side)=>({x:site.at.x+x*along-y*side,y:site.at.y+y*along+x*side});
    const frozen=[[70,30],[104,-26]].map(([a,s])=>spawn('crawler',pad(a,s),{},2600));
    [[-34,52],[-30,-56]].forEach(([a,s])=>spawn('crawler',pad(a,s),{},0));
    const crowd=swarm(g.player,extra);
    if(crowd<extra*.6)throw Error('Room too tight for a horde: '+crowd);
    for(const id of frozen)g.mutations.applyAbilityStatus(body(id),'chill',2,undefined,'cryo-nova',false);
    sequence(()=>{
      d.setInput({x:-x,y:-y,angle});
      for(let i=0;i<24&&!g.flightDeckSite?.entries;i++)d.step(17);
      d.setInput({x:0,y:0,angle});d.step(170);
    });
    return;
  }
  // Pilot Light in a horde: the sight mark burns, the next body lights, and a swarm stands around the lane.
  const {angle,mark,extra:spots}=await d.stageGunneryLink('pilot-light');begin();
  const tag=(id,weapon)=>{
    g.switchWeapon(weapon??(g.combat.snapshot.weaponId==='rifle'?'pistol':'rifle'));
    d.setInput({fire:true,angle,autoAim:false});
    for(let i=0;i<45&&g.spotterMarkId!==id;i++)d.step(step);
    d.setInput({fire:false,angle});
    for(let i=0;i<90&&(!g.combat.canDischarge||g.bullets.length);i++)d.step(step);
    if(g.spotterMarkId!==id)throw Error('Expected a live sight mark');
  };
  g.enemies.stagger(mark,4000);tag(mark);
  g.mutations.applyAbilityStatus(body(mark),'burn',1,4,undefined,true,'pyro');
  const lit=spawn('crawler',spots[0]),line=spawn('crawler',{x:body(mark).x+(spots[0].x-body(mark).x)*.34,y:body(mark).y+(spots[0].y-body(mark).y)*.34});
  const crowd=swarm(g.player,extra);
  if(crowd<extra*.6)throw Error('Room too tight for a horde: '+crowd);
  d.step(150);
  const yaw=Math.atan2(body(lit).y-g.player.y,body(lit).x-g.player.x);
  sequence(()=>{
    d.setInput({fire:true,angle:yaw,autoAim:false});d.step(step);d.setInput({fire:false,angle:yaw});
    for(let i=0;i<90&&!receipt('pilot-light');i++)d.step(step);
    if(!receipt('pilot-light'))throw Error('Pilot Light did not pay');
    d.step(140);
  });
};
export const R37H_SCENARIOS=[
  ['horde-deck',{kind:'deck',extra:26}],
  ['horde-pilot',{kind:'pilot',extra:26}],
].map(([name,argument])=>({id:'r37h-'+name,state:'playing',burst:true,frameCount:3,setup:horde,setupArgument:argument,advanceFrame:frame=>window.__r29cFrame(frame),viewport:{width:1920,height:1080}}));
