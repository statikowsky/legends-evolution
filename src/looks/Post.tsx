import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { pace } from '../pace';
import type { Lens, Look } from './looks';

type Style = { bloom: [strength: number, radius: number, threshold: number]; tint: string; rays: [degrees: number, length: number, gain: number][]; sparkle: number };
const styles: Record<Look, Style> = {
  studio: { bloom: [0.03, 0.6, 2], tint: '#ffffff', rays: [], sparkle: 9 },
  film: { bloom: [0.09, 0.7, 1.5], tint: '#ffb98a', rays: [[0, 1, 0.16]], sparkle: 9 },
  sunny: { bloom: [0.1, 0.8, 2.2], tint: '#ffd0b0', rays: [[27, 0.9, 0.9], [87, 0.45, 0.45], [147, 0.45, 0.45]], sparkle: 6 },
  night: { bloom: [0.3, 0.8, 1], tint: '#ffffff', rays: [[0, 1, 0.3]], sparkle: 7 },
  tv: { bloom: [0.16, 0.5, 1], tint: '#ffffff', rays: [], sparkle: 1 },
};

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const shader = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, defines = {}) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, defines, depthTest: false, depthWrite: false, toneMapped: false });

const distance = `uniform sampler2D tColor, tDepth; uniform vec2 uPx; uniform float uNear, uFar, uFocus, uAperture, uReach, uTaps;
  float far(vec2 p){ float z = texture2D(tDepth, p).r * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  float blur(float d){ return min(uReach, uAperture * abs(d - uFocus) / d); }`;
/** Blur by distance, as from a real lens. It is slow on a phone, so it has half the size, and mixShader keeps the sharp parts. The alpha tells how much of the blur comes from things in front. */
const lensShader = `${distance}
  void main(){
    vec3 sum = texture2D(tColor, vUv).rgb;
    float d0 = far(vUv), c0 = blur(d0), n = 1.0 / (1.0 + max(sum.r, max(sum.g, sum.b)) * 0.6), front = 0.0, a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
    sum *= n;
    for (int i = 0; i < 44; i++) {
      if (float(i) >= uTaps) break;
      float r = sqrt((float(i) + 0.5) / uTaps) * uReach; a += 2.39996;
      vec2 p = vUv + vec2(cos(a), sin(a)) * r * uPx; float d = far(p), c = blur(d);
      if (d > d0) c = min(c, c0 * 1.5);
      vec3 s = min(texture2D(tColor, p).rgb, 14.0);
      float w = smoothstep(r - 1.5, r + 1.5, c) / (1.0 + max(s.r, max(s.g, s.b)) * 0.6); // very bright points must not make noise
      sum += s * w; n += w; if (d < d0 - 0.25 && c > 1.0) front += w;
    }
    gl_FragColor = vec4(min(sum / n, 60.0), min(1.0, 2.0 * front / n));
  }`;
/** The sharp picture, and the soft picture where the lens is not sharp. With aperture 0 it only copies the picture. */
const mixShader = `uniform sampler2D tSoft; ${distance}
  void main(){
    vec3 c = texture2D(tColor, vUv).rgb;
    if (uAperture > 0.0) { vec4 s = texture2D(tSoft, vUv); c = mix(c, s.rgb, max(smoothstep(0.6, 2.0, blur(far(vUv))), s.a)); }
    gl_FragColor = vec4(min(c, 60.0), 1.0);
  }`;
const brightShader = 'uniform sampler2D tColor; uniform float uCut; void main(){ vec3 c = min(texture2D(tColor, vUv).rgb, 26.0); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uCut, uCut * 1.8, l), 1.0); }';
/** One step of a light ray: three steps, each four times longer, make one long thin ray. */
const rayShader = `uniform sampler2D tColor; uniform vec2 uStep; uniform float uGain, uFade;
  void main(){ vec3 c = vec3(0.0); float n = 0.0; for (int i = -4; i <= 4; i++) { float w = pow(uFade, abs(float(i))); c += texture2D(tColor, vUv + uStep * float(i)).rgb * w; n += w; } gl_FragColor = vec4(c / n * uGain, 1.0); }`;
