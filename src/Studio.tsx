import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, MeshReflectorMaterial, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { Car as CarData, Paint } from './data/cars';
import type { Look } from './looks/looks';
import { Post } from './looks/Post';
import { PlayCamera } from './play/PlayCamera';
import type { Animation } from './play/animations';
import { Ghost } from './Ghost';
import { ghost, type Points } from './ghosts';
import { lampsOf, Night, wire } from './looks/Night';
import { Street } from './looks/Street';
import { lamps } from './data/lamps';
import { hold, useModel } from './memory';
import { pace } from './pace';
import { room } from './room';
import { calm, warm } from './warm';

const BEST = -0.35; // the angle of the car on the turntable that shows the most of it
const GHOST = 0.35, EMPTY = 0.24; // seconds before the ghost comes, and the light in the room without a car
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

type Props = { car: CarData; paint: Paint; turning: boolean; instant: boolean; bare: boolean; details: boolean; look: Look; animation: Animation | null; onNext?: () => void; onArrive: (slug: string) => void; onGhost: () => void; onSet: (look: Look) => void; };


export function Studio({ car, paint, turning, instant, bare, details, look, animation, onNext, onArrive, onGhost, onSet }: Props) {
  const { scene, camera } = useThree();
  const table = useRef<THREE.Group>(null!);
  const level = useRef(0); // 0 is a dark room, 1 is full light
  const speed = useRef(0), goal = useRef(0), orbit = useRef(0); // the turntable: its speed, the angle where it stops, and the speed of the camera in the street
  const light = useMemo(() => ({ value: 0 }), []);
  const key = useRef<THREE.SpotLight>(null);
  const lit = useMemo(() => rings([0.05, '#000'], [0.11, '#6a6a6a'], [0.22, '#a0a0a0'], [0.36, '#fff'], [0.6, '#b4b4b4'], [0.82, '#5a5a5a'], [1, '#000']), []);

  // A car change: the light goes down, the car changes in the dark, the light comes up.
  const [shown, setShown] = useState(car);
  const [set, setSet] = useState(look); // the look changes in the dark, in the same way
  useLayoutEffect(() => onSet(set), [set, onSet]);
  const [size, setSize] = useState(() => new THREE.Vector3(1.8, 1.3, 4.4));
  const lens = useMemo(() => ({ focus: 10, aperture: 0 }), []), driven = useRef(false);
  const arrived = useRef(false);
  // If a car is not there after a short time, its ghost shows in the empty room. Then light goes over the real car, from the nose to the tail. The street is too light for a ghost.
  const [spirit, setSpirit] = useState<Points | null>(null), wait = useRef({ time: 0, on: false, lamp: 0 }), drawn = useMemo(() => ({ value: 0 }), []);
  useEffect(() => {
    let over = false; const sweep = lampsOf(shown.slug).uCarSweep;
    wait.current = { time: 0, on: false, lamp: 0 }; drawn.value = 0; setSpirit(null);
    ghost(shown.slug).then((g) => { if (g && !over && !arrived.current) { setSpirit(g); setSize(g.size); } });
    return () => { over = true; sweep.value = 1; };
  }, [shown, drawn]);
  const held = useRef(paint); // the car that leaves keeps its paint
  if (car === shown) held.current = paint;
  const arrive = useCallback((s: THREE.Vector3) => { arrived.current = true; if (!wait.current.on) setSpirit(null); setSize(s); pace.fast(); onArrive(shown.slug); }, [onArrive, shown]);
  const still = animation !== null || set === 'sunny'; // the camera moves, not the car
  const rests = useRef(still); rests.current = still;
  useEffect(() => {
    const rest = instant || rests.current || room.flying;
    table.current.rotation.y = rest ? BEST : BEST - 1.2;
    speed.current = rest ? 0 : 1.5;
  }, [shown, set, instant]);

  useEffect(() => pace.fast(), [car, paint, turning, bare, details, look, animation, shown, set, size]);

  useFrame(({ controls }, dt) => {
    dt = Math.min(dt, 0.05);
    const quick = instant || room.flying;
    if (car !== shown || look !== set) {
      level.current = quick ? 0 : Math.max(0, level.current - dt / 0.45);
      if (level.current === 0) { if (car !== shown) { arrived.current = false; setShown(car); } setSet(look); }
    } else if (arrived.current) level.current = quick ? 1 : Math.min(1, level.current + dt / (still ? 1.2 : 2.6));
    const w = wait.current;
    if (spirit && car === shown && look === set && set !== 'sunny' && !room.flying && (w.on || !arrived.current)) {
      const c = lampsOf(shown.slug);
      w.time += dt; pace.fast(200);
      if (w.time > GHOST && !w.on && !calm.ask) { w.on = true; c.uCarSweep.value = 0; onGhost(); }
      if (w.on) {
        c.uLampCar.value.copy(table.current.matrixWorld).invert(); c.uLampZ.value = spirit.size.z / 2;
        drawn.value = instant ? 1 : Math.min(1, drawn.value + dt / 0.85);
        if (!arrived.current) level.current = Math.min(Math.max(level.current, EMPTY), level.current + dt / 1.5);
        else if (drawn.value > 0.7) c.uCarSweep.value = instant ? 1 : Math.min(1, c.uCarSweep.value + dt / 0.9);
        if (set === 'night' && lamps[shown.slug]) { if (c.uCarSweep.value > 0.8) w.lamp = instant ? 1 : Math.min(1, w.lamp + dt / 0.3); c.uLampOn.value = Math.max(0.001, w.lamp); } // the lamps come on last
        if (c.uCarSweep.value === 1 && (set !== 'night' || !lamps[shown.slug] || w.lamp === 1)) { w.on = false; setSpirit(null); }
      }
    } else if (w.on) { w.on = false; lampsOf(shown.slug).uCarSweep.value = 1; }
    const l = ease(level.current);
    light.value = l;
    scene.environmentIntensity = set === 'sunny' ? 0.72 : set === 'night' ? 1 : 0.02 + l * 0.98;
    if (key.current) key.current.intensity = set === 'night' ? 2.5 : l * (set === 'film' ? 150 : 250);
    if (!driven.current) { lens.aperture = set === 'sunny' ? 9 : set === 'film' ? 8 * (w.on ? lampsOf(shown.slug).uCarSweep.value : 1) : 0; lens.focus = Math.max(3, camera.position.length() - 1); }
    // Without a touch, the car makes about one turn and then stops softly at its best angle. In the street, the camera moves, and it stops after the same time.
    const y = table.current.rotation.y, half = y + Math.PI;
    if (!pace.quiet || speed.current > 0.1) goal.current = half + THREE.MathUtils.euclideanModulo(BEST - half, Math.PI * 2);
    const ahead = 1 - Math.exp(-dt * 1.7), left = goal.current - y;
    speed.current += ((turning && !still && left > 0.01 ? Math.min(0.08, left * 0.6) : 0) - speed.current) * ahead;
    table.current.rotation.y += speed.current * dt;
    orbit.current += ((turning && set === 'sunny' && !animation && pace.quiet < 80 ? -0.35 : 0) - orbit.current) * ahead;
    if (controls) (controls as unknown as { autoRotateSpeed: number }).autoRotateSpeed = orbit.current * dt * 60; // the library thinks that there are 60 pictures per second
    pace.quiet += dt;
    pace.turns = speed.current > 0.0005 || orbit.current < -0.002;
    if (animation) pace.fast(200);
  }, -2); // before the camera control

  return (
    <>
      <Framing table={table} half={Math.max(2.05, size.z / 2 - 0.25)} tall={Math.max(1, (car.height ?? 0) / 2)} bare={bare} details={details} instant={instant} look={set} driven={driven} />
      {set === 'sunny' ? <Street slug={shown.slug} /> : <>
      <Haze light={light} dark={set === 'night' ? 0.13 : 1} />
      <spotLight ref={key} position={[0, 7.6, 0]} angle={0.8} penumbra={1} decay={2} color="#f5f8fc" />
      <Floor night={set === 'night'} /></>}
      <group ref={table}>
        {/* The key is on Suspense: if not, React hides the old car while the new one loads, and the cached model stays hidden. */}
        <Suspense key={shown.slug} fallback={null}><Car car={shown} paint={held.current} screen={set === 'studio' && !animation} onArrive={arrive} /></Suspense>
        {spirit && set !== 'sunny' && <Ghost points={spirit} bright={set === 'studio' ? 1 : 2.4} drawn={drawn} gone={lampsOf(shown.slug).uCarSweep} />}
      </group>
      {set === 'night' && <Night table={table} slug={shown.slug} size={size} instant={instant} />}
      {set !== 'night' && set !== 'sunny' && <Environment resolution={512} frames={1}>
        <color attach="background" args={['#15171a']} />
        <Lightformer form="rect" intensity={4} color="#fbfcff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[4.5, 11, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#eef1f5" position={[-9, 2.9, 2]} rotation-y={Math.PI / 2} scale={[16, 1.2, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#f7f4ee" position={[2, 3.1, 10]} rotation-y={Math.PI} scale={[16, 1.1, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#c4d9ee" position={[9, 2.4, 0]} rotation-y={-Math.PI / 2} scale={[14, 1, 1]} />
        {/* The light floor, seen from the height of a bumper: dark below the car, light around it. Vertical chrome reflects what is a little below the horizon, so without this floor it is black. */}
        <Lightformer form="circle" intensity={0.6} color="#d3d9e0" map={lit} position={[0, -0.5, 0]} rotation-x={-Math.PI / 2} scale={22} />
      </Environment>}
      {animation && <PlayCamera animation={animation} slug={shown.slug} size={size} table={table} lens={lens} light={light} driven={driven} still={instant} onNext={onNext} />}
      {(animation || set !== 'studio') && <Post look={set} lens={lens} light={light} bare={bare} instant={instant} />}
      <OrbitControls makeDefault enablePan={false} enableDamping minPolarAngle={1.18} maxPolarAngle={1.52} minDistance={set === 'sunny' ? 5 : 7} maxDistance={set === 'sunny' ? 12 : 24} autoRotate={set === 'sunny' && turning} />
    </>
  );
}

/** The round floor, with a soft reflection of the car. */
export function Floor({ night, size = 11 }: { night: boolean; size?: number }) {
  const fade = useMemo(() => rings([0.234, '#fff'], [0.579, '#bbb'], [1, '#000']), []);
  return (
    <mesh rotation-x={-Math.PI / 2} renderOrder={-1}>
      <circleGeometry args={[size, 96]} />
      <MeshReflectorMaterial transparent alphaMap={fade} color={night ? '#565c66' : '#c6cdd6'} metalness={0} roughness={night ? 0.85 : 0.4} mirror={0.55} mixStrength={2.7} mixBlur={0.45} blur={[110, 35]}
        resolution={1024} depthScale={0.8} minDepthThreshold={0.2} maxDepthThreshold={1.3} />
    </mesh>
  );
}

/** A round picture with a soft change of light from the middle (0) to the edge (1), for the floor: it has no edge and fades into the haze. */
function rings(...stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (const [at, color] of stops) g.addColorStop(at, color);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
}

/** Keeps the whole car in view, and above the text, at any window shape. */
const lerp2 = (now: [number, number] | null, x: number, y: number, k: number): [number, number] => now ? [now[0] + (x - now[0]) * k, now[1] + (y - now[1]) * k] : [x, y];
function Framing({ table, half: long, tall, bare, details, instant: calm, look, driven }: { table: RefObject<THREE.Group>; half: number; tall: number; bare: boolean; details: boolean; instant: boolean; look: Look; driven: RefObject<boolean> }) {
  const { camera, size } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update(): void } | null;
  // The same three layouts as in style.css: large screen, phone in landscape (short), phone in portrait.
  const a = size.width / size.height, short = a > 1.1 && size.height <= 560, wide = a > 1.1 && (short || size.width > 860);
  const low = wide ? THREE.MathUtils.clamp(960 / size.height, 1, 1.3) : 1; // on a low screen the text needs more of the height
  const street = look === 'sunny';
  const home = useCallback(() => {
    if (street) {
      camera.position.set(0.5, 0.108, 0.86).normalize().multiplyScalar(wide ? Math.max(9.4, 14.6 / a) : 10.5);
      controls?.target.set(0, 0.75, 0);
      camera.position.y += 0.75;
      controls?.update();
      return;
    }
    const d = short ? Math.max(10.5, 23 / a) : wide ? Math.max(15.2, 25.5 / a) * low : 16;
    camera.position.set(0.5, 0.115, 0.86).normalize().multiplyScalar(d);
    controls?.target.set(0, 0.6, 0);
    controls?.update();
  }, [camera, controls, a, wide, short, low, street]);
  useEffect(home, [home]);
  const get = useThree((s) => s.get);
  useEffect(() => {
    room.home = home;
    room.place = () => {
      const { camera: cam, size: { width, height } } = get(), middle = new THREE.Vector3(0, 0.6, 0);
      cam.updateMatrixWorld();
      const far = cam.position.distanceTo(middle), p = middle.project(cam);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, meter: height / (2 * far * Math.tan(THREE.MathUtils.degToRad((cam as THREE.PerspectiveCamera).fov / 2))) };
    };
    room.copy = () => {
      const { gl, size: { width, height } } = get(), c = document.createElement('canvas'), k = Math.min(1.5, gl.getPixelRatio());
      c.width = width * k; c.height = height * k;
      pace.draw(); // the browser keeps the picture of the canvas only until the end of this task
      c.getContext('2d')!.drawImage(gl.domElement, 0, 0, c.width, c.height);
      return c;
    };
  }, [home, get]);
  // Move the picture, not the camera, so that orbiting stays centred on the car. Without the interface, the car goes to the middle.
  const shift = useRef<[number, number] | null>(null);
  const lens = useRef(0), high = useRef(tall), near = useRef(0), drove = useRef(false); // near: 1 if the car is alone on a phone
  useFrame((_, dt) => {
    const instant = calm || room.flying;
    const cam = camera as THREE.PerspectiveCamera;
    if (driven.current) { drove.current = true; return; }
    if (drove.current) { drove.current = false; home(); }
    near.current += ((bare && (short || !wide) ? 1 : 0) - near.current) * (instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 3));
    if (street) cam.fov = wide ? 30 - 5 * near.current : Math.min(58, 2 * THREE.MathUtils.radToDeg(Math.atan((long + 0.4 - 0.2 * near.current) / (10.5 * a))));
    else if (wide) {
      const room = short ? (1 + (tall - 1) * 2.6) * (bare ? 0.91 : 1) : tall;
      high.current += (room - high.current) * (instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 3)); // a high van stays below the menu
      cam.fov = 17 * high.current;
    }
    else {
      // Phone in portrait: the car always fills the width. The lens goes closer when you see the front or the rear, and wider when you see the side.
      const turn = Math.atan2(cam.position.x, cam.position.z) - table.current.rotation.y, side = Math.abs(Math.sin(turn)), front = Math.abs(Math.cos(turn));
      // Without the interface, the car is as large as the width permits.
      const end = bare ? long + 0.2 : long, half = ((end * side + 0.92 * front) * 16) / (16 - 0.5 * (end * front + 0.92 * side)) / (bare ? 0.97 : 0.86);
      lens.current += (half - lens.current) * (instant || !lens.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 3));
      cam.fov = Math.min(46, 2 * THREE.MathUtils.radToDeg(Math.atan(lens.current / (16 * a))));
    }
    if (street) { shift.current = lerp2(shift.current, bare ? 0 : wide ? -0.05 : (2.05 - long) * 0.1, /* the front of a long car comes near the left edge */ bare ? (short ? -0.02 : -0.1) : wide ? 0.05 : 0.02, instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 5)); cam.setViewOffset(size.width, size.height, shift.current[0] * size.width, shift.current[1] * size.height, size.width, size.height); return; }
    const x = bare ? 0 : short ? (details ? 0.19 : -0.02) : wide ? (low > 1.15 ? -0.045 : -0.07) : 0;
    const y = bare ? 0 : short ? 0.05 : wide ? 0.1 * low : 0.03;
    const now = shift.current ?? [x, y], k = instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 5);
    shift.current = [now[0] + (x - now[0]) * k, now[1] + (y - now[1]) * k];
    cam.setViewOffset(size.width, size.height, shift.current[0] * size.width, shift.current[1] * size.height, size.width, size.height);
  });
  return null;
}

