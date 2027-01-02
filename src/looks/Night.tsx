import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { lamps } from '../data/lamps';

const numbers = () => ({ uLampOn: { value: 0 }, uLampCar: { value: new THREE.Matrix4() }, uLampFront: { value: new THREE.Vector4() }, uLampRear: { value: new THREE.Vector4() }, uLampZ: { value: 1 }, uLampStart: { value: 0.72 }, uLampBack: { value: 0.55 }, uCarLight: { value: 1 }, uCarSweep: { value: 1 } });
const known = new Map<string, ReturnType<typeof numbers>>();
/** The numbers of the lamps of one car. All its materials share them. `uCarLight` is the light of the full car: 1, or less for the car that loses a duel. `uCarSweep`: the light goes over the car from the nose (0) to the tail (1). */
export const lampsOf = (slug: string) => { if (!known.has(slug)) known.set(slug, numbers()); return known.get(slug)!; };
/** Limits the red light on the car and, if `lamp` is true, makes the parts of a material that are in a lamp give light. */
export function wire(m: THREE.Material, lamp: boolean, slug: string) {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.wired) return;
  m.userData.wired = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lampsOf(slug));
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp; uniform mat4 uLampCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = (uLampCar * modelMatrix * vec4(transformed, 1.0)).xyz;');
    // A lamp with the same width and height is a circle. The others are rectangles with round corners.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLamp; uniform float uCarLight, uCarSweep, uLampOn, uLampZ, uLampStart, uLampBack; uniform vec4 uLampFront, uLampRear;
      float inLamp(vec4 b){ vec2 q = (vec2(abs(vLamp.x), vLamp.y) - b.xy) / b.zw; return 1.0 - smoothstep(0.7, 1.05, b.z == b.w ? dot(q, q) : length(q * q)); }`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n      gl_FragColor.rgb *= uCarLight;\n      if (uCarSweep < 1.0) { float at = (uLampZ - vLamp.z) / (2.0 * uLampZ), front = uCarSweep * 1.2; gl_FragColor.rgb *= 1.0 - smoothstep(front - 0.2, front, at); }')
      .replace('#include <emissivemap_fragment>', !lamp ? '#include <emissivemap_fragment>' : `#include <emissivemap_fragment>
      if (uLampOn > 0.0) {
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        totalEmissiveRadiance += uLampOn * (vLamp.z > uLampZ * uLampStart ? vec3(1.0, 0.93, 0.82) * (0.5 + 3.6 * lum) * inLamp(uLampFront) : vLamp.z < -uLampZ * uLampBack ? vec3(1.0, 0.035, 0.015) * (0.5 + 3.0 * diffuseColor.r) * inLamp(uLampRear) : vec3(0.0));
      }`)
      // The red lights on the floor are the only point lights. They have no shadow, so without the first line they go through the car and make red spots on its front: there, only surfaces that point back to them get their light. A material with the name `mirror` gets nothing, because the whole glass becomes red. Without a limit, paint and chrome show them as sharp bright spots.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `$&
        directLight.color *= ${m.name === 'mirror' ? '0.0' : 'mix(1.0, smoothstep(0.2, 0.6, dot(geometryNormal, directLight.direction)), smoothstep(-0.1, 0.2, vLamp.z / uLampZ))'};`).replace('#if ( NUM_SPOT_LIGHTS > 0 )', `reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.25));
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(0.008)); // the clear layer is so smooth that it shows each light as a red point
      #endif
      #if ( NUM_SPOT_LIGHTS > 0 )`).replace('#if ( NUM_SUN_LIGHTS > 0 )', `${m.name !== 'glass' ? '' : 'reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.03)); // glass is so smooth that it shows the lamp above the car as a white star'}
      #ifdef USE_CLEARCOAT
        if (uLampOn > 0.0) clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(0.03)); // the same star on the paint, in Night only: the other looks use it as their shine
      #endif
      #if ( NUM_SUN_LIGHTS > 0 )`));
  };
  m.customProgramCacheKey = () => m.name === 'mirror' ? `mirror ${lamp}` : lamp ? 'lamps' : m.name === 'glass' ? 'glass' : 'limit';
  m.needsUpdate = true;
}

/** Night: one thin light behind the car draws its edges, and the lamps of the car are on. */
export function Night({ table, slug, size, instant }: { table: RefObject<THREE.Group>; slug: string; size: THREE.Vector3; instant: boolean }) {
  return <><NightSky lit={!!lamps[slug]} instant={instant} /><Lamps table={table} slug={slug} size={size} /></>;
}