/** Random points for the grain. To read them from a picture is faster than to calculate them for each pixel. */
const points = new THREE.DataTexture(Uint8Array.from({ length: 256 * 256 * 4 }, () => Math.random() * 256), 256, 256);
points.wrapS = points.wrapT = THREE.RepeatWrapping; points.minFilter = points.magFilter = THREE.LinearFilter; points.needsUpdate = true;
const finalShader = `uniform sampler2D tColor, tRays, tPoints; uniform vec2 uSize, uLow; uniform float uTime, uLight, uRays, uBars;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 noise(vec2 p){ vec2 i = floor(p), f = fract(p); return texture2D(tPoints, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).rgb; }
  vec3 grain(float size){ vec2 p = gl_FragCoord.xy * 1000.0 / (uSize.y * size) + vec2(hash(vec2(uTime, 1.7)), hash(vec2(uTime, 9.1))) * 700.0; return noise(p) + 0.6 * noise(p * 2.1 + 51.0) - 0.8; }
  vec3 aces(vec3 v){ v *= 1.05 / 0.6; v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0); }
  vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  void main(){
    vec2 p = vUv - 0.5; float edge = dot(p, p), aspect = uSize.x / uSize.y; vec3 c;
    #if LOOK == 4
      vec2 row = vec2(vUv.x, mix(vUv.y, (floor(vUv.y * uLow.y) + 0.5) / uLow.y, 0.55)); // the lines are a little harder than the pixels in a line
      vec3 sum = vec3(0.0); float n = 0.0;
      for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) / 7.0); sum += texture2D(tColor, row + vec2((float(i) - 1.0) / uLow.x, 0.0)).rgb * w; n += w; }
      vec3 sharp = srgb(aces(texture2D(tColor, row).rgb)), wide = srgb(aces(sum / n));
      c = wide + luma(sharp) - luma(wide); // the color is wider than the light, as on an old video cable
      c = mix(vec3(luma(c)), c, 1.16);
      vec2 cell = mod(floor(vUv * uLow), 4.0); float d = mod(cell.x * 2.0 + cell.y * 3.0 + cell.x * cell.y * 5.0, 16.0) / 16.0 - 0.47;
      c = floor(c * 52.0 + 0.5 + d) / 52.0;
      c *= 1.0 - 0.17 * smoothstep(0.15, 0.5, abs(fract(vUv.y * uLow.y) - 0.5));
      c *= 1.06 - 0.42 * edge;
      c = c * 0.97 + 0.018;
    #else
      vec3 v = texture2D(tColor, vUv).rgb + texture2D(tRays, vUv).rgb * uRays;
      #if LOOK == 0
        c = srgb(aces(v)); c = c * 0.975 + 0.016; // as the normal page, but with a real lens
      #elif LOOK == 1
        c = srgb(aces(v * 0.9)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.6); float l = luma(c);
        c = mix(vec3(l), c, 0.9);
        c += mix(vec3(-0.012, 0.004, 0.022), vec3(0.022, 0.006, -0.02), smoothstep(0.1, 0.75, l)); // cold shadows, warm lights
        c = mix(vec3(0.036, 0.038, 0.046), vec3(0.965, 0.950, 0.925), c);
        c += grain(1.5) * mix(0.045, 0.022, l); c *= 1.0 - 0.75 * edge;
        float bar = min(0.5 - aspect / 2.39 / 2.0, 0.11) * uBars; if (bar > 0.0 && (vUv.y < bar || vUv.y > 1.0 - bar)) c = vec3(0.0);
      #elif LOOK == 2
        v *= 0.98; c = srgb(1.0 - exp(-v * vec3(1.02, 1.0, 0.95))); float l = luma(c); // a soft shoulder: the sky is almost white, but not flat
        c = mix(vec3(l), c, 1.2); c = mix(c, c * c * (3.0 - 2.0 * c), 1.0);
        c += vec3(0.012, -0.002, 0.004) * (1.0 - l);
        c = mix(vec3(0.082, 0.062, 0.060), vec3(0.990, 0.968, 0.955), c);
        c += grain(1.35) * mix(0.042, 0.018, l); c *= 1.0 - 0.28 * edge;
      #else
        c = srgb(aces(v)); float l = luma(c);
        c += vec3(-0.006, 0.0, 0.014) * (1.0 - l); c = mix(vec3(0.012, 0.014, 0.019), vec3(1.0), c);
        c += grain(1.3) * 0.022; c *= 1.0 - 0.5 * edge;
      #endif
    #endif
    gl_FragColor = vec4(c * uLight, 1.0);
  }`;

