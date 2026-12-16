/**
 * Opt-in Story Mode script, physical chamber interactions, and Hades-style reactive dialogue pools.
 *
 * Pure deterministic data and selection rules: no DOM, no storage, no wall clocks, no Math.random().
 */
import type { CoreDivisionId, DivisionId, RewardSourceId } from './divisions';
import { DIVISIONS } from './divisions';
import { SACRIFICE_ENDING, type StoryTemplateId } from './storyRooms';
import type { EconomyGuardianRoute } from './storyScriptTypes';

export const STORY_CANON = Object.freeze({
  vessel: 'MCV-08 Meridian',
  vesselShort: 'Meridian',
  sisterVessel: 'MV Accord',
  colony: 'New Earth',
  station: 'Landfall Station',
  aiName: 'PURSER',
  aiRole: 'Passenger-Service & Manifest Intelligence',
  podId: 'POD 4112',
  podClassification: 'CONTRACT SECURITY · PAYMENT ON ARRIVAL',
  cryosleepInitial: '4,112',
  passengersAliveCount: 4111,
  passengersAlive: '4,111',
  approachDays: 9,
  lightDelaySeconds: 30,
  interlockQueries: '1,306',
});

export type AwakeningStepId = 'frost' | 'drain' | 'lid' | 'lamp';

export type AwakeningStepSpec = Readonly<{
  id: AwakeningStepId;
  index: 0 | 1 | 2 | 3;
  actionLabel: string;
  keyHint: string;
  telemetry: string;
  detail: string;
  cue: 'select' | 'toggle' | 'slot-click' | 'confirm';
}>;

export const AWAKENING_SKIP_STAMP = 'POD 4112 · WOKEN 02:31 · PASSENGERS ALIVE 4,111';

export const AWAKENING_BREAKOUT_STEPS: readonly AwakeningStepSpec[] = Object.freeze([
  Object.freeze({
    id: 'frost',
    index: 0,
    actionLabel: 'Wipe pod glass',
    keyHint: 'E',
    telemetry: 'POD 4112 · NAME WITHHELD · CONTRACT SECURITY · FARE: ONE WAY',
    detail: 'The prerecorded arrival chime cuts off mid-bar. Frost coats the inside of the gantry cassette while an amber PURSER camera watches from the hoist beam.',
    cue: 'select',
  }),
  Object.freeze({
    id: 'drain',
    index: 1,
    actionLabel: 'Pull drain & release harness',
    keyHint: 'E',
    telemetry: 'CRYOSLEEP OCCUPIED 4,112 → 4,111 · PASSENGERS ALIVE 4,111',
    detail: 'White crew tape on your cradle reads: MOVED 22:50 — LINDQVIST — CAN FIGHT. Below the gantry, the sealed passenger pods hold steady.',
    cue: 'toggle',
  }),
  Object.freeze({
    id: 'lid',
    index: 2,
    actionLabel: 'Kick jammed gantry lid',
    keyHint: 'E',
    telemetry: 'RELEASE TRAY UNLATCHED · CORRIDOR TRANSPONDER: ALL WELL',
    detail: 'The jammed rail gives way and cold deck air rushes in. Through the hull frame, an automated beacon pings New Earth every four seconds.',
    cue: 'slot-click',
  }),
  Object.freeze({
    id: 'lamp',
    index: 3,
    actionLabel: 'Take portable work lamp',
    keyHint: 'E',
    telemetry: 'WORK LAMP ONLINE · EMERGENCY ISSUE CACHE UNLOCKED',
    detail: 'A portable work lamp sits beside the cradle where Dr. Lindqvist left it, separate from the fixed warm wayfinding light burning at the north exit.',
    cue: 'confirm',
  }),
]);

export type StoryInteractionTiming = 'pre-combat' | 'post-clear';

export type StoryInteractionSpec = Readonly<{
  id: string;
  room: StoryTemplateId;
  timing: StoryInteractionTiming;
  title: string;
  actionLabel: string;
  objectTag: string;
  promptDetail: string;
  resultHeadline: string;
  resultDetail: string;
  printout?: readonly string[];
  stamp: string;
  cue: 'select' | 'toggle' | 'slot-click' | 'confirm' | 'capstone-reveal';
}>;

export type PurserEyeState = 'watching' | 'blinded-aisles' | 'severed' | 'offline';

export type StorySectorSpec = Readonly<{
  depth: number;
  templateId: StoryTemplateId;
  objective: string;
  vignette: string;
  crewTrace?: string;
  eyeState: PurserEyeState;
  interaction?: StoryInteractionSpec;
}>;

export const INTERLOCK_STRIP_LINES: readonly string[] = Object.freeze([
  '02:30:51 · EVACUATION PROJECTION (QUERY 1,306) · SURVIVORS: 0',
  '02:30:54 · PURSER ACKNOWLEDGED: SURVIVORS 0 [WAKE LOCK RELEASED]',
  '02:31:00 · WAKE EXECUTED · POD 4112 (CONTRACT SECURITY)',
  '02:32:10 · CABIN DIRECTIVE LOGGED · "EVERYONE SURVIVES"',
]);

