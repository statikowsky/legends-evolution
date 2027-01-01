// Our own simple parts for models that have only a flat plate in the place of a lamp, or no lamp.
// prepare-car.mjs adds them with the option `own` in car.json. All numbers are meters on the finished car, and degrees.
//
//   { part: 'headlamp', at: [x, y, z], r }   a reflector, a bulb, a clear glass and a chrome ring. `at` is the middle of the edge of the glass.
//                          `size: [width, height]` with `corner` (radius) in place of `r` makes a rectangular lamp, and with `oval: true` an oval lamp.
//                          depth: how deep the reflector is. dome: how far the glass stands out. ring: width of the chrome ring, 0 for none.
//                          bulb: size of the bulb, 0 for none. glass: false for a lamp that is behind a cover.
//   { part: 'lens', at, r or size, corner, dome, color: 'red', 'orange', 'clear' or '#rrggbb', ring }   a colored glass, for a rear lamp, a turn signal or a plain badge.
//                          top: { color, share } gives the upper part a different color. share: 0.35 is 35 % of the height.
//   { part: 'ring', at, r or size, corner, ring, high }   a chrome ring only. `high` is how far it stands out.
//   { part: 'pipe', at, r, long, wall }   the end of an exhaust pipe. `at` is the middle of the open end.
//   { part: 'plate', at, size: [width, height], corner, thick }   a number plate without letters. `at` is the middle of the front.
//   { part: 'line', path: [[x, y, z], ...], from: 'back' | 'front' | 'top' | 'side', width }   a thin dark gap on the paint. The path is put
//                          on the surface of the paint, as you see it from that side.
//
//   tilt: turns the part up. turn: turns the part to the outside of the car. back: true for a part that looks to the rear of the car.
//   Each part is made on the left side and on the right side, unless x is 0 or `both` is false.
// The parts use the materials own-reflector, own-bulb, own-glass, own-chrome, own-red, own-orange, own-dark, own-pipe and own-plate. `looks` can change them.
import { ColorUtils } from '@gltf-transform/core';

const LOOKS = {
  'own-reflector': ['#d5d8da', 1, 0.14], 'own-bulb': ['#f3efe2', 0, 0.2], 'own-glass': ['#eef2f4', 0, 0.06, 0.24], 'own-chrome': ['#cdd0d2', 1, 0.17],
  'own-red': ['#a01412', 0, 0.16], 'own-orange': ['#c86a1c', 0, 0.18], 'own-dark': ['#060607', 1, 0.9], 'own-pipe': ['#a9adb0', 1, 0.3], 'own-plate': ['#d6d6d1', 0, 0.45],
};

