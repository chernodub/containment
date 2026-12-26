import * as T from 'three';
import { MarkerArt, markerMaterial } from './MarkerArt';

type Point = { x: number; y: number };
type Anchor = Point & { height: number; radius: number };
type Reply = Anchor & { fireNow: boolean };
type Face = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
type Brush = readonly (readonly [x: number, y: number, width: number])[];
const INK = 0x071529, MINT = 0x49ffce, GLASS = 0xf0ffff, STEEL = 0x94d8ed, AMBER = 0xffc15e;
const TRACE_TIME = .22, ACCENT_TIME = .30;

function face(geometry: T.BufferGeometry, order = 20) {
  const mesh = new T.Mesh(geometry, markerMaterial());
  mesh.visible = false;
  mesh.renderOrder = order;
  return mesh;
}

/** Light spills off the broad part of the brush. Keep the dark lower lip
 * narrow and let both the colour and the fine silver strand run to a point. */
function wisp(art: MarkerArt, path: Brush, tint: number) {
  const pass = (size: number, dy: number) => path.map(([x, y, w]) => [x, y + w * dy, w * size] as const);
  art.stroke(pass(2.6, 0), 0, tint, .12)
    .stroke(pass(1.42, -.14), 0, INK, .52)
    .stroke(path, 0, tint, .95)
    .stroke(pass(.38, .11), 0, GLASS);
}

/** Return Tap doubles back along the left shoulder. Cross Bore tears
 * sideways from the opposite flank, with a second hot edge underneath. */
function returnTap() {
  const art = new MarkerArt();
  wisp(art, [[6,-10,0],[-2,-8,2],[-8,-5,4.2],[-10,0,4],[-8,4,3.2],[-3,7,1.8],[5,11,0]], STEEL);
  wisp(art, [[-7,1,0],[-3,5,2.4],[2,5,3],[8,2,0]], GLASS);
  return art.stroke([[-14,-3,0],[-14,2,1.5],[-10,8,0]], 1, MINT).finish();
}

function crossBore() {
  const art = new MarkerArt();
  wisp(art, [[-10,-5,0],[-4,-3,2],[4,2,4.2],[11,4,2.5],[21,4,0]], MINT);
  wisp(art, [[-9,6,0],[-1,4,1.7],[4,-1,2.8],[14,-6,0]], STEEL);
  return art.stroke([[7,-6,0],[12,-8,1.6],[18,-9,0]], 1, AMBER).finish();
}

/** The counterstroke wells up from the missed swing. Its hot crest stays
 * dim when the shot is blocked or the weapon cannot discharge. */
function counterstroke() {
  const art = new MarkerArt();
  wisp(art, [[-10,-9,0],[-2,-6,3],[3,-2,5],[6,4,3.3],[6,9,1.8],[12,17,0]], MINT);
  wisp(art, [[-9,-6,0],[-5,1,3],[-1,4,2.6],[2,11,0]], AMBER);
  return art.stroke([[9,-1,0],[11,4,2],[17,10,0]], 1, GLASS)
    .stroke([[-10,2,0],[-11,7,1.7],[-10,11,0]], 1, MINT).finish();
}

/** The two contacts share a firing direction. The front sheds a spray of
 * silver, then a smaller mint streak catches on the second body. */
function carry(front: boolean) {
  const art = new MarkerArt();
  if (front) {
    wisp(art, [[-10,-2,0],[-4,-1,2.2],[2,1,4.4],[10,1.6,2.8],[25,-1,0]], STEEL);
    wisp(art, [[-4,-1,0],[3,-4.5,2.8],[10,-5.5,1.6],[17,-5,0]], AMBER);
    art.stroke([[1,4,0],[8,6,1.8],[15,5,0]], 1, GLASS);
  } else {
    wisp(art, [[-18,3,0],[-9,2,1.7],[-2,-1,4.3],[6,-1,2.4],[11,1,0]], MINT);
    wisp(art, [[-8,1,0],[-2,5,2.2],[3,6.5,1.6],[9,6,0]], STEEL);
    art.stroke([[-15,-3,0],[-7,-5,1.4],[-3,-4,0]], 1, AMBER);
  }
  return art.finish();
}

