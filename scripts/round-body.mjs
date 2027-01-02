// Makes a body with few triangles round, for a model that shows straight lines and flat areas from near.
// prepare-car.mjs calls it with the option `round` in car.json:
//
//   round   [{ nodes: [name], stepMm: 18, creaseDeg: 40, smoothMm: 50, holdLine: 12 }]
//           It divides the triangles until no edge is longer than `stepMm`, and puts the new points on a curve between the points of the file.
//           Then it bends the surface like a thin metal sheet: waves and flat areas that are shorter than about three times `smoothMm` go away, and the
//           large shape stays. Open edges and edges that are sharper than `creaseDeg` stay edges, and they become round lines. `holdLine` is how
//           strongly a line stays at the points of the file. `cornerDeg` is the smallest angle of a line that stays a corner.
//
// The place of each point of the file changes by some millimeters at most. The script prints the largest change.

/** Solves M x = b for three columns at the same time. `apply` gives M x, and `diagonal` is the diagonal of M. */
function solve(apply, b, x, diagonal, steps) {
  const n = b.length, r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n);
  apply(x, q);
  for (let i = 0; i < n; i++) { r[i] = b[i] - q[i]; z[i] = r[i] / diagonal[i]; p[i] = z[i]; }
  let rz = 0; for (let i = 0; i < n; i++) rz += r[i] * z[i];
  const first = rz;
  for (let step = 0; step < steps && rz > first * 1e-14 && rz > 0; step++) {
    apply(p, q);
    let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * q[i];
    if (!(pq > 0)) break;
    const a = rz / pq; let next = 0;
    for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; z[i] = r[i] / diagonal[i]; next += r[i] * z[i]; }
    const k = next / rz; rz = next;
    for (let i = 0; i < n; i++) p[i] = z[i] + k * p[i];
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], size = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** `places` is a list of [x, y, z] and `triangles` a list of [a, b, c]. Gives { positions, normals, indices }. */
export function roundSurface(places, triangles, { stepMm = 18, creaseDeg = 40, cornerDeg = 40, smoothMm = 50, holdLine = 12, steps = 3000 } = {}) {
  const step = stepMm / 1000, crease = Math.cos((creaseDeg * Math.PI) / 180), corner = Math.cos((cornerDeg * Math.PI) / 180);
  // 1. One point for each place.
  const ids = new Map(), at = [], of = places.map((p) => { const key = p.map((v) => Math.round(v * 2e4)).join(); if (!ids.has(key)) { ids.set(key, at.length); at.push([...p]); } return ids.get(key); });
  const seen = new Set();
  let faces = triangles.map((t) => t.map((i) => of[i])).filter(([a, b, c]) => { if (a === b || b === c || a === c) return false; const key = [a, b, c].sort((p, q) => p - q).join(); if (seen.has(key)) return false; seen.add(key); return true; });
  const N = 2 ** 24, key = (a, b) => (a < b ? a * N + b : b * N + a), first = at.length;
  const normal = ([a, b, c]) => cross(sub(at[b], at[a]), sub(at[c], at[a]));
  const edges = () => { const all = new Map(); faces.forEach((t, f) => { for (let k = 0; k < 3; k++) { const e = key(t[k], t[(k + 1) % 3]); const l = all.get(e); if (l) l.push(f); else all.set(e, [f]); } }); return all; };
  { // all triangles of a piece get the same side, the one that most of its area has now
    const all = edges(), done = new Uint8Array(faces.length), ahead = (t, a, b) => t[(t.indexOf(a) + 1) % 3] === b;
    faces.forEach((_, f0) => {
      if (done[f0]) return;
      const piece = [[f0, false]]; done[f0] = 1; let kept = 0;
      for (let i = 0; i < piece.length; i++) {
        const [f, turned] = piece[i], t = faces[f]; kept += (turned ? -1 : 1) * size(normal(t));
        for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], near = all.get(key(a, b)); if (near.length !== 2) continue; const g = near[0] === f ? near[1] : near[0]; if (done[g]) continue; done[g] = 1; piece.push([g, turned !== ahead(faces[g], a, b)]); }
      }
      for (const [f, turned] of piece) if (turned === kept >= 0) faces[f] = [faces[f][0], faces[f][2], faces[f][1]];
    });
  }
  // 2. The edges that stay: open ones, sharp ones, and those of more than two triangles.
  let sharp = new Set();
  const along = new Map(), before = edges();
  for (const [e, list] of before) {
    const a = Math.floor(e / N), b = e % N;
    if (list.length !== 2) { sharp.add(e); continue; }
    const [f, g] = list.map((i) => faces[i]), n = normal(f), m = normal(g), dir = (t) => t[(t.indexOf(a) + 1) % 3] === b, turn = dir(f) === dir(g) ? -1 : 1;
    const thin = (t, n) => size(n) / Math.max(...t.map((v, k) => size(sub(at[v], at[t[(k + 1) % 3]])))) < 0.001; // a triangle like a needle has no good direction
    if (!thin(f, n) && !thin(g, m) && turn * dot(n, m) < crease * size(n) * size(m)) sharp.add(e);
  }
  for (let loose = true; loose;) { // a sharp edge that ends in the middle of a surface is not a line of the car
    loose = false; const ends = new Map(); for (const e of sharp) for (const v of [Math.floor(e / N), e % N]) ends.set(v, (ends.get(v) ?? 0) + 1);
    for (const e of sharp) if (before.get(e).length === 2 && [Math.floor(e / N), e % N].some((v) => ends.get(v) === 1)) { sharp.delete(e); loose = true; }
  }
  { const near = new Map(); for (const e of sharp) { const a = Math.floor(e / N), b = e % N, long = size(sub(at[a], at[b])); for (const v of [a, b]) near.set(v, [...(near.get(v) ?? []), long]); } for (const [v, l] of near) along.set(v, l.reduce((s, q) => s + q, 0) / l.length); }
  // 3. Divide the long edges. `lean` has the normal at each corner of each triangle: the new points are on a curve that agrees with them.
  const angle = (a, b, c) => { const u = sub(at[a], at[c]), v = sub(at[b], at[c]); return Math.atan2(size(cross(u, v)), dot(u, v)); };
  const unit = (v) => { const s = size(v) || 1; return v.map((q) => q / s); };
  let lean = corners(faces, before, sharp, at.length, angle, normal, key).map((ids) => ids.map((o) => o.normal));
  for (let round = 0; round < 60; round++) { // the longest edges first, so that the triangles get the same size
    let longest = 0; for (const t of faces) for (let k = 0; k < 3; k++) longest = Math.max(longest, size(sub(at[t[k]], at[t[(k + 1) % 3]])));
    if (longest <= step) break;
    const limit = Math.max(step, longest * 0.75), middle = new Map(), half = (a, b) => middle.get(key(a, b));
    faces.forEach((t, f) => { for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], e = key(a, b); if (middle.has(e) || size(sub(at[a], at[b])) <= limit) continue;
      const line = sub(at[b], at[a]), p = lean[f][k], q = lean[f][(k + 1) % 3], u = dot(line, p), w = -dot(line, q);
      middle.set(e, at.length); at.push(at[a].map((v, i) => (v + at[b][i]) / 2 - (sharp.has(e) ? 0 : (u * p[i] + w * q[i]) / 8)));
    } });

    const lines = new Set(); for (const e of sharp) { const a = Math.floor(e / N), b = e % N, m = half(a, b); if (m === undefined) lines.add(e); else { lines.add(key(a, m)); lines.add(key(m, b)); } } sharp = lines;
    const next = [], tilt = [], add = (f, parts) => { for (const o of parts) { next.push(o.map((x) => x[0])); tilt.push(o.map((x) => x[1])); } };
    faces.forEach((t, f) => {
      const c = t.map((v, k) => [v, lean[f][k]]), m = [0, 1, 2].map((k) => { const v = half(t[k], t[(k + 1) % 3]); return v === undefined ? null : [v, unit(lean[f][k].map((q, i) => q + lean[f][(k + 1) % 3][i]))]; }), cut = m.filter(Boolean).length;
      if (!cut) return add(f, [c]);
      if (cut === 3) return add(f, [[c[0], m[0], m[2]], [m[0], c[1], m[1]], [m[2], m[1], c[2]], [m[0], m[1], m[2]]]);
      const k = m.findIndex((v) => (cut === 1 ? v : !v)), [p, q, r] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]], far = (x, y) => size(sub(at[x[0]], at[y[0]]));
      if (cut === 1) return add(f, [[p, m[k], r], [m[k], q, r]]);
      const g = m[(k + 1) % 3], h = m[(k + 2) % 3]; // p-q is whole, g is on q-r, h is on r-p
      add(f, [[h, g, r], ...(far(p, g) < far(q, h) ? [[p, q, g], [p, g, h]] : [[p, q, h], [q, g, h]])]);
    });
    lean = tilt;
    faces = next;
  }
  // 4. Turn edges, so that the triangles are not thin.
  for (let round = 0; round < 8; round++) {
    const all = edges(), busy = new Uint8Array(faces.length); let turned = 0;
    for (const [e, list] of all) {
      if (list.length !== 2 || sharp.has(e) || busy[list[0]] || busy[list[1]]) continue;
      const [f, g] = list, a = Math.floor(e / N), b = e % N, c = faces[f].find((v) => v !== a && v !== b), d = faces[g].find((v) => v !== a && v !== b);
      if (c === d || all.has(key(c, d)) || angle(a, b, c) + angle(a, b, d) <= Math.PI + 1e-6) continue;
      const t = faces[f], k = t.indexOf(a), [p, q] = t[(k + 1) % 3] === b ? [a, b] : [b, a], one = [c, p, d], two = [d, q, c]; // the same direction as the first triangle
      const n = normal(t); if (dot(n, normal(one)) <= 0 || dot(n, normal(two)) <= 0) continue;
      faces[f] = one; faces[g] = two; busy[f] = busy[g] = 1; turned++;
    }
    if (!turned) break;
  }
  const start = at.map((p) => [...p]), count2 = at.length;
  // 5. The lines: each one bends like a thin wire.
  const beside = new Map(); for (const e of sharp) { const a = Math.floor(e / N), b = e % N; for (const [p, q] of [[a, b], [b, a]]) { if (!beside.has(p)) beside.set(p, []); beside.get(p).push(q); } }
  const bend = [], fixed = new Uint8Array(count2);
  for (const [v, list] of beside) {
    fixed[v] = 1;
    if (list.length !== 2) continue;
    const [u, w] = list.map((o) => sub(at[o], at[v])), [lu, lw] = [size(u), size(w)];
    if (-dot(u, w) < corner * lu * lw) continue;
    bend.push({ v, a: list[0], b: list[1], ca: 2 / (lu * (lu + lw)), cb: 2 / (lw * (lu + lw)), w: (lu + lw) / 2 });
  }
  const wires = bend.map((o) => o.v), slot = new Int32Array(count2).fill(-1); wires.forEach((v, i) => { slot[v] = i; });
  const columns = (list, rows, mass, pull) => { // energy: mass * |row . x|^2 + pull * |x - start|^2, only the points in `list` move
    const n = list.length * 3, from = new Int32Array(rows.length + 1), total = rows.reduce((s, r) => s + r.length / 2, 0), col = new Int32Array(total), val = new Float64Array(total), known = new Float64Array(rows.length * 3);
    let c = 0; rows.forEach((row, r) => { for (let j = 0; j < row.length; j += 2) { const s = slot[row[j]]; if (s >= 0) { col[c] = s; val[c++] = row[j + 1]; } else for (let k = 0; k < 3; k++) known[r * 3 + k] += row[j + 1] * at[row[j]][k]; } from[r + 1] = c; });
    const M = (x, y) => {
      for (let i = 0; i < list.length; i++) for (let k = 0; k < 3; k++) y[i * 3 + k] = pull[i] * x[i * 3 + k];
      for (let r = 0; r < rows.length; r++) {
        let s0 = 0, s1 = 0, s2 = 0;
        for (let j = from[r]; j < from[r + 1]; j++) { const q = col[j] * 3, v = val[j]; s0 += v * x[q]; s1 += v * x[q + 1]; s2 += v * x[q + 2]; }
        s0 *= mass[r]; s1 *= mass[r]; s2 *= mass[r];
        for (let j = from[r]; j < from[r + 1]; j++) { const q = col[j] * 3, v = val[j]; y[q] += v * s0; y[q + 1] += v * s1; y[q + 2] += v * s2; }
      }
    };
    const b = new Float64Array(n), x = new Float64Array(n), d = new Float64Array(n);
    list.forEach((v, i) => { for (let k = 0; k < 3; k++) { b[i * 3 + k] = pull[i] * start[v][k]; x[i * 3 + k] = at[v][k]; d[i * 3 + k] = pull[i]; } });
    for (let r = 0; r < rows.length; r++) for (let j = from[r]; j < from[r + 1]; j++) for (let k = 0; k < 3; k++) { b[col[j] * 3 + k] -= val[j] * known[r * 3 + k] * mass[r]; d[col[j] * 3 + k] += val[j] ** 2 * mass[r]; }
    for (let i = 0; i < n; i++) if (!d[i]) d[i] = 1;
    solve(M, b, x, d, steps);
    list.forEach((v, i) => { at[v] = [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]; });
  };
  if (bend.length) columns(wires, bend.map((o) => [o.a, o.ca, o.v, -o.ca - o.cb, o.b, o.cb]), bend.map((o) => o.w), wires.map((v) => (v < first && along.has(v) ? holdLine / Math.max(1e-9, along.get(v) ** 3) : 0)));
  // 6. The surface bends like a thin sheet.
  slot.fill(-1); const inner = []; for (const t of faces) for (const v of t) if (!fixed[v] && slot[v] < 0) { slot[v] = inner.length; inner.push(v); }
  const around = inner.map(() => new Map()), area = new Float64Array(inner.length);
  for (const t of faces) for (let k = 0; k < 3; k++) {
    const [c, a, b] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], u = sub(start[a], start[c]), v = sub(start[b], start[c]), s = size(cross(u, v)), cot = Math.min(8, Math.max(0.02, dot(u, v) / (s || 1e-12))) / 2;
    if (slot[c] >= 0) area[slot[c]] += s / 6;
    for (const [p, q] of [[a, b], [b, a]]) if (slot[p] >= 0) around[slot[p]].set(q, (around[slot[p]].get(q) ?? 0) + cot);
  }
  const rows = inner.map((v, i) => { const row = []; let sum = 0; for (const [q, w] of around[i]) { row.push(q, w / area[i]); sum += w / area[i]; } row.push(v, -sum); return row; });
  if (inner.length) columns(inner, rows, area, [...area].map((a) => a / (smoothMm / 1000) ** 4));
  let most = 0; for (let v = 0; v < first; v++) most = Math.max(most, size(sub(at[v], start[v])));
  // 7. Normals: round, but not across an edge that stays.
  const positions = [], normals = [], made = new Map();
  const indices = corners(faces, edges(), sharp, count2, angle, normal, key).map((ids, f) => ids.map((o, k) => { if (!made.has(o)) { made.set(o, positions.length); positions.push(at[faces[f][k]]); normals.push(o.normal); } return made.get(o); }));
  return { positions, normals, indices, most };
}