/** Draws the scene in a target, adds blur, glow and light rays, and then the style of the look. */
export function Post({ look, lens, light, bare, instant }: { look: Look; lens: Lens; light: { value: number }; bare: boolean; instant: boolean }) {
  const { gl, size } = useThree();
  const kit = useMemo(() => {
    const half = { type: THREE.HalfFloatType, depthBuffer: false }, style = styles[look];
    const scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: look === 'tv' ? 0 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), ...style.bloom);
    if (look === 'night') (bloom.highPassUniforms as Record<string, THREE.IUniform>).smoothWidth.value = 0.4; // the lamps glow fully, and a reflection on flat glass or paint glows a little, without a jump when the light moves
    const tint = new THREE.Color(style.tint), one = new THREE.Vector3(1, 1, 1), warm = new THREE.Vector3(tint.r, tint.g, tint.b);
    (bloom.compositeMaterial.uniforms as Record<string, THREE.IUniform>).bloomTintColors.value = [0, 0.3, 0.7, 1, 1].map((t) => one.clone().lerp(warm, t));
    const optics = { tColor: { value: null }, tDepth: { value: null }, tSoft: { value: null }, uPx: { value: new THREE.Vector2() }, uNear: { value: 0 }, uFar: { value: 0 }, uFocus: { value: 0 }, uAperture: { value: 0 }, uReach: { value: 0 }, uTaps: { value: 0 } }; // the two steps of the lens share these
    return {
      style, scene, bloom, soft: new THREE.WebGLRenderTarget(4, 4, half), quad: new FullScreenQuad(), full: new THREE.WebGLRenderTarget(4, 4, half), a: new THREE.WebGLRenderTarget(4, 4, half), b: new THREE.WebGLRenderTarget(4, 4, half), bright: new THREE.WebGLRenderTarget(4, 4, half), rays: new THREE.WebGLRenderTarget(4, 4, half),
      lens: shader(optics, lensShader), mix: shader(optics, mixShader),
      cut: shader({ tColor: { value: null }, uCut: { value: style.sparkle } }, brightShader),
      ray: shader({ tColor: { value: null }, uStep: { value: new THREE.Vector2() }, uGain: { value: 1 }, uFade: { value: 0.9 } }, rayShader),
      final: shader({ tColor: { value: null }, tRays: { value: null }, tPoints: { value: points }, uSize: { value: new THREE.Vector2() }, uLow: { value: new THREE.Vector2() }, uTime: { value: 0 }, uLight: { value: 0 }, uRays: { value: 9 }, uBars: { value: bare ? 1 : 0 } }, finalShader, { LOOK: { studio: 0, film: 1, sunny: 2, night: 3, tv: 4 }[look] }),
      width: 0, height: 0, quality: 1, frames: 0, time: 0,
    };
  }, [look]); // eslint-disable-line
  useEffect(() => () => {
    for (const t of [kit.scene, kit.soft, kit.full, kit.a, kit.b, kit.bright, kit.rays]) t.dispose();
    for (const m of [kit.lens, kit.mix, kit.cut, kit.ray, kit.final]) m.dispose();
    kit.scene.depthTexture?.dispose(); kit.bloom.dispose(); kit.quad.dispose();
  }, [kit]);

  useFrame(({ scene, camera, clock }, dt) => {
    // On a slow device the picture gets smaller in steps, until the movement is smooth.
    if (light.value > 0.99 && dt && dt < 0.2 && pace.mode() === 'fast') { kit.frames++; kit.time += dt; }
    if (kit.time > 0.8) { if (kit.frames / kit.time < 48) kit.quality = Math.max(0.55, kit.quality * 0.86); kit.frames = kit.time = 0; }
    // The 2004 look has 448 lines. The other looks have grain, so 2.4 million pixels are enough.
    const scale = look === 'tv' ? 448 / Math.min(size.height, size.width * 1.2) : Math.min(gl.getPixelRatio(), 1.5, Math.sqrt(2.4e6 / (size.width * size.height))) * kit.quality;
    const w = Math.round(size.width * scale), h = Math.round(size.height * scale), cam = camera as THREE.PerspectiveCamera;
    if (w !== kit.width || h !== kit.height) {
      kit.width = w; kit.height = h; scene.userData.size = `${w} x ${h}`;
      kit.scene.setSize(w, h); kit.full.setSize(w, h); kit.bloom.setSize(w, h);
      for (const t of [kit.soft, kit.a, kit.b, kit.bright, kit.rays]) t.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      kit.scene.texture.minFilter = kit.scene.texture.magFilter = THREE.LinearFilter;
    }
    const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, from: THREE.WebGLRenderTarget) => { m.uniforms.tColor.value = from.texture; kit.quad.material = m; gl.setRenderTarget(to); kit.quad.render(gl); };
    gl.setRenderTarget(kit.scene); gl.render(scene, cam);
    const l = kit.lens.uniforms, px = h / 1000;
    l.tDepth.value = kit.scene.depthTexture; l.uPx.value.set(1 / w, 1 / h); l.uNear.value = cam.near; l.uFar.value = cam.far; l.uFocus.value = lens.focus; l.uAperture.value = lens.aperture * px; l.uReach.value = Math.min(20, lens.aperture) * px; l.uTaps.value = THREE.MathUtils.clamp(Math.round(l.uReach.value ** 2 / 4), 12, 44); l.tSoft.value = null;
    if (lens.aperture > 0) draw(kit.lens, kit.soft, kit.scene);
    l.tSoft.value = kit.soft.texture;
    draw(kit.mix, kit.full, kit.scene);
    if (kit.style.rays.length) {
      draw(kit.cut, kit.bright, kit.full);
      const auto = gl.autoClear; gl.setRenderTarget(kit.rays); gl.clear();
      for (const [degrees, length, gain] of kit.style.rays) {
        let from = kit.bright, to = kit.a; const t = THREE.MathUtils.degToRad(degrees), u = kit.ray.uniforms;
        for (const step of [1, 4, 14]) {
          const s = step * length * px; u.uStep.value.set((Math.cos(t) * s * 2) / w, (Math.sin(t) * s * 2) / h); u.uFade.value = step === 14 ? 0.62 : 0.94; u.uGain.value = step === 14 ? gain : 1;
          if (step === 14) { kit.ray.blending = THREE.AdditiveBlending; gl.autoClear = false; draw(kit.ray, kit.rays, from); gl.autoClear = auto; kit.ray.blending = THREE.NoBlending; } else draw(kit.ray, to, from);
          [from, to] = [to, from === kit.bright ? kit.b : from];
        }
      }
    }
    kit.bloom.render(gl, kit.a, kit.full, 0, false);
    const f = kit.final.uniforms;
    f.tRays.value = kit.rays.texture; f.uSize.value.set(gl.domElement.width, gl.domElement.height); f.uLow.value.set(w, h); f.uTime.value = instant ? 1 : Math.floor(clock.elapsedTime * 24) % 997; f.uLight.value = light.value; f.uBars.value += ((bare ? 1 : 0) - f.uBars.value) * (instant ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 6));
    draw(kit.final, null, kit.full);
  }, 1);
  return null;
}
