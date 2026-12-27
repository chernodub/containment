import {SPECIALIZATIONS} from '../../game/combat/specializations';
import type {UiCue} from '../../game/audio/contract';
import type {WeaponId} from '../../game/combat/types';
import {PERKS,type Perk} from '../../game/roguelike/outfit';
import {partMark,amount,weaponRack,perkRack,outfitLabel} from './workshop';
import {ABILITY_CATALOG,RIG_CATALOG} from '../../game/abilities/catalog';
import {CORE_DIVISION_IDS,DIVISIONS} from '../../game/roguelike/divisions';
import {ARMOR_TRADE,isLaunch} from '../../game/roguelike/launch';
import type {FieldRecord} from '../fieldRecord';
import {icon} from '../icons';
import {escapeHtml} from '../screens/initialTemplates';
import {playRecording} from '../campaign/dialogueReview';
import {ARMORY,CLEAR_TARGET,canUpgrade,readyWeapon,readyPerk,readyBay,maxUpgrades,upgrades,
  ARCHIVES,BAYS,COSTS,settle,type ReturnTrip,HeadquartersStore,equipped,facilities,issuingBay,launchName,parts,restored,
  type Archive,type Bay,type Headquarters,type Receipt} from './progress';
import {archives,archiveGoal,collections,newTapes,type Exhibit} from './archives';
import type { SpecimenView } from '../../render/BroodStudy';
import { bindStudy, newStudy, selectStudy, specimenStage, specimenShelf } from './specimens';
import { CREATURES } from './progress';
import '../styles/headquarters.css';

const stories={
  forge:['The press is cold. Its die still bears the imprint of a shoulder plate.','A fresh plate drops into the tray. Under the die, the apprentices left their initials.','Two arms move in time. The press can build a thruster from a field scan.'],
  relay:['The long-range dish is gone. One local circuit still reaches the supply office.','A map of New Earth resolves through the noise. Supply has accepted your call sign.','The inner rings hold steady. The relay can copy an Overdrive pattern into the suit.'],
  garden:['The irrigation pipes are dry. A seed envelope is wedged behind the pump.','The first leaves open under the lamps. Medicinal cuttings go into the field kits.','The first pears are ripe. The canopy feeds enough power back to print a Power Core.'],
};
type Section='armory'|'perks'|'bays';
const sections=[['armory','Armory','rifle'],['perks','Suit perks','armor'],['bays','Service bays','ship']] as const;
const blueprints=(r:Receipt)=>ARMORY.filter(id=>CLEAR_TARGET[id]>0&&CLEAR_TARGET[id]>r.previousDepth&&CLEAR_TARGET[id]<=r.depth);
const isBay=(id:string):id is Bay=>BAYS.some(b=>b===id);
const recordLabel=(h:Headquarters)=>upgrades(h)===maxUpgrades?'Fully restored':amount(parts(h));
const returnLine=(r:Receipt)=>{
  const tapes=newTapes(r.previousDepth,r.depth);
  const found=blueprints(r);
  if(found.length)return [r.parts?'+'+amount(r.parts):'',...found.map(id=>SPECIALIZATIONS[id].name+' plans')].filter(Boolean).join(' · ');
  return [r.parts?'+'+amount(r.parts):'',r.specimens?`${r.specimens} new scan${r.specimens>1?'s':''}`:'',
    r.tech?`${r.tech} blueprint${r.tech>1?'s':''}`:'',tapes?`${tapes} recording${tapes>1?'s':''}`:''].filter(Boolean).join(' · ');
};

export function headquartersStatus(h:Headquarters) {
  const balance=parts(h), count=upgrades(h);
  return {
    progress: Math.round(20 * count / maxUpgrades),
    repair: canUpgrade(h),
    status: count === maxUpgrades ? 'Fully restored' : balance ? amount(balance) : 'Headquarters',
  };
}

