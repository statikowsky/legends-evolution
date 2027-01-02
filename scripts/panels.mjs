// Makes the parts of a body clear again: for a model whose body is one soft piece, with drawn lines or no lines between its parts, so that the car looks
// like clay. It makes the surface smooth, the edges sharp, and cuts real gaps and window frames into it.
// prepare-car.mjs calls it with the option `panels` in car.json. All places are meters on the finished car. A box [[x0, y0, z0], [x1, y1, z1]] is for the
// left side (+X) and also takes the same area on the right side. All options of `panels` except `nodes` and `fair` can be left out:
//
//   nodes      { name of a node: kind } the parts of the body. The kinds are `paint`, `frame` (the dark strip around the glass) and `glass`.
//   materials  { kind: name in the file } the material for a kind that this script makes. Without this, the name of the kind.
//   fair       { wave, far, rounds, hold: [a, b], free: [{ box, hold }], keep: [box], stiff, loose } makes the surface smooth, like a thin metal sheet.
//              Waves shorter than `wave` go away. A larger `far` lets the surface move more. Edges that turn less than a degrees are free, edges that
//              turn more than b degrees stay in their place. `free` gives other angles for an area, and `keep` is an area where nothing moves.
//              `stiff` keeps the sharp lines straight, and `loose` is how freely they move.
//   sharp      [box] areas where a round edge becomes a sharp line. soft: [box] areas inside them where the edges stay round.
//   edge       { least, go, width, small, fade, bar } which edges are such a line: see `crests`. bevel: the width of the light on a sharp line.
//   holes      [{ box, r, reach, cover: { gap, dome, out, notches, notch } }] makes an opening round, and puts a flat cover in it, as on a fog lamp.
//   lamps      [{ box, rings, lines: [[x, width]] }] fills an opening of the front with a headlamp: clear cover, reflectors, bulbs and a dark seal. See `lampOf`.
//   pick       [{ at, to, stop }] gives the part of the body around a point a kind of its own, up to the line where the surface turns inward.
//   gaps       [{ from, path, width, round, deep, closed, only, both, whole, parts, on, kind, to, levels, below }] cuts a line into the surface, 4 mm wide.
//              You draw it as you see the car `from` the 'side', 'top', 'front' or 'back'. It comes on both sides of the car; `only` is 'left' or 'right',
//              and `both: false` is for a line on the middle. `parts` joins lines from different directions, and `whole` also joins left and right.
//              `on` are the kinds that it cuts, and `below` leaves out places above this height. `levels` gives a different shape: see `cut`.
//   frames     [{ between: [kind, kind], box, to, kind, levels, even }] puts a strip, such as the rubber of a window, along the line between two kinds.
//              `even` takes the corners out of this line first.
//   rename     [{ from, to, box, side }] changes the kind in an area at the end. `side` takes only triangles that look to the side.
//   more       [[[name of a node], options]] does the same work on other parts alone, such as a rear wing.
//   report     prints this number of places where the surface moved the most.
//
// The script prints the largest move. Look at the car from near after each change: a line in a wrong place makes folds.
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]),
  unit = (a) => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

/** parts: [{ pos: [[x, y, z]], idx, kind }]. Joins equal points, and pairs of triangles into four-sided faces. */
export function weld(parts, grid = 2e-5) {
  const ids = new Map(),
    V = [],
    F = [],
    K = [];
  for (const { pos, idx, kind } of parts) {
    const id = pos.map((p) => {
      const k = p.map((v) => Math.round(v / grid)).join();
      if (!ids.has(k)) {
        ids.set(k, V.length);
        V.push([...p]);
      }
      return ids.get(k);
    });
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx.slice(i, i + 3).map((v) => id[v]),
        b = idx.slice(i + 3, i + 6).map((v) => id[v]),
        put = (f) => {
          const q = f.filter((v, k) => v !== f[(k + 1) % f.length]);
          if (new Set(q).size > 2) {
            F.push(q);
            K.push(kind);
          }
        };
      const k = b.length === 3 ? a.findIndex((v, n) => b.includes(v) && b.includes(a[(n + 1) % 3]) && !b.includes(a[(n + 2) % 3])) : -1;
      const other = k < 0 ? -1 : b.find((v) => !a.includes(v)),
        ok = k >= 0 && other !== undefined && b[(b.indexOf(a[k]) + 2) % 3] === a[(k + 1) % 3];
      if (ok) {
        put([a[k], other, a[(k + 1) % 3], a[(k + 2) % 3]]);
        i += 3;
      } else put(a);
    }
  }
  return { V, F, K };
}
export const triangles = ({ F }) =>
  F.flatMap((f) =>
    f.length === 3
      ? [f]
      : [
          [f[0], f[1], f[2]],
          [f[0], f[2], f[3]],
        ],
  );
export function edges({ F }) {
  const m = new Map();
  F.forEach((f, n) =>
    f.forEach((a, k) => {
      const b = f[(k + 1) % f.length],
        key = a < b ? a * 1e7 + b : b * 1e7 + a;
      if (!m.has(key)) m.set(key, { a: Math.min(a, b), b: Math.max(a, b), faces: [] });
      m.get(key).faces.push(n);
    }),
  );
  return m;
}
export function normals({ V, F }) {
  const N = V.map(() => [0, 0, 0]);
  for (const f of F)
    for (let k = 0; k < f.length; k++) {
      const p = V[f[k]],
        e = sub(V[f[(k + 1) % f.length]], p),
        g = sub(V[f[(k + f.length - 1) % f.length]], p),
        c = cross(e, g),
        l = len(c);
      if (l < 1e-14) continue;
      const a = Math.atan2(l, dot(e, g));
      for (let i = 0; i < 3; i++) N[f[k]][i] += (c[i] / l) * a;
    }
  return N.map(unit);
}
export const faceNormal = (V, f) =>
  unit(f.length === 3 ? cross(sub(V[f[1]], V[f[0]]), sub(V[f[2]], V[f[0]])) : cross(sub(V[f[2]], V[f[0]]), sub(V[f[3]], V[f[1]])));

/** One step of the rule of Catmull and Clark. An open edge stays a smooth curve. sharp(edge) says how sharp an edge stays (0 to 1). */
export function subdivide(m, sharp = () => 0) {
  const { V, F, K } = m,
    E = edges(m),
    out = [],
    fp = F.map((f) => {
      out.push([0, 1, 2].map((i) => f.reduce((s, v) => s + V[v][i], 0) / f.length));
      return out.length - 1;
    });
  const sumF = V.map(() => [0, 0, 0, 0]),
    sumE = V.map(() => [0, 0, 0, 0]),
    open = V.map(() => []),
    hard = V.map(() => []);
  F.forEach((f, n) =>
    f.forEach((v) => {
      for (let i = 0; i < 3; i++) sumF[v][i] += out[fp[n]][i];
      sumF[v][3]++;
    }),
  );
  for (const [key, e] of E) {
    const mid = [0, 1, 2].map((i) => (V[e.a][i] + V[e.b][i]) / 2),
      s = e.faces.length === 2 ? sharp(e, key) : 1;
    for (const v of [e.a, e.b]) {
      for (let i = 0; i < 3; i++) sumE[v][i] += mid[i];
      sumE[v][3]++;
      if (e.faces.length !== 2) open[v].push(v === e.a ? e.b : e.a);
      else if (s > 0) hard[v].push([v === e.a ? e.b : e.a, s]);
    }
    const soft = e.faces.length === 2 ? [0, 1, 2].map((i) => (mid[i] * 2 + out[fp[e.faces[0]]][i] + out[fp[e.faces[1]]][i]) / 4) : mid;
    e.id = out.length;
    out.push(mid.map((v, i) => v * s + soft[i] * (1 - s)));
  }
  const vp = V.map((p, v) => {
    const n = sumE[v][3];
    let q = p;
    if (open[v].length === 2) q = p.map((c, i) => c * 0.75 + (V[open[v][0]][i] + V[open[v][1]][i]) / 8);
    else if (!open[v].length && n) {
      q = p.map((c, i) => (sumF[v][i] / sumF[v][3] + (2 * sumE[v][i]) / n + (n - 3) * c) / n);
      if (hard[v].length === 2) {
        const s = (hard[v][0][1] + hard[v][1][1]) / 2,
          c = p.map((o, i) => o * 0.75 + (V[hard[v][0][0]][i] + V[hard[v][1][0]][i]) / 8);
        q = q.map((o, i) => o * (1 - s) + c[i] * s);
      } else if (hard[v].length > 2) q = p;
    }
    out.push(q);
    return out.length - 1;
  });
  const F2 = [],
    K2 = [],
    id = (a, b) => E.get(a < b ? a * 1e7 + b : b * 1e7 + a).id;
  F.forEach((f, n) =>
    f.forEach((v, k) => {
      F2.push([vp[v], id(v, f[(k + 1) % f.length]), fp[n], id(f[(k + f.length - 1) % f.length], v)]);
      K2.push(K[n]);
    }),
  );
  const crest = [];
  for (const [key, e] of E) {
    const v = e.faces.length === 2 ? sharp(e, key) : 0;
    if (v > 0) crest.push([vp[e.a], e.id, v], [e.id, vp[e.b], v]);
  }
  return { V: out, F: F2, K: K2, from: vp, crest };
}