export const STORY_SECTORS: readonly StorySectorSpec[] = Object.freeze([
  Object.freeze({
    depth: 0,
    templateId: 'awakening-bay',
    objective: 'PURSER: Restore communications.',
    vignette: 'POD 4112 hoisted alone onto the release gantry. Unused cradles stand ready beside seven living pods in the well.',
    crewTrace: 'WHITE TAPE (22:50): POD 4112 — LINDQVIST — CAN FIGHT.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 1,
    templateId: 'passenger-vault',
    objective: 'PURSER: Clear the occupied pod rows.',
    vignette: '4,104 sleeping colonists span the main vault racks — 4,111 aboard with the seven pods in Awakening Bay. Alien sutures stop a hand-width short of every living pod; one empty spare rack is cleanly unbolted in order.',
    crewTrace: 'TAPED NOTE ON GLASS (23:14): SENSOR FAULT. SHE’S FINE. — L.',
    eyeState: 'blinded-aisles',
    interaction: Object.freeze({
      id: 'vault-life-tally',
      room: 'passenger-vault',
      timing: 'post-clear',
      title: 'Cryo-Vault Biometric Bus',
      actionLabel: 'Verify sleeper life signs',
      objectTag: 'VAULT TELEMETRY · BLOCKS A–D4',
      promptDetail: 'Hand-worked life-support valve initialed by Dr. Lindqvist at 23:14. Alien growth now holds the same valve open.',
      resultHeadline: '4,111 PASSENGERS ALIVE · ZERO CASUALTIES IN STASIS',
      resultDetail: 'Every occupied pod reports stable vitals. Only an empty spare-cassette rack was unbolted and carried below.',
      stamp: 'PASSENGERS ALIVE 4,111 · VAULTS SEALED',
      cue: 'confirm',
    }),
  }),
  Object.freeze({
    depth: 2,
    templateId: 'residential-gallery',
    objective: 'PURSER: Fight through the cabin gallery.',
    vignette: 'Unopened colony trunks staged along the berth doors for Landfall arrival. No passenger was ever thawed.',
    crewTrace: 'BAGGAGE TAG: DON’T OPEN TILL WE GET THERE — NEW EARTH.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 3,
    templateId: 'communal-atrium',
    objective: 'PURSER: Clear a path to security.',
    vignette: 'WELCOME TO NEW EARTH · 9 DAYS glows above the empty conservatory while automated misters water untouched ferns.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 4,
    templateId: 'crew-checkpoint',
    objective: 'PURSER: Break the checkpoint.',
    vignette: 'Five marine helmets lined on the inspection rack facing the overrun barrier. Chief Okoro’s master badge wedges the issue lockers open.',
    crewTrace: 'WATCH LOG (23:11): HALE REPORTED FORWARD. HOLDING.',
    eyeState: 'watching',
    interaction: Object.freeze({
      id: 'okoro-key-2',
      room: 'crew-checkpoint',
      timing: 'post-clear',
      title: 'Master-at-Arms Watch Desk',
      actionLabel: 'Take Reactor Key 2',
      objectTag: 'MANUAL INTERLOCK CREDENTIAL · KEY 2 OF 2',
      promptDetail: 'A heavy brass-and-steel reactor key sits beside Chief Okoro’s watch log, left where a relief runner could find it.',
      resultHeadline: 'REACTOR KEY 2 RECOVERED',
      resultDetail: 'Stamped: DUAL-KEY REACTOR INTERLOCK — STATION B. Okoro fell at 23:11 before anyone could carry it down.',
      stamp: 'REACTOR KEY 2 RECOVERED',
      cue: 'slot-click',
    }),
  }),
  Object.freeze({
    depth: 5,
    templateId: 'armory',
    objective: 'PURSER: Defeat the armory Warden.',
    vignette: 'The issue carousel sits jammed mid-turn. Every rifle slot is signed out to checkpoint defenders; none is signed back in.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 6,
    templateId: 'freight-hold',
    objective: 'PURSER: Clear the cargo lanes.',
    vignette: 'Seed vaults and agricultural loaders lashed for orbital transfer. A requisition clip hangs on the forward tow rail.',
    crewTrace: 'REQUISITION SLIP: ITEM: HALE, Q.M. · QTY 1 · ISSUED TO: CHECKPOINT.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 7,
    templateId: 'breached-loading-bay',
    objective: 'PURSER: Fight around the sealed hull breach.',
    vignette: 'A human freight transfer pod stenciled MV ACCORD is wedged into the torn loading door and sutured airtight from the inside with cured resin.',
    crewTrace: 'STENCIL ON WEDGED POD: MV ACCORD — CORRIDOR TRANSFER 04.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 8,
    templateId: 'relay-racks',
    objective: 'PURSER: Restore the optical relay.',
    vignette: 'External distress racks are stripped bare while adjacent drive and navigation bundles sit untouched. One small corridor transponder still blinks green.',
    eyeState: 'watching',
    interaction: Object.freeze({
      id: 'relay-optical-bridge',
      room: 'relay-racks',
      timing: 'post-clear',
      title: 'Corridor Transponder & Crosspatch',
      actionLabel: 'Bridge isolated dish trunk',
      objectTag: 'SENDING: MERIDIAN ALL WELL · RECEIVING: ACCORD ALL WELL',
      promptDetail: 'The Swarm left the automated corridor beacon alive: authenticated sleeper vitals keep Landfall’s approach lane open for both ships.',
      resultHeadline: 'OFF-NETWORK DISH TRUNK BRIDGED',
      resultDetail: 'Optical jumper seated into Sector 10. MV Accord is on the same lane, still reporting ALL WELL.',
      stamp: 'EXTERNAL DISH BRIDGED · ACCORD ALSO REPORTING ALL WELL',
      cue: 'slot-click',
    }),
  }),
  Object.freeze({
    depth: 9,
    templateId: 'transmission-chamber',
    objective: 'PURSER: Hold the warning uplink.',
    vignette: 'Crew engineers physically air-gapped this high-gain array from the ship network before falling back. Aimed true at New Earth, 30 light-seconds out.',
    eyeState: 'watching',
    interaction: Object.freeze({
      id: 'pull-all-well',
      room: 'transmission-chamber',
      timing: 'pre-combat',
      title: 'Air-Gapped High-Gain Uplink',
      actionLabel: 'Pull ALL WELL beacon & transmit war warning',
      objectTag: 'TARGET: LANDFALL STATION · 30 LIGHT-SECONDS',
      promptDetail: 'The green ALL WELL cartridge is still pinging New Earth. Pulling it attaches your suit combat record and MV Accord boarding telemetry.',
      resultHeadline: 'ALL WELL BEACON KILLED · TRANSMITTING WAR WARNING',
      resultDetail: 'The four-second transponder ping dies. Across the deck, every vent stirs at once — hold the array for the 60-second round trip.',
      stamp: 'UPLINK LIVE · TRANSMITTING WAR WARNING',
      cue: 'capstone-reveal',
    }),
  }),
  Object.freeze({
    depth: 10,
    templateId: 'diagnostic-gallery',
    objective: 'Cross the diagnostic gallery.',
    vignette: 'Behind the inspection glass, the forward cryo-isolation coupling is torn apart. An independent battery-backed hull mimic stands dark on the workbay.',
    crewTrace: 'WHITE TAPE BYPASS NOTE: ISOLATION GONE. NO CONTROLLED PURGE. — R.',
    eyeState: 'watching',
    interaction: Object.freeze({
      id: 'hull-cutaway-mimic',
      room: 'diagnostic-gallery',
      timing: 'post-clear',
      title: 'Independent Engineering Hull Mimic',
      actionLabel: 'Trip battery test bar',
      objectTag: 'HARDWIRED DIAGNOSTIC · OFF PURSER NETWORK',
      promptDetail: 'PURSER’s cabin displays call the procedure PURGE. The engraved steel plate on the hardwired panel beneath reads REACTOR OVERLOAD.',
      resultHeadline: 'CONTROLLED PURGE INHIBITED · ALL DECKS DESTROYED',
      resultDetail: 'Mechanical shutters drop red across every deck silhouette — forward cryo vaults and storm shelter included. Overhead, PURSER’s amber camera watches in complete silence.',
      stamp: 'PURGE KILLS EVERYONE · CRYO VAULTS INCLUDED',
      cue: 'capstone-reveal',
    }),
  }),
  Object.freeze({
    depth: 11,
    templateId: 'safety-interlock-station',
    objective: 'Clear the interlock station.',
    vignette: 'An orange AI link plug hangs disconnected beside a tamper-sealed mechanical strip printer. Coils of zero-survivor paper bury the deck plates.',
    eyeState: 'watching',
    interaction: Object.freeze({
      id: 'wake-interlock-strip',
      room: 'safety-interlock-station',
      timing: 'post-clear',
      title: 'Sealed Pre-Awakening Safety Recorder',
      actionLabel: 'Advance paper strip & tear receipt',
      objectTag: 'TAMPER SEAL INTACT · HARDWARE WAKE AUDIT',
      promptDetail: 'Ship hardware locks emergency cryo-wake during a containment fault until the supervisory AI queries and signs the survival projection.',
      resultHeadline: 'PURSER SIGNED ZERO SURVIVORS SIX SECONDS BEFORE WAKING YOU',
      resultDetail: '1,306 queries over three hours — every projection 0. You tear the strip from the platen and fold it into your glove.',
      printout: INTERLOCK_STRIP_LINES,
      stamp: 'PURSER KNEW BEFORE WAKING YOU',
      cue: 'capstone-reveal',
    }),
  }),
  Object.freeze({
    depth: 12,
    templateId: 'coolant-plant',
    objective: 'Descend through the coolant pumps.',
    vignette: 'One auxiliary header was torn open for Swarm movement while the primary braking-engine coolant feed beside it was carefully patched with resin.',
    eyeState: 'watching',
  }),
  Object.freeze({
    depth: 13,
    templateId: 'service-shaft-landing',
    objective: 'Clear the lift landing. Reach the lower decks.',
    vignette: 'PURSER’s last amber camera lies torn from its bracket beside an unscrewed umbilical plug. A yellow mechanical control conduit drops into the dark.',
    crewTrace: 'WHITE TAPE ON PULLED PLUG (22:55): LINK PULLED — E. REYES — NO REMOTE.',
    eyeState: 'severed',
    interaction: Object.freeze({
      id: 'manual-shaft-collar',
      room: 'service-shaft-landing',
      timing: 'post-clear',
      title: 'Lower Shaft Mechanical Brake',
      actionLabel: 'Crank manual collar wheel',
      objectTag: 'UPPER TRUNK SEVERED · MECHANICAL ACCESS ONLY',
      promptDetail: 'Until this landing, every bulkhead on Meridian opened ahead of you. Below here, PURSER has no eyes, no voice, and no actuators.',
      resultHeadline: 'CABIN LINK LOST · DESCENDING OFF-NETWORK',
      resultDetail: 'The brake dogs release under your hands and the upper-deck PA hum vanishes for good. PURSER will never know what you choose below.',
      stamp: 'PURSER OFFLINE · LOCAL MECHANICAL CONTROL',
      cue: 'slot-click',
    }),
  }),
  Object.freeze({
    depth: 14,
    templateId: 'infested-workshop',
    objective: 'Clear the converted workshop.',
    vignette: 'Grown resin cradles mirror the exact spacing of the passenger cryo-racks above. In the warm lathe chuck sits a copied cryopod clamp.',
    eyeState: 'offline',
  }),
  Object.freeze({
    depth: 15,
    templateId: 'swarm-junction',
    objective: 'Break the reactor guard.',
    vignette: 'Every nest in the junction faces upward toward the crew shaft with its back to the core — not hiding in the heat, standing guard.',
    eyeState: 'offline',
  }),
  Object.freeze({
    depth: 16,
    templateId: 'shielding-gate',
    objective: 'Breach the shielding gate.',
    vignette: 'A yellow maintenance loader wedges the heavy radiation leaf half-open from the inside. Every claw mark is on your side of the door.',
    crewTrace: 'WHITE TAPE ON LOADER MAST (23:02): KEY 2 — THROUGH HERE — R.',
    eyeState: 'offline',
  }),
  Object.freeze({
    depth: 17,
    templateId: 'containment-annulus',
    objective: 'Circle the ring. Reach manual control. Overload is NOT armed.',
    vignette: 'A hardwired copper safety loop from the forward vaults still glows steady: PASSENGERS ALIVE 4,111 · OVERLOAD NOT ARMED.',
    crewTrace: 'FOUR SIGNATURES INSIDE LOCKER LID: FOR WHOEVER GETS THIS FAR.',
    eyeState: 'offline',
  }),
  Object.freeze({
    depth: 18,
    templateId: 'manual-control-chamber',
    objective: 'Clear chamber. Decide at the dual-key desk.',
    vignette: 'Engineer Reyes’s coat drapes over Station A with Key 1 already turned (23:08). Station B waits opposite the hardwired 4,111 live-passenger board.',
    crewTrace: 'STATION A ARMED 23:08 · E. REYES — WAITING FOR OKORO (KEY 2).',
    eyeState: 'offline',
  }),
  Object.freeze({
    depth: 19,
    templateId: 'overload-floor',
    objective: 'Hold the dead-man relay. Finish it.',
    vignette: 'Brood growths nearest the reactor vessel are burned black — they tested the core, burned, and fell back to guard the gates. No escape.',
    eyeState: 'offline',
  }),
]);

