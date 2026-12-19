import type {BuildState} from '../../game/roguelike/types';
import {evolutions} from '../../game/roguelike/evolutions';
import {ABILITY_CATALOG} from '../../game/abilities/catalog';
import {
  logisticsCardCount,boonMeta,isLiveBoon,kitOf,isNeutralAbility,ownedWeaponCore,CORE_DIVISION_IDS,DIVISIONS,
  type CoreDivisionId,
} from '../../game/roguelike/divisions';
import {STATIONS,isStationId,stationCard,stationForLink,type StationId} from '../../game/roguelike/stations';

/**
 * r39v: the player's build, read as looks. Presentation only: every field is derived from the
 * saved build and never feeds a hit, a status or a cooldown. Hostile red-orange (#ff5a36) and
 * acid green (#9dff5a) are never used here, so a player effect cannot be mistaken for an enemy's.
 */
export type LookDivision=CoreDivisionId;
export type LookPalette=Readonly<{
  /** Beam body, muzzle flash and light colour. */
  tracer:number;
  /** Small hot centre of the projectile and a thin inner beam. */
  core:number;
  /** Trail particles, impact sparks. */
  spark:number;
  /** Tracer beam width in metres (a weapon's own wider beam wins): Ordnance reads heavy, Thermal thin and hot. */
  beam:number;
  /** How far behind the round the tracer reaches, in sixtieths of a second of travel. */
  tail:number;
  /** Scale of the round itself. */
  head:number;
}>;
export const LOOK_PALETTES:Readonly<Record<LookDivision,LookPalette>>=Object.freeze({
  breacher:Object.freeze({tracer:0xffb454,core:0xfff0cf,spark:0xffc878,beam:0.085,tail:1.7,head:2.0}),
  cryo:Object.freeze({tracer:0x7fd6ff,core:0xf0fdff,spark:0xcdf3ff,beam:0.05,tail:3.2,head:1.6}),
  // Amber leaning yellow with a near-white core, so it never reads as the hostile #ff5a36.
  pyro:Object.freeze({tracer:0xffa63c,core:0xfff7e2,spark:0xffc255,beam:0.04,tail:2.6,head:1.3}),
  arc:Object.freeze({tracer:0xb79cff,core:0xf3eeff,spark:0xd2c2ff,beam:0.05,tail:2.8,head:1.5}),
});
export type WeaponLook=Readonly<{core:LookDivision;trail:LookDivision;/** Two Divisions blend: core colour from one, trail from the other. */blended:boolean}>;
/** What a mote's colour names: a Core Division, a station (its glyph colour) or Logistics (a link's partner only). */
export type MoteColorId=LookDivision|StationId|'logistics';
export type CapstoneMote=Readonly<{key:string;primary:MoteColorId;secondary:MoteColorId;singular:boolean}>;
const hexNumber=(hex:string)=>Number.parseInt(hex.slice(1),16);
/** The mote colour for a Division (its tracer colour), a station (its glyph colour) or Logistics. */
export const moteColor=(id:MoteColorId):number=>id==='logistics'?hexNumber(DIVISIONS.logistics.color):isStationId(id)?hexNumber(STATIONS[id].color):LOOK_PALETTES[id].tracer;
/** Pack and facing shoulders follow the same pair as the dash fusion. */
export type SuitLook=Readonly<{
  pack: LookDivision|null;
  left: number;
  right: number;
  leftCount: number;
  rightCount: number;
  logistics: number;
}>;
// Saturated pigments stay distinct under bright white deck lighting.
const ENAMEL={breacher:0xffbc22,cryo:0x16caff,pyro:0xff641c,arc:0xad64ff};
function suitLook(build:BuildState):SuitLook|null{
  const {counts,leaders:[first,second=first]}=evolutions(build);
  const logistics=logisticsCardCount(build);
  if(!first)return logistics?Object.freeze({
    pack:null, left:0x48e8ca, right:0x48e8ca, leftCount:0, rightCount:0, logistics,
  }):null;
  return Object.freeze({
    pack:first, left:ENAMEL[first], right:ENAMEL[second],
    leftCount:counts[first], rightCount:counts[second], logistics,
  });
}
export type BuildLook=Readonly<{
  suit:SuitLook|null;
  weapon:WeaponLook|null;
  dash:LookDivision|null;
  capstones:readonly CapstoneMote[];
}>;
export const EMPTY_LOOK:BuildLook=Object.freeze({suit:null,weapon:null,dash:null,capstones:Object.freeze([])});
const isCore=(division:string|undefined):division is LookDivision=>!!division&&(CORE_DIVISION_IDS as readonly string[]).includes(division);

