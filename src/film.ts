// One position moves the pictures and the timeline together. It is a place in the list of cars, and it can be between two cars.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cars } from './cars';

export const everyone = cars.map((_, i) => i);
/** The cars of each ten years. The short name is for small screens. It keeps all four numbers before 1900, because "80s" means the 1980s. */
export const decades = [...new Set(cars.map((c) => Math.floor(c.year / 10)))].map((d) => {
  const own = cars.flatMap((c, i) => (Math.floor(c.year / 10) === d ? [i] : [])), from = own[0], to = own[own.length - 1];
  const old = d < 190, name = old && cars[from].year === cars[to].year ? `${cars[from].year}` : `${d}0s`;
  return { name, short: old ? name : name.slice(2), from, to };
});

/** The place of each car on the timeline, from 0 to 1. Each ten years get the same width, so that they are easy to touch. */
const places = decades.flatMap(({ from, to }, k) => Array.from({ length: to - from + 1 }, (_, i) => (k + (from === to ? 0.5 : 0.14 + (0.72 * i) / (to - from))) / decades.length));

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The list has all cars, or the cars of one collection. */
export function useFilm(list: number[], car: number, onSelect: (car: number) => void, instant: boolean) {
  const index = Math.max(0, list.indexOf(car)), [near, setNear] = useState(index);
  const select = useRef(onSelect);
  select.current = onSelect;
  const film = useMemo(() => {
    const last = list.length - 1, at = list === everyone ? places : list.map((_, i) => (i + 0.5) / list.length);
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
      /** The position on the timeline, from 0 to 1. */
      get place() { const i = clamp(Math.floor(pos), 0, Math.max(0, last - 1)); return at[i] + ((at[i + 1] ?? at[i]) - at[i]) * clamp(pos - i, 0, 1); },
      posAt(place: number) {
        for (let i = 0; i < last; i++) if (place < at[i + 1]) return i + clamp((place - at[i]) / (at[i + 1] - at[i]), 0, 1);
        return last;
      },
      /** Follow the pointer. After the first and the last car, the row resists. */
      hold(p: number) { held = true; cancelAnimationFrame(frame); frame = 0; pos = p < 0 ? p * 0.3 : p > last ? last + (p - last) * 0.3 : p; emit(); },
      /** Let go: move to the nearest car. A fast throw goes further. The car on the stage changes only now. */
      release(speed = 0) { held = false; target = clamp(Math.round(pos + clamp(speed * 0.22, -6, 6)), 0, last); run(); select.current(list[target]); },
      goTo(i: number) { target = i; run(); },
      follow(f: () => void) { followers.add(f); f(); return () => { followers.delete(f); }; },
      emit,
    };
  }, [list]); // eslint-disable-line
  useEffect(() => film.goTo(index), [film, index]);
  return { film, near };
}