/** A spill of cool light and a few rising strands on the salvage itself. */
function salvageSite() {
  const art = new MarkerArt();
  wisp(art, [[-24,-4,0],[-12,-1,2],[-3,.5,4.2],[6,-.5,3.2],[23,1,0]], MINT);
  wisp(art, [[-6,0,0],[0,6,4.1],[1,12,3.4],[-2,18,2],[-1,25,1.3],[5,33,0]], MINT);
  wisp(art, [[2,0,0],[8,6,3],[11,13,1.5],[17,17,0]], STEEL);
  return art.stroke([[-9,1,0],[-12,8,2],[-11,14,0]], 1, MINT)
    .stroke([[-7,19,0],[-10,23,1.7],[-11,27,0]], 1, GLASS)
    .stroke([[13,1,0],[18,6,2],[20,10,0]], 1, AMBER).finish();
}

/** Local X runs from 0 to 100 along the moving round. A short silver tip
 * and two fraying wakes leave the rest of the firing lane empty. */
function tracer() {
  const art = new MarkerArt();
  wisp(art, [[0,2,0],[23,1,.6],[49,-.5,1.5],[79,0,2.4],[95,0,2.7],[100,0,0]], MINT);
  return art.stroke([[9,-5,0],[26,-4,.8],[50,-2.8,1.4],[68,-3,.65],[88,-.5,0]], 1, STEEL, .7)
    .stroke([[37,4,0],[58,4.5,.9],[75,2,1.3],[93,1,0]], 1, GLASS, .88)
    .stroke([[24,-1,0],[36,-2,.95],[43,-1,0]], 1, GLASS).finish();
}

function rebound() {
  const art = new MarkerArt();
  wisp(art, [[1,1,0],[7,4,3.3],[14,9,2.6],[21,19,1],[32,26,0]], MINT);
  wisp(art, [[3,-1,0],[10,-3,2.8],[17,-8,1.6],[27,-10,0]], GLASS);
  wisp(art, [[-3,1,0],[-9,3,2],[-21,12,0]], STEEL);
  return art.stroke([[11,1,0],[20,2,1.8],[35,7,0]], 1, AMBER)
    .stroke([[5,8,0],[8,12,1.6],[9,18,0]], 1, GLASS)
    .stroke([[-8,-2,0],[-12,-6,1.6],[-20,-9,0]], 1, MINT).finish();
}

/** Pooled hints. Simulation owns the windows and all combat settlement. */
export class SupportSetupMarkers {
  private readonly salvage = face(salvageSite());
  private readonly tap = face(returnTap());
  private readonly primer = face(crossBore());
  private readonly front = face(carry(true));
  private readonly rear = face(carry(false));
  private readonly replyArt = counterstroke();
  private readonly replies: Face[] = [];
  private readonly traceArt = tracer();
  private readonly accentArt = rebound();
  private readonly returns = Array.from({length: 8}, () => ({
    mesh: face(this.traceArt, 19), accent: face(this.accentArt), hasAccent: false,
    age: Infinity, from: new T.Vector3(), to: new T.Vector3(),
  }));
  private returnCursor = 0;
  private readonly a = new T.Vector3();
  private readonly b = new T.Vector3();
  private readonly view = new T.Vector3();
  private readonly inverse = new T.Quaternion();
  private disposed = false;

  // The other replies and returns use these same vertex buffers.
  get warmupMeshes() {
    return [this.salvage, this.tap, this.primer, this.front, this.rear,
      this.replies[0], this.returns[0].mesh, this.returns[0].accent];
  }

  constructor(private readonly scene: T.Scene) {
    scene.add(this.salvage, this.tap, this.primer, this.front, this.rear,
      ...this.returns.flatMap(line => [line.mesh, line.accent]));
    this.reply(0);
  }

