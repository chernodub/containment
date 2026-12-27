export const RECEIVING = 'New Earth · Receiving desk';
export const MEMORIAL = ['No further signal. We read out the manifest instead.',
  'When we got to the end, we started planting the orchard.'] as const;

/** Verbatim civilian recordings. The crew recover them for Headquarters
 * in manifest order. In the campaign, play them beside the real belongings. */
export const tapes = [
  [0,'Ivo Sen','Night porter','I left the light on in Thirteen. The switch sticks. Hit it twice, then wait.'],
  [2,'Mara Vale','Pod 042 · Passenger','We put our names on the outside, just in case. Mine’s the one with the little pear drawn next to it.'],
  [4,'Oren Vale','Pod 043 · Passenger','Mara and I practised saying our new address all the way to the lifts. We haven’t seen the street yet.'],
  [6,'S. Okafor','Tool keeper','Somebody took the brass plate off the press. Look under it. Every apprentice who worked here signed the other side.'],
  [8,'Lin Ko','Pod 119 · Passenger','Eight pear seeds. I counted them into the cargo bag myself. If the rest gets lost, that’s enough for an orchard.'],
  [10,'Receiving desk','New Earth · Uplink','We heard you through the carrier noise. The whole room went quiet. Then every phone on the wall started ringing.'],
  [12,'Ivo Sen','Service channel','The door lamps still say rescue. The independent panel says otherwise. I’m copying both readings onto this tape.'],
  [16,'Tala Mori','Pod 508 · Passenger','A house with a little room by the window. Enough for a piano. Everything else we can work out when we get there.'],
  [19,'Manual station','Local buffer','No automatic command received. The authorization key is warm from the last hand that held it.'],
  [20,'Receiving desk','New Earth · Memorial',MEMORIAL.join(' ')],
] as const;

export const MARA_VALE = tapes[1][3];
export const OREN_VALE = tapes[2][3];
export const LIN_KO = tapes[4][3];
export const TALA_MORI = tapes[7][3];

/** Only the three recordings heard by the time the uplink is repaired. */
export const passengerMessages = {mara: tapes[1], oren: tapes[2], lin: tapes[4]} as const;
export type PassengerMessage = keyof typeof passengerMessages;
export function isPassengerMessage(value: unknown): value is PassengerMessage {
  return typeof value === 'string' && Object.hasOwn(passengerMessages, value);
}
