// Usage: node scripts/prepare-car.mjs <slug>
// Reads cars/models/<slug>/source.glb and car.json. Writes public/models/<slug>.glb:
// real-world metres, centred, wheels on y = 0, front toward +Z, named materials, compressed.
//
// car.json:
//   lengthMm, rotateYDeg   the real length, and the turn that puts the front toward +Z
//   blend                  only for a model that is a Blender file: see scripts/from-blend.py, which writes source.glb
//   materials              { name in the file: name for the page }. `paint` is the paint that changes. `paint-2` is a second paint that stays.
//   remove                 [name of a node or a material to leave out, such as a studio floor]
//   pose                   [{ nodes: [name], rotation: [x, y, z, w], translation: [x, y, z], scale }] sets the own turn and place of nodes, to close an open door. `scale` makes
//                          them larger or smaller around their own origin, for example 0.9 for wheels that are too large. It can be a list [x, y, z].
//   round                  [{ nodes: [name], stepMm, creaseDeg, hold }] makes a body with few triangles round. `scripts/round-body.mjs` describes it.
//   panels                 { nodes, fair, sharp, gaps, frames, ... } cuts real gaps, window frames and sharp edges into a body that is one soft piece and looks like
//                          clay. `scripts/panels.mjs` describes it.
//   even                   [{ names: [material], degree, maxMm }] puts the glass of a side window and its frame on one smooth surface, after `parts`. Each next name is 1 mm deeper. It stops if a point moves too far.
//   parts                  { name of a node: new material name } gives one part a material of its own, before `looks` and `materials`
//   split                  [{ from, to, uv: [u0, v0, u1, v1], lines }] gives the part of a material in one area of its texture
//                          a name of its own. `lines` keeps the dark lines of that area, such as air vents, on top of the paint.
//                          `lines: 'light'` keeps the light areas, such as white stripes.
//                          [{ from, to, box: [[x0, y0, z0], [x1, y1, z1]] }] does this for one area of the finished car, in meters.
//                          Without `to`, this area is left out, for example a badge with an error.
//                          `round: true` takes only the round middle of the area, seen from the front: the closed plate inside the ring of a lamp.
//                          `whole: true` takes only connected pieces that are fully in the area, such as the flat plate in a lamp. `both: true`
//                          also takes the same area on the other side of the car. `facing: [x, y, z]` takes only the triangles that look in this
//                          direction, for example the inner side of a wheel arch.
//                          [{ from, to, color: '#rrggbb', near }] does this where the texture has this color. `near` is the largest difference (0 to 255).
//                          `copy: true` makes a second layer and keeps the first, such as a glass behind the printed black frame of a windshield.
//                          `full: true` takes only triangles that have this color everywhere. Put `lines: 'light'` after it for the edge of a second paint.
//   own                    [{ part, at, ... }] adds our own simple parts, such as a headlamp with a reflector and a clear glass.
//                          `scripts/own-parts.mjs` describes them. The places are meters on the finished car.
//   looks                  { name in the file: { color, metalness, roughness, opacity, plain, flat, coat } } for a model without colors. `coat: false` takes the clear coat away.
//                          `clearcoat: true` adds the same clear layer that our paint has, for a second paint that does not change.
//                          `gray` takes the color out of the texture, if colors from outside a part show at its edges.
//                          `hue` turns the colors of the texture by this number of degrees, for example 15 to make a red turn signal orange.
//                          `plain` also takes the textures away. `flat` takes the normals away, for small parts with hard edges.
//   liftMm                 how high the lowest part of the file is above the floor, if the tires are not in the file any more. Our own tires stand on the floor.
//   tiltDeg                lowers the front (or the back, if negative), for a model that stands on two wheels only
//   flip                   [{ node, box: [[x0, y0, z0], [x1, y1, z1]] }] turns the triangles and the normals of a part around, for a part
//                          that is fully inside out. The box is the area of the finished car, in meters.
//                          With `facing: [x, y, z]`, only the triangles that look in this direction now.
//   turnFaces              true: turns the triangles that are inside out, as their normals show. Some mirrored parts need this.
//   turnOut                [name for the page] turns each connected piece of this material whose surface points to the inside of the car.
//                          The page shows the paint from the outside only, so such a piece is not visible.
//   mirror                 [{ nodes, keep: 'left' or 'right' }] replaces the other half of these parts with a mirror image of the half to keep,
//                          for a part with an error on one side only. Left is the side of the car (+X).
//   smooth                 [name for the page] makes new normals: round, but sharp at edges above 35 degrees. `reduceMm` cannot make
//                          a part smaller if each triangle has its own points, as the rubber in some files. This helps.
//   crisp                  [name for the page] keeps each large face flat up to its edge, and only the small faces at the edge turn. Use it if
//                          the reflections break into jagged pieces along the gaps between the body parts: there, the normals of the
//                          file are averages of the large face and the side of the gap. Compare the whole car after this: on some round bodies it
//                          makes hard edges, and very thin gaps become hard to see. Do not use it for these cars.
//   lining                 true: makes the back of the paint black, if you can see through the gaps between the body parts, or if the body is one
//                          thin sheet. { color, reduceMm } gives it a different color, for example for the inner side of an open car.
//                          { insetMm } moves it inside by this distance, if you see short dark scratches on the paint.
//   join                   true: joins all parts of one material. Use it for a model with very many small parts.
//   reduceMm               leaves out triangles where the shape moves less than this distance. The paint keeps all triangles,
//                          because its reflections show each change. { '*': mm, name: mm } gives a distance for one material (name for the page) or one node.
//                          With a distance for `paint`, it also keeps the direction of each surface.
//   keepEdges              true: with a distance for `paint`, no point on an open edge moves. Use it if you see short dark lines in the reduced paint:
//                          a body in many separate pieces opens there.
//   centerX                the middle of the car from side to side, in units of the file, if a part stands out on one side only, such as
//                          exhaust pipes. Without this, the middle of the box around the car is used.
//   texture                the largest size of a picture in pixels. Without this, 1024. Use 2048 only if small letters on the body are not sharp.
//   textures               { "^int_": 512 } gives a different size for the materials with such a name. The last line that agrees decides. Use it with
//                          `texture` 2048, because each picture of 2048 pixels needs 22 MB on the graphics card, also if its file is small.
//   cleanNormals           true: keeps the normal maps without loss, if the compression makes small marks on a smooth metal body.
//   fine                   true: keeps the position of each point more exactly, if you see short dark lines between the triangles of a flat part.
import { readFile, stat } from 'node:fs/promises';
import { NodeIO, ColorUtils, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import { dedup, dequantize, prune, weld, flatten, join, metalRough, transformMesh, meshopt, textureCompress, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { addOwnParts } from './own-parts.mjs';
import { roundParts } from './round-body.mjs';
import { panelBody } from './panels.mjs';

const slug = process.argv[2];
if (!slug) throw new Error('Give the slug of the car.');
const dir = `cars/models/${slug}`;
const cfg = JSON.parse(await readFile(`${dir}/car.json`, 'utf8'));
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(`${dir}/source.glb`);
const root = doc.getRoot();
if (root.listExtensionsUsed().some((e) => e.extensionName === 'KHR_mesh_quantization')) await doc.transform(dequantize()); // a compressed source file
const scene = root.getDefaultScene() ?? root.listScenes()[0];

for (const a of root.listAnimations()) a.dispose(); // animated nodes cannot be flattened
for (const { nodes, rotation, translation, scale } of cfg.pose ?? []) for (const name of nodes) {
  const node = root.listNodes().find((n) => n.getName() === name);
  if (!node) throw new Error(`car.json moves a node that the model does not have: ${name}`);
  if (rotation) node.setRotation(rotation);
  if (translation) node.setTranslation(translation);
  if (scale) node.setScale(node.getScale().map((v, k) => v * (scale[k] ?? scale)));
}
for (const name of cfg.remove ?? []) {
  const nodes = root.listNodes().filter((n) => n.getName() === name);
  const parts = root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMaterial()?.getName() === name);
  if (!nodes.length && !parts.length) throw new Error(`car.json removes a part that the model does not have: ${name}`);
  for (const part of [...nodes, ...parts]) part.dispose();
}
for (const m of root.listMeshes()) if (!m.listPrimitives().length) m.dispose();
for (const n of root.listNodes()) if (n.getName() === 'defaultMaterial' && n.getParentNode()) n.setName(n.getParentNode().getName()); // some files give the real name only to the group of a part
await doc.transform(metalRough()); // some old files keep their colors in another form (specular and glossiness)
await doc.transform(flatten());
const turn = ((cfg.rotateYDeg ?? 0) * Math.PI) / 360, tilt = ((cfg.tiltDeg ?? 0) * Math.PI) / 360;
const wrap = doc.createNode('car').setRotation([Math.sin(tilt) * Math.cos(turn), Math.cos(tilt) * Math.sin(turn), Math.sin(tilt) * Math.sin(turn), Math.cos(tilt) * Math.cos(turn)]);
for (const n of scene.listChildren()) wrap.addChild(n);
scene.addChild(wrap);
let b = getBounds(scene);
const lift = (cfg.liftMm ?? 0) / 1000;
const s = cfg.lengthMm / 1000 / (b.max[2] - b.min[2]);
wrap.setScale([s, s, s]);
b = getBounds(scene);
wrap.setTranslation([-(cfg.centerX === undefined ? (b.min[0] + b.max[0]) / 2 : cfg.centerX * s), lift - b.min[1], -(b.min[2] + b.max[2]) / 2]);
// Bake the full transform into each mesh, so that the nodes need none.
for (const n of wrap.listChildren()) {
  const world = n.getWorldMatrix();
  scene.addChild(n);
  n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const mesh = n.getMesh();
  if (!mesh) continue;
  const shared = root.listNodes().filter((o) => o.getMesh() === mesh).length > 1; // for example, one wheel used four times
  const own = shared ? mesh.clone() : mesh;
  n.setMesh(own);
  transformMesh(own, world);
}
wrap.dispose();
b = getBounds(scene);
if (Math.abs(b.min[1] - lift) > 0.005 || Math.abs(b.min[2] + b.max[2]) > 0.01) throw new Error(`The car is not centred on the floor: ${JSON.stringify(b)}`);

const named = (name) => {
  const m = root.listMaterials().find((o) => o.getName() === name);
  if (!m) throw new Error(`car.json names a material that the model does not have: ${name}`);
  return m;
};
for (const { nodes, keep } of cfg.mirror ?? []) for (const name of nodes) {
  const mesh = root.listNodes().find((n) => n.getName() === name)?.getMesh(), sign = keep === 'left' ? 1 : -1;
  if (!mesh) throw new Error(`car.json mirrors a part that the model does not have: ${name}`);
  for (const prim of mesh.listPrimitives()) {
    const at = prim.getAttribute('POSITION').clone(), index = prim.getIndices().getArray(), half = [];
    for (let i = 0; i < index.length; i += 3) {
      const t = [...index.slice(i, i + 3)];
      if (t.reduce((sum, v) => sum + at.getElement(v, [])[0] * sign, 0) > 0) half.push(...t);
    }
    for (let i = 0; i < at.getCount(); i++) { const [x, y, z] = at.getElement(i, []); at.setElement(i, [sign * Math.max(0, x * sign), y, z]); }
    const indices = (list) => doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(list)).setBuffer(root.listBuffers()[0]);
    prim.setAttribute('POSITION', at).setIndices(indices(half));
    const other = prim.clone().setIndices(indices(half.map((_, i) => half[i - (i % 3) + [0, 2, 1][i % 3]])));
    for (const kind of ['POSITION', 'NORMAL']) {
      const turned = prim.getAttribute(kind).clone();
      for (let i = 0; i < turned.getCount(); i++) { const [x, y, z] = turned.getElement(i, []); turned.setElement(i, [-x, y, z]); }
      other.setAttribute(kind, turned);
    }
    mesh.addPrimitive(other);
  }
}
if (cfg.round) roundParts(doc, cfg.round);
if (cfg.panels) panelBody(doc, cfg.panels);
for (const [part, name] of Object.entries(cfg.parts ?? {})) {
  const meshes = root.listNodes().filter((n) => n.getName() === part).map((n) => n.getMesh()).filter(Boolean);
  if (!meshes.length) throw new Error(`car.json names a part that the model does not have: ${part}`);
  // More than one part can have the same name, for example three tires. They change together if they also have the same material.
  const old = meshes[0].listPrimitives()[0].getMaterial(), same = meshes.filter((m) => m.listPrimitives()[0].getMaterial() === old);
  const own = root.listMaterials().find((m) => m.getName() === name) ?? old.clone().setName(name);
  for (const m of same) for (const p of m.listPrimitives()) p.setMaterial(own);
}
/** Puts the glass of a side window and the frame around it on one smooth surface: x is a polynomial of y and z. Without this, each part of the window has its own reflection. */
for (const { names, degree = 4, maxMm = 6 } of cfg.even ?? []) {
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => names.includes(p.getMaterial()?.getName())), powers = [], points = [];
  for (let i = 0; i <= degree; i++) for (let j = 0; i + j <= degree; j++) powers.push([i, j]);
  for (const p of prims) { const at = p.getAttribute('POSITION').clone(); p.setAttribute('POSITION', at); for (let i = 0; i < at.getCount(); i++) points.push(at.getElement(i, [])); }
  const [my, mz] = [1, 2].map((k) => points.reduce((sum, v) => sum + v[k], 0) / points.length), n = powers.length, m = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  for (const [x, y, z] of points) { const row = powers.map(([i, j]) => (y - my) ** i * (z - mz) ** j); for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) m[a][b] += row[a] * row[b]; m[a][n] += row[a] * Math.abs(x); } }
  for (let c = 0; c < n; c++) { let best = c; for (let r = c; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r; [m[c], m[best]] = [m[best], m[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]; } }
  const f = m.map((row, i) => row[n] / row[i]), on = (y, z, a = 0, b = 0) => powers.reduce((sum, [i, j], k) => sum + (i < a || j < b ? 0 : f[k] * (a ? i : 1) * (b ? j : 1) * (y - my) ** (i - a) * (z - mz) ** (j - b)), 0);
  let far = 0;
  for (const p of prims) {
    const at = p.getAttribute('POSITION'), normal = p.getAttribute('NORMAL').clone(); p.setAttribute('NORMAL', normal);
    for (let i = 0; i < at.getCount(); i++) {
      const [x, y, z] = at.getElement(i, []), s = Math.sign(x), v = [s, -on(y, z, 1, 0), -on(y, z, 0, 1)], l = Math.hypot(...v), turned = normal.getElement(i, [])[0] * s < 0 ? -1 : 1;
      far = Math.max(far, Math.abs(on(y, z) - Math.abs(x))); at.setElement(i, [s * (on(y, z) - 0.001 * names.indexOf(p.getMaterial().getName())), y, z]); normal.setElement(i, v.map((q) => (q * turned) / l));
    }
  }
  if (far * 1000 > maxMm) throw new Error(`One smooth surface for ${names} moves a point ${(far * 1000).toFixed(1)} mm.`);
  console.log(`${names}: one smooth surface, no point moved more than ${(far * 1000).toFixed(1)} mm`);
}
/** Does the triangle a, b, c look in this direction (less than about 70 degrees away)? */
const faces = ([a, b, c], d) => {
  const e = b.map((v, k) => v - a[k]), g = c.map((v, k) => v - a[k]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
  return n.reduce((sum, v, k) => sum + v * d[k], 0) > 0.35 * Math.hypot(...n) * Math.hypot(...d);
};
for (const { node, box: [lo, hi], facing } of cfg.flip ?? []) for (const prim of root.listNodes().find((n) => n.getName() === node).getMesh().listPrimitives()) {
  const at = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), index = prim.getIndices().getArray(), turned = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const t = [...index.slice(i, i + 3)];
    if (!t.every((v) => at.getElement(v, []).every((q, k) => q >= lo[k] && q <= hi[k]))) continue;
    if (facing && !faces(t.map((v) => at.getElement(v, [])), facing)) continue;
    [index[i + 1], index[i + 2]] = [t[2], t[1]];
    for (const v of t) turned.add(v);
  }
  for (const v of turned) normal.setElement(v, normal.getElement(v, []).map((q) => -q));
}
for (const { from, to, uv, box, lines, color, near = 40, full, whole, round, copy, facing } of (cfg.split ?? []).flatMap((o) => (o.both ? [o, { ...o, box: [[-o.box[1][0], ...o.box[0].slice(1)], [-o.box[0][0], ...o.box[1].slice(1)]] }] : [o]))) {
  const old = named(from);
  const hasColor = color && await colorTest(old.getBaseColorTexture(), color, near, full ? 4 : 3);
  const part = !to ? null : root.listMaterials().find((m) => m.getName() === to) ?? (to === 'paint' ? doc.createMaterial(to) : old.clone().setName(to));
  const overlay = lines && doc.createMaterial(`${to}-lines`).setBaseColorFactor(lines === 'light' ? [1, 1, 1, 1] : [0.01, 0.01, 0.01, 1]).setRoughnessFactor(lines === 'light' ? 0.3 : 0.6).setMetallicFactor(0).setAlphaMode('BLEND').setBaseColorTexture(await darkLines(old.getBaseColorTexture(), uv, lines === 'light'));
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (prim.getMaterial() !== old) continue;
    const at = prim.getAttribute(uv || color ? 'TEXCOORD_0' : 'POSITION'), index = prim.getIndices().getArray(), inside = [], outside = [];
    const [lo, hi] = color ? [[0, 0]] : uv ? [uv.slice(0, 2), uv.slice(2)] : box;
    const piece = whole && piecesInside(at, index, lo, hi), place = prim.getAttribute('POSITION');
    for (let i = 0; i < index.length; i += 3) {
      const t = [...index.slice(i, i + 3)];
      if (facing && !faces(t.map((v) => place.getElement(v, [])), facing)) { outside.push(...t); continue; }
      const middle = lo.map((_, k) => t.reduce((sum, v) => sum + at.getElement(v, [])[k] / 3, 0));
      ((piece ? piece(t[0]) : color ? hasColor(middle, t.map((v) => at.getElement(v, []))) : middle.every((v, k) => v >= lo[k] && v <= hi[k]) && (!round || Math.hypot(...[0, 1].map((k) => (2 * middle[k] - lo[k] - hi[k]) / (hi[k] - lo[k]))) <= 1)) ? inside : outside).push(...t);
    }
    if (copy) outside.push(...inside);
    if (!inside.length) continue;
    const indices = (list) => doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(list)).setBuffer(root.listBuffers()[0]);
    if (part) mesh.addPrimitive(prim.clone().setIndices(indices(inside)).setMaterial(part));
    if (overlay) mesh.addPrimitive(prim.clone().setIndices(indices(inside)).setMaterial(overlay));
    if (outside.length) prim.setIndices(indices(outside)); else prim.dispose();
  }
}
if (cfg.own) addOwnParts(doc, scene, cfg.own, (name) => root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => [p.getMaterial()?.getName()].some((n) => (name ? n === name : /^paint(-2)?$/.test(cfg.materials?.[n] ?? n)))).flatMap((p) => {
  const at = p.getAttribute('POSITION'), index = p.getIndices().getArray();
  return Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map((k) => at.getElement(index[t * 3 + k], [])));
}));
for (const [name, look] of Object.entries(cfg.looks ?? {})) {
  const m = named(name);
  m.setBaseColorFactor(ColorUtils.hexToFactor(parseInt((look.color ?? '#ffffff').slice(1), 16), [0, 0, 0, 1])).setMetallicFactor(look.metalness ?? 0).setRoughnessFactor(look.roughness ?? 0.5).setEmissiveFactor([0, 0, 0]);
  if (look.plain) {
    m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
    for (const p of root.listMeshes().flatMap((o) => o.listPrimitives()).filter((o) => o.getMaterial() === m)) {
      for (const kind of p.listSemantics()) if (/^(TEXCOORD|TANGENT)/.test(kind)) p.setAttribute(kind, null);
    }
  }
  if (look.gray) { // on a copy, because a picture can belong to more than one material
    const old = m.getBaseColorTexture();
    m.setBaseColorTexture(doc.createTexture(`${name}-gray`).setMimeType('image/png').setImage(await sharp(Buffer.from(old.getImage())).greyscale().png().toBuffer()));
  }
  if (look.hue) { // also on a copy
    const old = m.getBaseColorTexture();
    m.setBaseColorTexture(doc.createTexture(`${name}-hue`).setMimeType('image/png').setImage(await sharp(Buffer.from(old.getImage())).modulate({ hue: look.hue }).png().toBuffer()));
  }
  if (look.flat) for (const p of root.listMeshes().flatMap((o) => o.listPrimitives())) if (p.getMaterial() === m) p.setAttribute('NORMAL', null);
  if (look.clearcoat) m.setExtension('KHR_materials_clearcoat', doc.createExtension(KHRMaterialsClearcoat).createClearcoat().setClearcoatFactor(1).setClearcoatRoughnessFactor(0.03));
  m.setAlpha(look.opacity ?? 1).setAlphaMode(look.opacity ? 'BLEND' : 'OPAQUE');
  if (look.coat === false) m.setExtension('KHR_materials_clearcoat', null);
}
/** Finds the connected pieces of a part that are fully in a box. Gives a function that says if a point is in such a piece. */
function piecesInside(at, index, lo, hi) {
  const ids = new Map(), up = [], find = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
  const id = Array.from({ length: at.getCount() }, (_, i) => { const key = at.getElement(i, []).map((v) => Math.round(v * 1e4)).join(); if (!ids.has(key)) { ids.set(key, up.length); up.push(up.length); } return ids.get(key); });
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[find(id[index[i + k]])] = find(id[index[i]]);
  const outside = new Set();
  for (const i of index) if (!at.getElement(i, []).every((v, k) => v >= lo[k] && v <= hi[k])) outside.add(find(id[i]));
  return (i) => !outside.has(find(id[i]));
}
/** Says if most of a triangle has one color in the texture. */
async function colorTest(texture, color, near, least) {
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const want = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)), wrap = (v) => v - Math.floor(v);
  const same = ([u, v]) => { const i = (Math.floor(wrap(v) * info.height) * info.width + Math.floor(wrap(u) * info.width)) * info.channels; return want.every((c, k) => Math.abs(data[i + k] - c) <= near); };
  return (middle, corners) => [middle, ...corners.map((c) => c.map((v, k) => v * 0.6 + middle[k] * 0.4))].filter(same).length >= least;
}
/** Makes a texture that is black where one area of the old texture is darker than its main color (or white where it is lighter), and clear in all other places. */
async function darkLines(texture, [u0, v0, u1, v1], light) {
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const inside = (x, y) => x >= u0 * info.width && x < u1 * info.width && y >= v0 * info.height && y < v1 * info.height, count = new Array(256).fill(0);
  const each = (f) => { for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) f(x, y, (y * info.width + x)); };
  each((x, y, i) => { if (inside(x, y)) count[data[i * info.channels]]++; });
  const main = count.indexOf(Math.max(...count)), out = Buffer.alloc(info.width * info.height * 4);
  each((x, y, i) => {
    const v = data[i * info.channels];
    if (light) out.fill(255, i * 4, i * 4 + 3);
    if (inside(x, y)) out[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(light ? (255 * (v - main)) / (255 - main) : 560 * (0.96 - v / main))));
  });
  return doc.createTexture('lines').setMimeType('image/png').setImage(await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer());
}
for (const name of Object.keys(cfg.materials ?? {})) {
  if (!root.listMaterials().some((m) => m.getName() === name)) throw new Error(`car.json names a material that the model does not have: ${name}`);
}
for (const m of root.listMaterials()) {
  const to = cfg.materials?.[m.getName()];
  if (to) m.setName(to);
  m.setExtension('KHR_materials_transmission', null); // costs a full extra render pass
}
await doc.transform(dedup({ keepUniqueNames: true }), weld());
if (cfg.turnFaces) for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
  const at = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), index = prim.getIndices().getArray().slice();
  if (!normal) continue;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at.getElement(index[i + k], [])), [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
    const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const side = [0, 1, 2].reduce((sum, k) => sum + normal.getElement(index[i + k], []).reduce((t, v, j) => t + v * face[j], 0), 0);
    if (side < 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  prim.setIndices(prim.getIndices().clone().setArray(index));
}
const smooth = root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => cfg.smooth?.includes(p.getMaterial()?.getName()));
for (const prim of smooth) { prim.setAttribute('NORMAL', null); weldPrimitive(prim); }
if (cfg.crisp) makeCrisp(root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => cfg.crisp.includes(p.getMaterial()?.getName())));
/** Makes the normal of a point again if a small face at an edge turns it away from the large faces around the point. */
function makeCrisp(prims) {
  const unit = (v) => { const size = Math.hypot(...v) || 1; return v.map((q) => q / size); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const angle = (a, b) => (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI, places = new Map();
  const corners = prims.map((prim) => { // a place has all faces with this point and this normal, also those of other parts
    const at = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), index = prim.getIndices().getArray();
    return Array.from(index, (i, n) => {
      const [a, b, c] = [0, 1, 2].map((k) => at.getElement(index[n - (n % 3) + ((n + k) % 3)], [])), [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
      const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], old = unit(normal.getElement(i, []));
      const own = { i, old, face: unit(face), weight: Math.hypot(...face) * angle(unit(e), unit(f)) }, id = [...a.map((v) => Math.round(v * 2e4)), ...old.map((v) => Math.round(v * 50))].join();
      if (!places.has(id)) places.set(id, []);
      places.get(id).push(own);
      return own;
    });
  });
  for (const list of places.values()) {
    for (const own of list) {
      const sum = [0, 0, 0];
      for (const o of list) if (dot(own.face, o.face) >= 0.82) o.face.forEach((v, k) => { sum[k] += v * o.weight; });
      own.normal = own.weight ? unit(sum) : own.old;
    }
    const lean = list.reduce((sum, o) => sum + o.weight * angle(o.old, o.normal), 0) / (list.reduce((sum, o) => sum + o.weight, 0) || 1), part = Math.max(0, Math.min(1, (lean - 1) / 3));
    for (const own of list) own.normal = part ? unit(own.old.map((v, k) => v * (1 - part) + own.normal[k] * part)) : own.old;
  }
  prims.forEach((prim, n) => {
    const made = new Map(), from = [], normals = [], index = new Uint32Array(corners[n].map(({ i, normal }) => {
      if (!made.has(i)) made.set(i, []);
      const same = made.get(i).find((j) => angle(normals[j], normal) < 1);
      if (same === undefined) { made.get(i).push(from.length); from.push(i); normals.push(normal); }
      return same ?? from.length - 1;
    }));
    for (const kind of prim.listSemantics()) {
      const old = prim.getAttribute(kind), size = old.getElementSize(), array = new (old.getArray().constructor)(from.length * size);
      const all = old.clone().setArray(array);
      from.forEach((i, j) => all.setElement(j, kind === 'NORMAL' ? normals[j] : old.getElement(i, [])));
      prim.setAttribute(kind, all);
    }
    prim.setIndices(prim.getIndices().clone().setArray(index));
  });
}
for (const name of cfg.turnOut ?? []) {
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMaterial()?.getName() === name);
  const up = new Map(), find = (k) => { while (up.get(k) !== k) k = up.get(k); return k; };
  const key = (p) => p.map((v) => Math.round(v * 2e4)).join();
  const faces = prims.map((prim) => {
    const at = prim.getAttribute('POSITION'), index = prim.getIndices().getArray();
    return Array.from({ length: index.length / 3 }, (_, t) => {
      const p = [0, 1, 2].map((k) => at.getElement(index[t * 3 + k], [])), keys = p.map(key);
      for (const k of keys) if (!up.has(k)) up.set(k, k);
      for (const k of keys.slice(1)) up.set(find(k), find(keys[0]));
      const [a, b, c] = p.map(([x, y, z]) => [x, y - 0.6, z]); // from the middle of the car
      return { key: keys[0], volume: a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]) };
    });
  });
  const total = new Map();
  for (const f of faces.flat()) total.set(find(f.key), (total.get(find(f.key)) ?? 0) + f.volume);
  prims.forEach((prim, n) => {
    const index = prim.getIndices().getArray().slice(), normal = prim.getAttribute('NORMAL').clone(), turned = new Set();
    faces[n].forEach((f, t) => {
      if (total.get(find(f.key)) >= 0) return;
      for (const k of [0, 1, 2]) turned.add(index[t * 3 + k]);
      [index[t * 3 + 1], index[t * 3 + 2]] = [index[t * 3 + 2], index[t * 3 + 1]];
    });
    for (const i of turned) normal.setElement(i, normal.getElement(i, []).map((v) => -v));
    prim.setIndices(prim.getIndices().clone().setArray(index)).setAttribute('NORMAL', normal);
    console.log(`${name}: ${turned.size} points turned to the outside`);
  });
}
if (cfg.lining) {
  await MeshoptSimplifier.ready;
  const { color, reduceMm = 1, insetMm = 0 } = cfg.lining;
  const back = doc.createMaterial('lining').setBaseColorFactor(color ? ColorUtils.hexToFactor(parseInt(color.slice(1), 16), [0, 0, 0, 1]) : [0.004, 0.004, 0.004, 1]).setRoughnessFactor(1).setMetallicFactor(0);
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (prim.getMaterial()?.getName() !== 'paint') continue;
    const at = prim.getAttribute('POSITION'), lo = at.getMin([]), hi = at.getMax([]);
    const inside = at.clone(), up = prim.getAttribute('NORMAL');
    for (let i = 0; insetMm && i < at.getCount(); i++) { const n = up.getElement(i, []); inside.setElement(i, at.getElement(i, []).map((v, k) => v - (n[k] * insetMm) / 1000)); }
    const layer = doc.createPrimitive().setAttribute('POSITION', inside).setIndices(prim.getIndices().clone().setArray(prim.getIndices().getArray().slice().reverse())).setMaterial(back);
    if (color) layer.setAttribute('NORMAL', prim.getAttribute('NORMAL').clone().setArray(prim.getAttribute('NORMAL').getArray().map((v) => -v)));
    simplifyPrimitive(layer, { simplifier: MeshoptSimplifier, ratio: 0, error: reduceMm / 1000 / Math.max(...hi.map((v, i) => v - lo[i])) });
    mesh.addPrimitive(layer);
  }
}
if (cfg.reduceMm) {
  await MeshoptSimplifier.ready;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName(), own = typeof cfg.reduceMm === 'number' ? { '*': cfg.reduceMm } : cfg.reduceMm;
    const mm = own[root.listNodes().find((n) => n.getMesh() === mesh)?.getName()] ?? own[name] ?? (name === 'paint' ? 0 : own['*']);
    if (!mm || name?.startsWith('own-') || !root.listNodes().some((n) => n.getMesh() === mesh)) continue; // also skips the mesh of a part that `remove` took away
    const a = prim.getAttribute('POSITION'), lo = a.getMin([]), hi = a.getMax([]), size = Math.max(...hi.map((v, i) => v - lo[i]));
    if (name === 'paint') { // also keeps the normals, to a tenth of a degree, because the reflections show them
      const float = (o) => new Float32Array(o.getArray()), w = (mm / 1000 / size) / 0.002;
      const [less] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(prim.getIndices().getArray()), float(a), 3, float(prim.getAttribute('NORMAL')), 3, [w, w, w], null, 0, mm / 1000 / size, cfg.keepEdges ? ['LockBorder'] : []);
      prim.setIndices(prim.getIndices().clone().setArray(less));
      continue;
    }
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0, error: mm / 1000 / size });
  }
}
for (const prim of smooth) {
  const at = prim.getAttribute('POSITION'), index = prim.getIndices().getArray(), around = new Map(), faces = [], points = [], normals = [], corners = [], made = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at.getElement(index[t + k], [])), [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
    const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    faces.push({ face, size: Math.hypot(...face) || 1e-12 });
    for (const k of [0, 1, 2]) around.set(index[t + k], [...(around.get(index[t + k]) ?? []), t / 3]);
  }
  index.forEach((i, n) => {
    const own = faces[Math.floor(n / 3)], sum = [0, 0, 0];
    for (const o of around.get(i)) if (own.face.reduce((d, v, k) => d + v * faces[o].face[k], 0) >= 0.82 * own.size * faces[o].size) faces[o].face.forEach((v, k) => { sum[k] += v; });
    const size = Math.hypot(...sum) || 1, normal = sum.map((v) => v / size), id = `${i} ${normal.map((v) => v.toFixed(2))}`;
    if (!made.has(id)) { made.set(id, points.length / 3); points.push(...at.getElement(i, [])); normals.push(...normal); }
    corners.push(made.get(id));
  });
  for (const kind of prim.listSemantics()) prim.setAttribute(kind, null);
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(root.listBuffers()[0]);
  prim.setAttribute('POSITION', accessor('VEC3', new Float32Array(points))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals))).setIndices(accessor('SCALAR', new Uint32Array(corners)));
}
const texture = cfg.texture ?? 1024;
if (cfg.textures) {
  const names = new Map(root.listTextures().map((t) => [t, t.getName()])), sizes = Object.entries(cfg.textures);
  for (const t of names.keys()) { const of = t.listParents().filter((p) => p.propertyType === 'Material').map((m) => m.getName()), found = sizes.findLast(([name]) => of.some((m) => new RegExp(name).test(m))); t.setName(`size ${found?.[1] ?? texture}.`); }
  for (const size of new Set(sizes.map(([, s]) => s))) await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], pattern: new RegExp(`^size ${size}\\.`) }));
  for (const [t, name] of names) t.setName(name);
}
await doc.transform(prune(), ...(cfg.join ? [join()] : []),
  ...(cfg.cleanNormals ? [textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texture, texture], slots: /^normalTexture$/, lossless: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texture, texture], slots: /^(?!normalTexture)/ })]
    : [textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texture, texture] })]),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', ...(cfg.fine && { quantizePosition: 16, quantizeNormal: 12 }) }));
await io.write(`public/models/${slug}.glb`, doc);

b = getBounds(scene);
const tris = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((t, p) => t + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
const kb = async (f) => Math.round((await stat(f)).size / 1024);
console.log(`${slug}: ${tris} triangles, ${await kb(`${dir}/source.glb`)} KB -> ${await kb(`public/models/${slug}.glb`)} KB`);
console.log('size (m)', b.max.map((v, i) => +(v - b.min[i]).toFixed(2)), 'lowest point', +b.min[1].toFixed(3));
console.log('materials', root.listMaterials().map((m) => m.getName()).join(', '));
