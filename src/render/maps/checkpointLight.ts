import * as T from 'three';

/** A toppled flood throws a low fan across the cartridges. The floor catches
 * its footprint while the first map lamp lights the solid objects above it. */
export function fallenFlood(){
 const shape=new T.PlaneGeometry(3.65,3.8,40,40).rotateX(-Math.PI/2);
 const position=shape.getAttribute('position'),colors=[];
 for(let i=0;i<position.count;i++){
  const u=T.MathUtils.clamp(position.getX(i)/3.65+.5,0,1),offset=Math.abs(position.getZ(i));
  const edge=.22+u*1.35;
  const focus=1-T.MathUtils.smoothstep(offset,edge*.62,edge+.12);
  const energy=focus*(1-u)**1.4*T.MathUtils.smoothstep(u,0,.045);
  colors.push(energy*.64,energy*.79,energy);
 }
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const light=new T.Mesh(shape,new T.MeshBasicMaterial({
  transparent:true,blending:T.AdditiveBlending,vertexColors:true,
  depthWrite:false,fog:false,opacity:.66,
 }));
 light.name='fallen-flood';
 light.position.set(834.33/32+3.65/2,.016,533/32);
 light.userData.ragdollCollision=false;
 return light;
}
