import {WEAPONS,WEAPON_JOBS} from '../../game/combat/catalog';
import {SPECIALIZATIONS} from '../../game/combat/specializations';
import type {WeaponId} from '../../game/combat/types';
import {PERKS,PERK_IDS,type Perk,type IssuedOutfit} from '../../game/roguelike/outfit';
import {icon} from '../icons';
import {studioImage} from '../studioArt';
import {ARMORY,CLEAR_TARGET,parts,rankCount,type Headquarters} from './progress';

export const partMark='<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M8 3H24L31 16 24 29H8L1 16ZM11 9 7 16 11 23H21L25 16 21 9ZM13 12H19L21 16 19 20H13L11 16Z"/></svg>';
export const amount=(n:number)=>`${n} part${n===1?'':'s'}`;
const short={rifle:'Rifle',pistol:'Pistol',shotgun:'Shotgun',plasma:'Plasma',rocket:'Rocket'};
const image={weld:'armor',trauma:'medkit',press:'grenade',pulse:'revive'};

export function outfitLabel(h:Headquarters) {
  const ranks=rankCount(h);
  return [h.weapon?SPECIALIZATIONS[h.weapon].name:'Stock rifle',ranks?`${ranks} suit rank${ranks===1?'':'s'}`:''].filter(Boolean).join(' · ');
}

function perkEffect(id:Perk,rank:number) {
  const n=PERKS[id].values[rank];
  switch(id) {
    case 'weld':return `Restore ${n} armor after each clear.`;
    case 'trauma':return `Start with ${n} extra medkit${n===1?'':'s'}.`;
    case 'press':return `Gain a grenade every ${n===1?'sector':n+' sectors'} you clear.`;
    case 'pulse':return `Revive once per expedition with ${n} HP and 1.5 s of protection.`;
  }
}
export function outfitRecap(kit?:IssuedOutfit) {
  if(!kit)return '';
  const lines=PERK_IDS.filter(id=>kit.ranks[id]).map(id=>
    `<p><b>${PERKS[id].name}</b> · ${id==='pulse'&&kit.pulseSpent?'Used this expedition':perkEffect(id,kit.ranks[id])}</p>`);
  if(kit.weapon){
    const mod=SPECIALIZATIONS[kit.weapon];
    lines.unshift(`<p><b>${short[kit.weapon]} / ${mod.name}</b> · ${mod.description}</p>`);
  }
  return lines.length?`<section class="build-capstones hq-loadout"><h3>${icon('ship')} Berth 13</h3>${lines.join('')}</section>`:'';
}

const price=(cost:number)=>`<span>${partMark}${amount(cost)}</span>`;
const funding=(balance:number,cost:number)=>balance<cost?
  `<p class="hq-help">Need ${amount(cost-balance)} more. Fight and score a kill to earn parts. Clear two sectors for another.</p>`:'';

// The strip reads from left to right. Amber marks the changed shots.
function firingStrip(id:WeaponId) {
  const round=(x:number,y:number,hot=false)=>`<g transform="translate(${x} ${y})" fill="${hot?'#ffbc5c':'#a3ceb9'}"><path d="M-8 -3H3L9 0 3 3H-8Z"/><rect x="-12" y="-3" width="2.5" height="6"/></g>`;
  const line=(x1:number,x2:number,y:number)=>`<path d="M${x1} ${y}H${x2}" stroke="#a3ceb9" stroke-dasharray="3 4"/>`;
  const target=(x:number)=>`<g fill="none" stroke="#a3ceb9" stroke-width="2"><circle cx="${x}" cy="22" r="13"/><circle cx="${x}" cy="22" r="7"/></g>`;
  const strip={
    rifle:Array.from({length:5},(_,i)=>round(25+i*45,22,i===4)).join('')+'<path d="M176 22H191M216 22H233" stroke="#ffbc5c" stroke-width="2"/>',
    pistol:line(12,221,22)+target(92)+target(172)+round(47,22,true)+round(127,22,true)+round(207,22,true),
    shotgun:[25,56,126,157].map(x=>round(x,22,x===56||x===157)).join('')+line(70,110,22)+line(171,217,22),
    plasma:Array.from({length:7},(_,i)=>round(21+i*33,19,i>=4)).join('')+'<path d="M10 34H130" stroke="#a3ceb9" stroke-width="3"/><path d="M141 34H230" stroke="#ffbc5c" stroke-width="3"/>',
    rocket:line(10,186,22)+round(61,22)+round(138,22,true)+'<path d="m205 2 4 12 13-6-7 12 13 4-14 3 5 12-11-8-6 11-2-12-13 6 8-11-12-6 14-1-3-13 9 9Z" fill="#ffbc5c"/>',
  }[id];
  return `<svg class="hq-strip" viewBox="0 0 240 44" aria-hidden="true">${strip}</svg>`;
}

