import type * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';

/**
 * One of at most four fixed lamps. They light the map and the actors near them.
 * `power` is in candela; Low quality keeps the first two.
 */
export type MapLamp=Readonly<{x:number;y:number;z:number;color:number;power:number;distance:number}>;

/** A light from far away. `from` is where it stands, in metres from the middle of the map. */
type MapSun=Readonly<{color:number;intensity:number;from:readonly [x:number,y:number,z:number]}>;

/**
 * Soft light from above on a rectangle of deck and what stands there, in metres from its middle.
 * It fades out over `soft` metres. It costs next to nothing on every quality level, but does not reach characters.
 */
export type MapWash=Readonly<{x:number;z:number;width:number;depth:number;soft:number;color:number;strength:number}>;

/** The light every surface gets besides the lamps. Only `key` casts shadows, and only from the map itself. */
export type MapLight=Readonly<{
 ambient:Readonly<{sky:number;ground:number;intensity:number}>;
 key:MapSun;fill:MapSun;rim:MapSun;
 /** 0 to 1: how much of the key reaches characters where the deck lies in shadow, so a fight stays readable. */
 actors:number;
 /** Color of the dark beyond the walls. */
 outside:number;
 /** At most two, for places that must be found at a glance and have no lamp to spare. */
 washes?:readonly MapWash[];
}>;

type DeckPool=readonly [x:number,y:number,radiusX:number,radiusY:number,color:number,angle?:number];
export type DeckBeam=readonly [x:number,y:number,endX:number,endY:number,width:number,panes:number,color:number];

/** Indirect light in plan coordinates. RGB channels are linear gains, with
 * 0x707070 neutral. Keep the unlit walk at a readable value on both tiers. */
export type DeckLight=Readonly<{
 shade:number;
 pools:readonly DeckPool[];
 beams?:readonly DeckBeam[];
 /** Light from the next compartment, admitted through the exit leaves. */
 beyond?:number;
}>;

export type MapFrame=Readonly<{
 time:number;dt:number;exitOpen:boolean;reducedMotion:boolean;
 /** Optional, simulation-owned direction. The beat clock and the room clock stop on pause. */
 campaign?:Readonly<{
  beat:string;seconds:number;time:number;lineIndex?:number;lineAge?:number;stage:'before'|'combat'|'after'|'authorization'|'finale';
  /** Fraction of the manual turn under load. Only the next beat makes contact. */
  progress?:number;
  bearing?:number;
 }>;
 /** The run has completed this node. A temporary opening during combat does not count. */
 cleared:boolean;
 /** Zero-based beat plus earned siege fraction. Reaching the beat count does not imply clear. */
 encounterProgress?:number;
 /** Settle the exit immediately on entry, at sector clear or with reduced motion. */
 snapExit:boolean;
 /** Where creatures are about to climb in, in game units. */
 incoming:readonly Readonly<{x:number;y:number}>[];
}>;

/** Mount the timed shutter on a door track (metres) and recess ingress guards into the deck. */
export type MapSealedGates=Readonly<{
 x:number;z:number;yaw:number;halfWidth:number;depthScale:number;
 timer:readonly [x:number,y:number,z:number];
}>;

/**
 * Everything a rebuilt map draws. It replaces the shared room shell, dressing,
 * markings and practicals, so nothing appears here that the map did not place.
 */
export type MapScene=Readonly<{
 root:T.Group;
 light:MapLight;
 deckLight:DeckLight;
 /** Prepared by the registry. This sampler is outside the standard material slots. */
 deckTexture:T.Texture;
 lamps:readonly MapLamp[];
 /** Request beat progress on live frames. */
 encounterProgress?:boolean;
 /** Distortion source in world metres, independent of lamp placement. */
 heatOrigin?:Readonly<{x:number;z:number}>;
 sealedGates?:MapSealedGates;
 /** Use the shallow rising shutter where a full grille would mask the fight. */
 lowRecoveryGuard?:boolean;
 state:string;
 /** Resolves when every model and texture is in the scene. */
 ready:Promise<void>;
 /** Report shadow caster movement, including instantaneous pose changes. */
 update(frame:MapFrame):boolean;
 /** Own the breakable shutter in game units. Clear it when inactive or leaving the room. */
 updateShutter?(frame:Readonly<{x:number;y:number;width:number;height:number;broken:boolean}>|undefined):void;
 dispose():void;
}>;
export type MapBuilder=(plan:MapPlan)=>Omit<MapScene,'deckTexture'>;
