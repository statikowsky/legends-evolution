// Draws the chrome logo from our own letter lines, and writes brand/logo.png, and the logo and the icons in public/.
// Use: node brand/logo.mjs
// The letters follow the style of old car badges, but no letter is a copy of a badge or of a font.
import sharp from 'sharp';

const Q = 3; // The drawing is three times larger than the picture, for smooth edges.
const n = (v) => v.toFixed(1);

// Wide letters with slab ends. b: base line, t: top, w: width.
const grid = (b, t, w) => [(k) => n(k * w), (k) => n(t + k * (b - t))];
const letters = {
  L: (b, t, w) => { const [x, y] = grid(b, t, w); return `M0 ${y(0)}H${x(0.44)}M${x(0.22)} ${y(0)}V${y(1)}M0 ${y(1)}H${x(1)}V${y(0.7)}`; },
  E: (b, t, w) => { const [x, y] = grid(b, t, w); return `M0 ${y(0)}H${x(1)}V${y(0.2)}M${x(0.2)} ${y(0)}V${y(1)}M${x(0.2)} ${y(0.5)}H${x(0.74)}M0 ${y(1)}H${x(1)}V${y(0.8)}`; },
  G: (b, t, w) => { const [x, y] = grid(b, t, w); return `M${x(0.96)} ${y(0.3)}V${y(0.22)}C${x(0.96)} ${y(0.06)} ${x(0.8)} ${y(0)} ${x(0.52)} ${y(0)}C${x(0.18)} ${y(0)} 0 ${y(0.18)} 0 ${y(0.5)}C0 ${y(0.82)} ${x(0.18)} ${y(1)} ${x(0.52)} ${y(1)}C${x(0.8)} ${y(1)} ${x(0.96)} ${y(0.95)} ${x(0.96)} ${y(0.8)}V${y(0.58)}H${x(0.58)}`; },
  N: (b, t, w) => { const [x, y] = grid(b, t, w); return `M0 ${y(0)}H${x(0.17)}L${x(0.83)} ${y(1)}V${y(0)}M${x(0.17)} ${y(0)}V${y(1)}M0 ${y(1)}H${x(0.34)}M${x(0.66)} ${y(0)}H${x(1)}`; },
  D: (b, t, w) => { const [x, y] = grid(b, t, w); return `M0 ${y(0)}H${x(0.5)}C${x(0.84)} ${y(0)} ${x(1)} ${y(0.2)} ${x(1)} ${y(0.5)}C${x(1)} ${y(0.8)} ${x(0.84)} ${y(1)} ${x(0.5)} ${y(1)}H0M${x(0.2)} ${y(0)}V${y(1)}`; },
  S: (b, t, w) => { const [x, y] = grid(b, t, w); return `M${x(0.96)} ${y(0.28)}V${y(0.2)}C${x(0.96)} ${y(0.05)} ${x(0.8)} ${y(0)} ${x(0.5)} ${y(0)}C${x(0.18)} ${y(0)} ${x(0.03)} ${y(0.07)} ${x(0.03)} ${y(0.25)}C${x(0.03)} ${y(0.44)} ${x(0.2)} ${y(0.48)} ${x(0.5)} ${y(0.5)}C${x(0.82)} ${y(0.52)} ${x(1)} ${y(0.57)} ${x(1)} ${y(0.76)}C${x(1)} ${y(0.94)} ${x(0.83)} ${y(1)} ${x(0.5)} ${y(1)}C${x(0.2)} ${y(1)} 0 ${y(0.95)} 0 ${y(0.8)}V${y(0.72)}`; },
};
let at = 70;
const legends = [['L', 80, 150], ['E', 150, 118], ['G', 150, 142], ['E', 150, 118], ['N', 150, 158], ['D', 150, 142], ['S', 150, 128]]
  .map(([c, top, w]) => { const d = `<path transform="translate(${at} 0)" d="${letters[c](300, top, w)}"/>`; at += w + 50; return d; }).join('');

