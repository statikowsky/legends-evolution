type Point = [x: number, y: number, z: number];
/** Positions in parts of the car: x in half widths, y in heights, z in half lengths (the front is +1). A wide shot shows the full car. */
export type Shot = { from: Point; to: Point; look: Point; lookTo?: Point; fov: number; fovTo?: number; aperture: number; seconds: number; wide?: boolean };

const slow: Shot[] = [
  { from: [3.7, 0.5, 2.15], to: [3.2, 0.44, 2.0], look: [0, 0.4, 0.12], fov: 30, aperture: 16, seconds: 6.5, wide: true },
  { from: [1.75, 0.66, 1.62], to: [1.35, 0.6, 1.7], look: [0.6, 0.46, 0.86], fov: 25, aperture: 34, seconds: 4.5 },
  { from: [5, 0.52, -0.55], to: [5, 0.52, 0.5], look: [0, 0.44, -0.5], lookTo: [0, 0.44, 0.42], fov: 24, aperture: 18, seconds: 6.5, wide: true },
  { from: [2.7, 0.3, 1.15], to: [2.5, 0.28, 0.92], look: [0.9, 0.26, 0.6], fov: 24, aperture: 34, seconds: 4.5 },
  { from: [1.9, 1.5, -1.75], to: [1.3, 1.56, -1.85], look: [0, 0.66, 0.05], fov: 30, aperture: 22, seconds: 5.5, wide: true },
  { from: [-1.9, 0.62, -1.62], to: [-1.5, 0.6, -1.74], look: [-0.55, 0.5, -0.9], fov: 25, aperture: 34, seconds: 4.5 },
  { from: [-3.2, 0.4, -2.05], to: [-2.5, 0.38, -2.2], look: [0, 0.42, -0.2], fov: 31, aperture: 16, seconds: 6.5, wide: true },
  { from: [0.55, 0.62, 2.1], to: [-0.45, 0.62, 2.1], look: [0.05, 0.42, 0.9], lookTo: [-0.05, 0.42, 0.9], fov: 28, aperture: 26, seconds: 5 },
];
const close: Shot[] = [
  { from: [1.9, 0.62, 1.75], to: [1.55, 0.58, 1.85], look: [0.6, 0.45, 0.85], fov: 20, aperture: 40, seconds: 4.5, wide: true },
  { from: [3, 0.26, 0.9], to: [2.85, 0.25, 0.5], look: [0.92, 0.25, 0.6], fov: 22, aperture: 36, seconds: 4.5 },
  { from: [0.75, 0.6, 2.05], to: [0.1, 0.62, 2.05], look: [0.1, 0.44, 0.95], lookTo: [-0.05, 0.44, 0.95], fov: 20, aperture: 36, seconds: 4.5 },
  { from: [2.9, 0.95, 1.15], to: [2.9, 0.95, 0.35], look: [0.7, 0.7, 0.3], lookTo: [0.7, 0.68, -0.25], fov: 22, aperture: 34, seconds: 5 },
  { from: [1.9, 0.66, -1.75], to: [1.5, 0.6, -1.9], look: [0.58, 0.48, -0.9], fov: 20, aperture: 40, seconds: 4.5, wide: true },
  { from: [-3, 0.26, -0.3], to: [-2.85, 0.25, -0.75], look: [-0.92, 0.25, -0.58], fov: 22, aperture: 36, seconds: 4.5 },
  { from: [-2.4, 1.15, -1.5], to: [-2.5, 1.05, -0.7], look: [-0.55, 0.66, -0.7], lookTo: [-0.6, 0.66, 0], fov: 23, aperture: 32, seconds: 5 },
  { from: [-1.5, 1.35, 1.75], to: [-0.5, 1.4, 1.85], look: [-0.15, 0.6, 0.45], lookTo: [0.05, 0.6, 0.45], fov: 23, aperture: 32, seconds: 5 },
];
const low: Shot[] = [
  { from: [2.9, 0.15, 3.0], to: [2.9, 0.15, -1.1], look: [0, 0.38, 0.6], lookTo: [0, 0.38, -0.25], fov: 34, aperture: 14, seconds: 7.5, wide: true },
  { from: [-1.5, 0.13, 2.75], to: [1.5, 0.13, 2.6], look: [-0.05, 0.4, 0.6], lookTo: [0.05, 0.4, 0.6], fov: 33, aperture: 18, seconds: 6.5, wide: true },
  { from: [-3.1, 0.15, -2.6], to: [-3.1, 0.15, 1.3], look: [0, 0.38, -0.55], lookTo: [0, 0.38, 0.25], fov: 34, aperture: 14, seconds: 7.5, wide: true },
  { from: [1.7, 0.13, -2.7], to: [-1.3, 0.13, -2.8], look: [0.05, 0.42, -0.6], lookTo: [-0.05, 0.42, -0.6], fov: 33, aperture: 18, seconds: 6.5, wide: true },
];
const fast: Shot[] = [
  { from: [6.6, 0.95, 3.9], to: [6, 0.95, 3.2], look: [0, 0.42, 0.1], fov: 27, fovTo: 20, aperture: 8, seconds: 2.3, wide: true },
  { from: [2.4, 0.3, 1.9], to: [2.7, 0.3, 0.7], look: [0.5, 0.35, 0.9], lookTo: [0.5, 0.35, 0.3], fov: 32, aperture: 20, seconds: 1.5 },
  { from: [-0.9, 0.3, 2.5], to: [0.3, 0.5, 2.3], look: [0, 0.4, 0.6], fov: 32, aperture: 16, seconds: 1.7 },
  { from: [-5.6, 0.5, 1.4], to: [-5.6, 0.5, -1.2], look: [0, 0.42, 0.3], lookTo: [0, 0.42, -0.3], fov: 27, aperture: 10, seconds: 2.3, wide: true },
  { from: [-2.3, 0.35, -1.7], to: [-1.3, 0.5, -2.0], look: [-0.4, 0.45, -0.8], fov: 30, aperture: 22, seconds: 1.5 },
  { from: [3.4, 2.1, -2.2], to: [2.4, 2.3, -1.6], look: [0, 0.4, 0], fov: 34, fovTo: 29, aperture: 8, seconds: 2.3, wide: true },
  { from: [3, 0.22, -1], to: [2.8, 0.25, -0.2], look: [0.9, 0.28, -0.6], lookTo: [0.9, 0.28, -0.4], fov: 28, aperture: 24, seconds: 1.5 },
  { from: [3.9, 0.35, 2.3], to: [3.0, 0.3, 2.3], look: [0, 0.42, 0.2], fov: 25, fovTo: 31, aperture: 14, seconds: 2.1, wide: true },
];

/** With no shots, the camera makes one long move around the car. */
export const animations = [
  { id: 'slow', name: 'Slow film', shots: slow }, { id: 'around', name: 'Around the car', shots: [] as Shot[] }, { id: 'close', name: 'Close-ups', shots: close },
  { id: 'low', name: 'Low road', shots: low }, { id: 'fast', name: 'Fast replay', shots: fast },
] as const;
export type Animation = (typeof animations)[number]['id'];
