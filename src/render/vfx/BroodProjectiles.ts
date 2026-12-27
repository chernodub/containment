/** Branches of the existing hostile projectile and windup material.
 * Each body occupies one pooled quad and a single material slot. */
export const BROOD_PROJECTILES = /* glsl */ `
// Rigid, striated spine with two smaller backward-facing barbs. The
// paler face follows the length of the shaft, leaving a dark underside.
vec4 shedSpine(vec2 p) {
 float u = p.x * .5 + .5;
 float y = p.y + .10 * (1.-p.x*p.x);
 float root = smoothstep(.015,.33,u);
 float taper = 1.-smoothstep(.42,.99,u);
 float width = (.112+.39*root)*taper;
 float spine = max(abs(y)-width, abs(p.x)-.962);
 float hooks = abs(y)-(.61-.82*p.x);
 float hook = max(max(hooks,.05-p.x-.56*abs(y)),p.x-.59);
 float edge = min(spine,hook);
 float aa = clamp(.64*fwidth(edge),.031,.16);
 float cut = 1.-smoothstep(-aa,aa,edge);
 float bands = smoothstep(-.8,.12,sin(53.*u-3.5*abs(y)));
 float stripe = smoothstep(.17,.48,u)*(1.-smoothstep(.49,.69,u))*bands;
 float light = smoothstep(-.34,.5,y+.24);
 vec3 chitin = mix(vec3(.29,.012,.014),vec3(.98,.28,.036),light);
 chitin *= 1.-.49*stripe;
 vec3 ridge = mix(chitin,vec3(1.,.79,.31),smoothstep(.50,.83,u));
 float glint = 1.-smoothstep(.034,.18,abs(y-.06-.12*width));
 vec3 color = mix(ridge,vec3(1.,.95,.62),glint);
 float rim = 1.-smoothstep(-.17,.0,edge);
 color = mix(vec3(.075,.008,.012),color,max(rim,.79*glint));
 // A translucent barbule trails the root.
 float wake = (1.-root)*(1.-smoothstep(.05,.35,abs(y-.19*sin(7.*u))));
 return vec4(color, max(.42*wake,cut));
}

// A viscous shell separates from the mortar with a stretched stalk.
// Follow the flight clock so a slowed shell does not boil in place.
vec4 mortarGlob(vec2 p, float time, float tail) {
 vec2 q = vec2((p.x-.073*tail)*(1.+tail*.42),p.y);
 float swell = .038*sin(q.x*8.+time)*cos(q.y*11.-time);
 float r = length(q)+swell;
 float stalk = abs(q.y+.058*sin(6.*q.x+time))-.062-.64*smoothstep(-1.16,-.25,q.x);
 float bud = length(vec2((q.x+1.09)*1.15,q.y-.29-.072*sin(time)))-.121;
 bud = min(bud,length(q+vec2(.91,.42+.074*cos(time)))-.072);
 float skin = min(r-.86,mix(1.,min(bud,max(stalk,abs(p.x+.56)-.33)),tail));
 float aa = clamp(.68*fwidth(skin),.025,.082);
 float z = sqrt(max(0.,1.-r*r));
 float light = clamp(.61*z + q.y*.58 - q.x*.29,.0,1.);
 vec3 liquid = mix(vec3(.019,.053,.012),vec3(.44,.67,.031),light);
 float strand = sin(q.x*17.+2.8*sin(q.y*6.-time)+q.y*5.+time);
 vec2 core = q - vec2(.11+.06*sin(time),-.05+.046*cos(time));
 float yolk = 1.-smoothstep(.195,.372,length(core)-.059*strand);
 liquid = mix(liquid,vec3(.95,1.,.57),yolk);
 float gas = min(length(core+vec2(.36,.23))-.089,length(q-vec2(.31,.38))-.103);
 float rim = 1.-smoothstep(.007,.088,abs(r-.654));
 float lace = max(1.-smoothstep(.005,.046,abs(gas)),rim*.63);
 liquid = mix(liquid,vec3(.78,1.,.26),lace);
 float glint = length((q-vec2(-.28,.39))*vec2(.92,1.66));
 liquid = mix(liquid,vec3(.97,1.,.83),1.-smoothstep(.09,.207,glint));
 liquid = mix(liquid,vec3(.67,.89,.24),.83*smoothstep(.72,1.05,abs(q.x)));
 vec3 color = mix(vec3(.012,.036,.012),liquid,1.-smoothstep(-.124,-.031,skin));
 return vec4(color,1.-smoothstep(-aa,aa,skin));
}

// The curved tongue stretches under its own weight until it necks and
// separates. Preserve a clear rim and a streak of reflected light on one side.
vec4 mortarJet(vec2 p, vec3 jet) {
 float span = jet.x, t = jet.y;
 float u = clamp((p.x+span)/max(.06,2.*span),0.,1.);
 float neck = 1.-smoothstep(.21,.60,t);
 float lock = smoothstep(.0,.48,span);
 float bend = lock * (jet.z-.46) * 2. * u * (1.-u) * (1.7+.3*sin(9.*u+t*5.));
 float y = p.y-bend;
 float x = (p.x-span)/(1.-span);
 float bead = length(vec2(x*(1.+.51*min(0.,max(x,-.78))*lock),y))-(.66+.059*sin(y*5.+4.*jet.z));
 float width = .91-.88*smoothstep(.04,.76,u)+.41*smoothstep(.60,.97,u);
 float slit = .15*sin(9.*u+7.*jet.z)*sin(3.14*u);
 float root = length(vec2((p.x+span)/(1.-span),y))-.96*neck;
 float sheet = max(abs(y)-(width+slit)*neck,abs(p.x)-span);
 float skin = min(min(bead,root),sheet);
 float aa = clamp(.67*fwidth(skin),.025,.23);
 // Keep the sunlit edge narrow as the darker core pulls free.
 float gleam = abs(y-.33+.05*sin(7.*p.x+jet.z*2.7));
 float light = clamp(.34-.39*y+slit+jet.z*.21,.05,1.);
 vec3 col = mix(vec3(.023,.078,.006),vec3(.52,.82,.057),light);
 float gloss = (1.-smoothstep(.01,.17+aa,gleam)) * smoothstep(.05,.46,u);
 col = mix(col,vec3(.94,1.,.51),max(.66*gloss,.31*(1.-smoothstep(-.45,-.03,bead))));
 col = mix(vec3(.032,.114,.018),col,1.-smoothstep(-.17,.09,skin));
 float fade = .96 - .83*lock*(1.-smoothstep(.0,.77,u));
 return vec4(col,fade*(1.-smoothstep(-aa,aa,skin)));
}

// Two pairs pull apart from the same socket before they are shed. Keep
// light off the middle of the fan. Four world lanes mark actual danger.
vec4 quillRack(vec2 p, float charge) {
 float x = p.x*.5+.5, y = abs(p.y);
 float open = smoothstep(0.,1.,charge);
 float spread = .49+.51*open;
 float inner = abs(y-(.052+.32*x)*spread);
 float outer = abs(y-(.18+.79*x)*spread);
 float tip = .55+.39*open;
 float width = .12*(1.-smoothstep(.28,tip,x));
 float dart = min(max(inner-width, x-tip),max(outer-width,x-tip+.105));
 float edge = 1.-smoothstep(.01,.094,dart);
 float spine = 1.-smoothstep(-.08,.025,dart);
 vec3 color = mix(vec3(.69,.049,.008),vec3(1.,.76,.22),spine);
 color = mix(color,vec3(1.,.96,.78),spine*open);
 return vec4(color,edge*smoothstep(.02,.26,x)*(.43+.56*open));
}
`;
