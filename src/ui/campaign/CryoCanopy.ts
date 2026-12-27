import './cryo-canopy.css';

type Phase = 'sealed' | 'cracked' | 'opening';
type Paint = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const W = 1600, H = 900;
const pane = 'M800 47 C1198 47 1371 81 1424 328 C1478 589 1400 775 1122 815 Q800 860 478 815 C200 775 122 589 176 328 C229 81 402 47 800 47Z';
const impacts = [[932, 364], [747, 413]] as const;
const ease = (n: number) => {
  const x = Math.min(1, Math.max(0, n));
  return x * x * (3 - 2 * x);
};

/** A scratch, crack or ice chip always lands in the same place after a pause or seek. */
function sequence(seed: number) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function surface(width: number, height: number, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  return ctx;
}

function ramp(c: Paint, x: number, y: number, dx: number, dy: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, x + dx, y + dy);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function plate(c: Paint, color: Ink, x: number, y: number, width: number, height: number, corner: number) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, width, height, corner);
  c.fill();
}

function bolt(c: Paint, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = ramp(c, 0, -1, 0, 2, '#02070c', '#000407', '#80a1ad');
  c.beginPath();
  c.arc(0, 0, 1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ramp(c, 0, -.77, 0, 1.54, '#adc6cb', '#435964', '#152129');
  c.beginPath();
  c.arc(0, 0, .76, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#09111a';
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + x + y;
    c.lineTo(.43 * Math.cos(a), .43 * Math.sin(a));
  }
  c.fill();
  c.restore();
}

/** One tile per canopy, shared by the shell, catches and close-up gauntlets. */
function lacquer() {
  const rng = sequence(1142), tile = surface(168, 168);
  const dots = tile.createImageData(168, 168);
  for (let i = 0; i < dots.data.length; i += 4) {
    dots.data[i] = dots.data[i+1] = dots.data[i+2] = rng() < .5 ? 255 : 0;
    dots.data[i+3] = 27 * rng() ** 3;
  }
  tile.putImageData(dots, 0, 0);
  return tile.createPattern(tile.canvas, 'repeat')!;
}

function wear(c: Paint, w: number, h: number, grain: CanvasPattern) {
  const rng = sequence(141);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = grain;
  c.fillRect(0, 0, w, h);
  const marks = [new Path2D(), new Path2D()];
  for (let i = 0; i < w; i++) {
    const x = rng() * w, y = rng() * h, s = 1 + 28 * rng() ** 4;
    const a = Math.atan2(w / 2 - x, y - h / 2) + rng() * .5;
    marks[i % 2].moveTo(x, y);
    marks[i % 2].lineTo(x + s * Math.cos(a), y + s * Math.sin(a));
  }
  c.lineWidth = .55;
  c.strokeStyle = '#08121a48';
  c.stroke(marks[0]);
  c.strokeStyle = '#f3ffff30';
  c.stroke(marks[1]);
  c.restore();
}

/** Bands follow the same egg-shaped port as the head end of the modelled lid.
 * The bulb seal traps a little of the cold light under the pressure lip. */
function collar(c: Paint, glass: Path2D, grain: CanvasPattern) {
  const steel = ramp(c, 82, 214, W - 164, 80, '#15232c', '#637e89', '#a8bdc2', '#2b414f', '#10202b', '#a2cacd', '#344d5c');
  const coat = ramp(c, 0, 0, 0, H, '#405362', '#111e29', '#1b3444', '#243c49', '#0c141c', '#04080d');
  c.fillStyle = '#070d14';
  c.fillRect(0, 0, W, H);
  const land = (width: number, ink: Ink, ...dash: number[]) => {
    c.setLineDash(dash);
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke(glass);
  };
  land(314, coat);
  land(304, '#000b15a8', 4, 8);
  land(276, '#060c13');
  land(251, steel);
  land(244, '#182934');
  land(235, coat);
  land(217, '#060e16', 3, 241);
  land(142, '#5d7884');
  land(139, '#050f15');
  land(120, '#1d333e');
  land(103, '#020b11');
  land(97, steel);
  land(93, '#182f40');
  land(80, '#80e7ff60', 336, 30);
  land(65, '#adefffed', 336, 30);
  land(55, '#f2ffff', 336, 30);
  land(49, '#50757f');
  land(45, '#172834');
  land(41, '#070f17');
  land(30, '#304652');
  land(27, '#101e25');
  land(14, steel);
  land(9, '#060b0f');
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fill(glass);
  c.restore();

  frost(c, glass);
  // From inside the pod its -X hinge is on our right. The catches opposite
  // slide out of the lid independently.
  for (const y of [318, 550]) {
    c.save();
    c.translate(W, y);
    c.scale(-1, 1);
    c.rotate(y < 500 ? .17 : -.15);
    plate(c, '#01050a', -30, -85, 172, 170, 15);
    plate(c, steel, -31, -82, 168, 164, 13);
    plate(c, ramp(c, 0, -80, 0, 164, '#536672', '#24394a', '#142430', '#080f13'), -34, -80, 168, 160, 12);
    plate(c, '#080f14', 53, -67, 65, 134, 10);
    const piston = ramp(c, 66, 0, 39, 0, '#0f222f', '#304955', '#c4e0ea', '#587281', '#102332');
    plate(c, piston, 66, -64, 39, 128, 3);
    for (const dy of [-52, 23]) {
      plate(c, '#060c12', 59, dy - 4, 56, 38, 4);
      plate(c, piston, 60, dy, 51, 26, 3);
      plate(c, '#557b87', 62, dy + 24, 49, 2, 1);
      bolt(c, 23, dy + 8, 12);
    }
    c.restore();
    // A retracted catch uncovers its empty slide and the blue stop lamp.
    c.save();
    c.translate(98, y + 6);
    c.rotate(y < 500 ? .14 : -.14);
    plate(c, '#07121b', -120, -49, 176, 98, 9);
    plate(c, ramp(c, 0, -46, 0, 94, '#93b0bc', '#192c38', '#304858'), -120, -46, 173, 92, 7);
    plate(c, '#070f19', -117, -39, 163, 78, 4);
    for (const dy of [-34, 20]) {
      plate(c, ramp(c, 0, dy, 0, 14, '#0f1b22', '#95afb9', '#213c4e'), -110, dy, 148, 14, 3);
    }
    c.shadowBlur = 12;
    c.shadowColor = '#56e8ff';
    plate(c, '#b8fcff', -44, -4, 76, 8, 3);
    c.restore();
  }
  // Passenger-service ticket. The bearer is separate from the passenger manifest.
  c.save();
  c.translate(85, 100);
  c.rotate(-.163);
  c.shadowBlur = 20;
  c.shadowOffsetY = 11;
  c.shadowColor = '#000a';
  plate(c, '#03090f', -8, -8, 275, 116, 10);
  c.shadowColor = 'transparent';
  plate(c, steel, -5, -6, 269, 108, 8);
  plate(c, '#12232e', -3, -3, 265, 103, 6);
  plate(c, ramp(c, 0, 0, 241, 97, '#accad2', '#fcf2d6', '#bbc7c0'), 5, 6, 249, 85, 3);
  c.fillStyle = '#11232a';
  c.font = '700 59px "Barlow Condensed", sans-serif';
  c.fillText('4112', 17, 58, 95);
  c.font = '700 24px "Barlow Condensed", sans-serif';
  c.fillText('MERIDIAN', 128, 38);
  c.fillText('MERCENARY CONTRACT', 17, 81, 204);
  let code = 124;
  for (const n of '3131111121121421314111232212143111') {
    c.fillRect(code, 46, Number(n), 12);
    code += Number(n) + 1;
  }
  bolt(c, 238, 20, 7);
  bolt(c, 238, 77, 7);
  c.restore();
  // Lindqvist's cloth tape crosses the free edge above the shoulder.
  c.save();
  c.translate(45, 654);
  c.rotate(.258);
  const tape = new Path2D('M0 0 L229 0 225 6 231 17 229 32 224 35 230 42 225 55 20 55 5 54 9 44 2 36 6 23 0 14 4 9Z');
  c.shadowBlur = 7;
  c.shadowOffsetY = 6;
  c.shadowColor = '#000b';
  c.fillStyle = ramp(c, 0, 0, 229, 0, '#98a69e', '#e1dcc4', '#c4c6b8', '#e2e4cd', '#abb8ad', '#f8f2d5');
  c.fill(tape);
  c.shadowColor = 'transparent';
  c.clip(tape);
  c.fillStyle = '#faebd332';
  for (let y = 0; y < 54; y += 2) c.fillRect(0, y, 229, 1);
  c.fillStyle = '#112029';
  c.font = '700 33px Kalam, cursive';
  c.fillText('Can fight. — L.', 17, 42, 196);
  c.restore();
  wear(c, W, H, grain);
}

function latch(grain: CanvasPattern) {
  const c = surface(260, 145, 1.2);
  c.translate(0, 6);
  plate(c, '#01080cda', 3, 15, 290, 109, 16);
  const alloy = ramp(c, 0, 10, 0, 98, '#a8bcc4', '#40515c', '#1a242e', '#142633', '#08121b', '#68838e');
  plate(c, alloy, 4, 10, 299, 110, 14);
  plate(c, '#0b171f', 6, 14, 273, 100, 11);
  plate(c, ramp(c, 0, 23, 0, 81, '#637a85', '#314c5b', '#243b48', '#142d3d'), 11, 19, 266, 91, 8);
  plate(c, alloy, 94, 4, 46, 118, 5);
  plate(c, '#0c1a21', 100, 10, 34, 104, 3);
  for (let i = 0; i < 5; i++) {
    const y = 16 + 18 * i;
    plate(c, ramp(c, 0, y, 0, 13, '#97bbc8', '#243542', '#172331'), 101, y, 32, 13, 2);
  }
  plate(c, '#0a151d', 25, 29, 46, 68, 10);
  plate(c, ramp(c, 0, 30, 0, 47, '#c2d4d7', '#97b5be', '#425969'), 26, 30, 44, 64, 9);
  bolt(c, 48, 62, 16);
  plate(c, '#140d06', 146, 27, 70, 24, 6);
  c.shadowColor = '#ff820b';
  c.shadowBlur = 19;
  plate(c, '#ffb440', 150, 31, 62, 16, 5);
  c.shadowColor = 'transparent';
  plate(c, '#ffe4a8', 151, 34, 60, 7, 3);
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = '#fda956';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(155 + i * 18, 61);
    c.lineTo(165 + i * 18, 76);
    c.lineTo(155 + i * 18, 91);
    c.stroke();
  }
  wear(c, 260, 140, grain);
  return c.canvas;
}