/** Finds the lines along the middle of round edges: the surface turns more than `least` degrees there in less than `width` meters. A line goes on where it turns more than `go` degrees. */
export function crests(m, { least = 45, go = 22, width = 0.045, small = 3, fade = 0.07, bar = 155, where = () => true } = {}) {
  const { V, F } = m,
    E = edges(m),
    fn = F.map((f) => faceNormal(V, f)),
    K = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a),
    at = V.map(() => []);
  for (const [key, e] of E) {
    e.key = key;
    at[e.a].push(e);
    at[e.b].push(e);
    e.turn = 0;
    if (e.faces.length !== 2) continue;
    const [f, g] = e.faces,
      c = cross(fn[f], fn[g]),
      i = F[f].indexOf(e.a),
      way = F[f][(i + 1) % F[f].length] === e.b ? 1 : -1,
      d = unit(sub(V[e.b], V[e.a]));
    e.turn = (Math.atan2(dot(c, d) * way, dot(fn[f], fn[g])) * 180) / Math.PI;
  }
  const opposite = (e, f) => {
      const q = F[f];
      if (q.length !== 4) return null;
      const i = q.findIndex((v, k) => K(v, q[(k + 1) % 4]) === e.key);
      return E.get(K(q[(i + 2) % 4], q[(i + 3) % 4]));
    },
    mid = (e) => V[e.a].map((c, k) => (c + V[e.b][k]) / 2);
  const walk = (e, f, sign) => {
    const out = [];
    let cur = e,
      face = f,
      far = 0;
    for (let s = 0; s < 6; s++) {
      const o = opposite(cur, face);
      if (!o || o === e) break;
      far += len(sub(mid(o), mid(cur)));
      if (far > width || o.faces.length !== 2 || o.turn * sign < small) break;
      out.push(o);
      face = o.faces[0] === face ? o.faces[1] : o.faces[0];
      cur = o;
    }
    return out;
  };
  const list = [],
    sum = (l, s) => l.reduce((t, o) => t + o.turn * s, 0);
  for (const e of E.values()) {
    if (e.faces.length !== 2 || Math.abs(e.turn) < small || !where(mid(e))) continue;
    const s = Math.sign(e.turn),
      l = walk(e, e.faces[0], s),
      r = walk(e, e.faces[1], s),
      L = sum(l, s),
      R = sum(r, s),
      total = L + R + e.turn * s;
    if (total < go) continue;
    e.run = [...l, ...r];
    e.total = total;
    e.off = Math.abs(L - R) / total;
    if (total >= least) list.push(e);
  }
  list.sort((a, b) => a.off - b.off);
  const dead = new Set(),
    lines = [];
  for (const first of list) {
    if (dead.has(first) || first.crest) continue;
    const line = [first];
    first.crest = true;
    for (const end of [first.a, first.b]) {
      let v = end,
        e = first;
      for (;;) {
        if (at[v].length !== 4) break;
        const o = at[v].find((q) => q !== e && !q.faces.some((f) => e.faces.includes(f)));
        if (!o || o.crest || dead.has(o) || !o.run || o.turn * first.turn < 0 || o.off > 0.8) break;
        o.crest = true;
        line.push(o);
        e = o;
        v = o.a === v ? o.b : o.a;
      }
    }
    for (const e of line) for (const o of e.run) if (!o.crest) dead.add(o);
    lines.push(line);
  }
  // A line stays if it is longer than 4 cm, and if it is not the front of a thin bar: that one is round.
  const good = lines.filter((l) => l.reduce((t, e) => t + len(sub(V[e.a], V[e.b])), 0) > 0.04 && l.reduce((t, e) => t + e.total, 0) / l.length < bar);
  for (const l of lines) if (!good.includes(l)) for (const e of l) e.crest = false;
  // The line becomes soft again at an end that does not meet another line.
  const count = new Map(),
    sharp = new Map(),
    on = new Map(),
    near = new Map(),
    most = (map, v, q) => map.set(v, Math.max(map.get(v) ?? 0, q));
  for (const l of good) for (const e of l) for (const v of [e.a, e.b]) count.set(v, (count.get(v) ?? 0) + 1);
  for (const l of good) {
    const long = l.reduce((t, e) => t + len(sub(V[e.a], V[e.b])), 0),
      soft = Math.min(fade, 0.12 * long),
      left = new Map();
    for (const e of l) for (const v of [e.a, e.b]) left.set(v, count.get(v) === 1 && at[v].every((o) => o.faces.length === 2) ? 0 : 1e9);
    for (let k = 0; k < l.length; k++)
      for (const e of l) {
        const d = len(sub(V[e.a], V[e.b]));
        left.set(e.a, Math.min(left.get(e.a), left.get(e.b) + d));
        left.set(e.b, Math.min(left.get(e.b), left.get(e.a) + d));
      }
    for (const e of l) {
      const d = Math.min(1, (left.get(e.a) + left.get(e.b)) / 2 / soft),
        q = Math.max(0, Math.min(1, (e.total - go * 0.7) / (least - go * 0.7))) * d * d * (3 - 2 * d);
      sharp.set(e.key, q);
      for (const v of [e.a, e.b]) most(on, v, q);
      for (const o of e.run) for (const v of [o.a, o.b]) most(near, v, q);
    }
  }
  for (const v of on.keys()) near.delete(v);
  const to = new Map();
  for (const l of good)
    for (const e of l)
      for (const [v, w] of [
        [e.a, e.b],
        [e.b, e.a],
      ])
        to.set(v, [...(to.get(v) ?? []), w]);
  return { lines: good, sharp, on, near, chain: [...to].filter(([, l]) => l.length === 2).map(([v, [a, b]]) => [a, v, b]) };
}

