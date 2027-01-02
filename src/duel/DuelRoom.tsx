// The dark room with two cars, nose to nose. The lamps of each car are real lights, so they also light the other car.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { lamps } from '../data/lamps';
import { Ghost } from '../Ghost';
import { ghost, type Points } from '../ghosts';
import { Lamps, lampsOf, NightSky } from '../looks/Night';
import { Post } from '../looks/Post';
import { pace } from '../pace';
import { Car, Floor, Haze } from '../Studio';
import type { Pair } from './game';

const WIDE = THREE.MathUtils.degToRad(44), TALL = THREE.MathUtils.degToRad(24); // the cars do not stand fully sideways: they turn to the camera by this angle, on a large screen and on a phone in portrait
const GAP = 0.55; // meters between the two noses
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
/** The sizes from duel.css, in pixels: on a phone in portrait, the cars have the place between the head and the numbers. */
const HEAD = 104, BOARD = 306;

/** `after`: the next pair. It prepares itself out of view during this round. `loser`: the car that loses its light. 0 is the car of the person, 1 is the other car. */
export function DuelRoom({ pair, after, loser, instant, onReady }: { pair: Pair; after?: Pair; loser: 0 | 1 | null; instant: boolean; onReady: (pair: Pair) => void }) {
  const [shown, setShown] = useState(pair), sizes = useMemo(() => new Map<string, THREE.Vector3>(), []), [calmNow, setCalmNow] = useState(false), [size, setSize] = useState<THREE.Vector3[] | null>(null);
  const [ghosts, setGhosts] = useState<(Points | null)[]>([null, null]), here = useRef(false), drawn = useMemo(() => ({ value: 0 }), []), lamp = useRef(0); // here: the two cars are loaded. drawn: the ghosts. lamp: the lamps of the cars
  const light = useMemo(() => ({ value: 0 }), []), lens = useMemo(() => ({ focus: 20, aperture: 0 }), []);
  const mine = useRef<THREE.Group>(null!), other = useRef<THREE.Group>(null!), tables = [mine, other], sway = useRef({ goal: 0, now: 0, x: 0, on: false });
  const scene = useThree((s) => s.scene), canvas = useThree((s) => s.gl.domElement);

  // A car tells its size when it is ready. The cars of the next pair do this before their round.
  const check = useCallback(() => {
    const [a, b] = shown.map((car) => sizes.get(car.slug));
    if (!a || !b || here.current) return;
    here.current = true; setSize((s) => s ?? [a, b]); pace.fast(); onReady(shown);
  }, [shown, sizes, onReady]), now = useRef(check); now.current = check;
  useEffect(check, [check]);
  const ears = useMemo(() => new Map<string, (size: THREE.Vector3) => void>(), []);
  const ear = (slug: string) => { if (!ears.has(slug)) ears.set(slug, (s) => { sizes.set(slug, s); setReady((n) => n + 1); now.current(); }); return ears.get(slug)!; };
  const [, setReady] = useState(0), later = calmNow && after && pair === shown ? after.filter((car) => !shown.includes(car)) : [];

  useEffect(() => pace.fast(), [pair, shown, loser, size]);
  // The ghosts come first. They are small files, and they know the size of the cars.
  useEffect(() => {
    let over = false;
    Promise.all(shown.map((car) => ghost(car.slug))).then((g) => { if (over) return; setGhosts(g); if (g[0] && g[1]) setSize((s) => s ?? [g[0]!.size, g[1]!.size]); });
    return () => { over = true; for (const car of shown) { const l = lampsOf(car.slug); l.uCarLight.value = l.uCarSweep.value = 1; } };
  }, [shown]);
  // A drag turns the camera a little, and it comes back.
  useEffect(() => {
    const s = sway.current;
    const down = (e: PointerEvent) => { s.on = true; s.x = e.clientX; }, move = (e: PointerEvent) => { if (s.on) s.goal = THREE.MathUtils.clamp((s.x - e.clientX) * 0.003, -0.6, 0.6); }, up = () => { s.on = false; s.goal = 0; pace.fast(); };
    canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); pace.turns = false; };
  }, [canvas]);

  useFrame(({ camera, size: view }, dt) => {
    dt = Math.min(dt, 0.05);
    scene.environmentIntensity = 1;
    light.value = instant ? 1 : Math.min(1, light.value + dt / 0.8); // the empty room
    const cars = shown.map((car) => lampsOf(car.slug));
    if (pair !== shown) {
      // The light of the cars goes out, and then the room is empty.
      const dark = instant ? 0 : Math.max(0, Math.max(cars[0].uCarLight.value, cars[1].uCarLight.value) - dt / 0.35);
      for (const c of cars) c.uCarLight.value = Math.min(c.uCarLight.value, dark);
      if (!dark) { for (const car of shown) sizes.delete(car.slug); here.current = false; setCalmNow(false); drawn.value = lamp.current = 0; setGhosts([null, null]); setSize(null); setShown(pair); }
    } else if (size) {
      const drawing = ghosts[0] && ghosts[1];
      drawn.value = instant ? 1 : Math.min(1, drawn.value + dt / 0.85);
      const sweep = cars[0].uCarSweep.value < 1 || cars[1].uCarSweep.value < 1 ? Math.min(cars[0].uCarSweep.value, cars[1].uCarSweep.value) : lamp.current ? 1 : 0;
      const now = !here.current ? 0 : instant ? 1 : drawing && drawn.value < 0.7 ? 0 : Math.min(1, sweep + dt / 0.9);
      lamp.current = now < 0.8 ? 0.001 : instant ? 1 : Math.min(1, lamp.current + dt / 0.3); // the lamps come on when the light is near the tail
      if (!calmNow && now === 1 && (lamp.current === 1 || instant)) setCalmNow(true);
      cars.forEach((c, i) => {
        c.uCarSweep.value = now; c.uLampOn.value = lamps[shown[i].slug] ? lamp.current : 0;
        c.uCarLight.value += ((loser === i ? 0.07 : 1) - c.uCarLight.value) * (instant || now < 1 ? 1 : 1 - Math.exp(-dt * 3.2));
      });
    }
    if (!here.current) pace.fast(200);
    pace.quiet += dt; pace.turns = !instant && pace.quiet < 40; // the light moves a little for some time, and then the room rests
    if (!size) return;

    const { width: w, height: h } = view, a = w / h, short = a > 1.1 && h <= 560, wide = a > 1.1 && (short || w > 860), s = sway.current;
    s.now += (s.goal - s.now) * (instant ? 1 : 1 - Math.exp(-dt * 5));
    const tilt = wide ? WIDE : TALL, half = size.map((v) => (v.z / 2) * Math.cos(tilt) + (v.x / 2) * Math.sin(tilt)), longest = Math.max(...half), cam = camera as THREE.PerspectiveCamera;
    mine.current.rotation.y = Math.PI / 2 - tilt; other.current.rotation.y = tilt - Math.PI / 2;
    let meter: number, pitch: number, far: number, middle: number; // pixels for one meter, the angle and the distance of the camera, and where the middle between the cars is, in pixels from the top
    if (wide) {
      meter = Math.min((w * 0.94) / (4 * longest + GAP), h * (short ? 0.3 / Math.max(1.43, size[0].y, size[1].y) : 0.19)); pitch = 0.11; far = 23; middle = h * (short ? 0.43 : 0.35);
      mine.current.position.set(-half[0] - GAP / 2, 0, 0); other.current.position.set(half[1] + GAP / 2, 0, 0);
    } else {
      // One behind the other: the car of the person is nearer.
      const place = h - HEAD - BOARD, high = size.map((v) => Math.max(1.3, v.y));
      pitch = 0.36; far = 34; meter = Math.min((w * 0.9) / (2 * longest), (place - 70) / (0.6 + high[0] + high[1])); // 70: the name between the cars
      const back = HEAD + place * 0.2 + (high[1] - 1.3) * meter * 0.45, front = HEAD + place * 0.8; // a high van stays below the text
      middle = (back + front) / 2;
      const deep = THREE.MathUtils.clamp((front - back) / meter / Math.sin(pitch), 3.5, 10);
      meter *= 1 - deep / 2 / far; // the near car is larger than the middle
      mine.current.position.set(0, 0, deep / 2); other.current.position.set(0, 0, -deep / 2);
    }
    const round = (1 - ease(cars[0].uCarSweep.value)) * (instant ? 0 : 0.05);
    cam.position.set(Math.sin(s.now) * Math.cos(pitch), Math.sin(pitch), Math.cos(s.now) * Math.cos(pitch)).multiplyScalar(far * (1 + round)).add(MIDDLE);
    cam.lookAt(MIDDLE);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * meter * far)));
    cam.setViewOffset(w, h, 0, h / 2 - middle, w, h);
  }, -2);

  return (
    <>
      <Haze light={light} dark={0.13} />
      <Floor night size={13} />
      {shown.map((car, i) => (
        <group key={`${i}${car.slug}`} ref={tables[i] as RefObject<THREE.Group>} visible>
          {ghosts[i] && <Ghost points={ghosts[i]} drawn={drawn} gone={lampsOf(car.slug).uCarSweep} />}
          <Suspense fallback={null}><Car car={car} paint={car.paints[0]} onArrive={ear(car.slug)} /></Suspense>
        </group>
      )).concat(later.map((car) => (
        <group key={`${after!.indexOf(car)}${car.slug}`} visible={!sizes.has(car.slug)}>
          <Suspense fallback={null}><Car car={car} paint={car.paints[0]} shade={false} onArrive={ear(car.slug)} /></Suspense>
        </group>
      )))}
      <NightSky lit={shown.every((car) => lamps[car.slug])} instant={instant} />
      {size && shown.map((car, i) => <Lamps key={`${i}${car.slug}`} table={tables[i] as RefObject<THREE.Group>} slug={car.slug} size={size[i]} />)}
      <Post look="night" lens={lens} light={light} bare={false} instant={instant} />
    </>
  );
}
const MIDDLE = new THREE.Vector3(0, 0.6, 0);
