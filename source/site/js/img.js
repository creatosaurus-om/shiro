// Pictures are decoded on other threads, many at once, and arrive ready for the graphics card.
// (An <img> is only decoded when it is uploaded, on the main thread, and that is what made the first load stutter.)
import * as THREE from 'three';
const L = new THREE.TextureLoader();
// a file of the bundle as plain bytes, or nothing
export const packed = (bag, n) => globalThis[bag]?.$?.(n);
export async function picture(src, flip = true) {
  const type = 'image/webp';
  try {
    const blob = src.buffer ? new Blob([src], { type }) : await (await fetch(src)).blob(),
      b = await createImageBitmap(blob, {
        imageOrientation: flip ? 'flipY' : 'none',
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      }),
      t = new THREE.Texture(b);
    t.flipY = false; // it already is
    t.needsUpdate = true;
    return t;
  } catch {
    if (src.buffer)
      src = `data:${type};base64,` + btoa(Array.from(src, (c) => String.fromCharCode(c)).join(''));
    const t = await L.loadAsync(src);
    t.flipY = flip;
    return t;
  }
}