/** Takes the small waves out of a surface. hold[v]: 1 = this point stays in its place, 0 = free. wave: the size of the waves that go (m). far: how freely the whole surface moves (m). */
export function fair(m, hold, { wave = 0.05, far = 0.15, rounds = 2, steps = 3000, crest, stiff = 0.3, loose = 0.05 } = {}) {
  // crest: { on, near }. The two sides of a round edge go on until they meet in the line `on`, and the points `near` lose their round shape.
  let V = m.V;
  const n = V.length,
    T = triangles(m),
    log = [];
  for (let r = 0; r < rounds; r++) {
    const w = new Map(),
      M = new Float64Array(n),
      N = normals({ V, F: m.F });
    for (const t of T) {
      const p = t.map((v) => V[v]),
        area = len(cross(sub(p[1], p[0]), sub(p[2], p[0]))) / 2;
      for (let k = 0; k < 3; k++) {
        const o = p[k],
          e = sub(p[(k + 1) % 3], o),
          g = sub(p[(k + 2) % 3], o),
          c = Math.max(0.03, Math.min(8, dot(e, g) / (len(cross(e, g)) || 1e-12))) / 2,
          a = t[(k + 1) % 3],
          b = t[(k + 2) % 3],
          key = a < b ? a * 1e7 + b : b * 1e7 + a;
        w.set(key, (w.get(key) ?? 0) + c);
        M[t[k]] += area / 3;
      }
    }
    for (let i = 0; i < n; i++) M[i] = Math.max(M[i], 1e-7);
    const A = new Int32Array(w.size),
      B = new Int32Array(w.size),
      W = new Float64Array(w.size);
    let q = 0;
    for (const [key, c] of w) {
      A[q] = Math.floor(key / 1e7);
      B[q] = key % 1e7;
      W[q++] = c;
    }
    const C = (x, y, u) => {
      y.fill(0);
      for (let e = 0; e < A.length; e++) {
        const d = (x[B[e]] - x[A[e]]) * (u ? W[e] * u[e] : W[e]);
        y[A[e]] += d;
        y[B[e]] -= d;
      }
    };
    const cg = (mul, diag, b, x) => {
      const r0 = new Float64Array(n),
        z = new Float64Array(n),
        p = new Float64Array(n),
        Ap = new Float64Array(n);
      mul(x, Ap);
      let rz = 0,
        b2 = 0;
      for (let i = 0; i < n; i++) {
        r0[i] = b[i] - Ap[i];
        z[i] = r0[i] / diag[i];
        p[i] = z[i];
        rz += r0[i] * z[i];
        b2 += (b[i] * b[i]) / diag[i];
      }
      let s = 0;
      for (; s < steps && rz > 1e-14 * b2; s++) {
        mul(p, Ap);
        let pAp = 0;
        for (let i = 0; i < n; i++) pAp += p[i] * Ap[i];
        const al = rz / pAp;
        let nz = 0;
        for (let i = 0; i < n; i++) {
          x[i] += al * p[i];
          r0[i] -= al * Ap[i];
          z[i] = r0[i] / diag[i];
          nz += r0[i] * z[i];
        }
        const be = nz / rz;
        rz = nz;
        for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i];
      }
      log.push(s);
      return x;
    };
    const X = [0, 1, 2].map((i) => Float64Array.from(V, (p) => p[i])),
      D = X.map((x) => {
        const y = new Float64Array(n);
        C(x, y);
        for (let i = 0; i < n; i++) y[i] /= M[i];
        return y;
      });
    const H = new Float64Array(n);
    for (let i = 0; i < n; i++) H[i] = D[0][i] * N[i][0] + D[1][i] * N[i][1] + D[2][i] * N[i][2];
    const on = (i) => crest?.on.get(i) ?? 0,
      by = (i) => crest?.on.get(i) ?? crest?.near.get(i) ?? 0,
      Mh = Float64Array.from(M, (o, i) => o * (1.001 - by(i))),
      We = Float64Array.from(M, (o, i) => 1.0001 - on(i));
    const t = (wave * wave) / 2,
      u = Float64Array.from(A, (a, e) => (1 - on(a)) * (1 - on(B[e])) * (1 - hold[a] * (1 - by(a))) * (1 - hold[B[e]] * (1 - by(B[e])))),
      sumU = new Float64Array(n),
      sumW = new Float64Array(n);
    for (let e = 0; e < A.length; e++) {
      for (const v of [A[e], B[e]]) {
        sumU[v] += W[e] * u[e];
        sumW[v] += W[e];
      }
    }
    const y0 = new Float64Array(n),
      bh = Float64Array.from(H, (h, i) => h * Mh[i]),
      dh = Float64Array.from(Mh, (o, i) => o + t * sumU[i]);
    const H2 = cg(
      (x, y) => {
        C(x, y0, u);
        for (let i = 0; i < n; i++) y[i] = Mh[i] * x[i] - t * y0[i];
      },
      dh,
      bh,
      Float64Array.from(H),
    );
    // a sharp line is like a thin rod: it does not bend in small waves
    const rod = (crest?.chain ?? []).map(([a, v, b]) => {
      const l = len(sub(V[a], V[v])),
        q = len(sub(V[b], V[v]));
      return [a, v, b, 1 / l, 1 / q, (2 * stiff) / (l + q)];
    });
    const la = Float64Array.from(hold, (h, i) => {
        const a = by(i),
          l = far * (1 - h) + 0.002 * h;
        return (1 - a) ** 2 / l ** 4 + a / loose ** 4;
      }),
      y1 = new Float64Array(n),
      y2 = new Float64Array(n),
      dg = Float64Array.from(M, (o, i) => (We[i] * sumW[i] * sumW[i]) / o + la[i] * o);
    for (let e = 0; e < A.length; e++) {
      dg[A[e]] += (We[B[e]] * W[e] * W[e]) / M[B[e]];
      dg[B[e]] += (We[A[e]] * W[e] * W[e]) / M[A[e]];
    }
    const mul = (x, y) => {
      C(x, y1);
      for (let i = 0; i < n; i++) y1[i] *= We[i] / M[i];
      C(y1, y2);
      for (let i = 0; i < n; i++) y[i] = y2[i] + la[i] * M[i] * x[i];
      for (const [a, v, b, p, q, w] of rod) {
        const d = (p * (x[a] - x[v]) + q * (x[b] - x[v])) * w;
        y[a] += p * d;
        y[b] += q * d;
        y[v] -= (p + q) * d;
      }
    };
    for (const [a, v, b, p, q, w] of rod) {
      dg[a] += p * p * w;
      dg[b] += q * q * w;
      dg[v] += (p + q) ** 2 * w;
    }
    const X2 = X.map((x, k) => {
      const d = Float64Array.from(D[k], (o, i) => (o + (H2[i] - H[i]) * N[i][k]) * We[i]),
        b = new Float64Array(n);
      C(d, b);
      for (let i = 0; i < n; i++) b[i] += la[i] * M[i] * x[i];
      if (rod.length) {
        let c = Float64Array.from(x);
        for (let s = 0; s < 12; s++) {
          const o = Float64Array.from(c);
          for (const [a, v, w, p, q] of rod) o[v] = 0.5 * c[v] + (0.5 * (c[a] * p + c[w] * q)) / (p + q);
          c = o;
        }
        for (const [a, v, g, p, q, w] of rod) {
          const d = (p * (c[a] - c[v]) + q * (c[g] - c[v])) * w;
          b[a] += p * d;
          b[g] += q * d;
          b[v] -= (p + q) * d;
        }
      }
      return cg(mul, dg, b, Float64Array.from(x));
    });
    V = V.map((_, i) => [X2[0][i], X2[1][i], X2[2][i]]);
  }
  const moved = V.map((p, i) => len(sub(p, m.V[i])));
  return { V, moved, log };
}
/** A lookup for points that are near a line. */
function grid(V, size) {
  const g = new Map(),
    key = (p) => (Math.floor(p[0] / size) * 73856093) ^ (Math.floor(p[1] / size) * 19349663) ^ (Math.floor(p[2] / size) * 83492791);
  V.forEach((p, i) => {
    const k = key(p);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(i);
  });
  return { g, size };
}

