import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Lens } from '../looks/looks';
import { animations, type Animation } from './animations';

const TOUR = 15; // seconds for each car in a tour, and then the shot goes to its end
const LAP = 44; // seconds for one turn around the car

type Props = {
  animation: Animation; slug: string; size: THREE.Vector3; table: RefObject<THREE.Group>; lens: Lens; light: { value: number };
  /** True while this camera has control. If not, the person has it. */
  driven: RefObject<boolean>; still: boolean; onNext?: () => void;
};

/** Moves the camera. A drag gives the normal camera to the person. It comes back 5 seconds after the last touch. */
export function PlayCamera({ animation, slug, size, table, lens, light, driven, still, onNext }: Props) {
  const { camera, gl } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const now = useRef({ shot: -1, time: 0, car: 0, lap: 0.085, asked: false }), free = useRef({ until: 0, down: false });
  const v = useRef([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);

  useEffect(() => {
    const canvas = gl.domElement, stage = canvas.parentElement!; // the stage gets the events before the camera control
    let start: PointerEvent | null = null;
    const press = (e: PointerEvent) => { if (free.current.until > performance.now()) free.current.down = true; else if (e.isTrusted) start = e; };
    const move = (e: PointerEvent) => {
      if (!start || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 8) return;
      start = null; free.current = { until: performance.now() + 5000, down: true }; driven.current = false;
      if (controls) controls.enabled = true;
      canvas.dispatchEvent(new PointerEvent('pointerdown', e)); // the control was off, so the drag starts for it here
    };
    const release = () => { start = null; if (free.current.down) free.current = { until: performance.now() + 5000, down: false }; };
    stage.addEventListener('pointerdown', press, true); addEventListener('pointermove', move); addEventListener('pointerup', release); addEventListener('pointercancel', release);
    return () => { stage.removeEventListener('pointerdown', press, true); removeEventListener('pointermove', move); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); };
  }, [gl, controls, driven]);
  useEffect(() => () => { driven.current = false; if (controls) controls.enabled = true; }, [controls, driven]);

  // A new animation or a new car starts with a shot of the full car. This must be ready before the next frame.
  const shots = animations.find((a) => a.id === animation)!.shots;
  useLayoutEffect(() => {
    const n = now.current; n.time = n.car = 0; n.asked = false;
    if (shots.length) do n.shot = (n.shot + 1) % shots.length; while (!shots[n.shot].wide);
  }, [shots, slug]);

  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera, n = now.current, [a, b, c] = v.current;
    if (free.current.down || performance.now() < free.current.until) return;
    if (!driven.current) { driven.current = true; if (controls) controls.enabled = false; }
    const at = (x: number, y: number, z: number, to: THREE.Vector3) => table.current.localToWorld(to.set((x * size.x) / 2, y * size.y, (z * size.z) / 2));
    dt = light.value > 0.02 ? Math.min(dt, 0.05) : 0; // the time stops while the room is dark
    n.time += dt; n.car += dt;
    const next = () => { if (onNext && n.car > TOUR) { if (!n.asked) { n.asked = true; onNext(); } return true; } return false; };
    if (shots.length) {
      if (n.time > shots[n.shot].seconds && !next()) { n.shot = (n.shot + 1) % shots.length; n.time = 0; }
      const s = shots[n.shot], k = still ? 0.5 : n.time / s.seconds;
      cam.position.copy(at(...s.from, a)).lerp(at(...s.to, b), k);
      at(...s.look, b).lerp(at(...(s.lookTo ?? s.look), c), k);
      cam.fov = THREE.MathUtils.lerp(s.fov, s.fovTo ?? s.fov, k); lens.aperture = s.aperture;
    } else {
      if (n.car > TOUR + 5) next();
      n.lap += dt / LAP;
      const t = still ? Math.floor(n.lap * 8) / 8 + 0.085 : n.lap, turn = t * Math.PI * 2, near = 1 + 0.16 * Math.sin(turn * 2 + 0.6);
      at(3.7 * near * Math.sin(turn), 0.72 + 0.5 * Math.sin(turn * 1.5 - 0.7), 2.3 * near * Math.cos(turn), a); cam.position.copy(a);
      at(0, 0.42, 0.22 * Math.cos(turn), b);
      cam.fov = 31; lens.aperture = 15;
    }
    cam.fov = Math.min(64, cam.fov * THREE.MathUtils.clamp(1.5 / cam.aspect, 1, 1.75));
    cam.lookAt(b); cam.clearViewOffset();
    lens.focus = cam.position.distanceTo(b);
  }, -1);
  return null;
}