/** Gives each corner of each triangle its normal. Corners of one point that no sharp edge divides share the same object. */
function corners(faces, edges, sharp, count, angle, normal, key) {
  const all = faces.map(() => [null, null, null]), n = faces.map(normal), touch = Array.from({ length: count }, () => []);
  faces.forEach((t, f) => t.forEach((v, k) => touch[v].push([f, k])));
  touch.forEach((fan, v) => {
    for (const [f0, k0] of fan) {
      if (all[f0][k0]) continue;
      const own = { normal: null }, sum = [0, 0, 0], open = [f0]; all[f0][k0] = own;
      while (open.length) {
        const f = open.pop(), t = faces[f], k = t.indexOf(v), w = angle(t[(k + 1) % 3], t[(k + 2) % 3], v) / (size(n[f]) || 1);
        for (let i = 0; i < 3; i++) sum[i] += n[f][i] * w;
        for (const o of t) { if (o === v) continue; const e = key(o, v); if (sharp.has(e)) continue; for (const g of edges.get(e)) { const j = faces[g].indexOf(v); if (!all[g][j]) { all[g][j] = own; open.push(g); } } }
      }
      const long = size(sum) || 1; own.normal = sum.map((q) => q / long);
    }
  });
  return all;
}

/** Makes the parts of `cfg` round. The parts are in meters, without a turn of their own. */
export function roundParts(doc, cfg) {
  const root = doc.getRoot(), buffer = root.listBuffers()[0];
  for (const { nodes, ...options } of cfg) for (const name of nodes) {
    const meshes = root.listNodes().filter((n) => n.getName() === name).map((n) => n.getMesh()).filter(Boolean);
    if (!meshes.length) throw new Error(`car.json makes a part round that the model does not have: ${name}`);
    for (const prim of meshes.flatMap((m) => m.listPrimitives())) {
      const p = prim.getAttribute('POSITION'), index = prim.getIndices()?.getArray() ?? Uint32Array.from({ length: p.getCount() }, (_, i) => i);
      const { positions, normals, indices, most } = roundSurface(Array.from({ length: p.getCount() }, (_, i) => p.getElement(i, [])), Array.from({ length: index.length / 3 }, (_, t) => [...index.slice(t * 3, t * 3 + 3)]), options);
      for (const kind of prim.listSemantics()) prim.setAttribute(kind, null);
      const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      prim.setAttribute('POSITION', accessor('VEC3', new Float32Array(positions.flat()))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals.flat()))).setIndices(accessor('SCALAR', new Uint32Array(indices.flat())));
      console.log(`${name}: ${index.length / 3} -> ${indices.length} triangles, a point of the file moves ${(most * 1000).toFixed(1)} mm at most`);
    }
  }
}
