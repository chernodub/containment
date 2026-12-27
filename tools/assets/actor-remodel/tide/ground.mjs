import { Vector3 } from 'three';

// Landmarks on the underside of the actual sculpts. Pick the shared
// articulation up the chain for multi-part weapons (e.g. the two moving
// halves of the Reaper claw) so the contact never pries them apart.
export function deckGuides(id, joints, names, matrices) {
  function guide(pivot, end, ...tips) {
    const i = names.get(end);
    if (i === undefined || !names.has(pivot)) throw Error('Missing ground joint ' + id + ' / ' + end);
    const bone = joints[i];
    const local = tips.map(([x, y, z, pad = 0]) =>
      [...new Vector3(x, y, z).applyMatrix4(matrices[i]).toArray(), pad]);
    const base = joints[names.get(pivot)];
    let depth = 0;
    for (let joint = bone; joint !== base; joint = joint.getParentNode()) {
      if (!joint) throw Error('Disconnected ' + end);
      depth++;
    }
    const deckContact = depth > 1 ? {depth, local} : {parent: depth === 1, local};
    bone.setExtras({...bone.getExtras(), deckContact});
    return deckContact;
  }
  for (const [s, suffix] of [[-1, '.R'], [1, '.L']]) {
    const wrist = 'claw' + suffix, fore = s < 0 ? 'leg0_lower' : 'leg5_lower';
    // A palm transfers load to the heel of the hand. Its lowest pad is
    // different on each sculpture, even with compatible forearm motion.
    const heel = {
      brute:    [[2.932, 2.91*s, .658], [2.446, 3.75*s, .67], [3.144, 3.108*s, .658]],
      ram:      [[2.521, 2.91*s, .648], [2, 2.91*s, .648], [3.31, 3.418*s, .682]],
      mauler:   [[2.645, 2.98*s, .673], [3.156, 3.006*s, .729]],
      bastion:  [[2.57, 3*s, .658], [3.532, 4.183*s, .659], [1.815, 2.93*s, .682]],
    }[id];
    if (heel) {
      const arm = suffix.toLowerCase();
      guide('forearm' + arm, 'claw' + arm, ...heel).plant = .205;
    }
    if (id === 'ram' || id === 'brute') {
      // A bound or downward strike can tip either heel. Register the
      // middle nail and both outer nails as the hock rolls across them.
      const foot = 'foot.back' + suffix.toLowerCase();
      guide(foot, foot, [-.965,2.53*s,.052], [-1.10,2.147*s,.053],
        [-.965,1.764*s,.052], [-2.538,2.141*s,.082]);
    }
    if (id === 'bastion') {
      const valve = 'guard' + suffix.toLowerCase();
      guide(valve, valve, [2.771, 4.353*s, 2.147]);
    }
    if (id === 'reaper') {
      guide('leg_back_lo' + suffix, 'leg_back_lo1' + suffix, [-.205, 1.468*s, .075]);
      const plate = 'mandiblePlate' + suffix;
      guide(plate, plate, [1.305, .334*s, 1.271], [1.271, .424*s, 1.256]);
    }
    if (id === 'stalker' || (id === 'reaper' && s > 0)) {
      // The wrist socket has a thick, rounded heel. Preserve its radius
      // before rolling the finer cutting edge into contact.
      const elbow = 'arm_mid' + suffix;
      guide(elbow, elbow, [1.132, .549*s, .777, id === 'reaper' ? .555 : .39]);
    }
    if (id === 'stalker') {
      guide(wrist, 'scythe' + suffix,
        [-1.296, 1.696*s, .966], [-.871, 1.732*s, 1.475], [-.704, 1.702*s, 1.569],
        [.822, .902*s, 1.557], [.654, 1.061*s, 1.651], [-.338, 1.571*s, 1.67]);
    }
    if (id === 'harrier') guide(wrist, wrist, [.576, .927*s, 1.471], [.282, 1.12*s, 1.257]);
    if (id === 'leech') {
      const rear = s < 0 ? 'leg2_lower' : 'leg3_lower';
      guide(rear, rear, [-.791, .346*s, .018], [-.791, .5*s, .017]);
      guide(fore, fore, [.739, .378*s, .015], [.736, .556*s, .011]);
    }
    if (id === 'blister') {
      const rear = s < 0 ? 'leg2_lower' : 'leg3_lower';
      guide(rear, rear, [-.84, .646*s, .016]);
      guide(fore, fore, [.725, .731*s, .016]);
    }
    if (id === 'skate') {
      const rear = s < 0 ? 'leg2_lower' : 'leg3_lower';
      guide(rear, rear, [-.713, .502*s, .022]);
      guide(fore, fore, [.63, .49*s, .022]);
    }
    if (id === 'spitter' || id === 'mortar' || id === 'quillback' || id === 'siren') {
      // The wrist rolls onto the inner corner as it catches a short bite.
      guide('hand1' + suffix, 'hand2' + suffix, [3.28, 1.917*s, .044], [3.28, 1.49*s, .042]);
    }
    // The rear toes flex under the shooter's weight in recoil.
    if (id === 'spitter') {
      guide('leg_b5' + suffix, 'leg_b6' + suffix, [-2.772, 1.987*s, .013], [-3.09, 2.36*s, .039]);
    }
    if (id === 'siren' || id === 'quillback' || id === 'mortar') {
      // The short serial pad bones travel as a unit. Blend into the first
      // step by pivoting at the long shin, above the entire rolling sole.
      const rear = id === 'mortar' ? -.003 : .035;
      const shin = 'leg_b4' + suffix;
      guide(shin, 'leg_b5' + suffix, [-2.7, 1.915*s, .122]);
      guide(shin, 'leg_b6' + suffix, [-2.772, 1.987*s, rear], [-2.845, 1.914*s, .066]);
      guide(shin, 'leg_b7' + suffix, [-3.09, 2.36*s, .039]);
      guide('leg_m4' + suffix, 'leg_m6' + suffix, [.169, 3.231*s, .098]);
      guide('leg_m4' + suffix, 'leg_m7' + suffix, [.19, 3.991*s, .039]);
    }
    if (id === 'weaver' || id === 'bell' || id === 'choir') {
      guide('leg_back.003' + suffix, 'leg_back.004' + suffix, [-5.19, 5.289*s, .058]);
      guide('leg_middle.003' + suffix, 'leg_middle.004' + suffix, [-.813, 6.741*s, .059]);
    }
    if (id === 'matron') {
      guide('skull', 'mandible_' + s, [.341*s,.407,1.671], [.427*s,.387,1.462]);
      guide('brood_sac', 'valve_' + s, [.207*s,.586,-1.649], [.075*s,.596,-1.669]);
      // The rear feet bear the collar when the whole clutch swings forward.
      guide('tibia_' + s + '_1', 'tibia_' + s + '_1', [1.303*s,.003,.569]);
      guide('tibia_' + s + '_2', 'tibia_' + s + '_2', [1.356*s,.002,-.198]);
      guide('tibia_' + s + '_3', 'tibia_' + s + '_3', [1.161*s,.003,-.893]);
    }
    if (id === 'weaver') guide(wrist, wrist, [7.116, 1.694*s, .641]);
    if (id === 'carrier') guide(wrist, wrist, [6.712, 2.595*s, .425]);
    if (id === 'needle') {
      const rear = s < 0 ? 'leg2_lower' : 'leg3_lower';
      guide(rear, rear, [-.94, .455*s, .016]);
      guide(fore, fore, [.724, .515*s, .016]);
    }
  }
  if (id === 'reaper') {
    guide('claw.L', 'claw.L', [-2.309, 1.348, 1.057], [-1.861, 1.735, 1.223]);
    guide('claw.L', 'harpe.L', [-1.319, 1.284, 1.675], [-.632, 1.179, 2.001],
      [-.222, 1.083, 2.067], [.138, .87, 1.93], [-.649, 1.13, 1.954]);
    guide('claw.R', 'claw.R', [.496, -.772, 1.249], [.267, -1.138, 1.171], [.734, -.593, 1.193]);
  }
  if (id === 'brute') guide('neck', 'jaw', [3.996, .138, 2.912], [3.996, -.138, 2.912]);
  if (id === 'ram') guide('neck', 'jaw', [4.413, 0, 2.23], [4.231, 0, 2.073]);
  if (id === 'harrier') guide('sting', 'sting', [-2.68, 0, 1.308]);
  if (id === 'leech') {
    guide('crop', 'crop', [-.855, -.064, .194]);
    guide('crop', 'fluke', [-1.277, .032, .278], [-1.054, -.062, .212],
      [-1.524, -.77, .624], [-1.524, .77, .624]);
  }
  if (id === 'matron') guide('skull', 'skull', [0, .322, 1.271], [0, .35, 1.426], [.08,.342,1.128], [-.08,.342,1.128]);
}
