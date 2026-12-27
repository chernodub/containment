import {incomingDamageLabel} from './incomingDamageLabel';
export {incomingDamageLabel} from './incomingDamageLabel';
import {formatDamage} from '../../game/formatDamage';
import {exchangeEnemy, exchangeMarine} from './exchangeGlyphs';
import {MORTAR_RADIUS, QUILL_RADIUS, QUILL_SPEED} from '../../game/enemies/speciesTactics';
import {activePowerMs, lanceWidth, LANCE_RANGE, pulseContains, ringBand} from '../../game/enemies/elitePowers';
import {guardianMeleeShape, guardianRadius} from '../../game/enemies/bossDefinitions';
import {chargeReach, ENEMY_ATTACK_SHAPES} from '../../game/enemies/attackShapes';
import {WEAPONS} from '../../game/combat/catalog';
import {AREA_ATTACK_RADIUS} from '../../game/enemies/QueenBossSystem';
import {getCampaign, getDepletedArrival, getRepairDecision, getRoomDamage} from '../gameAdapter';
import {MELEE_ATTACKS, meleeStrikeContains} from '../../game/enemies/meleeAttacks';
import type {DepthGame} from '../../DepthGame';
import type {AttackFootprint, LastExchange} from "../../game/enemies/LastExchange";
import type {IncomingDamageReceipt, RunStatsSnapshot} from '../../game/abilities/RunStats';
import {ENEMIES} from '../../game/enemies/catalog';
import {generateRun} from '../../game/roguelike/run';
import {canTraverseExpedition} from '../../game/world/expeditionGeometry';
import {ROOM_TEMPLATES} from '../../game/roguelike/roomTemplates';
import {SACRIFICE_ENDING} from '../../game/roguelike/storyRooms';
import {escapeHtml} from './initialTemplates';
import {endingTransmission} from './endingTransmission';
import {studioImage} from '../studioArt';
import {ABILITY_CATALOG} from '../../game/abilities/catalog';
import {segmentDistance} from '../../game/abilities/AbilitySystem';
import {kitOf} from '../../game/roguelike/divisions';

// The studio cutouts share a wide transparent canvas. These six carry
// claws, fins or a spear beyond its central square.
const widePortraits = new Set(['crawler', 'skate', 'needle', 'stalker', 'reaper', 'harrier']);

/** The last receipt identifies the hit. The room ledger can explain a different, bigger loss. */
function fatalSummary(game: DepthGame, last: IncomingDamageReceipt | undefined, leading?: [string, number]) {
  if (game.timeDebtExpired) return `<section class="defeat-hit" aria-label="Time Debt expired"><div>
    <span class="defeat-label">Time Debt expired</span><h3>${game.timeDebtKills}/2 kills</h3>
    <p>Get two kills or defeat one Elite within 3.2 seconds.</p></div></section>`;
  const family = last?.guardian ?? last?.enemyFamily;
  const portrait = last && family && last.source !== 'unknown' && last.source !== 'scripted' && last.source !== 'self-blast'
    ? studioImage(family === 'queen' ? 'route-legacy-queen' : `route-threat-${family}`,
        widePortraits.has(family) ? 'fatal-portrait wide' : 'fatal-portrait', 1120, 476) : '';
  const slot = game.deathReadyAbility;
  const ready = slot && kitOf(game.expedition.build)[slot];
  const insight = leading && last && leading[1] > last.amount
    ? `Most damage taken · ${leading[0]} (${formatDamage(leading[1])} this sector)`
    : ready ? `${ABILITY_CATALOG[ready].name} was ready in the last second.` : '';
  return `<section class="defeat-hit" aria-label="Fatal hit">${portrait}<div>
    <span class="defeat-label">Fatal hit${last ? ` · ${escapeHtml(formatDamage(last.amount))} damage` : ''}</span>
    <h3>${last ? escapeHtml(incomingDamageLabel(last)) : 'No hit recorded'}</h3>
    ${insight ? `<p>${escapeHtml(insight)}</p>` : ''}
  </div></section>`;
}