function bayPanel(h:Headquarters,id:Bay,record:FieldRecord) {
  const {name,supply,mark,slot,noun}=facilities[id],level=h.levels[id],cost=COSTS[level],balance=parts(h);
  const issue=equipped(h,record);
  const options=CORE_DIVISION_IDS.map(division=>RIG_CATALOG[division].abilities[slot]);
  const found=options.filter(key=>record.taken.includes(key));
  const recall=`${found.length?'Recall a discovered '+noun+' Core.':'Draft your first '+noun+' Core to unlock it.'} Start with it alongside your starting pick for ${ARMOR_TRADE} less armor.`;
  const spend=cost?`<button class="primary hq-repair" data-level="${level}" id="hq-repair" ${balance<cost?'disabled':''}>
    ${level?'Upgrade':restored(h)?'Restore':'Restore & equip'} <span>${partMark}${amount(cost)}</span></button>`:'';
  return `<span class="hq-kicker">${['Sealed','Online','Fully restored'][level]} · ${level} / 2</span>
    <h3>${name}</h3><p class="hq-story">${stories[id][level]}</p>
    <div class="hq-offer">
      ${level?`<button id="hq-${id}-supply" data-issue="${supply}" aria-pressed="${issue===supply}">${icon(mark)}${launchName(supply)}<small>${issue===supply?'Equipped':'Equip'}</small></button>`:
        `<div class="hq-promise">${icon(mark)}<span><small>Restoration unlocks</small><b>${launchName(supply)} at launch</b></span></div>`}
      ${level===0?spend:''}
    </div>
    <div class="hq-recall"><h4>${level<2?icon('lock'):''}${noun} recall <small>${found.length} / ${options.length} found</small></h4>
    <p>${level===0?'Upgrade for '+COSTS[1]+' parts after repair. ':''}${recall}</p>
    ${level===2?`<div class="hq-cores">${options.map(key=>{
      const core=ABILITY_CATALOG[key],known=found.includes(key);
      const source=DIVISIONS[core.rig],hint=known?core.summary:'Find in '+source.short+' Caches';
      return `<button id="hq-core-${key}" data-issue="${key}" aria-pressed="${issue===key}" ${known?'':'disabled'}
        title="${escapeHtml(hint)}" aria-description="${escapeHtml(hint)}" style="--division:${source.color}">
        ${icon(known?key:'lock')}<span>${core.name}<small>${issue===key?'Equipped':known?source.short:source.short+' Caches'}</small></span></button>`;
    }).join('')}</div>`:level===1?spend:''}</div>
    ${cost&&balance<cost?`<p class="hq-help">Need ${amount(cost-balance)} more. Earn 1 per return, 1 for a discovery and 1 every two sectors or three Infinite levels. Victory adds 2.</p>`:''}`;
}

function archivePanel(h:Headquarters,id:Archive,items:Exhibit[],item?:Exhibit,study?:SpecimenView) {
  const archive=archives[id],index=item?items.indexOf(item):-1;
  if(!item)return `<span class="hq-kicker">Archive offline</span><h3>${archive.name}</h3><p>${archive.hint}</p>`;
  const pinned=h.displays[id]===item.id;
  const portrait=id==='specimens'
    ?`<button id="hq-inspect" class="hq-study" aria-label="Inspect ${escapeHtml(item.name)} in 3D">${item.image}<b>${icon('target')} Inspect in 3D</b></button>`
    :`<div class="hq-study">${item.image}</div>`;
  return `<div class="hq-pager"><span class="hq-kicker">${archive.name}</span>
    <button id="hq-prev" aria-label="Previous entry" ${items.length===1?'disabled':''}>${icon('arrow')}</button>
    <b>${index+1} / ${items.length}</b>
    <button id="hq-next" aria-label="Next entry" ${items.length===1?'disabled':''}>${icon('arrow')}</button></div>
    <h3>${escapeHtml(item.name)}</h3><strong>${escapeHtml(item.caption)}</strong>
    ${study?'':portrait}<p class="hq-transcript" id="hq-transcript">${escapeHtml(item.body)}</p>
    ${id==='voices'?playRecording(item.id):''}
    ${study?specimenShelf(study,items):''}
    <button class="secondary" id="hq-display" aria-pressed="${pinned}">${pinned?'Show latest instead':'Keep on display'} ${icon(pinned?'check':'save')}</button>
    ${item.bay?`<button class="secondary" id="hq-visit">Visit the ${facilities[item.bay].name} ${icon('arrow')}</button>`:''}
    ${item.pin?`<button class="secondary" id="hq-repeat" data-recipe-next data-recipe-pin="${item.pin}" data-repeat>Repeat next expedition</button>`:''}
    <p class="hq-help">${archiveGoal(id,items.length)}</p>`;
}

