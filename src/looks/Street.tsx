import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

// A street on a hill above a city, in hard afternoon light. All shapes are our own and made in code.
const SUN = new THREE.Vector3(-0.62, 0.92, 0.56).normalize();
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** The sky, and the city below it in the haze. It follows the eye, so the horizon is always correct. It is always at the far end of the view, because the camera cuts off all things that are further away. */
function Sky() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `varying vec3 vP;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(vec2(i, 3.0)), hash(vec2(i + 1.0, 3.0)), f); }
      float tower(float az, float width, float seed, float peak){ float i = floor(az / width), f = fract(az / width), h = hash(vec2(i, seed));
        float shape = exp(-pow((az - peak) / 0.11, 2.0)); return step(0.1, f) * step(f, 0.92) * (0.010 + 0.062 * shape * h * h) * step(0.3, h + shape * 0.5); }
      void main(){
        vec3 d = normalize(vP); float az = atan(d.x, d.z), el = d.y;
        vec3 haze = vec3(2.15, 1.98, 1.90), c = mix(haze, vec3(1.25, 1.48, 1.84), smoothstep(0.03, 0.5, el));
        float ridge = 0.016 + 0.014 * noise(az * 7.0) + 0.006 * noise(az * 23.0);
        c = mix(c, haze * vec3(0.80, 0.80, 0.86), step(el, ridge));
        // The middle of the city is behind the car when the page opens.
        float west = mod(az + 6.2832, 6.2832);
        float town = max(tower(west, 0.0115, 7.0, 3.50), 0.8 * tower(west + 0.005, 0.0083, 13.0, 3.56));
        c = mix(c, haze * vec3(0.40, 0.42, 0.50), 0.8 * step(el, town) * step(0.0, el + 0.01));
        if (el < 0.0) {
          vec2 g = d.xz / max(-el, 0.004); float far = length(g);
          vec2 cell = floor(g * 1.3); float h = hash(cell), k = hash(cell + 40.0), size = length(fwidth(g * 1.3));
          vec3 house = h > 0.74 ? vec3(1.15, 1.06, 0.98) : h > 0.55 ? vec3(0.62, 0.44, 0.34) : mix(vec3(0.16, 0.20, 0.12), vec3(0.34, 0.36, 0.22), k);
          vec3 plain = mix(house, vec3(0.50, 0.48, 0.42), clamp(size * 0.9, 0.0, 1.0));
          c = mix(haze * vec3(0.86, 0.85, 0.88), plain, exp(-far * 0.028) * 0.8);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }), []);
  return <mesh material={material} renderOrder={-3} frustumCulled={false}><sphereGeometry args={[80, 48, 32]} /></mesh>;
}

/** A material with a pattern that follows the position in the world. vW is that position in meters. */
function patterned(color: string, pattern: string) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.93, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
      float fbm(vec2 p){ return 0.5 * n2(p) + 0.25 * n2(p * 2.1 + 7.0) + 0.125 * n2(p * 4.3 + 3.0) + 0.0625 * n2(p * 8.7); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${pattern} }`);
  };
  m.customProgramCacheKey = () => pattern;
  return m;
}
/** Old asphalt: small stones, stains and some cracks. */
const ASPHALT = `vec2 p = vW.xz; float px = length(fwidth(p));
  float stones = mix(n2(p * 95.0) * 0.6 + n2(p * 47.0 + 9.0) * 0.4, 0.5, clamp(px * 22.0 - 0.1, 0.0, 1.0));
  float stain = fbm(p * 0.45), crack = abs(fbm(p * 0.21 + 20.0) - 0.47), line = 1.0 - smoothstep(0.0, 0.0012 + px * 0.12, crack);
  diffuseColor.rgb *= (0.38 + 1.02 * stones) * (0.80 + 0.42 * stain); diffuseColor.rgb *= 1.0 - 0.22 * line * smoothstep(0.42, 0.6, fbm(p * 0.5 + 50.0));`;