/** Uneven condensate bands along the seal, in low-resolution octaves. */
function condensation(c: Paint) {
  const rng = sequence(9228);
  const fog = surface(52, 33);
  const texture = fog.createImageData(52, 33);
  for (let i = 0; i < texture.data.length; i += 4) {
    texture.data[i] = 192;
    texture.data[i + 1] = 226;
    texture.data[i + 2] = 248;
    // Repeat the first row and column in the edge texels so all octaves tile.
    const src = (i / 4 % 52 === 51 ? i - 51 * 4 : i) % (52 * 32 * 4);
    texture.data[i + 3] = src === i ? 211 * rng() ** 3 : texture.data[src + 3];
  }
  fog.putImageData(texture, 0, 0);
  const mist = surface(640, 360);
  for (const depth of [1, 2, 4, 8]) {
    mist.globalAlpha = depth === 1 ? .86 : .51;
    const w = 640 / depth, h = 360 / depth;
    for (let x = 0; x < depth; x++) {
      for (let y = 0; y < depth; y++) mist.drawImage(fog.canvas, x * w, y * h, w, h);
    }
  }
  const feather = mist.createRadialGradient(330, 158, 53, 330, 158, 253);
  feather.addColorStop(0, '#0000');
  feather.addColorStop(1, '#000');
  mist.globalAlpha = 1;
  mist.globalCompositeOperation = 'destination-in';
  mist.fillStyle = feather;
  mist.fillRect(0, 0, 640, 360);
  c.drawImage(mist.canvas, 0, 0, W, H);
}

