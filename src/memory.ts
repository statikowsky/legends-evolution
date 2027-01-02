// The cars in the memory. Each car needs a lot of it, so only the last cars stay: a browser on a phone closes a page that needs too much.
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const KEEP = 8; // the room needs four cars at the same time (the car, its two neighbors and the car that leaves), and the duel needs six
const cars = new Map<string, { scene?: THREE.Object3D; used: number }>(); // the first car is the one that nobody looked at for the longest time
const file = (slug: string) => `${import.meta.env.BASE_URL}models/${slug}.glb`;
let soon = 0;

function touch(slug: string) {
  const car = cars.get(slug) ?? { used: 0 };
  cars.delete(slug); cars.set(slug, car);
  clearTimeout(soon); soon = window.setTimeout(clean, 1000);
  return car;
}

export const preload = (slug: string) => { touch(slug); useGLTF.preload(file(slug)); };
/** The model of a car, for a component. Give it to `hold` when the component is there. */
export const useModel = (slug: string) => useGLTF(file(slug)).scene;
/** Keeps a car until the answer is called. */
export function hold(slug: string, scene: THREE.Object3D) {
  const car = touch(slug);
  car.scene = scene; car.used++;
  return () => { car.used--; touch(slug); };
}

/** Removes the oldest cars. Their files stay in the browser, so a car that comes back does not download again. */
function clean() {
  let many = cars.size - KEEP;
  for (const [slug, car] of cars) {
    if (many <= 0) return;
    if (car.used) continue;
    // The materials stay, and with them their programs: they are small, other cars use them too, and it takes time to make them again.
    car.scene?.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose(); } });
    useGLTF.clear(file(slug)); cars.delete(slug); many--;
  }
}
