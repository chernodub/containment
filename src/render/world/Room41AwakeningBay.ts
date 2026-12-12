import {CRYO_BANKS, RECOVERY_ISLAND} from '../../game/roguelike/authoredRoomTopologies';
import type {Room41Dressing} from './Room41DressA';

export const awakeningBay: Room41Dressing = {
  id: 'awakening-bay',
  machinery: [
    'release-monitor-column',
    'thaw-header',
    'release-collar',
    ...CRYO_BANKS.flatMap(bank=>bank.slots.map(({x,y})=>`thaw-arch-${x}-${y}`)),
    'west-recovery-tray',
    {asset: 'west-recovery-tray', sourceCenter: [365, 635], target: RECOVERY_ISLAND},
  ],
  traffic: {
    panel: 37, deck: '#536d71', edge: '#93a69d',
    lanes: 'M 185 440 H 1110 M 305 440 V 602 L 376 658',
    trim: 'M 193 401 H 351 L 411 430 H 1096', label: 'RELEASE', labelAt: [298, 431],
  },
};
