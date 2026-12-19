/** Authored interruptions, tied to the unchanged room order and story beats. */
export const ROOM_KIT_STORIES:Readonly<Record<string,Readonly<{idea:string;props:readonly string[]}>>>=Object.freeze({
 armory:{idea:'One issued equipment case opened under the secured weapon inventory',props:['Prop_Locker','Prop_Ammo','Prop_Ammo_Closed']},
 'freight-hold':{idea:'Colony freight was being unloaded when the work stopped',props:['Prop_Crate_Tarp_Large','Prop_Crate_Large','Prop_Shelves_WideShort']},
 'breached-loading-bay':{idea:'Torn cargo wrapping and repair stock swallowed by the boarding scar',props:['Prop_Crate_Tarp','Prop_Barrel2_Open','Prop_Crate']},
 'relay-racks':{idea:'An open relay service bay with removed cassettes and a chair left skewed',props:['Prop_Shelves_ThinTall','Prop_Desk_Small','Prop_Chair']},
 'transmission-chamber':{idea:'A portable dish and local work desk kept the warning uplink alive',props:['Prop_SatelliteDish','Prop_Desk_Medium','Prop_Mug']},
 'diagnostic-gallery':{idea:'The independent recorder was being serviced when its fatal warning appeared',props:['Prop_Desk_Small','Prop_Ammo_Closed','Prop_Mug']},
 'safety-interlock-station':{idea:'A locked recorder, empty chair and opened service case preserve the prior decision',props:['Prop_Locker','Prop_Chair','Prop_Ammo_Closed']},
 'coolant-plant':{idea:'An open coolant drum and disconnected pressure maintenance stock',props:['Prop_Barrel2_Open','Prop_Barrel1','Prop_Ammo_Closed']},
 'service-shaft-landing':{idea:'Local repair supplies stopped at the disconnected lower-deck link',props:['Prop_Shelves_ThinShort','Prop_Barrel1','Prop_Ammo_Closed']},
 'infested-workshop':{idea:'A stock shelf and service drum engulfed across the machine supports',props:['Prop_Shelves_WideShort','Prop_Barrel2_Open','Prop_Crate']},
 'swarm-junction':{idea:'Transit freight and service storage consumed as a continuous brood foundation',props:['Prop_Crate_Tarp','Prop_Locker','Prop_Barrel1']},
 'shielding-gate':{idea:'Calibration supplies left beside the last defensive field mechanism',props:['Prop_Desk_Small','Prop_Ammo_Closed','Prop_Barrel2_Closed']},
 'containment-annulus':{idea:'Unarmed shielding maintenance stock awaits manual authorization',props:['Prop_Locker','Prop_Desk_Small','Prop_Ammo_Closed']},
 'manual-control-chamber':{idea:'The final operator left a mug and open service case beside the manual key',props:['Prop_Desk_Small','Prop_Mug','Prop_Ammo_Closed']},
 'overload-floor':{idea:'Heat-distorted service supplies left beneath the irreversible sequence',props:['Prop_Barrel1','Prop_Ammo_Closed','Prop_Crate']},
 'reactor-vault':{idea:'Human repair stock crushed into the Queen nest foundation',props:['Prop_Crate_Tarp_Large','Prop_Shelves_WideShort','Prop_Barrel1']},
});
