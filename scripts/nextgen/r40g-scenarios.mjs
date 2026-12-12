// r40g: Cold Crossing hints follow the Frost Trail requirement (edition 11), and held station Cross-links join the
// capstone orbit. Setup functions run in the page, so they are self-contained.
const CORE={breacher:'breacher',cryo:'cryogenic',pyro:'incendiary',arc:'arc-filament'};
const stage = async ({weapon='rifle', boons, kit, low, crowd=10, stationCards}) => {
  const d=window.__containmentDebug,g=d.game,tick=1000/60;
  if(low){d.renderer.setQuality('low');await d.prepare();}
  await d.gotoRoom('crew-checkpoint',{seed:1729});
  d.invulnerable(true);g.skipStory?.();g.enemies.reset();g.bullets=[];
  const base=g.expedition.build,build={...base,mutations:[...boons],kit:{dash:'evade',...kit},ranks:{},stationCards:[...stationCards]};
  g.expedition=Object.freeze({...g.expedition,build});g.combat.setBuild(build);
  g.abilities.setKit({dash:'evade',...kit},0,null);
  d.refresh();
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
  g.switchWeapon(weapon);
  d.setInput({x:0,y:0,fire:true,angle:best.angle,autoAim:false});
  d.step(tick*3);
  window.__r40gFrame=()=>{d.step(90);};
  d.refresh();
};
const orbit=(id,argument,extra={})=>({id:'r40g-'+id,state:'playing',burst:true,frameCount:4,stepMs:90,diagnosticOnly:true,setup:stage,setupArgument:argument,advanceFrame:()=>window.__r40gFrame(),viewport:{width:1920,height:1080},...extra});
// A Repeat that carries Cold Crossing into a new run (seed 1: the opening Cache offers Cryo Nova, which gives no Frost Trail).
const repeatCold = async ({seed}) => {
  const d=window.__containmentDebug,g=d.game;
  g.newRun(seed,{recipePin:'cold-crossing'});
  g.setRepeatRecipe('cold-crossing');
  d.refresh();
};
const LINKS=['ice-stitch','bank-warrant','pilot-light','switchyard','return-round','cold-crossing'];
export function r40gScenes(SCENARIOS){
  const find=id=>SCENARIOS.find(s=>s.id===id);
  const deckLink=find('r35o-deck-link-cache'),deckPart=find('r35o-deck-part-cache');
  return [
    orbit('orbit-stations',{boons:[CORE.cryo,'shattershot'],kit:{dash:'frost-trail'},stationCards:['return-pad','spotter-sight',...LINKS]}),
    orbit('orbit-stations-low',{boons:[CORE.cryo,'shattershot'],kit:{dash:'frost-trail'},stationCards:['return-pad','spotter-sight',...LINKS],low:true}),
    orbit('orbit-cold-crossing',{boons:[CORE.cryo,'shattershot'],kit:{dash:'frost-trail'},stationCards:['return-pad','cold-crossing']}),
    orbit('orbit-mixed',{boons:[CORE.cryo,'shattershot','flashover','cold-circuit','zero-kelvin'],kit:{dash:'frost-trail'},stationCards:['return-pad','spotter-sight','ice-stitch','cold-crossing']}),
    {id:'r40g-start-repeat-cold-1',state:'reward',diagnosticOnly:true,viewport:{width:1920,height:1080},setup:repeatCold,setupArgument:{seed:1}},
    {id:'r40g-start-repeat-cold-1729',state:'reward',diagnosticOnly:true,viewport:{width:1920,height:1080},setup:repeatCold,setupArgument:{seed:1729}},
    {id:'r40g-start-repeat-cold-1-details',state:'reward',diagnosticOnly:true,viewport:{width:1920,height:1080},nativeKeys:[['i',0]],setup:repeatCold,setupArgument:{seed:1},required:['[data-repeat-question]']},
    // A Pad owner on a stock dash: the part Cache names the dash it needs (Frost Trail), and the link Cache needs Frost Trail to exist.
    ...(deckPart?[{...deckPart,id:'r40g-deck-part-cache',diagnosticOnly:true}]:[]),
    ...(deckLink?[{...deckLink,id:'r40g-deck-link-frost',diagnosticOnly:true,setupArgument:{...deckLink.setupArgument,kit:{dash:'frost-trail',tactical:'cryo-nova'}}}]:[]),
  ];
}