type Leaf = { at: [number, number, number]; size: [number, number, number]; n: number; box?: boolean; tone?: number };
/** Bushes and hedges: a dark core with many small leaves. In the blur of the background they look real. */
function Plants({ plants, seed = 5 }: { plants: Leaf[]; seed?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null!), count = plants.reduce((n, p) => n + p.n, 0);
  useLayoutEffect(() => {
    const r = random(seed), o = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
    for (const p of plants) for (let k = 0; k < p.n; k++) {
      const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
      if (p.box) { const axis = Math.floor(r() * 3); v.setComponent(axis, axis === 1 ? 1 : Math.sign(v.getComponent(axis))); } else v.normalize().multiplyScalar(0.8 + 0.25 * r());
      if (v.y < -0.75) v.y = -v.y;
      o.position.set(p.at[0] + v.x * p.size[0], p.at[1] + v.y * p.size[1], p.at[2] + v.z * p.size[2]);
      o.rotation.set(r() * 6.3, r() * 6.3, r() * 6.3); o.scale.setScalar(0.1 + 0.16 * r()); o.updateMatrix(); mesh.current.setMatrixAt(i, o.matrix);
      mesh.current.setColorAt(i++, c.setHSL(0.22 + 0.06 * r() - (p.tone ?? 0), 0.38 + 0.2 * r(), (0.11 + 0.15 * r()) * (0.75 + 0.35 * (v.y + 1) / 2)));
    }
    mesh.current.instanceMatrix.needsUpdate = true; if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [plants, seed]);
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, count]} castShadow receiveShadow frustumCulled={false}><planeGeometry args={[1, 0.7]} /><meshStandardMaterial side={THREE.DoubleSide} roughness={0.75} /></instancedMesh>
      {plants.map((p, i) => <mesh key={i} position={p.at} scale={p.box ? [p.size[0] * 1.9, p.size[1] * 1.9, p.size[2] * 1.9] : [p.size[0] * 0.85, p.size[1] * 0.85, p.size[2] * 0.85]} castShadow>{p.box ? <boxGeometry /> : <icosahedronGeometry args={[1, 2]} />}<meshStandardMaterial color="#1c2414" roughness={1} /></mesh>)}
    </>
  );
}