/** Puts a line on the surface, as you see it from one side. axis: 0 side, 1 top, 2 front or back; way: +1 or -1. */
export function project(m, path, axis, way, { step = 0.004, kinds, below } = {}) {
  const [u, v] = [
      [1, 2],
      [0, 2],
      [0, 1],
    ][axis],
    cell = 0.03,
    g = new Map(),
    { V, T, K, N } = m;
  const lo = [1e9, 1e9],
    hi = [-1e9, -1e9];
  for (const p of path) {
    lo[0] = Math.min(lo[0], p[u]);
    hi[0] = Math.max(hi[0], p[u]);
    lo[1] = Math.min(lo[1], p[v]);
    hi[1] = Math.max(hi[1], p[v]);
  }
  T.forEach((t, n) => {
    if (kinds && !kinds.includes(K[n])) return;
    const a = t.map((i) => V[i]),
      x0 = Math.min(...a.map((p) => p[u])),
      x1 = Math.max(...a.map((p) => p[u])),
      y0 = Math.min(...a.map((p) => p[v])),
      y1 = Math.max(...a.map((p) => p[v]));
    if (x1 < lo[0] || x0 > hi[0] || y1 < lo[1] || y0 > hi[1]) return;
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++)
      for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++) {
        const k = i * 10007 + j;
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(n);
      }
  });
  const out = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i],
      b = path[i + 1],
      n = Math.max(1, Math.round(Math.hypot(b[u] - a[u], b[v] - a[v]) / step));
    for (let s = 0; s < n || (s === n && i + 2 === path.length); s++) {
      const q = a.map((c, k) => c + ((b[k] - c) * s) / n);
      let best = null;
      for (const t of g.get(Math.floor(q[u] / cell) * 10007 + Math.floor(q[v] / cell)) ?? []) {
        const [A, B, C] = T[t].map((k) => V[k]),
          d = (B[u] - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (B[v] - A[v]);
        if (Math.abs(d) < 1e-14) continue;
        const e = ((q[u] - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (q[v] - A[v])) / d,
          f = ((B[u] - A[u]) * (q[v] - A[v]) - (q[u] - A[u]) * (B[v] - A[v])) / d;
        if (e < -1e-6 || f < -1e-6 || e + f > 1 + 1e-6) continue;
        const p = A.map((c, k) => c + (B[k] - c) * e + (C[k] - c) * f);
        if (below !== undefined && p[1] > below) continue;
        if (!best || p[axis] * way > best.p[axis] * way)
          best = { p, n: unit(T[t].reduce((r, k, j) => add(r, N[k], [1 - e - f, e, f][j]), [0, 0, 0])) };
      }
      if (best) out.push(best);
    }
  }
  return out;
}

/** An open line goes on for a short distance at each end, where the gap becomes flat: `w` goes from 1 to 0. Without this, its ends are not clean. */
function longer(line, far = 0.012) {
  const out = line.map((o) => ({ ...o, w: 1 })),
    n = line.length;
  if (n < 2) return out;
  const on = (a, b) => {
    const d = unit(sub(a.p, b.p));
    return [0.5, 1].map((k) => ({ p: add(a.p, d, far * k), n: a.n, w: 1 - k }));
  };
  return [...on(out[0], out[Math.min(n - 1, 3)]).reverse(), ...out, ...on(out[n - 1], out[Math.max(0, n - 4)])];
}

/** For each point near the line: its distance, with a sign for the side, and the direction to the line. */
function field(V, N, line, reach, closed) {
  const { g, size } = grid(V, reach),
    out = new Map(),
    n = line.length;
  for (let i = 0; i + 1 < n + (closed ? 1 : 0); i++) {
    const a = line[i],
      b = line[(i + 1) % n],
      ab = sub(b.p, a.p),
      l2 = dot(ab, ab);
    if (l2 < 1e-14) continue;
    const lo = a.p.map((v, k) => Math.floor((Math.min(v, b.p[k]) - reach) / size)),
      hi = a.p.map((v, k) => Math.floor((Math.max(v, b.p[k]) + reach) / size));
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++)
          for (const v of g.get((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) ?? []) {
            const p = V[v],
              t = Math.max(0, Math.min(1, dot(sub(p, a.p), ab) / l2)),
              q = add(a.p, ab, t),
              r = sub(p, q),
              d3 = len(r);
            if (d3 > reach) continue;
            const old = out.get(v);
            if (old && old.d3 <= d3) continue;
            const nn = unit(
              add(
                a.n.map((c) => c * (1 - t)),
                b.n,
                t,
              ),
            );
            if (dot(nn, N[v]) < 0.2) continue;
            const w = sub(
                r,
                nn.map((c) => c * dot(r, nn)),
              ),
              s = dot(w, cross(ab, nn)) >= 0 ? 1 : -1,
              end = !closed && ((i === 0 && t === 0) || (i + 2 === n && t === 1));
            out.set(v, { d3, d: len(w) * s, to: unit(w).map((c) => -c), end, w: (a.w ?? 1) * (1 - t) + (b.w ?? 1) * t });
          }
  }
  return out;
}

/** Cuts all triangles along the places where the value is equal to the level. value(v) gives undefined far from the line. */
function slice(m, value, set, level) {
  const { V, N, T, K } = m,
    made = new Map(),
    eps = 0.00012,
    T2 = [],
    K2 = [];
  const mid = (a, b) => {
    const k = a < b ? a * 1e7 + b : b * 1e7 + a;
    if (made.has(k)) return made.get(k);
    const da = value(a),
      db = value(b),
      t = (level - da) / (db - da);
    const id = V.length;
    V.push(
      add(
        V[a].map((c) => c * (1 - t)),
        V[b],
        t,
      ),
    );
    N.push(
      unit(
        add(
          N[a].map((c) => c * (1 - t)),
          N[b],
          t,
        ),
      ),
    );
    set(id, level, a, b);
    made.set(k, id);
    return id;
  };
  T.forEach((t, n) => {
    const d = t.map(value);
    if (d.some((v) => v === undefined)) {
      T2.push(t);
      K2.push(K[n]);
      return;
    }
    const s = d.map((v) => (Math.abs(v - level) < eps ? 0 : Math.sign(v - level)));
    if (!(s.includes(1) && s.includes(-1))) {
      T2.push(t);
      K2.push(K[n]);
      return;
    }
    const zero = s.indexOf(0);
    if (zero >= 0) {
      const [a, b, c] = [0, 1, 2].map((k) => t[(zero + k) % 3]),
        x = mid(b, c);
      T2.push([a, b, x], [a, x, c]);
      K2.push(K[n], K[n]);
      return;
    }
    const one = s.findIndex((v) => s.filter((w) => w === v).length === 1),
      [a, b, c] = [0, 1, 2].map((k) => t[(one + k) % 3]),
      x = mid(a, b),
      y = mid(a, c);
    T2.push([a, x, y]);
    if (len(sub(V[x], V[c])) < len(sub(V[y], V[b]))) T2.push([x, b, c], [x, c, y]);
    else T2.push([x, b, y], [b, c, y]);
    K2.push(K[n], K[n], K[n]);
  });
  m.T = T2;
  m.K = K2;
}

/**
 * cuts: [{ line: [{ p, n }], closed, one, levels: [[distance, depth, lean]], inner: { to, kind, only } }]
 * `levels` go from the line to the outside: depth is how far the surface goes in there (m), lean is the angle of its normal to the line (degrees).
 * All triangles nearer than `inner.to` get the material `inner.kind`. one: +1 or -1 uses only that side of the line.
 */
