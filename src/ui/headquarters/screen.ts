import {ABILITY_CATALOG,RIG_CATALOG} from '../../game/abilities/catalog';
import {CORE_DIVISION_IDS,DIVISIONS} from '../../game/roguelike/divisions';
import {ARMOR_TRADE,isLaunch} from '../../game/roguelike/launch';
import type {FieldRecord} from '../fieldRecord';
import {icon} from '../icons';
import {escapeHtml} from '../screens/initialTemplates';
import {ARCHIVES,BAYS,COSTS,HeadquartersStore,equipped,facilities,issuingBay,launchName,parts,restored,
  type Archive,type Bay,type Headquarters,type Receipt} from './progress';
import {archives,archiveGoal,collections,newTapes,type Exhibit} from './archives';
import '../styles/headquarters.css';

const stories={
  forge:['The press is cold. Its die still bears the imprint of a shoulder plate.','A fresh plate drops into the tray. Under the die, the apprentices left their initials.','Two arms move in time. The press can build a thruster from a field scan.'],
  relay:['The long-range dish is gone. One local circuit still reaches the supply office.','A map of New Earth resolves through the noise. Supply has accepted your call sign.','The inner rings hold steady. The relay can copy an Overdrive pattern into the suit.'],
  garden:['The irrigation pipes are dry. A seed envelope is wedged behind the pump.','The first leaves open under the lamps. Medicinal cuttings go into the field kits.','The first pears are ripe. The canopy feeds enough power back to print a Power Core.'],
};
const partMark='<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M8 3H24L31 16 24 29H8L1 16ZM11 9 7 16 11 23H21L25 16 21 9ZM13 12H19L21 16 19 20H13L11 16Z"/></svg>';
const amount=(n:number)=>`${n} part${n===1?'':'s'}`;
const ready=(h:Headquarters)=>BAYS.find(id=>COSTS[h.levels[id]]<=parts(h));
const isBay=(id:string):id is Bay=>BAYS.some(b=>b===id);
const recordLabel=(h:Headquarters)=>restored(h)===6?'Fully restored':`${amount(parts(h))}${ready(h)?' · Repair ready':''}`;
const returnLine=(r:Receipt)=>{
  const tapes=newTapes(r.previousDepth,r.depth);
  return [r.parts?'+'+amount(r.parts):'',r.specimens?`${r.specimens} new scan${r.specimens>1?'s':''}`:'',
    r.tech?`${r.tech} blueprint${r.tech>1?'s':''}`:'',tapes?`${tapes} recording${tapes>1?'s':''}`:''].filter(Boolean).join(' · ');
};

