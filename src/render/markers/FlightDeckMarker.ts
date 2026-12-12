import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import {RETURN_PAD, STATION_LINK_TUNING} from '../../game/roguelike/stations';

const stats=Object.fromEntries(RETURN_PAD.stats.map(({key,value})=>[key,value]));
const lane=STATION_LINK_TUNING['cold-crossing'];
const fire=STATION_LINK_TUNING.firebreak;
const material=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthTest:false,depthWrite:false,toneMapped:false});
export class FlightDeckMarker {
  private root=new T.Group();
  private rim=new T.Mesh(new T.RingGeometry(.88,1,48),material(0xb5ada4));
  private timer=new T.Mesh(new T.RingGeometry(.71,.81,48),material(0xe8fbff));
  private strip=new T.Mesh(new T.PlaneGeometry(1,1),material(0x7fd6ff));
  /** The Firebreak trap: an ember ring at the reach that sets it off, shown only while it is armed. */
  private trap=new T.Mesh(new T.RingGeometry(.93,1,8,1),material(0xff7a2e));

  constructor(scene:T.Scene) {
    for(const mesh of [this.strip,this.rim,this.timer,this.trap]){
      mesh.rotation.x=-Math.PI/2;mesh.renderOrder=19;
      this.root.add(mesh);
    }
    this.root.visible=false;scene.add(this.root);
  }

  update(site:DepthGame['flightDeckSite'],unit:number){
    this.root.visible=!!site;
    if(!site||!site.landing)return;
    this.root.position.set(site.at.x/unit,.045,site.at.y/unit);
    const radius=stats['pad radius']/unit;
    const flare=site.flareMs/300;
    this.rim.scale.set(radius*(1+.35*flare),radius*(1+.35*flare),1);
    this.rim.material.color.setHex(flare>0?0xff7a2e:site.cue?.bright?0x7fd6ff:0xb5ada4);
    this.rim.material.opacity=flare>0?1:site.spent?.25:site.cue?.bright?1:.72;
    this.trap.visible=site.trapReady;
    const reach=fire['trap radius']/unit;
    this.trap.scale.set(reach,reach,1);
    this.trap.rotation.z=site.remainingMs/900;
    this.trap.material.opacity=.55+.2*Math.sin(site.remainingMs/140);
    this.timer.scale.set(radius,radius,1);
    const segments=Math.ceil(48*site.remainingMs/stats.lifetime);
    this.timer.geometry.setDrawRange(0,6*segments);
    this.timer.material.opacity=site.spent?.3:.85;
    const dx=site.landing.x-site.at.x, dz=site.landing.y-site.at.y;
    const length=Math.hypot(dx,dz), capped=Math.min(length,lane.length);
    this.strip.visible=!!site.cue||site.paidLaneMs>0;
    this.strip.position.set(dx/length*capped/(2*unit),-.006,dz/length*capped/(2*unit));
    this.strip.rotation.z=-Math.atan2(dz,dx);
    this.strip.scale.set(capped/unit,lane.width/unit,1);
    this.strip.material.opacity=site.paidLaneMs>0?.4*(site.paidLaneMs/450):site.cue?.bright?.32:.12;
  }

  dispose(){
    this.root.removeFromParent();
    for(const mesh of [this.strip,this.rim,this.timer,this.trap]){mesh.geometry.dispose();mesh.material.dispose();}
  }
}