export function cut(m, cuts) {
  const R = 0.05;
  cuts = cuts.map((c) => (c.closed ? c : { ...c, line: longer(c.line) }));
  cuts.forEach((c, n) => {
    const reach = c.levels.at(-1)[0] + R,
      f = field(m.V, m.N, c.line, reach, c.closed),
      put = (id, level, a, b) =>
        f.set(id, { d: Math.abs(level) * (Math.sign(level) || 1), to: unit(add(f.get(a).to, f.get(b).to)), end: f.get(a).end && f.get(b).end });
    if (!c.one)
      slice(
        m,
        (v) => {
          const o = f.get(v);
          return !o || o.end ? undefined : o.d;
        },
        put,
        0,
      );
    for (const [u] of c.levels)
      if (u > 0)
        for (const s of c.one ? [c.one] : [1, -1])
          slice(
            m,
            (v) => {
              const o = f.get(v);
              return !o ? undefined : o.end || Math.abs(o.d) < 1e-6 ? Math.abs(o.d) : o.d * s;
            },
            (id, l, a, b) => put(id, l * (f.get(a).end || f.get(b).end ? 1 : s), a, b),
            u,
          );
    c.known = f;
  });
  // the places are final now: find the distance of each point to each line again
  const depth = new Float64Array(m.V.length),
    lean = new Float64Array(m.V.length),
    to = new Array(m.V.length),
    K = [...m.K],
    won = new Set(); // a frame stays whole where a gap ends at it
  cuts.forEach((c) => {
    const reach = c.levels.at(-1)[0] + 0.002,
      f = field(m.V, m.N, c.line, reach + 0.01, c.closed);
    for (const [v, o] of c.known) if (f.has(v)) f.get(v).d = o.d; // the exact value of a point that this line made
    const at = (v) => {
        const o = f.get(v);
        return !o || (c.one && o.d * c.one < -1e-5) ? undefined : Math.abs(o.d);
      },
      L = c.levels;
    for (const v of f.keys()) {
      const u = at(v);
      if (u === undefined || u >= L.at(-1)[0]) continue;
      let k = L.findIndex((l) => u <= l[0] + 1e-5);
      if (k < 0) k = L.length - 1;
      const w = f.get(v).w,
        a = L[Math.max(0, k - 1)],
        b = L[k],
        t = b[0] === a[0] ? 1 : Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))),
        d = (a[1] + (b[1] - a[1]) * t) * w;
      if (c.wins && u <= c.inner.to + 1e-4 ? true : !won.has(v) && (Math.abs(d) > Math.abs(depth[v]) || !to[v])) {
        if (c.wins && u <= c.inner.to + 1e-4) won.add(v);
        depth[v] = d;
        lean[v] = (a[2] + (b[2] - a[2]) * t) * w;
        to[v] = f.get(v).to;
      }
    }
    if (c.inner)
      m.T.forEach((t, n) => {
        if (c.inner.only && !c.inner.only.includes(m.K[n])) return;
        const d = t.map(at);
        if (d.every((u) => u !== undefined && u <= c.inner.to + 2e-4) && t.every((v) => f.get(v).w > 0.3) && d.some((u) => u < c.inner.to - 2e-4))
          K[n] = c.inner.kind;
      });
  });
  const V = m.V.map((p, v) => (depth[v] ? add(p, m.N[v], -depth[v]) : p)),
    N = m.N.map((n, v) =>
      lean[v]
        ? unit(
            add(
              n.map((c) => c * Math.cos((lean[v] * Math.PI) / 180)),
              to[v],
              Math.sin((lean[v] * Math.PI) / 180),
            ),
          )
        : n,
    );
  return { V, N, T: m.T, K };
}

/** Makes each sharp line a narrow round edge that catches the light: `size` is its width on each side (m). */
function bevel(m, crest, size) {
  const { V, N, T, K } = m,
    on = new Map(),
    made = new Map();
  for (const [a, b, s] of crest)
    for (const [v, w] of [
      [a, b],
      [b, a],
    ]) {
      if (!on.has(v)) on.set(v, { to: [], s: 0 });
      const o = on.get(v);
      o.to.push(w);
      o.s = Math.max(o.s, s);
    }
  const far = (p, v) =>
    Math.min(
      ...on.get(v).to.map((w) => {
        const d = sub(V[w], V[v]),
          t = Math.max(0, Math.min(1, dot(sub(p, V[v]), d) / dot(d, d)));
        return len(sub(p, add(V[v], d, t)));
      }),
    );
  const cutAt = (a, b) => {
    const k = a * 1e7 + b;
    if (!made.has(k)) {
      const t = Math.min(0.5, (size * on.get(a).s) / Math.max(1e-6, far(V[b], a)));
      made.set(k, V.length);
      V.push(
        add(
          V[a].map((c) => c * (1 - t)),
          V[b],
          t,
        ),
      );
      N.push(N[b]);
    }
    return made.get(k);
  };
  const T2 = [],
    K2 = [];
  T.forEach((t, n) => {
    const s = t.map((v) => on.has(v)),
      count = s.filter(Boolean).length,
      put = (...l) => {
        for (const q of l) {
          T2.push(q);
          K2.push(K[n]);
        }
      };
    if (!count || count === 3) return put(t);
    const one = s.findIndex((v) => v === (count === 1)),
      [a, b, c] = [0, 1, 2].map((k) => t[(one + k) % 3]);
    if (count === 1) {
      const x = cutAt(a, b),
        y = cutAt(a, c);
      put([a, x, y], [x, b, c], [x, c, y]);
    } else {
      const x = cutAt(b, a),
        y = cutAt(c, a);
      put([a, x, y], [x, b, c], [x, c, y]);
    }
  });
  const V2 = [...V];
  for (const [v, { s }] of on) {
    const around = [...made].filter(([k]) => Math.floor(k / 1e7) === v).map(([, i]) => V[i]);
    if (around.length < 2) continue;
    const mid = [0, 1, 2].map((i) => around.reduce((q, p) => q + p[i], 0) / around.length),
      d = sub(mid, V[v]);
    V2[v] = add(V[v], N[v], dot(d, N[v]) * 0.45 * s);
  }
  return { V: V2, N, T: T2, K: K2 };
}

