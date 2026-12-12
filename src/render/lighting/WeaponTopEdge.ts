import * as T from 'three';

/** A restrained highlight on the upward-facing receiver edge. */
export function weaponTopEdge(root:T.Object3D):void {
  // Articulated parts share a material and are authored in a common
  // coordinate frame. Do not let the first child decide the highlight.
  const bounds = new T.Box3();
  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    bounds.union(object.geometry.boundingBox!);
  });
  if (bounds.isEmpty()) return;
  const threshold=T.MathUtils.lerp(bounds.min.y,bounds.max.y,.84);
  root.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(!(material instanceof T.MeshStandardMaterial)||material.userData.marineWeaponTopEdge)continue;
      material.userData.marineWeaponTopEdge=true;
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.onBeforeCompile=(shader,renderer)=>{
        previous.call(material,shader,renderer);
        shader.uniforms.weaponEdgeHeight={value:threshold};
        shader.vertexShader='varying float weaponHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nweaponHeight=position.y;');
        shader.fragmentShader='varying float weaponHeight;uniform float weaponEdgeHeight;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>', `
const vec3 weaponLuma=vec3(.2126,.7152,.0722);
float topEdge=smoothstep(weaponEdgeHeight-.015,weaponEdgeHeight,weaponHeight)
  *smoothstep(.45,.85,dot(normal,viewMatrix[1].xyz));
// Retain the enamel hue in dark rooms and roll off bright highlights
// without clipping individual channels or desaturating the emitter.
vec3 finish=outgoingLight+.12*diffuseColor.rgb;
float weaponLight=dot(finish,weaponLuma);
outgoingLight=finish/(1.+max(0.,weaponLight-.28)*1.45)
  +vec3(.07,.085,.10)*topEdge;
#include <opaque_fragment>`);
      };
      material.customProgramCacheKey=()=>key+':marine-weapon-edge-v3';
      material.needsUpdate=true;
    }
  });
}
