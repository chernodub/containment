import type {Point,Rect} from '../roguelike/types';
import type {StoryTemplateId} from '../roguelike/storyRooms';
import type {AuthoredBeat,BreachPack} from '../waves/authoredEncounters';

export type Side='north'|'south'|'east'|'west';

/** Where enemies come in. `faces` is the side they step out towards. */
export type MapHatch=Readonly<Point&{name:string;faces:Side}>;
export type MapPlace=Readonly<Rect&{name:string}>;

/** Counterattack waves name the hatch they use, so hatches can move or change number. */
type NamedPack=readonly [atMs:number,hatch:string,crawlers:number,lead?:BreachPack['lead']];
type NamedAttack=Readonly<{grammar:AuthoredBeat['grammar'];label:string;packs:readonly NamedPack[]}>;
/** How many runners use one entrance before the next group turns the flank. */
type Surge<T>=readonly [lead:T,flank:T,groupSize:1|2|3|4|5];

/**
 * The single source of truth for one map's layout, in game units (32 to a metre).
 * Collision, navigation, the radar and the models are all built from it.
 */
export type MapPlan=Readonly<{
 id:StoryTemplateId;
 width:number;height:number;
 /** A single stage can replace the usual two circulation loops. */
 holdout?:boolean;
 /** Clockwise outline of the walls' inner faces. */
 boundary:readonly Point[];
 /** Openings in the deck. They stop feet and bodies fall in, but shots cross them. */
 pits:readonly (readonly Point[])[];
 /** Waist-high or taller pieces you can fight around. The cover lesson uses them in this order. */
 cover:readonly Rect[];
 /** Every other piece that stops feet and shots. */
 solids:readonly Rect[];
 spawn:Point;
 exit:Point&Readonly<{side:Side}>;
 /** Centre of the hold when the exit itself leaves too little room to fight. */
 defend?:Point;
 /** Middle of the main fight, clear of collision for 144 units around. */
 arena:Point;
 hatches:readonly MapHatch[];
 /** Named areas, for review cameras and route checks. */
 places:readonly MapPlace[];
 /** Reinforcement fronts in fight order. Counterattacks have independent entrances. */
 surges:readonly Surge<number>[];
 counterattacks:readonly AuthoredBeat[];
}>;

type Pairs=readonly (readonly [number,number])[];
type Rects=readonly (readonly [number,number,number,number,number?])[];
export type MapDraft=Omit<MapPlan,'boundary'|'pits'|'cover'|'solids'|'surges'|'counterattacks'>&Readonly<{
 boundary:Pairs;pits?:readonly Pairs[];cover:Rects;solids:Rects;counterattacks:readonly NamedAttack[];
 surges?:readonly Surge<string>[];
}>;

const polygon=(pairs:Pairs):readonly Point[]=>pairs.map(([x,y])=>({x,y}));
const rects=(rows:Rects):readonly Rect[]=>rows.map(([x,y,width,height,coverHeightM])=>({x,y,width,height,...(coverHeightM===undefined?{}:{coverHeightM})}));

function freeze<T>(value:T):T{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  Object.freeze(value);
  Object.values(value).forEach(freeze);
 }
 return value;
}

/** Expand the compact notation maps are written in. */
export function defineMap(draft:MapDraft):MapPlan{
 const hatchIndex=(name:string)=>{
  const index=draft.hatches.findIndex(hatch=>hatch.name===name);
  if(index<0)throw new Error(`${draft.id} has no hatch called "${name}"`);
  return index;
 };
 return freeze({
  ...draft,
  boundary:polygon(draft.boundary),
  pits:(draft.pits??[]).map(polygon),
  cover:rects(draft.cover),
  solids:rects(draft.solids),
  surges:(draft.surges??[]).map(([a,b,size])=>[hatchIndex(a),hatchIndex(b),size] as const),
  counterattacks:draft.counterattacks.map(({grammar,label,packs})=>({
   grammar,label,cleanup:'rush' as const,lullMs:2000,groups:[],
   packs:packs.map(([atMs,hatch,crawlers,lead])=>({atMs,hatch:hatchIndex(hatch),crawlers,lead})),
  })),
 });
}
