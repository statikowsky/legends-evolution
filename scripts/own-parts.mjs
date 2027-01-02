// Our own simple parts for models that have only a flat plate in the place of a lamp, or no lamp.
// prepare-car.mjs adds them with the option `own` in car.json. All numbers are meters on the finished car, and degrees.
//
//   { part: 'headlamp', at: [x, y, z], r }   a reflector, a bulb, a clear glass and a chrome ring. `at` is the middle of the edge of the glass.
//                          `size: [width, height]` with `corner` (radius) in place of `r` makes a rectangular lamp, and with `oval: true` an oval lamp.
//                          depth: how deep the reflector is. dome: how far the glass stands out. ring: width of the chrome ring, 0 for none.
//                          bulb: size of the bulb, 0 for none. glass: false for a lamp that is behind a cover. shell: 'black' or 'chrome' for a lamp that stands free, such as a fog lamp.
//                          flutes: the distance of the vertical lines that the glass of many lamps has, for example 0.01. They are in the reflector.
//   { part: 'lens', at, r or size, corner, dome, color: 'red', 'orange', 'clear' or '#rrggbb', ring }   a colored glass, for a rear lamp, a turn signal or a plain badge.
//                          top: { color, share } gives the upper part a different color. share: 0.35 is 35 % of the height.
//   { part: 'ring', at, r or size, corner, ring, high, color }   a ring only, in chrome or in a color: 'black'. `high` is how far it stands out.
//   { part: 'pipe', at, r, long, wall }   the end of an exhaust pipe. `at` is the middle of the open end.
//   { part: 'plate', at, size: [width, height], corner, thick }   a number plate without letters. `at` is the middle of the front.
//   { part: 'tire', at, r, rim, width, tread: 'zigzag', 'ribs', 'blocks' or 'lugs' (off-road), grooves, square, deep }   a tire with a tread. `at` is the middle of the wheel, `r` the
//                          outer radius, `rim` the radius of the wheel. `square` is the share of the width that touches the road: 0.86. `deep` is the depth of the tread: 0.004 for a
//                          modern car. Remove the old tire with `split`.
//   { part: 'wheel', at, profile: [[out, radius], ...], color }   a steel wheel: a line from the edge to the middle, turned around the axis. `out` is the distance to
//                          the outside from `at`. `windows: { count, radius: [from, to], share, start }` leaves openings in the wheel: `share` is the part of the circle that is
//                          open, and `start` is the angle of the middle of the first one, from the top to the front. Put a dark wheel behind them. With `turn: 90` and `both: false`, a tire and a wheel are a spare wheel that looks to the rear.
//                          `windows: { count, radius: [from, to], spoke, round, wall, start }` makes spokes that have the same width everywhere, in meters. `round` is the radius of the
//                          corners of the openings, and `wall` is the thickness of the metal at their edges.
//                          `ribs: [{ count, radius: [from, to], width, high, start, shift }]` adds raised ribs from the middle to the edge. `shift` moves each rib to its side,
//                          for a pair on one spoke. `studs: { count, radius, r, high, start, color }` adds a circle of round bolts.
//   { part: 'arch', at, r, width, from: 0, to: 180 }   a black inner side for a wheel arch that is open to the room. `at` is the middle of the wheel in the plane of the
//                          fender, `r` is a little larger than the opening, `width` goes to the inside (negative for the
//                          right side, if `both` is false). `from` and `to` are angles: 0 is the front, 90 is the top. `edge` is a list of distances from `from` to
//                          `to`: how far the edge goes to the outside there, if the fender is curved.
//   { part: 'mirror', at, r, high, out, long }   a round chrome mirror on a door. `at` is its foot. `high` and `out`: the place of its middle from there.
//   { part: 'wiper', at: [x, y], blade: [[x, y], [x, y]], on: 'Glass', color: 'chrome' or 'dark' }   a wiper on the windshield, seen from the front.
//                          `at` is the axis. `on` is the name of the glass in the file, and each point is put on its surface.
//   { part: 'turned', at, profile: [[r, z], ...], color }   a round part, such as a hubcap. The profile goes from the edge to the middle: the radius, and how far it stands out.
//                          `turn: 90` puts it on a wheel. color: 'chrome' (the default), 'dark' or '#rrggbb'.
//   { part: 'sport-tire', at, r, width, rim, blocks, slant, color }   a wide tire for a sports car: four grooves around it and cuts across it. Use `turn: 90`. `at` is the middle of the tire,
//                          r: the outer radius. rim: the radius of the hole. blocks: number of cuts. slant: how much the cuts lean, 0 for straight ones.
//   { part: 'block', at, size: [width, height, length], soft, color }   a soft block, for a seat, a dashboard or a mirror. soft: 0.1 has sharp edges, 1 is an egg.
//   { part: 'rod', at, path: [[x, y, z], ...], r, color }   a round rod along a path, for a wiper or an arm. The path starts at `at`. `r` can be one radius or a list.
//   { part: 'line', path: [[x, y, z], ...], from: 'back' | 'front' | 'top' | 'side', width }   a thin dark gap on the paint. The path is put
//                          on the surface of the paint, as you see it from that side. `on` is the name of a second material under it, for example a stripe.
//                          `color` as in a lens makes a narrow lamp, such as a third brake lamp. `below` is a height (m): the line goes under the paint above it, such as a wing.
//   { part: 'patch', from: 'back' | 'front' | 'side', box: [[from, to], [from, to]], on }   closes a dent in a surface, for example the place of a badge. `on` is the name
//                          of the material in the file. `box` is a little larger than the dent, and has x and y, or y and z for `side`. `side` makes both sides of the car.
//   { part: 'cover', path: [[x, y], ...], high, rim }   a clear cover over a dent in the paint, such as the housing of a headlamp. `path` is its closed edge, seen from
//                          the front: each point is put on the paint. `high` is how far the middle stands out, `rim` the width of its dark edge.
//   { part: 'skin', from: 'front' | 'back', box: [[x, x], [y, y]], on, deep, flutes, wave, color }   a second layer behind (or, with a negative `deep`, in front of) a part, with the
//                          same curves: the reflector behind a clear headlamp glass, or the red and the clear part of a rear lamp. `box` cuts it along straight lines, and its third pair [z, z] selects the triangles. `flutes` is
//                          the distance of its vertical waves and `wave` is their height, as in the glass of older lamps.
//   { part: 'net', from: 'front' | 'back', box: [[x, x], [y, y]], on, pitch: [x, y], width, color }   thin lines in front of a grille that is a flat plate.
//
//   tilt: turns the part up. turn: turns the part to the outside of the car. back: true for a part that looks to the rear of the car.
//   Each part is made on the left side and on the right side, unless x is 0 or `both` is false. `only: 'right'` makes only the one on the right.
// The parts use the materials own-reflector, own-bulb, own-glass, own-chrome, own-red, own-orange, own-dark, own-pipe, own-plate, own-rubber and own-black. `looks` can change them.
import { ColorUtils } from '@gltf-transform/core';