export class HeadquartersScreen {
  open=false;
  fieldUnsaved=false;
  private get warning(){
    return this.store.warning||(this.fieldUnsaved?'Field Record unavailable. New blueprints last only in this tab.':'');
  }
  receipt?:Receipt;
  private section:Section='armory';
  private gun:WeaponId='rifle';
  private perk:Perk='weld';
  private selected:Bay|Archive='forge';
  private inspecting?:string;
  study?:SpecimenView;
  private entries:Exhibit[]=[];
  private entry?:Exhibit;
  private message='';
  constructor(readonly store:HeadquartersStore){}
  show() {
    this.open=true;
    this.study=undefined;
    const h=this.store.data;
    const newGun=this.receipt&&blueprints(this.receipt).reverse().find(id=>!h.unlocked.includes(id));
    const weapon=readyWeapon(h), perk=readyPerk(h), bay=readyBay(h);
    this.section=newGun||weapon?'armory':perk?'perks':bay?'bays':'armory';
    this.gun=newGun??weapon??h.weapon??'rifle';
    this.perk=perk??'weld';
    this.selected=bay??BAYS.find(id=>h.levels[id]<2)??issuingBay(h.issue)??'forge';
    this.inspecting=undefined;
    this.message='';
  }
  // Project the same award the debrief would pay. Nothing is banked until
  // the expedition ends, so revisiting a saved Cache cannot farm parts.
  returnPreview(trip:ReturnTrip) {
    const receipt=settle(this.store.data,trip)?.receipt;
    if(!receipt)return '';
    const plans=blueprints(receipt).find(id=>CLEAR_TARGET[id]===trip.clears);
    return [receipt.parts?'+'+amount(receipt.parts)+' on return':'',plans?SPECIALIZATIONS[plans].name+' plans':''].filter(Boolean).join(' · ');
  }
  debrief() {
    const h=this.store.data,summary=this.receipt&&returnLine(this.receipt);
    return `<button class="hq-return" id="headquarters">${partMark}<b>Headquarters</b><span>${summary||recordLabel(h)}</span>
      <strong>${canUpgrade(h)?'Upgrade ready':'Visit Berth 13'} ${icon('arrow')}</strong></button>
      ${this.warning?`<p class="save-note" role="status">${this.warning}</p>`:''}`;
  }
  render(record:FieldRecord,canContinue:boolean,planning:boolean,checkpointWarning:string) {
    const h=this.store.data, exhibits=collections(h,record),issue=equipped(h,record);
    const current=(id:Archive)=>exhibits[id].find(item=>item.id===h.displays[id])??exhibits[id].at(-1);
    const bay=isBay(this.selected)?this.selected:null;
    const key=this.selected as Archive;
    this.entries=bay?[]:exhibits[key];
    this.entry=bay?undefined:this.entries.find(item=>item.id===this.inspecting)??current(key);
    let stage='';
    if(this.study){
      const creature=CREATURES.find(id=>id===this.entry?.id);
      if(!creature||this.section!=='bays'||key!=='specimens'||!this.entry)this.study=undefined;
      else{
        selectStudy(this.study,creature);
        stage=specimenStage(this.study,this.entry,this.entries.indexOf(this.entry)+1);
      }
    }
    const monitor=(id:Archive)=>{
      const item=current(id);
      return `<button class="hq-monitor" id="hq-${id}" data-terminal="${id}" aria-pressed="${id===this.selected}">
        ${item?.image??icon(archives[id].mark)}<span>${archives[id].name} · ${exhibits[id].length}</span>
        <b>${item?escapeHtml(item.name):'No signal'}</b></button>`;
    };
    const rack=this.section==='armory'?weaponRack(h,this.gun):this.section==='perks'?perkRack(h,this.perk):null;
    const ready={armory:readyWeapon(h),perks:readyPerk(h),bays:readyBay(h)};
    const next=ARMORY.find(id=>CLEAR_TARGET[id]>h.deepest);
    const goal=next?`Clear sector ${CLEAR_TARGET[next]} to recover the ${SPECIALIZATIONS[next].name} plans.`:'All weapon plans recovered.';
    const help=this.study
      ? this.study.pose==='attack'||this.study.pose==='melee'
        ? 'Drag to turn. Scroll to zoom. Select a gold mark to freeze the attack.'
        : 'Drag or use arrow keys to turn. Scroll to zoom.'
      :this.section==='bays'?'Choose one support option. Select a monitor to browse the archives.':
      this.section==='perks'?'Fight and score a kill to earn parts. Perks apply to new expeditions only.':
      h.recent.length?`Best clear · ${h.deepest} / 20 &nbsp; · &nbsp; ${goal}`:'Your first return earns at least two parts. '+goal;
    const room=`<div class="hq-room" aria-label="Berth 13 bays and archive monitors">${BAYS.map((id,index)=>{
            const level=h.levels[id],cost=COSTS[level];
            return `<div class="hq-bay" style="background-image:url('${import.meta.env.BASE_URL}assets/ui/berth13/deck-${level}.webp');background-position:${50*index}% center">
              <button id="hq-${id}" data-terminal="${id}" aria-pressed="${id===this.selected}" aria-label="${facilities[id].name}, ${level} of 2 repairs">
              <span>${facilities[id].name}<i data-on="${level>0}"></i><i data-on="${level>1}"></i></span>
              ${cost<=parts(h)?`<small>${partMark} ${cost}</small>`:''}</button>
              ${monitor(ARCHIVES[index])}</div>`;
          }).join('')}</div>`;
    return `<main class="hq">
      <header><div><span class="hq-kicker">Headquarters</span><h2>Berth 13</h2></div>
        <nav class="hq-nav" aria-label="Headquarters stations">${sections.map(([key,name,mark])=>
          `<button id="hq-${key}" data-section="${key}" aria-pressed="${this.section===key}">${icon(mark)}${name}
            ${ready[key]?'<i aria-label="Upgrade ready"></i>':''}</button>`).join('')}</nav>
        <div class="hq-balance">${partMark}<div><b>${amount(parts(h))}</b><small>${upgrades(h)} / ${maxUpgrades} upgrades</small></div></div></header>
      <div class="hq-middle">
        <div class="hq-stage">
          ${stage||(rack?.stage??room)}
          <div class="hq-feedback" role="status">${this.warning||escapeHtml(checkpointWarning)||this.message||help}</div>
        </div>
        <section class="hq-aside" aria-live="polite">${rack?.panel??(bay?bayPanel(h,bay,record):archivePanel(h,key,this.entries,this.entry,this.study))}</section>
      </div>
      <footer>${this.study?'<button class="quiet" id="hq-leave-study"><kbd>Esc</kbd> Service bays</button>':'<button class="quiet" id="hq-back"><kbd>Esc</kbd> Back</button>'}
        <div><small>Next expedition</small><b>${outfitLabel(h)} · ${launchName(issue)}</b></div>
        ${issue&&!this.study&&this.section==='bays'?'<button class="quiet" id="hq-clear">Remove support</button>':''}
        ${canContinue&&!planning?'<button id="continue" class="secondary" title="Resume with the original loadout">Continue saved run</button>':''}
        <button id="hq-play" class="primary">${planning?'Return to launch':'New expedition'} ${icon('arrow')}</button></footer>
    </main>`;
  }
  bind(root:HTMLElement,record:FieldRecord,update:(focus:string,cue:UiCue,repair?:boolean)=>void) {
    const show=(focus:string,cue:UiCue='select')=>{this.message='';update(focus,cue);};
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-section],[data-gun],[data-perk]'))button.onclick=()=>{
      if(button.dataset.section){
        this.study=undefined;
        this.section=button.dataset.section as Section;
      }
      if(button.dataset.gun)this.gun=button.dataset.gun as WeaponId;
      if(button.dataset.perk)this.perk=button.dataset.perk as Perk;
      show(button.id,button.dataset.section?'tab':'select');
    };
    const inspect=root.querySelector<HTMLButtonElement>('#hq-inspect');
    if(inspect)inspect.onclick=()=>{
      const creature=CREATURES.find(id=>id===this.entry?.id);
      if(!creature)return;
      this.study=newStudy(creature);
      this.inspecting=creature;
      show('hq-model');
    };
    if(this.study){
      bindStudy(root,this.study,(id,focus)=>{this.inspecting=id;show(focus);},show);
      root.querySelector<HTMLButtonElement>('#hq-leave-study')!.onclick=()=>{
        this.study=undefined;
        show('hq-inspect');
      };
    }
    const specialize=root.querySelector<HTMLButtonElement>('#hq-specialize');
    if(specialize)specialize.onclick=()=>{
      const buy=specialize.dataset.buy==='true', focus='hq-gun-'+this.gun;
      if(!this.store.specialize(this.gun,buy))return show(focus,'denied');
      const equipped=this.store.data.weapon;
      this.message=equipped?`${SPECIALIZATIONS[equipped].name} ${buy?'unlocked and ':''}equipped for new expeditions.`:'Stock rifle equipped. Your specializations stay unlocked.';
      update(focus,buy?'purchase':equipped?'rig-equip':'back',buy);
    };
    const train=root.querySelector<HTMLButtonElement>('#hq-train');
    if(train)train.onclick=()=>{
      const focus='hq-perk-'+this.perk;
      if(!this.store.train(this.perk,Number(train.dataset.rank)))return show(focus,'denied');
      this.message=`${PERKS[this.perk].name} · Rank ${this.store.data.ranks[this.perk]} installed for new expeditions.`;
      update(focus,'boon-acquired',true);
    };
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-terminal]'))button.onclick=()=>{
      this.selected=button.dataset.terminal as Bay|Archive;
      this.inspecting=undefined;
      show(button.id);
    };
    const visit=root.querySelector<HTMLButtonElement>('#hq-visit');
    if(visit)visit.onclick=()=>{
      if(!this.entry?.bay)return;
      const {bay,id}=this.entry;
      this.selected=bay;
      show(this.store.data.levels[bay]===2?'hq-core-'+id:'hq-'+bay,'tab');
    };
    const repair=root.querySelector<HTMLButtonElement>('#hq-repair');
    if(repair)repair.onclick=()=>{
      const bay=this.selected;
      if(!isBay(bay)||!this.store.repair(bay,Number(repair.dataset.level)))return show('hq-'+bay,'denied');
      const h=this.store.data,level=h.levels[bay],facility=facilities[bay];
      this.message=level===1?`${facility.name} online · ${launchName(facility.supply)} ${restored(h)===1?'equipped':'available'}`:
        `${facility.name} restored · ${facility.noun} recall unlocked`;
      update('hq-'+bay+'-supply',level===1?'slot-click':'slot-capstone',true);
    };
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-issue],#hq-clear'))button.onclick=()=>{
      const id=button.dataset.issue;
      if(id!==undefined&&!isLaunch(id))return;
      this.store.equip(id||null,record);
      if(this.store.data.issue!==(id||null))return show('hq-'+this.selected,'denied');
      this.message=id?'Equipped for new expeditions · '+launchName(id):'Support removed from new expeditions.';
      update(id?button.id:'hq-'+this.selected,id?'rig-equip':'back');
    };
    for(const button of root.querySelectorAll<HTMLButtonElement>('#hq-prev,#hq-next,#hq-display'))button.onclick=()=>{
      if(!this.entry||isBay(this.selected))return;
      const i=this.entries.indexOf(this.entry),n=this.entries.length;
      if(button.id==='hq-display'){
        this.store.display(this.selected,this.entry.id);
        if(!this.study)this.inspecting=undefined;
      }else this.inspecting=this.entries[(i+n+(button.id==='hq-prev'?-1:1))%n].id;
      show(button.id,button.id==='hq-display'?'toggle':'tab');
    };
  }
}