/** The lines where two materials meet, as closed or open lists of points. */
export function borders(m, kindA, kindB) {
  const side = new Map();
  m.T.forEach((t, n) =>
    t.forEach((a, k) => {
      const b = t[(k + 1) % 3];
      side.set(a * 1e7 + b, m.K[n]);
    }),
  );
  const next = new Map();
  for (const [key, k] of side) {
    if (k !== kindA) continue;
    const a = Math.floor(key / 1e7),
      b = key % 1e7,
      o = side.get(b * 1e7 + a);
    if (kindB === null ? o === undefined : o === kindB) next.set(a, b);
  }
  const out = [];
  while (next.size) {
    let a = next.keys().next().value;
    const ids = [a];
    while (next.has(a)) {
      const b = next.get(a);
      next.delete(a);
      ids.push(b);
      a = b;
    }
    const closed = ids[0] === ids.at(-1);
    if (closed) ids.pop();
    out.push({ closed, ids, line: ids.map((v) => ({ p: m.V[v], n: m.N[v] })) });
  }
  return out;
}
const inBox = (p, [lo, hi]) => p.every((v, k) => (k ? v : Math.abs(v)) >= lo[k] && (k ? v : Math.abs(v)) <= hi[k]);
/** Makes an opening round, and puts a flat cover in it. { box, r, reach, cover: { gap, dome, notches, notch, kind } } */
function roundHole(m, { box, r, reach = 0.05 }) {
  const T = triangles(m),
    b = { V: m.V, T, K: T.map(() => 1), N: normals(m) },
    out = [];
  for (const o of borders(b, 1, null)) {
    const P = o.line.map((q) => q.p),
      mid = [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / P.length);
    if (!o.closed || !inBox(mid, box)) continue;
    const c = mid;
    let n = [0, 0, 0];
    P.forEach((p, i) => {
      n = add(n, cross(sub(p, mid), sub(P[(i + 1) % P.length], mid)));
    });
    n = unit(n).map((v) => -v);
    if (dot(n, o.line[0].n) < 0) n = n.map((v) => -v);
    const flat = (p) => {
        const d = sub(p, c);
        return add(d, n, -dot(d, n));
      },
      far = (p) => Math.min(...P.map((q) => len(sub(p, q))));
    const V = m.V.map((p) => {
      const d = flat(p),
        l = len(d);
      if (l > r + 2 * reach || Math.abs(dot(sub(p, c), n)) > 0.08) return p;
      const e = far(p);
      if (e >= reach) return p;
      const k = P.reduce((a, q) => (len(sub(q, p)) < len(sub(a, p)) ? q : a)),
        fk = flat(k),
        t = (1 - e / reach) ** 2 * (1 + (2 * e) / reach);
      return add(p, unit(fk), (r - len(fk)) * t);
    });
    m.V = V;
    const line = o.ids.map((v) => V[v]);
    out.push({ c: add(c, n, line.reduce((s, p) => s + dot(sub(p, c), n), 0) / line.length), n, r });
  }
  return out;
}
/** The cover of a round opening: a shallow dome with a narrow round edge, a side that goes in, and a dark ring behind it. */
function coverOf({ c, n, r }, { gap: g = 0.003, dome = 0.006, out = 0, notches = 0, notch = 0.004, start = 90, kind = 'paint', back = 'gap' } = {}) {
  const u = unit(cross([0, 1, 0], n)),
    v = cross(n, u),
    N0 = 96,
    parts = {},
    R = r - g,
    at = (a, q, h) => add(add(add(c, u, Math.cos(a) * q), v, Math.sin(a) * q), n, h);
  const edge = (a) => {
    let k = 0;
    for (let i = 0; i < notches; i++) {
      let d = (((a * 180) / Math.PI - start - (360 * i) / notches + 540) % 360) - 180;
      d = Math.abs(d) / 7;
      if (d < 1) k = Math.max(k, (1 + Math.cos(Math.PI * d)) / 2);
    }
    return R - notch * k;
  };
  const rings = [
    [1, -0.012, 90],
    [1, -0.0022, 90],
    [0.996, -0.0008, 50],
    [0.984, 0, 8],
    ...[0.85, 0.7, 0.5, 0.3, 0.12].map((q) => [q, dome * (1 - q * q), 0]),
  ];
  const V = [],
    N = [],
    T = [];
  rings.forEach(([q, h, lean]) => {
    for (let i = 0; i < N0; i++) {
      const a = (i / N0) * 2 * Math.PI,
        e = edge(a) * q,
        dir = unit(sub(at(a, 1, 0), c)),
        s = lean ? (lean * Math.PI) / 180 : Math.atan((2 * dome * q) / R);
      V.push(at(a, e, h + out - (lean ? 0 : dome * (1 - 0.984 ** 2))));
      N.push(
        unit(
          add(
            n.map((w) => w * Math.cos(s)),
            dir,
            Math.sin(s),
          ),
        ),
      );
    }
  });
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < N0; i++) {
      const a = k * N0 + i,
        b = k * N0 + ((i + 1) % N0),
        e = a + N0,
        f = b + N0;
      T.push([a, b, f], [a, f, e]);
    }
  const mid = V.length;
  V.push(add(c, n, dome + out));
  N.push(n);
  for (let i = 0; i < N0; i++) T.push([mid - N0 + i, mid - N0 + ((i + 1) % N0), mid]);
  parts[kind] = { V, N, T };
  const W = [],
    M = [],
    S = [];
  for (const q of [r + 0.006, R * 0.9])
    for (let i = 0; i < N0; i++) {
      W.push(at((i / N0) * 2 * Math.PI, q, -0.0115));
      M.push(n);
    }
  for (let i = 0; i < N0; i++) {
    const b = (i + 1) % N0;
    S.push([i, b, N0 + b], [i, N0 + b, N0 + i]);
  }
  parts[back] = { V: W, N: M, T: S };
  return parts;
}
/**
 * The openings of the surface in a box. Each one is a function that gives its outline, `rings` rows of faces to the outside from its open edge: the edge is
 * deep in the car, and the cover of a lamp is near the front. Places where the rows are not regular are left out.
 */
