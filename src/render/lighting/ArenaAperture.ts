// Half extents in receiver radii, taper toward the source (negative Z),
// and number of louvre openings across the throw.
type Aperture = readonly [width:number, depth:number, taper:number, openings:number];
const apertures:Record<string,Aperture>={
  'overload-floor':[1.08,1.34,.76,1],
};
export const arenaAperture=(id:string):Aperture=>apertures[id]??[1,1,0,1];