  private reply(index: number) {
    // Pool to the largest simultaneous group. All glints share a single cut.
    if (!this.replies[index]) {
      const spark = face(this.replyArt);
      this.replies.push(spark);
      this.scene.add(spark);
    }
    return this.replies[index];
  }

  private pixel(at: T.Vector3, camera: T.Camera, height: number) {
    const p = camera.projectionMatrix.elements;
    const z = this.view.copy(at).applyMatrix4(camera.matrixWorldInverse).z;
    return 2 * Math.max(.001, p[11]*z + p[15]) / (Math.max(1, height)*p[5]);
  }

  /** Express B in the camera plane through A for a perspective-correct
   * trajectory. The points can be at very different depths. */
  private heading(camera: T.Camera, height: number) {
    const ratio = this.pixel(this.a, camera, height) / this.pixel(this.b, camera, height);
    this.b.sub(camera.position).multiplyScalar(ratio).add(camera.position)
      .sub(this.a).applyQuaternion(this.inverse.copy(camera.quaternion).invert());
    return Math.atan2(this.b.y, this.b.x);
  }

  private attach(mesh: Face, at: Anchor, unit: number, camera: T.Camera, viewportHeight: number,
    side: number, lift: number, angle: number, wave: number, ready = true) {
    const radius = at.radius / unit;
    mesh.visible = true;
    mesh.position.set(at.x / unit, Math.min(.51, .21 * at.height), at.y / unit);
    const px = this.pixel(mesh.position, camera, viewportHeight);
    // The light has to survive at reduced desktop scales and on the
    // broad side of a brute, while still fitting beside small crawlers.
    const size = px * T.MathUtils.clamp(viewportHeight / 1080, .94, 1.45)
      * T.MathUtils.clamp(1.02 + radius * .77, 1.28, 1.89);
    const rim = Math.max(12 * size, .85 * radius);
    mesh.quaternion.copy(camera.quaternion);
    mesh.translateX(rim * side);
    mesh.translateY(rim * lift);
    mesh.rotateZ(angle + .055*wave);
    mesh.scale.set(size * (1 + .11*wave), size * (1 - .08*wave), 1);
    mesh.material.opacity = ready ? .89 + .11 * wave : .32;
  }

  update(site: Point|undefined, target: Anchor|undefined, unit: number, camera: T.Camera,
    riposte: readonly Reply[]|undefined, alignment?: { front: Anchor; rear: Anchor }, primer?: Anchor,
    now = 0, calm = false, viewportHeight = 1080) {
    const wave = calm ? 0 : Math.sin(now * 4.7);
    this.salvage.visible = !!site;
    if (site) {
      this.salvage.position.set(site.x / unit, .12, site.y / unit);
      const px = this.pixel(this.salvage.position, camera, viewportHeight);
      const size = px * T.MathUtils.clamp(viewportHeight / 930, .95, 1.55);
      this.salvage.quaternion.copy(camera.quaternion);
      this.salvage.rotateZ(wave * .09);
      this.salvage.scale.set(size, size * (1 + .14*wave), 1);
      this.salvage.material.opacity = .86 + .11*wave;
    }
    this.tap.visible = !!target;
    if (target) this.attach(this.tap, target, unit, camera, viewportHeight, -1, -.02, 0, wave);
    this.primer.visible = !!primer;
    if (primer) this.attach(this.primer, primer, unit, camera, viewportHeight, .97, .06, 0, -wave);

    if (riposte) for (let i = 0; i < riposte.length; i++) {
      const mark = riposte[i];
      this.attach(this.reply(i), mark, unit, camera, viewportHeight,
        .58, -.72, -.14, calm ? 0 : Math.sin(now*6.4 + i), mark.fireNow);
    }
    for (let i = riposte?.length ?? 0; i < this.replies.length; i++) this.replies[i].visible = false;

    this.front.visible = this.rear.visible = !!alignment;
    if (!alignment) return;
    const {front, rear} = alignment;
    this.a.set(front.x / unit, .18, front.y / unit);
    this.b.set(rear.x / unit, .18, rear.y / unit);
    const angle = this.heading(camera, viewportHeight);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    // The light peels away from the first silhouette and catches slightly
    // later on the second. Leave empty air between the two bodies.
    this.attach(this.front, front, unit, camera, viewportHeight,
      .93*dx + .7*dy, Math.min(.12, .5*dy - .24), angle, wave);
    this.attach(this.rear, rear, unit, camera, viewportHeight,
      -.93*dx - .7*dy, Math.min(.12, -.5*dy - .24), angle, calm ? 0 : Math.sin(now*4.7 - 1.25));
  }

