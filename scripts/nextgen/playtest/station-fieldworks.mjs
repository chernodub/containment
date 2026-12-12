const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

/** Put the Power where its post can work: at the front of the thickest file, so a jet has a row to run down. */
export function tactic({s,perceived,escape,lessonTarget,actions,desired,movement}) {
  const ordinary={desired,movement};
  const power=s.abilities.slots?.power, site=s.surveyPostSite, aim=s.abilityAims?.power;
  if(escape||lessonTarget||!power?.ready||!aim||s.abilities.dashing||s.combat.health<=35||actions.includes('e')||actions.includes('Shift'))return ordinary;
  // A post that still holds its stagger or a jet stays where it is.
  if(site&&site.remainingMs>1200&&(!site.staggered||site.kiln&&site.jets<2))return ordinary;
  const contacts=perceived.enemies.filter(e=>e.visible&&e.clear&&!e.arrivalProtected&&e.vulnerable!==false&&aim.targets.includes(e.id));
  const behind=front=>{
    const dx=front.x-s.player.x,dy=front.y-s.player.y,d=Math.hypot(dx,dy)||1;
    return contacts.filter(other=>{
      const x=other.x-front.x,y=other.y-front.y,along=(x*dx+y*dy)/d;
      return other!==front&&along>0&&along<220&&Math.abs(x*dy-y*dx)/d<60;
    }).length;
  };
  const best=contacts.slice().sort((a,b)=>behind(b)-behind(a)||Number(!!b.burning)-Number(!!a.burning)||
    distance(a,s.player)-distance(b,s.player)||a.id-b.id)[0];
  if(!best||contacts.length<2)return ordinary;
  actions.splice(0,actions.length,'f');
  return {...ordinary,stationTarget:best,keepMarkedWeapon:false};
}