/** Frost flowers nucleate on the cold rubber and feather inwards. Their short
 * lateral spines grow at sixty degrees, leaving a clear patch above the face. */
function frost(c: Paint, glass: Path2D) {
  const rng = sequence(6117);
  c.save();
  c.clip(glass);
  c.save();
  c.translate(W / 2, H * .48);
  c.scale(1.6, 1);
  const veil = c.createRadialGradient(0, 0, 35, 0, 0, 462);
  ['#4291b219', '#3f95b429', '#508eb44c', '#84b9d46a', '#c4f1ffb5', '#335167ef'].forEach((v, i) => veil.addColorStop(i / 5, v));
  c.fillStyle = veil;
  c.fillRect(-W / 2, -H / 2, W, H);
  c.restore();
  condensation(c);
  const spines = new Path2D();
  function sprig(flower: Path2D, x: number, y: number, a: number, size: number, tier: number) {
    const dx = Math.cos(a) * size, dy = Math.sin(a) * size;
    const w = .014 + .46 / size;
    flower.moveTo(x, y);
    flower.lineTo(x + dx * .28 + dy * w, y + dy * .28 - dx * w);
    flower.lineTo(x + dx, y + dy);
    flower.lineTo(x + dx * .3 - dy * w, y + dy * .3 + dx * w);
    flower.closePath();
    if (tier === 0 || size < 15) return;
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      sprig(flower, x + dx * t, y + dy * t, a + (i % 2 ? 1 : -1) * (1 + rng() * .2),
        size * (.35 + rng() * .29) * (1 - t), tier - 1);
    }
  }
  for (let i = 0; i < 510; i++) {
    const a = i * 2.4, r = .82 + rng() * .26, u = Math.cos(a), v = Math.sin(a);
    const x = 800 + u * 684 * r, y = 450 + v * 428 * r;
    const d = 10 + (rng() ** 3) * (112 + Math.sin(9 * a) * 70);
    // Appending every vertex to one growing path can stall the opening
    // caption for half a second. Build each flower locally, still fill once.
    const flower = new Path2D();
    sprig(flower, x, y, a + Math.PI + (rng() - .5) * 2.6, d, 2);
    if (d > 76) sprig(flower, x, y, a + 1.7, d * .88, 2);
    spines.addPath(flower);
  }
  c.fillStyle = '#e9fcffb0';
  c.fill(spines);
  const drops = new Path2D(), glints = new Path2D();
  for (let i = 0; i < 3200; i++) {
    const x = rng() * W, y = rng() * H;
    const edge = Math.hypot((x - 800) / 646, (y - 410) / 378);
    if (edge < .53 && rng() < .94) continue;
    const r = .28 + rng() ** 9 * Math.min(edge, 1) * 4;
    drops.moveTo(x + r, y);
    drops.ellipse(x, y, r, r * 1.34, 0, 0, Math.PI * 2);
    glints.rect(x - r * .6, y + r * .52, r, Math.min(1.1, r));
  }
  c.fillStyle = '#28546836';
  c.fill(drops);
  c.fillStyle = '#ebffffa0';
  c.fill(glints);
  c.restore();
}