function outlines(m, { box, rings = 0 }) {
  const T = triangles(m),
    face = new Map(),
    middle = (l) => [0, 1, 2].map((i) => l.reduce((t, q) => t + q.p[i], 0) / l.length);
  m.F.forEach((f, n) => f.forEach((v, k) => face.set(v * 1e7 + f[(k + 1) % f.length], n)));
  return borders({ V: m.V, T, K: m.F.flatMap((f, n) => (f.length === 4 ? [m.K[n], m.K[n]] : [m.K[n]])), N: m.V }, 'paint', null)
    .filter((o) => inBox(middle(o.line), box))
    .map(({ ids }) => (at) => {
      const ring = ids.map((a, i) => {
        const row = [a];
        let b = ids[(i + 1) % ids.length];
        for (let v = a; row.length <= Math.ceil(rings);) {
          const f = m.F[face.get(v * 1e7 + b)];
          if (f?.length !== 4) return null;
          const k = f.indexOf(v);
          [v, b] = [f[(k + 3) % 4], f[(k + 2) % 4]];
          row.push(v);
        }
        const P = row.map(at),
          k = Math.min(Math.floor(rings), P.length - 2),
          steps = P.slice(1).map((p, j) => sub(p, P[j]));
        for (let j = 1; j < k; j++) if (dot(unit(steps[j]), unit(steps[j - 1])) < 0.93) return null;
        return rings ? add(P[k], steps[k], rings - k) : P[0];
      });
      let line = ring.filter(Boolean);
      for (let t = 0; t < 2; t++)
        line = line.map((p, i) =>
          add(
            add(
              p.map((c) => c / 2),
              line.at(i - 1),
              0.25,
            ),
            line[(i + 1) % line.length],
            0.25,
          ),
        );
      return line.map((p) => ({ p }));
    });
}
/** A lamp in an opening of the front: a clear cover from edge to edge, a reflector behind it with the fine waves of pressed glass, a dark seal around it and dark lines that divide it. */
function lampOf(
  line,
  {
    bulge = 0.004,
    deep = 0.012,
    bowl = 0.035,
    bulb = 0.011,
    flutes = 0.007,
    wave = 0.00022,
    seal = 0.005,
    lines = [],
    cover = 'cover',
    reflector = 'reflector',
    dark = 'gap',
  },
) {
  const side = Math.sign(line[0].p[0]),
    L = line.map((q) => [q.p[0] * side, q.p[1], q.p[2]]),
    n = L.length,
    xs = L.map((p) => p[0]),
    x0 = Math.min(...xs) + 0.0008,
    x1 = Math.max(...xs) - 0.0008,
    parts = {};
  const column = (x) => {
    const hit = [];
    L.forEach((a, i) => {
      const b = L[(i + 1) % n];
      if ((a[0] - x) * (b[0] - x) < 0) {
        const t = (x - a[0]) / (b[0] - a[0]);
        hit.push([x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    });
    hit.sort((a, b) => a[1] - b[1]);
    return [hit[0], hit.at(-1)];
  };
  const sheet = (from, to, cols, rows, lift) => {
    // rows of points from the lower edge to the upper edge
    const P = [];
    for (let i = 0; i <= cols; i++) {
      const t = i / cols,
        c = from === x0 && to === x1 ? ((1 - Math.cos(Math.PI * t)) / 2) * 0.35 + t * 0.65 : t,
        x = from + (to - from) * c,
        [a, b] = column(Math.max(x0, Math.min(x1, x)));
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        P.push([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * v + (k === 2 ? bulge * 4 * v * (1 - v) : 0)));
      }
    }
    const id = (i, j) => i * (rows + 1) + j,
      normal = (i, j) =>
        unit(
          cross(
            sub(P[id(Math.min(cols, i + 1), j)], P[id(Math.max(0, i - 1), j)]),
            sub(P[id(i, Math.min(rows, j + 1))], P[id(i, Math.max(0, j - 1))]),
          ),
        ),
      V = [],
      N = [],
      T = [];
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rows; j++) {
        let m = normal(i, j);
        if (m[2] < 0) m = m.map((v) => -v);
        V.push(lift(P[id(i, j)], m));
      }
    const Q = V;
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rows; j++) {
        let m = unit(
          cross(
            sub(Q[id(Math.min(cols, i + 1), j)], Q[id(Math.max(0, i - 1), j)]),
            sub(Q[id(i, Math.min(rows, j + 1))], Q[id(i, Math.max(0, j - 1))]),
          ),
        );
        if (m[2] < -0.2 || (m[2] < 0 && m[0] < 0)) m = m.map((v) => -v);
        N.push(m);
      }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) T.push([id(i, j), id(i + 1, j), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i, j + 1)]);
    return { V, N, T };
  };
  const put = (kind, { V, N, T }) => {
    const o = (parts[kind] ??= { V: [], N: [], T: [] }),
      at = o.V.length;
    o.V.push(...V.map((p) => [p[0] * side, p[1], p[2]]));
    o.N.push(...N.map((p) => [p[0] * side, p[1], p[2]]));
    o.T.push(...T.map((t) => (side > 0 ? t : [t[0], t[2], t[1]]).map((v) => v + at)));
  };
  put(
    cover,
    sheet(x0, x1, 90, 12, (p, m) => add(p, m, -0.0015)),
  );
  const ends = [x0, ...lines.map(([x]) => x), x1].sort((a, b) => a - b); // between two dark lines there is one bowl, with a bulb in its middle
  for (let i = 1; i < ends.length; i++) {
    const a = ends[i - 1],
      b = ends[i],
      c = (a + b) / 2,
      [low, high] = column(c),
      half = (high[1] - low[1]) / 2,
      mid = low.map((v, k) => (v + high[k]) / 2);
    const depth = (p) => deep + bowl * Math.max(0, 1 - ((p[0] - c) / ((b - a) / 2)) ** 2) * Math.max(0, 1 - ((p[1] - mid[1]) / half) ** 2);
    put(
      reflector,
      sheet(a, b, Math.round((b - a) / flutes) * 6, 12, (p) => add(p, [0.35, 0, 0.94], wave * Math.sin((p[0] / flutes) * 2 * Math.PI) - depth(p))),
    );
    const B = { V: [], N: [], T: [] },
      at = add(mid, [0.35, 0, 0.94], -depth(mid) + bulb * 0.8),
      R = 8,
      S = 16; // the bulb: half a ball
    for (let j = 0; j <= R; j++)
      for (let k = 0; k <= S; k++) {
        const u = (j / R) * Math.PI * 0.6,
          w = (k / S) * 2 * Math.PI,
          m = [Math.sin(u) * Math.cos(w), Math.sin(u) * Math.sin(w), Math.cos(u)],
          r = [m[0] * 0.94 + m[2] * 0.35, m[1], m[2] * 0.94 - m[0] * 0.35];
        B.V.push(add(at, r, bulb));
        B.N.push(r);
      }
    for (let j = 0; j < R; j++)
      for (let k = 0; k < S; k++) {
        const q = j * (S + 1) + k;
        B.T.push([q, q + S + 1, q + S + 2], [q, q + S + 2, q + 1]);
      }
    put(reflector, B);
  }
  for (const [x, w] of lines)
    put(
      dark,
      sheet(x - w / 2, x + w / 2, 2, 12, (p, m) => add(p, m, -0.003)),
    );
  const mid = [0, 1, 2].map((i) => L.reduce((t, p) => t + p[i], 0) / n),
    R = { V: [], N: [], T: [] }; // the seal
  L.forEach((p, i) => {
    const a = L[(i + n - 2) % n],
      b = L[(i + 2) % n],
      t = unit(sub(b, a)),
      out = unit([0.35, 0, 1]);
    let q = unit(cross(out, t));
    if (dot(q, sub(mid, p)) < 0) q = q.map((v) => -v);
    R.V.push(add(p, out, -0.0012), add(add(p, q, seal), out, -0.0008));
    R.N.push(out, out);
  });
  for (let i = 0; i < n; i++) {
    const a = 2 * i,
      b = 2 * ((i + 1) % n),
      f = [a, b, b + 1],
      c = cross(sub(R.V[f[1]], R.V[f[0]]), sub(R.V[f[2]], R.V[f[0]]));
    R.T.push(
      ...(c[2] + 0.35 * c[0] > 0
        ? [
            [a, b, b + 1],
            [a, b + 1, a + 1],
          ]
        : [
            [a, b + 1, b],
            [a, a + 1, b + 1],
          ]),
    );
  }
  put(dark, R);
  return parts;
}
/** The edge of a gap: half its width, and how round its edge is. */
export const gap = (half, round = 0.003, deep = 0.008) => [
  [0, deep, 0],
  [half * 0.8, deep, 30],
  [half, round * 0.75, 72],
  [half + round * 0.3, round * 0.32, 46],
  [half + round * 0.7, round * 0.08, 20],
  [half + round * 1.15, 0, 0],
];
export function rebuild(m, cfg, log = () => {}) {
  const holes = (cfg.holes ?? []).flatMap((h) => roundHole(m, h).map((o) => [o, h]));
  const { hold: [from, to] = [9, 14], free = [], keep = [], wave, far, rounds, stiff, loose } = cfg.fair,
    E = edges(m),
    fn = m.F.map((f) => faceNormal(m.V, f)),
    sharp = new Float64Array(m.V.length);
  for (const e of E.values()) {
    const d =
      e.faces.length === 2 && m.K[e.faces[0]] === m.K[e.faces[1]]
        ? (Math.acos(Math.max(-1, Math.min(1, dot(fn[e.faces[0]], fn[e.faces[1]])))) * 180) / Math.PI
        : 90;
    for (const v of [e.a, e.b]) sharp[v] = Math.max(sharp[v], d);
  }
  const hold = sharp.map((s, v) => {
    const f = free.find((o) => inBox(m.V[v], o.box)),
      lim = f?.hold ?? [from, to];
    return keep.some((b) => inBox(m.V[v], b)) ? 1 : Math.max(0, Math.min(1, (s - lim[0]) / (lim[1] - lim[0])));
  });
  for (const { at, to, stop = 20 } of cfg.pick ?? [])
    for (const sign of [1, -1]) {
      // a part of the body gets its own material: all faces around a point, up to the line where the surface turns inward
      const from = [at[0] * sign, at[1], at[2]],
        mid = (f) => [0, 1, 2].map((i) => f.reduce((q, v) => q + m.V[v][i], 0) / f.length),
        by = m.F.map(() => []);
      let best = 0;
      m.F.forEach((f, n) => {
        if (len(sub(mid(f), from)) < len(sub(mid(m.F[best]), from))) best = n;
      });
      for (const e of E.values())
        if (e.faces.length === 2) {
          const [f, g] = e.faces,
            c = cross(fn[f], fn[g]),
            i = m.F[f].indexOf(e.a),
            way = m.F[f][(i + 1) % m.F[f].length] === e.b ? 1 : -1,
            turn = (Math.atan2(dot(c, unit(sub(m.V[e.b], m.V[e.a]))) * way, dot(fn[f], fn[g])) * 180) / Math.PI;
          if (turn > -stop) {
            by[f].push(g);
            by[g].push(f);
          }
        }
      const seen = new Set([best]),
        list = [best];
      while (list.length)
        for (const g of by[list.pop()])
          if (!seen.has(g)) {
            seen.add(g);
            list.push(g);
          }
      log(`${to}: ${seen.size} faces`);
      if (seen.size > 2000) throw new Error(`The part ${to} has no edge.`);
      for (const n of seen) m.K[n] = to;
    }
  const zones = cfg.sharp ?? [],
    crest = zones.length
      ? crests(m, { ...cfg.edge, where: (p) => zones.some((b) => inBox(p, b)) && !(cfg.soft ?? []).some((b) => inBox(p, b)) })
      : null;
  if (crest) {
    log(`${crest.lines.length} sharp lines`);
  }
  const r = fair(m, hold, { wave, far, rounds, crest, stiff, loose });
  log(`smoothing: the largest move is ${(Math.max(...r.moved) * 1000).toFixed(1)} mm`);
  if (cfg.report)
    r.moved
      .map((d, v) => [d, v])
      .sort((a, b) => b[0] - a[0])
      .filter(([, v], k, l) => l.slice(0, k).every(([, w]) => len(sub(m.V[v], m.V[w])) > 0.08))
      .slice(0, cfg.report)
      .forEach(([d, v]) => log((d * 1000).toFixed(1), 'mm at', m.V[v].map((c) => c.toFixed(3)).join(' ')));
  const s = subdivide({ ...m, V: r.V }, crest ? (e, key) => crest.sharp.get(key) ?? 0 : undefined),
    cuts = [];
  let b = { V: s.V, T: triangles(s), K: s.K.flatMap((k) => [k, k]), N: normals(s) };
  if (crest) b = bevel(b, s.crest, cfg.bevel ?? 0.003);
  for (const g of cfg.gaps ?? [])
    for (const way of g.whole ? ['whole'] : g.both === false ? [0] : g.only === 'right' ? [-1] : g.only === 'left' ? [1] : [1, -1]) {
      const place = (way) =>
        (g.parts ?? [g]).flatMap(({ from, path, below }) => {
          const axis = { side: 0, top: 1, front: 2, back: 2 }[from],
            p = path.map(([x, y, z]) => [way ? x * way : x, y, z]);
          return project(b, g.closed ? [...p, p[0]] : p, axis, axis === 0 ? way : from === 'back' ? -1 : 1, { kinds: g.on ?? ['paint'], below });
        });
      const line = way === 'whole' ? [...place(1), ...place(-1).reverse().slice(1)] : place(way);
      if (g.closed) line.pop();
      if (line.length < 2) throw new Error('A gap is not on the body.');
      cuts.push({
        line,
        closed: g.closed,
        levels: g.levels ?? gap((g.width ?? 0.004) / 2, g.round, g.deep),
        inner: g.kind === null ? null : { to: g.to ?? (g.width ?? 0.004) / 2, kind: g.kind ?? 'gap', only: g.on ?? ['paint'] },
      });
    }
  for (const f of cfg.frames ?? [])
    for (const o of borders(b, f.between[0], f.between[1])) {
      const mid = [0, 1, 2].map((i) => (Math.min(...o.line.map((q) => q.p[i])) + Math.max(...o.line.map((q) => q.p[i]))) / 2);
      if (f.box && !inBox(mid, f.box)) continue;
      // `even` (m) takes the corners out of the line between the two materials, and the frame then covers both sides of it
      let line = o.line;
      if (f.even) {
        const gap2 = f.even ** 2 / 2;
        for (let t = 0; t < gap2;) {
          const P = line.map((q) => q.p),
            n = P.length,
            step = Math.min(...P.map((p, i) => len(sub(p, P[(i + 1) % n])))) ** 2;
          line = line.map((q, i) => {
            const a = P[(i + n - 1) % n],
              b = P[(i + 1) % n],
              l = 1 / Math.max(1e-4, len(sub(a, q.p))),
              r = 1 / Math.max(1e-4, len(sub(b, q.p)));
            return { ...q, p: q.p.map((c, k) => c * 0.5 + (0.5 * (a[k] * l + b[k] * r)) / (l + r)) };
          });
          t += Math.max(step, 4e-6) * 2;
        }
      }
      cuts.push({
        wins: true,
        line,
        closed: o.closed,
        one: f.even ? undefined : -1,
        levels: f.levels,
        inner: { to: f.to, kind: f.kind, only: f.even ? f.between : [f.between[0]] },
      });
    }
  const place = (v) => s.V[s.from[v]], // where a point of the file is now
    lamps = (cfg.lamps ?? []).flatMap((l) => outlines(m, l).map((o) => lampOf(o(place), l)));
  log(`${cuts.length} cuts in ${b.T.length} triangles`);
  const out = cut(b, cuts);
  for (const { from: a, to: k, box, side } of cfg.rename ?? [])
    out.T.forEach((t, n) => {
      if (
        out.K[n] === a &&
        (!side || Math.abs(out.N[t[0]][0]) > 0.6) &&
        (!box ||
          inBox(
            [0, 1, 2].map((i) => t.reduce((q, v) => q + out.V[v][i], 0) / 3),
            box,
          ))
      )
        out.K[n] = k;
    });
  for (const own of [...holes.map(([o, h]) => coverOf(o, h.cover)), ...lamps])
    for (const [kind, c] of Object.entries(own)) {
      const at = out.V.length;
      out.V.push(...c.V);
      out.N.push(...c.N);
      for (const t of c.T) {
        out.T.push(t.map((v) => v + at));
        out.K.push(kind);
      }
    }
  return out;
}