// The script word. One unit is the height of a small letter, y goes up.
const evolution = [
  'M1.25,1.8 C1.2,2.4 .35,2.4 .33,1.82 C.32,1.42 .6,1.24 1,1.24 C.45,1.24 .02,.98 .02,.52 C.02,-.14 .85,-.1 1.27,.55 L1.5,1 L1.66,.03 L2.14,1 C2.22,.8 2.4,.8 2.6,.9',
  'M2.84,1 C2.6,1 2.48,.72 2.48,.45 C2.48,.15 2.6,0 2.79,0 C3.02,0 3.12,.3 3.12,.55 C3.12,.82 3.04,1 2.84,1 C2.94,.78 3.16,.72 3.44,.9 C3.84,1.35 3.98,2.25 3.68,2.25 C3.44,2.25 3.46,1.5 3.46,.36 C3.46,-.08 3.72,-.04 4.02,.55 L4.14,1 L4.14,.36 C4.14,-.1 4.46,-.05 4.72,.5 L4.8,1 L4.8,.36 C4.8,-.08 5.04,-.04 5.34,.5',
  'M5.44,1.85 L5.44,.36 C5.44,-.08 5.68,-.04 5.98,.55 L6.08,1 L6.08,.36 C6.08,-.08 6.3,-.02 6.6,.6', 'M5.1,1.18 L5.88,1.28', 'M6.12,1.4 L6.14,1.68',
  'M6.92,1 C6.68,1 6.56,.72 6.56,.45 C6.56,.15 6.68,0 6.87,0 C7.1,0 7.2,.3 7.2,.55 C7.2,.82 7.12,1 6.92,1 C7.02,.78 7.2,.78 7.42,1 L7.42,0', 'M7.42,.45 C7.58,.9 7.8,1.05 7.94,1 C8.12,.94 8.06,.7 8.06,.38 C8.06,-.12 8.5,-.08 9.3,.5',
].map((d) => `<path d="${d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${n(395 + (x * 1.13 + y * 0.5) * 88)} ${n(520 - y * 88 - x * 5)}`)}"/>`).join('');

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** What the chrome reflects: a dark floor, a dark horizon, a large light above and blue light from the right, as in our room. */
function room(up, side) {
  let v = up < -0.1 ? mix(0.07, 0.62, step(-0.1, -1, up)) : up < 0.06 ? mix(0.07, 0.03, step(-0.1, 0.06, up)) : mix(1.05, 0.42, step(0.1, 1, up)) * step(0.02, 0.16, up);
  v += 0.5 * step(0.52, 0.62, up) * (1 - step(0.76, 0.88, up));
  const blue = step(0.35, 0.95, side) * 0.35;
  return [v * 0.95 + blue * 0.45, v * 0.985 + blue * 0.75, v * 1.03 + blue];
}

