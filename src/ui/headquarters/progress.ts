import {BROOD_SPECIES} from '../../game/enemies/species';
import {SPECIALIZATIONS} from '../../game/combat/specializations';
import type {WeaponId} from '../../game/combat/types';
import {PERKS, PERK_IDS, NO_RANKS, isWeapon, validRanks, type Perk, type Outfit} from '../../game/roguelike/outfit';
import {ABILITY_CATALOG, ABILITY_KEYS} from '../../game/abilities/catalog';
import type {RunStatsSnapshot} from '../../game/abilities/RunStats';
import {ARMOR_TRADE, isLaunch, isRecall, SUPPLIES, type Launch, type Supply} from '../../game/roguelike/launch';
import type {FieldRecord} from '../fieldRecord';

export const HQ_KEY = 'containment.headquarters.v1';
export const BAYS = ['forge','relay','garden'] as const;
export type Bay = typeof BAYS[number];
export const facilities = {
  forge:  {name:'Foundry', supply:'plating', slot:'dash', noun:'Dash', mark:'armor'},
  relay:  {name:'Relay', supply:'advance', slot:'overdrive', noun:'Overdrive', mark:'credits'},
  garden: {name:'Nursery', supply:'medicine', slot:'power', noun:'Power', mark:'medkit'},
} as const;
const supplyNames:Record<Supply,string> = {
  plating:`+${SUPPLIES.plating} armor`, advance:`+${SUPPLIES.advance} credits`, medicine:`+${SUPPLIES.medicine} medkit`,
};
export function launchName(id?:Launch|null) {
  if(!id) return 'No support';
  if(!isRecall(id))return supplyNames[id];
  const core=ABILITY_CATALOG[id];
  return `${core.name} (${ABILITY_KEYS[core.slot]}) · −${ARMOR_TRADE} armor`;
}
export const CREATURES = ['crawler','spitter','brute','stalker','carrier',...BROOD_SPECIES,'warden','matron'] as const;
export type Creature = typeof CREATURES[number];
export const ARCHIVES = ['specimens','technology','voices'] as const;
export type Archive = typeof ARCHIVES[number];
export type Headquarters = Outfit & {
  version:2;
  unlocked:WeaponId[];
  earned:number;
  levels:Record<Bay,number>;
  issue:Launch|null;
  kills:Partial<Record<Creature,number>>;
  deepest:number;
  infiniteBest:number;
  displays:Partial<Record<Archive,string>>;
  recent:string[];
};
export const COSTS = [2,6] as const;
export const ARMORY:readonly WeaponId[] = ['rifle','pistol','shotgun','plasma','rocket'];
export const CLEAR_TARGET:Record<WeaponId,number> = {rifle:0,pistol:0,shotgun:2,plasma:4,rocket:6};
const sum=(values:readonly number[])=>values.reduce((a,b)=>a+b,0);
const bayBudget = BAYS.length*sum(COSTS);
const total = bayBudget + sum(ARMORY.map(id=>SPECIALIZATIONS[id].cost)) + sum(PERK_IDS.map(id=>sum(PERKS[id].costs)));
const spent = (h:Headquarters) => sum(BAYS.map(id=>sum(COSTS.slice(0,h.levels[id])))) +
  sum(h.unlocked.map(id=>SPECIALIZATIONS[id].cost)) + sum(PERK_IDS.map(id=>sum(PERKS[id].costs.slice(0,h.ranks[id]))));
export const parts = (h:Headquarters) => h.earned-spent(h);
export const rankCount = (h:Outfit) => sum(Object.values(h.ranks));
export const upgrades = (h:Headquarters) => restored(h)+rankCount(h)+h.unlocked.length;
export const maxUpgrades = BAYS.length*COSTS.length + ARMORY.length + sum(PERK_IDS.map(id=>PERKS[id].costs.length));
export const readyWeapon = (h:Headquarters) => ARMORY.find(id=>!h.unlocked.includes(id)&&h.deepest>=CLEAR_TARGET[id]&&parts(h)>=SPECIALIZATIONS[id].cost);
export const readyPerk = (h:Headquarters) => PERK_IDS.find(id=>PERKS[id].costs[h.ranks[id]]<=parts(h));
export const readyBay = (h:Headquarters) => BAYS.find(id=>COSTS[h.levels[id]]<=parts(h));
export const canUpgrade = (h:Headquarters) => !!(readyWeapon(h)||readyPerk(h)||readyBay(h));
export const restored = (h:Headquarters) => BAYS.reduce((n,id)=>n+h.levels[id],0);
export const issuingBay = (id:Launch|null) => BAYS.find(bay=>isRecall(id)
  ? facilities[bay].slot===ABILITY_CATALOG[id].slot : facilities[bay].supply===id);
