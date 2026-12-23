import * as T from 'three';
import { linkPartner, stationCard } from '../../game/roguelike/stations';
import { BOON_PALETTE } from '../vfx/BoonPalette';

/**
 * Who was paid. When a Gunnery link or a Flight Deck tool or link settles, each body in the native
 * receipt wears a short mark: one shape and motion per link family, coloured by the Division that
 * made the setup. The flame jets of Firebreak and Kiln Door are drawn by `BoonVisuals`. Presentation only:
 * it reads settlement events and never decides anything.
 */
export type SettlementFamily = 'ice-stitch' | 'pilot-light' | 'switchyard' | 'bank-warrant' | 'return-round' |
  'return-pad' | 'cold-crossing' | 'firebreak' | 'survey-post' | 'kiln-door' |
  'rebound' | 'loop-current' | 'pile-driver' | 'cold-storage' | 'ground-wire';

type Point = {x:number;y:number};
type Paid = Readonly<{
  x:number; y:number;
  stationReceipt?:Readonly<{link:SettlementFamily;recipients:readonly number[];points?:readonly Point[];origin:Point;endpoint:Point}>;
  flightDeckPayment?:Readonly<{card:SettlementFamily;recipients:readonly number[];points?:readonly {x:number;y:number}[]}>;
  postPayment?:Readonly<{card:'survey-post';recipients:readonly number[]}>;
}>;
export type SettlementAnchor = Readonly<Point & {height:number;radius:number}>;

/** Canonical Lookdev colors: Cryo #7ef2ff, Pyro solar gold #ffb833, Arc #b480ff, Ordnance #f5be54, Logistics/Stations mint #49ffce. */
const COLOUR:Record<SettlementFamily,number> = {
  'ice-stitch':BOON_PALETTE.cryo.primary,
  'pilot-light':BOON_PALETTE.pyro.primary,
  switchyard:BOON_PALETTE.arc.primary,
  'bank-warrant':BOON_PALETTE.breacher.primary,
  'return-round':BOON_PALETTE.logistics.primary,
  'return-pad':BOON_PALETTE.logistics.primary,
  'cold-crossing':BOON_PALETTE.cryo.primary,
  firebreak:BOON_PALETTE.pyro.primary,
  'kiln-door':BOON_PALETTE.pyro.primary,
  'survey-post':BOON_PALETTE.logistics.primary,
  rebound:BOON_PALETTE.breacher.primary,
  'loop-current':BOON_PALETTE.arc.primary,
  'pile-driver':BOON_PALETTE.breacher.primary,
  'cold-storage':BOON_PALETTE.cryo.primary,
  'ground-wire':BOON_PALETTE.arc.primary,
};
const DEFAULT_STATION_SHAPE = { width: 0.17, strokes: [] as Stroke[] };
function fallbackColorFor(family: string): number {
  const card = stationCard(family);
  if (card?.kind === 'station-link') {
    const partner = linkPartner(card.definition);
    if (partner && partner in BOON_PALETTE) return BOON_PALETTE[partner as keyof typeof BOON_PALETTE].primary;
  }
  return BOON_PALETTE.logistics.primary;
}
const SLOTS = 14, LIFE = 1.05, FADE = .3;

type Stroke = readonly (readonly [number,number])[];
const ring = (radius:number, from:number, to:number, steps:number):Stroke =>
  Array.from({length:steps+1}, (_, i) => { const a = from + (to-from)*i/steps; return [Math.cos(a)*radius, Math.sin(a)*radius] as const; });
const turned = (stroke:Stroke, angle:number):Stroke => stroke.map(([x,y]) =>
  [x*Math.cos(angle)-y*Math.sin(angle), x*Math.sin(angle)+y*Math.cos(angle)] as const);
const around = (count:number, stroke:Stroke, offset=0) => Array.from({length:count}, (_, i) => turned(stroke, offset+i*Math.PI*2/count));

/** A flame with its inner tongue. */
const FLAME:Stroke[] = [[[0,1.35],[.34,.74],[.82,.2],[.7,-.46],[.28,-.8],[-.28,-.8],[-.7,-.46],[-.76,.14],[-.42,.52],[-.3,.08],[0,1.35]],
  [[0,.22],[.26,-.2],[0,-.48],[-.26,-.2],[0,.22]]];

