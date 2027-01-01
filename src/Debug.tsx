import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { looks, type Look } from './looks/looks';
import { pace } from './pace';

/** For tests: add ?debug to the address. It shows the speed of the page, and the mean speed of each look, to compare the looks on a phone. The numbers stay on the device. */
export default function Debug({ look, slug }: { look: Look; slug: string }) {
  const gl = useThree((s) => s.gl), box = useRef<HTMLPreElement | null>(null);
  const now = useRef({ start: 0, frames: 0, slowest: 0, last: 0, since: 0 }), mean = useRef<Partial<Record<Look, { frames: number; time: number }>>>({});
  useEffect(() => {
    const e = document.body.appendChild(Object.assign(document.createElement('pre'), { className: 'debug' }));
    box.current = e;
    gl.info.autoReset = false; // one picture needs many steps: count them all
    const state = setInterval(() => { e.dataset.pace = pace.mode(); }, 250); // style.css shows it
    return () => { clearInterval(state); e.remove(); gl.info.autoReset = true; };
  }, [gl]);
  useEffect(() => { now.current.since = performance.now(); }, [look, slug]);

  useFrame(({ scene }) => {
    const n = now.current, t = performance.now(), ms = t - n.last, { calls, triangles } = gl.info.render;
    gl.info.reset();
    n.last = t;
    if (ms > 1000) { n.start = t; n.frames = n.slowest = 0; return; } // the page was not visible
    n.frames++; n.slowest = Math.max(n.slowest, ms);
    if (t - n.since > 2000) { const m = (mean.current[look] ??= { frames: 0, time: 0 }); m.frames++; m.time += ms; } // the first two seconds have loading in them
    if (t - n.start < 500 || !box.current) return;
    const fps = (x: { frames: number; time: number }) => Math.round((x.frames * 1000) / x.time);
    box.current.textContent = [
      `${fps({ frames: n.frames, time: t - n.start })} fps, slowest ${Math.round(n.slowest)} ms`,
      `${gl.domElement.width} x ${gl.domElement.height}, drawn ${scene.userData.size}`,
      `${Math.round(triangles / 1000)}k triangles, ${calls} calls`,
      ...looks.map((l) => `${l.id === look ? '>' : ' '} ${l.name.padEnd(7)}${mean.current[l.id] ? `${fps(mean.current[l.id]!)} fps` : '-'}`),
    ].join('\n');
    n.start = t; n.frames = n.slowest = 0;
  });
  return null;
}
