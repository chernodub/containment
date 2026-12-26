/**
 * Instanced marks in linear colour. The stamp pool owns the lifetime envelope,
 * exposure, occlusion and tone mapping. Distances below are in half-quad units.
 */
export const IMPACT_STAMPS = /* glsl */ `
float stroke(float d, float halfWidth, float aa){
  return 1. - smoothstep(halfWidth-aa, halfWidth+aa, abs(d));
}

float dustNoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(sHash(i),sHash(i+vec2(1.,0.)),f.x),
             mix(sHash(i+vec2(0.,1.)),sHash(i+vec2(1.)),f.x),f.y);
}

// Impacts and discharges share a hot seed. Ballistic slashes split into
// narrow splinters. Current follows angular paths out to forked terminals.
vec4 discharge(vec2 p, float t, float seed, float erode, float ink, bool electric){
  float r = length(p);
  float aa = max(.003, .63 * fwidth(r));
  float rays = electric ? 9. : 7.;
  float angle = atan(p.y,p.x) * (rays/6.2831853) + seed*rays;
  float cell = mod(floor(angle),rays);
  float a = sHash(vec2(cell,seed*43.));
  float b = sHash(vec2(seed*31.,cell+11.7));
  float extent = (cell < 1. ? .98 : .37 + .56*a) * (1.-.41*erode);
  float h = r/extent;
  float f = fract(angle)-.5;
  float y = f + .31*(b-.5);
  float elbow = abs(h-.41) - .56*abs(h-.72);
  if(electric) y += (elbow-.02)*(.81-.52*b) + .043*sin(11.*h + uMotionTime*6.+a*7.);
  float base = clamp(1.-h,0.,1.);
  float width = (.061+.082*b) * base * (electric ? .66 : base);
  float d = abs(y)*r*(6.2831853/rays);
  float head = 1. - smoothstep(.82,1.,h);
  float broken = smoothstep(.1,.31,h) * head;
  float spike = stroke(d, width,aa)*head;
  float branch = (h-.48)*(.64+.25*b);
  float splinter = abs(y + (b<.5 ? -branch : branch))*r;
  float nick = stroke(splinter,.015*base,aa) * broken * smoothstep(.33,.56,h);
  float core = stroke(d,.39*width,aa)*head;
  float hub = 1.-smoothstep(.032,.15+.036*a,r + .11*erode);
  float corona = exp(-12.*r*r)*(.35+.42*base);
  float sigil = max(hub,max(spike,nick));
  float rim = stroke(d,width+min(.015,ink),aa)*head;
  float alpha = max(max(sigil,corona),rim*.73) * (1.-erode*.82);
  vec3 edge = mix(vInk,vMid,.31+.29*(1.-r));
  vec3 col = mix(edge,vMid,clamp(sigil + .62*corona,0.,1.));
  if(electric) col = mix(col, mix(vMid,vCore,.36),nick);
  col = mix(col,vCore,max(hub,max(.42*nick, core*(.52+.48*base))));
  return vec4(col,alpha*(1.-smoothstep(.90,1.,r)));
}

// A plasma charge opens against the surface like a splash of molten glass.
// The two shoulders curl back up the path of flight and shed their edges.
vec4 ionSplash(vec2 p, float t, float seed, float erode){
  float aa = clamp(.64*length(fwidth(p)),.01,.14);
  float tear = p.y < 0. ? seed : 1.-seed;
  float u = p.x+.10;
  float h = abs(p.y);
  float wave = .5+.5*sin(u*13.+seed*21.-t*6.);
  float span = .74+.26*tear;
  float k = (u+.12)/span;
  float bow = .085 + .79*k - .47*k*k;
  float d = h - bow - .03*wave;
  float taper = (1.-smoothstep(.05,.87,k)) * smoothstep(-.09,.24,k);
  float light = stroke(d,.026+.15*taper,aa);
  float split = stroke(d+.072,.045+.015*wave,aa);
  float wing = light * (1.-.88*split) * (1.-smoothstep(.6,.94,k));
  float peel = stroke(d-.16-.06*wave,.034,aa) * taper;
  float tip = stroke(h-.67*k,.028,aa)*smoothstep(.46,.79,k)*(1.-smoothstep(.86,1.,k));
  float core = length(vec2(1.48*(u-.14),h*.91));
  float base = stroke(core,.22-.17*t,aa+.023);
  float rim = stroke(core-.19-.31*t,.027,aa) * (1.-smoothstep(.06,.45,p.x));
  float jet = stroke(h,.052,aa)*(1.-smoothstep(.21,.89,p.x))*smoothstep(-.26,.05,p.x);
  float flare = max(jet,max(base, max(.74*wing, rim)));
  float gleam = max(wing,max(peel,tip));
  float halo = .6*exp(-5.*core*core);
  vec3 color = mix(vInk,vMid,min(1.,.34 + halo + gleam));
  color = mix(color,vCore,flare);
  float alpha = max(max(gleam,flare),halo) * (1.-.8*erode);
  return vec4(color, alpha * (1.-smoothstep(.82,.99,length(p))));
}

// A tumbling canister remains visible through the centre. The amber rim
// closes down on the physical fuse and the incandescent flecks drift free.
vec4 fuse(vec2 p, float t){
  float r = length(p);
  float aa = clamp(.66*fwidth(r),.014,.14);
  float a = atan(p.y,p.x);
  float spark = sin(3.*a+uMotionTime*4.8+.77*sin(7.*a-3.*uMotionTime));
  float heat = smoothstep(.47,1.,t);
  float radius = .43-.11*heat;
  float metal = stroke(r-radius,.041+.025*heat,aa);
  float flare = smoothstep(.34,.98,spark) * stroke(r-radius-.11,.044,aa);
  float cinder = stroke(r-.71-.11*spark,.039,aa)*smoothstep(.61,.96,spark);
  float halo = (1.-smoothstep(.36,.96,r))*(.32+.34*heat);
  vec3 color = mix(vMid,vCore,max(metal*.82,max(flare,cinder)));
  float alpha = max(max(metal,flare),max(halo,cinder)) * smoothstep(.13,.33,r);
  return vec4(color,alpha);
}

// Split a pressure front into an advancing lip, a painted shoulder and
// fragments of returning spray. A directional cut uses the same curvature.
vec4 pressure(vec2 p, float t, float seed, float erode, bool slash){
  float r = length(p);
  float a = atan(p.y,p.x);
  float aa = max(.002,fwidth(r)*.74);
  float spin = seed*6.2831853 + uMotionTime*.52;
  float curl = sin(3.*a+spin+.69*sin(5.*a-spin));
  float ripple = sin(7.*a+spin*2.) + .42*cos(13.*a+spin*3.);
  vec2 dir = p/max(r,.0001);
  float grain = dustNoise(dir*12.7 + seed*6. + t*.4);
  float spray = dustNoise(dir*43. + vec2(seed*15.,r*4. - t*1.6));
  float facing = slash ? 1.-smoothstep(.06,1.56-.55*erode,abs(a+.15*curl)) : 1.;
  float wave = .5+.5*curl;
  // An uneven front tears as it expands. Broad gusts keep their bright
  // edge, quieter stretches leave only a dragged veil and fine spindrift.
  float gust = smoothstep(.22,.74,.46*wave+.34*grain+.20*spray-.17*erode);
  float crest = (slash ? .79 : mix(.67,.89,t)) + .014*ripple + .036*(grain-.5);
  if(!slash) crest -= .089*(1.-gust)*(.45+.55*t);
  float d = r - crest;
  float w = (.022 + .033 * grain + .041 * wave) * (1.-.63*erode);
  if(slash) w = (.094+.049*grain+.047*wave) * facing * (1.-.65*erode);
  else w *= .52+.58*gust;
  float breakUp = smoothstep(.21,.76,.44*wave + .35*grain + .31*spray);
  float blade = stroke(d+.56*w,w*(.42+.4*breakUp),aa);
  float lip = stroke(d-.10*w,.006+.13*w,aa);
  float inside = stroke(d+(slash ? 1.25 : 1.07+.64*grain+.31*spray)*w,.005+.075*w,aa) * breakUp;
  float spit = stroke(d-.034-.029*grain,.005+.009*spray,aa)*smoothstep(.42,.82,grain);
  float wash = (1.-smoothstep(.0,.052,d))*smoothstep(-2.2*w-.076,.0,d);
  float loft = max(spit,max(inside,lip));
  float highlight = max(loft,blade * (.31+.47*spray));
  float flex = slash ? .65+.35*wave : (.11+.89*breakUp)*(.25+.75*gust);
  vec3 under = mix(vInk,vMid,.41+.37*wave);
  vec3 col = mix(mix(under,vMid,blade),vCore,highlight*(.61+.36*wave));
  float alpha = (.26*wash+.39*blade+.74*loft)*flex*facing;
  alpha *= (slash ? 1. : .78) * (1.-.83*erode) * (1.-smoothstep(.935,.998,r));
  return vec4(col,min(.94,alpha));
}

// The sidearm vents in two short, steep petals. The scattergun opens
// into a shallow fan with staggered fingers of incandescent propellant.
vec4 ventFlash(vec2 p, float t, float seed, float erode, bool scatter){
  float u = (p.x+.76)/1.73;
  float side = p.y < 0. ? seed : 1.-seed;
  float h = abs(p.y);
  float aa = max(.008,.66*fwidth(p.y));
  float jet = 1.-smoothstep(.028,.99,u);
  float w = (.11+.17*jet)*jet;
  float burn = 1.-.81*erode;
  float tube = stroke(h,w*burn,aa);
  float tip = stroke(h,.035*burn,aa)*(1.-smoothstep(.64,.99,u));
  float flare = scatter ? .63 : 1.77;
  float r = scatter ? .64+.23*side : .3+.16*side;
  float grain = dustNoise(vec2(u*9.-t*3.,side*7.+h*6.));
  float arm = h-u*(flare+.08*side) + .11*(grain-.5);
  float edge = smoothstep(.0,.11,u)*(1.-smoothstep(.61*r,r,u));
  float core = stroke(arm,(.046+.104*grain)*burn*edge,aa)*edge;
  float spur = scatter ? stroke(h-u*1.52,.083*burn,aa)*(1.-smoothstep(.19,.41+.11*side,u)) : 0.;
  float cleft = stroke(arm+.13,.023,aa)*edge;
  float star = max(max(tip,tube),max(core,.91*spur));
  float plume = exp(-8.*(u*u+h*h))*burn;
  float hot = max(stroke(h,.47*w,aa)*tube, max(.59*core,tip));
  vec3 color = mix(vMid*vec3(.86,.64,.32),vMid,star);
  color = mix(color,vCore,clamp(.27*plume+hot+.58*cleft,0.,1.));
  float alpha = max(.53*plume,max(.75*cleft,star))*burn;
  float gate = smoothstep(-.046,.01,u)*(1.-smoothstep(.83,1.,u))*(1.-smoothstep(.84,.99,h));
  return vec4(color,alpha*gate);
}

// A short diamond shock train expands out of the bore. The two side jets
// have independent lengths, and the far tip breaks off as the gas recedes.
vec4 boreJet(vec2 p, float t, float seed, float erode){
  float u = (p.x+.77)/1.74;
  float aa = max(.004,fwidth(p.y)*.71);
  float y = abs(p.y);
  float s = seed*17. + (p.y > 0. ? 2.67 : .21);
  float n = dustNoise(vec2(7.*u-t*1.85,s+y*4.));
  float l = clamp(1.-u,0.,1.);
  float side = .34 + .14 * sin(21.*s);
  float fins = stroke(y-u*1.46, .156*(1.-smoothstep(.0,side,u)),aa);
  fins *= (1.-smoothstep(.73*side,side,u)) * (1.-erode);
  float train = abs(fract(3.2*u-.74*t+seed*.25)-.5);
  float w = (.14+.13*n+.18*train)*l*l*(1.-.75*erode);
  float jet = stroke(y,w,aa);
  float hot = stroke(y,w*.51,aa)*(1.-smoothstep(.18,.98,u));
  float fringe = stroke(y-w*1.47,.007+.046*l*l,aa)*smoothstep(.35,.76,n);
  float tip = stroke(y,.015+.023*l,aa)*(1.-smoothstep(.64,.99,u));
  float gate = smoothstep(-.044,.021,u)*(1.-smoothstep(.89,.998,u));
  float outer = max(fins,max(fringe,jet));
  vec3 penumbra = mix(vMid*.39,vMid,clamp(.24+1.12*outer,0.,1.));
  vec3 col = mix(penumbra,vCore,max(hot,max(.42*fins,.74*tip)));
  float mask = max(outer,max(.91*tip,.25*exp(-7.*(u*u+y*y))));
  return vec4(col,gate*mask*(1.-.8*erode));
}
`;

