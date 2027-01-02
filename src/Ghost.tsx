// The ghost of a car: points of light show its shape while the 3D model loads. scripts/make-ghosts.mjs makes the points.
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Points } from './ghosts';
import { calm } from './warm';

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
