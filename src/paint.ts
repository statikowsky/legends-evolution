// The color that the visitor mixes for a car. It is only in this browser: nothing goes to a server.
import type { Paint } from './data/cars';

const KEY = 'paint', NAME = 'Your color';
type Saved = { color: string; metalness: number; /** The car wears it now. */ on: boolean };
const fine = (s: unknown): s is Saved => { const v = s as Saved; return !!v && typeof v === 'object' && /^#[0-9a-f]{6}$/.test(v.color) && v.metalness >= 0 && v.metalness <= 1; };
const saved = new Map<string, Saved>();
try { for (const [slug, s] of Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {})) if (fine(s)) saved.set(slug, { color: s.color, metalness: s.metalness, on: s.on === true }); } catch { /* the data is damaged, or the browser refuses it */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(saved))); } catch { /* the color stays until the page closes */ } };
const mix = (color: string, metalness: number): Paint => ({ name: NAME, code: color.toUpperCase(), color, metalness });

export const own = {
  is: (paint: Paint) => paint.name === NAME,
  mix,
  /** The color that the visitor made for this car. */
  of(slug: string) { const s = saved.get(slug); return s && mix(s.color, s.metalness); },
  /** The cars that wear a color of the visitor. */
  worn: () => Object.fromEntries([...saved].filter(([, s]) => s.on).map(([slug, s]) => [slug, mix(s.color, s.metalness)])) as Record<string, Paint>,
  /** The visitor selected a paint. A color of the maker does not delete the color of the visitor. */
  wear(slug: string, paint: Paint) {
    const old = saved.get(slug);
    if (own.is(paint)) saved.set(slug, { color: paint.color, metalness: paint.metalness, on: true });
    else if (old) saved.set(slug, { ...old, on: false });
    else return;
    keep();
  },
};

/** Hue 0 to 360, strength and brightness 0 to 1. */
export type Hue = [h: number, s: number, v: number];
export function toHue(hex: string): Hue {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v ? d / v : 0, v];
}
export function toHex([h, s, v]: Hue) {
  const part = (n: number) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); };
  return `#${part(5)}${part(3)}${part(1)}`;
}
