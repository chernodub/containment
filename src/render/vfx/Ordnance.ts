import type { WeaponId } from '../../game/combat/types';

/** Lengths in metres. Exposure controls a distance behind the round, independent of display refresh. */
export const DISCHARGE: Record<WeaponId, {
  length: number; breadth: number; life: number; light: number; exposure: number; width: number;
}> = {
  pistol:  { length: .62, breadth: .46, life: .070, light: 4.4, exposure: .032, width: .046 },
  rifle:   { length: .86, breadth: .33, life: .062, light: 4.8, exposure: .038, width: .038 },
  shotgun: { length: .98, breadth: .74, life: .095, light: 8.5, exposure: .025, width: .028 },
  plasma:  { length: .72, breadth: .58, life: .100, light: 5.2, exposure: .065, width: .088 },
  rocket:  { length: .84, breadth: .61, life: .115, light: 7.2, exposure: .055, width: .073 },
};

/** Renderer-only parabola from release height to the deck over the native fuse. */
export function grenadeHeight(life: number): number {
  const phase = 1 - life / 1.1;
  return 1 + phase * (5.14 - 6.05 * phase);
}

// Negative frames select analytic cuts only in the additive glow pool.
export const enum Cut { Splinter = -1, Jet = -2, Coil = -3, Glint = -4, Catch = -5 }

export const DISCHARGE_FRAGMENT = `
 float u=vUv.x;
 if(vFrame < -4.5){
  // Four beveled facets fold into the collected shard.
  float bevel=abs(p.x)+abs(p.y);
  float cut=1.-smoothstep(.06,.17,abs(bevel-.64));
  float seam=1.-smoothstep(.025,.16,min(abs(p.x),abs(p.y)*.65));
  alpha*=max(.72*cut,seam*(1.-smoothstep(.22,.96,d)));
  color*=1.6+seam;
 }else if(vFrame < -3.5){
  float rays=max(1.-smoothstep(.0,.11,abs(p.y)),1.-smoothstep(.0,.18,abs(p.x)));
  float center=1.-smoothstep(.04,.40,d);
  alpha*=max(center,rays*(1.-smoothstep(.0,1.,d)));
  color=mix(color*1.6,vec3(3.2,2.9,2.45),center);
 }else if(vFrame < -2.5){
  float wake=length(vec2((u-.39)*2.1,p.y));
  float shell=1.-smoothstep(.025,.14,abs(wake-.59));
  float filament=(1.-smoothstep(.02,.25,abs(p.y)))*(1.-smoothstep(.59,1.,u));
  alpha*=max(filament,.62*shell+.29*(1.-smoothstep(.16,.85,wake)));
  color=color*1.55+vec3(1.4)*filament;
 }else if(vFrame < -1.5){
  // A hot throat and two uneven tongues cut out of the same pressure plume.
  float axis=p.y+.07*sin(8.*u)*u;
  float throat=.08+.46*sin(3.14159*pow(u,.66))*(1.-u);
  float spine=abs(axis)/max(.03,throat);
  float fork=abs(abs(axis)-.86*u+.06*sin(u*15.));
  float tongues=(1.-smoothstep(.016,.14,fork))*(1.-smoothstep(.19,.62+.09*p.y,u));
  float heat=(1.-smoothstep(.04,.54,spine))*(1.-smoothstep(.34,.89,u));
  float body=max(tongues,1.-smoothstep(.54,1.22,spine));
  alpha*=smoothstep(.0,.055,u)*(1.-smoothstep(.76,1.,u))*(body+.18*max(0.,1.-d));
  color=color*(1.55-.65*u)+vec3(2.1,1.94,1.6)*heat;
 }else{
  float taper=max(0.,min((p.x+1.)*1.6,(1.-p.x)*.68));
  float blade=1.-smoothstep(.24*taper,.24*taper+.18,abs(p.y));
  float fringe=max(0.,taper-abs(p.y));
  alpha*=smoothstep(0.,.25,taper)*(.86*blade+.38*fringe);
  color=mix(color,vec3(1.),.52*blade)*(1.+blade*.8);
 }
`;

/** One camera-facing strip per streak. The subpixel core shares its coverage with the halo. */
export const STREAK_FRAGMENT = `
 float t=vUv.y;
 float across=abs(p.x);
 float width=mix(.055,.28,t);
 float aa=clamp(fwidth(p.x)*.54,.035,.78);
 float core=(1.-smoothstep(width-aa,width+aa,across))*min(1.,width/aa);
 float fringe=max(0.,1.-across);
 float cap=smoothstep(.0,.56,t)*(1.-smoothstep(.92,1.,t));
 float ion=vFrame>1.5 ? .68+.32*cos(t*22.) : 1.;
 alpha*=cap*(core+.24*fringe*fringe*ion);
 color=color*(.85+.65*t)+vec3(.88)*core*t;
`;

/** Broken internal reflections trail an unbroken leading edge. No fragment exceeds the pulse radius. */
export const PRESSURE_FRAGMENT = `
 float angle=atan(p.y,p.x);
 float wave=sin(angle*7.+.9)+.6*sin(angle*13.-1.1);
 float grit=sin(angle*29.+2.4*wave);
 float depth=1.-d;
 float curl=depth-.13-.027*wave-.015*grit;
 float arc=smoothstep(-1.1,.68,wave+.6*grit);
 float lip=1.-smoothstep(.006,.041,abs(depth-.027));
 float slip=(1.-smoothstep(.008,.028,abs(curl)))*arc;
 float veil=smoothstep(.01,.06,depth)*(1.-smoothstep(.06,.32,depth))*(.12+.19*arc);
 alpha*=lip*(.48+.38*arc)+.56*slip+veil;
 color=mix(color,vec3(1.),.41*lip)*(1.+lip*.44);
`;
