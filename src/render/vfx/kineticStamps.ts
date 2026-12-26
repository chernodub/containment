/**
 * Two lengthwise brush strokes in the shared, prewarmed stamp material.
 * +X runs downrange. A fixed seed keeps the cuts planted in the metal
 * while the highlight travels through them. All values are linear RGB,
 * before the pool applies the flash limit, fade and hostile priority mask.
 */
export const KINETIC_STAMPS = /* glsl */ `
float kNotch(float x, float seed){
  float cell = floor(x);
  return mix(sHash(vec2(cell, seed)), sHash(vec2(cell + 1., seed)), fract(x)) * 2. - 1.;
}

float kStroke(float d, float halfWidth, float aa){
  return 1. - smoothstep(halfWidth - aa, halfWidth + aa, abs(d));
}

// A white compression spine, two torn copper flanks and a cool undercut.
// The sheaths separate and fold back as the hard core burns off.
vec4 kineticRail(vec2 p, float t, float seed, float erode){
  float u = p.x * .5 + .5;
  float aa = max(.0025, fwidth(p.y) * .75);
  float side = sign(p.y);
  float salt = seed * 17. + side * 4.;
  float head = min(1.13, .30 + t * 12.5);
  float tail = smoothstep(.49, 1., t) * .88;
  float along = smoothstep(tail, tail + .045, u) * (1. - smoothstep(head - .12, head, u));
  float flare = (1. - smoothstep(.0, .25, u)) * smoothstep(0., .05, u);
  float heat = 1. - smoothstep(.20, .84, t);
  float cut = kNotch(u * 26. - t * 1.8, salt);
  float burr = kNotch(u * 81. - t * 6., salt + 4.);
  float axis = .009 * sin(52. * u - 5. * t + seed * 14.) * (1. - heat);
  float y = abs(p.y - axis);
  float taper = (.74 + .26 * (1. - u) + .27 * flare) * sqrt(along);
  float radius = (.048 + .152 * heat) * taper;
  float bite = kNotch(u * 42. - 4.2 * t + y * 1.8, salt + 7.);
  float spine = kStroke(y, radius * (.37 + cut * .096 + bite * .09), aa);
  float body = kStroke(y, radius * (.85 + cut * .21 + burr * .055 + .23 * bite), aa);
  float rim = kStroke(y, radius * (1.28 + cut * .21 + burr * .05 + bite * .28), aa);
  float hot = .5 + .5 * sin(u * 37. - 8. * t + seed);

  // The repeated cusps move along the shot. Each side sheds its own brush
  // hairs, with empty deck between them so the wake never reads as a bar.
  float flow = 6.7 * u - 1.56 * t + salt;
  float crest = fract(flow);
  float lift = (.05 + .29 * (1. - crest) * (1. - crest)) * smoothstep(0., .10, crest) * (1. - smoothstep(.80, 1., crest));
  float wave = (.18 + .26 * t + lift + .042 * cut + .025 * sin(u * 41. + salt)) * taper;
  float leading = (1. - smoothstep(.17, .87, crest)) * smoothstep(.015, .18, crest);
  float shellW = (.019 + .105 * leading + .013 * burr) * (1. - .82 * erode);
  float shell = kStroke(y - wave, shellW, aa) * (.28 + .72 * leading);
  float edge = kStroke(y - wave - shellW * .64, shellW * .26, aa) * leading;
  float scrape = y - (.34 + .28 * t + .095 * cut + .016 * burr) * taper;
  float thread = kStroke(scrape, .009 + .014 * hot, aa) * smoothstep(-.4, .45, cut);
  float fly = kStroke(y - wave * 1.46, .012, aa) * leading;
  float comb = fract(u * 46. - 3.2 * t + y * 1.32 + salt);
  float tooth = smoothstep(.78, .87, comb) * (1. - smoothstep(.87, 1., comb));
  float scratches = tooth * smoothstep(.15, .29, y) * (1. - smoothstep(.3, .46 + .15 * cut, y));
  scratches *= .36 + .64 * hot;
  float haze = exp(-y * y * 11.) * heat * .42;
  float burn = max(max(body, scratches), max(shell, max(thread, fly)));
  float bright = max(spine, edge);
  vec3 gunmetal = mix(vInk, vec3(.102, .144, .20), .26);
  vec3 copper = mix(vMid * vec3(.86, .23, .14), vMid, .08 + .69 * hot);
  copper *= .69 + .31 * smoothstep(-.44, .53, bite);
  vec3 color = mix(gunmetal, copper, clamp(burn + haze * .27, 0., 1.));
  color = mix(color, vCore, max(bright, max(thread, fly) * .8));
  float alpha = max(haze, max(rim * .94, max(burn, bright)));
  alpha *= along * (1. - smoothstep(.85, .99, y)) * (1. - erode * .72);
  return vec4(color, alpha);
}

float kFaultSpine(float u, float seed){
  return .172 * kNotch(u * 9., seed) + .062 * kNotch(u * 25., seed + 3.17);
}

// Slabs shear along a fixed, crooked seam. Independent triangular fractures
// root into the same cut. A moving ember follows its edge, never the floor.
vec4 kineticFault(vec2 p, float t, float seed, float erode){
  float u = p.x * .5 + .5;
  float salt = seed * 28. + 2.;
  float spine = kFaultSpine(u, salt);
  float y = p.y - spine;
  float aa = max(.004, fwidth(y) * .65);
  float taper = smoothstep(0., .055, u) * (1. - smoothstep(.73, 1., u));
  float cut = kNotch(u * 35., salt + 5.);
  float width = (.088 + .024 * cut + .025 * kNotch(u * 13., salt + 2.)) * taper;
  float branchSpace = 7. * u;
  float cell = floor(branchSpace);
  float h = sHash(vec2(cell, salt));
  float side = h < .5 ? -1. : 1.;
  float reach = .34 + .46 * abs(h - .5) * 2.;
  float root = (cell + .11) / 7.;
  float arm = fract(branchSpace) - .11;
  float v = arm / (.42 + .4 * h);
  float base = kFaultSpine(root, salt);
  float offset = v * reach + .09 * (1. - abs(2. * v - 1.));
  float notch = min(v, 1. - v) * .17 * kNotch(v * 5., salt + cell);
  float branch = abs(p.y - (base + side * offset + notch));
  float grown = smoothstep(-.02, .12, v) * (1. - smoothstep(.78, 1., v));
  float bw = max(.004, width * .76 * (1. - clamp(v, 0., 1.)));
  float armAA = max(.008, fwidth(branch) * .62);
  float crack = max(kStroke(y, width, aa), kStroke(branch, bw, armAA) * grown);
  float charred = max(kStroke(y, width * 1.58, aa), kStroke(branch, bw * 1.5, armAA) * grown);
  float lip = kStroke(y - width * 1.32, .012, aa) * smoothstep(-.55, -.44, cut);
  float hot = .5 + .5 * sin(u * 22. + seed * 9. - uMotionTime * 4.);
  float pulse = smoothstep(.42, .98, hot);
  float ember = kStroke(y + .28 * width, width * (.12 + .22 * pulse), aa);
  ember = max(ember, kStroke(branch, bw * .40, armAA) * grown * .74);
  float openFront = min(1.14, .12 + t * 4.8);
  float mask = (1. - smoothstep(openFront - .14, openFront, u)) * (1. - erode);
  float heat = (.5 + .5 * pulse) * (1. - smoothstep(.58, .98, t));
  vec3 color = mix(vInk * .62, vec3(.27, .32, .40), lip);
  color = mix(color, vMid * vec3(.97, .44, .20), crack * heat);
  color = mix(color, vCore, ember * heat);
  float contact = exp(-y * y * 6.) * .46;
  float alpha = max(contact, max(charred, lip * .8)) * mask * taper;
  return vec4(color, alpha * (1. - smoothstep(.88, 1., abs(p.y))));
}
`;