  returnTracer(x: number, y: number, targetX: number, targetY: number, unit: number, accent?: Point) {
    const line = this.returns[this.returnCursor++ % this.returns.length];
    line.age = 0;
    line.from.set(x / unit, .8, y / unit);
    line.to.set(targetX / unit, .8, targetY / unit);
    line.hasAccent = !!accent;
    if (accent) line.accent.position.set(accent.x / unit, .8, accent.y / unit);
  }

  updateReturns(dt: number, camera: T.Camera, roomVisible: boolean, calm = false, viewportHeight = 1080) {
    const scale = T.MathUtils.clamp(viewportHeight / 1080, .9, 1.45);
    for (const line of this.returns) {
      line.age = roomVisible ? line.age + dt : Infinity;
      const t = line.age / TRACE_TIME, pulse = line.age / ACCENT_TIME;
      line.mesh.visible = t < 1;
      line.accent.visible = line.hasAccent && pulse < 1;
      if (!line.mesh.visible && !line.accent.visible) continue;
      // The tip reaches the true endpoint at 80% of the flight. Calm
      // mode just lets the short, final wake fade at its destination.
      this.a.copy(line.from).lerp(line.to, calm ? .72 : t < 1 ? t * (.66 + .24*t) : 0);
      this.b.copy(line.from).lerp(line.to, calm ? 1 : Math.min(1, .2 + t));
      const angle = this.heading(camera, viewportHeight);
      if (line.accent.visible) {
        const spread = calm ? .9 : .43 + .82 * (1 - (1 - pulse) ** 2);
        line.accent.quaternion.copy(camera.quaternion);
        line.accent.rotateZ(angle);
        line.accent.scale.setScalar(spread * scale * this.pixel(line.accent.position, camera, viewportHeight));
        line.accent.material.opacity = .92 * (1 - pulse * pulse);
      }
      if (!line.mesh.visible) continue;
      const length = Math.hypot(this.b.x, this.b.y);
      const px = this.pixel(this.a, camera, viewportHeight);
      line.mesh.visible = length > .5 * px;
      line.mesh.position.copy(this.a);
      line.mesh.quaternion.copy(camera.quaternion);
      line.mesh.rotateZ(angle);
      line.mesh.scale.set(length / 100, px * scale, 1);
      line.mesh.material.opacity = (calm ? .46 : .74) * (1 - t*t*t);
    }
  }

  get hasMotion() {
    return this.returns.some(line => line.age < (line.hasAccent ? ACCENT_TIME : TRACE_TIME));
  }

  clearReturns() {
    this.returnCursor = 0;
    for (const line of this.returns) { line.age = Infinity; line.mesh.visible = line.accent.visible = false; }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const mesh of [this.salvage, this.tap, this.primer, this.front, this.rear]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const spark of this.replies) {
      spark.removeFromParent();
      spark.material.dispose();
    }
    for (const line of this.returns) {
      line.mesh.removeFromParent();
      line.accent.removeFromParent();
      line.mesh.material.dispose();
      line.accent.material.dispose();
    }
    this.replyArt.dispose();
    this.traceArt.dispose();
    this.accentArt.dispose();
  }
}
