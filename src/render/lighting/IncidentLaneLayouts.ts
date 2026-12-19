export type IncidentLaneLayout = readonly [sourceX:number, sourceZ:number, endX:number, endZ:number];
export const incidentLanes:Readonly<Record<string,IncidentLaneLayout>> = {
  'infested-workshop':[577,319,680,483],
  'swarm-junction':[552,432,637,549],
  'containment-annulus':[551,508,390,542],
  'overload-floor':[589,508,365,574],
};
