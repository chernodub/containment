// Bind-space muscle bundles sit below the missing scutes. The creases fan
// out from the joint, leaving a torn, dark lip and a few wet tendon edges.
// Stage lighting, cold, camouflage, contact and dissolve still apply.
export const woundFinish = /* glsl */ `
if (broodWounds.x > 0.) {
  vec3 p = (finishPosition - woundSite.xyz) / woundSite.w;
  float edge = .27 + .48 * broodWounds.x + .26 * broodWounds.w - length(p);
  if (broodWounds.y > 0.) {
    // Separate left and right sockets and the centre of the mantle.
    vec3 q = finishPosition - vec3(.34, 2.18, 4.65);
    if (broodWounds.y != 2.) edge = max(edge, 1. - length(q / vec3(1.24,1.42,1.05)));
    q.y += 4.36;
    if (broodWounds.y >= 2.) edge = max(edge, 1. - length(q / vec3(1.24,1.42,1.05)));
    if (broodWounds.y >= 4.) edge = max(edge, 1. - length((finishPosition-vec3(.05,0.,4.7))/vec3(1.76,1.28,1.34)));
    p = vec3(finishPosition.x, abs(finishPosition.y)-1.9, finishPosition.z-4.7) * .78;
  }
  if (edge > -.19) {
    vec3 tissue = sin(p * vec3(8.,11.,14.) + 2. * sin(p.zxy * 6.));
    float fibre = p.y * 16. + p.z * 11. + p.x * p.y * 9. + tissue.z + .45 * tissue.y;
    float groove = sin(fibre) * .48 + sin(1.63*fibre + tissue.x) * .24 + tissue.x * .28;
    edge += dot(tissue,vec3(.065,.086,.051)) + .05*sin(37.*p.x + 23.*p.y);
    float wet = smoothstep(.44,.9,groove);
    float light = clamp(dot(outgoingLight,vec3(1.,1.4,.65)),0.,1.);
    vec3 muscle = mix(vec3(.095,.003,.022), vec3(.65,.071,.085), smoothstep(-.69,.55,groove));
    muscle *= .36 + .78 * light + .25 * rim;
    muscle += vec3(.56,.30,.15) * wet * (.12 + .85 * light + .46 * rim);
    muscle += vec3(.25,.095,.023) * broodWounds.z * actorFlashIntensity;
    vec3 cut = mix(vec3(.041,.003,.012),muscle,smoothstep(.03,.24,edge));
    outgoingLight = mix(outgoingLight,cut,smoothstep(-.09,.035,edge));
  }
}
`;
