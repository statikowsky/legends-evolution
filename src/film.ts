// One position moves the pictures and the timeline together. It is a car index, and it can be between two cars.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cars } from './cars';

const last = cars.length - 1;
/** The place of each car on the timeline, from 0 to 1. The line gives its space to the cars, and not to empty years: more years between two cars make a wider gap, but only up to a limit. */
export const places = cars.map(() => 0);
for (let i = 1; i <= last; i++) places[i] = places[i - 1] + 1 + Math.min(4, 0.6 * (cars[i].year - cars[i - 1].year));
const end = places[last] || 1;
places.forEach((p, i) => { places[i] = p / end; });

/** The pieces of the line. A piece without cars for more than ten years is a jump. */
export const pieces = places.slice(1).map((to, i) => ({ from: places[i], to, jump: cars[i + 1].year - cars[i].year > 10 }));

/** The cars of each ten years. The short name is for phones. It keeps all four numbers before 1900, because "80s" means the 1980s. */
export const decades = [...new Set(cars.map((c) => Math.floor(c.year / 10)))].map((d) => {
  const own = cars.flatMap((c, i) => (Math.floor(c.year / 10) === d ? [i] : [])), from = own[0], to = own[own.length - 1];
  const name = cars[from].year === cars[to].year ? `${cars[from].year}` : `${d}0s`;
  return { name, short: d < 190 ? name : `${d % 10}0s`, from, to };
});

/** The names below the line, in the middle of their cars. If two names are too near, the one with more cars stays. The first one always stays. */
export const names = (() => {
  const kept: { name: string; place: number }[] = [], size = (d: (typeof decades)[number]) => (d.from ? d.to - d.from : Infinity);
  for (const d of [...decades].sort((a, b) => size(b) - size(a))) { const place = (places[d.from] + places[d.to]) / 2; if (kept.every((k) => Math.abs(k.place - place) >= 0.085)) kept.push({ name: d.name, place }); }
  return kept;
})();

/** The same as `places`, but for phones: each ten years get the same width, so that a finger can touch them. */
export const steps = decades.flatMap(({ from, to }, k) => Array.from({ length: to - from + 1 }, (_, i) => (k + (from === to ? 0.5 : 0.14 + (0.72 * i) / (to - from))) / decades.length));

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function useFilm(index: number, onSelect: (index: number) => void, instant: boolean) {
  const [near, setNear] = useState(index);
  const select = useRef(onSelect);
  select.current = onSelect;
  const film = useMemo(() => {
    const followers = new Set<() => void>();
    let pos = index, target = index, held = false, frame = 0, then = 0;
    const emit = () => { setNear(clamp(Math.round(pos), 0, last)); followers.forEach((f) => f()); };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      pos += (target - pos) * (1 - Math.exp(-dt * 11));
      if (instant || Math.abs(target - pos) < 0.002) pos = target;
      frame = pos === target ? 0 : requestAnimationFrame(tick);
      emit();
    };
    const run = () => { if (!frame && !held) { then = performance.now(); frame = requestAnimationFrame(tick); } };
    return {
      get pos() { return pos; },
      /** The position on a scale (`places` or `steps`), from 0 to 1. */
      on(scale: number[]) { const i = clamp(Math.floor(pos), 0, Math.max(0, last - 1)); return scale[i] + ((scale[i + 1] ?? scale[i]) - scale[i]) * clamp(pos - i, 0, 1); },
      posAt(scale: number[], place: number) {
        for (let i = 0; i < last; i++) if (place < scale[i + 1]) return i + clamp((place - scale[i]) / (scale[i + 1] - scale[i]), 0, 1);
        return last;
      },
      /** Follow the pointer. After the first and the last car, the row resists. */
      hold(p: number) { held = true; cancelAnimationFrame(frame); frame = 0; pos = p < 0 ? p * 0.3 : p > last ? last + (p - last) * 0.3 : p; emit(); },
      /** Let go: move to the nearest car. A fast throw goes further. The car on the stage changes only now. */
      release(speed = 0) { held = false; target = clamp(Math.round(pos + clamp(speed * 0.22, -6, 6)), 0, last); run(); select.current(target); },
      goTo(i: number) { target = i; run(); },
      follow(f: () => void) { followers.add(f); f(); return () => { followers.delete(f); }; },
      emit,
    };
  }, []); // eslint-disable-line
  useEffect(() => film.goTo(index), [film, index]);
  return { film, near };
}
