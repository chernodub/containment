/**
 * Views of burning fuel in the existing stamp draw. The same flow rises
 * through each tongue, pools on the deck or winds around an open storm eye.
 * All coordinates are local to the mark. Seeds never advance during its life.
 */
export const PYRO_STAMPS = /* glsl */ `
float fireNoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = vec2(sHash(i), sHash(i + vec2(1., 0.)));
  vec2 b = vec2(sHash(i + vec2(0., 1.)), sHash(i + vec2(1., 1.)));
  return mix(mix(a.x, a.y, f.x), mix(b.x, b.y, f.x), f.y);
}

// A broad painted shape and a finer, oblique breakup. Constant spatial noise
// transported by the current keeps the edge coherent from frame to frame.
float fireFlow(vec2 p){
  float a = fireNoise(p);
  float b = fireNoise(mat2(1.81, 1.47, -1.47, 1.81) * p + a * 0.78);
  return a * 0.71 + b * 0.29;
}

// Reserve the white-gold core for thin ridges. VFX palette colors are
// already linear and include their quality-dependent chromatic gains.
vec3 firePigment(float temperature){
  vec3 coal = mix(vInk, vMid * vec3(0.61, 0.26, 0.14), smoothstep(0.07, 0.30, temperature));
  vec3 orange = mix(coal, vMid * vec3(1., 0.79, 0.71), smoothstep(0.29, 0.49, temperature));
  vec3 amber = mix(orange, vCore * vec3(0.79, 0.41, 0.12), smoothstep(0.53, 0.75, temperature));
  return mix(amber, vCore, smoothstep(0.76, 0.91, temperature));
}

vec4 fireTongue(vec2 p, float seed, float erode){
  float time = uMotionTime * (1.66 + 0.48 * seed);
  float h = (p.y + 0.81) * 0.565;
  float sway = sin(h * 6.1 - time * 2.25 + 6.28 * seed);
  float curl = sin(h * 10.1 - time * 3.65 + 11.6 * seed);
  float bend = (0.32 * sway + 0.14 * curl) * h + (seed - 0.5) * 0.44 * h;
  vec2 q = vec2(p.x - bend, h);
  float flow = fireFlow(vec2(q.x * 2.9 + seed * 17.7, h * 2.45 - time + seed * 6.3));
  float ridge = fireNoise(vec2(q.x * 5.1 + 11.1 * seed + 0.65 * sway, h * 3.4 - time * 1.28));
  // The split shoulder and the short counter-flame remain rooted in a shared
  // belly. The travelling low-density pocket lifts a tip clear on the updraft.
  float body = 0.48 - abs(q.x) - h * 0.43 + 0.08 * sway * h;
  float side = 0.25 - abs(q.x - 0.41 + 0.12 * curl) - h * 0.40;
  float fork = 0.25 - abs(q.x + 0.45 - 0.11 * sway) - h * 0.33;
  float d = max(body, max(side, fork)) + (flow - 0.52) * (0.42 + 0.44 * h) + (ridge - 0.5) * 0.15;
  d = min(d, min((h - 0.05) * 1.98 - q.x * q.x * 0.67, 1.0 - h));
  d -= erode * (0.35 + 0.32 * (1.0 - h));
  float aa = clamp(fwidth(d) * 0.82, 0.008, 0.078);
  // Rolled shoulders disappear into the fuel before an upright card can
  // intersect the floor and leave a straight, cut-off bottom edge.
  float fringe = smoothstep(0.042, 0.19, h) * (1.0 - smoothstep(0.76, 0.99, max(abs(p.x), abs(p.y))));
  float mask = smoothstep(-aa, aa, d);
  float glow = (1.0 - smoothstep(0.0, 0.20, -d)) * (1.0 - smoothstep(0.2, 0.97, h));
  float stripe = 1.0 - smoothstep(0.016, 0.062, abs(flow - 0.56 + 0.27 * (ridge - 0.5)));
  float heat = 0.28 + d * 1.52 + (ridge - 0.5) * 0.37 + (0.39 - h) * 0.19 + stripe * 0.12;
  vec3 pigment = mix(vMid * vec3(0.73, 0.41, 0.24), firePigment(heat), mask);
  return vec4(pigment, fringe * (mask * 0.78 + glow * 0.18));
}

vec4 firePool(vec2 p, float seed, float erode){
  float r = length(p);
  float time = uMotionTime;
  vec2 site = p * 3.5 + vec2(9.7, 17.1) * seed;
  float crust = fireFlow(site);
  vec2 advection = vec2(0.29 * sin(1.7 * time + p.y * 6.7), time * 0.53);
  float flow = fireFlow(site * 1.38 + crust * 1.93 - advection);
  float scoria = fireNoise(site * 4.85 + flow * 2.71);
  float heat = 0.55 * flow + 0.36 * crust + 0.09 * scoria;
  // Dark islands of cooling oil interrupt the lit veins. The fringe is pinned
  // to the spill while the liquid within moves, including on an elongated dash.
  float shore = 0.81 - r + 0.43 * (crust - 0.5) + 0.13 * (flow - 0.5) - 0.18 * erode;
  float seam = abs(heat - 0.52 + 0.04 * sin(time * 2.1 + 12.0 * crust));
  float vein = 1.0 - smoothstep(0.010, 0.036 + fwidth(heat), seam);
  float edge = 1.0 - smoothstep(0.00, 0.042, abs(shore - 0.024));
  float body = smoothstep(0.44, 0.76, heat) * 0.6;
  float hot = max(vein * smoothstep(0.28, 0.63, flow), edge * smoothstep(0.18, 0.56, flow));
  float cover = smoothstep(-0.02, 0.014, shore) * (1.0 - smoothstep(0.90, 0.99, r));
  float crack = smoothstep(0.67, 0.87, scoria) * smoothstep(0.23, 0.51, heat);
  float heatBand = 0.08 + 0.65 * body + 0.48 * hot + 0.18 * crack;
  vec3 pigment = firePigment(heatBand * (1.0 - erode * 0.78));
  float glow = smoothstep(-0.17, 0.0, shore) * (1.0 - smoothstep(0.85, 0.99, r));
  pigment = mix(vMid * vec3(0.62, 0.38, 0.28), pigment, cover);
  return vec4(pigment, max(glow * 0.17, cover * (0.42 + 0.44 * max(body, hot))));
}

vec4 fireCorona(vec2 p, float seed, float erode){
  float r = length(p);
  float time = uMotionTime;
  // Radial shear draws the hot streaks out into swept flame fronts. Cartesian
  // advection avoids a polar seam and the central eye leaves footwork clear.
  float shear = 2.88 * r - time * 0.73 + seed * 6.28;
  vec2 q = mat2(cos(shear), sin(shear), -sin(shear), cos(shear)) * p;
  float a = atan(q.y, q.x + 0.00001);
  float fold = 3.0 * a + 0.71 * sin(2.0 * a - time * 0.76) + 0.31 * sin(5.0 * a + time);
  float wave = 0.5 + 0.5 * cos(fold);
  float eddy = fireFlow(q * 4.37 + vec2(seed * 6.0, time * 0.56));
  float dry = fireNoise(q * 13.6 + eddy * 1.7 + vec2(time * 0.70, seed * 3.5));
  float gust = fireNoise(q * 8.67 - eddy + vec2(seed * 4.1, time * 0.94));
  float heat = 0.64 * wave + 0.36 * eddy;
  float line = r - 0.71 - 0.062 * sin(fold) - 0.133 * (eddy - 0.5) + 0.023 * (gust - 0.5);
  float width = 0.104 * heat + 0.072 * (eddy - 0.31) + 0.039 * (dry - 0.5);
  float crest = width - abs(line) - 0.038 - 0.12 * erode;
  float under = 0.085 * (0.93 - heat) - abs(line + 0.14 + 0.066 * sin(a * 2.0 + time))
    - 0.037 + 0.052 * (gust - 0.5);
  float flecks = 0.045 * wave - abs(line - 0.107) + 0.077 * (dry - 0.87);
  // Long threads break away from the back of a wave. A second edge slides
  // the other way across the body and opens small, dark pockets in hot fuel.
  float thread = 0.022 * heat - abs(line + 0.088 + 0.061 * (eddy - 0.5)) + 0.032 * (gust - 0.67);
  float split = abs(line + 0.052 * (wave - 0.35) + 0.071 * (gust - 0.5)) - 0.019 * (dry - 0.53);
  float front = max(min(crest, split), max(under, max(thread, flecks)) - 0.070 * erode);
  float aa = clamp(fwidth(front) * 0.85, 0.002, 0.032);
  float mask = smoothstep(-aa, aa, front);
  float glow = 1.0 - smoothstep(0., 0.126, -front);
  float feather = smoothstep(0.30, 0.49, r) * (1.0 - smoothstep(0.88, 0.99, r));
  float sunspot = 1.0 - smoothstep(0.01, 0.085, abs(eddy + 0.28 * (gust - 0.5) - 0.61));
  float stria = sin(191.0 * line + 8.6 * gust + 7.3 * dry - 2.64 * time);
  float temp = 0.30 + 0.18 * heat + front * 4.17 + 0.35 * (dry - 0.5) + 0.21 * sunspot;
  temp += 0.086 * stria * smoothstep(0.13,0.65,heat);
  vec3 pigment = mix(vMid * vec3(0.75, 0.47, 0.28), firePigment(temp), mask);
  return vec4(pigment, feather * (0.78 * mask + 0.19 * glow));
}

// A single advancing fan. The geometry scales to the native reach and arc,
// while the normalized angular coordinate keeps the ripples on their rays.
vec4 flashfireMark(vec2 p, float t, float seed, float erode){
  vec2 q = vec2(p.x * 0.642, 0.52 + p.y * 0.545);
  float r = length(q);
  float ray = q.x * 1.43 / max(0.055, q.y);
  float wind = uMotionTime * 1.5 + seed * 12.74;
  float sweep = clamp(1.0 - (t + 0.056 - 0.034 * ray) * 2.43, 0.0, 1.0);
  float head = 0.965 - 0.87 * sweep * sweep;
  float tail = smoothstep(0.028, 0.83, t) * (1.13 + 0.061 * ray);
  float curl = ray - r * 0.27 + t * 0.69;
  float flow = fireFlow(vec2(curl * 4.1 + wind, r * 5.2 - wind - t * 5.55));
  float eddy = fireNoise(vec2(curl * 10.1 + flow * 2.34, r * 7.7 - wind - t * 8.67));
  float brush = fireNoise(vec2(curl * 19.4 + flow * 2.71 + eddy * 1.2, r * 11.7 - wind - t * 8.6));
  float wake = 0.5 + 0.5 * cos(curl * 17.8 + flow * 4.61 + eddy * 0.83 + brush * 0.61);
  float streak = 0.5 + 0.5 * sin(curl * 51.2 + flow * 11.8 - eddy * 5.2 + brush * 2.26);
  float ledge = head - r + 0.143 * (flow - 0.50) + 0.13 * (wake - 0.50) + 0.061 * (brush - 0.55);
  float root = r - tail + 0.28 * (eddy - 0.45) - 0.083 * (1.0 - wake);
  float side = (1.0 - abs(ray) + 0.18 * (eddy - 0.52)) * min(0.31, r * 0.58);
  float shell = min(ledge, min(root, side));
  // A continuous, hot lip at the leading edge and long rents in its wake.
  float crest = 1.0 - smoothstep(0.015, 0.13, abs(ledge - 0.046));
  float flame = 0.159 * (wake - 0.38) + 0.30 * (flow - 0.41) + 0.068 * (eddy - 0.5);
  float fray = smoothstep(0.52, 0.84, 0.58 * brush + 0.42 * streak);
  float d = min(shell, flame + 0.078 * crest - fray * 0.055) - 0.12 * erode;
  float aa = clamp(fwidth(d) * 0.83, 0.002, 0.019);
  float mask = smoothstep(-aa, aa, d);
  float halo = 1.0 - smoothstep(0.0, 0.061, -d);
  float rim = 1.0 - smoothstep(0.0, 0.031, abs(ledge - 0.023));
  float temp = 0.20 + 0.21 * crest + 0.32 * rim + 0.21 * wake + 0.29 * (eddy - 0.51)
    + 0.12 * smoothstep(0.43, 0.69, brush) + 0.25 * smoothstep(0.79, 1.0, streak) + 0.93 * d;
  vec3 pigment = mix(vMid * vec3(0.82, 0.41, 0.11), firePigment(temp), mask);
  float trim = (1.0 - smoothstep(0.93, 1.0, max(abs(p.x), abs(p.y)))) * smoothstep(0.04, 0.19, q.y);
  return vec4(pigment, trim * (0.73 * mask + 0.21 * halo));
}

// A swept feather with its broad root tucked under the leading edge.
float fireFeather(vec2 p, vec2 base, vec2 tip, float width, float bow){
  vec2 axis = tip - base;
  float lengthSq = max(0.0001, dot(axis, axis));
  float t = clamp(dot(p - base, axis) / lengthSq, 0.0, 1.0);
  vec2 normal = vec2(-axis.y, axis.x) * inversesqrt(lengthSq);
  vec2 spine = base + axis * t + normal * (4.0 * bow * t * (1.0 - t));
  return width * (1.0 - t * t) - length(p - spine);
}

// Local +Y is the beak. Wings lead with the shoulder before the long outer
// feathers catch up. The two tails trail on a slower, asymmetric downbeat.
vec4 phoenixMark(vec2 p, float seed, float erode){
  float beat = uMotionTime * 8.4 + seed * 6.28;
  float lift = sin(beat);
  float sweep = sin(beat - 0.87);
  vec2 q = vec2(abs(p.x) / (0.875 + 0.097 * cos(beat)), p.y);
  float wind = fireFlow(vec2(p.x * 6.2 + seed, p.y * 5.5 + uMotionTime * 2.82));
  float plume = fireNoise(vec2(p.x * 12.5 + wind, p.y * 6.3 + uMotionTime * 3.17));
  q.y += 0.059 * (wind - 0.5) * smoothstep(0.28, 0.94, q.x);
  float body = 0.124 - length((p - vec2(0.0, 0.015)) * vec2(1., 0.42));
  float head = 0.082 - length((p - vec2(0., 0.32)) * vec2(1., 0.61));
  float beak = fireFeather(p, vec2(0.0, 0.34), vec2(0.0, 0.54), 0.045, -0.013);
  float crest = fireFeather(q, vec2(0.038, 0.35), vec2(0.21, 0.22), 0.038, -0.017);
  vec2 joint = vec2(0.39, 0.245 + lift * 0.084);
  vec2 tip = vec2(0.957, 0.32 + sweep * 0.226);
  float arm = fireFeather(q, vec2(0.064, 0.077), joint, 0.129, 0.038);
  float leading = fireFeather(q, joint - vec2(0.043, 0.026), tip, 0.077, 0.058);
  float wing = max(arm, leading);
  float quills = -1.0;
  float shafts = -1.0;
  for(int i = 0; i < 6; i++){
    float u = float(i) * 0.2;
    vec2 root = mix(vec2(0.125, 0.018), joint, u);
    vec2 end = vec2(0.39 + 0.55 * u, -0.39 + 0.62 * u + (0.11 + 0.11 * u) * sweep);
    float bow = 0.045 + 0.045 * (1.0 - u);
    float quill = fireFeather(q, root, end, 0.095 - 0.012 * u, bow);
    quills = max(quills, quill);
    shafts = max(shafts, quill - (0.071 - 0.012 * u));
  }
  vec2 tail = p;
  tail.x += (0.078 * sin(beat * 0.61 + p.y * 7.2) + 0.10 * (wind - 0.5)) * min(1.0, max(0., -p.y));
  float streamer = fireFeather(tail, vec2(0., -0.11), vec2(0., -0.93), 0.099, 0.014);
  tail.x = abs(tail.x);
  float fan = fireFeather(tail, vec2(0.041, -0.10), vec2(0.286, -0.70 + sweep * 0.10), 0.072, 0.068);
  float trunk = max(max(head, beak), max(body, crest));
  float shape = max(max(wing, quills), max(trunk, max(streamer, fan)));
  float d = shape + (wind - 0.54) * 0.024 - erode * 0.117;
  float aa = clamp(fwidth(d) * 0.76, 0.003, 0.016);
  float cover = smoothstep(-aa, aa, d);
  float glow = 1.0 - smoothstep(0., 0.061, -d);
  float gold = smoothstep(-0.02, 0.007, shafts) + smoothstep(0.018, 0.053, wing);
  float white = smoothstep(0.002, 0.044, trunk) + smoothstep(0.018, 0.064, streamer);
  float keel = 1.0 - smoothstep(0.004, 0.032, abs(q.x + q.y * q.y * 0.67 - 0.09));
  float heat = 0.33 + 1.84 * d + 0.26 * (plume - 0.5) + 0.20 * gold + 0.24 * white - 0.18 * keel;
  vec3 pigment = firePigment(heat);
  float eye = length((q - vec2(0.041, 0.355)) * vec2(1., 1.83));
  float ink = (1.0 - smoothstep(0.013, 0.024 + aa, eye)) + (1.0 - smoothstep(-0.009, 0.007, d)) * 0.58;
  pigment = mix(pigment, vInk, min(ink, 1.0));
  return vec4(mix(vMid, pigment, cover), 0.84 * cover + 0.15 * glow);
}

// A projected sphere with two churning flows. The hemisphere rotates under
// the convection cells. Beyond the limb, wind pulls flares into tapered jets.
vec4 solarMark(vec2 p, float seed, float erode){
  float time = uMotionTime;
  float r = length(p);
  float angle = time * 0.81 + seed * 6.28;
  vec2 n = p * 1.94;
  float nz = sqrt(max(0., 1.0 - dot(n,n)));
  vec2 longitude = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * vec2(n.x,nz);
  vec2 face = vec2(longitude.x + 0.42 * longitude.y, n.y - 0.34 * longitude.y);
  float roll = fireFlow(face * 2.45 + vec2(seed, -time * 0.32));
  float cells = fireNoise(face * 5.7 + roll * 2.47 + vec2(time * 0.41,seed));
  float rim = 1.0 - smoothstep(0.010,0.060,abs(r-0.494));
  float light = clamp(0.35 + nz * 0.58 - n.x * 0.24 + n.y * 0.17,0.,1.);
  float seam = 1.0 - smoothstep(0.011,0.058,abs(roll + 0.19 * cells - 0.60));
  float temp = 0.16 + light * 0.24 + roll * 0.34 + cells * 0.22 + seam * 0.28 + rim * 0.39;
  temp -= 0.16 * (1.0 - smoothstep(0.14, 0.37, roll + 0.23 * cells));
  vec3 globe = firePigment(temp);

  float shear = angle * 0.56 + r * 2.79;
  vec2 q = mat2(cos(shear),sin(shear),-sin(shear),cos(shear)) * p;
  float convection = fireFlow(q * 4.1 + vec2(seed * 3.2, time * 0.64));
  float jet = 0.37 + convection * 0.59 - r + 0.054 * (cells - 0.5);
  float arc = 0.021 - abs(jet + 0.080 + 0.036 * sin(13.4 * q.x + time));
  float d = max(jet, arc + 0.094 * (convection - 0.75)) - erode * 0.34;
  float aa = clamp(fwidth(d) * 0.69, 0.006, 0.053);
  float flare = smoothstep(-aa,aa,d);
  float disc = 1.0 - smoothstep(0.507,0.532,r + erode * 0.36);
  float haze = 1.0 - smoothstep(0.48,0.91,r);
  vec3 wind = firePigment(0.26 + 0.48 * convection + d * 1.46);
  vec3 pigment = mix(mix(vMid,wind,flare),globe,disc);
  float alpha = max(disc,flare * 0.74 + haze * 0.25);
  return vec4(pigment,alpha * (1.0 - smoothstep(0.87,0.99,r)));
}

// Project a tapered, twisting column onto the upright card. On the front
// half the winding bands are compressed at the sides, as on a cylinder.
// A separate foreshortened lip curls over the opening at the top.
vec4 fireWhirlMark(vec2 p, float seed, float erode){
  float time = uMotionTime;
  float phase = time * 2.31 + seed * 6.28;
  float h = clamp((p.y + 0.84) * 0.68,0.,1.16);
  float sweep = (0.154 * sin(phase + h * 3.9) + 0.072 * sin(phase * 1.56 - h * 8.3)) * h;
  float width = 0.115 + 0.53 * h * h;
  float x = (p.x - sweep) / width;
  float depth = sqrt(max(0.,1.0 - x * x));
  float azimuth = atan(x, depth + 0.0001);
  float flow = fireFlow(vec2(h * 5.2 + azimuth * 0.74 - phase * 0.51, x * 1.85 + seed * 8.17));
  float spray = fireNoise(vec2(p.x * 7.6 + flow * 1.67, h * 9.91 - time * 1.84));
  float scroll = h * 18.6 + 1.95 * azimuth - phase * 2.23 + 1.63 * (flow - 0.45);
  float wave = 0.5 + 0.5 * cos(scroll + 0.64 * (spray - 0.5));
  float strand = 0.5 + 0.5 * sin(2.0 * scroll + flow * 4.67);
  float side = width - abs(p.x - sweep) + (flow - 0.46) * 0.22 * h;
  float top = 0.463 - p.y + 0.28 * (spray - 0.45) + 0.061 * (wave - 0.5);
  float body = min(min(side,top),h - 0.032);
  float band = 0.169 * (wave - 0.57) + 0.22 * (flow - 0.44) + 0.069 * (strand - 0.5);
  vec2 mouth = vec2((p.x - sweep) * 1.48,(p.y - 0.485) * 4.76);
  float rim = 0.031 - abs(length(mouth) - 0.87) * 0.164 + 0.089 * (spray - 0.53)
    + 0.043 * (flow - 0.5) - 0.033 * max(0.,mouth.y);
  float jet = 0.14 * (flow - 0.43) - abs(side - 0.032) + 0.03 * (wave - 0.71);
  float d = max(max(min(body,band),rim), min(top + 0.27 * wave,jet)) - erode * 0.16;
  float aa = clamp(fwidth(d) * 0.72,0.004,0.031);
  float mask = smoothstep(-aa,aa,d);
  float halo = 1.0 - smoothstep(0.,0.081,-d);
  float trim = smoothstep(0.,0.092,h) * (1.0 - smoothstep(0.84,0.99,max(abs(p.x),abs(p.y))));
  float heat = 0.19 + 0.28 * wave + 0.14 * depth + 0.31 * (spray - 0.43) + 1.54 * d;
  heat += 0.14 * smoothstep(0.66,0.93,strand) + 0.13 * smoothstep(0.004,0.051,rim);
  vec3 pigment = mix(vMid * vec3(0.82,0.38,0.19),firePigment(heat),mask);
  return vec4(pigment,trim * (0.64 * mask + 0.18 * halo));
}

vec4 pyroStamp(float kind, vec2 p, float seed, float erode){
  if(kind < 3.5) return fireTongue(p, seed, erode);
  if(kind < 14.5) return firePool(p, seed, erode);
  return fireCorona(p, seed, erode);
}
`;