export const RESIDUE_STAMPS = /* glsl */ `
// A fast ignition inside a rolling, slower shell. The folds overturn as
// the shell rises. Opening the centre first exposes the actual contact.
vec4 fireball(vec2 p, float t, float seed, float erode){
  float aa = clamp(.54*length(fwidth(p)),.003,.045);
  float phase = 19.*seed;
  vec2 q = p*vec2(1.,1.09);
  q.y += .083-.16*t;
  q.x += .048*sin(q.y*4.+phase+3.*t);
  float r = length(q);
  float a = atan(q.y,q.x);
  float lift = smoothstep(-.58,.65,q.y);
  float roll = sin(5.*a+.82*cos(3.*a+phase)+phase+.92*t);
  float lobes = cos(8.*a+phase+1.23*roll-1.6*t);
  float rise = 1.-pow(max(0.,1.-t*3.6),2.);
  vec2 uv = q*(3.46-.83*t) + vec2(phase,1.3*seed-t*1.52);
  vec2 spin = vec2(-q.y,q.x);
  float billow = dustNoise(uv + spin*(.62 + .72*roll));
  float fold = dustNoise(uv*1.94+spin*(billow*2.7-t*1.8) + vec2(billow,t));
  float grit = dustNoise(uv*4.8 + fold*1.7);
  float smoke = .48*billow+.34*fold+.18*grit;
  float contour = .66+.093*roll+.061*lobes+.42*(smoke-.51);
  float distanceToShell = r - contour*(.26+.74*rise)+.15*erode;
  float lip = stroke(distanceToShell+.026,.017,aa);
  float outside = 1.-smoothstep(-.037-aa,.014+aa,distanceToShell);
  float heat = 1.-smoothstep(.156,.318,.56*t+.76*r+.36*(smoke-.49)-.046*lift);
  float cinder = .46*smoke+.27*billow+.27*fold+.082*lift-.04*roll;
  float hollow = smoothstep(.19,.62,t)*.73-.32*(grit-.5)-.20*(billow-.5);
  float vent = smoothstep(hollow-.037,hollow+.07,r+.27*(1.-t));
  float coal = smoothstep(.19,.76,t);
  float curl = stroke(cinder-.55+.14*coal,.026,aa) * smoothstep(.24,.62,fold);
  float ignition = smoothstep(.31,.44,cinder+.47*heat-.34*coal);
  float rim = stroke(distanceToShell+.10+.048*roll,.026,aa+.012);
  float gold = smoothstep(.57,.646,cinder+.38*heat-.26*coal);
  float slit = stroke(cinder-.47+.16*coal,.015,aa)*smoothstep(.37,.76,billow);
  vec3 soot = mix(vec3(.012,.002,.009),vec3(.088,.022,.028),.39*lift+.52*billow);
  vec3 red = vec3(.72,.026,.002)*(.46+.54*billow);
  vec3 col = mix(soot,red,ignition*(.32+.68*smoothstep(-.002,.033,-distanceToShell)));
  col = mix(col,vMid*vec3(1.,.72,.38),clamp(.81*gold+.69*curl+.42*rim*ignition+.38*slit,0.,1.));
  col = mix(col,vCore,clamp(.88*heat+.099*gold+.23*curl*ignition+.18*lip*lift,0.,1.));
  float falloff = 1.-smoothstep(.89,.99,length(p));
  return vec4(col,outside*vent*falloff*(.96+.03*heat-.30*coal));
}

// Rolling vapour: large billows set the silhouette, smaller shreds catch
// backlight only on the lip. The same seed stays with a puff as it rises.
vec4 vapour(vec2 p, float t, float seed, float erode){
  float aa = max(.009,length(fwidth(p))*.54);
  float shear = seed*8.6;
  vec2 q = p*vec2(1.,.96);
  q.y += .08-.19*t;
  q.x += .095*sin(q.y*4.+t*2.7+shear);
  vec2 flow = q*2.28+vec2(shear,-t*1.17);
  float broad = dustNoise(flow);
  float eddy = dustNoise(flow*1.91 + vec2(broad*2.3+t*.62,8.*seed));
  float thread = dustNoise(flow*5.7 + eddy*1.65);
  float r = length(q);
  float light = .51*broad+.36*eddy+.13*thread;
  float full = .58 + .53*(light-.5);
  float d = r-full+.37*erode;
  float shape = 1.-smoothstep(-.13-aa,.045+aa,d);
  float fold = smoothstep(.40,.47,light+.16*q.y-.10*q.x);
  float curl = stroke(d+.124,.049,.048+aa) * smoothstep(.18,.67,eddy);
  float rim = stroke(d+.02,.035,aa)*(.46+.33*q.y);
  vec3 col = mix(vInk,vMid,.30+.58*fold);
  col = mix(col,vCore,.31*curl+.43*rim+.17*thread*fold);
  float rag = 1.-smoothstep(.42,.76,erode+.22*(1.-thread));
  return vec4(col,shape*(.35+.31*light)*rag);
}

// Broken, branching scorch with a fast heat front and a slower cooling
// contact shadow. Polar sectors keep work independent of the branch count.
vec4 scorch(vec2 p, float t, float seed, float erode){
  float r = length(p);
  float aa = max(.002,.63*fwidth(r));
  float a = atan(p.y,p.x)*(8./6.2831853)+seed*8.;
  float cell = mod(floor(a),8.);
  float v = (fract(a)-.5)*r*.785398;
  float x = sHash(vec2(cell,seed*29.));
  float y = sHash(vec2(seed*36.,cell+11.));
  float grain = dustNoise(p*10.2+seed*3.);
  float chip = dustNoise(p*32.+seed*16.);
  float u = r/(.50+.41*x);
  float j = clamp(u,0.,1.);
  float fissure = v + (.5-x)*r*.22 + (grain-.5)*.032 + .013*(chip-.5);
  fissure += (.68-y) * (abs(j-.32)-1.4*abs(j-.64)+.51*abs(j-.88))*.43;
  float branch = abs(fissure-(j-.41)*(.27+.18*y)*(x<.5?-1.:1.));
  float width = mix(.027,.004,j)*(.57+.82*chip);
  float dist = min(abs(fissure),branch+.40*width);
  float cleft = stroke(dist,width,aa)*(1.-smoothstep(.75,1.,j));
  float coal = stroke(fissure+width*.91,.38*width,aa);
  float heat = 1.-smoothstep(.05,.70,t+.35*r+.16*chip);
  float stain = 1.-smoothstep(.07,.55+.25*grain,r+.1*erode);
  vec3 charred = vec3(.012,.008,.015);
  vec3 burn = mix(vec3(1.,.067,.006),vec3(1.81,.86,.21),heat);
  vec3 col = mix(charred, burn, (coal*.68+.27*cleft)*heat);
  return vec4(col,max(.88*cleft,.44*stain)*(1.-.56*erode));
}

// Hostile spray is wet, backlit and short-lived. The persistent acid pool
// and its danger rim are authored separately by the native hazard renderer.
vec4 causticSpray(vec2 p, float t, float seed, float erode){
  float r = length(p);
  float aa = max(.003,fwidth(r)*.70);
  float sector = atan(p.y,p.x)*(11./6.2831853)+seed*11.;
  float cell = mod(floor(sector),11.);
  float reach = sHash(vec2(cell,seed*7.));
  float side = (fract(sector)-.5)*r*.57;
  float arc = .49+.22*reach+.20*t;
  float bead = length(vec2((r-arc)*.77,side))-(.034+.052*reach)*(1.-erode);
  float finger = 1.-smoothstep(.0,.21,abs(side));
  float wave = dustNoise(p*3.+vec2(seed*5.,-uMotionTime*.36));
  float splash = .26+.32*reach*finger*finger+.22*wave;
  float depth = r-splash+.26*erode;
  float d = min(depth,bead);
  float lip = stroke(d+.016,.021,aa);
  float wet = dustNoise(p*7.+wave*2. + vec2(seed*7.,-t*.86));
  float bounce = stroke(wet-.56,.038,aa)*smoothstep(.39,.66,wave);
  float bulk = 1.-smoothstep(-aa,aa,d);
  vec3 col = mix(vInk,vMid,.23+.61*smoothstep(.22,.74,wet));
  col = mix(col,vCore,clamp(.65*lip+.58*bounce,0.,1.));
  float gloss = smoothstep(.61,.79,wet);
  return vec4(col,bulk*(.48+.36*lip+.16*gloss)*(1.-erode));
}
`;