function installed(h:Headquarters,id:Launch) {
  const bay=issuingBay(id);
  return bay!==undefined&&h.levels[bay]>=(isRecall(id)?2:1);
}
const available = (h:Headquarters,record:FieldRecord,id:Launch) =>
  installed(h,id)&&(!isRecall(id)||record.taken.includes(id));
export const equipped = (h:Headquarters,record:FieldRecord) => h.issue && available(h,record,h.issue) ? h.issue : undefined;

// Older records know the furthest sector entered, not kill counts or which
// ending a legacy victory reached. Never infer a sacrifice from a Queen save.
function fromField(record:FieldRecord):Headquarters {
  const deepest=record.bestSector>12?Math.min(19,record.bestSector-1):0;
  return {version:2,ranks:NO_RANKS,weapon:null,unlocked:[],earned:Math.min(12,record.runs*2+Math.floor(record.bestSector/4)+record.wins*2),
    levels:{forge:0,relay:0,garden:0},issue:null,kills:{},deepest,infiniteBest:0,displays:{},recent:[]};
}

const count=(n:unknown,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=max;
const dictionary=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const token=(v:unknown)=>typeof v==='string'&&/^[a-z0-9:-]{1,64}$/i.test(v);
// Keep the storage key so the upgrade and the first new purchase can share
// one atomic write. Reject malformed old saves before adding any defaults.
function migrate(v:unknown):unknown {
  if(dictionary(v)&&v.version===1&&Object.keys(v).length===9&&count(v.earned,bayBudget)){
    return {...v,version:2,ranks:NO_RANKS,weapon:null,unlocked:[]};
  }
  return v;
}
function valid(v:unknown):v is Headquarters {
  if(!dictionary(v)||v.version!==2||Object.keys(v).length!==12||!count(v.earned,total)||
    !validRanks(v.ranks)||!Array.isArray(v.unlocked)||v.unlocked.length>ARMORY.length||
    new Set(v.unlocked).size!==v.unlocked.length||!v.unlocked.every(isWeapon)||
    !(v.weapon===null||isWeapon(v.weapon)&&v.unlocked.includes(v.weapon))||
    !count(v.deepest,20)||!count(v.infiniteBest,1_000_000)||!dictionary(v.levels)||
    Object.keys(v.levels).length!==BAYS.length||!BAYS.every(id=>count((v.levels as Record<string,unknown>)[id],2))||
    !dictionary(v.kills)||!Object.entries(v.kills).every(([key,n])=>CREATURES.some(id=>id===key)&&count(n,1e9))||
    !(v.issue===null||isLaunch(v.issue))||!dictionary(v.displays)||
    !Object.entries(v.displays).every(([key,id])=>ARCHIVES.some(k=>k===key)&&token(id))||
    !Array.isArray(v.recent)||v.recent.length>32||!v.recent.every(id=>typeof id==='string'&&id.length>0&&id.length<=64)||
    new Set(v.recent).size!==v.recent.length)return false;
  const h=v as Headquarters;
  if(parts(h)<0||h.unlocked.some(id=>CLEAR_TARGET[id]>h.deepest))return false;
  return !h.issue||installed(h,h.issue);
}

export type ReturnTrip = {
  id:string; fought:boolean; kills:RunStatsSnapshot['kills']['byFamily']; guardians:Creature[];
  clears:number; story:boolean; won:boolean; level?:number; newTech:number; firstExpedition:boolean;
};
export type Receipt = {parts:number; specimens:number; tech:number; previousDepth:number; depth:number};
export function settle(h:Headquarters,trip:ReturnTrip) {
  const {id,level,clears,won}=trip;
  if(h.recent.includes(id))return;
  const kills={...h.kills};
  let specimens=0;
  for(const key of CREATURES) {
    // Guardians already count under their base family. Their portraits
    // are separate clear trophies, never added to the game's kill total.
    const n=key==='warden'||key==='matron'?trip.guardians.filter(t=>t===key).length:trip.kills[key];
    if(!n)continue;
    if(!kills[key])specimens++;
    kills[key]=Math.min(1e9,(kills[key]??0)+n);
  }
  const deepest=trip.story?Math.max(h.deepest,clears):h.deepest;
  const infiniteBest=Math.min(1_000_000,Math.max(h.infiniteBest,level??0));
  const discovery=!!(specimens||trip.newTech||deepest>h.deepest||infiniteBest>h.infiniteBest);
  const distance=level===undefined?Math.floor(clears/2):Math.min(5,Math.floor((level-1)/3));
  // Always file discoveries and the return ID, even when the opening pick earns no parts.
  const first=!h.recent.length;
  const eligible=first||trip.fought||clears>0||won;
  const award=eligible?Math.min(total-h.earned,1+Number(first||discovery)+distance+(won?2:0)):0;
  const receipt:Receipt={parts:award,specimens,tech:trip.newTech,previousDepth:trip.firstExpedition?-1:h.deepest,depth:deepest};
  return {next:{...h,earned:h.earned+award,kills,deepest,infiniteBest,recent:[id,...h.recent.slice(0,31)]},receipt};
}

/** One bounded write for the entire return or purchase. Spend is derived
 * from the installed gear and bays. No checkpoint is read, advanced or removed here. */
export class HeadquartersStore {
  data:Headquarters;
  warning='';
  private dirty=false;
  private unreadable=false;
  constructor(private storage:Storage|null,record:FieldRecord) {
    this.data=fromField(record);
    this.refresh();
  }
  refresh(reset?:FieldRecord) {
    if(this.dirty&&!reset)return;
    try {
      if(!this.storage)throw Error();
      const raw=this.storage.getItem(HQ_KEY);
      if(raw===null){
        if(reset)this.data=fromField(reset);
      }else{
        const saved:unknown=raw.length<=8192?migrate(JSON.parse(raw)):null;
        if(!valid(saved))throw Error();
        this.data=saved;
      }
      this.warning='';
      this.unreadable=this.dirty=false;
    } catch {
      this.unreadable=true;
      this.warning='Headquarters storage unavailable. Changes last only in this tab.';
    }
  }
  private commit(next:Headquarters) {
    this.data=next;
    this.dirty=true;
    if(this.unreadable)return;
    try {
      this.storage!.setItem(HQ_KEY,JSON.stringify(next));
      this.dirty=false;
      this.warning='';
    }catch{this.warning='Could not save headquarters. Changes last only in this tab.';}
  }
  finish(trip:ReturnTrip) {
    this.refresh();
    const result=settle(this.data,trip);
    if(result)this.commit(result.next);
    return result?.receipt;
  }
  specialize(id:WeaponId, purchase:boolean) {
    this.refresh();
    const h=this.data;
    if(!isWeapon(id)||h.deepest<CLEAR_TARGET[id])return false;
    const owned=h.unlocked.includes(id);
    // Never charge an equip action, even if another tab replaced the save.
    if(purchase===owned||!owned&&parts(h)<SPECIALIZATIONS[id].cost)return false;
    this.commit({...h,unlocked:owned?h.unlocked:[...h.unlocked,id],weapon:h.weapon===id?null:id});
    return true;
  }
  train(id:Perk,shownRank:number) {
    this.refresh();
    const h=this.data,rank=h.ranks[id];
    if(rank!==shownRank||rank>=PERKS[id].costs.length||parts(h)<PERKS[id].costs[rank])return false;
    this.commit({...h,ranks:{...h.ranks,[id]:rank+1}});
    return true;
  }
  repair(id:Bay,shownLevel:number) {
    this.refresh();
    const h=this.data,level=h.levels[id];
    if(shownLevel!==level||level>=COSTS.length||parts(h)<COSTS[level])return false;
    this.commit({...h,levels:{...h.levels,[id]:level+1},issue:restored(h)?h.issue:facilities[id].supply});
    return true;
  }
  equip(issue:Launch|null,record:FieldRecord) {
    this.refresh();
    if(issue&&!available(this.data,record,issue))return;
    this.commit({...this.data,issue});
  }
  display(key:Archive,id:string) {
    this.refresh();
    const displays={...this.data.displays};
    if(displays[key]===id)delete displays[key];
    else displays[key]=id;
    this.commit({...this.data,displays});
  }
}
