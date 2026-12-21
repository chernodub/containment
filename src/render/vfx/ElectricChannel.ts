/** Filter the signed distance before taking its absolute value. A thin
 * filament shares its energy across the pixel instead of winking out. */
export const filamentShader = `
float filamentCoverage(float offset, float radius) {
  float aa=max(radius*.36, .55*fwidth(offset));
  return (1.-smoothstep(radius-aa,radius+aa,abs(offset)))*min(1.,1.5*radius/aa);
}
`;

/** Strip coordinates shared by the live conduit and the airborne discharge.
 * Signed width s runs across the strip, v along it from 0 to 1. Keeping the
 * detail in metres gives a short hop the same kink scale as a long bus. */
export const electricChannelShader = `
${filamentShader}
float arcHash(vec2 p){
 p=fract(p*vec2(123.34,456.21));
 p+=dot(p,p+45.32);
 return fract(p.x*p.y);
}
float electricLeader(float x,float seed){
 vec2 p=vec2(floor(x),seed);
 return 2.*mix(arcHash(p),arcHash(p+vec2(1.,0.)),fract(x))-1.;
}
vec4 electricChannel(float s,float v,float along,float t,float seed,float width,vec3 tint){
   // Two scales of angular displacement. Both vanish at the native
   // contacts, with a second channel splitting away then rejoining.
   float arch=4.*v*(1.-v);
   float sweep=sin(t*22.+seed)*.42;
   float coarse=electricLeader(along*1.52,seed);
   float fine=electricLeader(along*4.8+sweep,seed+3.);
   float path=arch*(coarse*.37+fine*.15);
   float delta=s-path;
   float core=filamentCoverage(delta,width*.85);
   float sheath=max(0.,1.-abs(delta)/(width*3.7));
   float haze=max(0.,1.-abs(delta)*1.48);
   float fork=delta-arch*(.31+coarse*.16-.29*fine);
   float trace=filamentCoverage(fork,width*.38);
   vec3 channel=vec3(3.2,4.6,5.)*core+vec3(.08,.38,2.4)*sheath*sheath;
   vec3 light=channel+vec3(.32,.048,1.2)*haze*haze*haze+(tint+vec3(.38,.47,.86))*trace;
   return vec4(light,core*.8+trace*.36+haze*.08);
}
`;