export function incomingDamageReport(game: DepthGame, stats: RunStatsSnapshot) {
  // A legacy save can carry a hit from an earlier room.
  const last = stats.lastDamage?.room === game.node.id ? stats.lastDamage : undefined;
  if (!last) {
    return {
      summary: fatalSummary(game, undefined),
      details: '<section class="incoming-report" aria-label="Failure analysis"><div class="fatal-details"><h3>Damage source unavailable</h3><p>No final hit was recorded in this sector.</p></div></section>',
    };
  }
  const trace=getDepletedArrival(game);
  const graph=generateRun(game.expedition.run.seed,game.expedition.run.version,game.expedition.run.roomOrder);
  const earlier=trace&&graph.nodes.find(candidate=>candidate.id===trace.leadingHit.room);
  const repair = getRepairDecision(game);
  const repairRoom = repair && graph.nodes.find(candidate => candidate.id === repair.room);
  const repairOffer = repair && {locker:'Emergency supply locker', infirmary:'Field infirmary', service:'Repair health'}[repair.offer];
  const repairChoice = repair?.choice === 'took' ? 'Took repair'
    : repair?.offer === 'infirmary' ? 'Chose Exposed workshop'
    : repair?.offer === 'locker' ? 'Chose Early salvage' : 'Passed repair';
  const arrival = trace && earlier
    ? `<p>Entered at ${Math.round(trace.entrySuit)} suit · ${escapeHtml(ROOM_TEMPLATES[earlier.templateId].name)} cost ${escapeHtml(formatDamage(trace.total))}, mostly ${escapeHtml(incomingDamageLabel(trace.leadingHit))}.</p>` : '';
  const decision = repair && repairRoom
    ? `<p><strong>${escapeHtml(repairOffer!)}</strong> · ${escapeHtml(ROOM_TEMPLATES[repairRoom.templateId].name)}<br>${repairChoice} (${repair.choice === 'took' ? `+${Math.round(repair.hp)} HP` : `${Math.round(repair.hp)} HP forgone`})</p>` : '';
  const exchange = lastExchangeDiagram(game, last);
  const diagram = arrival || decision ? `<div class="depleted-arrival">${exchange}${arrival}${decision}</div>` : exchange;
  const ready=game.deathReadyAbility;
  const escape=ready?`<p class="fatal-escape">${ready[0].toUpperCase()+ready.slice(1)} was ready</p>`:'';
  const room = ROOM_TEMPLATES[game.node.templateId].name;
  const sources = new Map<string, number>();
  const {sources: receipts, total} = getRoomDamage(game);
  for (const receipt of receipts) {
    const label = incomingDamageLabel(receipt);
    sources.set(label, (sources.get(label) ?? 0) + receipt.amount);
  }
  const grouped = [...sources].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const format = (amount: number) => escapeHtml(formatDamage(amount));
  const fatalLabel = incomingDamageLabel(last);
  const leading = grouped[0];
  const roomDominates = leading && leading[1] > last.amount && leading[1] > total / 2;
  const headline = game.timeDebtExpired ? 'Time Debt expired' : roomDominates ? leading[0] : fatalLabel;
  const summary = game.timeDebtExpired ? `${game.timeDebtKills}/2 kills · ${format(last.amount)} dmg triggered debt` : roomDominates
    ? `${format(leading[1])} dmg · final ${escapeHtml(fatalLabel)} (${format(last.amount)})`
    : `${format(last.amount)} dmg on fatal hit`;
  return {
    summary: fatalSummary(game, last, leading),
    details: `<section class="incoming-report" aria-label="Failure analysis"><div class="fatal-details"><div class="fatal-source"><span class="eyebrow">${game.timeDebtExpired ? 'CAUSE OF DEATH' : roomDominates ? 'LARGEST ROOM LOSS' : 'FATAL HIT'}</span><h3>${escapeHtml(headline)}</h3><p>${escapeHtml(room)} · ${summary}</p>${escape}</div></div>${diagram}</section><section class="incoming-breakdown" aria-label="Cumulative room loss"><div class="telemetry-heading"><span class="eyebrow">CUMULATIVE ROOM LOSS BY SOURCE</span></div>${grouped.length ? `<ol>${grouped.map(([label, amount]) => `<li><span>${escapeHtml(label)}</span><i aria-hidden="true" style="--incoming-share:${total ? amount / total * 100 : 0}%"></i><strong>${format(amount)}</strong></li>`).join('')}</ol>` : '<p>No room damage totals recorded.</p>'}</section>`,
  };
}