/** The light of the night. `lit`: the car has lamps. */
export function NightSky({ lit, instant }: { lit: boolean; instant: boolean }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => () => { scene.environmentRotation.set(0, 0, 0, 'XYZ'); }, [scene]);
  useFrame(({ clock, camera }) => {
    // The light stays behind the car, seen from the camera, and rises and falls a little. To draw the lights again for each frame is slow, so the finished picture of them turns.
    const tilt = -1.03 + (instant ? 0 : 0.13 * Math.sin(clock.elapsedTime * 0.4));
    scene.environmentRotation.set(tilt, Math.atan2(camera.position.x, camera.position.z), 0, 'YXZ');
  });
  return (
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#030405']} />
        <Lightformer form="rect" intensity={0.09} color="#aebfd6" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[9, 14, 1]} />
        {/* after the turn, this soft light is above the camera: it keeps the color of the paint visible. A car without lamps, such as the Benz of 1886, needs more of it. */}
        <Lightformer form="rect" intensity={lit ? 0.2 : 2.4} color="#c9d6ea" position={[0, -0.4, 6]} rotation-y={Math.PI} scale={[16, 7, 1]} />
        {/* the light behind the car. If it is stronger, its glow on light cars is stronger than the lamps. */}
        <Lightformer form="rect" intensity={7} color="#eaf2ff" position={[0, 3.2, 0]} rotation-x={Math.PI / 2} scale={[16, 0.42, 1]} />
        <Lightformer form="rect" intensity={4.5} color="#7fa6d6" position={[-10, 2.2, -6]} rotation-y={Math.PI / 3} scale={[12, 0.3, 1]} />
      </Environment>
  );
}

/** The lamps of one car, and their light on the floor. */
export function Lamps({ table, slug, size }: { table: RefObject<THREE.Group>; slug: string; size: THREE.Vector3 }) {
  const set = lamps[slug], uniforms = lampsOf(slug);
  useEffect(() => {
    uniforms.uLampOn.value = set ? 1 : 0; uniforms.uLampZ.value = size.z / 2;
    if (set) { const [fx, fy, fw, fh, start = 0.72] = set.front, [rx, ry, rw, rh, back = 0.55] = set.rear; uniforms.uLampFront.value.set(fx, fy, fw, fh); uniforms.uLampRear.value.set(rx, ry, rw, rh); uniforms.uLampStart.value = start; uniforms.uLampBack.value = back; }
    return () => { uniforms.uLampOn.value = 0; };
  }, [set, size, uniforms]);
  useFrame(() => { uniforms.uLampCar.value.copy(table.current.matrixWorld).invert(); });
  return set ? <NightLamps table={table} light={uniforms.uCarLight} on={uniforms.uLampOn} x={set.front[0]} y={set.front[1]} z={size.z / 2} rear={[set.rear[0], set.rear[1]]} /> : null;
}

const BEAM = 20, RED = 0.55;
function NightLamps({ table, light, on, x, y, z, rear }: { table: RefObject<THREE.Group>; light: { value: number }; on: { value: number }; x: number; y: number; z: number; rear: number[] }) {
  const group = useRef<THREE.Group>(null!), beams = useMemo(() => [-1, 1].map((side) => {
    const l = new THREE.SpotLight('#fff1dc', BEAM, 16, 0.62, 1, 1.5);
    l.position.set(side * x, y, z + 0.05); l.target.position.set(side * (x + 0.25), -0.3, z + 3.6);
    return l;
  }), [x, y, z]);
  const red = useRef<(THREE.PointLight | null)[]>([]);
  useFrame(() => {
    group.current.rotation.y = table.current.rotation.y; group.current.position.copy(table.current.position);
    for (const l of beams) l.intensity = BEAM * light.value * on.value;
    for (const l of red.current) if (l) l.intensity = RED * light.value * on.value;
  });
  return (
    <group ref={group}>
      {beams.map((l, i) => <group key={i}><primitive object={l} /><primitive object={l.target} /></group>)}
      {[-1, 1].map((side, i) => <pointLight key={side} ref={(l) => { red.current[i] = l; }} position={[side * rear[0], rear[1] * 0.8, -z - 0.7]} color="#ff1a0a" intensity={RED} distance={6} decay={2} />)}
    </group>
  );
}