export function weaponRack(h:Headquarters,id:WeaponId) {
  const spec=SPECIALIZATIONS[id], weapon=WEAPONS[id];
  const owned=h.unlocked.includes(id), fitted=h.weapon===id, target=CLEAR_TARGET[id], locked=h.deepest<target;
  const balance=parts(h);
  const stage=`<div class="hq-armory">
    <div class="hq-specimen">${studioImage('weapon-'+id)}
      <span>${WEAPON_JOBS[id]}</span><div><b>${weapon.label}</b><small>${weapon.magazine} loaded &nbsp; / &nbsp; ${id==='pistol'?'∞':weapon.reserve} reserve</small></div>
    </div>
    <div class="hq-rack" aria-label="Weapon specializations">${ARMORY.map(key=>{
      const goal=CLEAR_TARGET[key];
      const status=h.weapon===key?'Equipped':h.unlocked.includes(key)?'Owned':h.deepest<goal?icon('lock')+'Sector '+goal:price(SPECIALIZATIONS[key].cost);
      return `<button id="hq-gun-${key}" data-gun="${key}" aria-pressed="${id===key}" data-equipped="${h.weapon===key}">
        ${icon(key)}<b>${short[key]}</b><small>${status}</small></button>`;
    }).join('')}</div>
  </div>`;
  const panel=`<span class="hq-kicker">${fitted?'Equipped':owned?'Owned':locked?'Blueprint locked':'Weapon specialization'}</span>
    <h3>${spec.name}</h3>
    <p class="hq-rule">${spec.description}</p>${firingStrip(id)}
    ${locked?`<p class="hq-target">${icon('lock')} Clear sector ${target} in Expedition <b>${h.deepest} / ${target}</b></p>`:''}
    <button id="hq-specialize" class="primary hq-repair" data-buy="${!owned}" ${locked||!owned&&balance<spec.cost?'disabled':''}>
      ${fitted?'Use stock rifle':owned?'Equip '+short[id]:'Unlock & equip '+price(spec.cost)}</button>
    ${owned||locked?'':funding(balance,spec.cost)}
    <div class="hq-policy"><h4>One specialization</h4>
    <p>Start with this gun and keep its perk all run. Switch guns freely in combat. Cache evolutions still apply.</p></div>`;
  return {stage,panel};
}

export function perkRack(h:Headquarters,id:Perk) {
  const perk=PERKS[id], rank=h.ranks[id], cost=perk.costs[rank], balance=parts(h);
  const stage=`<div class="hq-perks" aria-label="Suit perks">${PERK_IDS.map(key=>{
    const item=PERKS[key],level=h.ranks[key],next=item.costs[level];
    return `<button id="hq-perk-${key}" data-perk="${key}" aria-pressed="${id===key}">
      ${studioImage('service-'+image[key],'',560,224)}<span><b>${item.name}</b>
      <small>${level?perkEffect(key,level):'First rank · '+perkEffect(key,1)}</small></span>
      <span class="hq-rank"><span>${item.costs.map((_,i)=>`<i data-on="${i<level}"></i>`).join('')}</span>
      <small>${next?price(next):'Max rank'}</small></span></button>`;
  }).join('')}</div>`;
  const panel=`<span class="hq-kicker">Permanent perk · ${rank} / ${perk.costs.length}</span>
    <h3>${perk.name}</h3><ol class="hq-ladder">${perk.costs.map((n,i)=>
      `<li data-current="${i===rank}" data-built="${i<rank}"><b>${i<rank?icon('check'):i+1}</b>
      <span>${perkEffect(id,i+1)}<small>${i<rank?'Installed':amount(n)}</small></span></li>`).join('')}</ol>
    ${cost?`<button id="hq-train" class="primary hq-repair" data-rank="${rank}" ${balance<cost?'disabled':''}>Install rank ${rank+1}${price(cost)}</button>
    ${funding(balance,cost)}`:''}
    <div class="hq-policy"><h4>Always active</h4><p>All installed perks carry over to new expeditions. Each rank replaces the one above it.</p></div>`;
  return {stage,panel};
}