/** One continuous broken pane. Long radial splits fork into short slivers;
 * the partial transverse splits pick up light from the rim on only one side. */
function fissures(blow: 0 | 1) {
  const [x, y] = impacts[blow], rng = sequence(2249 + blow);
  const cracks = new Path2D(), hairlines = new Path2D(), chips = new Path2D();
  const rays = blow ? 16 : 12;
  let previous: number[] = [];
  for (let i = 0; i < rays; i++) {
    let a = (i + rng() * .85) * Math.PI * 2 / rays;
    const length = i % 4 === 0 ? 800 : 107 + rng() * 374;
    let px = 0, py = 0;
    cracks.moveTo(0, 0);
    const ray: number[] = [];
    for (let n = 0, d = 0; d < length; n++) {
      const l = d < 72 ? 4 + rng() * 16 : 21 + rng() * 59;
      a += (rng() - .5) * .54;
      const dx = Math.cos(a) * l, dy = Math.sin(a) * l;
      const x1 = px + dx, y1 = py + dy;
      cracks.lineTo(x1, y1);
      const width = (.025 + rng() * .14) * (d < 80 ? 2 : 1);
      chips.moveTo(px, py);
      chips.lineTo(x1, y1);
      chips.lineTo(px + dx * .46 - dy * width, py + dy * .46 + dx * width);
      chips.closePath();
      if (n < 12 && rng() < .4 && previous[n * 2] !== undefined) {
        hairlines.moveTo(x1, y1);
        hairlines.lineTo(previous[n * 2], previous[n * 2 + 1]);
      }
      if (rng() < .33) {
        const fork = a + (rng() > .5 ? 1 : -1) * (.5 + rng() * .71);
        const length = l * (1.1 + rng());
        hairlines.moveTo(x1, y1);
        hairlines.lineTo(x1 + Math.cos(fork) * length, y1 + Math.sin(fork) * length);
        hairlines.lineTo(x1 + Math.cos(fork - .15) * length * 1.5, y1 + Math.sin(fork - .15) * length * 1.5);
      }
      ray.push(x1, y1);
      px = x1; py = y1; d += l;
    }
    previous = ray;
  }
  return {x, y, cracks, hairlines, chips};
}

