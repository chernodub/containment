import { circleBlocked, facilityBlockers, clearRectSweep } from './facilityGeometry';
import { overlapsBlocker } from './expeditionGeometry';
import type { FacilityPoint, FacilityRect } from './facilityLayout';
import {clearPolygonTopology,type PolygonTopology} from './polygonGeometry';
export type NavigationGeometry = Readonly<{
  bounds: FacilityRect;
  blockers: readonly FacilityRect[];
  streaming?: boolean;
}> & PolygonTopology;

// Grid centers are private immutable inputs to clearance probes. Public waypoint
// results are copied below so callers never receive the shared coordinate table.
function makeGrid(bounds: FacilityRect, cell: number) {
  const { x, y } = bounds;
  const cols = Math.ceil(bounds.width / cell), rows = Math.ceil(bounds.height / cell);
  const count = cols * rows;
  const points = Array.from({ length: count }, (_, id) => ({
    x: x + (id % cols + .5) * cell, y: y + (Math.floor(id / cols) + .5) * cell,
  }));
  const index = (p: FacilityPoint) =>
    Math.max(0, Math.min(rows - 1, Math.floor((p.y - y) / cell))) * cols
      + Math.max(0, Math.min(cols - 1, Math.floor((p.x - x) / cell)));
  return { cols, rows, count, points, index };
}
const facilityGrid = makeGrid({ x: 0, y: 0, width: 2560, height: 1440 }, 32);
const STREAM_CELL = 64;
const STREAM_CLEARANCE = 32; // Maximum standard or elite body in enemyBodyRadius.

/** A shared reverse BFS amortizes route finding across the horde. Local steering
 * still handles other enemies. Clearance covers the largest standard enemy. */
