// Draws the room only when something moves, so that the graphics processor can rest. React Three Fiber does not draw by itself here (frameloop "never").
import { useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';

/* The shortest time between two pictures, in ms. Fast: 60 pictures per second on a screen with 60 or 120 Hz, 90 with 90 Hz, and 72 with 144 Hz. Slow: 30. */
const FAST = 9.5, SLOW = 26;
/** A change of the car, the paint, the light or the camera is complete after this time, in ms. */
const SETTLE = 4000;

let until = 0, more = 0, asked = 0, last = 0, time = 0, paused = false, draw = (_: number) => {};
const now = () => performance.now();

const tick = (t: number) => {
  asked = 0;
  const fast = now() < until;
  if (paused || !(fast || pace.turns || more)) { last = 0; return; } // the room rests
  asked = requestAnimationFrame(tick);
  if (last && t - last < (fast ? FAST : SLOW)) return;
  const dt = last ? (t - last) / 1000 : 1 / 60;
  last = t; more = Math.max(0, more - 1);
  draw(dt);
};
const wake = () => { if (!asked && !paused) asked = requestAnimationFrame(tick); };

export const pace = {
  /** The turntable moves slowly. Studio writes this in each picture. */
  turns: false,
  /** Seconds since a person touched something. */
  quiet: 0,
  /** Something changes now: draw at full speed until it is complete. */
  fast: (ms = SETTLE) => { pace.quiet = 0; until = Math.max(until, now() + ms); wake(); },
  /** A person is here, so the turntable can move again. */
  touch: () => { pace.quiet = 0; if (!pace.turns) { more = Math.max(more, 1); wake(); } },
  /** Draws one picture immediately, for a copy of it. No time goes by. */
  draw: () => draw(0),
  mode: () => (paused ? 'paused' : now() < until ? 'fast' : pace.turns ? 'slow' : asked ? 'last' : 'rest'),
};

/** Starts a new picture for each reason. `page`: a page covers the room. `turning`: the turntable is on. */
export function Pace({ page, turning }: { page: boolean; turning: boolean }) {
  const { gl, advance, set, size, viewport: { dpr } } = useThree(), on = useRef(turning);
  on.current = turning;
  useLayoutEffect(() => {
    draw = (dt) => { time += dt; advance(time); };
    const once = () => { more = Math.max(more, 2); wake(); };
    set({ invalidate: once }); // the library calls this when a part of the room is new or different
    const stage = gl.domElement.parentElement!;
    const press = () => pace.fast(), move = (e: PointerEvent) => { if (e.buttons && stage.contains(e.target as Node)) pace.fast(); else if (on.current) pace.touch(); }, key = () => { if (on.current) pace.touch(); }, show = () => { if (!document.hidden) once(); };
    stage.addEventListener('pointerdown', press, true); stage.addEventListener('wheel', press, { passive: true }); gl.domElement.addEventListener('webglcontextrestored', press);
    addEventListener('pointermove', move); addEventListener('keydown', key); addEventListener('scroll', key, { passive: true }); document.addEventListener('visibilitychange', show); addEventListener('pageshow', show);
    return () => {
      cancelAnimationFrame(asked); asked = last = 0; draw = () => {};
      stage.removeEventListener('pointerdown', press, true); stage.removeEventListener('wheel', press); gl.domElement.removeEventListener('webglcontextrestored', press);
      removeEventListener('pointermove', move); removeEventListener('keydown', key); removeEventListener('scroll', key); document.removeEventListener('visibilitychange', show); removeEventListener('pageshow', show);
    };
  }, [gl, advance, set]);
  useLayoutEffect(() => { paused = page; if (!page) pace.fast(); }, [page]);
  useLayoutEffect(() => { if (!paused) pace.draw(); pace.fast(); }, [size, dpr]); // a new size makes the picture empty, so draw it before the browser shows it
  return null;
}