/** Draws wide letters (chrome edge, black inside) and then script letters (all chrome). Gives a PNG with a transparent background. */
async function badge({ width, height, slab, slabWidth, edge, script, scriptWidth }) {
  const w = width * Q, h = height * Q, size = w * h, color = new Float32Array(size * 4);
  const mask = async (paths, stroke, cap, join) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${width} ${height}"><g fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="${cap}" stroke-linejoin="${join}" stroke-miterlimit="2">${paths}</g></svg>`;
    return Uint8Array.from(await sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer(), (v) => (v > 127 ? 1 : 0));
  };
  const over = (i, r, g, b, a) => {
    const k = i * 4, below = color[k + 3] * (1 - a), sum = a + below;
    if (sum > 0) { color[k] = (r * a + color[k] * below) / sum; color[k + 1] = (g * a + color[k + 1] * below) / sum; color[k + 2] = (b * a + color[k + 2] * below) / sum; }
    color[k + 3] = sum;
  };
  /** Distance from each pixel in the mask to the edge (Felzenszwalb and Huttenlocher). */
  const distance = (m) => {
    const far = 1e12, g = Float64Array.from(m, (v) => (v ? far : 0)), long = Math.max(w, h), line = new Float64Array(long), v = new Int32Array(long), z = new Float64Array(long + 1);
    const pass = (start, stride, count) => {
      for (let i = 0; i < count; i++) line[i] = g[start + i * stride];
      let k = 0; v[0] = 0; z[0] = -far; z[1] = far;
      for (let i = 1; i < count; i++) {
        let s;
        do { const r = v[k]; s = (line[i] + i * i - line[r] - r * r) / (2 * i - 2 * r); } while (s <= z[k] && --k > -1);
        v[++k] = i; z[k] = s; z[k + 1] = far;
      }
      k = 0;
      for (let i = 0; i < count; i++) { while (z[k + 1] < i) k++; g[start + i * stride] = (i - v[k]) ** 2 + line[v[k]]; }
    };
    for (let x = 0; x < w; x++) pass(x, w, h);
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
    return Float32Array.from(g, Math.sqrt);
  };
  const blur = (a, r) => {
    const t = new Float32Array(size);
    const pass = (from, to, start, stride, count) => {
      let s = 0;
      for (let i = -r; i < count; i++) { if (i + r < count) s += from[start + (i + r) * stride]; if (i - r > 0) s -= from[start + (i - r - 1) * stride]; if (i >= 0) to[start + i * stride] = s / (2 * r + 1); }
    };
    for (let k = 0; k < 3; k++) { for (let y = 0; y < h; y++) pass(a, t, y * w, 1, w); for (let x = 0; x < w; x++) pass(t, a, x, w, h); }
    return a;
  };
  /** A soft shadow, and the side of the metal. */
  const depth = (m) => {
    const soft = new Float32Array(size), dx = 9 * Q, dy = 13 * Q, deep = 6 * Q;
    for (let y = dy; y < h; y++) for (let x = dx; x < w; x++) soft[y * w + x] = m[(y - dy) * w + x - dx];
    blur(soft, 6 * Q).forEach((a, i) => { if (a > 0.002) over(i, 0, 0, 0, a * 0.62); });
    for (let k = deep; k > 0; k--) for (let y = k; y < h; y++) for (let x = k; x < w; x++) if (m[(y - k) * w + x - (k >> 1)]) { const v = 0.05 + 0.16 * (1 - k / deep); over(y * w + x, v, v, v * 1.08, 1); }
  };
  /** Metal with the given radius. sharpness 0 is a round bar, 1 has flat sides like a chisel. */
  const chrome = (m, radius, sharpness, smooth) => {
    const a = distance(m).map((d) => { const t = Math.min(d / radius, 1); return radius * mix(Math.sqrt(1 - (1 - t) ** 2), t * 0.95, sharpness); });
    blur(a, smooth);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!m[i]) continue;
      const sx = (a[i - 1] - a[i + 1]) / 2, sy = (a[i - w] - a[i + w]) / 2, up = 1 / (sx * sx + sy * sy + 1);
      over(i, ...room(-2 * sy * up + 0.34, 2 * sx * up + (x / w - 0.5) * 0.3), 1);
    }
  };

  const outside = await mask(slab, slabWidth, 'square', 'miter'), inside = await mask(slab, slabWidth - 2 * edge, 'square', 'miter');
  depth(outside);
  inside.forEach((v, i) => { if (v) { const k = 0.018 + 0.05 * step(0.5, 0.1, i / size); over(i, k, k, k * 1.15, 1); } });
  chrome(outside.map((v, i) => (v && !inside[i] ? 1 : 0)), (edge / 2) * Q, 0, Q);
  if (script) { const m = await mask(script, scriptWidth, 'butt', 'round'); depth(m); chrome(m, (scriptWidth / 2) * Q, 0.3, 2 * Q); }

  const bytes = Buffer.from(Uint8ClampedArray.from(color, (v, i) => 255 * (i % 4 === 3 ? v : Math.min(1, Math.max(0, v)) ** (1 / 1.9))));
  return sharp(bytes, { raw: { width: w, height: h, channels: 4 } }).resize(width, height).png().toBuffer();
}

const word = { width: 1460, height: 590, slab: legends, script: evolution };
const [large, small, letter] = await Promise.all([
  badge({ ...word, slabWidth: 34, edge: 8.5, scriptWidth: 19 }),
  badge({ ...word, slabWidth: 40, edge: 10.5, scriptWidth: 27 }), // stronger lines, because the page shows it only 172 px wide
  badge({ width: 512, height: 512, slab: `<path transform="translate(126 0)" d="${letters.L(392, 112, 260)}"/>`, slabWidth: 100, edge: 26 }),
]);
await sharp(large).trim().png().toFile('brand/logo.png');
const logo = await sharp(await sharp(small).trim().toBuffer()).resize(516).webp({ quality: 90 }).toFile('public/logo.webp');

/** The letter L on a blue gray tile. radius: round corners. scale: size of the letter. */
async function icon(file, size, radius, scale) {
  const side = Math.round(512 * scale);
  const tile = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="a" x2="0.4" y2="1"><stop stop-color="#5d6b78"/><stop offset="1" stop-color="#1b2128"/></linearGradient></defs><rect width="512" height="512" rx="${radius}" fill="url(#a)"/></svg>`);
  await sharp(await sharp(tile).composite([{ input: await sharp(letter).resize(side).toBuffer() }]).png().toBuffer()).resize(size).png({ palette: size > 200 }).toFile(`public/${file}.png`);
}
await icon('favicon', 128, 104, 1);
await icon('apple-touch-icon', 180, 0, 0.86); // iOS makes the corners round
await icon('icon-192', 192, 104, 1);
await icon('icon-512', 512, 104, 1);
await icon('icon-maskable', 512, 0, 0.7); // Android can cut it to a circle
console.log(`logo.webp: ${logo.width} x ${logo.height}, ${Math.round(logo.size / 1024)} KB`);