/** Keep the standard transmission intact. The optional story ends at the orchard. */
export function completionEnding(game: DepthGame): string {
  const story = game.storyRoom;
  const memorial = !!getCampaign(game);
  const exactEnding = memorial ? 'MERIDIAN DESTROYED / ALL ABOARD LOST / NEW EARTH SPARED'
    : story ? SACRIFICE_ENDING : 'Containment restored.';
  const lines = exactEnding.split(' / ').map(line => `<span>${escapeHtml(line)}</span>`).join('<span class="ending-separator"> / </span>');
  const label = memorial ? 'IN MEMORY OF MERIDIAN' : story ? 'FINAL TRANSMISSION' : 'EXPEDITION COMPLETE';
  return `<section class="completion-ending" aria-label="Expedition ending" data-ending="${story ? 'sacrifice' : 'restored'}"${memorial ? ' data-memorial' : ''}><span class="eyebrow">${label}</span>${story && !memorial ? endingTransmission() : ''}<h2 class="ending-exact">${lines}</h2><span class="ending-rule" aria-hidden="true"></span></section>`;
}

/** A cause-specific illustration for old or incomplete receipts. */
function attackGuide(receipt: RunStatsSnapshot['lastDamage']): LastExchange {
  const source = receipt?.source;
  const family = receipt?.enemyFamily ?? (source==='enemy-projectile'?'spitter':source==='enemy-charge'?'brute':'queen');
  const marine = {x:55,y:0,angle:Math.PI,radius:16};
  if (receipt?.power) {
    // A delayed death can outlive the recorded impact. Use the native
    // dimensions and show this as a guide with no invented player history.
    const id=receipt.power;
    const ring=id==='ring', band=ringBand(family);
    const x=ring ? marine.x-(band.innerRadius+band.outerRadius)/2 : -90;
    const power={id,phase:'active' as const,x,y:0,remainingMs:0,durationMs:activePowerMs(id),
      ...(ring ? band : {endX:x+LANCE_RANGE,endY:0,width:lanceWidth(family)})};
    const shape:AttackFootprint['shape']=ring ? {kind:'circle',range:band.outerRadius}
      : {kind:'line',range:LANCE_RANGE,width:lanceWidth(family),halfAngle:0};
    return {marine,attacks:[],blockers:[],fatal:{owner:-1,family,x,y:0,angle:0,shape,power,at:0,committed:true}};
  }
  let shape: AttackFootprint['shape'] = {kind:'circle',range:AREA_ATTACK_RADIUS};
  if (source==='enemy-contact' && family!=='queen') {
    const melee=MELEE_ATTACKS[family].shape;
    shape=receipt?.guardian?guardianMeleeShape(receipt.guardian,melee):melee;
  }
  if (source==='enemy-charge') shape={kind:'line',range:chargeReach(family),width:2*guardianRadius(receipt?.guardian,ENEMIES[family].radius),halfAngle:0};
  if (source==='enemy-projectile') shape={kind:'line',range:ENEMY_ATTACK_SHAPES.spitterProjectileSpeed*ENEMY_ATTACK_SHAPES.spitterProjectileLife,width:2*ENEMY_ATTACK_SHAPES.spitterProjectileRadius,halfAngle:0};
  if (source==='enemy-projectile' && family==='quillback')
    shape={kind:'line',range:QUILL_SPEED*ENEMY_ATTACK_SHAPES.spitterProjectileLife,width:2*QUILL_RADIUS,halfAngle:0};
  if (source==='acid-pool') shape={kind:'circle',range:family==='mortar'?MORTAR_RADIUS:AREA_ATTACK_RADIUS*.75};
  if(source==='self-blast') shape={kind:'circle',range:WEAPONS.rocket.splashRadius};
  const known=source && source!=='scripted' && source!=='unknown';
  const x=source==='enemy-projectile'?-90:source==='enemy-contact'?marine.x-Math.min(shape.range*.72,75):0;
  return {marine,attacks:[],blockers:[],
    fatal:known?{owner:-1,family,x,y:0,angle:0,shape,at:0,committed:true}:undefined};
}

