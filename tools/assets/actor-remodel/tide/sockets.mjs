import { Vector3 } from 'three';

// Same named sockets, sampled from each skin's own cutting edge in the
// sculpt bind space. +X faces the prey, +Z is dorsal. A moving weapon
// carries its marker on the last joint, including newly articulated tips.
const contacts = {
  crawler:   ['pincer.R', 1.074, -.226, .434],
  skate:     ['chest', .766, 0, .481],
  needle:    ['rostrum', 1.389, 0, .567],
  leech:     ['disc', .708, 0, .589],
  blister:   ['chest', -.094, 0, 1.284],
  stalker:   ['scythe.R', -1.229, -1.717, 1.041],
  reaper:    ['claw.L', -1.593, 1.842, 1.293],
  viper:     ['headCrest', 1.349, -.251, 1.632],
  harrier:   ['claw.R', .382, -1.077, 1.262],
  spitter:   ['jaw', 3.937, 0, 2.395],
  quillback: ['neck', 3.808, 0, 3.267],
  mortar:    ['horn', 4.231, 0, 4.071],
  siren:     ['horn', 4.318, 0, 3.166],
  carrier:   ['claw.R', 7.177, -2.656, 1.379],
  weaver:    ['mandible_up.R', 7.146, -1.228, 6.018],
  choir:     ['mandible_low.R', 7.248, -.986, 6.737],
  bell:      ['tendril.R', 8.158, -3.622, 2.514],
  brute:     ['claw.r', 3.226, -2.971, 1.184],
  bastion:   ['head', 3.974, 0, 3.938],
  ram:       ['claw.r', 3.038, -3.367, 1.018],
  mauler:    ['claw.r', 3.812, -2.971, 1.934],
  matron:    ['skull', 1.422, 0, .71],
};

export function positionSockets(root, id, joints, names, matrices) {
  function place(socket, [parent, x, y, z]) {
    const node = root.listNodes().find(n => n.getName() === 'socket_' + socket);
    if (!node) return;
    const index = names.get(parent);
    if (index === undefined) throw Error('Missing socket joint ' + id + ' / ' + parent);
    const point = id === 'matron' ? new Vector3(y, z, x) : new Vector3(x, y, z);
    joints[index].addChild(node);
    node.setTranslation(point.applyMatrix4(matrices[index]).toArray());
  }
  for (const socket of ['attack', 'attack_elite', 'club']) place(socket, contacts[id]);
  if (id === 'ram') place('ram', ['tine', 5.803, 0, 4.843]);
  if (id === 'carrier') place('brood', ['tip', -8.332, 0, 10.109]);
  // Descendants of the brood carrier retain its second marker. Move
  // the outlet to the actual spindle and the tallest pipe of the crown.
  if (id === 'weaver') place('brood', ['spindle.R', 9.469, -2.533, 14.908]);
  if (id === 'choir') place('brood', ['flute30', -6.355, 0, 18.398]);
  if (id === 'matron') place('brood', ['brood_sac', -1.609, 0, .973]);
}
