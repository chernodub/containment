const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const toward = (from,to) => ({dx:Math.sign(to.x-from.x),dy:Math.sign(to.y-from.y)});

export function tactic({s,perceived,escape,lessonTarget,actions,desired,movement}) {
  const ordinary={desired,movement};
  const {flightDeckSite:site,returnPadTuning:tool,flightDeckDashDistance:dashDistance}=s;
  if(!tool||escape||lessonTarget||s.abilities.dashing||s.combat.health<=35)return ordinary;
  const hasCold=s.build.stationCards.includes('cold-crossing');
  const hasRebound=s.build.stationCards.includes('rebound');
  const hasLoop=s.build.stationCards.includes('loop-current');
  const contacts=perceived.enemies.filter(e=>e.visible&&e.clear&&!e.arrivalProtected&&e.vulnerable!==false);
  const nearest=contacts.slice().sort((a,b)=>distance(a,s.player)-distance(b,s.player)||a.id-b.id)[0];
  const safe=at=>!s.hazards.some(h=>distance(at,h)<h.radius+tool['pad radius']);
  if(!nearest)return ordinary;
  // Firebreak: an unfired pad is a trap. Leave it while a burning body is close enough to walk into it, step back for one
  // that is farther out, and dash straight away from a burning body to lay it.
  const hasFire=s.build.stationCards.includes('firebreak');
  const lit=hasFire?contacts.filter(e=>e.burning).sort((a,b)=>distance(a,s.player)-distance(b,s.player)||a.id-b.id):[];
  const stepBack=()=>{
    if(distance(s.player,site.at)<=tool['pad radius']||!safe(site.at))return;
    const direction=toward(s.player,site.at);
    const legal=s.candidates.filter(c=>c.legal&&Math.hypot(c.dx,c.dy)>0);
    const best=legal.find(c=>c.dx===direction.dx&&c.dy===direction.dy)
      ??legal.sort((a,b)=>(b.dx*(site.at.x-s.player.x)+b.dy*(site.at.y-s.player.y))-(a.dx*(site.at.x-s.player.x)+a.dy*(site.at.y-s.player.y)))[0];
    return best&&{desired,movement:best};
  };
  if(hasFire&&site&&site.firedAt===undefined){
    if(lit.some(e=>distance(e,site.at)<=150))return ordinary;
    if(lit.some(e=>distance(e,site.at)<=200))return stepBack()??ordinary;
  }
  if(site&&!site.spent){
    const loopReady=hasLoop&&contacts.some(e=>e.shocked);
    const ready=hasCold?!!site.cue:loopReady||contacts.some(e=>distance(e,site.at)<=tool.reach);
    return ready&&stepBack()||ordinary;
  }
  // Rebound: when pad is live and an enemy stands behind it relative to us, aim at that enemy to launch it across the pad.
  if(hasRebound&&site){
    const cross=contacts.find(e=>distance(e,site.at)<=160&&((site.at.x-s.player.x)*(e.x-s.player.x)+(site.at.y-s.player.y)*(e.y-s.player.y))>0);
    if(cross)return {...ordinary,stationTarget:cross,keepMarkedWeapon:true};
  }
  if(lit[0]&&distance(lit[0],s.player)<=150&&s.abilities.slots?.dash?.ready&&!actions.length&&dashDistance&&s.clearDashLanding&&safe(s.player)){
    const away=c=>(c.dx*(lit[0].x-s.player.x)+c.dy*(lit[0].y-s.player.y))/Math.hypot(c.dx,c.dy);
    for(const dir of s.candidates.filter(c=>c.legal&&(c.dx||c.dy)).sort((a,b)=>away(a)-away(b))){
      const d=Math.hypot(dir.dx,dir.dy);
      const end={x:s.player.x+dir.dx/d*dashDistance,y:s.player.y+dir.dy/d*dashDistance};
      if(away(dir)>=0||!s.clearDashLanding(end)||!safe(end)||contacts.some(e=>e.meleePhase==='windup'&&distance(e,end)<tool.reach))continue;
      actions.push('Shift');
      return {...ordinary,movement:dir};
    }
  }
  if(hasCold&&!nearest.chilled){
    for(const [slot,key] of [['tactical','q'],['power','f'],['overdrive','v']]){
      if(['cryo-nova','glacier','whiteout'].includes(s.abilities.slots?.[slot]?.id)&&
         s.abilities.slots[slot].ready&&s.abilityAims?.[slot]?.targets.includes(nearest.id)){
        actions.splice(0,actions.length,key);
        return {...ordinary,stationTarget:nearest,keepMarkedWeapon:false};
      }
    }
    return ordinary;
  }
  if(!s.abilities.slots?.dash?.ready||actions.length||!dashDistance||!s.clearDashLanding||!safe(s.player)||
    distance(nearest,s.player)>tool.reach+tool['dash distance'])return ordinary;
  const dirs=s.candidates.filter(c=>c.legal&&(c.dx||c.dy));
  const score=c=>{
    const d=Math.hypot(c.dx,c.dy);
    const ux=c.dx/d,uy=c.dy/d,x=nearest.x-s.player.x,y=nearest.y-s.player.y;
    return hasCold?Math.abs(x*uy-y*ux)+Math.max(0,-(ux*x+uy*y))*2:ux*x+uy*y;
  };
  for(const dir of dirs.sort((a,b)=>score(a)-score(b))){
    const d=Math.hypot(dir.dx,dir.dy);
    const end={x:s.player.x+dir.dx/d*dashDistance,y:s.player.y+dir.dy/d*dashDistance};
    if(!s.clearDashLanding(end)||!safe(end)||contacts.some(e=>e.meleePhase==='windup'&&distance(e,end)<tool.reach))continue;
    actions.push('Shift');
    return {...ordinary,movement:dir};
  }
  return ordinary;
}