/** Strokes in a unit circle, screen up is +y, and "forward" is +x for the directed families. */
const SHAPES:Record<SettlementFamily,{strokes:Stroke[];width:number}> = {
  // Freeze: a closed six-sided crystal with barbed spokes.
  'cold-crossing': {width:.15, strokes:[ring(.72, Math.PI/2, Math.PI*5/2, 6),
    ...around(6, [[.72,0],[1.34,0]], Math.PI/2), ...around(6, [[1.28,.25],[1.02,0],[1.28,-.25]], Math.PI/2)]},
  // Stagger: three solid stars circling the body.
  'return-pad': {width:.16, strokes:around(3, [[1.42,0],[1.14,.1],[1.02,.4],[.9,.1],[.62,0],[.9,-.1],[1.02,-.4],[1.14,-.1],[1.42,0]], Math.PI/2)},
  // Stitch: three slashes sewn along the lane.
  'ice-stitch': {width:.19, strokes:[[[-1.35,0],[1.35,0]], [[-1.02,-.62],[-.58,.62]], [[-.22,-.62],[.22,.62]], [[.58,-.62],[1.02,.62]]]},
  // Burn: a flame that rises off the body.
  'pilot-light': {width:.17, strokes:FLAME},
  // Shock: four bolts thrown outward.
  switchyard: {width:.17, strokes:around(4, [[.34,0],[.82,.27],[.78,-.17],[1.42,.05]], Math.PI/4)},
  // Bank: a double chevron driving the way the body was thrown.
  'bank-warrant': {width:.23, strokes:[[[-.75,.82],[.05,0],[-.75,-.82]], [[.2,.82],[1,0],[.2,-.82]]]},
  // Return: an open loop with an arrowhead, turning back.
  'return-round': {width:.19, strokes:[ring(.95, Math.PI*.35, Math.PI*1.95, 20), [[.5,-.42],[.95,.1],[1.42,-.4]]]},
  // Survey Post: four corners clamping shut on the body.
  'survey-post': {width:.17, strokes:around(4, [[1.05,.5],[1.05,1.05],[.5,1.05]])},
  // Firebreak and Kiln Door: the jet on the deck already shows which way the fire went, so each body it lit wears one flame.
  firebreak: {width:.19, strokes:FLAME},
  'kiln-door': {width:.19, strokes:FLAME},
  rebound: {width:.22, strokes:[[[-.75,.82],[.05,0],[-.75,-.82]], [[.2,.82],[1,0],[.2,-.82]]]},
  'loop-current': {width:.17, strokes:around(4, [[.34,0],[.82,.27],[.78,-.17],[1.42,.05]], Math.PI/4)},
  'pile-driver': {width:.19, strokes:around(4, [[1.05,.5],[1.05,1.05],[.5,1.05]])},
  'cold-storage': {width:.15, strokes:[ring(.72, Math.PI/2, Math.PI*5/2, 6),
    ...around(6, [[.72,0],[1.34,0]], Math.PI/2)]},
  'ground-wire': {width:.17, strokes:around(4, [[.34,0],[.82,.27],[.78,-.17],[1.42,.05]], Math.PI/4)},
};

