import * as T from 'three';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';

/** A tileable cellular distance field. Bake once so the deck shader can read
 * both large plates and hairline fractures without a neighbour search per pixel. */
export function fractureTexture() {
  const size = 192,
    grid = 8;
  const seeds = Array.from({ length: grid * grid }, (_, i) => ({
    x: 0.08 + 0.84 * noise(i, 1),
    y: 0.08 + 0.84 * noise(i, 2),
    shade: noise(i, 3),
  }));
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x * grid) / size,
        v = (y * grid) / size,
        ix = Math.floor(u),
        iy = Math.floor(v);
      let nearest = 10,
        next = 10,
        value = 0;
      for (let j = iy - 1; j <= iy + 1; j++)
        for (let i = ix - 1; i <= ix + 1; i++) {
          const point = seeds[((i + grid) % grid) + ((j + grid) % grid) * grid];
          const dx = i + point.x - u,
            dy = j + point.y - v,
            d = dx * dx + dy * dy;
          if (d < nearest) {
            next = nearest;
            nearest = d;
            value = point.shade;
          } else if (d < next) next = d;
        }
      const k = (y * size + x) * 4;
      pixels[k] = Math.min(255, (Math.sqrt(next) - Math.sqrt(nearest)) * 330);
      pixels[k + 1] = value * 255;
      pixels[k + 2] = Math.min(255, Math.sqrt(nearest) * 245);
      pixels[k + 3] = noise(x, y) * 255;
    }
  const texture = new T.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
