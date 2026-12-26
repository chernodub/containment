import * as T from 'three';
import type { ElitePowerId } from '../game/enemies/elitePowers';
import { submitInstances, uploadPrefix } from './InstanceUploads';

const marks: Record<ElitePowerId | 'shield', number> = {lance:0, ring:1, charge:2, link:3, shield:4, mend:5};

/** A single HUD batch at the same camera depth as the health rails. */
export class EliteMarks {
  readonly mesh:T.InstancedMesh<T.PlaneGeometry,T.ShaderMaterial>;
  private readonly symbols:T.InstancedBufferAttribute;
  private count=0;

  constructor(capacity:number) {
    const geometry=new T.PlaneGeometry(1,1);
    this.symbols=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('symbol',this.symbols);
    const material=new T.ShaderMaterial({
      depthWrite:false, depthTest:false, toneMapped:false,
      vertexShader:`
        attribute vec2 symbol;
        varying vec2 mark;
        varying vec2 p;
        void main(){
          mark=symbol;
          p=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 mark;
        varying vec2 p;
        void main(){
          vec2 a=abs(p);
          if(a.x+a.y>1.64)discard;
          float d;
          if(mark.x<.5){
            // Diagonal lance with a broad, barbed head.
            vec2 q=vec2(p.x+p.y,abs(p.x-p.y))*.7071;
            float head=max(q.y*.95+q.x*.52-.52,.03-q.x-.46*q.y);
            d=min(head,max(abs(q.x+.34)-.57,q.y-.13));
          }else if(mark.x<1.5){
            d=abs(length(p)-.55)-.17;
          }else if(mark.x<2.5){
            d=max(abs(abs(p.x+.62*a.y-.19)-.40)-.21,a.y-.64);
          }else if(mark.x<3.5){
            // Two open chain links with a common pin.
            vec2 q=abs(vec2(p.x+p.y,p.x-p.y)*.7071);
            float loops=abs(length(vec2(q.x-.56,q.y))-.30)-.11;
            d=min(max(loops,.39-q.x),max(q.x-.49,q.y-.11));
          }else if(mark.x>4.5){
            // Four open lobes around the healing channel.
            d=min(max(a.x-.18,a.y-.69),max(a.y-.18,a.x-.69));
          }else{
            d=max(max(a.x-.61,p.y-.65),max(-p.y+.72*a.x-.79,-p.y-.77));
          }
          vec3 ink=mix(vec3(1.,.51,.19),vec3(1.,.89,.63),mark.y);
          vec3 base=mix(vec3(.006,.010,.012),vec3(.29,.033,.01),mark.y);
          if(mark.x>4.5){
            base=vec3(.008,.066,.049);
            ink=mix(vec3(.39,.91,.53),vec3(.89,1.,.69),mark.y);
          }
          gl_FragColor=vec4(mix(base,ink,1.-smoothstep(-.05,.05,d)),1.);
          #include <colorspace_fragment>
        }`
    });
    this.mesh=new T.InstancedMesh(geometry,material,capacity);
    this.mesh.name='elite-power-marks';
    this.mesh.renderOrder=1003;
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.count=0;
  }

  add(matrix:T.Matrix4,id:keyof typeof marks,lit:boolean) {
    this.mesh.setMatrixAt(this.count,matrix);
    this.symbols.setXY(this.count++,marks[id],lit?1:0);
  }

  flush() {
    submitInstances(this.mesh,this.count);
    uploadPrefix(this.symbols,this.count);
    this.count=0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