/** The size of the car itself, also when the turntable has an angle. */
function measure(scene: THREE.Object3D) {
  const parent = scene.parent;
  scene.parent = null;
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  scene.parent = parent;
  return size;
}

/** `screen`: see warm.ts. `shade`: false for a car that only prepares itself. */
export function Car({ car, paint, screen = false, shade = true, onArrive }: { car: CarData; paint: Paint; screen?: boolean; shade?: boolean; onArrive: (size: THREE.Vector3) => void }) {
  const scene = useModel(car.slug), get = useThree((s) => s.get), flat = useRef(screen); flat.current = screen;
  const body = useMemo(() => new THREE.MeshPhysicalMaterial({ name: 'paint', color: paint.color, metalness: paint.metalness, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.03 }), []); // eslint-disable-line
  const pane = useMemo(() => (car.interior ? clearGlass : darkGlass).clone(), [car]);
  const size = useMemo(() => measure(scene), [scene]);
  const goal = useMemo(() => new THREE.Color(), []);
  useLayoutEffect(() => hold(car.slug, scene), [car, scene]);
  useLayoutEffect(() => {
    const { gl, camera, scene: room } = get();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      const m = o.material as THREE.MeshStandardMaterial;
      if (m.name === 'paint') o.material = body;
      if (m.name === 'glass') o.material = pane;
      if (m.name === 'colored-lens') colorLens(o, m);
      if (m.name === 'rim') { m.metalness = 0.9; m.roughness = 0.34; }
    });
    scene.traverse((o) => { if (o instanceof THREE.Mesh) wire(o.material as THREE.Material, !['paint', 'paint-2', 'glass', 'tyre', 'rim', 'clear-cover'].includes((o.material as THREE.Material).name), car.slug); });
    return warm(gl, scene, camera, room, flat.current, () => onArrive(size));
  }, [scene, body, pane, car, size, onArrive, get]);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 7);
    body.color.lerp(goal.set(paint.color), k);
    body.metalness += (paint.metalness - body.metalness) * k;
  });
  return <><primitive object={scene} />{shade && <Shade width={size.x} length={size.z} sweep={lampsOf(car.slug).uCarSweep} />}</>;
}