const LOOKS = {
  'own-reflector': ['#d5d8da', 1, 0.14], 'own-bulb': ['#f3efe2', 0, 0.2], 'own-glass': ['#eef2f4', 0, 0.06, 0.24], 'own-chrome': ['#cdd0d2', 1, 0.17],
  'own-red': ['#a01412', 0, 0.16], 'own-orange': ['#c86a1c', 0, 0.18], 'own-dark': ['#060607', 1, 0.9], 'own-pipe': ['#a9adb0', 1, 0.3], 'own-plate': ['#d6d6d1', 0, 0.45],
  'own-cover': ['#eef2f4', 0, 0.04, 0.2], 'own-rubber': ['#1a1a1b', 0, 0.85], 'own-black': ['#121213', 0, 0.5],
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
/** The other side of a surface. */
const inside = ({ pos, idx }) => ({ pos, idx: idx.toReversed() });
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
/** A bowl with vertical waves. */
function fluted(o, high, pitch) {
  const [a, b] = o.r ? [o.r, o.r] : o.size.map((v) => v / 2), c = o.r ?? Math.min(o.corner ?? 0.012, a, b), rows = 24, steps = Math.round((2 * a) / pitch) * 6, pos = [], idx = [];
  const half = (y) => (o.oval ? a * Math.sqrt(Math.max(0, 1 - (y / b) ** 2)) : a - c + Math.sqrt(Math.max(0, c * c - Math.max(0, Math.abs(y) - (b - c)) ** 2)));
  for (let k = 0; k <= rows; k++) for (let i = 0; i <= steps; i++) {
    const y = b * Math.sin(Math.PI * (k / rows - 0.5)), x = Math.max(half(y), 1e-4) * ((2 * i) / steps - 1), deep = o.r || o.oval ? 1 - (x / a) ** 2 - (y / b) ** 2 : (1 - (x / a) ** 2) * (1 - (y / b) ** 2);
    pos.push([x, y, high * deep + pitch * 0.05 * Math.min(1, deep * 5) * (Math.cos((2 * Math.PI * x) / pitch) - 1)]);
  }
  for (let k = 0; k < rows; k++) for (let i = 0; i < steps; i++) { const p = k * (steps + 1) + i, q = p + steps + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  return { pos, idx };
}
/** A tube with a half-round section on an edge. */
function tube(line, wide, high = wide * 0.9, steps = 8) {
  const n = line.length, out = line.map((p, i) => { const q = line[(i + 1) % n], o = line[(i + n - 1) % n], d = [q[1] - o[1], o[0] - q[0]], l = Math.hypot(...d); return d.map((v) => v / l); });
  return surface(Array.from({ length: steps + 1 }, (_, k) => { const a = Math.PI * (1 - k / steps); return line.map(([x, y], i) => { const s = (wide / 2) * (1 + Math.cos(a)); return [x + out[i][0] * s, y + out[i][1] * s, high * Math.sin(a) - high * 0.15]; }); }));
}
/** A profile of points [place on the axis, radius], turned around the X axis. `shift` and `deeper` change a point at one angle, and `angle` gives the angles. `sharp` keeps its hard edges. */
function lathe(profile, steps = 72, { shift, deeper, angle = (a) => a / steps } = {}) {
  const n = profile.length, pos = [], idx = [];
  for (let a = 0; a < steps; a++) {
    const t = angle(a) * 2 * Math.PI, b = (a + 1) % steps;
    profile.forEach(([x, r], k) => { const q = r + (deeper?.(a, k) ?? 0); pos.push([x + (shift?.(a, k) ?? 0), q * Math.cos(t), q * Math.sin(t)]); });
    for (let k = 0; k + 1 < n; k++) idx.push(a * n + k, b * n + k + 1, a * n + k + 1, a * n + k, b * n + k, b * n + k + 1);
  }
  return { pos, idx, sharp: true };
}
/** A wheel with openings between its spokes. */
function opened(profile, { count, radius: [near, far], share, start = 0 }, steps = 360) {
  const { pos, idx } = lathe(profile, steps), n = profile.length, left = [];
  for (let i = 0; i < idx.length; i += 6) {
    const a = Math.floor(idx[i] / n), k = idx[i] % n, r = (profile[k][1] + profile[k + 1][1]) / 2, turn = ((((a + 0.5) / steps - start / 360) * count) % 1 + 1.5) % 1;
    if (r < near || r > far || Math.abs(turn - 0.5) > share / 2) left.push(...idx.slice(i, i + 6));
  }
  return { pos, idx: left, sharp: true };
}
/** A wheel with spokes of the same width everywhere. The openings have round corners and a wall. */
function spoked(profile, { count, radius: [near, far], spoke, round = 0.01, wall = 0.01, start = 0 }, steps = 48) {
  const inside = (r) => r > near - 1e-9 && r < far + 1e-9, rings = [], half = Math.PI / count;
  profile.forEach(([x, r], k) => { // more rings where the openings are, and one at each end of them
    rings.push([x, r]);
    const [x2, r2] = profile[k + 1] ?? [x, r], stops = Array.from({ length: 41 }, (_, i) => near + ((far - near) * i) / 40).filter((q) => (q - r) * (q - r2) < -1e-12);
    const slope = (i) => { const [u, v] = [profile[Math.max(0, i - 1)], profile[Math.min(profile.length - 1, i + 1)]]; return (v[0] - u[0]) / (v[1] - u[1] || 1e-9); }, size = r2 - r;
    for (const q of r2 < r ? stops.reverse() : stops) { // on a soft curve, or the metal shows a step at each point of the profile
      const t = (q - r) / size;
      rings.push([(2 * t ** 3 - 3 * t ** 2 + 1) * x + (t ** 3 - 2 * t ** 2 + t) * size * slope(k) + (3 * t ** 2 - 2 * t ** 3) * x2 + (t ** 3 - t ** 2) * size * slope(k + 1), q]);
    }
  });
  const open = ([, r]) => { // half of the angle of an opening at this radius
    if (!inside(r)) return 0;
    const d = Math.max(0, round - Math.min(r - near, far - r)), w = r * (half - Math.asin(Math.min(1, spoke / 2 / r))) - (round - Math.sqrt(round ** 2 - d ** 2));
    return Math.max(0, w / r);
  };
  const pos = [], idx = [], ids = new Map(), n = rings.length, put = (p, more = '') => { const key = p.map((v) => v.toFixed(6)).join() + more; if (!ids.has(key)) { ids.set(key, pos.length); pos.push(p); } return ids.get(key); };
  const at = ([x, r], t, back = 0) => [x - back, r * Math.cos(t), r * Math.sin(t)];
  for (let s = 0; s < count; s++) {
    const from = (start * Math.PI) / 180 + s * 2 * half, angle = (k, j, h = open(rings[k])) => from + h + ((2 * half - 2 * h) * j) / steps;
    for (let k = 0; k + 1 < n; k++) {
      const h = [open(rings[k]), open(rings[k + 1])], solid = !(inside(rings[k][1]) && inside(rings[k + 1][1])), v = (o, j) => put(at(rings[k + o], angle(k + o, j, solid ? 0 : h[o])), solid ? '' : 'spoke');
      for (let j = 0; j < steps; j++) idx.push(v(0, j), v(1, j + 1), v(1, j), v(0, j), v(0, j + 1), v(1, j + 1));
      if (solid || !(h[0] + h[1])) continue;
      for (const [j, turn] of [[0, 1], [steps, -1]]) { // the two sides of a spoke
        const q = [at(rings[k], angle(k, j, h[0])), at(rings[k + 1], angle(k + 1, j, h[1])), at(rings[k + 1], angle(k + 1, j, h[1]), wall), at(rings[k], angle(k, j, h[0]), wall)].map((o) => put(o, `side${turn}`));
        idx.push(...(turn > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
      }
    }
    for (const ring of rings.filter(([, r]) => Math.abs(r - near) < 1e-9 || Math.abs(r - far) < 1e-9)) { // the flat ends of an opening
      const h = open(ring), out = Math.abs(ring[1] - near) < 1e-9;
      for (let j = 0; j < 24; j++) {
        const t = [j, j + 1].map((i) => from - h + (2 * h * i) / 24), q = [at(ring, t[0]), at(ring, t[1]), at(ring, t[1], wall), at(ring, t[0], wall)].map((o) => put(o, 'end'));
        idx.push(...(out ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]]));
      }
    }
  }
  return { pos, idx, sharp: true };
}
/** How far out a profile is at this radius. */
const outAt = (profile, r) => { for (let k = profile.length - 1; k > 0; k--) { const [[x, a], [y, b]] = [profile[k], profile[k - 1]]; if ((r - a) * (r - b) <= 0 && a !== b) return x + ((y - x) * (r - a)) / (b - a); } return profile[0][0]; };
/** Raised ribs on a wheel. Their ends and sides go down into the metal. */
function ribs(profile, { count, radius: [near, far], width, high, start = 0, shift = 0 }, along = 20, across = 10) {
  const pos = [], idx = [], n = across + 1;
  for (let c = 0; c < count; c++) {
    const t = ((start / 360 + c / count) * 2 * Math.PI), first = pos.length;
    for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
      const r = near + ((far - near) * i) / along, u = (2 * j) / across - 1, end = Math.min(1, (Math.min(i, along - i) / along) * 5), rise = high * Math.sin((end * Math.PI) / 2) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)), side = shift + (u * width) / 2;
      pos.push([outAt(profile, r) - 0.002 + rise + 0.002 * Math.min(1, rise / 0.002), r * Math.cos(t) - side * Math.sin(t), r * Math.sin(t) + side * Math.cos(t)]);
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) { const q = first + i * n + j; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
  }
  return { pos, idx, sharp: true };
}
/** A circle of round bolts on a wheel. */
function studs(profile, { count, radius, r, high, start = 0 }) {
  const one = lathe([[0, r], [high * 0.55, r * 0.95], [high * 0.9, r * 0.6], [high, 1e-4]], 16);
  return { ...merge(...Array.from({ length: count }, (_, c) => { const t = (start / 360 + c / count) * 2 * Math.PI; return { pos: one.pos.map(([x, y, z]) => [x + outAt(profile, radius), y + radius * Math.cos(t), z + radius * Math.sin(t)]), idx: one.idx }; })), sharp: true };
}
/** The inner side of a wheel arch: a part of a drum around the wheel, with a wall at its inner end. */
function arch({ r, width, from = 0, to = 180, edge = [0, 0] }, steps = 48) {
  const out = (k) => { const q = (k / steps) * (edge.length - 1), i = Math.min(Math.floor(q), edge.length - 2); return Math.sign(width) * (edge[i] + (edge[i + 1] - edge[i]) * (q - i)); };
  const line = Array.from({ length: steps + 1 }, (_, k) => ((from + ((to - from) * k) / steps) * Math.PI) / 180).map((a) => [Math.sin(a) * r, Math.cos(a) * r]);
  const n = line.length, pos = [...line.map((p, k) => [out(k), ...p]), ...line.map((p) => [-width, ...p])], idx = [];
  for (let k = 0; k + 1 < n; k++) idx.push(k, k + 1, n + k, k + 1, n + k + 1, n + k);
  for (let k = 1; k + 1 < n; k++) idx.push(n, n + k, n + k + 1);
  return { pos, idx: width < 0 ? idx : idx.reverse(), sharp: true };
}
/** An off-road tire: three rows of blocks with wide gaps. The blocks of the middle row are between the blocks of the other two. */
function lugs({ r, rim, width: w, square = 0.9, crown = 0.008, deep = 0.011, pitch = 0.052 }) {
  const h = r - rim, half = (w * square) / 2, n = Math.round((2 * Math.PI * r) / pitch), cuts = [0, 0.05, 0.36, 0.41, 0.5, 0.55, 0.86, 0.91];
  const wall = (s) => [[0.36, -0.006 / h], [0.4, 0.004 / h], [0.455, 0.14], [0.49, 0.3], [0.5, 0.5], [0.495, 0.68], [0.482, 0.8], [0.478, 0.82], [(square / 2) * 1.03, 0.955]].map(([x, y]) => [s * w * x, rim + h * y]);
  const row = [[-1, 0], [-0.42, 0], [-0.39, 1], [-0.31, 1], [-0.28, 0], [0.28, 0], [0.31, 1], [0.39, 1], [0.42, 0], [1, 0]], line = [...wall(-1), ...row.map(([x]) => [x * half, r - crown * x ** 2]), ...wall(1).reverse()];
  const gap = (k) => { if (k >= 11 && k <= 16) return row[k - 9][1] || k === 11 || k === 16 ? 9 : 4; return k >= 7 && k <= 20 ? 0 : -1; }; // 0: outer rows, 4: middle row, 9: always deep
  return lathe(line, n * 8, {
    angle: (a) => (Math.floor(a / 8) + cuts[a % 8]) / n,
    shift: (a, k) => (k >= 10 && k <= 17 ? w * 0.018 * (a % 8 < 4 ? 1 : -1) : 0),
    deeper: (a, k) => { const g = gap(k), q = a % 8; return g === 9 ? -deep : g >= 0 && (q === g + 1 || q === g + 2) ? -deep * (k === 7 || k === 20 ? 0.3 : 1) : 0; },
  });
}
/** A tire around the X axis: two walls, straight or zigzag grooves, and small cuts in the shoulders. */
function tire({ r, rim, width: w, tread = 'zigzag', grooves = 4, square = 0.86, crown = 0.008, steps = 240, deep = 0.007 }) {
  const h = r - rim, half = (w * square) / 2, g = w * 0.022, d = Math.min(deep, h * 0.08), top = (x) => r - crown * (x / half) ** 2, zigzag = new Set();
  const wall = (s) => [[0.36, -0.006 / h], [0.4, 0.004 / h], [0.455, 0.14], [0.49, 0.3], [0.5, 0.5], [0.492, 0.68], [0.47, 0.84], [(square / 2) * 1.04, 0.945]].map(([x, y]) => [s * w * x, rim + h * y]);
  const line = [...wall(-1), [-half, top(-half)]];
  for (let i = 1; i <= grooves; i++) for (const [dx, dy] of [[-g, 0], [-g * 0.7, -d], [g * 0.7, -d], [g, 0]]) { const c = -half + (i * 2 * half) / (grooves + 1); zigzag.add(line.length); line.push([c + dx, top(c + dx) + dy]); }
  line.push([half, top(half)], ...wall(1).reverse());
  const cut = new Set(tread === 'ribs' ? [] : [7, 8, line.length - 8, line.length - 9]), wave = (a) => Math.abs(((a / 4) % 1) * 2 - 1) * 2 - 1;
  return lathe(line, steps, { shift: (a, k) => (tread === 'zigzag' && zigzag.has(k) ? w * 0.02 * wave(a) : 0), deeper: (a, k) => (cut.has(k) && a % 3 === 0 ? -d * 0.45 : 0) });
}
/** A round bar from a to b. */
function bar(a, b, r, r2 = r, steps = 8) {
  const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), w = d.map((v) => v / l), cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const u0 = cross(w, Math.abs(w[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]), u = u0.map((v) => v / Math.hypot(...u0)), v = cross(w, u), pos = [], idx = [];
  for (const [e, q] of [[a, 0], [a, r], [b, r2], [b, 0]]) for (let i = 0; i < steps; i++) { const t = (i / steps) * 2 * Math.PI; pos.push(e.map((x, k) => x + Math.max(q, 1e-5) * (Math.cos(t) * u[k] + Math.sin(t) * v[k]))); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < steps; i++) { const j = (i + 1) % steps; idx.push(k * steps + i, k * steps + j, (k + 1) * steps + j, k * steps + i, (k + 1) * steps + j, (k + 1) * steps + i); }
  return { pos, idx, sharp: true };
}
const merge = (...shapes) => ({ pos: shapes.flatMap((o) => o.pos), idx: shapes.flatMap((o, n) => { const from = shapes.slice(0, n).reduce((t, q) => t + q.pos.length, 0); return o.idx.map((i) => i + from); }), sharp: true });
/** A wiper that lies on the glass. The glass is a list of triangles. */
function wiper({ at, blade: [from, to], r = 0.0035 }, glass) {
  const put = ([x, y], high) => {
    let best;
    for (const [a, b, c] of glass) {
      const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(d) < 1e-12) continue;
      const p = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, q = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
      if (p < 0 || q < 0 || p + q > 1) continue;
      const z = a[2] + p * (b[2] - a[2]) + q * (c[2] - a[2]), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      if (!best || z > best.z) best = { z, n: n.map((v) => (v * Math.sign(n[2])) / Math.hypot(...n)) };
    }
    if (!best) throw new Error(`A wiper of car.json leaves the glass at ${x}, ${y}.`);
    return [x, y, best.z].map((v, k) => v + best.n[k] * high);
  };
  const on = (f) => from.map((v, k) => v + (to[k] - v) * f), n = 12, pieces = [];
  for (let i = 0; i < n; i++) pieces.push(bar(put(on(i / n), 0.003), put(on((i + 1) / n), 0.003), r * 0.9, r * 0.9, 6));
  const frame = [0.08, 0.3, 0.5, 0.7, 0.92].map((f, i) => put(on(f), [0.005, 0.012, 0.014, 0.012, 0.005][i])), foot = put(at, 0.012);
  const arm = [...frame.slice(1).map((p, i) => bar(frame[i], p, r * 0.85)), bar(foot, frame[2], r * 1.5, r), bar(put(at, -0.004), put(at, 0.015), r * 2.3, r * 1.9, 20)];
  return [merge(...pieces), merge(...arm)];
}
/** A second layer behind a part, with the same curves. It is cut along the lines of a box and, for the waves of a lamp glass, along many vertical lines. */
function skin({ from, box: [[x0, x1], [y0, y1], [z0, z1] = [-9, 9]], deep = 0.01, flutes, wave = 0.0015 }, triangles) {
  const sign = from === 'back' ? -1 : 1, ids = new Map(), sums = [], id = (p) => { const key = p.map((v) => Math.round(v * 2e4)).join(); if (!ids.has(key)) { ids.set(key, sums.length); sums.push([0, 0, 0]); } return ids.get(key); };
  const seen = triangles.map((t) => { const [e, f] = [t[1], t[2]].map((p) => p.map((v, k) => v - t[0][k])), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; return { t, n, l: Math.hypot(...n) }; })
    .filter(({ t, n, l }) => l > 1e-10 && ((n[2] * sign) / l > 0.02 || (n[0] / l > 0.5 && (n[2] * sign) / l > -0.5)) && t.every((p) => p[2] > z0 && p[2] < z1) && Math.max(...t.map((p) => p[0])) > x0 && Math.min(...t.map((p) => p[0])) < x1 && Math.max(...t.map((p) => p[1])) > y0 && Math.min(...t.map((p) => p[1])) < y1);
  for (const { t, n } of seen) for (const p of t) { const s = sums[id(p)]; n.forEach((v, k) => { s[k] += v; }); }
  const cut = (poly, k, at, side) => poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length], p = (a[k] - at) * side, q = (b[k] - at) * side, out = p >= 0 ? [a] : []; if (p * q < 0) out.push(a.map((v, j) => v + ((b[j] - v) * p) / (p - q))); return out; });
  const pos = [], idx = [], made = new Map(), step = flutes ? flutes / 6 : x1 - x0;
  const point = (p) => { const key = p.map((v) => Math.round(v * 1e5)).join(); if (!made.has(key)) { made.set(key, pos.length); pos.push(p); } return made.get(key); };
  for (const { t } of seen) {
    let poly = t.map((p) => { const s = sums[id(p)], l = Math.hypot(...s) || 1; return [...p, ...s.map((v) => v / l)]; }); // the place and the direction of each corner
    for (const [k, at, side] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) poly = cut(poly, k, at, side);
    if (poly.length < 3) continue;
    const a = Math.floor((Math.min(...poly.map((p) => p[0])) - x0) / step), b = Math.ceil((Math.max(...poly.map((p) => p[0])) - x0) / step);
    for (let i = a; i < b; i++) {
      const piece = cut(cut(poly, 0, x0 + i * step, 1), 0, x0 + (i + 1) * step, -1); if (piece.length < 3) continue;
      const corners = piece.map(([x, y, z, ...n]) => { const high = (flutes ? wave * n[2] ** 2 * Math.cos(((x - x0) / flutes) * 2 * Math.PI) : 0) - deep; return point([x + n[0] * high, y + n[1] * high, z + n[2] * high]); });
      for (let j = 1; j < corners.length - 1; j++) if (new Set([corners[0], corners[j], corners[j + 1]]).size === 3) idx.push(corners[0], corners[j], corners[j + 1]);
    }
  }
  if (!pos.length) throw new Error('A skin of car.json finds no surface in its box.');
  return { pos, idx, sharp: true };
}
/** Gives a function that puts a point on the outer side of a surface, as you see it from one direction. `box` is the area that the function needs. */
function onto(triangles, from, box) {
  const axis = from === 'top' ? 1 : from === 'side' ? 0 : 2, sign = from === 'back' ? -1 : 1, [i, j] = [0, 1, 2].filter((k) => k !== axis);
  const near = triangles.filter((t) => [i, j].every((k, n) => t.some((p) => p[k] > box[n][0]) && t.some((p) => p[k] < box[n][1])));
  return (u, v) => {
    let best;
    for (const [a, b, c] of near) {
      const d = (b[i] - a[i]) * (c[j] - a[j]) - (c[i] - a[i]) * (b[j] - a[j]);
      if (Math.abs(d) < 1e-12) continue;
      const p = ((u - a[i]) * (c[j] - a[j]) - (c[i] - a[i]) * (v - a[j])) / d, q = ((b[i] - a[i]) * (v - a[j]) - (u - a[i]) * (b[j] - a[j])) / d;
      if (p < 0 || q < 0 || p + q > 1) continue;
      const w = a[axis] + p * (b[axis] - a[axis]) + q * (c[axis] - a[axis]);
      if (best === undefined || w * sign > best * sign) best = w;
    }
    if (best === undefined) return undefined;
    const at = []; at[i] = u; at[j] = v; at[axis] = best;
    return at;
  };
}
/** A smooth piece over a dent in the paint. Only the edge of the area decides its form. */
function patch({ box: [[u0, u1], [v0, v1]], from = 'back' }, triangles) {
  const axis = from === 'side' ? 0 : 2, sign = from === 'back' ? -1 : 1, find = onto(triangles, from, [[u0 - 0.01, u1 + 0.01], [v0 - 0.01, v1 + 0.01]]), n = 12, pos = [], idx = [];
  const at = (a, b) => { const p = find(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b); if (!p) throw new Error('A patch of car.json leaves the paint.'); return p; };
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const [s, t] = [a / n, b / n], p = at(s, t), h = (x, y) => at(x, y)[axis];
    p[axis] = (1 - t) * h(s, 0) + t * h(s, 1) + (1 - s) * h(0, t) + s * h(1, t) - (1 - s) * (1 - t) * h(0, 0) - s * (1 - t) * h(1, 0) - (1 - s) * t * h(0, 1) - s * t * h(1, 1) + sign * 0.0005;
    pos.push(p);
  }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = b * (n + 1) + a, q = p + n + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  return { pos, idx: sign < 0 ? idx.toReversed() : idx }; // it must face the same way as the paint
}
/** A clear cover over a dent in the paint. Its edge is a round line on the paint, and the middle follows the edge like a soap film. Gives the cover and its dark rim. */
function cover({ path, high = 0.012, rim = 0.004 }, paint) {
  const n = 96, m = path.length, sum = (f) => Array.from({ length: n }, (_, i) => f(i)).reduce((a, p) => a.map((v, k) => v + p[k]));
  const find = onto(paint, 'front', [0, 1].map((k) => [Math.min(...path.map((p) => p[k])) - 0.03, Math.max(...path.map((p) => p[k])) + 0.03]));
  const edge = Array.from({ length: n }, (_, i) => { // a round line through the points
    const q = (i / n) * m, k = Math.floor(q), t = q - k, [a, b, c, d] = [-1, 0, 1, 2].map((o) => path[(k + o + m) % m]);
    const p = find(...[0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t ** 2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)));
    if (!p) throw new Error('The edge of a cover of car.json leaves the paint.');
    return p;
  });
  const turns = Array.from({ length: 13 }, (_, k) => [Math.cos, Math.sin].map((f) => sum((i) => edge[i].map((v) => (v * f((2 * Math.PI * k * i) / n) * (k ? 2 : 1)) / n))));
  const out = sum((i) => { const a = edge[i], b = edge[(i + 1) % n]; return [0, 1, 2].map((k) => a[(k + 1) % 3] * b[(k + 2) % 3] - a[(k + 2) % 3] * b[(k + 1) % 3]); }), size = Math.hypot(...out) * Math.sign(out[2]);
  const film = (t, lift = 0) => edge.map((p, i) => p.map((v, e) => turns.reduce((a, [c, s], k) => a + t ** k * (c[e] * Math.cos((2 * Math.PI * k * i) / n) + s[e] * Math.sin((2 * Math.PI * k * i) / n)), 0) * (t < 1 ? 1 : 0) + (t < 1 ? 0 : v) + ((high * (1 - t * t) + 0.001 + lift) * out[e]) / size));
  const wide = 1 - rim / Math.sqrt(Math.abs(size) / (2 * Math.PI)), flip = out[2] > 0;
  return [surface([1, 0.97, 0.94, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 1e-3].map((t) => film(t)), flip), surface([film(1, 0.0004), film(wide, 0.0004)], flip)];
}
/** A net of thin lines in front of a flat grille. A line stops where the surface stops or makes a step. */
function net({ box: [[u0, u1], [v0, v1]], from = 'front', pitch = [0.014, 0.014], width = 0.0024, high = 0.0015 }, triangles) {
  const sign = from === 'back' ? -1 : 1, find = onto(triangles, from, [[u0, u1], [v0, v1]]), pos = [], idx = [], step = 0.004;
  const line = (point, side, n) => {
    let last;
    for (let k = 0; k <= n; k++) {
      const p = find(...point(k / n));
      if (!p || (last && Math.abs(p[2] - last[2]) > 0.008)) { last = undefined; continue; }
      const a = pos.length; for (const s of [-0.5, 0.5]) pos.push([p[0] + side[0] * s * width, p[1] + side[1] * s * width, p[2] + sign * high]);
      if (last) idx.push(a - 2, a, a - 1, a - 1, a, a + 1);
      last = p;
    }
  };
  const count = (a, b, d) => Math.max(1, Math.round((b - a) / d)), rows = count(v0, v1, pitch[1]), cols = count(u0, u1, pitch[0]);
  for (let r = 0; r <= rows; r++) line((t) => [u0 + (u1 - u0) * t, v0 + ((v1 - v0) * r) / rows], [0, sign], count(u0, u1, step));
  for (let c = 0; c <= cols; c++) line((t) => [u0 + ((u1 - u0) * c) / cols, v0 + (v1 - v0) * t], [-sign, 0], count(v0, v1, step));
  return { pos, idx };
}
/** A narrow band on the paint. Each point of the path moves along one axis until it meets the surface that you see from that side. */
function strip({ path, from = 'back', width = 0.004 }, paint) {
  const axis = from === 'top' ? 1 : from === 'side' ? 0 : 2, sign = from === 'back' ? -1 : 1, [i, j] = [0, 1, 2].filter((k) => k !== axis), pos = [], idx = [];
  const points = path.slice(1).flatMap((q, k) => { const p = path[k], n = Math.max(1, Math.round(Math.hypot(...q.map((v, a) => v - p[a])) / 0.008)); return Array.from({ length: n }, (_, m) => p.map((v, a) => v + ((q[a] - v) * m) / n)); }).concat([path.at(-1)]);
  const find = onto(paint, from, [i, j].map((k) => [Math.min(...points.map((p) => p[k])) - 0.02, Math.max(...points.map((p) => p[k])) + 0.02]));
  const drop = (u, v) => { const at = find(u, v); if (!at) throw new Error(`A line of car.json leaves the paint at ${u.toFixed(3)}, ${v.toFixed(3)}.`); at[axis] += sign * 0.0006; return at; };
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
    const line = edge(o), small = o.r ?? Math.min(...o.size) / 2, { depth = small * 0.55, ring = small * 0.1, bulb = small * 0.13, glass = true, shell, flutes } = o;
    return [
      ['own-reflector', flutes ? fluted(o, -depth, flutes) : dome(line, -depth)],
      ...(bulb ? [['own-bulb', dome(edge({ r: bulb }, 20), bulb * 1.6, 6, -depth * 0.8)]] : []),
      ...(glass ? [['own-glass', dome(line, o.dome ?? small * 0.16)]] : []),
      ...(ring ? [['own-chrome', tube(line, ring, o.high)]] : []),
      ...(shell ? [[`own-${shell}`, inside(dome(line.map((p) => p.map((v) => v * 1.04)), -depth * 1.25))]] : []),
    ];
  },
  lens(o) {
    const line = edge(o), small = o.r ?? Math.min(...o.size) / 2, { ring = 0, color = 'red' } = o;
    const high = o.dome ?? small * 0.25, name = (c) => (c === 'clear' ? 'own-glass' : `own-${c}`), cut = o.top && (Math.asin(1 - 2 * o.top.share) * 2) / Math.PI;
    const glass = o.top ? bands(o, high, [[-1, cut], [cut, 1]]).map((shape, i) => [name(i ? o.top.color : color), shape]) : [[name(color), dome(line, high)]];
    return [...glass, ...(ring ? [['own-chrome', tube(line, ring, o.high)]] : [])];
  },
  ring: (o) => [[`own-${o.color ?? 'chrome'}`, tube(edge(o), o.ring ?? 0.008, o.high)]],
  pipe({ r, long = 0.2, wall = 0.004 }) {
    const at = (radius, z) => edge({ r: radius }, 32).map(([x, y]) => [x, y, z]);
    return [['own-pipe', surface([at(r, -long), at(r, -wall / 2), at(r - wall / 2, 0), at(r - wall, -wall / 2), at(r - wall, -long * 0.4)], true)], ['own-dark', dome(edge({ r: r - wall }, 32), 0, 2, -long * 0.4)]];
  },
  tire: (o) => [['own-rubber', o.tread === 'lugs' ? lugs(o) : tire(o)]],
  arch: (o) => [['own-dark', arch(o)]],
  wheel: (o) => [[`own-${o.color ?? 'chrome'}`, o.windows ? (o.windows.spoke ? spoked : opened)(o.profile, o.windows) : lathe(o.profile, 120)],
    ...(o.ribs ?? []).map((q) => [`own-${o.color ?? 'chrome'}`, ribs(o.profile, q)]), ...(o.studs ? [[`own-${o.studs.color ?? 'chrome'}`, studs(o.profile, o.studs)]] : [])],
  mirror({ r = 0.05, high = 0.08, out = 0.05, long = 0.06, bar: q = 0.005 }) { // the glass looks to the rear (-z)
    const turn = ({ pos, idx }, x, y) => ({ pos: pos.map(([a, b, c]) => [c + x, b + y, a]), idx: idx.toReversed(), sharp: true });
    const shell = lathe([[-0.21, 0], [-0.21, 0.92], [-0.25, 0.94], [-0.2, 1], [0, 0.97], [0.3, 0.78], [0.55, 0.46], [0.68, 0.2], [0.72, 0.001]].map(([x, y]) => [x * long, y * r]), 40);
    return [['own-chrome', merge(turn(shell, out, high), bar([0, 0, 0], [out * 0.8, high - r * 0.5, 0], q * 1.3, q, 10), bar([-0.004, -0.004, 0], [0.004, 0.005, 0], r * 0.36, r * 0.3, 20))]];
  },
  turned: ({ profile, color = 'chrome' }) => [[`own-${color}`, surface(profile.map(([r, z]) => edge({ r: Math.max(r, 1e-4) }, 72).map(([x, y]) => [x, y, z])), true)]],
  'sport-tire'({ r, width, rim, blocks = 64, slant = 2.2, color = '#131314' }) {
    const w = width / 2, high = r - rim, deep = 0.007, half = [[0, 0.76], [0.04, 0.84], [0.05, 0.875], [0.07, 0.9], [0.08, 0.895], [0.3, 0.97], [0.5, 1], [0.66, 0.985], [0.68, 0.99], [0.7, 0.985], [0.84, 0.92], [0.93, 0.84], [0.965, 0.79]].map(([k, z]) => [rim + high * k, w * z, 0]);
    const groove = (z) => [[r, z + 0.0046, 1], [r, z + 0.004, 0], [r - deep, z + 0.0034, 0], [r - deep, z - 0.0034, 0], [r, z - 0.004, 0], [r, z - 0.0046, 1]];
    const crown = (z) => 0.006 * (z / w) ** 4 + 0.002 * (z / w) ** 2, tread = [[r, w * 0.74, 1], ...groove(w * 0.5), [r, w * 0.34, 1], ...groove(w * 0.17), ...groove(-w * 0.17), [r, -w * 0.34, 1], ...groove(-w * 0.5), [r, -w * 0.74, 1]].map(([q, z, cut]) => [q - crown(z), z, cut]);
    const angles = Array.from({ length: blocks }, (_, b) => [[0, 0], [0.8, 0], [0.82, 1], [0.98, 1]].map(([k, cut]) => [((b + k) / blocks) * 2 * Math.PI, cut])).flat();
    const lines = [...half, ...tread, ...half.map(([q, z, cut]) => [q, -z, cut]).reverse()].map(([q, z, cuts]) => angles.map(([a, cut]) => { const t = a + (Math.abs(z) < w * 0.8 ? slant * Math.abs(z) : slant * w * 0.8), d = q - (cuts && cut && Math.abs(z) > w * 0.2 ? deep * 0.8 : 0); return [d * Math.cos(t), d * Math.sin(t), z]; }));
    return [[`own-${color}`, surface(lines)]];
  },
  block({ size: [w, h, d], soft = 0.35, color = 'dark' }) {
    const p = (v) => Math.sign(v) * Math.abs(v) ** soft, ring = (a, k = 1) => edge({ r: 1 }, 40).map(([x, z]) => [(w / 2) * p(Math.cos(a)) * p(x) * k, (h / 2) * p(Math.sin(a)), (d / 2) * p(Math.cos(a)) * p(z) * k]);
    const turns = Array.from({ length: 19 }, (_, k) => (Math.PI / 2) * ((k + 1) / 10 - 1));
    return [[`own-${color}`, surface([ring(-Math.PI / 2 + 1e-3, 1e-3), ring(-Math.PI / 2 + 1e-3), ...turns.map((a) => ring(a)), ring(Math.PI / 2 - 1e-3), ring(Math.PI / 2 - 1e-3, 1e-3)])]];
  },
  rod({ path, r, color = 'dark' }) {
    const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const ring = (p, k, size) => {
      const t = unit((path[k + 1] ?? p).map((v, i) => v - (path[k - 1] ?? p)[i])), a = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(t, a);
      return edge({ r: size }, 12).map(([x, y]) => p.map((v, i) => v + a[i] * x + b[i] * y));
    };
    const size = (k) => (Array.isArray(r) ? r[k] : r), last = path.length - 1;
    return [[`own-${color}`, surface([ring(path[0], 0, 1e-5), ...path.map((p, k) => ring(p, k, size(k))), ring(path[last], last, 1e-5)], true)]];
  },
  plate(o) {
    const line = edge({ corner: 0.01, ...o }), thick = o.thick ?? 0.005, at = (k, z) => line.map(([x, y]) => [x * k, y * k, z]);
    return [['own-plate', surface([at(1, -thick), at(1, -0.001), at(0.995, 0), at(1e-4, 0)], true)]];
  },
};

