// The ghost of a car: points of light show its shape while the 3D model loads. scripts/make-ghosts.mjs makes the points.
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { calm } from './warm';

export type Points = { shape: THREE.BufferGeometry; size: THREE.Vector3 };
const files = new Map<string, Promise<Points | null>>();

/** Gets the points of a car. Without a file, the answer is null, and the room stays empty until the car is there. */
export const ghost = (slug: string) => {
  if (!files.has(slug)) files.set(slug, fetch(`${import.meta.env.BASE_URL}ghosts/${slug}.bin`).then(async (r) => (r.ok && !r.headers.get('content-type')?.includes('html') ? read(await r.arrayBuffer()) : null)).catch(() => { files.delete(slug); return null; }));
  return files.get(slug)!;
};
function read(data: ArrayBuffer): Points {
  const file = new DataView(data), count = (data.byteLength - 24) / 6, places = new Float32Array(count * 3), sides = new Float32Array(count * 3), chance = new Float32Array(count);
  const [x0, y0, z0, x1, y1, z1] = [0, 1, 2, 3, 4, 5].map((i) => file.getFloat32(i * 4, true));
  for (let i = 0; i < count; i++) {
    const v = file.getUint32(24 + i * 4, true); let x = file.getInt8(24 + count * 4 + i * 2) / 127, z = file.getInt8(25 + count * 4 + i * 2) / 127; const y = 1 - Math.abs(x) - Math.abs(z);
    if (y < 0) [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
    places.set([x0 + ((v & 1023) / 1023) * (x1 - x0), y0 + (((v >>> 10) & 1023) / 1023) * (y1 - y0), z0 + ((v >>> 20) / 4095) * (z1 - z0)], i * 3);
    sides.set([x, y, z], i * 3); chance[i] = (i * 0.618034) % 1;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3)); shape.setAttribute('normal', new THREE.BufferAttribute(sides, 3)); shape.setAttribute('chance', new THREE.BufferAttribute(chance, 1));
  return { shape, size: new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0) };
}

/** `drawn`: how much of the car the points show, from 0 (nothing) to 1 (the tail). `gone`: how much of the real car has light, from 0 to 1. The points go out there. `bright`: more light, for a room that is half dark. */
export function Ghost({ points: { shape, size }, bright = 1, drawn, gone }: { points: Points; bright?: number; drawn: { value: number }; gone: { value: number } }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uDrawn: drawn, uGone: gone, uTime: { value: 0 }, uWave: { value: 1 }, uHalf: { value: size.z / 2 }, uPixels: { value: 1 }, uBright: { value: bright } },
    vertexShader: `attribute float chance; uniform float uDrawn, uGone, uTime, uWave, uHalf, uPixels, uBright; varying vec3 vColor;
      void main(){
        vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
        vec4 near = projectionMatrix * vec4(p.xyz * (1.0 - 0.07 / length(p.xyz)), 1.0); gl_Position.z = near.z / near.w * gl_Position.w; // 7 cm nearer, but only for the depth: the body of the real car must not cover the points
        float at = (uHalf - position.z) / (2.0 * uHalf), front = uDrawn * 1.12;                     // 0 is the nose, 1 is the tail
        float here = 1.0 - smoothstep(front - 0.1, front, at), pen = here * smoothstep(front - 0.16, front - 0.05, at) * step(uDrawn, 0.999); // the pen that draws the car
        float wave = exp(-pow((fract(uTime * 0.42) * 1.6 - 0.3 - at) * 8.0, 2.0)) * smoothstep(0.9, 1.0, uDrawn) * uWave;                            // a soft light goes over the car while it loads
        float left = smoothstep(uGone * 1.15 - 0.1, uGone * 1.15, at) * step(uGone, 0.999);
        float edge = left * (1.0 - smoothstep(uGone * 1.15, uGone * 1.15 + 0.14, at)) * step(0.001, uGone);                                       // the points shine one more time when the light of the real car comes
        float face = smoothstep(-0.05, 0.4, dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        float blink = 0.72 + 0.28 * sin(uTime * (1.0 + chance * 2.0) + chance * 40.0);
        vColor = mix(vec3(0.42, 0.56, 0.8), vec3(1.0, 0.93, 0.82), pen) * here * left * face * (0.3 + 0.5 * chance) * blink * uBright * (1.0 + 2.2 * wave + 5.0 * pen + 2.2 * edge);
        gl_PointSize = uPixels * projectionMatrix[1][1] * (0.010 + 0.010 * chance + 0.008 * pen + 0.004 * wave + 0.005 * edge) / -p.z;
      }`,
    fragmentShader: 'varying vec3 vColor; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColor * (1.0 - smoothstep(0.35, 1.0, d)), 1.0); }',
  }), [drawn, gone, size, bright]);
  useEffect(() => () => { calm.moving = false; material.dispose(); }, [material]);
  useFrame(({ gl, size: view }, dt) => {
    const u = material.uniforms, wave = u.uWave;
    wave.value = THREE.MathUtils.clamp(wave.value + Math.min(dt, 0.05) * (calm.ask && drawn.value === 1 ? -5 : 2), 0, 1); // the light rests while the car prepares itself
    u.uTime.value += Math.min(dt, 0.05) * wave.value; calm.moving = drawn.value > 0 && (drawn.value < 1 || wave.value > 0);
    u.uPixels.value = view.height * Math.min(gl.getPixelRatio(), 1.5);
  });
  return <points geometry={shape} material={material} frustumCulled={false} renderOrder={3} />;
}