export class FacilityNavigation {
  private readonly grid: ReturnType<typeof makeGrid>;
  private readonly clearance: number;
  private readonly component: Int32Array;
  private readonly walkable: Uint8Array;
  private readonly distance: Int32Array;
  private readonly queue: Int32Array;
  constructor(private readonly geometry?:NavigationGeometry,clearance=30) {
    // All stream lanes are at least 144 units wide. A single conservative
    // flow field fits every body, with exact per-body sweeps on actual legs.
    this.grid = geometry?.streaming ? makeGrid(geometry.bounds, STREAM_CELL) : facilityGrid;
    this.clearance = geometry?.streaming ? Math.max(STREAM_CLEARANCE, clearance) : clearance;
    this.component = new Int32Array(this.grid.count);
    this.walkable = new Uint8Array(this.grid.count);
    this.distance = new Int32Array(this.grid.count);
    this.queue = new Int32Array(this.grid.count);
  }
  private byRadius=new Map<number,FacilityNavigation>();
  private links:number[][]=[];
  private commitments=new WeakMap<object,{wave:number;goal:FacilityPoint;point:FacilityPoint;sample:FacilityPoint;decision?:number;bestRemaining:number;stalled:number}>();
  private wave=-1;private goal=-1;private playerCell=-1;private walls:readonly FacilityRect[]=[];
  private expanded=new Map<number,readonly FacilityRect[]>();
  private clear(a:FacilityPoint,b:FacilityPoint,radius:number):boolean {
    if(this.geometry&&!this.geometry.streaming&&!clearPolygonTopology(this.geometry,a,b,radius))return false;
    let walls=this.expanded.get(radius);if(!walls){walls=this.walls.map(r=>({x:r.x-radius,y:r.y-radius,width:r.width+radius*2,height:r.height+radius*2}));this.expanded.set(radius,walls);}
    for(let i=0;i<walls.length;i++){const r=walls[i];if(Math.max(a.x,b.x)<r.x||Math.min(a.x,b.x)>r.x+r.width||Math.max(a.y,b.y)<r.y||Math.min(a.y,b.y)>r.y+r.height)continue;if(!clearRectSweep(a,b,radius,this.walls[i]))return false;}return true;
  }
  private closest(p:FacilityPoint,reachable=false,radius=12):number {
    const {index,cols,rows,points}=this.grid;
    const center=index(p),col=center%cols,row=Math.floor(center/cols);
    const left=Math.max(0,col-4),right=Math.min(cols-1,col+4);
    const top=Math.max(0,row-4),bottom=Math.min(rows-1,row+4);
    let nearest=-1,nearestScore=Infinity;
    // Most legs can reach the nearest eligible cell. Resolve cheap distances
    // first so the common case only needs one swept clearance probe.
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const id=y*cols+x;if(!this.walkable[id]||(reachable&&(this.goal<0||this.component[id]!==this.component[this.goal])))continue;
      const q=points[id],d=(p.x-q.x)**2+(p.y-q.y)**2;
      if(d<nearestScore){nearestScore=d;nearest=id;}
    }
    if(nearest<0||this.clear(p,points[nearest],radius))return nearest;
    // A rack or concave edge can block the nearest cell. Keep the original
    // row-major tie break and all remaining continuous clearance checks.
    let best=-1,score=Infinity;
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const id=y*cols+x;if(id===nearest||!this.walkable[id]||(reachable&&(this.goal<0||this.component[id]!==this.component[this.goal])))continue;
      const q=points[id],d=(p.x-q.x)**2+(p.y-q.y)**2;
      if(d<score&&this.clear(p,q,radius)){score=d;best=id;}
    }return best;
  }
  forRadius(radius:number):FacilityNavigation {
    if(radius===this.clearance||this.geometry?.streaming&&radius<=this.clearance)return this;
    let navigation=this.byRadius.get(radius);
    if(!navigation){
      if(this.byRadius.size>=16)this.byRadius.delete(this.byRadius.keys().next().value!);
      navigation=new FacilityNavigation(this.geometry,radius);
      this.byRadius.set(radius,navigation);
    }
    return navigation;
  }

  /** The streamed deck has a rectangular perimeter. Visit only the cells
   * within one body radius of each wall, including its rounded corners. */
  private markStreamWalls(){
    const {index,points,cols}=this.grid;
    const r=this.clearance;
    this.walkable.fill(1);
    for (const wall of this.walls){
      const start=index({x:wall.x-r,y:wall.y-r});
      const end=index({x:wall.x+wall.width+r,y:wall.y+wall.height+r});
      const span=(end % cols) - (start % cols);
      for(let row=start;row<=end;row+=cols){
        for(let id=row;id<=row+span;id++){
          if(overlapsBlocker(points[id],wall,r,r*r))this.walkable[id]=0;
        }
      }
    }
  }

  private buildGrid(wave:number){
    this.expanded.clear();
    this.walls=this.geometry?.blockers??facilityBlockers(wave);
    const {points,count,cols}=this.grid;
    this.links=Array.from({length:count},()=>[]);
    this.component.fill(-1);
    const r=this.clearance,b=this.geometry?.bounds,streaming=this.geometry?.streaming;
    if(streaming)this.markStreamWalls();
    const link=(id:number,other:number)=>{
      if(!this.walkable[other])return;
      // Streaming solids are at least 80 units across. A 64-unit cardinal
      // edge with clear endpoints cannot jump one, even at a rounded corner.
      if(!streaming&&!this.clear(points[id],points[other],r))return;
      this.links[id].push(other);
      this.links[other].push(id);
    };
    for(let id=0;id<count;id++){
      const p=points[id];
      const inside=b?p.x>=b.x+r&&p.y>=b.y+r&&p.x<=b.x+b.width-r&&p.y<=b.y+b.height-r:!circleBlocked(p,r,[]);
      if(!inside)this.walkable[id]=0;
      else if(!streaming)this.walkable[id]=this.clear(p,p,r)?1:0;
      if(!this.walkable[id])continue;
      if(id%cols>0)link(id,id-1);
      if(id>=cols)link(id,id-cols);
    }
    for(let id=0;id<count;id++){
      if(!this.walkable[id]||this.component[id]>=0)continue;
      this.component[id]=id;
      this.queue[0]=id;
      let end=1;
      for(let i=0;i<end;i++)for(const next of this.links[this.queue[i]]){
        if(this.component[next]>=0)continue;
        this.component[next]=id;
        this.queue[end++]=next;
      }
    }
  }

  private nearestCell(p:FacilityPoint,component?:number,minDistance=0):number {
    const {points,count}=this.grid;
    let best=-1,score=Infinity;
    for(let id=0;id<count;id++){
      if(!this.walkable[id]||component!==undefined&&this.component[id]!==component)continue;
      const q=points[id],d=(p.x-q.x)**2+(p.y-q.y)**2;
      if(d<score&&d>=minDistance**2){best=id;score=d;}
    }
    return best;
  }

  /** Pick a legal interior position in the prepared goal's connected component. */
  interiorPoint(p:FacilityPoint,minDistance=0):FacilityPoint|undefined {
    if(this.goal<0)return;
    const id=this.nearestCell(p,this.component[this.goal],minDistance);
    if(id>=0)return {...this.grid.points[id]};
  }

  private flood(goal:number){
    this.distance[goal]=0;
    this.queue[0]=goal;
    let end=1;
    for(let i=0;i<end;i++){
      const current=this.queue[i];
      for(const next of this.links[current]){
        if(this.distance[next]>=0)continue;
        this.distance[next]=this.distance[current]+1;
        this.queue[end++]=next;
      }
    }
  }

  prepare(player:FacilityPoint,wave:number):void {
    const cell=this.grid.index(player);
    if(wave===this.wave&&cell===this.playerCell)return;
    this.playerCell=cell;
    if(wave!==this.wave){this.buildGrid(wave);this.wave=wave;this.goal=-1;}
    // A marine may stand closer to a wall than this body can. Project that
    // goal onto floor the body can occupy, even if the final sweep cannot fit.
    const visible=this.closest(player,false,this.clearance);
    const goal=visible>=0?visible:this.nearestCell(player);
    this.goal=goal;
    this.distance.fill(-1);
    if(goal>=0)this.flood(goal);
  }
  waypoint(enemy:FacilityPoint & {radius:number;decisionVersion?:number},player:FacilityPoint,wave:number):FacilityPoint|null {
    const route=this.forRadius(enemy.radius);
    if(route!==this)return route.waypoint(enemy,player,wave);
    const {points}=this.grid;
    this.prepare(player,wave);
    if(this.clear(enemy,player,enemy.radius)){this.commitments.delete(enemy);return null;}
    // Commit to a visible, swept-clear leg while a nearby moving goal jitters
    // across BFS cells. Otherwise optional flanks can alternate homotopy every
    // decision and never round a perfectly passable bulkhead corner.
    const committed=this.commitments.get(enemy);
    if(committed&&committed.wave===wave&&Math.hypot(player.x-committed.goal.x,player.y-committed.goal.y)<64
      &&Math.hypot(enemy.x-committed.point.x,enemy.y-committed.point.y)>8&&this.clear(enemy,committed.point,enemy.radius)){
      // Native decisionVersion advances once per actor decision, including a
      // stationary body. Optional firing probes in that decision count once.
      // Plain geometry callers without versions use distinct body positions.
      const decision=Number.isFinite(enemy.decisionVersion)?enemy.decisionVersion:undefined;
      const observed=decision!==undefined?decision!==committed.decision:enemy.x!==committed.sample.x||enemy.y!==committed.sample.y;
      if(observed){
        const remaining=Math.hypot(enemy.x-committed.point.x,enemy.y-committed.point.y);
        if(remaining<=committed.bestRemaining-1){committed.bestRemaining=remaining;committed.stalled=0;}else committed.stalled++;
        committed.sample={x:enemy.x,y:enemy.y};committed.decision=decision;
      }
      // Eight distinct decisions without one unit of net improvement are
      // deterministic evidence that this cached leg is no longer useful.
      if(committed.stalled<8)return {...committed.point};
    }
    this.commitments.delete(enemy);
    const sweep=enemy.radius;
    let current=this.closest(enemy,false,sweep);
    const unsweptRecovery=current<0;
    if(unsweptRecovery)current=this.closest(enemy,false,0);
    if(current<0)return null;
    if(this.distance[current]<0){
      const closest=this.nearestCell(player,this.component[current]);
      this.flood(closest);
    }
    let target=points[current];
    if(unsweptRecovery){
      let best=this.distance[current];
      for(const candidate of this.links[current]){
        const d=this.distance[candidate];
        if(d>=0&&d<best){best=d;target=points[candidate];}
      }
      if(Math.hypot(target.x-enemy.x,target.y-enemy.y)<1&&this.distance[current]===0)return null;
      return {x:target.x,y:target.y};
    }
    for(let n=0;n<7;n++){
      let next:number|undefined,best=this.distance[current];for(const candidate of this.links[current]){const d=this.distance[candidate];if(d>=0&&d<best){next=candidate;best=d;}}
      if(next===undefined)break;
      const candidate=points[next];if(!this.clear(enemy,candidate,sweep))break;
      current=next;target=candidate;
    }
    // Approach the edge of a narrow nook once the last grid cell is reached.
    if(this.distance[current]===0){
      let lo=0,hi=1;
      for(let i=0;i<8;i++){
        const t=(lo+hi)/2,q={x:target.x+(player.x-target.x)*t,y:target.y+(player.y-target.y)*t};
        if(this.clear(enemy,q,sweep))lo=t;else hi=t;
      }
      target={x:target.x+(player.x-target.x)*lo,y:target.y+(player.y-target.y)*lo};
    }
    const remaining=Math.hypot(target.x-enemy.x,target.y-enemy.y);
    if(remaining>8)this.commitments.set(enemy,{wave,goal:{x:player.x,y:player.y},point:{x:target.x,y:target.y},sample:{x:enemy.x,y:enemy.y},decision:Number.isFinite(enemy.decisionVersion)?enemy.decisionVersion:undefined,bestRemaining:remaining,stalled:0});
    return {x:target.x,y:target.y};
  }
  reachable(p:FacilityPoint,radius=12):boolean {return this.closest(p,true,radius)>=0;}
}
