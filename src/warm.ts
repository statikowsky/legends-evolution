// Prepares a car before its first picture, in small steps. If the graphics card gets all of it in one picture, the room stops for a moment.
import * as THREE from 'three';
import { pace } from './pace';

/** `ask`: this number of cars prepare themselves now. Each step can stop the picture for a moment, so the ghost must not move then. `moving`: the ghost moves. */
export const calm = { ask: 0, moving: false };

const aside = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); // nobody sees it: the programs for it are the same as for the reflection and for the looks with effects
const sent = new WeakSet<THREE.Texture>();
const FAR = 1000, MANY = 60000; // meters below the floor, and the points of the shapes for one picture
const next = () => new Promise((done) => requestAnimationFrame(done));

/** Calls `ready` when the car can show. `screen`: the room draws directly on the screen, without effects, and that needs its own programs. The answer stops the work. */
export function warm(gl: THREE.WebGLRenderer, car: THREE.Object3D, camera: THREE.Camera, room: THREE.Scene, screen: boolean, ready: () => void) {
  const parts: { mesh: THREE.Mesh; layers: number; culled: boolean }[] = [], home = car.position.y;
  let over = false;
  car.visible = false; calm.ask++;
  const back = () => { over = true; calm.ask--; for (const p of parts) { p.mesh.layers.mask = p.layers; p.mesh.frustumCulled = p.culled; } car.position.y = home; car.visible = true; };

  const work = async () => {
    // 1. The browser makes the programs of the materials next to the page.
    for (const target of screen ? [aside, null] : [aside]) {
      const before = gl.getRenderTarget();
      gl.setRenderTarget(target);
      const programs = gl.compileAsync(car, camera, room);
      gl.setRenderTarget(before);
      await programs;
      if (over) return;
    }
    while (calm.moving) { await next(); if (over) return; }
    // 2. The textures, one for each picture.
    const meshes: THREE.Mesh[] = [], textures = new Set<THREE.Texture>();
    car.traverse((o) => { if (o instanceof THREE.Mesh) { meshes.push(o); for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof THREE.Texture && v.image && !sent.has(v)) textures.add(v); } });
    for (const t of textures) { gl.initTexture(t); sent.add(t); await next(); if (over) return; }
    // 3. The room draws the car far below the floor: one new kind of material for each picture. Only a real drawing prepares the graphics card fully.
    for (const mesh of meshes) { parts.push({ mesh, layers: mesh.layers.mask, culled: mesh.frustumCulled }); mesh.layers.mask = 0; mesh.frustumCulled = false; }
    car.position.y = home - FAR; car.visible = true;
    const kinds = new Set<string>();
    let points = 0;
    for (const { mesh, layers } of parts) {
      const kind = [mesh.material].flat().map((m: THREE.Material) => `${(gl.properties.get(m) as { currentProgram?: { id: number } }).currentProgram?.id} ${m.side} ${m.blending} ${m.transparent} ${m.depthWrite}`).join() + Object.keys(mesh.geometry.attributes).sort(), count = mesh.geometry.attributes.position.count;
      if (!kinds.has(kind) || points + count > MANY) { if (points) await drawn(); if (over) return; points = 0; }
      kinds.add(kind); points += count; mesh.layers.mask = layers;
    }
    await drawn();
  };
  // The room does not draw in each picture of the browser, and not at all behind a page.
  const drawn = async () => { const frame = gl.info.render.frame; pace.fast(300); for (let i = 0; i < 5; i++) { await next(); if (over || gl.info.render.frame !== frame) return; } };
  work().then(() => { if (!over) { back(); ready(); } });
  return () => { if (!over) back(); };
}