function Palm({ at, height, seed }: { at: [number, number, number]; height: number; seed: number }) {
  const leaves = useMemo(() => {
    const r = random(seed), points: number[] = [];
    for (let f = 0; f < 26; f++) {
      const turn = r() * 6.3, up = 0.9 - 1.5 * (f / 26), long = 1.7 + 0.5 * r(), dir = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new THREE.Vector3(-dir.z, 0, dir.x);
      for (let k = 2; k < 22; k++) {
        const t = k / 22, p = dir.clone().multiplyScalar(t * long * Math.cos(up * 0.8)).setY(Math.sin(up) * t * long - 1.3 * t * t), w = 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1));
        for (const s of [-1, 1]) { const tip = p.clone().addScaledVector(side, s * w).addScaledVector(dir, 0.22).add(new THREE.Vector3(0, -0.2 * w, 0)), q = p.clone().addScaledVector(dir, 0.07); points.push(...p.toArray(), ...q.toArray(), ...tip.toArray()); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.computeVertexNormals(); return g;
  }, [seed]);
  return (
    <group position={at}>
      <mesh position-y={height / 2} castShadow><cylinderGeometry args={[0.13, 0.2, height, 10]} /><meshStandardMaterial color="#8d7a66" roughness={1} /></mesh>
      <mesh position-y={height} geometry={leaves} castShadow><meshStandardMaterial color="#6f8042" roughness={0.7} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

type Block = [x: number, y: number, z: number, w: number, h: number, d: number, color?: string];
const Blocks = ({ of }: { of: Block[] }) => <>{of.map(([x, y, z, w, h, d, color = '#efe9e2'], i) => <mesh key={i} position={[x, y + h / 2, z]} castShadow receiveShadow><boxGeometry args={[w, h, d]} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>)}</>;

const GLASS = '#2c3236', GREY = '#85827e';
const whiteHouse: Block[] = [
  [0, 0, 0, 7.4, 3, 6], [-2.6, 3, -0.4, 9.4, 2.9, 6.4], [-2.6, 5.9, -0.4, 10, 0.24, 7], [1.3, 0.1, 3.02, 3.4, 2.4, 0.06, GREY], // body, flat roof, garage
  [-0.6, 3.75, 2.82, 4.6, 1.7, 0.06, GLASS], [-0.6, 3.1, 3.2, 5.2, 0.62, 0.14], [-5.4, 3.9, 2.82, 2.2, 1.2, 0.06, GLASS], [-0.6, 3.75, 2.86, 0.09, 1.7, 0.06], [1.72, 3.1, 3.0, 0.14, 2.5, 0.5],
];
const steps: Block[] = Array.from({ length: 11 }, (_, i) => [4.1 + i * 0.62, -0.1, 3.2 - i * 0.05, 0.64, 2.9 - i * 0.235, 0.34]);

/** One side of the street. We use it three times, turned and mirrored. */
function Side({ seed }: { seed: number }) {
  const plants = useMemo<Leaf[]>(() => [
    { at: [5.8, 1.9, -1.4], size: [1.9, 1.15, 1], n: 1900, box: true }, { at: [9.2, 0.9, 1.6], size: [2.4, 0.6, 1.1], n: 700, tone: 0.1 },
    { at: [-4.9, 1.1, 4.6], size: [1.9, 1.25, 1.2], n: 1100 }, { at: [-8, 1, 4.9], size: [2, 1.2, 1.3], n: 1100, tone: 0.05 }, { at: [-2.5, 0.6, 4.9], size: [1, 0.75, 0.8], n: 500, tone: 0.12 },
    { at: [-10.5, 3.2, 1], size: [2.3, 2.2, 2.2], n: 1900, tone: 0.07 }, { at: [20, 0.7, 2.6], size: [1.7, 1, 1.1], n: 800 }, { at: [16.9, 0.25, 3.6], size: [0.9, 0.55, 0.7], n: 380 }, { at: [24.5, 1.7, 0], size: [2, 2.1, 1.8], n: 1500, tone: 0.03 },
    { at: [11.6, 0.1, 3.5], size: [0.8, 0.6, 0.6], n: 350 }, { at: [3.6, 3.4, -5.4], size: [1.5, 2.9, 1.4], n: 1300 },
  ], []);
  const roof = useMemo(() => { const s = new THREE.Shape([new THREE.Vector2(-3.9, 0), new THREE.Vector2(3.9, 0), new THREE.Vector2(0, 1.5)]); return new THREE.ExtrudeGeometry(s, { depth: 13, bevelEnabled: false }); }, []);
  const tiles = useMemo(() => patterned('#8a705c', 'diffuseColor.rgb *= (0.62 + 0.5 * smoothstep(0.0, 0.35, fract(vW.y * 6.5))) * (0.86 + 0.28 * h2(floor(vec2(vW.x * 2.6 + floor(vW.y * 6.5) * 0.5, vW.y * 6.5))));'), []);
  return (
    <group>
      <Blocks of={whiteHouse} /><Blocks of={steps} />
      <group position={[17.5, -1.5, -2]} rotation-y={-0.12}>
        <Blocks of={[[0, 0, 0, 12, 2.7, 6, '#b9a88f'], [1.2, 0.1, 3.03, 1.9, 2.2, 0.08, '#2b2622'], [-3.6, 0.9, 3.03, 2.4, 1.2, 0.06, GLASS], [4.2, 0, 3.05, 1.7, 2.6, 0.12, '#d2c7b6']]} />
        <mesh geometry={roof} material={tiles} position={[-6.5, 2.7, 0]} rotation-y={Math.PI / 2} castShadow receiveShadow />
      </group>
      <mesh position={[9, 0.35, 0.9]} rotation-x={0.25} receiveShadow><boxGeometry args={[9, 0.5, 4.4]} /><meshStandardMaterial color="#9a7350" roughness={1} /></mesh>
      <Plants plants={plants} seed={seed} />
      <Palm at={[-3.6, 0, 5.4]} height={3.1} seed={seed + 1} /><Palm at={[14.2, -1, -7]} height={5.6} seed={seed + 2} /><Palm at={[26.5, -1, 1.2]} height={4.2} seed={seed + 3} />
    </group>
  );
}

const ring = (inner: number, outer: number, height: number) => new THREE.LatheGeometry([new THREE.Vector2(inner, 0), new THREE.Vector2(inner, height), new THREE.Vector2(outer, height), new THREE.Vector2(outer, 0)], 128);

export function Street({ slug }: { slug: string }) {
  const asphalt = useMemo(() => patterned('#8a7e71', ASPHALT), []), sun = useRef<THREE.DirectionalLight>(null!);
  const curb = useMemo(() => ring(13, 13.28, 0.15), []), walk = useMemo(() => ring(13.28, 15, 0.13), []), grass = useMemo(() => new THREE.LatheGeometry([[15, 0.13], [18, 0], [23, -0.9], [34, -2.4], [37, -5]].map(([x, y]) => new THREE.Vector2(x, y)), 128), []);
  // Nothing moves on the street, so the shadows are drawn only some times after a car change.
  useEffect(() => {
    const s = sun.current.shadow; s.autoUpdate = false; s.needsUpdate = true;
    const again = [60, 400, 1200, 3000].map((t) => window.setTimeout(() => { s.needsUpdate = true; }, t));
    return () => again.forEach(clearTimeout);
  }, [slug]);
  return (
    <>
      <Sky />
      <directionalLight ref={sun} position={SUN.clone().multiplyScalar(45)} intensity={6.6} color="#ffeed6" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-near={1} shadow-camera-far={95} />
      <mesh rotation-x={-Math.PI / 2} material={asphalt} receiveShadow><circleGeometry args={[13.1, 96]} /></mesh>
      <mesh geometry={curb} receiveShadow castShadow><meshStandardMaterial color="#c4b9ab" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={walk} receiveShadow><meshStandardMaterial color="#d3c7b8" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={grass} receiveShadow><meshStandardMaterial color="#8c8050" roughness={1} side={THREE.DoubleSide} /></mesh>
      {/* Two tall palms next to the camera: you see only their shadow when the page opens. */}
      <Palm at={[-10.6, 0.1, 9.6]} height={8.6} seed={71} /><Palm at={[-8, 0.1, 11.9]} height={10.2} seed={83} />
      {/* The first side is behind the car when the page opens. */}
      {[[0, 1], [2.15, -1], [-2.15, 1]].map(([turn, mirror], i) => (
        <group key={i} rotation-y={0.53 + turn}><group position={[mirror * -9.2, -0.75, -24.5]} scale-x={mirror}><Side seed={11 + i * 7} /></group></group>
      ))}
      <Environment resolution={512} frames={1}>
        <Sky />
        <mesh rotation-x={-Math.PI / 2} position-y={-0.9}><circleGeometry args={[14, 48]} /><meshBasicMaterial color={new THREE.Color(0.92, 0.77, 0.66)} toneMapped={false} /></mesh>
        <mesh position-y={1.4}><cylinderGeometry args={[20, 20, 5.8, 48, 1, true]} /><meshBasicMaterial color={new THREE.Color(0.11, 0.11, 0.08)} side={THREE.BackSide} toneMapped={false} /></mesh>
        <mesh position={[-13, 1, -12]} rotation-y={0.8}><boxGeometry args={[9, 4.4, 1]} /><meshBasicMaterial color={new THREE.Color(2.2, 2.05, 1.9)} toneMapped={false} /></mesh>
      </Environment>
    </>
  );
}
