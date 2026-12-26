/** Ice grows on a stationary substrate. Flowing highlights can cross a crack,
 * but the crack itself must stay put as the storm passes over the floor. */
export const ICE_SURFACE = /* glsl */ `
vec2 iceHash(vec2 q){
  vec3 p = fract(q.xyx * vec3(.1031, .1030, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xx + p.yz) * p.zy);
}

float iceNoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(iceHash(i).x, iceHash(i + vec2(1.,0.)).x, f.x),
             mix(iceHash(i + vec2(0.,1.)).x, iceHash(i + vec2(1.)).x, f.x), f.y);
}

// Return the distance to a cleavage, the plane's tint, and its bevel facing.
// A skewed lattice makes long plates with shorter, transverse cracks.
vec3 icePlates(vec2 p, bool shattered){
  vec2 cell = floor(p), f = fract(p);
  vec2 nearest = vec2(8.);
  vec2 facet = vec2(0.), tilt = vec2(0.);
  for(int y = -1; y <= 1; ++y){
    for(int x = -1; x <= 1; ++x){
      vec2 k = vec2(float(x), float(y));
      vec2 rnd = iceHash(cell + k);
      vec2 d = k + .11 + .78 * rnd - f;
      float r = dot(d,d);
      if(r < nearest.x){
        nearest.y = nearest.x;
        nearest.x = r;
        facet = d;
        tilt = rnd;
      }else nearest.y = min(nearest.y,r);
    }
  }
  vec2 axis = vec2(-.65,.76);
  if(shattered){
    // At impact each broken floe pitches about its own stable axis.
    // Unbroken frost and wind-scoured trails retain their shared grain.
    float angle = dot(tilt,vec2(71.93,24.82));
    axis = vec2(cos(angle),sin(angle));
  }
  return vec3(nearest.y - nearest.x, tilt.y, dot(facet,axis));
}

vec3 icePlates(vec2 p){ return icePlates(p,false); }

float iceLine(float d, float halfWidth, float aa){
  return 1. - smoothstep(max(0.,halfWidth - aa), halfWidth + aa, abs(d));
}
`;