export const FIELD_STAMPS = /* glsl */ `
// Advection in log-polar space winds irregular material toward the eye.
// The inner edge stays still while the outer streams twist and unravel.
vec4 vortex(vec2 p, float seed, float erode){
  float r = length(p);
  float aa = max(.002,.66*fwidth(r));
  float a = atan(p.y,p.x);
  float inv = log(max(r,.10));
  float phase = uMotionTime*1.94+6.2831853*seed;
  float spiral = a + 1.83*inv + phase;
  vec2 q = vec2(cos(spiral),sin(spiral)) * (1.42+.94*r);
  float broad = dustNoise(q + seed*26.);
  float grain = dustNoise(3.2*q + inv*2.7 + phase*.64);
  float fibre = dustNoise(7.7*q + grain + inv*4.4 + phase*.88);
  float stream = .5+.5*cos(3.*spiral+.53*sin(spiral)+2.05*broad);
  float bridge = smoothstep(.33,.90,stream*.67 + broad*.54);
  float grit = smoothstep(.46,.79,grain*.62 + fibre*.38);
  float haze = (1.-smoothstep(.21,.91,r))*.62;
  float arm = bridge * (.37+.45*grit+.18*fibre);
  float strand = stroke(stream-.63,.014+aa,.026+aa)*grit;
  float mouth = r-.172 - .014*cos(2.*a+phase) - .016*grain;
  float eye = 1.-smoothstep(-aa,aa,mouth);
  float lip = stroke(mouth-.022,.008+.012*broad,aa);
  float arc = stroke(mouth-.080-.032*grain,.005+.023*stream,aa);
  float approach = smoothstep(.26,.86,.54+.46*cos(a-.66*phase));
  float heat = (1.-smoothstep(.04,.40,mouth))*(.36+.64*approach);
  float sparks = smoothstep(.81,.96,fibre)*smoothstep(.41,.70,broad);
  float core = clamp(lip+arc*approach + .59*strand + .36*heat*arm+sparks,0.,1.);
  vec3 shoulder = mix(vInk,vMid,.14+.86*arm);
  vec3 col = mix(shoulder,vCore,core);
  col = mix(col, vInk*.38,eye);
  float edge = 1.-smoothstep(.67+.08*grain,.996,r+.35*erode);
  float alpha = max(.91*eye, max(core, .54*arm+haze));
  return vec4(col, min(.94,alpha) * edge * (1.-erode));
}

// Loose hot grit settles at the edge of a charge. Its outer reach is
// fixed by the trigger radius. Only the torn, inward-facing tongues and
// individual grains move, so a moving highlight never suggests extra reach.
vec4 supportField(vec2 p, float seed, float erode){
  float r = length(p);
  float inset = .86-r;
  float aa = max(.002,.68*fwidth(r));
  if(inset < -aa) return vec4(0.);
  float cover = smoothstep(-aa,aa,inset);
  vec2 dir = p/max(.12,r);
  float bank = dustNoise(p*5.3 + seed*23.);
  float flow = dustNoise(p*7.4 + bank + seed*9. + vec2(.53,-.34)*uMotionTime);
  float grain = dustNoise((.48*p+.52*dir)*24. + seed*31.);
  float hot = .48*bank+.39*flow+.13*grain;
  float tongue = smoothstep(.36,.78,hot);
  float reach = .034 + .21*tongue + .037*grain;
  float banked = 1.-smoothstep(.0,reach,inset);
  float tear = inset - reach*(.12+.30*grain);
  float fleck = stroke(tear,.004+.09*reach,aa)*smoothstep(.43,.76,hot);
  float coal = smoothstep(.73,.92,grain)*smoothstep(.38,.72,flow);
  float sparks = coal*(1.-smoothstep(.095,.33,inset));
  float shine = max(fleck,sparks);
  float soot = .06+.13*bank + .27*banked;
  vec3 col = mix(vInk,vMid,clamp(.19+.44*flow+.48*banked,0.,1.));
  col = mix(col,vCore,shine);
  float alpha = max(soot*(.55+.58*tongue),shine*.77);
  return vec4(col,alpha*cover*(1.-.86*erode));
}

// A short lift, two vanes and an inset enamel cross. Preserve the medical
// silhouette at the same scale as pickup glints on Low.
vec4 restoration(vec2 p, float t, float erode){
  p.y += .14-.36*t;
  vec2 q = abs(p);
  float aa = max(.004,length(fwidth(p))*.53);
  float d = max(min(q.x,q.y)-.107,max(q.x,q.y)-.31);
  d = max(d,q.x+q.y-.375);
  float crossMask = 1.-smoothstep(-aa,aa,d+.047*erode);
  float edge = stroke(d+.024,.017,aa);
  float a = atan(p.y,p.x);
  float arc = length(p)-.42-.30*t;
  float slit = smoothstep(.1,.96,abs(cos(a-.67*t)));
  float band = stroke(arc,.052*slit,aa)*slit;
  float tuft = stroke(arc-.088,.012,aa)*slit*slit;
  float light = stroke(p.y-.38*t+.15,.07,aa);
  vec3 col = mix(vMid,vCore,max(edge,light*.87)*crossMask+.5*band);
  return vec4(col,max(crossMask, max(.84*band,.52*tuft)) * (1.-erode));
}
`;
