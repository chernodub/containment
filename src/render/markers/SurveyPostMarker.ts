import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import {SURVEY_POST, STATION_LINK_TUNING} from '../../game/roguelike/stations';

const stats=Object.fromEntries(SURVEY_POST.stats.map(({key,value})=>[key,value]));
const kiln=STATION_LINK_TUNING['kiln-door'];
const MINT=0x49ffce, MINT_CORE=0xe8fbff, SOLAR=0xffb833;
// The same material profile as the other station markers, so a first placement compiles no new program.
const material=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthTest:false,depthWrite:false,toneMapped:false});

/**
 * The Survey Post HUD overlay: stagger ring, timer arc, Kiln Door vent reach & remaining jet pips, and shove kick arrow.
 * The 3D holographic beacon pylon lives in `this.scene` via `BoonMeshPool` (`logisticsFx.ts`). Presentation only.
 */
export class SurveyPostMarker {
  private root=new T.Group();
  private reach=new T.Mesh(new T.RingGeometry(.93,1,48),material(MINT));
  private timer=new T.Mesh(new T.RingGeometry(.72,1,48),material(MINT_CORE));
  private vent=new T.Mesh(new T.RingGeometry(.986,1,72),material(SOLAR));
  private embers=Array.from({length:kiln['jets per post']},()=>new T.Mesh(new T.CylinderGeometry(.052,.052,.15,6),material(SOLAR)));

  // A flat arrow along +x: a unit shaft stretched to length, and a chevron at its tip.
  private kick=new T.Group();
  private shaft=new T.Mesh(new T.PlaneGeometry(1,.2).translate(.5,0,0),material(MINT));
  private head=new T.Mesh(new T.ShapeGeometry(new T.Shape([[0,0],[-.4,.42],[-.16,.42],[.24,0],[-.16,-.42],[-.4,-.42]].map(([x,y])=>new T.Vector2(x,y)))),material(MINT_CORE));
  private kickLength=0;

  constructor(scene:T.Scene) {
    // Strictly separated elevations (>= 0.006m) to eliminate coplanar flicker.
    this.vent.position.y=-.006;
    this.reach.position.y=0;
    this.timer.position.y=.006;
    for(const mesh of [this.reach,this.timer,this.vent]){mesh.rotation.x=-Math.PI/2;mesh.renderOrder=19;this.root.add(mesh);}
    for(const mesh of this.embers){mesh.renderOrder=20;this.root.add(mesh);}
    for(const mesh of [this.shaft,this.head]){mesh.rotation.x=-Math.PI/2;mesh.renderOrder=21;this.kick.add(mesh);}
    this.kick.position.y=.3;this.root.add(this.kick);
    this.root.visible=false;scene.add(this.root);
  }

  update(site:DepthGame['surveyPostSite'],unit:number){
    this.root.visible=!!site;
    if(!site)return;
    this.root.position.set(site.at.x/unit,.05,site.at.y/unit);
    const flare=site.flareMs/300, cooling=site.kiln&&site.jets>=this.embers.length;
    const reach=stats.reach/unit;
    this.reach.scale.set(reach,reach,1);
    this.reach.material.color.setHex(flare>0?MINT_CORE:MINT);
    this.reach.material.opacity=flare>0?1:site.staggered?.3:.75;
    this.timer.scale.setScalar(.42*(1+.6*flare));
    this.timer.geometry.setDrawRange(0,6*Math.ceil(48*site.remainingMs/stats.lifetime));
    this.timer.material.opacity=.85;
    this.vent.visible=site.kiln&&!cooling;
    const radius=kiln['trigger radius']/unit;
    this.vent.scale.set(radius,radius,1);
    this.vent.material.opacity=.22+.08*Math.sin(site.remainingMs/150);
    const kick=site.kick;
    this.kick.visible=!!kick;
    if(kick){
      // A body that died on the way keeps the arrow where it was last seen.
      this.kickLength=Math.max(.5,kick.length===undefined?this.kickLength:kick.length/unit);
      this.kick.position.set((kick.from.x-site.at.x)/unit,.3,(kick.from.y-site.at.y)/unit);
      this.kick.rotation.y=-kick.angle;
      this.shaft.scale.x=this.kickLength;this.head.position.x=this.kickLength;
      this.shaft.material.opacity=this.head.material.opacity=Math.min(1,kick.ms/200);
    }else this.kickLength=0;
    for(const [index,ember] of this.embers.entries()){
      ember.visible=site.kiln&&index<this.embers.length-site.jets;
      const turn=site.remainingMs/420+index*Math.PI*2/this.embers.length;
      ember.position.set(Math.cos(turn)*.38,.78,Math.sin(turn)*.38);
    }
  }

  dispose(){
    this.root.removeFromParent();
    for(const mesh of [this.reach,this.timer,this.vent,this.shaft,this.head,...this.embers]){mesh.geometry.dispose();mesh.material.dispose();}
  }
}