/** Thick polylines as quads; each segment overruns by half its width so corners stay closed. */
function strokeGeometry(strokes:readonly Stroke[], width:number) {
  const positions:number[] = [], index:number[] = [];
  for (const stroke of strokes) for (let i = 0; i+1 < stroke.length; i++) {
    const [ax,ay] = stroke[i], [bx,by] = stroke[i+1], length = Math.hypot(bx-ax,by-ay);
    if (!length) continue;
    const ux = (bx-ax)/length*width/2, uy = (by-ay)/length*width/2, base = positions.length/3;
    positions.push(ax-ux-uy,ay-uy+ux,0, ax-ux+uy,ay-uy-ux,0, bx+ux+uy,by+uy-ux,0, bx+ux-uy,by+uy+ux,0);
    index.push(base,base+1,base+2, base,base+2,base+3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

// The same material profile as the station markers, so the first payment compiles no new program.
const basic = (color:number) => new T.MeshBasicMaterial({color, transparent:true, opacity:0,
  side:T.DoubleSide, depthTest:false, depthWrite:false, toneMapped:false});

type Slot = {back:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;face:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  family?:SettlementFamily;body:number;start?:number;at:Point;placed:boolean;heading:Point;height:number;radius:number;order:number};

export class SettlementMarks {
  private readonly shapes = new Map<string,{back:T.BufferGeometry;face:T.BufferGeometry}>();
  private readonly fallbackShape: {back:T.BufferGeometry;face:T.BufferGeometry};
  private readonly slots:Slot[] = [];
  private readonly turn = new T.Quaternion();
  private readonly heading = new T.Vector3();
  private order = 0;
  private disposed = false;

  constructor(scene:T.Scene) {
    for (const [family, {strokes, width}] of Object.entries(SHAPES) as [SettlementFamily,(typeof SHAPES)[SettlementFamily]][])
      this.shapes.set(family, {back:strokeGeometry(strokes, width+.17), face:strokeGeometry(strokes, width)});
    const diamondStrokes: Stroke[] = [ring(0.88, Math.PI / 6, Math.PI * 2 + Math.PI / 6, 6), [[-0.55, 0], [0, 0.55], [0.55, 0], [0, -0.55], [-0.55, 0]]];
    this.fallbackShape = {
      back: strokeGeometry(diamondStrokes, DEFAULT_STATION_SHAPE.width + 0.17),
      face: strokeGeometry(diamondStrokes, DEFAULT_STATION_SHAPE.width),
    };
    const first = this.shapes.get('cold-crossing')!;
    for (let i = 0; i < SLOTS; i++) {
      const back = new T.Mesh(first.back, basic(0x05080a)), face = new T.Mesh(first.face, basic(0xffffff));
      back.renderOrder = 22; face.renderOrder = 23;
      back.visible = face.visible = false;
      back.frustumCulled = face.frustumCulled = false;
      scene.add(back, face);
      this.slots.push({back, face, body:0, at:{x:0,y:0}, placed:false, heading:{x:1,y:0}, height:1, radius:14, order:0});
    }
  }

  /** One mark per body in the receipt. Anything that is not a station settlement is ignored. */
  paid(effect:Paid) {
    const receipt = effect.stationReceipt, deck = effect.flightDeckPayment ?? effect.postPayment;
    const family = receipt?.link ?? deck?.card;
    if (!family) return;
    const shape = this.shapes.get(family) ?? this.fallbackShape;
    const color = COLOUR[family as SettlementFamily] ?? fallbackColorFor(family);
    const heading = receipt ? {x:receipt.endpoint.x-receipt.origin.x, y:receipt.endpoint.y-receipt.origin.y} : {x:1,y:0};
    (receipt ?? deck)!.recipients.forEach((body, index) => {
      const slot = this.slots.find(s => s.family === family && s.body === body) ?? this.slots.find(s => !s.family) ??
        this.slots.reduce((a, b) => a.order < b.order ? a : b);
      const point = receipt?.points?.[index] ?? effect.flightDeckPayment?.points?.[index];
      slot.family = family; slot.body = body; slot.start = undefined; slot.order = ++this.order;
      slot.at = {x:point?.x ?? effect.x, y:point?.y ?? effect.y};
      // A receipt without positions names living bodies, so the first frame places them.
      slot.placed = !!point || index === 0;
      slot.heading = heading;
      slot.height = 1; slot.radius = 14;
      slot.back.geometry = shape.back; slot.face.geometry = shape.face;
      slot.face.material.color.setHex(color);
    });
  }

  /** Runs on simulation seconds, so pause and fixed-step captures show the same frames as play. */
  update(now:number|undefined, anchor:(id:number)=>SettlementAnchor|undefined, unit:number, camera:T.Camera, calm=false) {
    for (const slot of this.slots) {
      if (!slot.family) continue;
      if (now === undefined) { this.release(slot); continue; }
      slot.start ??= now;
      const age = now - slot.start;
      if (age < 0 || age >= LIFE) { this.release(slot); continue; }
      const live = anchor(slot.body);
      // A body the payment killed keeps its mark where it stood.
      if (live) { slot.at = {x:live.x, y:live.y}; slot.height = live.height; slot.radius = live.radius; slot.placed = true; }
      if (!slot.placed) { slot.back.visible = slot.face.visible = false; continue; }
      this.pose(slot, slot.family, age, unit, camera, calm);
    }
  }

  private pose(slot:Slot, family:SettlementFamily, age:number, unit:number, camera:T.Camera, calm:boolean) {
    // A little wider than the body it names, and never so large that neighbouring marks merge.
    const size = Math.min(26, Math.max(17, slot.radius*1.15)) / unit;
    const out = (t:number) => 1 - (1-Math.min(1, Math.max(0, t)))**3;
    let scale = 1, spin = 0, x = 0, y = 0;
    // The direction a directed family travels, as seen on screen.
    this.heading.set(slot.heading.x, 0, slot.heading.y).applyQuaternion(this.turn.copy(camera.quaternion).invert());
    const along = Math.atan2(this.heading.y, this.heading.x);
    if (family === 'cold-crossing' || family === 'cold-storage') {
      // Snaps shut and then holds dead still: the body is frozen.
      scale = 2.1 - 1.1*out(age/.16);
    } else if (family === 'return-pad') {
      // Keeps circling while the body reels, with a side-to-side rock that dies away.
      spin = age*Math.PI*3.4;
      scale = .75 + .35*out(age/.2);
      x = Math.sin(age*Math.PI*9)*.3*(1-age/LIFE);
    } else if (family === 'ice-stitch') {
      spin = along;
      const travel = 1.5*(1-out(age/.28));
      x = -Math.cos(along)*travel; y = -Math.sin(along)*travel;
    } else if (family === 'pilot-light') {
      scale = .7 + .45*out(age/.5);
      y = -.35 + 1.05*out(age/LIFE);
      x = Math.sin(age*Math.PI*5)*.09;
    } else if (family === 'switchyard' || family === 'loop-current' || family === 'ground-wire') {
      // Two outward kicks.
      scale = .85 + .5*Math.abs(Math.sin(Math.min(age, .5)*Math.PI*4));
    } else if (family === 'bank-warrant' || family === 'rebound') {
      spin = along;
      const travel = 1.2*out(age/.45);
      x = Math.cos(along)*travel; y = Math.sin(along)*travel;
    } else if (family === 'survey-post' || family === 'pile-driver') {
      scale = 1.8 - .9*out(age/.2);
    } else if (family === 'firebreak' || family === 'kiln-door') {
      // Catches as the jet passes, then rides above the body while it burns.
      scale = .28 + .17*out(age/.2);
      y = .3 + .5*out(age/LIFE);
    } else if (family === 'return-round') {
      // Share the frame with the penetrating hit. Keep the arrow off the
      // wound, the centre of the sight and the health and plate rails.
      const snap = calm ? 0 : 1-out(age/.24);
      x = .88; y = 1.08 - .12*snap;
      spin = -.9*snap;
      scale = .31 + .07*snap;
    }
    const alpha = age > LIFE-FADE ? (LIFE-age)/FADE : 1;
    for (const mesh of [slot.back, slot.face]) {
      mesh.visible = true;
      mesh.position.set(slot.at.x/unit, Math.max(.55, slot.height*.55), slot.at.y/unit);
      mesh.quaternion.copy(camera.quaternion);
      mesh.translateX(x*size); mesh.translateY(y*size);
      mesh.rotateZ(spin);
      mesh.scale.setScalar(size*scale);
    }
    slot.back.material.opacity = .8*alpha;
    slot.face.material.opacity = alpha;
  }

  private release(slot:Slot) { slot.family = undefined; slot.back.visible = slot.face.visible = false; }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const slot of this.slots) for (const mesh of [slot.back, slot.face]) { mesh.removeFromParent(); mesh.material.dispose(); }
    for (const {back, face} of this.shapes.values()) { back.dispose(); face.dispose(); }
    this.fallbackShape.back.dispose();
    this.fallbackShape.face.dispose();
    this.shapes.clear();
  }
}