function fracture(c: Paint, glass: Path2D, cuts: ReturnType<typeof fissures>, reach: number) {
  const {x, y, cracks, hairlines, chips} = cuts;
  c.save();
  c.clip(glass);
  c.translate(x, y);
  c.beginPath();
  c.arc(0, 0, reach, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#dbfaff59';
  c.fill(chips);
  c.lineWidth = 2.8;
  c.strokeStyle = '#07131c99';
  c.stroke(cracks);
  c.translate(-.83, -1.02);
  c.strokeStyle = '#ebffffe6';
  c.lineWidth = 1.34;
  c.stroke(cracks);
  c.lineWidth = .84;
  c.stroke(hairlines);
  const crush = c.createRadialGradient(0, 0, 0, 0, 0, 108);
  crush.addColorStop(0, '#f3ffff');
  crush.addColorStop(.24, '#c6eefe6e');
  crush.addColorStop(1, '#a0e3ff00');
  c.fillStyle = crush;
  c.fillRect(-108, -108, 216, 216);
  c.restore();
}

function eject(c: Paint, blow: 0 | 1, t: number) {
  const [x, y] = impacts[blow], rng = sequence(421 + blow);
  const stop = blow ? 1.14 : .65;
  if (t >= stop) return;
  for (let i = 0; i < (blow ? 126 : 49); i++) {
    const a = i * 2.4, flight = t - rng() * .19, v = 235 + rng() * 1160;
    const arc = 1 + flight ** 2 * 1.25;
    const size = (.9 + rng() ** 5 * (blow ? 28 : 10)) * arc;
    const px = x + Math.cos(a) * v * flight * arc;
    const py = y + Math.sin(a) * v * flight * arc + 920 * flight ** 2;
    const twist = rng() * 9 + 2;
    if (flight < 0 || px < -60 || px > W + 60 || py < -60 || py > H + 60) continue;
    c.save();
    c.globalAlpha = 1 - ease((t / stop - .47) * 1.9);
    c.translate(px, py);
    c.rotate(a + flight * twist);
    c.scale(size * Math.cos(flight * twist + i), size);
    c.fillStyle = '#c5f6ffa8';
    c.beginPath();
    c.moveTo(-.5, -.8);
    c.lineTo(.9, 0);
    c.lineTo(.13, 1.6);
    c.lineTo(-.65, .25);
    c.fill();
    c.fillStyle = '#e9ffffea';
    c.beginPath();
    c.moveTo(-.5, -.8);
    c.lineTo(.9, 0);
    c.lineTo(.13, 1.6);
    c.fill();
    c.restore();
  }
}

/** A close-up of the Bathys pressure glove. The v2 portrait's shield, knuckle
 * saddles and cuff are in design millimetres, relative to the wrist. The
 * right fist hits with the leading knuckles, then the left palm drives the
 * lid away. Both hands withdraw before the next prompt can be acted on. */
function gauntlet(c: Paint, blow: 0 | 1, seconds: number, grain: CanvasPattern) {
  const palm = blow === 1;
  const extend = ease(seconds / .056);
  const retract = ease((seconds - (palm ? .208 : .105)) / (palm ? .285 : .224));
  const away = 1 - extend + retract;
  if (away >= .999) return;
  const [x, y] = impacts[blow];
  const side = palm ? -1 : 1, scale = (palm ? 1.94 : 2.29) * (1 + away * .52);
  const push = palm ? ease((seconds - .17) / .16) * (1 - retract) : 0;
  const compress = extend * (1 - ease((seconds - .068) / .056));
  const ink = '#09111b';
  const shape = (path: string, fill: Ink, line = 0) => {
    const p = new Path2D(path);
    c.fillStyle = fill;
    c.fill(p);
    if (line) {
      c.lineWidth = line * .72;
      c.strokeStyle = ink;
      c.stroke(p);
    }
  };
  c.save();
  c.translate(x + side * away * 616 + 119 * push, y + away * 860);
  // Let the rim fit the viewport but keep the hand in proportion on a resize.
  c.scale((W / H) * (innerHeight / Math.max(1, innerWidth)), 1);
  c.rotate((palm ? .32 : -.55) - side * (away * .45 + retract * .13));
  c.scale(scale * (1 - push * .21), scale * (1 - push * .13));
  c.translate(palm ? -1 : 19, palm ? 34 : 99);
  c.lineJoin = 'round';
  c.save();
  c.rotate((palm ? .21 : .08) * (1 - away) + .08 * side * compress);
  // The sleeve runs underneath all three locking rings.
  shape('M-51 -6 L-68 64 -89 174 -97 430 H100 L91 174 72 65 50 -6Z', '#18232f', 3);
  const ceramic = ramp(c, -91, 83, 169, 23, '#213e53', '#82adbf', '#cee0da', '#9eb6bd', '#354c5a', '#101f2a');
  shape('M-61 54 L54 49 76 74 97 226 70 282 -55 276 -96 236 -80 92Z', ceramic, 3);
  shape('M-79 93 L-62 56 -55 59 -73 93 -90 227 -78 240 -94 235Z', '#c4f1ff8a');
  shape('M75 79 L96 225 70 282 -53 276 -89 243 -38 265 50 259 77 219Z', '#18283699');
  shape('M-60 105 L-38 82 35 83 63 130 72 231 -45 224 -67 202Z',
    ramp(c, -52, 83, 88, 82, '#316380', '#1d3d51', '#142331'), 2);
  shape('M-60 105 L-38 82 35 83 42 94 -31 89 -60 109Z', '#6594a5');
  shape('M-60 109 L-54 199 -26 221 -45 224 -67 202Z', '#3c657c');
  bolt(c, 26, 107, 6);
  bolt(c, -37, 112, 6);
  shape('M-32 137 H23 L29 149 H-28Z', '#142330', 1);
  shape('M-26 141 H20 L21 144 H-25Z', '#83d7dd');
  shape('M-66 63 Q-7 92 76 54 L82 111 Q-13 142 -80 120Z', ramp(c, 0, 74, 0, 57, '#040d18c4', '#13243700'));
  for (const [k, color] of ['#8295a1', '#243544', '#c47042'].entries()) {
    c.save();
    c.translate(0, 7 + k * 21);
    c.scale(.93 + k * .06, 1);
    const lock = ramp(c, -69, 0, 138, 0, '#0f1a26', color, color, '#11212e', '#0e1723');
    shape('M-63 -16 Q-9 4 61 -17 L68 1 Q0 26 -68 1Z', lock, 2.3);
    shape('M-61 -14 Q-9 5 60 -15 V-12 Q-8 9 -61 -11Z', '#d2f3ff70');
    shape('M-63 -16 L-51 -13 -57 5 -68 1Z', '#b3f6ff58');
    shape('M21 -8 L31 -10 39 5 25 8Z', '#0515219c');
    c.restore();
  }
  c.restore();
  c.rotate(-side * retract * .38);
  // Curl each link away from the glass as the open hand falls back.
  c.scale(side, palm ? 1 : .79);
  const digit = (u: number, v: number, yaw: number, width: number, length: number, bend: number) => {
    c.save();
    c.translate(u, v);
    c.rotate(yaw);
    c.scale(width, 1);
    const toe = ramp(c, -14, 0, 28, 0, '#345060', '#384452', '#172633', '#0b1520');
    for (let i = 0; i < 3; i++) {
      const step = length * [ .43, .32, .25 ][i] * Math.max(.12, Math.cos(bend * (1 + .38 * i)));
      plate(c, ink, -14, -step - 9, 28, step + 18, 10);
      plate(c, toe, -12, -step - 7, 24, step + 14, 9);
      const cap = i === 2 ? '#445763' : ramp(c, -10, 0, 19, 0, '#607987', '#c7d7d6', '#ece7d7', '#7b8b98');
      c.save();
      c.translate(0, -step);
      c.scale(1, step * .043 + .4);
      shape('M-12 2 L-6 -3 5 -4 12 0 12 7 8 13 -7 13 -12 8Z', ink);
      shape('M-10 2 L-5 -2 5 -2 10 1 9 6 5 10 -7 10 -10 6Z', cap);
      shape('M-10 2 L-5 -2 5 -2 10 1 3 0 -5 0 -10 6Z', '#e3ffff9e');
      shape('M-10 6 L-5 8 6 7 10 2 9 6 5 10 -7 10Z', '#27374665');
      c.restore();
      c.translate(0, -step);
      c.scale(.92, 1);
      c.rotate(yaw * -.17);
      if (bend > 1.15) break;
    }
    c.restore();
  };
  const bend = palm ? .08 + (1 - extend) * .63 + retract * .91 : 1.17;
  digit(-36, -100, palm ? -.17 : -.065, 1, 86, bend);
  digit(-9, -108, .01, 1.02, 94, bend);
  digit(18, -107, palm ? .17 : .03, .94, 86, bend + .04);
  digit(43, -97, palm ? .41 : .05, .83, 70, bend + .08);
  digit(-40, -30, palm ? -.99 - retract * .16 : -.72, 1.14, 88, palm ? .4 + retract * .54 : 1.19);
  if (!palm) {
    shape('M-38 -27 Q-84 -41 -76 -86 Q-63 -119 -45 -85Z', '#233645', 3);
    shape('M-73 -81 L-70 -91 -52 -99 -47 -84 -54 -70 -70 -66Z', '#8aa5b1', 2);
  }
  shape('M-49 -96 L-17 -104 26 -104 51 -91 58 -55 49 -6 Q0 12 -46 -3 L-62 -40Z',
    ramp(c, -40, -104, 0, 100, '#425c6e', '#2b3945', '#182634', '#0e141e'), 3);
  shape('M-49 -96 L-17 -104 27 -104 49 -91 33 -90 2 -95 -31 -89 -47 -70Z', '#435562');
  shape('M-49 -46 L-45 -85 -27 -91 -14 -100 5 -96 22 -99 41 -86 47 -57 43 -28 26 -8 -9 -6 -37 -16Z', '#0e1c28', 2);
  const shield = ramp(c, -46, -94, 69, 98, '#93becd', '#ebf1df', '#b6ccc9', '#718a9f');
  shape('M-38 -73 L-31 -88 -20 -89 -12 -96 5 -90 22 -94 36 -82 42 -55 40 -31 25 -15 5 -11 -21 -33Z', shield, 1.5);
  shape('M-38 -73 L-31 -88 -20 -89 -12 -96 5 -90 22 -94 36 -82 21 -88 5 -84 -11 -91 -26 -83Z', '#f4ffffab');
  shape('M-40 -62 L-24 -30 -5 -12 -27 -18 -42 -43Z', '#536875');
  shape('M-25 -45 L7 -19 25 -22 38 -34 39 -56 31 -75 36 -82 42 -55 40 -31 25 -15 5 -11 -21 -33Z', '#405a697d');
  c.setLineDash([2.4, 2.4]);
  c.lineWidth = .88;
  c.strokeStyle = '#b3c7c986';
  c.stroke(new Path2D('M-48 -87 Q-59 -51 -37 -16 M39 -91 Q70 -34 34 -9'));
  c.scale(side, 1);
  c.fillStyle = '#162835';
  c.font = '700 23px "Barlow Condensed", sans-serif';
  c.fillText('4112', -13, -46, 30);
  c.globalCompositeOperation = 'source-atop';
  c.scale(.44, .44);
  c.fillStyle = grain;
  c.fillRect(-360, -500, 720, 1400);
  c.restore();
}

function mount(host: HTMLElement) {
  const root = document.createElement('div'), lid = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.className = 'cryo-canopy';
  lid.className = 'cryo-lid';
  const lining = surface(W, H, 1.2), glass = new Path2D(pane);
  const grain = lacquer();
  collar(lining, glass, grain);
  const damage = surface(W, H), spray = surface(W, H);
  const bolts = [latch(grain), latch(grain)];
  bolts.forEach((bolt, i) => {bolt.className = 'cryo-bolt cryo-bolt-' + i;});
  lid.append(lining.canvas, damage.canvas);
  root.append(lid, ...bolts, spray.canvas);
  host.prepend(root);
  return {root, lid, bolts, damage, spray, grain, glass, cuts: [fissures(0), fissures(1)], lastDamage: -1, spraying: false};
}

/** Optical foreground only. The live gantry remains visible through the glazing.
 * Authoritative impact and hatch timing comes exclusively from the campaign. */
export class CryoCanopy {
  private scene?: ReturnType<typeof mount>;

  constructor(private host: HTMLElement) {}

  update(phase: Phase | null, seconds: number, reducedMotion: boolean, flashIntensity: number) {
    if (!phase || (phase === 'opening' && seconds >= 1.25)) {
      if (this.scene) {
        this.scene.root.querySelectorAll('canvas').forEach(canvas => {canvas.width = canvas.height = 0;});
        this.scene.root.remove();
        this.scene = undefined;
      }
      return;
    }
    const scene = this.scene ??= mount(this.host);
    const {root, lid, bolts, damage, spray} = scene;
    const opening = phase === 'opening';
    const blow = opening ? 1 : 0;
    const t = Math.max(0, seconds);
    const hit = Math.max(0, t - .044);
    const radius = reducedMotion ? 1000 : Math.round(1000 * ease(hit / .19));
    const key = phase === 'sealed' ? 0 : radius + 1001 * blow;
    if (key !== scene.lastDamage) {
      scene.lastDamage = key;
      damage.clearRect(0, 0, W, H);
      if (phase !== 'sealed') fracture(damage, scene.glass, scene.cuts[0], opening ? 1000 : radius);
      if (opening) fracture(damage, scene.glass, scene.cuts[1], radius);
    }
    const spraying = !reducedMotion && phase !== 'sealed' && t < (opening ? 1.14 : .65);
    if (spraying || scene.spraying) spray.clearRect(0, 0, W, H);
    scene.spraying = spraying;
    if (spraying) {
      eject(spray, blow, hit);
      gauntlet(spray, blow, t, scene.grain);
    }
    // Both catches clear when PURSER releases them. The ice still holds.
    const release = (delay: number) => phase === 'sealed' ? 0 : opening || reducedMotion ? 94 : 94 * ease((t - delay) / .16);
    bolts[0].style.transform = 'scaleX(-1) translateX(' + release(.18) + '%) rotate(-8deg)';
    bolts[1].style.transform = 'scaleX(-1) translateX(' + release(.08) + '%) rotate(8deg)';
    const swing = opening && !reducedMotion ? ease((t - .17) / .68) : 0;
    const kick = reducedMotion || phase === 'sealed' ? 0 : Math.sin(hit * 63) * Math.exp(-hit * 15);
    lid.style.transform = 'scale(' + (1 + Math.abs(kick) * .047) + ') rotateY(' + swing * -89 + 'deg)';
    lid.style.opacity = String(opening ? 1 - ease((t - .61) / .24) : 1);
    root.style.setProperty('--seal', String(opening ? 1 - ease((t - .29) / .69) : 1));
    const pulse = reducedMotion ? 0 : .045 * (1 + Math.sin(t * 1.87));
    lid.style.setProperty('--breath', String(.11 + pulse));
    const strike = phase === 'sealed' || reducedMotion ? 0 : ease(t / .06) * Math.exp(-hit * 11) * .31 * flashIntensity;
    const mist = opening ? ease(t / .6) * (1 - ease((t - .86) / .39)) * .45 : 0;
    root.style.setProperty('--vapour', String(strike + mist));
  }
}