/** Does the work on the parts of a document. cfg.nodes: { name of a node: kind }, and the kinds are `paint`, `frame` and `glass`. cfg.materials: { kind: name of a material }. */
export function panelBody(doc, cfg, log = console.log) {
  const root = doc.getRoot(),
    parts = [],
    prims = [];
  for (const [name, kind] of Object.entries(cfg.nodes)) {
    const node = root.listNodes().find((n) => n.getName() === name);
    if (!node) throw new Error(`car.json names a part that the model does not have: ${name}`);
    for (const p of node.getMesh().listPrimitives()) {
      const at = p.getAttribute('POSITION');
      parts.push({ kind, pos: Array.from({ length: at.getCount() }, (_, i) => at.getElement(i, [])), idx: [...p.getIndices().getArray()] });
      prims.push([node.getMesh(), p, kind]);
    }
  }
  const o = rebuild(weld(parts), cfg, log),
    mesh = prims[0][0],
    buffer = root.listBuffers()[0],
    old = Object.fromEntries(prims.map(([, p, kind]) => [kind, p.getMaterial()]));
  for (const [, p] of prims) p.dispose();
  const put = (to, kind, { V, N, T }, same) => {
    const id = new Map(),
      v = [],
      n = [],
      index = new Uint32Array(
        T.flatMap((t) =>
          t.map((i) => {
            if (!id.has(i)) {
              id.set(i, id.size);
              v.push(...V[i]);
              n.push(...N[i]);
            }
            return id.get(i);
          }),
        ),
      );
    const name = cfg.materials?.[kind] ?? kind,
      accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const look = same ?? old[kind] ?? root.listMaterials().find((m) => m.getName() === name) ?? doc.createMaterial(name);
    to.addPrimitive(
      doc
        .createPrimitive()
        .setAttribute('POSITION', accessor('VEC3', new Float32Array(v)))
        .setAttribute('NORMAL', accessor('VEC3', new Float32Array(n)))
        .setIndices(accessor('SCALAR', index))
        .setMaterial(look),
    );
  };
  for (const kind of new Set(o.K)) put(mesh, kind, { ...o, T: o.T.filter((_, n) => o.K[n] === kind) });
  for (const [names, own] of cfg.more ?? [])
    for (const name of names) {
      const node = root.listNodes().find((n) => n.getName() === name);
      if (!node) throw new Error(`car.json names a part that the model does not have: ${name}`);
      for (const p of node.getMesh().listPrimitives()) {
        const at = p.getAttribute('POSITION'),
          look = p.getMaterial(),
          r = rebuild(
            weld([
              { kind: 'paint', pos: Array.from({ length: at.getCount() }, (_, i) => at.getElement(i, [])), idx: [...p.getIndices().getArray()] },
            ]),
            {
              sharp: [
                [
                  [0, -1, -9],
                  [9, 9, 9],
                ],
              ],
              ...own,
              fair: { ...own.fair },
            },
          );
        p.dispose();
        put(node.getMesh(), 'paint', r, look);
      }
    }
  return o;
}