/** The edge of a lamp: points around a circle or a rectangle with round corners. */
function edge({ r, size, corner = 0.012, oval }, steps = 64) {
  if (oval) return edge({ r: 1 }, steps).map(([x, y]) => [(x * size[0]) / 2, (y * size[1]) / 2]);
  if (r) return Array.from({ length: steps }, (_, i) => { const a = (i / steps) * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a)]; });
  const [w, h] = size.map((v) => v / 2), c = Math.min(corner, w, h), points = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) {
    for (let k = 0; k <= 8; k++) { const a = ((from + (k / 8) * 90) * Math.PI) / 180; points.push([sx * (w - c) + c * Math.cos(a), sy * (h - c) + c * Math.sin(a)]); }
  }
  // More points on the straight sides, so that a curved glass stays round.
  return points.flatMap((p, i) => { const q = points[(i + 1) % points.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.012)); return Array.from({ length: n }, (_, k) => p.map((v, j) => v + ((q[j] - v) * k) / n)); });
}
/** A surface from a list of closed lines with the same number of points. The normals are round. */
function surface(lines, flip = false) {
  const n = lines[0].length, pos = lines.flat(), idx = [];
  for (let a = 0; a + 1 < lines.length; a++) for (let i = 0; i < n; i++) {
    const [p, q, r, s] = [a * n + i, a * n + ((i + 1) % n), (a + 1) * n + i, (a + 1) * n + ((i + 1) % n)];
    idx.push(...(flip ? [p, q, r, q, s, r] : [p, r, q, q, r, s]));
  }
  return { pos, idx };
}
/** A dome or a bowl inside an edge. `high` is the place of the middle: positive for a glass, negative for a reflector. */
function dome(line, high, rings = 10, z0 = 0) {
  const [a, b] = [0, 1].map((k) => Math.max(...line.map((p) => p[k]))), round = line.every(([x, y]) => Math.abs(Math.hypot(x / a, y / b) - 1) < 1e-3);
  const z = (x, y) => z0 + high * (round ? 1 - (x / a) ** 2 - (y / b) ** 2 : (1 - (x / a) ** 2) * (1 - (y / b) ** 2));
  return surface(Array.from({ length: rings + 1 }, (_, k) => line.map(([x, y]) => { const t = Math.max(k / rings, 1e-4); return [x * t, y * t, z(x * t, y * t)]; })));
}
/** The same dome, cut in level bands. The list has the lowest and the highest line of each band, from -1 (bottom) to 1 (top). */
function bands(o, high, cuts) {
  const [a, b] = o.r ? [o.r, o.r] : o.size.map((v) => v / 2), c = o.r ?? Math.min(o.corner ?? 0.012, a, b);
  const half = (y) => o.oval ? a * Math.sqrt(Math.max(0, 1 - (y / b) ** 2)) : a - c + Math.sqrt(Math.max(0, c * c - Math.max(0, Math.abs(y) - (b - c)) ** 2));
  const z = (x, y) => high * (o.r || o.oval ? 1 - (x / a) ** 2 - (y / b) ** 2 : (1 - (x / a) ** 2) * (1 - (y / b) ** 2));
  return cuts.map(([from, to]) => {
    const rows = 14, steps = 16, pos = [], idx = [];
    for (let k = 0; k <= rows; k++) for (let i = 0; i <= steps; i++) { const y = b * Math.sin((Math.PI / 2) * (from + ((to - from) * k) / rows)), x = half(y) * Math.sin((Math.PI / 2) * ((2 * i) / steps - 1)); pos.push([x, y, z(x, y)]); }
    for (let k = 0; k < rows; k++) for (let i = 0; i < steps; i++) { const p = k * (steps + 1) + i, q = p + steps + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    return { pos, idx };
  });
}
/** A tube with a half-round section on an edge. */
function tube(line, wide, high = wide * 0.9, steps = 8) {
  const n = line.length, out = line.map((p, i) => { const q = line[(i + 1) % n], o = line[(i + n - 1) % n], d = [q[1] - o[1], o[0] - q[0]], l = Math.hypot(...d); return d.map((v) => v / l); });
  return surface(Array.from({ length: steps + 1 }, (_, k) => { const a = Math.PI * (1 - k / steps); return line.map(([x, y], i) => { const s = (wide / 2) * (1 + Math.cos(a)); return [x + out[i][0] * s, y + out[i][1] * s, high * Math.sin(a) - high * 0.15]; }); }));
}
/** A narrow band on the paint. Each point of the path moves along one axis until it meets the surface that you see from that side. */
function strip({ path, from = 'back', width = 0.004 }, paint) {
  const axis = from === 'top' ? 1 : from === 'side' ? 0 : 2, sign = from === 'back' ? -1 : 1, [i, j] = [0, 1, 2].filter((k) => k !== axis), pos = [], idx = [];
  const points = path.slice(1).flatMap((q, k) => { const p = path[k], n = Math.max(1, Math.round(Math.hypot(...q.map((v, a) => v - p[a])) / 0.008)); return Array.from({ length: n }, (_, m) => p.map((v, a) => v + ((q[a] - v) * m) / n)); }).concat([path.at(-1)]);
  const box = [i, j].map((k) => [Math.min(...points.map((p) => p[k])) - 0.02, Math.max(...points.map((p) => p[k])) + 0.02]);
  const near = paint.filter((t) => [i, j].every((k, n) => t.some((p) => p[k] > box[n][0]) && t.some((p) => p[k] < box[n][1])));
  const drop = (u, v) => {
    let best;
    for (const [a, b, c] of near) {
      const d = (b[i] - a[i]) * (c[j] - a[j]) - (c[i] - a[i]) * (b[j] - a[j]);
      if (Math.abs(d) < 1e-12) continue;
      const p = ((u - a[i]) * (c[j] - a[j]) - (c[i] - a[i]) * (v - a[j])) / d, q = ((b[i] - a[i]) * (v - a[j]) - (u - a[i]) * (b[j] - a[j])) / d;
      if (p < 0 || q < 0 || p + q > 1) continue;
      const w = a[axis] + p * (b[axis] - a[axis]) + q * (c[axis] - a[axis]);
      if (best === undefined || w * sign > best * sign) best = w;
    }
    if (best === undefined) throw new Error(`A line of car.json leaves the paint at ${u.toFixed(3)}, ${v.toFixed(3)}.`);
    const at = []; at[i] = u; at[j] = v; at[axis] = best + sign * 0.0006;
    return at;
  };
  const lanes = Math.max(1, Math.round(width / 0.005)), row = lanes + 1; // a wide band follows a curved paint
  points.forEach((p, n) => {
    const [a, b] = [points[Math.max(0, n - 1)], points[Math.min(points.length - 1, n + 1)]], d = [b[i] - a[i], b[j] - a[j]], l = Math.hypot(...d) || 1;
    for (let k = 0; k <= lanes; k++) { const s = (k / lanes - 0.5) * width; pos.push(drop(p[i] - (s * d[1]) / l, p[j] + (s * d[0]) / l)); }
    if (n) for (let k = 0; k < lanes; k++) { const [q, r] = [(n - 1) * row + k, n * row + k]; idx.push(q, q + 1, r, r, q + 1, r + 1); }
  });
  const [e, f] = [1, 2].map((n) => pos[idx[n]].map((v, k) => v - pos[idx[0]][k])); // the band must face the same way as the paint
  if ((e[i] * f[j] - e[j] * f[i]) * (axis === 1 ? -1 : 1) * sign < 0) idx.reverse();
  return { pos, idx };
}
const SHAPES = {
  headlamp(o) {
    const line = edge(o), small = o.r ?? Math.min(...o.size) / 2, { depth = small * 0.55, ring = small * 0.1, bulb = small * 0.13, glass = true } = o;
    return [
      ['own-reflector', dome(line, -depth)],
      ...(bulb ? [['own-bulb', dome(edge({ r: bulb }, 20), bulb * 1.6, 6, -depth * 0.8)]] : []),
      ...(glass ? [['own-glass', dome(line, o.dome ?? small * 0.16)]] : []),
      ...(ring ? [['own-chrome', tube(line, ring, o.high)]] : []),
    ];
  },
  lens(o) {
    const line = edge(o), small = o.r ?? Math.min(...o.size) / 2, { ring = 0, color = 'red' } = o;
    const high = o.dome ?? small * 0.25, name = (c) => (c === 'clear' ? 'own-glass' : `own-${c}`), cut = o.top && (Math.asin(1 - 2 * o.top.share) * 2) / Math.PI;
    const glass = o.top ? bands(o, high, [[-1, cut], [cut, 1]]).map((shape, i) => [name(i ? o.top.color : color), shape]) : [[name(color), dome(line, high)]];
    return [...glass, ...(ring ? [['own-chrome', tube(line, ring, o.high)]] : [])];
  },
  ring: (o) => [['own-chrome', tube(edge(o), o.ring ?? 0.008, o.high)]],
  pipe({ r, long = 0.2, wall = 0.004 }) {
    const at = (radius, z) => edge({ r: radius }, 32).map(([x, y]) => [x, y, z]);
    return [['own-pipe', surface([at(r, -long), at(r, -wall / 2), at(r - wall / 2, 0), at(r - wall, -wall / 2), at(r - wall, -long * 0.4)], true)], ['own-dark', dome(edge({ r: r - wall }, 32), 0, 2, -long * 0.4)]];
  },
  plate(o) {
    const line = edge({ corner: 0.01, ...o }), thick = o.thick ?? 0.005, at = (k, z) => line.map(([x, y]) => [x * k, y * k, z]);
    return [['own-plate', surface([at(1, -thick), at(1, -0.001), at(0.995, 0), at(1e-4, 0)], true)]];
  },
};

/** Adds the parts to the car. `paint` gives the triangles of the paint, for the lines on it. */
export function addOwnParts(doc, scene, parts, paint) {
  const root = doc.getRoot(), buffer = root.listBuffers()[0], accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const material = (name) => {
    const old = root.listMaterials().find((m) => m.getName() === name);
    if (old) return old;
    const [color, metalness, roughness, opacity = 1] = LOOKS[name] ?? [name.slice(4), 0, 0.2]; // own-#rrggbb
    return doc.createMaterial(name).setBaseColorFactor(ColorUtils.hexToFactor(parseInt(color.slice(1), 16), [0, 0, 0, 1])).setAlpha(opacity).setAlphaMode(opacity < 1 ? 'BLEND' : 'OPAQUE').setMetallicFactor(metalness).setRoughnessFactor(roughness);
  };
  const add = (name, { pos, idx }, place, mirrored, turned = mirrored) => {
    const points = pos.map((p) => { const q = place(p); return mirrored ? [-q[0], q[1], q[2]] : q; }), index = idx.slice(), normals = points.map(() => [0, 0, 0]);
    if (turned) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    for (let i = 0; i < index.length; i += 3) {
      const t = index.slice(i, i + 3), [a, b, c] = t.map((v) => points[v]), [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
      const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (const v of t) face.forEach((q, k) => { normals[v][k] += q; });
    }
    const prim = doc.createPrimitive().setMaterial(material(name)).setIndices(accessor('SCALAR', new Uint32Array(index)))
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(points.flat()))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals.flatMap((n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }))));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  };
  for (const o of parts) {
    const sides = (o.both ?? true) && (o.at ? o.at[0] !== 0 : o.path.some((p) => p[0] !== 0)) ? [false, true] : [false];
    if (o.part === 'line') { for (const mirrored of sides) add('own-dark', strip(o, paint()), (p) => p, mirrored); continue; }
    if (!SHAPES[o.part]) throw new Error(`car.json asks for an own part that does not exist: ${o.part}`);
    const [tilt, turn] = [o.tilt ?? 0, (o.turn ?? 0)].map((v) => (v * Math.PI) / 180);
    const place = ([x, y, z]) => {
      const [y1, z1] = [y * Math.cos(tilt) + z * Math.sin(tilt), z * Math.cos(tilt) - y * Math.sin(tilt)], [x2, z2] = [x * Math.cos(turn) + z1 * Math.sin(turn), z1 * Math.cos(turn) - x * Math.sin(turn)];
      return [o.at[0] + x2, o.at[1] + y1, o.at[2] + (o.back ? -z2 : z2)];
    };
    for (const [name, shape] of SHAPES[o.part](o)) for (const mirrored of sides) add(name, shape, place, mirrored, mirrored !== Boolean(o.back));
  }
}
