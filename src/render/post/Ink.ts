import type { GraphicStrength } from '../lighting/GraphicSurface';

export const INK_STRENGTHS: Readonly<Record<GraphicStrength, readonly [number,number,number,number]>> = Object.freeze({
 subtle:[1.65,.75,.70,.22],medium:[2.0,.95,.84,.34],bold:[2.2,1.10,.94,.44],
});

/** Pixel-space, geometry-only ink shared by both tiers; merged into the grade pass. */
export const inkDeclarations = /* glsl */ `
uniform sampler2D tGeometry;
uniform vec2 inkPixel;
uniform float inkMode;
uniform float inkStrength;
uniform sampler2D combatOutlineIds;
uniform vec4 inkStyle; // actor width, prop width, opacity, crease strength
uniform float inkWear;
// SURFACE22 worn edges: the upper face of a convex architecture crease takes a broken light
// line instead of ink. World-anchored value noise breaks it into chips that do not crawl.
float inkWearLine=0.0;
float inkWearHash(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
float inkWearNoise(vec3 w){
 vec2 q=w.xz*2.1+vec2(w.y*1.7,-w.y*1.3),i=floor(q),f=fract(q);f=f*f*(3.0-2.0*f);
 return mix(mix(inkWearHash(i),inkWearHash(i+vec2(1,0)),f.x),mix(inkWearHash(i+vec2(0,1)),inkWearHash(i+vec2(1,1)),f.x),f.y);
}
vec3 inkNormal(vec2 e) {
 e=e*2.0-1.0;vec3 n=vec3(e,1.0-abs(e.x)-abs(e.y));
 if(n.z<0.0)n.xy=(1.0-abs(n.yx))*sign(n.xy);
 return normalize(n);
}
float combatSilhouette=0.;
// Sample only the identity channels for actor silhouettes and authored seams.
// Keep the two kernels separate: silhouettes reach further than plate seams.
void actorInk(vec2 uv, uvec2 center, out float edge, out float crease) {
 uint kind = center.y & 7u;
 uint region = center.y >> 3u;
 float committed = kind >= 4u ? texelFetch(combatOutlineIds, ivec2(int(center.x), 0), 0).r : 0.;
 // The silhouette is drawn inside the mesh. Keep colour in narrow claws
 // and wing tips at rest, then give a committed attack its full two pixels.
 float resting = inkStyle.x * (kind == 4u || kind == 5u ? .65 : 1.12);
 float width = mix(resting, 2., committed);
 edge = crease = 0.;
 for (int i = 0; i < 8; ++i) {
  float a = float(i) * .7853981634;
  vec2 q = clamp(uv + vec2(cos(a), sin(a)) * inkPixel * width, inkPixel, 1. - inkPixel);
  uvec2 ids = uvec2(texture2D(tGeometry, q).ba * 255. + .5);
  uint other = ids.y & 7u;
  // Close against clear pixels, never against priority overlays.
  if (ids.x != center.x && (other == 0u || (other != 7u && ids.x != 0u))) edge = 1.;
 }
 if (committed > .004) combatSilhouette = edge * committed;
 if (inkMode > 1.5 && region != 28u && region != 30u) {
  for (int i = 0; i < 4; ++i) {
   float a = float(i) * 1.5707963268;
   vec2 q = clamp(uv + vec2(cos(a), sin(a)) * inkPixel, inkPixel, 1. - inkPixel);
   uvec2 ids = uvec2(texture2D(tGeometry, q).ba * 255. + .5);
   uint adjacent = ids.y >> 3u;
   if (ids.x == center.x && (ids.y & 7u) == kind && adjacent != region && adjacent != 28u && adjacent != 30u)
    crease = max(crease, (region == 29u || adjacent == 29u) ? .55 : .10);
  }
 }
}

// The depth and normal must describe the one-pixel crease probe. Its
// screen position still matters even when a wider edge probe hits the
// same texel, since viewPosition reconstructs the ray through that point.
void majorCrease(vec2 q, float depth, vec3 p, vec3 normal, vec2 encodedNormal, float strength, inout float crease) {
 vec3 neighborNormal=inkNormal(encodedNormal);
 float bend=1.0-dot(normal,neighborNormal);
 if(bend<=.24)return;
 vec3 delta=viewPosition(q,depth)-p;
 float plane=dot(delta,normal);
 float major=smoothstep(.24,.52,bend)*smoothstep(.0025,.012,abs(plane));
 if(inkWear>.5){
  vec3 inkUp=vec3(cameraWorld[0][1],cameraWorld[1][1],cameraWorld[2][1]);
  float wearSide=inkWear*step(plane,-.0015)*step(dot(neighborNormal,inkUp)+.15,dot(normal,inkUp));
  if(wearSide>.5){inkWearLine=max(inkWearLine,major*strength);return;}
 }
 crease=max(crease,major*strength);
}

// On the default bold pass, depth differences below 2 cm cannot contribute
// an edge. Probe four depths at a time and defer the four diagonal identity
// reads and plane reconstructions until their group could actually draw ink.
bool inkDepthStep(vec4 samples, float centerZ) {
 vec4 ndc=samples*2.-1.;
 vec4 z=(projectionInverse[2].z*ndc+projectionInverse[3].z) /
        (projectionInverse[2].w*ndc+projectionInverse[3].w);
 return any(greaterThan(abs(z-centerZ),vec4(.0199)));
}

// majorCrease needs at least 2.5 mm of separation from the center plane.
// For a neighbor with homogeneous position H, the signed distance times
// H.w is dot(n, H.xyz - p*H.w). The center cancels, leaving only the
// one-pixel offsets and depth differences. Test all four without dividing
// and leave 0.25 mm for rounding in the full reconstruction.
bool possibleCrease(vec4 taps,float depth,vec3 p,vec3 n) {
 vec2 axis=2.*inkPixel*vec2(projectionInverse[0].x,projectionInverse[1].y)*n.xy;
 float slope=2.*(n.z*projectionInverse[2].z-dot(p,n)*projectionInverse[2].w);
 vec4 w=projectionInverse[2].w*(2.*taps-1.)+projectionInverse[3].w;
 vec4 gap=(taps-depth)*slope+vec4(axis,-axis);
 return any(greaterThan(abs(gap),.00225*w));
}

float boldStep(vec2 q,float d,vec3 p,vec3 n,vec4 neighbor) {
 uint kind=uint(neighbor.w*255.+.5)&7u;
 if(kind==7u||(kind!=0u&&neighbor.z==0.))return 0.;
 vec3 delta=viewPosition(q,d)-p;
 return smoothstep(.02,.065,abs(delta.z))*smoothstep(.006,.018,abs(dot(delta,n)));
}

// For an undistorted texel and 1.1 px stroke, the nearest samples are
// exactly the adjacent texels. Reconstruct the authored subpixel positions
// for the edge and the one-pixel positions for the worn bevel separately.
void boldArchitecture(vec2 uv,vec3 p,vec4 center,float depth,out float edge,out float crease) {
 vec4 a=vec4(textureLodOffset(tDepth,uv,0.,ivec2(1,0)).x,textureLodOffset(tDepth,uv,0.,ivec2(0,1)).x,
             textureLodOffset(tDepth,uv,0.,ivec2(-1,0)).x,textureLodOffset(tDepth,uv,0.,ivec2(0,-1)).x);
 vec4 b=vec4(textureLodOffset(tDepth,uv,0.,ivec2(1,1)).x,textureLodOffset(tDepth,uv,0.,ivec2(-1,1)).x,
             textureLodOffset(tDepth,uv,0.,ivec2(-1,-1)).x,textureLodOffset(tDepth,uv,0.,ivec2(1,-1)).x);
 vec3 n=inkNormal(center.xy);
 edge=crease=0.;
 bool useAxis=inkDepthStep(a,p.z);
 if(possibleCrease(a,depth,p,n)||useAxis){
   ${[[1,0],[0,1],[-1,0],[0,-1]].map(([i,j],k)=>`{
     vec4 hit=textureLodOffset(tGeometry,uv,0.,ivec2(${i},${j}));
     vec2 axis=vec2(${i}.,${j}.)*inkPixel;
     if(useAxis)edge=max(edge,boldStep(uv+axis*inkStyle.y,a[${k}],p,n,hit));
     if(hit.xy!=center.xy && abs(hit.z*255.-center.z)<.5 && abs(hit.w*255.-2.)<.5)
       majorCrease(uv+axis,a[${k}],p,n,hit.xy,1.,crease);
   }`).join('\n')}
 }
 if(inkDepthStep(b,p.z)){
   vec2 diag=inkPixel*(inkStyle.y*.7071067812);
   ${[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j],k)=>`
   edge=max(edge,boldStep(uv+diag*vec2(${i}.,${j}.),b[${k}],p,n,textureLodOffset(tGeometry,uv,0.,ivec2(${i},${j}))));`).join('\n')}
 }
}

void architectureInk(vec2 uv, vec3 p, vec4 center, float mode, float strength, out float edge, out float crease) {
 center.w=2.;
 edge=crease=0.;
 float width=inkStyle.y;
 // Both buffers use nearest filtering. A center within .125 texel of
 // the texel center and an offset difference of at most .25 texel
 // leave a margin even with distortion, clamping or upscaling.
 vec2 fromCenter=abs(fract(uv/inkPixel)-.5);
 bool sharedTaps=width>=.75 && width<=1.25 && all(lessThan(fromCenter,vec2(.125)));
 vec3 normal=vec3(0.0,0.0,1.0);if(mode>1.5)normal=inkNormal(center.xy);
 for(int i=0;i<8;i++) {
  float a=float(i)*.7853981634;
  vec2 axis=vec2(cos(a),sin(a))*inkPixel;
  vec2 q=clamp(uv+axis*width,inkPixel,1.0-inkPixel);
  vec4 neighbor=texture2D(tGeometry,q);
  bool sameSurface=abs(neighbor.z*255.-center.z)<.5 && abs(neighbor.w*255.-center.w)<.5;
  neighbor.z*=255.0;
  neighbor.w=float(uint(neighbor.w*255.0+.5)&7u);
  float different=step(.5,abs(center.z-neighbor.z));
  // Silhouettes close against clear pixels but never against priority overlays.
  float surface=(neighbor.w==0.0 || (neighbor.w<7.0 && neighbor.z>.5))?1.0:0.0;
  float d=texture2D(tDepth,q).x;
  if(mode<1.5) {
   float dz=abs(viewPosition(q,d).z-p.z);
   edge=max(edge,mix(smoothstep(.10,.25,dz),smoothstep(.05,.15,dz),strength)*surface);
   continue;
  }
  vec3 delta=viewPosition(q,d)-p;
  if(sharedTaps && (i&1)==0 && strength>.01 && sameSurface && neighbor.xy!=center.xy) {
   majorCrease(clamp(uv+axis,inkPixel,1.-inkPixel),d,p,normal,neighbor.xy,strength,crease);
  }
  float depthEdge=smoothstep(.10,.25,abs(delta.z));
  float graphicDepth=smoothstep(.02,.065,abs(delta.z))*smoothstep(.006,.018,abs(dot(delta,normal)));
  depthEdge=mix(depthEdge,graphicDepth,strength);
  edge=max(edge,depthEdge*surface);
  if(strength<1.0&&different<.5&&surface>.5&&abs(center.w-neighbor.w)<.5) {
   float bend=1.0-dot(normal,inkNormal(neighbor.xy));
   float plane=abs(dot(delta,normal));
   crease=max(crease,smoothstep(.22,.55,bend)*smoothstep(.007,.04,plane)*(1.0-strength));
  }
 }
 // Off-center samples and wider styles need separate crease lookups.
 if(mode>1.5&&strength>.01 && !sharedTaps) {
  for(int i=0;i<4;i++) {
   float a=float(i)*1.5707963268;vec2 q=clamp(uv+vec2(cos(a),sin(a))*inkPixel,inkPixel,1.0-inkPixel);
   vec4 neighbor=texture2D(tGeometry,q);neighbor.zw*=255.0;
   if(abs(neighbor.z-center.z)<.5 && abs(neighbor.w-center.w)<.5 && neighbor.xy!=center.xy) {
    majorCrease(q,texture2D(tDepth,q).x,p,normal,neighbor.xy,strength,crease);
   }
  }
 }
}

float inkCoverage(vec2 uv, float depth, vec4 center) {
 combatSilhouette=0.;
 inkWearLine=0.0;
 uvec2 ids=uvec2(center.zw+.5);
 uint kind=ids.y&7u;
 bool outlined=kind>=2u && kind<7u && ids.x!=0u;
 bool actor=kind>2u;
 vec3 p=vec3(0.);
 float edge=0.,crease=0.;
 if(outlined) {
  p=viewPosition(uv,depth);
  if(actor)actorInk(uv,ids,edge,crease);
  // The default bold pass uses only graphic depth and major creases.
  // Give the compiler constants for all eight taps without another program.
  else if(inkMode==2. && inkStrength==1.){
   vec2 margin=min(uv,1.-uv);
   if(inkStyle.y==1.1 && all(greaterThan(margin,inkPixel*2.15)) &&
      all(lessThan(abs(fract(uv/inkPixel)-.5),vec2(.125))))
     boldArchitecture(uv,p,center,depth,edge,crease);
   else architectureInk(uv,p,center,2.,1.,edge,crease);
  }
  else architectureInk(uv,p,center,inkMode,inkStrength,edge,crease);
 }
 // Take the derivative across the entire quad. Returning earlier leaves
 // adjacent room edges sampling undefined values at uninked pixels.
 float edgeWidth=fwidth(edge);
 if(!outlined)return 0.;
 // Pixel-space geometry edges fade only into actual depth haze.
 float haze=1.0-smoothstep(35.0,80.0,-p.z)*.65;
 if(inkWearLine>0.0)inkWearLine*=smoothstep(.34,.58,inkWearNoise((cameraWorld*vec4(p,1.0)).xyz))*haze;
 if(!actor)edge*=1.0-.18*inkStrength*clamp(edgeWidth,0.0,1.0);
 return max(edge,crease*inkStyle.w)*haze*inkStyle.z;
}
`;

export const inkComposite = /* glsl */ `
 if(inkMode>.5) {
  float line=inkCoverage(uv,centerDepth,actorGeometry);
  // A worn lip can catch light even where it replaces the dark contour.
  if(line>0. || inkWearLine>0.) {
   float pitFade=actorClass<2.5?(1.0-pitDepth*.45):1.0;
   line*=pitFade;
   inkWearLine*=pitFade;
   // Hot effects stay above ink; the line inherits a restrained local light tint.
   float hotYield=1.0-smoothstep(1.1,2.4,max(color.r,max(color.g,color.b)));
   line*=actorClass==3.0?1.0:mix(hotYield,1.0,inkStrength*step(2.5,actorClass));
   vec3 neutralInk=min(color*.22,vec3(.008,.011,.016)+min(color,vec3(.55))*.06);
   vec3 boldInk=min(color*.25,vec3(.011,.014,.019)+shadowTint*.004+min(color,vec3(.55))*.018);
   vec3 contour=mix(neutralInk,boldInk,inkStrength);
   contour=mix(contour,contour*.65,step(2.5,actorClass));
   color=mix(color,contour,line);
   color=mix(color,color*1.48+vec3(.010,.012,.014),inkWearLine*(1.0-line)*.50);
  }
 }
`;
