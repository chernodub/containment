import type * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';

/** One of at most four fixed lamps that light the actors near them. */
export type MapLamp=Readonly<{x:number;y:number;z:number;color:number;gain:number;distance:number}>;

export type MapFrame=Readonly<{time:number;dt:number;exitOpen:boolean;reducedMotion:boolean}>;

/**
 * Everything a rebuilt map draws. It replaces the shared room shell, dressing,
 * markings and practicals, so nothing appears here that the map did not place.
 */
export type MapScene=Readonly<{
 root:T.Group;
 door:T.Group;
 lamps:readonly MapLamp[];
 state:string;
 /** Resolves when every model and texture is in the scene. */
 ready:Promise<void>;
 update(frame:MapFrame):void;
 dispose():void;
}>;
export type MapBuilder=(plan:MapPlan)=>MapScene;
