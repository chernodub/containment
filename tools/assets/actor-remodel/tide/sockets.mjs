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
  weaver:    ['claw.R', 7.116, -1.694, .641],
  choir:     ['mandible_low.R', 7.248, -.986, 6.737],
  bell:      ['tendril.R', 8.158, -3.622, 2.514],
  brute:     ['claw.r', 3.226, -2.971, 1.184],
  bastion:   ['head', 3.974, 0, 3.938],
  ram:       ['tine', 5.803, 0, 4.843],
  mauler:    ['claw.r', 3.812, -2.971, 1.934],
  matron:    ['skull', 1.422, 0, .71],
};

// Contact for a discharge or an ally's strand. These are points on the
// moving upper surface of the skin, not normalized heights. Crown joints
// carry them through a coil, a mantle lift or a change of combat posture.
const shell = {
  crawler:   ['chest', .182, -.012, .932],
  skate:     ['chest', .122, -.007, .945],
  needle:    ['chest', -.058, 0, .999],
  leech:     ['tail', -.304, -.049, .892],
  blister:   ['chest', -.094, 0, 1.417],
  stalker:   ['head', .385, .016, 2.703],
  reaper:    ['chest', -.441, .022, 2.334],
  viper:     ['headCrest', .138, -.487, 2.596],
  harrier:   ['head', .87, 0, 2.63],
  spitter:   ['bum', -.862, 0, 5.965],
  quillback: ['quill3', -.655, .397, 5.404],
  mortar:    ['bum', -.061, 0, 6.341],
  siren:     ['spine1', .830, .026, 5.662],
  carrier:   ['body.002', .45, 0, 14.033],
  weaver:    ['tail', -2.767, .965, 13.913],
  choir:     ['flute30', -4.567, 0, 15.726],
  bell:      ['body.001', 1.13, -.18, 16.62],
  brute:     ['chest', -.271, -.001, 5.762],
  bastion:   ['mantle.r', 1.29, -.26, 7.89],
  ram:       ['chest', .948, -.154, 6.171],
  mauler:    ['chest', -.83, .49, 6.22],
  warden:    ['chest', -.54, .05, 9.71],
  matron:    ['lamella_-1_1', -.462, -.169, 1.919],
};
const crowns = {
  leech:     ['labium0', .016, 0, 1.078],
  blister:   ['chest', .107, 0, 1.549],
  spitter:   ['frond.L', 1.421, .683, 6.281],
  quillback: ['quill3', -1.43, 0, 7.24],
  mortar:    ['bum', -.207, 0, 7.5],
  carrier:   ['body.002', -.607, -.113, 14.464],
  choir:     ['flute30', -4.538, .047, 17.545],
  bell:      ['chime0', 1.95, 0, 18.81],
  brute:     ['chest', -.394, 0, 6.454],
  bastion:   ['mantle.r', .659, -.794, 8.729],
  ram:       ['chest', .409, 0, 6.878],
  mauler:    ['chest', -1.068, .52, 6.269],
};

// The last armour break releases the entire dorsal component. Keep a
// second point on the skin beneath it, including the Warden's tall crest.
const exposed = {
  brute:   ['chest', .114, -.009, 5.720],
  warden:  ['chest', .235, .012, 6.216],
  bastion: ['chest', .044, -.003, 5.286],
  ram:     ['chest', .144, -.006, 5.935],
  mauler:  ['chest', .218, .004, 5.235],
};

export function positionSockets(doc, id, joints, names, matrices) {
  const root = doc.getRoot();
  function place(socket, [parent, x, y, z]) {
    const node = root.listNodes().find(n => n.getName() === 'socket_' + socket);
    if (!node) return;
    const index = names.get(parent);
    if (index === undefined) throw Error('Missing socket joint ' + id + ' / ' + parent);
    const point = id === 'matron' ? new Vector3(y, z, x) : new Vector3(x, y, z);
    joints[index].addChild(node);
    node.setTranslation(point.applyMatrix4(matrices[index]).toArray());
  }
  function surface(socket, point) {
    doc.createNode('socket_' + socket);
    place(socket, point);
  }
  surface('torso', shell[id]);
  if (crowns[id]) surface('torso_elite', crowns[id]);
  if (exposed[id]) surface('torso_core', exposed[id]);
  if (id === 'brute') {
    surface('torso_warden', shell.warden);
    surface('torso_core_warden', exposed.warden);
  }
  for (const socket of ['attack', 'attack_elite', 'club']) place(socket, contacts[id]);
  if (id === 'ram') place('ram', contacts.ram);
  if (id === 'carrier') place('brood', ['tip', -8.332, 0, 10.109]);
  // Descendants of the brood carrier retain its second marker. Move
  // the outlet to the actual spindle and the tallest pipe of the crown.
  if (id === 'weaver') place('brood', ['spindle.R', 9.469, -2.533, 14.908]);
  if (id === 'choir') place('brood', ['flute30', -6.355, 0, 18.398]);
  if (id === 'matron') place('brood', ['brood_sac', -1.609, 0, .973]);
}