/** Plot local collision geometry and the footprints retained by the death receipt. */
function lastExchangeDiagram(game: DepthGame, receipt: IncomingDamageReceipt): string {
  if (receipt.source === 'scripted' || receipt.source === 'unknown') {
    return `<div class="exchange-facts"><h3>Recorded damage</h3><p>${escapeHtml(incomingDamageLabel(receipt))} · ${escapeHtml(formatDamage(receipt.amount))} dmg</p><p>Attack position unavailable.</p></div>`;
  }
  const recorded = !!game.deathExchange?.fatal;
  const exchange = recorded ? game.deathExchange! : attackGuide(receipt);
  const {marine, earlier, fatal, attacks, blockers} = exchange;
  const shapes = fatal ? [...attacks, fatal] : attacks;
  // A fan traces four shots but has one shooter. Acid patches and blasts
  // have no body at the center. A pulse does.
  const casters = shapes.filter((attack,index)=>
    (attack.shape.kind!=='circle'||attack.power?.id==='ring') &&
    !shapes.slice(index+1).some(later=>later.owner===attack.owner&&later.at===attack.at));
  const xy = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const contains = (attack: AttackFootprint, x: number, y: number) => attack.power ? pulseContains(attack.power,{x,y}) : attack.shape.kind === 'circle'
    ? Math.hypot(x-attack.x,y-attack.y) <= attack.shape.range+marine.radius
    : meleeStrikeContains(attack.shape, attack.x, attack.y, attack.angle, x, y, marine.radius);
  // Search outward from the impact. Keep steps traversable from the earlier pose
  // when available, so an obstacle crossed later does not suggest an escape.
  let step: {x:number;y:number} | undefined = fatal ? undefined : {x:marine.x,y:marine.y-45};
  const movement = earlier ? Math.hypot(earlier.x-marine.x,earlier.y-marine.y) : 0;
  const away = earlier && movement > 1 ? Math.atan2(marine.y-earlier.y,marine.x-earlier.x)
    : fatal ? Math.atan2(marine.y-fatal.y,marine.x-fatal.x) : 0;
  // A projectile or charge might keep travelling past this impact if the
  // marine moves. Prefer a sidestep to backing up in the same lane.
  const line = fatal?.shape.kind === 'line' ? {
    x:fatal.x, y:fatal.y, angle:fatal.angle, clearance:fatal.shape.width/2+marine.radius+4,
  } : undefined;
  const preferred = line ? line.angle + (Math.sin(away-line.angle)<0?-1:1)*Math.PI/2 : away;
  const caster = fatal && casters.includes(fatal) ? fatal : undefined;
  const gap = caster ? Math.hypot(marine.x-caster.x,marine.y-caster.y) : Infinity;
  const clearance = caster ? guardianRadius(receipt.guardian,ENEMIES[caster.family].radius) + marine.radius : 0;
  // The receipt has no time-resolved traces for surviving pellets. A clear
  // point at impact cannot establish a safe step through a moving volley.
  const staticEscape = !recorded || receipt.source !== 'enemy-projectile' || !!receipt.power;
  for (let distance=52; staticEscape && distance<=240 && !step; distance+=4) {
    for (let direction=0; direction<64; direction++) {
      const angle = preferred + Math.ceil(direction/2) * (direction%2 ? 1 : -1) * Math.PI / 32;
      const point = {x:marine.x+distance*Math.cos(angle),y:marine.y+distance*Math.sin(angle)};
      if (line) {
        const lateral=(point.y-line.y)*Math.cos(line.angle)-(point.x-line.x)*Math.sin(line.angle);
        if (Math.abs(lateral)<line.clearance) continue;
      }
      // Passing behind a melee arc is no escape if the path crosses the
      // attacker. Allow an already touching marine to move out of contact.
      if (caster && (Math.hypot(point.x-caster.x,point.y-caster.y) < clearance ||
          segmentDistance(caster,marine,point) + .001 < Math.min(clearance,gap))) continue;
      if (shapes.some(attack => contains(attack,point.x,point.y) ||
        contains(attack,point.x-8*Math.cos(angle),point.y-8*Math.sin(angle)))) continue;
      if (recorded && (!canTraverseExpedition(game.geometry, marine, point, marine.radius)
        || earlier && !canTraverseExpedition(game.geometry, earlier, point, marine.radius))) continue;
      if (!recorded && blockers.some(b => point.x>=b.x-marine.radius&&point.x<=b.x+b.width+marine.radius
        && point.y>=b.y-marine.radius&&point.y<=b.y+b.height+marine.radius)) continue;
      step = point;
      break;
    }
  }
  const radial = (shape: AttackFootprint['shape']) => shape.kind === 'circle' || shape.halfAngle >= Math.PI;
  // Frame the source as well as the impact. A long beam may continue out
  // of view beyond the marine. Its origin and both sides of a charge stay
  // visible, including the rounded collision cap and the caster silhouette.
  const nearby = casters.filter(a=>a!==caster && Math.hypot(a.x-marine.x,a.y-marine.y)<160);
  const focus = [marine, ...nearby, ...(earlier ? [earlier] : []), ...(step ? [step] : [])];
  let left = Math.min(...focus.map(p=>p.x)), right = Math.max(...focus.map(p=>p.x));
  let top = Math.min(...focus.map(p=>p.y)), bottom = Math.max(...focus.map(p=>p.y));
  const include = (x:number,y:number,radius=0) => {
    left=Math.min(left,x-radius); right=Math.max(right,x+radius);
    top=Math.min(top,y-radius); bottom=Math.max(bottom,y+radius);
  };
  if (fatal) {
    const {x,y,angle,shape} = fatal, reach = shape.range;
    if (shape.kind === 'circle' || radial(shape)) include(x,y,reach);
    else if (shape.kind === 'line') {
      const along = Math.min(reach, gap+30);
      include(x,y,shape.width/2);
      include(x+Math.cos(angle)*along,y+Math.sin(angle)*along,shape.width/2);
    } else {
      include(x,y);
      const edge = (a:number) => include(x+Math.cos(a)*reach,y+Math.sin(a)*reach);
      edge(angle-shape.halfAngle); edge(angle+shape.halfAngle);
      for (let i=0;i<4;i++) {
        const axis=i*Math.PI/2;
        if (Math.cos(axis-angle) >= Math.cos(shape.halfAngle)) edge(axis);
      }
    }
  }
  const stride = step ? Math.hypot(step.x-marine.x,step.y-marine.y) : Infinity;
  const glyphScale = Math.max(1,(bottom-top+50)/202,(right-left+50)/512);
  const suitScale = Math.max(.74,Math.min(glyphScale,stride/46,gap/46));
  const enemyScale = Math.max(.74,Math.min(glyphScale,gap/46));
  const safeRadius = marine.radius*suitScale*1.05;
  if (caster) include(caster.x,caster.y,31*enemyScale);
  for (const other of nearby) include(other.x,other.y,31*glyphScale);
  if (step) include(step.x,step.y,safeRadius);
  if (earlier) include(earlier.x,earlier.y,17*suitScale);
  include(marine.x,marine.y,22*suitScale);
  const border = 9*glyphScale;
  left-=border; right+=border; top-=border; bottom+=border;
  const mapAttack = (attack: AttackFootprint) => {
    const {shape, x, y, angle} = attack;
    const point = (direction: number) => xy(x + Math.cos(direction) * shape.range, y + Math.sin(direction) * shape.range);
    if(attack.power?.id==='ring'){
      const inner=attack.power.innerRadius!,outer=shape.range;
      return `<g class="exchange-attack" data-fatal="${attack===fatal}"><circle cx="${x}" cy="${y}" r="${(inner+outer)/2}" style="fill:none" stroke-width="${outer-inner}"/></g>`;
    }
    const sector = shape.kind !== 'circle' && `M${xy(x,y)} L${point(angle-shape.halfAngle)} A${shape.range} ${shape.range} 0 ${Number(shape.halfAngle>Math.PI/2)} 1 ${point(angle+shape.halfAngle)} Z`;
    const body = radial(shape) ? `<circle cx="${x}" cy="${y}" r="${shape.range}"/>`
      : shape.kind === 'line' ? `<path d="M${xy(x,y)} L${point(angle)}" stroke-width="${shape.width}" stroke-linecap="${attack.power?'butt':'round'}"/>`
      : `<path d="${sector}"/>`;
    // A crisp perimeter keeps the footprint legible over the translucent wash.
    const edge = radial(shape) ? `<circle class="exchange-attack-edge" style="fill:none;opacity:0.9" stroke-width="1.4" vector-effect="non-scaling-stroke" cx="${x}" cy="${y}" r="${shape.range}"/>`
      : shape.kind === 'line' ? ''
      : `<path class="exchange-attack-edge" style="fill:none;opacity:0.9" stroke-width="1.4" vector-effect="non-scaling-stroke" d="${sector}"/>`;
    return `<g class="exchange-attack" data-fatal="${attack === fatal}">${body}${edge}</g>`;
  };
  const pose = (p: typeof marine, ghost = false) => exchangeMarine(p.x,p.y,p.angle,ghost,suitScale*(ghost?.76:1));
  const held = earlier && movement < 29*suitScale;
  const tracePoint = (distance:number) => xy(
    marine.x-Math.cos(away)*distance*suitScale, marine.y-Math.sin(away)*distance*suitScale);
  const path = held
    ? movement > 1 ? `<path class="exchange-trail" d="M${tracePoint(23)} L${tracePoint(14)}"/>` : ''
    : earlier ? `<path class="exchange-trail" d="M${xy(earlier.x,earlier.y)} L${xy(marine.x,marine.y)}"/>${pose(earlier,true)}` : '';
  // The escape vector stops at a hollow landing ring so the arrowhead never hides the safe spot.
  const exit = step ? (() => {
    const end = {x: step.x-(step.x-marine.x)/stride*(safeRadius+3), y: step.y-(step.y-marine.y)/stride*(safeRadius+3)};
    return `<path class="exchange-exit" marker-end="url(#exchange-arrow)" d="M${xy(marine.x,marine.y)} L${xy(end.x,end.y)}"/>`
      + `<circle class="exchange-safe-ring" cx="${step.x.toFixed(1)}" cy="${step.y.toFixed(1)}" r="${safeRadius.toFixed(1)}" fill="rgba(188,255,207,0.08)" stroke="#bcffcf" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`
      + `<circle class="exchange-safe-ring" cx="${step.x.toFixed(1)}" cy="${step.y.toFixed(1)}" r="${(safeRadius*.28).toFixed(1)}" fill="#bcffcf" stroke="none"/>`;
  })() : '';
  // Radar underlay: range rings every 2 m around the final pose, plus crosshair axes.
  const width = right-left, height = bottom-top;
  const farthest = Math.max(...[[left,top],[right,top],[left,bottom],[right,bottom]].map(([cx,cy]) => Math.hypot(cx-marine.x, cy-marine.y)));
  const ringStep = 64;
  const rings: string[] = [];
  for (let radius = ringStep; radius < farthest && rings.length < 12; radius += ringStep) {
    rings.push(`<circle class="exchange-ring" cx="${marine.x.toFixed(1)}" cy="${marine.y.toFixed(1)}" r="${radius}"${radius % (ringStep*2) ? ' stroke-dasharray="2 6"' : ''}/>`);
  }
  const radar = `<g class="exchange-radar" clip-path="url(#exchange-scope-clip)" fill="none" stroke="#7fd6ec" stroke-opacity="0.16" stroke-width="1" vector-effect="non-scaling-stroke" aria-hidden="true">
      <rect class="exchange-scope" x="${left}" y="${top}" width="${width}" height="${height}" fill="rgba(6,15,21,0.42)" stroke="none"/>
      ${rings.join('')}
      <path class="exchange-axis" stroke-opacity="0.22" d="M${xy(left,marine.y)} L${xy(right,marine.y)} M${xy(marine.x,top)} L${xy(marine.x,bottom)}"/>
    </g>`;
  const hatch = 9*glyphScale;
  const coverEdge = (blocker: typeof blockers[number]) => {
    if (!fatal || !step || fatal.shape.kind === 'circle') return '';
    const dx = step.x-fatal.x, dy = step.y-fatal.y;
    const edges = [
      [blocker.x,blocker.y,blocker.x+blocker.width,blocker.y],
      [blocker.x,blocker.y+blocker.height,blocker.x+blocker.width,blocker.y+blocker.height],
      [blocker.x,blocker.y,blocker.x,blocker.y+blocker.height],
      [blocker.x+blocker.width,blocker.y,blocker.x+blocker.width,blocker.y+blocker.height],
    ];
    return edges.map(([x,y,endX,endY])=>{
      const horizontal = y===endY;
      const t = horizontal ? (y-fatal.y)/dy : (x-fatal.x)/dx;
      const crossing = horizontal ? fatal.x+t*dx : fatal.y+t*dy;
      if (!(t>0 && t<1 && crossing >= (horizontal?x:y) && crossing <= (horizontal?endX:endY))) return '';
      return `<path d="M${xy(x,y)} L${xy(endX,endY)}" stroke="#d4e7ef" stroke-width="5" vector-effect="non-scaling-stroke"/>`;
    }).join('');
  };
  const advice = !fatal ? 'Move to clear ground on the danger cue.' : step ? 'Take the marked step before impact.' : 'Reposition before the lanes close.';
  const family = receipt.guardian || receipt.power ? incomingDamageLabel(receipt)
    : receipt.source === 'self-blast' ? 'Your blast' : fatal ? ENEMIES[fatal.family].label : 'Unrecorded attack';
  const measure = recorded && receipt.source==='enemy-charge' ? 'Charge travelled'
    : recorded && receipt.source==='enemy-projectile' && !receipt.power ? 'Shot travelled' : 'Reach';
  const reachLabel = fatal ? `${measure} ${(fatal.shape.range/32).toFixed(1)} m` : '';
  return `<figure class="last-exchange" aria-label="Last exchange">
    <div class="exchange-key"><b>${family} · ${recorded?game.timeDebtExpired?'triggered Time Debt':'fatal attack':'attack guide'}</b></div>
    <svg role="img" aria-label="${recorded?'Recorded attack footprint, nearby attacks, marine poses and clearing step when available.':'Illustrated attack guide and clearing step.'}" viewBox="${left} ${top} ${right-left} ${bottom-top}">
      <defs>
        <marker id="exchange-arrow" markerWidth="5" markerHeight="5" refX="4.5" refY="2.5" orient="auto"><path fill="#b5ffcb" d="M0 0 5 2.5 0 5Z"/></marker>
        <clipPath id="exchange-scope-clip"><rect x="${left}" y="${top}" width="${width}" height="${height}"/></clipPath>
        <pattern id="exchange-cover-hatch" width="${hatch.toFixed(1)}" height="${hatch.toFixed(1)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${hatch.toFixed(1)}" height="${hatch.toFixed(1)}" fill="#1f2e36"/><path d="M0 0V${hatch.toFixed(1)}" stroke="#5f7884" stroke-width="${(hatch*.28).toFixed(1)}"/></pattern>
      </defs>
      ${radar}
      ${blockers.map(b=>`<rect class="exchange-cover" style="fill:url(#exchange-cover-hatch)" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}"/>`).join('')}
      ${shapes.map(mapAttack).join('')}
      ${casters.map(attack=>exchangeEnemy(
        attack===fatal&&receipt.guardian?receipt.guardian:attack.family,attack.x,attack.y,
        attack.angle,attack===fatal?enemyScale:glyphScale,attack.power?.id==='ring')).join('')}${blockers.map(coverEdge).join('')}${path}${exit}${pose(marine)}
    </svg><figcaption>${advice} ${reachLabel?`<span class="exchange-reach-label"> · ${reachLabel}</span>`: ''}</figcaption></figure>`;
}