export const CRYO_STAMPS = /* glsl */ `
${ICE_SURFACE}

vec4 frostMark(vec2 p, float seed, float erode, bool lane){
  float r = length(p);
  float aa = max(.0018, length(fwidth(p)) * .45);
  vec2 st = p;
  float edge = r;
  if(lane){
    // Map the stamp to units of one half-width. The two deck tangents
    // share a projection determinant, so their ratio gives the exact
    // aspect even on a foreshortened or wall-clipped dash.
    vec2 dx = dFdx(p), dy = dFdy(p);
    vec2 wx = dFdx(vWorldXZ), wy = dFdy(vWorldXZ);
    float aspect = length(wx*dy.y-wy*dx.y) / max(1.e-8,length(wy*dx.x-wx*dy.x));
    st.x *= aspect;
    float end = max(0.,abs(st.x)-max(0.,aspect-1.));
    edge = length(vec2(end,p.y));
  }
  if(edge > 1.02) return vec4(0.);
  st += seed * vec2(19.,33.);
  float chip = iceNoise(lane ? st*vec2(1.46,2.38) : st*9.5);
  float fine = iceNoise(st * (lane ? 18. : 39.));
  float boundary = lane ? .60+.36*chip+.16*fine : .94-.17*chip-.048*fine;
  float fade = 1. - smoothstep(boundary - .12, boundary + .055, edge + erode * .42);
  // A thin scuff reaches the true limit even where the crust chipped off.
  if(lane) fade = (.19+.81*fade)*(1.-smoothstep(.98-aa,1.+aa,edge));
  mat2 basis = lane ? mat2(1.52,.51,-1.7,3.8) : mat2(3.2,1.3,-1.7,5.4);
  vec3 plate = icePlates(basis*st + .037*fine);
  float seam = iceLine(plate.x, .014, aa * 5.);
  float lip = iceLine(plate.x - .046, .022, aa * 4.);
  float glimmer = smoothstep(.58, .98, .5 + .5 * sin(st.x * 6. - st.y * 3. - uMotionTime * 2.8));
  float slant = plate.z + .42 * plate.y + .15 * fine;
  float shard = smoothstep(.41,.44,slant) * (.24 + .58 * chip);
  vec3 color = mix(vec3(.012,.056,.17), vec3(.014,.32,.71), .15 + .72 * plate.y);
  color = mix(color, vMid, .28 * chip + .45 * shard);
  color = mix(color, vec3(.48,.91,1.), lip * .50);
  float alpha = .20 + .19 * chip + .30 * shard;
  float branch;
  float light;
  if(lane){
    // A boot bites, skids sideways and lifts free. Each gouge has its
    // own pitch and length, a blue undercut and a torn white leading lip.
    float skid = .69*st.x+.17*p.y+.11*chip;
    vec2 pick = iceHash(vec2(floor(skid),seed*31.));
    float lean = 2.*pick.x-1.;
    float u = fract(skid)/(.56+.44*pick.y);
    float bite = smoothstep(.0,.21,u)*(1.-smoothstep(.37,1.,u));
    float y = p.y-lean*(.27+.54*(1.-u)*(1.-u))+.18*(chip-.5)+.043*(fine-.5);
    float cut = iceLine(y,.009+.067*bite,aa)*bite;
    float burr = iceLine(y-lean*(.08+.22*u),.012,aa)*bite;
    float shadow = iceLine(y+.07*bite,.11*bite,aa)*bite;
    float broken = smoothstep(.28,.65,.69*chip+.31*fine);
    float crust = iceLine(edge-boundary+.067,.038,aa) * broken;
    // Keep fractures fixed while a drift of powder catches the wind.
    float drift = .5+.5*sin(4.7*st.x+5.4*p.y+3.1*chip-uMotionTime*3.4);
    float spray = smoothstep(.56,.91,fine)*drift*broken;
    seam *= .18+.65*broken;
    branch = max(max(cut,.81*burr),max(.77*crust,.74*spray));
    light = .51+.41*drift;
    color = mix(color,vec3(.01,.062,.17),shadow*.77);
    alpha += .15*(1.-edge)+.11*shadow;
  }else{
    // Fractures fork at different points on each radial blade. The bright
    // side catches the light while the longer, indigo side stays in shade.
    float n = 5.+floor(4.*fract(seed*11.));
    float a = atan(p.y,p.x) * (n / 6.2831853) + seed * 9.;
    float j = mod(floor(a),n);
    vec2 h = iceHash(vec2(j,seed * 11.));
    float v = r * (fract(a) - .5) * (6.2831853 / n);
    float span = .40 + .62 * h.x;
    float s = r / span;
    float bend = (.5 - h.y) * (.18 + .49 * abs(s - .48));
    float offset = v - bend * r + .059 * (chip - .5) + .01 * (fine - .5);
    float arm = (s - .30 - .14 * h.x) * (.48 - h.y) * 1.22;
    float live = smoothstep(.03,.24,s) * (1.-smoothstep(.76,1.,s));
    float w = (.006 + .023 * h.y) * live;
    float spike = iceLine(offset,w,aa) * live;
    float fork = iceLine(offset - arm, .009, aa) * smoothstep(.01,.08,abs(arm));
    float spall = iceLine(offset + .68 * arm - .043, .004, aa);
    branch = max(spike, max(fork * .77,spall * .54) * live) * (.44 + .55*h.x);
    light = .40 + .55 * smoothstep(-aa,aa,offset) + .05 * glimmer;
    alpha *= .5 + .5 * smoothstep(.08,.38,r);
  }
  float frost = max(branch, seam * (.22 + .74 * chip));
  float shine = max(branch * light, seam * (.14 + .48 * glimmer));
  color = mix(color, vMid * vec3(.55,1.15,1.), frost);
  color = mix(color, vCore, min(1.,shine * (.72 + .24 * glimmer)));
  float dust = smoothstep(.76,.97,fine) * smoothstep(.45,.70,chip);
  color += vec3(.35,.68,.86) * dust;
  alpha = max(alpha, frost * .98) * fade;
  return vec4(color, alpha * (1. - erode));
}

// The fissures stay anchored under the spires. Fragments of the deck catch
// the advancing wave in succession, then thaw back from the epicentre.
vec4 glacialRift(vec2 p, float t, float seed, float erode){
  float r = length(p);
  float a = atan(p.y,p.x);
  float aa = max(.0018, length(fwidth(p))*.48);
  vec2 q = p+seed*vec2(13.,29.);
  float dust = iceNoise(q*42.);
  float rough = iceNoise(q*9.7);
  float grain = iceNoise(q*103.);
  float tongue = .5+.5*cos(a*7.+rough*3.1+seed*27.);
  float barb = .5+.5*sin(a*22.+3.7*rough+1.6*r);
  float edge = r-.72-.11*tongue-.067*barb-.10*(rough-.45)-.054*(dust-.4);
  float growth = 1.-pow(max(0.,1.-t*3.15),2.);
  float front = r-.98*growth+.15*(.5-rough)+.036*(dust-.5);
  float wave = 1.-smoothstep(-.072,.048,front);
  float wet = r+.093*dust+.22*rough-.90*erode;
  float mask = wave*(1.-smoothstep(-.16,.045,edge))*smoothstep(-.032,.12,wet);
  // Large breaks curve around the pressure pockets. Warp the fracture
  // map once in space so only reflected light moves as it thaws.
  vec2 stress = vec2(iceNoise(q*2.7),iceNoise(q*3.1+vec2(.61,4.7)));
  vec2 shear = mat2(5.6,2.4,-1.3,8.9)*q + (stress-.5)*vec2(1.53,1.96);
  vec3 slab = icePlates(shear+.13*rough+.054*dust+.018*grain,true);
  float expose = smoothstep(.36,.76,.53*rough+.26*dust+.21*grain+.19*slab.z);
  float bevel = iceLine(slab.x,.013,aa*5.)*(.15+.85*expose);
  float shadow = iceLine(slab.x-.069,.047,aa*4.)*(.18+.82*expose);
  float turn = smoothstep(.16,.39,slab.z+.43*slab.y);
  float facet = smoothstep(.32,.44,slab.z+.57*rough);
  float cleft = iceLine(edge+.072,.013,aa) * (.22+.78*barb);
  float lobe = smoothstep(.23,.72,rough+.21*facet-.24*dust);
  float peak = iceLine(front+.14,.006,.085)*(1.-smoothstep(.21,.36,t));
  float salt = smoothstep(.66,.95,grain)*smoothstep(.52,.86,dust);
  float spark = smoothstep(.77,1.,.5+.5*cos(r*24.+slab.z*7.1+5.*slab.y-t*17.));
  // The cut follows the three banks of solid wedges. Forks branch away
  // at unequal depths with a glint travelling from the centre to the tip.
  float flank = mod(a+1.0472,2.0944)-1.0472;
  vec2 path = vec2(cos(flank),sin(flank))*r;
  float bend = .035*abs(path.x-.33)+.068*(rough-.5)+.013*(dust-.5);
  float gap = path.y+.09*path.x+bend;
  float secondary = gap+.65*abs(path.x-.46)-.034;
  float cut = iceLine(gap,.004+.009*rough,aa);
  float splinter = iceLine(secondary,.005,aa)*smoothstep(.23,.55,r);
  float split = iceLine(gap-.44*(path.x-.30),.003,aa)*lobe;
  float fissure = max(cut,max(splinter,split)) * smoothstep(.05,.27,r)*(1.-smoothstep(.55,.78,r));
  float shelf = smoothstep(.18,.75,r) * (.36+.64*expose);
  float frost = smoothstep(.68,.95,rough*.59+dust*.27+grain*.14+.18*spark);
  float light = bevel*(.19+.23*turn+.53*spark)+.28*cleft+.31*salt+.43*peak+.57*fissure+.24*frost;
  vec3 col = mix(vec3(.002,.009,.067),vec3(.004,.086,.36),.18+.15*slab.y+.51*lobe);
  col = mix(col,vec3(.006,.44,.79),.07*turn+.11*facet+.12*lobe+shelf*.34);
  col *= 1.-.50*shadow;
  col = mix(col,vCore,clamp(light,0.,1.));
  float alpha = .12+.21*lobe+.05*facet+.10*shadow+.45*bevel+.37*peak+.27*shelf+.62*fissure;
  return vec4(col,min(.94,alpha)*mask);
}

// An exposed belt of layered ice advances with the six pulses of Ice Age.
// For a persistent ice patch, leave the ridges planted and drift snow over it.
vec4 iceWave(vec2 p, float t, float seed, bool field){
  float r = length(p);
  float a = atan(p.y,p.x);
  float aa = max(.003, fwidth(r)*.70);
  float u = field ? 1. : min(1.,t*1.52);
  float f = iceNoise(p*10.4 + seed*12.);
  float ripple = sin(9.*a+seed*42.+.6*sin(a*7.));
  float chip = iceNoise(p*36.+seed*21.);
  float drift = iceNoise(vec2(r*18. - uMotionTime*1.65 + f,3.*cos(a*3.+r*5.-uMotionTime)));
  vec3 slab = icePlates(mat2(3.2,2.4,-1.7,6.6)*p + .044*chip + 7.*seed);
  float bevel = iceLine(slab.x,.019,aa*4.8);
  float light = smoothstep(.44,.77,.44*drift+.31*f+.26*chip+.16*slab.z);
  float blade = .5+.5*cos(31.*a+6.*f+2.7*ripple);
  float reach = .864*u + .031*ripple + .090*(f-.5)+.047*(chip-.5);
  float d = r - reach;
  float band = .035+.093*blade+.08*light;
  float fan = smoothstep(-band-.05,-.02,d) * (1.-smoothstep(-.02,.022,d));
  float peak = iceLine(d+.026,.016+.018*light,aa)*(.36+.64*blade);
  float core = iceLine(d+.035+band,.012,aa)*(.26+.74*light);
  float wave = field ? .47 : .74+.26*cos(37.6991118*u);
  float bare = smoothstep(.02,.46,r) * (1.-smoothstep(.0,.053,d));
  float crust = smoothstep(.25,.68,.39*slab.y+.25*f+.22*chip+.17*slab.z);
  vec3 col = mix(vec3(.006,.054,.26),vMid,.18+.57*crust+.17*light);
  col = mix(col,vCore,min(1.,(peak+.58*core)*wave + bevel*(.18+.41*light)+.27*fan));
  float alpha = (.21+.20*crust+.34*bevel+.13*light)*(field?1.:.64);
  alpha += wave * (.52*fan+.42*peak+.36*core);
  return vec4(col,min(.94,alpha)*bare);
}

// Two broken blades wind down clockwise. A thin warm edge becomes visible
// in the last second while the marine remains clear inside the opening.
vec4 debtMark(vec2 p, float t){
  float r = length(p);
  float a = atan(p.y,p.x);
  float aa = max(.005,.7*fwidth(r));
  float k = fract((a-1.5707963)*.31830989);
  float grit = iceNoise(p*15.);
  float edge = smoothstep(.0,.13,k) * (1.-smoothstep(.91,1.,k));
  float span = 1.-smoothstep(.88-t,.99-t,k);
  float d = r - (.70+.052*sin(2.*a-uMotionTime*1.63) + .061*(grit-.5));
  float ice = iceLine(d,.078*edge+.014,aa)*edge;
  float silver = iceLine(d-.05*edge,.023,aa)*edge;
  float barb = iceLine(d+.10*sin(k*11.),.017,aa)*edge;
  float urgency = smoothstep(.65,.94,t);
  float wink = .5 + .5*cos(a*4.+uMotionTime*3.4);
  vec3 color = mix(vMid,vec3(1.,.16,.41),urgency);
  color = mix(color,vCore,clamp(silver+.24*wink,0.,1.));
  float glint = iceLine(d+.01,.038,aa) * iceLine(k-.91+t,.039,aa);
  float alpha = max(.27*ice,span*(.72*ice+.53*barb+.44*silver));
  return vec4(color,min(1.,alpha+glint));
}
`;
