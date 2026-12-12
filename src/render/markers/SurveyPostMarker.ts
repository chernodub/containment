import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import {SURVEY_POST, STATION_LINK_TUNING} from '../../game/roguelike/stations';

const stats=Object.fromEntries(SURVEY_POST.stats.map(({key,value})=>[key,value]));
const kiln=STATION_LINK_TUNING['kiln-door'];
const SAGE=0x9eafa5, EMBER=0xff7a2e;
// The same material profile as the other station markers, so a first placement compiles no new program.
const material=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthTest:false,depthWrite:false,toneMapped:false});

/**
 * The Survey Post on the deck: a stake, its stagger ring and its clock. With Kiln Door it also shows the reach that
 * vents a burning death and one ember for each jet still in the post. Presentation only.
 */
export class SurveyPostMarker {
  private root=new T.Group();
  private reach=new T.Mesh(new T.RingGeometry(.93,1,48),material(SAGE));
  private timer=new T.Mesh(new T.RingGeometry(.72,1,48),material(0xe8fbff));
  private vent=new T.Mesh(new T.RingGeometry(.986,1,72),material(EMBER));
  private stake=new T.Mesh(new T.BoxGeometry(.16,.78,.16),material(SAGE));
  private cap=new T.Mesh(new T.OctahedronGeometry(.17),material(0xe8fbff));
  private embers=Array.from({length:kiln['jets per post']},()=>new T.Mesh(new T.OctahedronGeometry(.11),material(EMBER)));

  constructor(scene:T.Scene) {
    for(const mesh of [this.reach,this.timer,this.vent]){mesh.rotation.x=-Math.PI/2;mesh.renderOrder=19;this.root.add(mesh);}
    for(const mesh of [this.stake,this.cap,...this.embers]){mesh.renderOrder=20;this.root.add(mesh);}
    this.stake.position.y=.39;this.cap.position.y=.9;
    this.root.visible=false;scene.add(this.root);
  }

  update(site:DepthGame['surveyPostSite'],unit:number){
    this.root.visible=!!site;
    if(!site)return;
    this.root.position.set(site.at.x/unit,.05,site.at.y/unit);
    const flare=site.flareMs/300, cooling=site.kiln&&site.jets>=this.embers.length;
    const reach=stats.reach/unit;
    this.reach.scale.set(reach,reach,1);
    this.reach.material.color.setHex(flare>0?EMBER:SAGE);
    this.reach.material.opacity=flare>0?1:site.staggered?.3:.75;
    this.timer.scale.setScalar(.42*(1+.6*flare));
    this.timer.geometry.setDrawRange(0,6*Math.ceil(48*site.remainingMs/stats.lifetime));
    this.timer.material.opacity=.85;
    this.vent.visible=site.kiln&&!cooling;
    const radius=kiln['trigger radius']/unit;
    this.vent.scale.set(radius,radius,1);
    this.vent.material.opacity=.22+.08*Math.sin(site.remainingMs/150);
    this.cap.rotation.y=site.remainingMs/500;
    this.cap.material.color.setHex(flare>0?EMBER:0xe8fbff);
    for(const [index,ember] of this.embers.entries()){
      ember.visible=site.kiln&&index<this.embers.length-site.jets;
      const turn=site.remainingMs/420+index*Math.PI*2/this.embers.length;
      ember.position.set(Math.cos(turn)*.34,.72,Math.sin(turn)*.34);
    }
  }

  dispose(){
    this.root.removeFromParent();
    for(const mesh of [this.reach,this.timer,this.vent,this.stake,this.cap,...this.embers]){mesh.geometry.dispose();mesh.material.dispose();}
  }
}
