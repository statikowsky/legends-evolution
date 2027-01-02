// Reads the points of light of a car from public/ghosts/. scripts/make-ghosts.mjs makes them.
import * as THREE from 'three';

export type Points = { shape: THREE.BufferGeometry; size: THREE.Vector3 };
const files = new Map<string, Promise<Points | null>>();

/** Gets the points of a car. Without a file, the answer is null, and the room stays empty until the car is there. */
export const ghost = (slug: string) => {
  if (!files.has(slug)) files.set(slug, fetch(`${import.meta.env.BASE_URL}ghosts/${slug}.bin`).then(async (r) => (r.ok && !r.headers.get('content-type')?.includes('html') ? read(await r.arrayBuffer()) : null)).catch(() => { files.delete(slug); return null; }));
  return files.get(slug)!;
};
function read(data: ArrayBuffer): Points {
  const file = new DataView(data), count = (data.byteLength - 24) / 6, places = new Float32Array(count * 3), sides = new Float32Array(count * 3), chance = new Float32Array(count);
  const [x0, y0, z0, x1, y1, z1] = [0, 1, 2, 3, 4, 5].map((i) => file.getFloat32(i * 4, true));
  for (let i = 0; i < count; i++) {
    const v = file.getUint32(24 + i * 4, true); let x = file.getInt8(24 + count * 4 + i * 2) / 127, z = file.getInt8(25 + count * 4 + i * 2) / 127; const y = 1 - Math.abs(x) - Math.abs(z);
    if (y < 0) [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
    places.set([x0 + ((v & 1023) / 1023) * (x1 - x0), y0 + (((v >>> 10) & 1023) / 1023) * (y1 - y0), z0 + ((v >>> 20) / 4095) * (z1 - z0)], i * 3);
    sides.set([x, y, z], i * 3); chance[i] = (i * 0.618034) % 1;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3)); shape.setAttribute('normal', new THREE.BufferAttribute(sides, 3)); shape.setAttribute('chance', new THREE.BufferAttribute(chance, 1));
  return { shape, size: new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0) };
}
