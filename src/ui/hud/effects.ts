import type {GameEffect} from '../../DepthGame';
import type { AbilityEvent } from '../../game/abilities/contract';
/** Optional presentation metadata is consumed only when the simulation supplies it. */
export type HudEffect = Readonly<{
    protocol?: GameEffect['protocol'];
    firstProtocolTrigger?: true;
    protocolNote?: GameEffect['protocolNote'];
    reserveCut?: GameEffect['reserveCut'];
    shutterBroken?: true;
    secondPulse?: number;
    selfBlast?: {distance:number;radius:number};
  type: string;
    encounterCue?: 'flank' | 'crossfire' | 'priority' | 'escort-broken' | 'pincer-broken';
    cueX?: number;
    cueY?: number;
    x: number;
    y: number;
    id?: number;
    targetId?: number;
    damage?: number;
    shotId?: string;
    pellets?: number;
    precision?: true;
    pierced?: GameEffect['pierced'];
    plateBroken?: true;
    /** Optional authoritative (or unambiguous adapter-resolved) element. */
    damageElement?: string;
    element?: string;
    critical?: boolean;
    lethal?: boolean;
    source?: unknown;
    outcome?: string;
    stationReceipt?: import('../../game/roguelike/StationRuntime').StationReceipt;
    /** Return Pad and Cold Crossing payments: the bodies they paid. */
    flightDeckPayment?: {card: string; recipients: readonly number[]; frozen: number};
    /** The card a `card-paid` notice names. */
    card?: string;
    sourceX?: number;
    sourceY?: number;
    contact?: string;
    rocketUnarmed?: true;
    elements?: readonly string[];
    boon?: string;
    ability?: AbilityEvent;
    family?: string;
    meleeShape?: GameEffect['meleeShape'];
    elite?: boolean;
    elitePower?: GameEffect['elitePower'];
    angle?: number;
    durationMs?: number;
}>;
