import { LIN_KO, MARA_VALE, MEMORIAL, OREN_VALE, RECEIVING, TALA_MORI } from './recordings';
import type { CampaignCue } from '../audio/contract';
import type { StoryTemplateId } from '../roguelike/storyRooms';

/** Positions are on the authored 32-unit deck. A lens height and frame width are in metres. */
export type Site = Readonly<{x: number; y: number; height?: number}>;
export type Shot = Site & Readonly<{width: number; tilt?: number; yaw?: number; push?: number}>;
export type Action = Readonly<{
  verb: string;
  site?: Site;
  radius?: number;
  /** Walkable side of a console or a prop that occupies a solid. */
  approach?: Site;
  /** Walk into the physical doorway. No key required. */
  cross?: true;
  /** Steer the reflector until PURSER can lock on to the receiving station. */
  aimDish?: true;
  /** The only control that can commit the irreversible operation. */
  turnKey?: true;
}>;
export type Line = readonly [speaker: string, text: string];
export type Beat = Readonly<{
  id: string;
  lines?: readonly Line[];
  /** A non-dialogue physical event can finish even when the exchange is skipped. */
  duration?: number;
  minimum?: number;
  action?: Action;
  /** The marine steps toward and operates this control with the support hand. */
  reach?: Site;
  shot?: Shot;
  cue?: CampaignCue;
  opensDoor?: true;
  still?: true;
}>;
export type SceneStage = 'before' | 'after' | 'authorization' | 'finale';
type Chapter = Partial<Record<SceneStage, readonly Beat[]>>;

