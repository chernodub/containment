/** Two crossing fuel runs + Panel 01 glossy obsidian oil surface shader.
 * Coordinates are fractions of the native burn radius. Both the long-lived
 * ability field (Napalm Charge, Afterburn, Scorched Fan) and small cinder sites
 * share this profile so there is zero visual mismatch. */
export const fuelSpillShader = `
float fuelProfile(vec2 p,vec2 axis,float skew){
 vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
 q.y+=q.x*(.16*q.x-.09);
 float mainRun=length((q-vec2(.055,0.))*vec2(1.,1.43+.23*skew))-.91;
 q.x+=q.y*(.39*skew+.22);
 float branch=length((q-vec2(-.14*skew,.09))*vec2(1.85-.24*skew,1.))-.82;
 return min(mainRun,branch);
}
float fuelSpill(vec2 p,float heading){
 return fuelProfile(p,vec2(cos(heading),sin(heading)),sin(heading*3.7));
}
float fuelHash21(vec2 p){
 p=fract(p*vec2(127.1,311.7));
 p+=dot(p,p+34.23);
 return fract(p.x*p.y);
}
/** Panel 01 lookdev: dark glossy obsidian oil slick with cool wet deck sheen,
 * satellite peripheral oil droplets, and curled hooked solar-gold flame rims. */
void fuelOilSurface(float edge,vec2 p,float t,float n1,float n2,out vec3 base,out vec3 emit,out float alpha){
 float warp=edge+.14*(n1-.5)+.06*(n2-.5);
 // Satellite oil droplets hugging just outside the main pool contour.
 vec2 cell=floor(p*3.4);
 vec2 f=fract(p*3.4)-.5;
 float rnd=fuelHash21(cell+vec2(4.7,9.1));
 vec2 jitter=(vec2(fuelHash21(cell+1.3),fuelHash21(cell+7.9))-.5)*.46;
 float dropR=(.11+.11*rnd)*step(.58,rnd)*step(.015,warp)*step(warp,.24);
 float droplet=1.-smoothstep(dropR*.55,dropR,length(f-jitter));
 float body=1.-smoothstep(-.045,.025,warp);
 float pool=max(body,droplet*.92);
 // Dark obsidian interior with subtle cool ship-deck specular reflection.
 float ripple=.5+.5*sin(dot(p,vec2(3.7,-2.9))+n1*5.2+n2*2.4);
 float sheen=pow(smoothstep(.25,.92,n2*.68+ripple*.32),2.4)*body;
 float dropGloss=pow(max(0.,1.-length(f-jitter-vec2(-.04,.05))*6.5),3.)*droplet;
 base=mix(vec3(.012,.015,.020),vec3(.028,.034,.042),ripple*.55);
 base+=vec3(.11,.15,.19)*(sheen*.55+dropGloss*.95);
 // Curled hooked solar-gold flame rim tracing the outer meniscus.
 float ang=atan(p.y,p.x);
 float curl=sin(ang*8.+n1*6.2-t*3.1)+.55*sin(ang*15.-n2*4.8+t*2.4);
 float tongueBand=smoothstep(.05,.45,curl+.15);
 float rimDist=abs(warp+.028-.038*curl*tongueBand);
 float outerRim=(1.-smoothstep(.022,.095+.07*tongueBand,rimDist))*pool;
 float crest=(1.-smoothstep(.008,.036,abs(warp+.016-.028*curl*tongueBand)))*smoothstep(-.2,.5,curl)*body;
 float meniscus=(1.-smoothstep(.01,.045,abs(warp-.005)))*(.45+.55*droplet+tongueBand*.4);
 // Keep the dark charred oil interior clearly open with thin molten hairline cracks (never flat yellow paint!).
 float crackDist=abs(fract(n1*3.1+n2*1.7)-.5);
 float hairline=(1.-smoothstep(.015,.065,crackDist))*smoothstep(.35,.75,n2)*body;
 // Strict vivid solar-amber ramp calibrated for AgX (deep amber -> incandescent gold hairline).
 vec3 ochre=vec3(.55,.16,.004);
 vec3 solar=vec3(1.28,.44,.01);
 vec3 whiteGold=vec3(1.95,1.08,.12);
 emit=ochre*(outerRim*.55+meniscus*.65+hairline*.85);
 emit+=solar*(outerRim*.72*tongueBand+hairline*1.15);
 emit+=whiteGold*crest*.55;
 alpha=clamp(body*(.78+.08*sheen)+droplet*.74+outerRim*.28+crest*.2,0.,.92);
}`;