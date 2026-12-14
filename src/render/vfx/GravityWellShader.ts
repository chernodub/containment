/** Both layers reuse the boon pass's tileable cell field, lighting and priority mask. */
export const gravityWellShader = /* glsl */ `
 // Project the same rotating gas onto the near side of a thin disk and its
 // bent far image. Stretch the cells along the flow, shearing faster inside.
 float plasma(vec2 disk, float radius, float phase){
   float turn=atan(disk.y,disk.x)*.159155;
   vec2 uv=vec2(turn-phase/(radius+.5),radius*.78);
   vec4 gas=texture2D(fractures,uv);
   vec4 threads=texture2D(fractures,uv*vec2(2.,2.7)+vec2(.13,gas.b*.11));
   return .14+.58*gas.b+.54*threads.b+.47*edge(threads.r,.055,.05);
 }

 vec4 gravityLens(vec2 pos, float phase){
   // Work in horizon radii. The source ring behind the shadow is deflected
   // radially before projection into the disk plane.
   // The disk fits a 2:1 card, so we can skip shading the empty poles.
   vec2 v=pos*vec2(3.5,1.75);
   float r=length(v);
   float aa=clamp(fwidth(r),.012,.09);
   float shadow=edge(r,1.,aa);
   vec2 farDisk=vec2(v.x,v.y*5.6)*max(.001,1.-.94/max(.01,r*r));
   float farR=length(farDisk);
   float arc=smoothstep(.88,1.22,farR)*edge(farR,2.38,1.04)*(1.-shadow);
   // The near lip sweeps across the lower face, obscuring part of the rim.
   vec2 nearDisk=vec2(v.x,(v.y+.07)*5.6);
   float nearR=length(nearDisk);
   float lip=edge(v.y,-.07,.08)*smoothstep(1.05,1.28,nearR)*edge(nearR,2.16,1.18);
   float hotSide=smoothstep(-1.9,1.35,-v.x);
   float farLight=arc*plasma(farDisk,farR,phase)*mix(.26,1.04,smoothstep(-.8,.4,v.y));
   float nearLight=lip*plasma(nearDisk,nearR,phase);
   float light=farLight+nearLight;
   float filament=arc*edge(abs(farR-1.42),.095,.075)+lip*edge(abs(nearR-1.43),.08,.09);
   float beam=(light+.64*filament)*(.62+1.05*hotSide);
   vec3 gas=mix(vec3(.97,.062,.007),vec3(1.8,.66,.11),smoothstep(.2,1.3,beam));
   gas+=vec3(2.5,2.1,1.7)*smoothstep(1.16,2.2,beam);
   float rim=abs(r-1.);
   float photon=edge(rim,.011,aa+.008)*(1.-.94*lip);
   float corona=exp(-6.*rim);
   vec3 halo=mix(vec3(.32,.13,.86),vec3(1.,.28,.032),smoothstep(-.9,.65,v.y));
   vec3 color=vec3(.001,.0006,.004)*shadow+gas*beam;
   color+=halo*(.48*corona+.068*exp(-2.2*rim))*(1.-.86*shadow);
   color+=photon*mix(vec3(.92,.56,1.85),vec3(3.1,1.78,.7),hotSide);
   return vec4(color,max(shadow,.72*min(1.,light)+.34*corona));
 }

 vec4 gravityWake(float r, float angle, float phase){
   // Wind a broken sheet of dust down to the contact point on the deck.
   vec2 uv=vec2(angle*.159155+.58*r-phase*.4,r+phase*.18);
   vec4 mist=texture2D(fractures,uv);
   vec4 grains=texture2D(fractures,vec2(uv.x*2.,r*3.2+phase*.31+.14*mist.b));
   float sweep=sin(3.*angle+11.*r-phase*9.+.8*mist.b);
   float curl=smoothstep(.15,1.26,sweep);
   float dust=grains.b*(.32+.68*mist.b);
   float streak=edge(grains.r,.058,.052)*smoothstep(.27,.75,mist.b);
   float glow=(.42*dust+1.25*streak)*curl;
   float shade=edge(r,.53,.42);
   vec3 color=vec3(.012,.006,.034)*shade+vec3(.13,.05,.38)*dust*(.1+.36*curl);
   color+=vec3(1.1,.38,.086)*glow;
   return vec4(color*smoothstep(.15,.43,r),.88*shade);
 }
`;
