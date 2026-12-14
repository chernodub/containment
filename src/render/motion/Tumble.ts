import * as T from 'three';
import type {DepthGame} from '../../DepthGame';
import type {ActorModel} from '../models';

/** Pivot about the thorax in root space. The native root and its shadow stay on the deck. */
export class Tumble {
  private readonly base=new T.Vector3();
  private readonly rotation=new T.Quaternion();
  private readonly axis=new T.Vector3();
  private readonly turn=new T.Quaternion();
  private readonly offset=new T.Vector3();
  private flight?:ReturnType<DepthGame['flight']>;
  private readonly previousTurn=new T.Quaternion();
  private previousLift=0;
  private recover=0;
  private lift=0;
  get elevation(){return this.lift;}
  readonly exit={x:0,z:0};

  restore(model:ActorModel){
    model.body.position.copy(this.base);
    model.body.quaternion.copy(this.rotation);
  }

  pose(model:ActorModel,f:ReturnType<DepthGame['flight']>,dt:number,reduced:boolean){
    const body=model.body;
    this.base.copy(body.position);
    this.rotation.copy(body.quaternion);
    if(f!==this.flight){
      // A follow-up can redirect a live launch or finish it in mid-air.
      // Keep the last displayed pose through the beginning of the new arc.
      this.previousTurn.copy(this.turn);
      this.previousLift=this.lift;
      this.flight=f;
    }
    if(f){
      const t=Math.min(1,f.age/f.duration),arc=4*t*(1-t);
      const force=Math.min(1,f.speed/1850),flip=!reduced&&f.speed>=970;
      const roll=flip?2*Math.PI*(t+.08*Math.sin(t*Math.PI)):(reduced?.22:1.15)*arc*force;
      const a=f.angle+model.root.rotation.y;
      this.axis.set(Math.sin(a),0,-Math.cos(a));
      this.turn.setFromAxisAngle(this.axis,roll);
      this.lift=arc*(reduced?.16:1.55)*force;
      if(!reduced&&this.previousLift>0&&f.age<110){
        const blend=(1-f.age/110)**2;
        this.lift=T.MathUtils.lerp(this.lift,this.previousLift,blend);
        this.turn.slerp(this.previousTurn,blend);
      }
      this.recover=1;
      const residual=Math.min(14,f.speed/32*Math.exp(-.004*f.age));
      this.exit.x=Math.cos(f.angle)*residual;this.exit.z=Math.sin(f.angle)*residual;
    }else{
      // A wall can cut a somersault short. Unwind from that exact orientation.
      this.recover=Math.max(0,this.recover-dt*6);
      if(!this.recover)return false;
      this.turn.identity().slerp(this.previousTurn,this.recover);
      this.lift=this.previousLift*this.recover*(2-this.recover);
    }
    const pivot=model.height*.46;
    this.offset.set(0,pivot,0);
    body.position.sub(this.offset).applyQuaternion(this.turn).add(this.offset);
    body.position.y+=this.lift;
    body.quaternion.premultiply(this.turn);
    return true;
  }
}