/** Most models have no interior, so their glass is fully dark. It still reflects the lights. */
const darkGlass = new THREE.MeshPhysicalMaterial({ name: 'glass', color: '#050608', roughness: 0.04, metalness: 0, ior: 1.45, envMapIntensity: 0.25, side: THREE.DoubleSide });
const clearGlass = new THREE.MeshPhysicalMaterial({ name: 'glass', color: '#0a0c0e', roughness: 0.02, metalness: 0, ior: 1.6, transparent: true, opacity: 0.45, depthWrite: false });

/** A colored light lens, in two layers: the first filters the light from behind, the second adds the reflections and a little of its own color. */
function colorLens(mesh: THREE.Mesh, from: THREE.MeshStandardMaterial) {
  mesh.material = new THREE.MeshBasicMaterial({ name: 'lens-filter', map: from.map, toneMapped: false, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false });
  const shine = new THREE.Mesh(mesh.geometry, new THREE.MeshStandardMaterial({ name: 'lens-shine', color: '#000', emissive: '#fff', emissiveMap: from.map, emissiveIntensity: 0.035, metalness: 0, roughness: 0.14, normalMap: from.normalMap, normalScale: from.normalScale, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  shine.renderOrder = 1;
  mesh.add(shine);
}

/** Soft shade below the car: dark between the wheels, gone half a metre outside the body. */
function Shade({ width, length, sweep }: { width: number; length: number; sweep: { value: number } }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uHalf: { value: new THREE.Vector2(width * 0.47, length * 0.478) }, uSweep: sweep },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uHalf; uniform float uSweep; varying vec2 vP;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        float d = box(vP, uHalf, 0.35);
        float a = 0.96 * (1.0 - smoothstep(-0.30, 0.10, d)) + 0.42 * (1.0 - smoothstep(-0.1, 0.62, d)) * smoothstep(-0.30, 0.10, d);
        gl_FragColor = vec4(0.006, 0.006, 0.007, a * uSweep);
      }`,
  }), [width, length, sweep]);
  return <mesh rotation-x={-Math.PI / 2} position-y={0.004} material={material}><planeGeometry args={[4, 7]} /></mesh>;
}

/** Cool gray haze: near-black at the left, steel blue at the right, a dark band at the horizon. It follows the camera. */
export function Haze({ light, dark }: { light: { value: number }; dark: number }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uLight: light, uDark: { value: dark } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uLight, uDark; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vP);
        vec2 f = -normalize(cameraPosition.xz + 1e-5);
        float side = dot(normalize(d.xz + 1e-5), vec2(-f.y, f.x)) / 0.33; // -1 left edge of the view, 1 right edge
        vec3 left = vec3(0.0137, 0.0144, 0.0160), mid = vec3(0.0452, 0.0497, 0.0561), right = vec3(0.1120, 0.1714, 0.2307);
        vec3 wall = mix(mix(left, mid, smoothstep(-1.1, 0.05, side)), right, smoothstep(0.0, 1.05, side) * smoothstep(-0.03, 0.055, d.y));
        vec3 band = mix(vec3(0.0200, 0.0210, 0.0232), vec3(0.0560, 0.0620, 0.0720), smoothstep(-0.6, 1.0, side));
        vec3 ground = vec3(0.0600, 0.0670, 0.0760);
        vec3 c = mix(band, wall, smoothstep(-0.045, 0.03, d.y));
        c = mix(c, ground, smoothstep(-0.05, -0.16, d.y));
        c *= (0.03 + 0.97 * uLight) * uDark;
        c += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), [light, dark]);
  return <mesh material={material} renderOrder={-2}><sphereGeometry args={[40, 64, 48]} /></mesh>;
}
