const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

/** Put the Power where its post can work: at the front of the thickest file, so a jet has a row to run down.
 *  When Kiln Door is armed on an active Survey Post, finish low-HP burning foes near the post whose post→enemy ray hits others. */
export function tactic({s,perceived,escape,lessonTarget,actions,desired,movement}) {
  const ordinary={desired,movement};
  const power=s.abilities.slots?.power, site=s.surveyPostSite, aim=s.abilityAims?.power;
  if(escape||lessonTarget||s.combat.health<=35||actions.includes('e')||actions.includes('Shift'))return ordinary;
  const contacts=perceived.enemies.filter(e=>e.visible&&e.clear&&!e.arrivalProtected&&e.vulnerable!==false);
  // Active Kiln Door jet-line finish: target a low-HP burning enemy within 260u of the post with enemies behind the post→enemy ray.
  if(site&&site.kiln&&site.jets<4&&site.remainingMs>200&&s.build?.stationCards?.includes('kiln-door')){
    const post=site.at??site;
    if(post?.x!==undefined){
      const jetScore=e=>{
        if(!e.burning||distance(e,post)>260)return -1;
        const dx=e.x-post.x,dy=e.y-post.y,d=Math.hypot(dx,dy)||1;
        const behindCount=contacts.filter(o=>{
          if(o.id===e.id)return false;
          const x=o.x-e.x,y=o.y-e.y,along=(x*dx+y*dy)/d;
          return along>0&&along<=300&&Math.abs(x*dy-y*dx)/d<=70;
        }).length;
        return behindCount*100+Math.max(0,120-e.health);
      };
      const kilnTarget=contacts.map(e=>({e,score:jetScore(e)})).filter(x=>x.score>0)
        .sort((a,b)=>b.score-a.score)[0]?.e;
      if(kilnTarget)return {...ordinary,stationTarget:kilnTarget,keepMarkedWeapon:true};
    }
  }
  // Pile Driver: launch enemies standing near the post core toward it.
  if(site&&site.remainingMs>200&&s.build?.stationCards?.includes('pile-driver')){
    const post=site.at??site;
    if(post?.x!==undefined){
      const nearPost=contacts.filter(e=>distance(e,post)<=150&&((post.x-s.player.x)*(e.x-s.player.x)+(post.y-s.player.y)*(e.y-s.player.y))>0)
        .sort((a,b)=>distance(a,post)-distance(b,post))[0];
      if(nearPost)return {...ordinary,stationTarget:nearPost,keepMarkedWeapon:true};
    }
  }
  // Cold Storage & Ground Wire: prioritize enemies near the post to charge freeze / snap wire.
  if(site&&site.remainingMs>200&&(s.build?.stationCards?.includes('cold-storage')||s.build?.stationCards?.includes('ground-wire'))){
    const post=site.at??site;
    if(post?.x!==undefined){
      const radius=s.build.stationCards.includes('ground-wire')?165:130;
      const inRange=contacts.filter(e=>distance(e,post)<=radius).sort((a,b)=>distance(a,post)-distance(b,post))[0];
      if(inRange)return {...ordinary,stationTarget:inRange,keepMarkedWeapon:true};
    }
  }
  if(!power?.ready||!aim||s.abilities.dashing)return ordinary;
  // A post that still holds its charges or a jet stays where it is.
  if(site&&site.remainingMs>1200&&(!site.staggered||site.chargesLeft>0||site.kiln&&site.jets<2))return ordinary;
  const aimContacts=contacts.filter(e=>aim.targets.includes(e.id));
  const behind=front=>{
    const dx=front.x-s.player.x,dy=front.y-s.player.y,d=Math.hypot(dx,dy)||1;
    return aimContacts.filter(other=>{
      const x=other.x-front.x,y=other.y-front.y,along=(x*dx+y*dy)/d;
      return other!==front&&along>0&&along<220&&Math.abs(x*dy-y*dx)/d<60;
    }).length;
  };
  const best=aimContacts.slice().sort((a,b)=>behind(b)-behind(a)||Number(!!b.burning)-Number(!!a.burning)||
    distance(a,s.player)-distance(b,s.player)||a.id-b.id)[0];
  if(!best||aimContacts.length<2)return ordinary;
  actions.splice(0,actions.length,'f');
  return {...ordinary,stationTarget:best,keepMarkedWeapon:false};
}
