import * as T from 'three';
import {litByMap} from './light';

/** Rolled sheet and replacement bearing pads. Coordinates are in deck metres,
 * so scuffing can follow the wheel gauge around the two loading turns. */
export function finishFreightDeck(model:T.Group){
 for(const name of ['apron','beds']){
  const mesh=model.getObjectByName(name);
  if(!(mesh instanceof T.Mesh))continue;
  const apron=name==='apron';
  const material=litByMap(new T.MeshStandardMaterial({
   name:'freight-'+name,vertexColors:true,
   roughness:apron ? .68 : .51,metalness:apron ? .17 : .32,
  }));
  material.userData.mapFinish=true;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
   compile.call(material,shader,renderer);
   // Both finishes share a program. Only the apron has sheet joints and wheel turns.
   shader.uniforms.freightApron={value:apron};
   shader.vertexShader='varying vec2 freight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    freight=(modelMatrix*vec4(transformed,1.)).xz;
   `);
   shader.fragmentShader=`
    varying vec2 freight;
    uniform bool freightApron;
    float lot(vec2 p){
     vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
     u+=dot(u,u.yzx+33.33);
     return fract((u.x+u.y)*u.z);
    }
    float grain(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(lot(i),lot(i+vec2(1,0)),f.x),
                mix(lot(i+vec2(0,1)),lot(i+1.),f.x),f.y);
    }
    float track(float d,float w){
     return 1.-smoothstep(w,w+.036,abs(d));
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=freight;
    float dirt=grain(p*2.7);
    float nick=grain(p*vec2(6.7,31.));
    float tooth=grain(mat2(.83,-.55,.55,.83)*p*vec2(24.,14.));
    diffuseColor.rgb*=.49+.42*dirt+.27*nick+.24*tooth;
    if(freightApron){
     // Broad staggered sheets. Each batch keeps a slightly different oxide
     // tone, with dirt in the bevels and polished edges on the exposed side.
     vec2 steel=vec2(4.78,2.54);
     vec2 cell=p/steel;
     cell.x+=.38*mod(floor(cell.y),3.);
     vec2 edge=fract(cell)*steel;
     vec2 gap=min(edge,steel-edge);
     float joint=min(gap.x,gap.y);
     float batch=lot(floor(cell));
     diffuseColor.rgb*=mix(vec3(.77,.8,.83),vec3(1.13,1.08,1.04),batch);
     diffuseColor.rgb*=.55+.45*smoothstep(.002,.021,joint);
     diffuseColor.rgb+=vec3(.087,.077,.061)*track(min(edge.x,edge.y)-.035,.006)*tooth;
     vec2 nut=abs(gap-vec2(.125,.127));
     diffuseColor.rgb*=1.-.52*track(length(nut),.019);
     diffuseColor.rgb*=1.-.18*track(joint,.066)*dirt;

     // One carrier swings north from the west dock, the other rounds the lift.
     vec2 court=p-vec2(5.4,10.43);
     vec2 ramp=p-vec2(26.85,20.07);
     float dock=abs(length(vec2(max(court.x,0.),court.y))-4.45)-1.21;
     float lift=abs(length(vec2(min(ramp.x,0.),ramp.y))-5.45)-1.06;
     float traffic=max((1.-smoothstep(1.,4.,-court.y))*track(dock,.135),
                       smoothstep(.5,4.,ramp.y)*track(lift,.155));
     float polish=max(track(dock-.042,.014)*(1.-smoothstep(1.,4.,-court.y)),
                      track(lift+.085,.012)*smoothstep(.5,4.,ramp.y));
     diffuseColor.rgb*=1.-traffic*(.18+.48*dirt)*(.44+tooth);
     diffuseColor.rgb+=vec3(.19,.144,.101)*polish*nick*tooth;

    }else{
     diffuseColor.rgb+=vec3(.066,.054,.043)*smoothstep(.65,.94,nick)*tooth;
    }
    // The feet of the two removed braces scoured through the open side.
    // These follow one line across both the liner and the adjacent street.
    vec2 fork=p-vec2(16.375,14.875);
    float slip=abs(fork.y-.04*fork.x+.02*dirt)-.78;
    float depth=smoothstep(-.4,.15,fork.x)*(1.-smoothstep(2.45,6.37,fork.x));
    float scrape=depth*track(slip,.212);
    diffuseColor.rgb*=1.-scrape*(.29+.35*dirt+.17*tooth);
    float flake=track(slip-.175,.013)+track(slip+.128,.005)*.64;
    diffuseColor.rgb+=vec3(.28,.183,.099)*depth*(flake*nick+track(slip,.09)*tooth*.36);
   `);
  };
  material.customProgramCacheKey=()=>key+':freight-steel';
  mesh.material=material;
 }
}
