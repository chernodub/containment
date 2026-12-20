import * as T from 'three';
import {litByMap} from './light';

/** Finish only the flush steel between the drains, rails and cover.
 * All distances below use plan units, including the tender's 82-unit gauge. */
export function finishLoadingApron(model:T.Group){
 const floor=model.getObjectByName('apron');
 if(!(floor instanceof T.Mesh))return;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'loading-apron',vertexColors:true,roughness:.65,metalness:.16,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 dock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   dock=(modelMatrix*vec4(transformed,1.)).xz*32.;
  `);
  shader.fragmentShader=`
   varying vec2 dock;
   float chip(vec2 p){
    vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
    u+=dot(u,u.yzx+33.33);
    return fract((u.x+u.y)*u.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(chip(i),chip(i+vec2(1,0)),f.x),
               mix(chip(i+vec2(0,1)),chip(i+1.),f.x),f.y);
   }
   float groove(float d,float w){
    return 1.-smoothstep(w,w+.8,abs(d));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=dock;
   vec2 rollAxis=mat2(.8,.6,-.6,.8)*p;
   float oxide=grain(rollAxis*.074),grit=grain(rollAxis*.86);
   float buff=grain((p+.18*rollAxis)*vec2(.033,.93));
   vec2 size=vec2(143.,83.);
   vec2 cell=(p-vec2(30.,380.))/size;
   cell.x+=.43*mod(floor(cell.y),3.);
   float lot=chip(floor(cell));
   vec2 rim=fract(cell)*size;
   vec2 g=min(rim,size-rim);
   float joint=min(g.x,g.y);
   float corner=min(joint,(g.x+g.y-6.)*.71);
   float rivet=length(g-vec2(6.6));
   vec3 base=diffuseColor.rgb;
   base*=mix(vec3(.74,.82,.92),vec3(1.09,1.04,.89),lot);
   base*=.39+.48*oxide+.37*grit+.26*buff;
   float damp=grain(p*.019);
   base*=mix(vec3(.58,.65,.76),vec3(1.19,1.16,1.10),damp);
   base*=.54+.46*smoothstep(-.4,.74,corner);
   base*=1.-.33*(1.-smoothstep(.1,6.,corner))*oxide;
   base+=vec3(.12,.133,.137)*grit*(groove(corner-1.1,.12)+groove(rivet-1.25,.04));
   base*=1.-.69*groove(rivet,.58);

   // Two opposed turns from the receiver to the tender, then out through
   // the west pressure door. A dragged shoe has scraped between the rails.
   float turn=smoothstep(494.,908.,p.x);
   float west=smoothstep(103.,367.,p.x);
   float lane=311.+141.*west+179.*turn;
   float slope=6.*sqrt(max(0.,west*(1.-west)))*.34+
               6.*sqrt(max(0.,turn*(1.-turn)))*.27;
   float tyre=abs(p.y-lane)*inversesqrt(1.+slope*slope)-41.;
   float traffic=1.-smoothstep(879.,991.,p.x);
   float scrub=grain(vec2(.12*p.x,.86*tyre));
   float roll=traffic*groove(tyre+oxide,7.3);
   float wet=traffic*(1.-smoothstep(6.,29.+8.*oxide,abs(tyre)));
   // Scuffed double on the inside wheel where the tender was backed
   // away and steered into its cradle. The tread skips over the polish.
   vec2 pivot=p-vec2(444.,654.);
   float radius=length(pivot);
   float trail=abs(radius-202.)-41.;
   float swing=smoothstep(-216.,-103.,pivot.x)*(1.-smoothstep(65.,220.,pivot.x))
               *(1.-smoothstep(-133.,-34.,pivot.y));
   float shadow=groove(trail,8.)*swing;
   float tread=smoothstep(.35,.8,cos(.97*p.x+.38*tyre));
   roll*=.76+.24*tread;
   base*=1.-shadow*(.14+.33*oxide+.13*tread);
   base*=1.-wet*.25-roll*(.18+.31*scrub+.21*oxide);
   base+=vec3(.165,.173,.18)*grit*traffic*(groove(tyre-5.,.35)+.56*groove(tyre+3.,.2))*scrub;
   vec2 cold=vec2(abs(p.x-928.),p.y-380.);
   float puddle=0.;
   if(cold.x<208. && cold.y<200.){
    float melt=grain(p*vec2(.26,.046));
    float ice=(1.-smoothstep(32.,125.,cold.y+oxide*32.))*(1.-smoothstep(94.,190.,cold.x));
    puddle=ice*smoothstep(.27,.58,melt*.7+damp*.3);
    base*=1.-puddle*.47;
    base+=vec3(.11,.18,.23)*puddle*buff*buff;
    float drag=(1.-smoothstep(62.,186.,cold.y))*step(0.,cold.y);
    float score=cold.x-30.+.028*cold.y;
    base*=1.-drag*groove(score,8.)*(.25+.49*melt);
    base+=vec3(.34,.32,.27)*drag*melt*grit*(groove(score+4.,.45)+groove(score-2.,.32));
    float rime=grain(rollAxis*.41+grit*.39);
    float flake=smoothstep(.52,.75,.49*melt+.27*rime+.24*grit);
    base=mix(base,vec3(.51,.81,.94),ice*flake*.7);
   }
   diffuseColor.rgb=base;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.20*wet+.076*grit+.23*puddle;
  `);
 };
 material.customProgramCacheKey=()=>key+':loading-apron';
 floor.material=material;
}
