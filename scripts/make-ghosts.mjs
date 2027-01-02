// Makes the ghost of each car: small points of light that show its shape while the 3D model loads.
// Use: node scripts/make-ghosts.mjs [slug ...]   Without a slug, it makes the ghosts of all cars. Run it again after each change to a model.
// The file public/ghosts/<slug>.bin has the smallest and the largest x, y and z (6 numbers of 4 bytes). Then it has 6 bytes for each point, from the nose to the tail:
// 4 for the place (10 bits for x, 10 for y, 12 for z) and 2 for the direction of the surface.
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const RAYS = 130000, POINTS = 3400, NEAR = 0.035; // meters: how far the script looks for a different direction of the surface

/** The same points each time, so that a second run changes no file. */
const chance = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function ghost(io, slug) {
  const doc = await io.read(`public/models/${slug}.glb`), positions = [], indices = [], random = chance(7), v = [0, 0, 0], p = new THREE.Vector3(), m = new THREE.Matrix4();
  doc.getRoot().listScenes()[0].traverse((node) => {
    for (const part of node.getMesh()?.listPrimitives() ?? []) {
      if (part.getMode() !== 4) continue;
      const from = part.getAttribute('POSITION'), list = part.getIndices(), first = positions.length / 3;
      m.fromArray(node.getWorldMatrix());
      for (let i = 0; i < from.getCount(); i++) { from.getElement(i, v); p.fromArray(v).applyMatrix4(m); positions.push(p.x, p.y, p.z); }
      for (let i = 0, n = list ? list.getCount() : from.getCount(); i < n; i++) indices.push(first + (list ? list.getScalar(i) : i));
    }
  });
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3)); shape.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1)); shape.computeBoundingBox();
  const tree = new MeshBVH(shape), { min, max } = shape.boundingBox, middle = min.clone().add(max).multiplyScalar(0.5), far = max.distanceTo(min) / 2;

  // 1. Look at the car from all sides. Only what a person can see gets points.
  const hits = [], ray = new THREE.Ray(), side = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < RAYS; i++) {
    const turn = random() * Math.PI * 2, high = random() ** 1.7 * 1.3 - 0.06, r = Math.sqrt(random()) * far, a = random() * Math.PI * 2;
    ray.direction.set(Math.cos(high) * Math.sin(turn), Math.sin(high), Math.cos(high) * Math.cos(turn)).negate();
    side.set(ray.direction.z, 0, -ray.direction.x).normalize(); up.crossVectors(ray.direction, side);
    ray.origin.copy(middle).addScaledVector(ray.direction, -far * 2).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    const hit = tree.raycastFirst(ray, THREE.DoubleSide);
    if (hit) { const n = hit.face.normal.clone(); if (n.dot(ray.direction) > 0) n.negate(); hits.push({ p: hit.point.clone(), n }); }
  }
  // 2. Edges, wheels and lamps are where the surface changes its direction. They get more points than flat metal.
  const cell = (q) => `${Math.floor(q.x / NEAR)},${Math.floor(q.y / NEAR)},${Math.floor(q.z / NEAR)}`, grid = new Map();
  for (const h of hits) { const k = cell(h.p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(h); }
  const sum = new THREE.Vector3();
  for (const h of hits) {
    sum.set(0, 0, 0); let n = 0;
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const o of grid.get(`${Math.floor(h.p.x / NEAR) + x},${Math.floor(h.p.y / NEAR) + y},${Math.floor(h.p.z / NEAR) + z}`) ?? []) if (o.p.distanceToSquared(h.p) < NEAR * NEAR) { sum.add(o.n); n++; }
    h.edge = Math.min(1, (1 - sum.length() / n) * 4);
  }
  // 3. Select the points. They keep a distance: small at the edges, and large on flat metal.
  const order = hits.map((h) => ({ ...h, at: random() ** (1 / (0.012 + h.edge ** 1.6)) })).sort((a, b) => b.at - a.at), taken = [], places = new Map(), BIG = 0.1;
  for (const h of order) {
    if (taken.length === POINTS) break;
    const gap = 0.014 + (1 - h.edge) ** 2 * 0.085, [x, y, z] = [h.p.x, h.p.y, h.p.z].map((q) => Math.floor(q / BIG)); let free = true;
    for (let i = -1; i < 2 && free; i++) for (let j = -1; j < 2 && free; j++) for (let k = -1; k < 2 && free; k++) free = !(places.get(`${x + i},${y + j},${z + k}`) ?? []).some((o) => o.p.distanceToSquared(h.p) < gap * gap);
    if (!free) continue;
    taken.push(h); const k = `${x},${y},${z}`; if (!places.has(k)) places.set(k, []); places.get(k).push(h);
  }
  taken.sort((a, b) => b.p.z - a.p.z);

  const file = new DataView(new ArrayBuffer(24 + taken.length * 6)), part = (q, a, b, steps) => Math.round(Math.min(1, Math.max(0, (q - a) / (b - a))) * steps);
  [min.x, min.y, min.z, max.x, max.y, max.z].forEach((n, i) => file.setFloat32(i * 4, n, true));
  taken.forEach(({ p: q, n }, i) => {
    file.setUint32(24 + i * 4, part(q.x, min.x, max.x, 1023) + part(q.y, min.y, max.y, 1023) * 1024 + part(q.z, min.z, max.z, 4095) * 1048576, true);
    const s = Math.abs(n.x) + Math.abs(n.y) + Math.abs(n.z); let x = n.x / s, z = n.z / s; // the direction, on a flat square
    if (n.y < 0) [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
    file.setInt8(24 + taken.length * 4 + i * 2, Math.round(x * 127)); file.setInt8(25 + taken.length * 4 + i * 2, Math.round(z * 127));
  });
  await writeFile(`public/ghosts/${slug}.bin`, Buffer.from(file.buffer));
  return `${slug}: ${taken.length} points, ${(file.byteLength / 1024).toFixed(1)} KB`;
}

if (isMainThread) {
  const asked = process.argv.slice(2), slugs = asked.length ? asked : (await readdir('public/models')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
  await mkdir('public/ghosts', { recursive: true });
  const many = Math.min(slugs.length, Math.max(1, Math.floor(availableParallelism() / 3))); // the computer must stay free for other work
  await Promise.all(Array.from({ length: many }, (_, i) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: slugs.filter((_, k) => k % many === i) }).on('message', (text) => console.log(text)).on('error', fail).on('exit', done))));
} else {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const slug of workerData) parentPort.postMessage(await ghost(io, slug));
}