/** Most capstone motes a build can show. Low graphics shows LOW_CAPSTONE_MOTES of them. */
export const MAX_CAPSTONE_MOTES=6;
export const LOW_CAPSTONE_MOTES=2;

/**
 * The weapon slot belongs to its Core infusion (always wins the core colour) and to Amplifiers and
 * links of a Division that build on the shot. Without an infusion, the Division with the most cards
 * on the weapon names the look. A held link adds its partner as the trail colour.
 */
export function deriveBuildLook(build:BuildState):BuildLook{
  const score=new Map<LookDivision,number>();
  const add=(division:LookDivision,amount:number)=>score.set(division,(score.get(division)??0)+amount);
  const weaponCore=ownedWeaponCore(build);
  const coreDivision=weaponCore&&isCore(boonMeta(weaponCore).division)?boonMeta(weaponCore).division as LookDivision:undefined;
  if(coreDivision)add(coreDivision,10);
  const capstones:CapstoneMote[]=[],stationMotes:CapstoneMote[]=[];
  // A held station Cross-link (Ice Stitch, Bank Warrant, Pilot Light, Switchyard, Return Round, Cold Crossing) joins the orbit first:
  // its station's glyph colour for the shard and its partner's colour for the companion. They are scarcer than ordinary links.
  for(const id of build.stationCards??[]){
    const card=stationCard(id);
    if(card?.kind!=='station-link')continue;
    const station=stationForLink(card.definition),partner=card.definition.sources.find(source=>source!==station);
    const secondary:MoteColorId=!partner?station:isStationId(partner)||partner==='logistics'||isCore(partner)?partner:station;
    stationMotes.push({key:id,primary:station,secondary,singular:false});
  }
  for(const id of build.mutations){
    if(!isLiveBoon(id))continue;
    const meta=boonMeta(id);
    if(meta.class==='amplifier'&&isCore(meta.division))add(meta.division,1);
    else if(meta.class==='crosslink'||meta.class==='singular'){
      const primary=meta.division as LookDivision,secondary=isCore(meta.partner)?meta.partner:primary;
      if(isCore(primary)){
        add(primary,1);
        if(secondary!==primary)add(secondary,1);
        capstones.push({key:id,primary,secondary,singular:meta.class==='singular'});
      }
    }
  }
  let weapon:WeaponLook|null=null;
  if(score.size){
    // Highest score wins; ties go to Division order, which is stable across saves.
    const order=[...score.entries()].sort((a,b)=>b[1]-a[1]||CORE_DIVISION_IDS.indexOf(a[0])-CORE_DIVISION_IDS.indexOf(b[0]));
    const core=order[0][0];
    // The trail comes from a held link that includes the core Division, else the next best Division.
    let trail:LookDivision|undefined;
    for(const c of capstones)if(!c.singular&&c.primary!==c.secondary){
      if(c.primary===core){trail=c.secondary as LookDivision;break;}
      if(c.secondary===core){trail=c.primary as LookDivision;break;}
    }
    trail??=order.find(entry=>entry[0]!==core)?.[0];
    weapon=Object.freeze({core,trail:trail??core,blended:!!trail&&trail!==core});
  }
  const dashId=kitOf(build).dash;
  const dash=dashId&&!isNeutralAbility(dashId)&&isCore(ABILITY_CATALOG[dashId].rig)?ABILITY_CATALOG[dashId].rig as LookDivision:null;
  const orbit=[...stationMotes,...capstones];
  const suit=suitLook(build);
  if(!suit&&!weapon&&!dash&&!orbit.length)return EMPTY_LOOK;
  return Object.freeze({suit,weapon,dash,capstones:Object.freeze(orbit.slice(0,MAX_CAPSTONE_MOTES))});
}

/** Memoises on the build object: a card taken replaces the build, so the look changes that frame. */
export class BuildLooks{
  private build:BuildState|null=null;
  private look:BuildLook=EMPTY_LOOK;
  /** Returns the same object until the build changes. */
  read(build:BuildState|undefined):BuildLook{
    if(!build)return EMPTY_LOOK;
    if(build!==this.build){this.build=build;try{this.look=deriveBuildLook(build);}catch{this.look=EMPTY_LOOK;}}
    return this.look;
  }
  reset(){this.build=null;this.look=EMPTY_LOOK;}
}