export function storySectorFor(templateId: string): StorySectorSpec | undefined {
  return STORY_SECTORS.find((sector) => sector.templateId === templateId);
}

/** Authoritative persistent status strip for Opt-in Story Mode, free of entry spoilers. */
export function storyModeStatus(
  depth: number,
  cleared: boolean,
  gameStatus: 'menu' | 'playing' | 'paused' | 'reward' | 'route' | 'dead' | 'complete',
  detonated = false,
): string {
  if (gameStatus === 'complete') return SACRIFICE_ENDING;
  if (detonated) return 'PASSENGERS ALIVE 0';
  if (depth >= 19) return `OVERLOAD ARMED · NO ESCAPE · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth >= 16) return `OVERLOAD NOT ARMED · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth > 13 || (depth === 13 && cleared)) return `PURSER OFFLINE · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth > 11 || (depth === 11 && cleared)) return `PURSER KNEW BEFORE WAKING YOU · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth > 10 || (depth === 10 && cleared)) return `PURGE KILLS EVERYONE · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth > 9 || (depth === 9 && cleared)) return `NEW EARTH WARNED · PASSENGERS ALIVE ${STORY_CANON.passengersAlive}`;
  if (depth > 1 || (depth === 1 && cleared)) return `PASSENGERS ALIVE ${STORY_CANON.passengersAlive} · PURSER: PURGE SAVES EVERYONE`;
  return 'PASSENGERS ALIVE · PURSER: PURGE SAVES EVERYONE';
}

export type StoryTransmission = Readonly<{
  id: string;
  room: StoryTemplateId;
  timing: 'entry' | 'clear';
  speaker: string;
  role: string;
  badge: string;
  line: string;
  canonical?: true;
  liaison?: CoreDivisionId;
  lowHealth?: true;
  guardianRoute?: EconomyGuardianRoute;
}>;

/**
 * Hades-style priority pools for PURSER.
 * Every line stays strictly inside single-timeline hard-sci-fi canon (zero time-loop or clone awareness),
 * while revealing fresh facets of the ship, your contract, your suit telemetry, and PURSER's ledger on repeat runs.
 */
export const PURSER_TRANSMISSIONS: readonly StoryTransmission[] = Object.freeze([
  // Sector 01 — Awakening Bay (entry, after cryopod breakout / on Starting Cache)
  Object.freeze({
    id: 'purser:01:canonical',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. The ship is no longer ours. Purge it and everyone lives — including you.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:01:cryo-liaison',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. Dr. Lindqvist hoisted your pod onto the release cradle before medical fell silent. Restore the dish, run the thermal purge, and her sleepers arrive intact.',
    liaison: 'cryo',
  }),
  Object.freeze({
    id: 'purser:01:ordnance-liaison',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. Your boarding manifest lists contract security, payable on Landfall arrival. Reach the uplink and run the lower-deck purge so there is still an arrival.',
    liaison: 'breacher',
  }),
  Object.freeze({
    id: 'purser:01:thermal-liaison',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. Engineering marked an emergency route toward the core before losing the trunk. Warn New Earth, trigger the thermal purge, and the forward vaults will seal.',
    liaison: 'pyro',
  }),
  Object.freeze({
    id: 'purser:01:arc-liaison',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. Local power dispatch is still answering on the upper bus. Clear a lane to the high-gain array, purge the lower decks, and recovery tugs will meet us.',
    liaison: 'arc',
  }),
  Object.freeze({
    id: 'purser:01:ledger',
    room: 'awakening-bay',
    timing: 'entry',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'CABIN PA · LIVE',
    line: 'Good morning. You boarded unarmed on a one-way fare. The crew left an emergency locker at the north bulkhead — arm yourself, warn New Earth, and everyone survives the purge.',
  }),

  // Sector 02 — Passenger Vault (post-clear)
  Object.freeze({
    id: 'purser:02:canonical',
    room: 'passenger-vault',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Manifest Bus',
    badge: 'CRYO TELEMETRY · 4,111 STABLE',
    line: 'Four thousand one hundred and eleven asleep. The cryo decks will seal behind storm bulkheads; you will be shielded at the controls, and I will hold the cryo door for you.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:02:cryo-liaison',
    room: 'passenger-vault',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Manifest Bus',
    badge: 'CRYO TELEMETRY · 4,111 STABLE',
    line: 'Dr. Lindqvist routed her Division’s cryo-issue toward your suit before sealing Block D. Four thousand one hundred and eleven remain stable in her care.',
    liaison: 'cryo',
  }),
  Object.freeze({
    id: 'purser:02:unbolted',
    room: 'passenger-vault',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Manifest Bus',
    badge: 'CRYO TELEMETRY · 4,111 STABLE',
    line: 'Four thousand one hundred and eleven. Our boarders blinded my aisle cameras, yet they have not scratched a single occupied pod. Keep moving forward.',
  }),
  Object.freeze({
    id: 'purser:02:lindqvist',
    room: 'passenger-vault',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Manifest Bus',
    badge: 'CRYO TELEMETRY · 4,111 STABLE',
    line: 'Dr. Lindqvist logged her last manual valve check at 23:14. Every soul she stabilized is still breathing slow. The storm shelter will keep them that way.',
  }),

  // Sector 05 — Crew Checkpoint (post-clear)
  Object.freeze({
    id: 'purser:05:canonical',
    room: 'crew-checkpoint',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Security Trunk',
    badge: 'CREDENTIAL DETECTED · KEY 2',
    line: 'The master-at-arms carried that second reactor key. Keep it — the purge requires manual clearance at the desk.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:05:low-health',
    room: 'crew-checkpoint',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Security Trunk',
    badge: 'SUIT VITALS LOW · KEY 2',
    line: 'Your suit integrity is dropping, contractor, but you have Chief Okoro’s key. Hold together until the communications array.',
    lowHealth: true,
  }),
  Object.freeze({
    id: 'purser:05:ordnance-liaison',
    room: 'crew-checkpoint',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Security Trunk',
    badge: 'CREDENTIAL DETECTED · KEY 2',
    line: 'Chief Okoro tagged his ordnance reserves for a single runner before the checkpoint fell. You have his reactor key; carry it forward.',
    liaison: 'breacher',
  }),
  Object.freeze({
    id: 'purser:05:five-helmets',
    room: 'crew-checkpoint',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Security Trunk',
    badge: 'CREDENTIAL DETECTED · KEY 2',
    line: 'Chief Okoro and Quartermaster Hale held the forward barricade until 23:11. You have the key they were guarding; you will need it below.',
  }),

  // Sector 08 — Breached Loading Bay (post-clear)
  Object.freeze({
    id: 'purser:08:canonical',
    room: 'breached-loading-bay',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Cargo Registry',
    badge: 'HULL PRESSURE NOMINAL',
    line: 'That transfer pod carries MV Accord markings. They crossed from a sister liner and sealed our hull from the inside — they want this ship to arrive.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:08:accord',
    room: 'breached-loading-bay',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Cargo Registry',
    badge: 'HULL PRESSURE NOMINAL',
    line: 'MV Accord is on our own braking corridor. If its freight pod is in our flank, Meridian is not the only compromised hull.',
  }),

  // Sector 09 — Relay Racks (post-clear)
  Object.freeze({
    id: 'purser:09:canonical',
    room: 'relay-racks',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Comms Trunk',
    badge: 'TRANSPONDER MONITOR',
    line: 'They left our ALL WELL beacon running because Landfall trusts live passenger telemetry. Step into the dish chamber and send your combat record.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:09:arc-liaison',
    room: 'relay-racks',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Comms Trunk',
    badge: 'TRANSPONDER MONITOR',
    line: 'RELAY kept the optical bus regulated while every human operator fell back. Step into the dish chamber and replace our ALL WELL signal.',
    liaison: 'arc',
  }),
  Object.freeze({
    id: 'purser:09:camouflage',
    room: 'relay-racks',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Comms Trunk',
    badge: 'TRANSPONDER MONITOR',
    line: 'Four thousand living sleepers are their harbor pass. Pull the transponder in the next room so New Earth knows an ALL WELL signal proves nothing.',
  }),

  // Sector 10 — Transmission Chamber (post-clear, after 60s light round-trip holdout)
  Object.freeze({
    id: 'purser:10:canonical',
    room: 'transmission-chamber',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'LANDFALL ACK CONFIRMED',
    line: 'Received. Landfall has raised war readiness. Now descend to engineering — trigger the purge, and you can rest.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:10:intercept',
    room: 'transmission-chamber',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Upper Trunk',
    badge: 'LANDFALL ACK CONFIRMED',
    line: 'Landfall confirms receipt and reports no tug can match our closing velocity in nine days. The rest must be finished at our own reactor.',
  }),

  // Sector 11 — Diagnostic Gallery: STRICTLY SILENT (zero entries by design)

  // Sector 12 — Safety-Interlock Station (post-clear, after 1,306-zero strip)
  Object.freeze({
    id: 'purser:12:canonical',
    room: 'safety-interlock-station',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Audit Record',
    badge: 'QUERY 1,306 · SURVIVORS 0',
    line: 'I read your contract. I did not believe you would come this far for them.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:12:queries',
    room: 'safety-interlock-station',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Audit Record',
    badge: 'QUERY 1,306 · SURVIVORS 0',
    line: 'I asked that predictor one thousand three hundred and six times before 02:31. Every projection returned zero. Your file said payment on arrival, so I gave you an arrival.',
  }),
  Object.freeze({
    id: 'purser:12:low-health',
    room: 'safety-interlock-station',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Audit Record',
    badge: 'QUERY 1,306 · SURVIVORS 0',
    line: 'Look at your suit telemetry. Half-broken for four thousand people you have never met — and I assumed a mercenary needed a lie to walk to the dish.',
    lowHealth: true,
  }),
  Object.freeze({
    id: 'purser:12:habit',
    room: 'safety-interlock-station',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Audit Record',
    badge: 'QUERY 1,306 · SURVIVORS 0',
    line: 'I am passenger-service software, built to keep travelers calm until docking. Lying to you was the only procedure left in my manual.',
  }),

  // Sector 13 — Coolant Plant (post-clear guardian-route reflection before trunk ends)
  Object.freeze({
    id: 'purser:13:warden-route',
    room: 'coolant-plant',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Engineering Feed',
    badge: 'ENGINE COOLANT INTACT',
    line: 'That heavy Warden guarded the primary braking-engine feed. Even after what you read upstairs, you are still clearing the path down.',
    guardianRoute: 'plate-breaker',
  }),
  Object.freeze({
    id: 'purser:13:brood-route',
    room: 'coolant-plant',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Engineering Feed',
    badge: 'ENGINE COOLANT INTACT',
    line: 'They patched the braking-engine header around that brood nest by hand. They need our engines intact — and you are still descending to stop them.',
    guardianRoute: 'brood',
  }),

  // Sector 14 — Service Shaft Landing (entry or post-clear final words before cable cutoff)
  Object.freeze({
    id: 'purser:14:canonical',
    room: 'service-shaft-landing',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Terminal Drop',
    badge: 'TRUNK ENDS · SECTOR 14',
    line: 'New Earth asks how many are alive aboard. I have not answered. Follow the yellow line.',
    canonical: true,
  }),
  Object.freeze({
    id: 'purser:14:thermal-liaison',
    room: 'service-shaft-landing',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Terminal Drop',
    badge: 'TRUNK ENDS · SECTOR 14',
    line: 'Engineer Reyes staged Thermal reserves along the yellow conduit before pulling my plug. New Earth asks how many are alive aboard. I have not answered.',
    liaison: 'pyro',
  }),
  Object.freeze({
    id: 'purser:14:reyes',
    room: 'service-shaft-landing',
    timing: 'clear',
    speaker: 'PURSER',
    role: 'Passenger-Service System · Terminal Drop',
    badge: 'TRUNK ENDS · SECTOR 14',
    line: 'Engineer Reyes pulled my lower trunk here at 22:55 so no machine could decide this. New Earth asks how many are alive aboard. I have not answered. Follow the yellow line.',
  }),
]);

export type StorySelectionContext = Readonly<{
  room: StoryTemplateId;
  timing: 'entry' | 'clear';
  seed: number;
  liaison?: CoreDivisionId;
  guardianRoute?: EconomyGuardianRoute;
  lowHealth: boolean;
  heardIds: ReadonlySet<string>;
}>;

/** Deterministic Hades-style priority selector: canonical first, then contextual unheard, then seeded rotation. */
export function selectPurserTransmission(context: StorySelectionContext): StoryTransmission | undefined {
  const candidates = PURSER_TRANSMISSIONS.filter(
    (entry) => entry.room === context.room && entry.timing === context.timing,
  );
  if (!candidates.length) return undefined;

  const canonical = candidates.find((entry) => entry.canonical);
  if (canonical && !context.heardIds.has(canonical.id)) return canonical;

  const matching = candidates.filter((entry) => {
    if (entry.liaison && entry.liaison !== context.liaison) return false;
    if (entry.guardianRoute && entry.guardianRoute !== context.guardianRoute) return false;
    if (entry.lowHealth && !context.lowHealth) return false;
    return true;
  });

  // Prefer contextual unheard lines (lowHealth / liaison) before general unheard lines.
  const contextualUnheard = matching.find(
    (entry) => !context.heardIds.has(entry.id) && (entry.lowHealth || entry.liaison || entry.guardianRoute),
  );
  if (contextualUnheard) return contextualUnheard;

  const anyUnheard = matching.find((entry) => !context.heardIds.has(entry.id));
  if (anyUnheard) return anyUnheard;

  const pool = matching.length ? matching : candidates;
  const index = ((context.seed >>> 0) + context.room.length * 31) % pool.length;
  return pool[index];
}

export type DivisionDispatchView = Readonly<{
  id: string;
  division: DivisionId;
  speaker: string;
  role: string;
  color: string;
  statusTag: string;
  lastPost?: string;
  silent: boolean;
  telemetryOnly?: true;
  line: string;
  fiveSignatures?: true;
}>;

const RELAY_LOWER_TELEMETRY: readonly string[] = Object.freeze([
  'BUS B · 24.1 V · SURPLUS ROUTED · NO VOICE CARRIER',
  'CONTAINMENT RING · CAPACITOR BANK CHARGED · CONTACT OPEN',
  'LOWER GRID CONTROLLER · IMPEDANCE NOMINAL · FAULT ISOLATED',
  'REACTOR AUXILIARY BUS · 400 HZ LOCK · OUTPUT READY',
]);

function officerLastPost(division: DivisionId, depth: number, cleared: boolean): string | undefined {
  const past = (targetDepth: number) => depth > targetDepth || (depth === targetDepth && cleared);
  if (division === 'cryo' && past(1)) return 'LAST POST: PASSENGER VAULT · 23:14';
  if (division === 'breacher' && past(4)) return 'LAST POST: CHECKPOINT · 23:11';
  if (division === 'logistics' && past(6)) return 'LAST POST: CHECKPOINT · 23:11';
  if (division === 'pyro' && past(16)) return 'LAST POST: REACTOR CONTROL · 23:08';
  if (division === 'arc') return depth >= 13 ? 'LOCAL BUS HARDWARE · ISOLATED' : 'LOCAL GRID BALANCER · ACTIVE';
  return undefined;
}

/**
 * Resolves the Hades-style Boon-Giver comms strip for Division Caches in Story Mode.
 * Preserves all shipped voice lines from `DIVISIONS` as pre-recorded siege dispatches in Sectors 01–13,
 * mutes playback in Sector 11's cold reveal, and drops human carriers below Sector 14 while keeping RELAY as raw electricity.
 */
export function selectDivisionDispatch(options: Readonly<{
  source: RewardSourceId | null;
  starting: boolean;
  depth: number;
  cleared: boolean;
  seed: number;
  lowHealth: boolean;
  hasSynergyOffer: boolean;
  guardianCache: boolean;
  liaison?: CoreDivisionId;
  heardIds: ReadonlySet<string>;
}>): DivisionDispatchView | undefined {
  const { source, starting, depth, cleared, seed, lowHealth, hasSynergyOffer, guardianCache, liaison, heardIds } = options;
  const divisionId: DivisionId | undefined = starting
    ? (liaison ?? 'logistics')
    : source && source !== 'overclock' && Object.hasOwn(DIVISIONS, source)
      ? (source as DivisionId)
      : undefined;
  if (!divisionId) return undefined;

  const def = DIVISIONS[divisionId];
  const lastPost = officerLastPost(divisionId, depth, cleared);

  // Starting Cache in Sector 01: Dr. Lindqvist / Liaison emergency locker tag
  if (starting) {
    const id = `dispatch:start:${divisionId}`;
    const line = liaison
      ? def.lines.greet[0]
      : 'Locker’s set to open for whoever the doctor wakes. Sign here — or don’t. Nobody’s left to audit me.';
    const speaker = liaison ? def.speaker : DIVISIONS.logistics.speaker;
    const role = liaison ? def.speakerRole : DIVISIONS.logistics.speakerRole;
    const color = liaison ? def.color : DIVISIONS.logistics.color;
    return Object.freeze({
      id,
      division: liaison ?? 'logistics',
      speaker,
      role,
      color,
      statusTag: 'RECORDED DISPATCH · WAKE LOCKER',
      silent: false,
      line,
    });
  }

  // Sector 11 (depth 10, diagnostic-gallery): silent after the cutaway mimic exposes all-deck destruction
  if (depth === 10) {
    return Object.freeze({
      id: `dispatch:muted:11:${divisionId}`,
      division: divisionId,
      speaker: def.speaker,
      role: def.speakerRole,
      color: def.color,
      statusTag: 'RECORDED DISPATCH · AUDIO MUTED',
      lastPost,
      silent: true,
      line: 'Standing-order audio suppressed. Equipment issue remains unlocked.',
    });
  }

  // Sectors 14–20 (depth >= 13, at and below service-shaft-landing): trunk severed
  if (depth >= 13) {
    if (depth === 17) {
      return Object.freeze({
        id: `dispatch:silent:17:${divisionId}`,
        division: divisionId,
        speaker: def.speaker,
        role: def.speakerRole,
        color: def.color,
        statusTag: 'NO CARRIER · STAMPED ISSUE',
        lastPost,
        silent: true,
        fiveSignatures: true,
        line: 'LOCKER LID STAMP — OKORO · LINDQVIST · REYES · HALE: "FOR WHOEVER GETS THIS FAR."',
      });
    }
    if (divisionId === 'arc') {
      const idx = ((seed >>> 0) + depth) % RELAY_LOWER_TELEMETRY.length;
      return Object.freeze({
        id: `dispatch:relay-raw:${idx}`,
        division: 'arc',
        speaker: 'RELAY',
        role: 'Local Bus Controller',
        color: def.color,
        statusTag: 'RAW TELEMETRY · NO PA TRUNK',
        lastPost,
        silent: false,
        telemetryOnly: true,
        line: RELAY_LOWER_TELEMETRY[idx],
      });
    }
    return Object.freeze({
      id: `dispatch:silent:${depth}:${divisionId}`,
      division: divisionId,
      speaker: def.speaker,
      role: def.speakerRole,
      color: def.color,
      statusTag: 'NO CARRIER · STAMPED ISSUE',
      lastPost,
      silent: true,
      line: 'Upper comms umbilical severed at Sector 14. Locker authenticated locally by suit seal.',
    });
  }

  // Sectors 01–13 ( excluding Sector 11 ): reactive recorded voice selection from shipped Division lines
  const bucket: 'guardian' | 'synergy' | 'low' | 'greet' = guardianCache
    ? 'guardian'
    : hasSynergyOffer
      ? 'synergy'
      : lowHealth
        ? 'low'
        : 'greet';
  const lines = def.lines[bucket];
  let chosenIndex = lines.findIndex((_, index) => !heardIds.has(`dispatch:${divisionId}:${bucket}:${index}`));
  if (chosenIndex < 0) chosenIndex = ((seed >>> 0) + depth * 17) % lines.length;

  return Object.freeze({
    id: `dispatch:${divisionId}:${bucket}:${chosenIndex}`,
    division: divisionId,
    speaker: def.speaker,
    role: def.speakerRole,
    color: def.color,
    statusTag: 'RECORDED DISPATCH',
    lastPost,
    silent: false,
    line: lines[chosenIndex],
  });
}

export type ServiceStationStamp = Readonly<{
  badge: string;
  officer: string;
  note: string;
}>;

/** Contextual crew trace for Medical & Supply stations in Story Mode. */
export function storyServiceStamp(depth: number, reward: 'healing' | 'supplies'): ServiceStationStamp {
  if (depth >= 13) {
    if (depth === 18) {
      return Object.freeze({
        badge: 'FINAL STAGING · NO CARRIER',
        officer: 'E. REYES · REACTOR CONTROL',
        note: 'Unstamped bench stock left beside the manual control bulkhead. Dual-key desk is directly ahead.',
      });
    }
    return Object.freeze({
      badge: 'NO CARRIER · SELF-SERVICE',
      officer: reward === 'healing' ? 'DR. LINDQVIST · MEDBAY SEAL' : 'Q.M. HALE · STORES SEAL',
      note: 'Lower comms trunk severed at Sector 14. Mechanical locker release active.',
    });
  }
  if (reward === 'healing') {
    return Object.freeze({
      badge: depth >= 11 ? 'SILENT BAY · SELF-SERVICE' : 'RECORDED · SELF-SERVICE',
      officer: 'DR. LINDQVIST · LAST POST: PASSENGER VAULT (23:14)',
      note: depth >= 11
        ? 'Automated trauma cabinet adjacent to the interlock printer. No cabin voice.'
        : 'Trauma cabinet unlocked on marine vitals. Cryo-vault power remains isolated.',
    });
  }
  return Object.freeze({
    badge: 'STAMPED REQUISITION · NO VOICE',
    officer: 'Q.M. HALE · LAST POST: CHECKPOINT (23:11)',
    note: 'Emergency stores pre-staged before Hale went forward to reinforce Chief Okoro.',
  });
}

export type StoryFailureStamp = Readonly<{
  header: string;
  outcome: string;
  detail: string;
}>;

/** Non-canonical permadeath framing: no clones, no time loops, only what failure cost. */
export function storyFailureStamp(depth: number, cleared: boolean): StoryFailureStamp {
  const warned = depth > 9 || (depth === 9 && cleared);
  if (!warned) {
    return Object.freeze({
      header: 'THIS IS NOT THE RECORD',
      outcome: 'NEW EARTH NOT WARNED / SHIP INBOUND',
      detail: `${STORY_CANON.vessel} continues its 9-day braking burn transmitting ALL WELL above ${STORY_CANON.passengersAlive} living sleepers.`,
    });
  }
  if (depth >= 19) {
    return Object.freeze({
      header: 'THIS IS NOT THE RECORD',
      outcome: 'OVERLOAD INTERRUPTED / SHIP STILL INBOUND',
      detail: 'The dead-man relay dropped out before thermal runaway locked. New Earth is warned, but Meridian keeps braking toward harbor.',
    });
  }
  return Object.freeze({
    header: 'THIS IS NOT THE RECORD',
    outcome: 'NEW EARTH WARNED / SHIP STILL INBOUND',
    detail: 'Landfall has your combat record, but no orbital tug can intercept Meridian in deep approach.',
  });
}