export function headquartersStatus(h:Headquarters) {
  const balance=parts(h), repairs=restored(h);
  return {
    progress: Math.round(20 * repairs / 6),
    repair: !!ready(h),
    status: repairs === 6 ? 'Fully restored' : balance ? amount(balance) : 'Headquarters',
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
    ${cost&&balance<cost?`<p class="hq-help">Need ${amount(cost-balance)} more. Earn 1 per return, 1 for a discovery and 1 every four sectors or three Infinite levels. Victory adds 2.</p>`:''}`;
}

function archivePanel(h:Headquarters,id:Archive,items:Exhibit[],item?:Exhibit) {
  const archive=archives[id],index=item?items.indexOf(item):-1;
  if(!item)return `<span class="hq-kicker">Archive offline</span><h3>${archive.name}</h3><p>${archive.hint}</p>`;
  const pinned=h.displays[id]===item.id;
  return `<div class="hq-pager"><span class="hq-kicker">${archive.name}</span>
    <button id="hq-prev" aria-label="Previous entry" ${items.length===1?'disabled':''}>${icon('arrow')}</button>
    <b>${index+1} / ${items.length}</b>
    <button id="hq-next" aria-label="Next entry" ${items.length===1?'disabled':''}>${icon('arrow')}</button></div>
    <h3>${escapeHtml(item.name)}</h3><strong>${escapeHtml(item.caption)}</strong>
    <div class="hq-study">${item.image}</div><p class="hq-transcript">${escapeHtml(item.body)}</p>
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
  private selected:Bay|Archive='forge';
  private inspecting?:string;
  private entries:Exhibit[]=[];
  private entry?:Exhibit;
  private message='';
  constructor(readonly store:HeadquartersStore){}
  show() {
    this.open=true;
    const h=this.store.data;
    this.selected=ready(h)??BAYS.find(id=>h.levels[id]<2)??issuingBay(h.issue)??'forge';
    this.inspecting=undefined;
    this.message='';
  }
  debrief() {
    const h=this.store.data,summary=this.receipt&&returnLine(this.receipt);
    return `<button class="hq-return" id="headquarters">${partMark}<b>Headquarters</b><span>${summary||recordLabel(h)}</span>
      <strong>${ready(h)?'Repair ready':'Visit Berth 13'} ${icon('arrow')}</strong></button>
      ${this.warning?`<p class="save-note" role="status">${this.warning}</p>`:''}`;
  }
  render(record:FieldRecord,canContinue:boolean,planning:boolean,checkpointWarning:string) {
    const h=this.store.data, exhibits=collections(h,record),issue=equipped(h,record);
    const current=(id:Archive)=>exhibits[id].find(item=>item.id===h.displays[id])??exhibits[id].at(-1);
    const bay=isBay(this.selected)?this.selected:null;
    const key=this.selected as Archive;
    this.entries=bay?[]:exhibits[key];
    this.entry=bay?undefined:this.entries.find(item=>item.id===this.inspecting)??current(key);
    const monitor=(id:Archive)=>{
      const item=current(id);
      return `<button class="hq-monitor" id="hq-${id}" data-terminal="${id}" aria-pressed="${id===this.selected}">
        ${item?.image??icon(archives[id].mark)}<span>${archives[id].name} · ${exhibits[id].length}</span>
        <b>${item?escapeHtml(item.name):'No signal'}</b></button>`;
    };
    return `<main class="hq">
      <header><div><span class="hq-kicker">New Earth &nbsp; / &nbsp; Headquarters</span><h2>Berth 13</h2></div>
        <p>Rebuild the ship’s service bay from field records. Choose one support option for new expeditions.</p>
        <div class="hq-balance">${partMark}<div><b>${amount(parts(h))}</b><small>${restored(h)} / 6 repairs</small></div></div></header>
      <div class="hq-middle">
        <div class="hq-stage">
          <div class="hq-room" aria-label="Berth 13 bays and archive monitors">${BAYS.map((id,index)=>{
            const level=h.levels[id],cost=COSTS[level];
            return `<div class="hq-bay" style="background-image:url('${import.meta.env.BASE_URL}assets/ui/berth13/deck-${level}.webp');background-position:${50*index}% center">
              <button id="hq-${id}" data-terminal="${id}" aria-pressed="${id===this.selected}" aria-label="${facilities[id].name}, ${level} of 2 repairs">
              <span>${facilities[id].name}<i data-on="${level>0}"></i><i data-on="${level>1}"></i></span>
              ${cost<=parts(h)?`<small>${partMark} ${cost}</small>`:''}</button>
              ${monitor(ARCHIVES[index])}</div>`;
          }).join('')}</div>
          <div class="hq-feedback" role="status">${this.warning||escapeHtml(checkpointWarning)||this.message||
            (this.receipt&&returnLine(this.receipt)?'Last return &nbsp; / &nbsp; '+returnLine(this.receipt):
            h.recent.length?'Select a monitor to inspect or change its display.':h.earned?'Your Field Record supplied the first parts.':'Finish a run in either mode to fund your first repair.')}</div>
        </div>
        <section class="hq-aside" aria-live="polite">${bay?bayPanel(h,bay,record):archivePanel(h,key,this.entries,this.entry)}</section>
      </div>
      <footer><button class="quiet" id="hq-back"><kbd>Esc</kbd> Back</button>
        <div><small>Next expedition</small><b>${launchName(issue)}</b></div>
        ${issue?'<button class="quiet" id="hq-clear">Unequip</button>':''}
        ${canContinue&&!planning?'<button id="continue" class="secondary" title="Resume with the original loadout">Continue saved run</button>':''}
        <button id="hq-play" class="primary">${planning?'Return to launch':'New expedition'} ${icon('arrow')}</button></footer>
    </main>`;
  }
  bind(root:HTMLElement,record:FieldRecord,update:(focus:string,repair?:boolean)=>void) {
    const show=(focus:string)=>{this.message='';update(focus);};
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
      show(this.store.data.levels[bay]===2?'hq-core-'+id:'hq-'+bay);
    };
    const repair=root.querySelector<HTMLButtonElement>('#hq-repair');
    if(repair)repair.onclick=()=>{
      const bay=this.selected;
      if(!isBay(bay)||!this.store.repair(bay,Number(repair.dataset.level)))return show('hq-'+bay);
      const h=this.store.data,level=h.levels[bay],facility=facilities[bay];
      this.message=level===1?`${facility.name} online · ${launchName(facility.supply)} ${restored(h)===1?'equipped':'available'}`:
        `${facility.name} restored · ${facility.noun} recall unlocked`;
      update('hq-'+bay+'-supply',true);
    };
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-issue],#hq-clear'))button.onclick=()=>{
      const id=button.dataset.issue;
      if(id!==undefined&&!isLaunch(id))return;
      this.store.equip(id||null,record);
      this.message=id?'Equipped for new expeditions · '+launchName(id):'Support removed from new expeditions.';
      update(id?button.id:'hq-'+this.selected);
    };
    for(const button of root.querySelectorAll<HTMLButtonElement>('#hq-prev,#hq-next,#hq-display'))button.onclick=()=>{
      if(!this.entry||isBay(this.selected))return;
      const i=this.entries.indexOf(this.entry),n=this.entries.length;
      if(button.id==='hq-display'){
        this.store.display(this.selected,this.entry.id);
        this.inspecting=undefined;
      }else this.inspecting=this.entries[(i+n+(button.id==='hq-prev'?-1:1))%n].id;
      show(button.id);
    };
  }
}