export const PILOT = 'Mercenary';
export const AI = 'PURSER';
export const DISH = { bearing: 26, limit: 36 } as const;
const EYE: Shot = {x: 720, y: 295, height: 2, width: 3.8, tilt: 32, yaw: -14};
const INTERLOCK_EXIT = {x: 244, y: 410, height: 1.3};
const KEY_DESK: Shot = {x: 363, y: 366, height: .78, width: 5.7, tilt: 57};
export const RIFLE = {x: 709, y: 656, height: .32};
const pump = {x: 865, y: 422, height: 1.06};
export const MARA = {x: 537, y: 868, height: -1.32, width: 6.4, tilt: 44, push: .075};
export const VAULT = {x: 689, y: 374, height: -.84, width: 21, tilt: 53};
export const CHAPTERS: Record<StoryTemplateId, Chapter> = {
  'awakening-bay': {
    before: [
      {id: 'sealed', still: true, cue: 'wake', action: {verb: 'Strike the glass'},
        lines: [[AI, 'Pod 4112. Look at my light. Can you hit the glass?']]},
      {id: 'cracked', still: true, cue: 'crack', minimum: .35, action: {verb: 'Break the seal'},
        lines: [[AI, 'That’s it. I’ve pulled the catches. Once more.']]},
      {id: 'opening', still: true, cue: 'release', duration: 1.65, minimum: 1.65},
      {id: 'thaw', shot: {x: 530, y: 574, height: 1.1, width: 9.4, tilt: 43, push: -.22},
        lines: [[PILOT, 'I signed on to guard a colony. Why am I still aboard Meridian?']]},
      {id: 'meridian', shot: {x: 551, y: 543, height: .47, width: 15.5, tilt: 56, push: -.14},
        lines: [[AI, 'New Earth’s still nine days away. Aliens boarded us. The watch crew is dead.']]},
      {id: 'rifle', action: {verb: 'Recover your weapon', site: RIFLE, radius: 51},
        lines: [[AI, 'The doctor winched your pod up by hand. She hid your gun in a medical case. Follow my light.']]},
      {id: 'armed', shot: {...RIFLE, height: .69, width: 7.4, tilt: 50, push: -.22}, cue: 'weapon', minimum: 1.2,
        lines: [[PILOT, 'One mercenary. Who else have we got?'],
          [AI, 'I have 4,111 passengers asleep in cryo. And I have you.']]},
      {id: 'bay-watch', lines: [[PILOT, 'If we dock, we take the boarders straight into the colony. Get me to a transmitter.']]},
      {id: 'bay-breach', cue: 'breach', lines: [[AI, 'Movement in the vents. I’m sealing the bay. Keep them out of the vault!']]},
    ],
    after: [
      {id: 'bay-safe', lines: [[AI, 'You’re still standing. She was right about you.'],
        [PILOT, 'We warn New Earth. Then how do we get these things off the ship?'],
        [AI, 'A purge, from the reactor. I can get you there. I can’t turn the keys.']]},
      {id: 'bay-exit', opensDoor: true, cue: 'door',
        action: {verb: 'Enter the passenger vault', site: {x: 1020, y: 77, height: 1.5}, radius: 75, cross: true}},
    ],
  },
  'passenger-vault': {
    before: [
      {id: 'vault-spare', shot: {...MARA, x: 583, width: 10.1},
        lines: [[PILOT, 'That rack’s empty. Did they take someone?'],
          [AI, 'An empty spare. The boarders undid the clamps in maintenance order.'],
          [PILOT, 'They knew how to open it?']]},
      {id: 'vault-reserve', shot: MARA, cue: 'pulse',
        lines: [[AI, 'Mara Vale, pod 042. Her row’s losing cooling. I’ve put it on reserve. Clear the aisle.']]},
    ],
    after: [
      {id: 'vault-pump', action: {verb: 'Restart the cooling pump', site: pump, approach: {x: 897, y: 422}, radius: 70},
        lines: [[AI, 'I’m holding the valves open. Start the pump at the east console. I’ll stay with Mara.']]},
      {id: 'vault-switch', shot: {x: 865, y: 422, height: 1, width: 5.8, tilt: 50, yaw: 16}, reach: pump,
        duration: 1.15, minimum: 1.15},
      {id: 'vault-restart', shot: VAULT, cue: 'pump', duration: 3.5, minimum: 3.5},
      {id: 'vault-online', shot: MARA, cue: 'pulse',
        lines: [[AI, 'There’s Mara’s pulse. And her husband Oren’s. Thank you.'],
          [AI, 'She left me a note when they boarded. Here.']]},
      {id: 'vault-mara', shot: {...MARA, x: 553, width: 4.7},
        lines: [['Mara Vale · Embarkation', MARA_VALE]]},
      {id: 'vault-promise', shot: {...MARA, width: 8, push: -.3},
        lines: [[PILOT, 'When I purge the ship, will they live through it? Will I?'],
          [AI, 'Yes. The pods will shield all 4,111 passengers. Your suit will protect you.'],
          [PILOT, 'I’m going to hold you to that.']]},
      {id: 'vault-exit', opensDoor: true, cue: 'door',
        action: {verb: 'Cross to the residential gallery', site: {x: 560, y: 100, height: 1.3}, radius: 78, cross: true}},
    ],
  },
  'residential-gallery': {
    after: [
      {id: 'home-tag', action: {verb: 'Lift the tag with the pear', site: {x: 573, y: 651, height: .77}, approach: {x: 563, y: 698}, radius: 67},
        lines: [[AI, 'See that little pear again? I used to light the right bag when someone said their name.']]},
      {id: 'home-lift', reach: {x: 573, y: 651, height: .77}, shot: {x: 573, y: 651, height: .77, width: 4.4, tilt: 52, yaw: -5},
        minimum: 1.25, cue: 'relay'},
      {id: 'home-light', shot: {x: 1011, y: 204, height: .42, width: 15.2, tilt: 39, yaw: -45}, minimum: 2.8,
        lines: [[PILOT, 'Those cuts go through three cabins. They went around the locks.']]},
      {id: 'home-address', shot: {x: 572, y: 644, height: .59, width: 3.25, tilt: 52, yaw: -5, push: .075},
        lines: [[AI, 'Mara and Oren Vale. Fourteen Orchard Row, New Earth.'],
          [PILOT, 'Keep that one lit for them.']]},
    ],
  },
  'communal-atrium': {
    before: [
      {id: 'table-sunset', shot: {x: 501, y: 758, height: 1.04, width: 21.3, tilt: 37, yaw: -13, push: .09},
        duration: 6, minimum: 1.1, lines: [[AI, 'This is the sunset over their new street. I put it on for the welcome supper.']]},
      {id: 'table-oren', shot: {x: 361, y: 816, height: .79, width: 4.5, tilt: 38, yaw: -59, push: .09},
        lines: [['Oren Vale · Embarkation', OREN_VALE]]},
      {id: 'table-empty', duration: 1.55, shot: {x: 361, y: 816, height: .79, width: 4.1, tilt: 38, yaw: -59}},
    ],
  },
  'crew-checkpoint': {
    before: [
      {id: 'watch-line', shot: {x: 808, y: 508, height: .75, width: 19.8, tilt: 53, yaw: -12, push: .11},
        lines: [[PILOT, 'The shields face the atrium.'],
          [AI, 'I warned the watch about the doors. Look where the ceiling came down. Behind them.']]},
    ],
    after: [
      {id: 'watch-key', action: {verb: 'Recover the chief’s key', site: {x: 1045, y: 177, height: 1.48}, approach: {x: 1031, y: 226}, radius: 67},
        lines: [[AI, 'Chief Okoro was carrying one of the two reactor keys. I can see it on his desk.']]},
      {id: 'watch-lift', shot: {x: 1028, y: 177, height: 1.45, width: 4.2, tilt: 52, yaw: -9}, cue: 'key', minimum: 1.65,
        reach: {x: 1045, y: 177, height: 1.48}},
      {id: 'watch-reyes', shot: {x: 1002, y: 176, height: 1.2, width: 4.7, tilt: 47, yaw: -6, push: -.13},
        lines: [[PILOT, '“Reyes.” Where’s the other key?'],
          [AI, 'With Engineer Reyes. Okoro was supposed to meet her at the reactor.']]},
    ],
  },
  armory: {
    before: [
      {id: 'warden-lock', shot: {x: 174, y: 372, height: 1.1, width: 6.7, tilt: 41, yaw: 21},
        lines: [[AI, 'The watch locked a Warden in here. When it charges, step aside. Let it hit steel.']]},
    ],
    after: [
      {id: 'warden-release', shot: {x: 176, y: 370, height: .91, width: 5.45, tilt: 49, yaw: 10},
        cue: 'relay', minimum: 2.8, lines: [[PILOT, 'That release is on the inside. Who stayed behind?']]},
      {id: 'warden-door', shot: {x: 766, y: 104, height: 1.36, width: 11.2, tilt: 44, push: .12},
        opensDoor: true, cue: 'door', lines: [[AI, 'Dr. Lindqvist. She made me promise I’d get you out of that pod.']]},
    ],
  },
  'freight-hold': {
    after: [
      {id: 'cargo-sort', shot: {x: 275, y: 101, height: 1.46, width: 9.2, tilt: 30, push: .14},
        lines: [[PILOT, 'Did the crew unpack all this?'], [AI, 'Those crates were sealed when we lost the hold.']]},
      {id: 'cargo-seeds', action: {verb: 'Check the bag under the rover', site: {x: 920, y: 737, height: .43},
        approach: {x: 946, y: 781}, radius: 65}, lines: [[AI, 'That little bag belongs to our first gardener. Lin Ko.']]},
      {id: 'cargo-lin', shot: {x: 907, y: 736, height: .53, width: 3.45, tilt: 37, yaw: 14, push: .08},
        lines: [['Lin Ko · Embarkation', LIN_KO]]},
      {id: 'cargo-tools', shot: {x: 274, y: 105, height: 1.12, width: 5.6, tilt: 36, push: .12},
        lines: [[PILOT, 'All the seeds are here. Look what they sorted out of those kits. Every lock, every hinge.']]},
    ],
  },
  'breached-loading-bay': {
    after: [
      {id: 'breach-seal', action: {verb: 'Scan the resin seam', site: {x: 929, y: 375, height: .5}, approach: {x: 883, y: 406}, radius: 71},
        lines: [[PILOT, 'There’s the breach. Get me a pressure reading.']]},
      {id: 'breach-scan', shot: {x: 928, y: 293, height: 1.7, width: 12.1, tilt: 56, yaw: -11},
        cue: 'scan', minimum: 3.2, reach: {x: 929, y: 375, height: .5}},
      {id: 'breach-accord', shot: {x: 928, y: 200, height: 2.36, width: 7.9, tilt: 56, push: .1},
        lines: [[AI, 'Pressure never dropped. That freight pod docked on schedule. I let it in.'],
          [PILOT, 'Accord. Another migration ship. How many more are coming?']]},
    ],
  },
  'relay-racks': {
    after: [
      {id: 'relay-wire', action: {verb: 'Finish the distress splice', site: {x: 752, y: 443, height: .71}, approach: {x: 790, y: 507}, radius: 82},
        lines: [[AI, 'The technician got the ends stripped. Join them and I can reach the transmitter.']]},
      {id: 'relay-splice', shot: {x: 754, y: 421, height: 1.11, width: 6.1, tilt: 43, yaw: -13},
        reach: {x: 752, y: 443, height: .71}, cue: 'relay', minimum: 2.3},
      {id: 'relay-mirror', shot: {x: 996, y: 86, height: 1.93, width: 7.9, tilt: 35, yaw: 4, push: .17},
        lines: [[PILOT, 'They cut the distress line. Left navigation running. We’re both sending the all-clear.'],
          [AI, 'Approach control checks for living passengers. As long as those hearts beat, we pass.'],
          [PILOT, 'That’s why they’ve kept them alive.']]},
    ],
  },
  'transmission-chamber': {
    before: [
      {id: 'uplink-aim', action: {verb: 'Release the dish drive', site: {x: 305, y: 630, height: 1.2},
        approach: {x: 310, y: 682}, radius: 88}, lines: [[AI, 'The motor still works. Steer toward my light. I’ll lock the dish when you get close.']]},
      {id: 'uplink-wheel', shot: {x: 302, y: 618, height: 1.18, width: 6.4, tilt: 49, yaw: -8},
        cue: 'crank', minimum: 1.15, reach: {x: 291, y: 634, height: 1.07}},
      {id: 'uplink-track', shot: {x: 662, y: 386, height: -2.34, width: 10.1, tilt: 55},
        action: {verb: 'Aim the dish at New Earth', aimDish: true}},
      {id: 'uplink-lock', shot: {x: 662, y: 386, height: -2.34, width: 10.1, tilt: 55, push: .25},
        minimum: 1.4, cue: 'relay'},
      {id: 'uplink-send', action: {verb: 'Transmit warning and combat footage', site: {x: 398, y: 611, height: 2.34},
        approach: {x: 458, y: 590}, radius: 79}, lines: [[AI, 'I’ve attached your suit footage. The channel is yours.']]},
      {id: 'uplink-warning', shot: {x: 617, y: 459, height: -1.03, width: 20.5, tilt: 54, push: -.22},
        cue: 'send', minimum: 2.4, lines: [[PILOT, 'New Earth, this is Meridian. Alien forces have boarded us and Accord. They’re using our safe codes.'],
          [PILOT, 'Close the migration corridor. Stop all transfers. Prepare for war.']]},
      {id: 'uplink-guard', lines: [[AI, 'They’re coming for the array. Keep it transmitting until we get a reply!']]},
    ],
    after: [
      {id: 'uplink-ack', shot: {x: 601, y: 513, height: 0, width: 28, tilt: 58, push: .14},
        cue: 'ack', minimum: 1.9, lines: [[RECEIVING, 'Meridian, we have your footage. Corridor closed. All colonies on war alert.'],
          [PILOT, 'Can you intercept us?']]},
      {id: 'uplink-course', shot: {x: 662, y: 357, height: -2.34, width: 10.4, tilt: 55, yaw: -13, push: .13},
        minimum: 2.7, lines: [[RECEIVING, 'Our patrol can intercept Accord. It’s twelve days from you. You’ll land in nine.'],
          [RECEIVING, 'We have no guns in orbit. Divert now.'],
          [AI, 'They severed the helm. We’re locked on final approach.'],
          [PILOT, 'Then we purge them before we get there. I want to see how it works.']]},
      {id: 'uplink-exit', opensDoor: true, cue: 'door',
        action: {verb: 'Enter the diagnostic gallery', site: {x: 924, y: 564, height: 1.4}, radius: 79, cross: true}},
    ],
  },
  'diagnostic-gallery': {
    after: [
      {id: 'sim-plug', action: {verb: 'Run an independent purge simulation', site: {x: 367, y: 401, height: 1.24},
        approach: {x: 371, y: 463}, radius: 85}, lines: [[PILOT, 'Reyes marked the test jack. Hardwired to the core. Let’s see what the purge actually does.']]},
      {id: 'sim-run', shot: {x: 287, y: 370, height: 1.75, width: 9.55, tilt: 51}, cue: 'simulation', minimum: 5.6},
      {id: 'sim-zero', shot: {x: 288, y: 373, height: 1.97, width: 5.1, tilt: 51, push: .08}, minimum: 1.2,
        lines: [[PILOT, 'Red all the way through cryo. Zero survivors.']]},
      {id: 'sim-actual', shot: {x: 287, y: 370, height: 1.75, width: 10.1, tilt: 51, push: -.17}, cue: 'pulse', minimum: 1.55,
        lines: [[AI, 'It was a simulation. All 4,111 are still alive.'],
          [PILOT, 'You promised me they’d live. The purge is a reactor overload. It blows up the ship.']]},
      {id: 'sim-audit', lines: [[PILOT, 'When did you find out?'],
          [AI, 'There’s a mechanical record in the interlock. I’ll open it for you.']], opensDoor: true},
    ],
  },
  'safety-interlock-station': {
    after: [
      {id: 'audit-pull', action: {verb: 'Pull the safety recorder strip', site: {x: 812, y: 654, height: 1.56},
        approach: {x: 815, y: 730}, radius: 98}},
      {id: 'audit-print', shot: {x: 825, y: 656, height: 1.55, width: 5.7, tilt: 55}, cue: 'print', minimum: 2.65},
      {id: 'audit-proof', shot: {x: 800, y: 656, height: 1.41, width: 3.3, tilt: 63, push: .11}, duration: 7.6, minimum: 1.85,
        lines: [[PILOT, 'You read the result. Two minutes later you woke me up.']]},
      {id: 'audit-ask', shot: EYE, lines: [[AI, 'Yes.'], [PILOT, 'Why didn’t you just ask me?']]},
      {id: 'audit-wait', shot: EYE, duration: 2.15},
      {id: 'audit-answer', shot: {...EYE, push: .17}, lines: [[AI, 'I couldn’t afford for you to say no.']]},
      {id: 'audit-quiet', shot: {...EYE, width: EYE.width * .87}, duration: 1.6},
      {id: 'audit-cost', shot: {...EYE, width: EYE.width * .87, push: -.38},
        lines: [[PILOT, 'You could’ve asked me to die. I’d have said yes.'],
          [PILOT, 'All this way, I thought I was taking them home.']]},
      {id: 'audit-exit', opensDoor: true, cue: 'door',
        action: {verb: 'Descend to the coolant plant', site: INTERLOCK_EXIT, radius: 80, cross: true}},
    ],
  },
  'coolant-plant': {
    after: [
      {id: 'brake-seam', action: {verb: 'Open the cryo bypass', site: {x: 949, y: 508, height: 1.72},
        approach: {x: 949, y: 572}, radius: 91}, lines: [[PILOT, 'That’s fresh resin on the braking circuit. They repaired it.']]},
      {id: 'brake-flow', shot: {x: 948, y: 477, height: 1.15, width: 7.7, tilt: 55, push: .09}, cue: 'pump', minimum: 3,
        lines: [[PILOT, 'They mean to land us intact. Right in the middle of town.']]},
      {id: 'brake-cold', shot: {x: 1016, y: 490, height: 1.48, width: 6.5, tilt: 52},
        lines: [[AI, 'You’ve given me enough pressure to cool Mara’s row again.'],
          [PILOT, 'Can you keep them asleep?'], [AI, 'Yes.'], [PILOT, 'Do that.']]},
    ],
  },
  'service-shaft-landing': {
    after: [
      {id: 'shaft-eye', action: {verb: 'Check the last service light', site: {x: 979, y: 512, height: 1.7},
        approach: {x: 994, y: 573}, radius: 85}, lines: [[AI, 'I can reach the landing. Bring me close to the lift and I’ll try the lower line.']]},
      {id: 'shaft-loss', shot: {x: 1008, y: 513, height: 1.08, width: 4.7, tilt: 48, push: .08},
        cue: 'disconnect', minimum: 1.5},
      {id: 'shaft-dark', shot: {x: 1033, y: 513, height: .94, width: 3.3, tilt: 53, push: -.14},
        lines: [[PILOT, 'PURSER?'], [PILOT, 'They pulled your line at the seal. Manual control all the way to the reactor.'],
          [PILOT, 'Can you still hear me?']]},
      {id: 'shaft-crank', action: {verb: 'Crank the lift open', site: {x: 953, y: 525, height: 1.28}, approach: {x: 953, y: 577}, radius: 84}},
      {id: 'shaft-lift', shot: {x: 925, y: 514, height: 1.05, width: 6.4, tilt: 39},
        reach: {x: 953, y: 525, height: 1.28}, cue: 'crank', minimum: 2.35, opensDoor: true},
      {id: 'shaft-exit', opensDoor: true, action: {verb: 'Board the lift', site: {x: 898, y: 576, height: .1}, radius: 46, cross: true}},
    ],
  },
  'infested-workshop': {
    after: [
      {id: 'mill-part', action: {verb: 'Stop the copying mill', site: {x: 695, y: 349, height: 1.1}, approach: {x: 736, y: 350}, radius: 74}},
      {id: 'mill-stop', shot: {x: 608, y: 319, height: 1.47, width: 8.5, tilt: 59, push: .11},
        cue: 'mill', minimum: 2.8, reach: {x: 695, y: 349, height: 1.1}},
      {id: 'mill-clamp', shot: {x: 598, y: 347, height: 1.18, width: 6.9, tilt: 67},
        lines: [[PILOT, 'Our missing clamp. They’re making tools to open every pod.'],
          [PILOT, 'Once we land, they won’t need those heartbeats.']]},
    ],
  },
  'swarm-junction': {
    before: [
      {id: 'matron-pulse', shot: {x: 433, y: 350, height: 1.08, width: 12.3, tilt: 43, push: .12},
        duration: 3.3, minimum: 1, lines: [[PILOT, 'That tram. The whole nest is breathing.']]},
    ],
    after: [
      {id: 'matron-still', shot: {x: 454, y: 350, height: 1.27, width: 8.8, tilt: 42, push: -.36}, duration: 4.5, minimum: 2.4},
    ],
  },
  'shielding-gate': {
    after: [
      {id: 'gate-tape', action: {verb: 'Read the tape on the loader', site: {x: 545, y: 613, height: 2.13},
        approach: {x: 591, y: 666}, radius: 90}},
      {id: 'gate-copy', shot: {x: 548, y: 629, height: 2.12, width: 3.7, tilt: 62, push: .075}, minimum: 2.4,
        lines: [[PILOT, 'Reyes saw the same numbers. Zero survivors.']]},
      {id: 'gate-gap', shot: {x: 555, y: 612, height: 1.57, width: 8.1, tilt: 54, push: -.18}, minimum: 1,
        lines: [[PILOT, 'She still wedged the gate for you, Chief. I’ve got your key.']]},
      {id: 'gate-walk', opensDoor: true, action: {verb: 'Carry Key II through the gate', site: {x: 850, y: 96, height: 1.1}, radius: 76, cross: true}},
    ],
  },
  'containment-annulus': {
    after: [
      {id: 'pulse-check', action: {verb: 'Check the passenger repeater', site: {x: 233, y: 358, height: .87}, approach: {x: 290, y: 360}, radius: 85}},
      {id: 'pulse-pair', shot: {x: 233, y: 339, height: .84, width: 3.85, tilt: 67, push: .07}, cue: 'pulse', minimum: 3.2},
      {id: 'pulse-ready', shot: {x: 233, y: 339, height: .84, width: 4.15, tilt: 65},
        lines: [[PILOT, 'Mara. Oren.'], ['Pod 508 · Tala Mori · Manifest', TALA_MORI],
          [PILOT, 'Still all of you.']]},
    ],
  },
  'manual-control-chamber': {
    authorization: [
      {id: 'key-slot', action: {verb: 'Insert Okoro’s key', site: {x: 402, y: 362, height: 1.05}, approach: {x: 407, y: 435}, radius: 89},
        lines: [[PILOT, 'Reyes turned the first key. She sat here waiting for him.']]},
      {id: 'key-insert', shot: KEY_DESK, cue: 'key', minimum: 1.55},
      {id: 'key-decide', shot: KEY_DESK, lines: [[PILOT, 'If I let Meridian land, the war starts on Orchard Row.']]},
      {id: 'key-turn', shot: {...KEY_DESK, x: 279, y: 369, width: 11.4}, action: {verb: 'Destroy Meridian', turnKey: true}},
      {id: 'key-commit', shot: KEY_DESK, cue: 'authorize', minimum: 2.5},
      {id: 'key-live', opensDoor: true,
        action: {verb: 'Enter the overload floor', site: {x: 532, y: 104, height: 1.36}, radius: 71, cross: true}},
    ],
  },
  'overload-floor': {
    finale: [
      {id: 'core-lock', still: true, cue: 'core', minimum: 2.4, duration: 3.1},
      {id: 'core-last', shot: {x: 633, y: 593, height: -.84, width: 24, tilt: 53, push: .22}, minimum: 2.5, duration: 3.7},
      {id: 'core-pear', shot: {...MARA, x: 553, width: 4.7, push: .17}, cue: 'pulse', minimum: 2.8,
        lines: [[PILOT, 'Fourteen Orchard Row.']]},
      {id: 'core-window', still: true, minimum: 5},
      {id: 'detonate', still: true, cue: 'detonate', minimum: 6.1},
      {id: 'names', still: true, minimum: 1.75, lines: [[RECEIVING, MEMORIAL[0]]]},
      {id: 'orchard', still: true, minimum: 2.85, duration: 7.5, lines: [[RECEIVING, MEMORIAL[1]]]},
    ],
  },
};

const matronLock: readonly Beat[] = [{
  ...CHAPTERS.armory.before![0],
  lines: [[AI, 'The watch locked a Matron in here. Shoot the brood pods before they hatch.']],
}];

export function sceneFor(room: StoryTemplateId, stage: SceneStage, guard?: 'warden' | 'matron') {
  if (room === 'armory' && stage === 'before' && guard === 'matron') return matronLock;
  return CHAPTERS[room]?.[stage];
}
