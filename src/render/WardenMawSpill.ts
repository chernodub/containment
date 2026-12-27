import * as T from 'three';
import { worldMarkerMaterial } from './markers/MarkerArt';
import { geometry } from './meshParts';
import { poseSocket } from './motion/PoseSocket';
import { applySurfacePolygonOffset } from './world/surfaceDepthLayers';

// A hot centre and a much dimmer red perimeter. Both colour and opacity
// fall off across the fan, so its edge disappears into the floor.
function reflection() {
  const fan = new T.CircleGeometry(1, 24);
  const position = fan.getAttribute('position');
  const paint = new T.Float32BufferAttribute(new Float32Array(position.count * 4), 4);
  paint.setXYZW(0, 1, .47, .12, 1);
  for (let i=1; i<position.count; i++) {
    paint.setXYZW(i, .10, .008, 0, 0);
    // The lower jaw shades the back of the reflection.
    if (position.getY(i)<0) position.setY(i, position.getY(i)*.56);
  }
  fan.setAttribute('color', paint);
  return fan;
}

/** Follow the lit ridge during the load, including after a plate breaks. */
export function wardenMawSpill(root: T.Object3D) {
  const ram = root.getObjectByName('socket_ram');
  if (!ram) return () => {};
  const sample = poseSocket(root, ram);
  const material = worldMarkerMaterial();
  material.blending = T.AdditiveBlending;
  material.userData.actorMaterial = true;
  applySurfacePolygonOffset(material, 'thresholdTrim');
  const card = new T.Mesh(geometry('warden-maw-spill', reflection), material);
  card.name = 'warden-maw-spill';
  card.rotation.x = -Math.PI/2;
  card.scale.set(.55, .91, 1);
  card.visible = false;
  root.add(card);
  const point = new T.Vector3();
  return (windup: number) => {
    card.visible = windup > 0;
    if (!card.visible) return;
    material.opacity = .52 * T.MathUtils.smoothstep(windup, 0, 1);
    root.worldToLocal(sample(point));
    card.rotation.z = Math.atan2(-point.x, -point.z);
    const forward = 1 + .14 / Math.max(.1, Math.hypot(point.x, point.z));
    card.position.set(point.x * forward, .045, point.z * forward);
  };
}