/** Sharp edges: gives a point more than one normal, if the faces around it make an angle of more than 35 degrees. */
function crease({ pos, idx }) {
  const faces = [], around = pos.map(() => []), out = { pos: [], idx: [], normals: [] }, made = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = idx.slice(i, i + 3).map((v) => pos[v]), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of idx.slice(i, i + 3)) around[v].push(faces.length);
    faces.push({ n, size: Math.hypot(...n) || 1e-12 });
  }
  idx.forEach((v, i) => {
    const own = faces[Math.floor(i / 3)], sum = [0, 0, 0];
    for (const o of around[v]) if (own.n.reduce((t, q, k) => t + q * faces[o].n[k], 0) >= 0.82 * own.size * faces[o].size) faces[o].n.forEach((q, k) => { sum[k] += q; });
    const size = Math.hypot(...sum) || 1, normal = sum.map((q) => q / size), id = `${v} ${normal.map((q) => q.toFixed(2))}`;
    if (!made.has(id)) { made.set(id, out.pos.length); out.pos.push(pos[v]); out.normals.push(normal); }
    out.idx.push(made.get(id));
  });
  return out;
}

/** Adds the parts to the car. `paint` gives the triangles of the paint, for the lines on it, or of the material with a name, for the wipers. */
export function addOwnParts(doc, scene, parts, paint) {
  const root = doc.getRoot(), buffer = root.listBuffers()[0], accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const material = (name) => {
    const old = root.listMaterials().find((m) => m.getName() === name);
    if (old) return old;
    const [color, metalness, roughness, opacity = 1] = LOOKS[name] ?? [name.slice(4), 0, 0.2]; // own-#rrggbb
    return doc.createMaterial(name).setBaseColorFactor(ColorUtils.hexToFactor(parseInt(color.slice(1), 16), [0, 0, 0, 1])).setAlpha(opacity).setAlphaMode(opacity < 1 ? 'BLEND' : 'OPAQUE').setMetallicFactor(metalness).setRoughnessFactor(roughness);
  };
  const add = (name, { pos, idx, sharp }, place, mirrored, turned = mirrored) => {
    let points = pos.map((p) => { const q = place(p); return mirrored ? [-q[0], q[1], q[2]] : q; }), index = idx.slice(), normals = points.map(() => [0, 0, 0]);
    if (turned) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    if (sharp) ({ pos: points, idx: index, normals } = crease({ pos: points, idx: index }));
    else for (let i = 0; i < index.length; i += 3) {
      const t = index.slice(i, i + 3), [a, b, c] = t.map((v) => points[v]), [e, f] = [b, c].map((p) => p.map((v, k) => v - a[k]));
      const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (const v of t) face.forEach((q, k) => { normals[v][k] += q; });
    }
    const prim = doc.createPrimitive().setMaterial(material(name)).setIndices(accessor('SCALAR', new Uint32Array(index)))
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(points.flat()))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals.flatMap((n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }))));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  };
  for (const o of parts) {
    const sides = o.only === 'right' ? [true] : (o.both ?? true) && (o.at ? o.at[0] !== 0 : o.box ? o.from === 'side' : o.path.some((p) => p[0] !== 0)) ? [false, true] : [false];
    if (o.part === 'line') { for (const mirrored of sides) add(`own-${o.color ?? 'dark'}`, strip(o, (o.on ? [...paint(), ...paint(o.on)] : paint()).filter((t) => t.some((p) => p[1] < (o.below ?? 9)))), (p) => p, mirrored); continue; }
    if (o.part === 'patch' || o.part === 'net') { for (const mirrored of sides) add(o.part === 'patch' ? o.on : `own-${o.color ?? 'pipe'}`, (o.part === 'patch' ? patch : net)(o, paint(o.on)), (p) => p, mirrored); continue; }
    if (o.part === 'skin') { for (const mirrored of o.only || o.both === false ? sides : [false, true]) add(`own-${o.color ?? 'reflector'}`, skin(o, paint(o.on)), (p) => p, mirrored); continue; }
    if (o.part === 'cover') { const [glass, rim] = cover(o, paint()); for (const mirrored of sides) { add('own-cover', glass, (p) => p, mirrored); add('own-black', rim, (p) => p, mirrored); } continue; }
    if (o.part === 'wiper') { const [blade, arm] = wiper(o, paint(o.on)); for (const mirrored of (o.both ? [false, true] : [false])) { add('own-black', blade, (p) => p, mirrored); add(o.color === 'dark' ? 'own-black' : 'own-pipe', arm, (p) => p, mirrored); } continue; }
    if (!SHAPES[o.part]) throw new Error(`car.json asks for an own part that does not exist: ${o.part}`);
    const [tilt, turn] = [o.tilt ?? 0, (o.turn ?? 0)].map((v) => (v * Math.PI) / 180);
    const place = ([x, y, z]) => {
      const [y1, z1] = [y * Math.cos(tilt) + z * Math.sin(tilt), z * Math.cos(tilt) - y * Math.sin(tilt)], [x2, z2] = [x * Math.cos(turn) + z1 * Math.sin(turn), z1 * Math.cos(turn) - x * Math.sin(turn)];
      return [o.at[0] + x2, o.at[1] + y1, o.at[2] + (o.back ? -z2 : z2)];
    };
    for (const [name, shape] of SHAPES[o.part](o)) for (const mirrored of sides) add(name, shape, place, mirrored, mirrored !== Boolean(o.back));
  }
}
