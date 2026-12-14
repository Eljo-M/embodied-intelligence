import * as THREE from 'three';

export interface CurlBokehField {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

const CURL_BOKEH_VERTEX_SHADER = /* glsl */ `
attribute float aScale;
attribute float aPhase;
uniform float uTime;
uniform float uPixelRatio;
varying float vAlpha;

void main() {
  vec3 pos = position;
  pos.x += sin(uTime * 0.25 + aPhase) * 0.14;
  pos.y += cos(uTime * 0.20 + aPhase * 1.3) * 0.12;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(-mvPosition.z, 1.0);
  gl_PointSize = clamp(aScale * uPixelRatio * (18.0 / dist), 2.0, 14.0);
  vAlpha = clamp(1.0 / (1.0 + dist * 0.08), 0.08, 0.42);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const CURL_BOKEH_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float r = length(uv);
  if (r > 0.5) discard;

  // Thin-lens optical Circle-of-Confusion soft bokeh disc
  float disc = smoothstep(0.5, 0.18, r);
  float ring = smoothstep(0.46, 0.36, r) * 0.15;
  gl_FragColor = vec4(uColor, (disc * 0.7 + ring) * vAlpha);
}
`;

const DEFAULT_PARTICLE_COUNT = 360;

/** Deterministic mulberry32 PRNG for reproducible atmospheric mote distribution. */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a sparse, low-opacity thin-lens optical bokeh particle volume
 * suited for dark studio hardware viewports.
 */
export function createCurlBokehField(
  count = DEFAULT_PARTICLE_COUNT,
): CurlBokehField {
  const particleCount = Number.isFinite(count)
    ? Math.max(0, Math.floor(count))
    : DEFAULT_PARTICLE_COUNT;

  const positions = new Float32Array(particleCount * 3);
  const scales = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);
  const rand = createSeededRandom(0x22d0f7a1);

  for (let i = 0; i < particleCount; i += 1) {
    const i3 = i * 3;
    // Distribute around a studio box volume biased slightly behind the hero rig
    positions[i3] = (rand() - 0.5) * 9.0;
    positions[i3 + 1] = (rand() - 0.42) * 6.4;
    positions[i3 + 2] = (rand() - 0.64) * 7.2;

    // Skew scale toward finer dust motes with occasional larger shallow-DOF discs
    scales[i] = 0.55 + Math.pow(rand(), 1.8) * 1.1;
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const pixelRatio =
    typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, 2)
      : 1;

  const material = new THREE.ShaderMaterial({
    name: 'CurlBokehParticleMaterial',
    vertexShader: CURL_BOKEH_VERTEX_SHADER,
    fragmentShader: CURL_BOKEH_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uColor: {
        value: new THREE.Color().setRGB(
          0.55,
          0.72,
          0.92,
          THREE.LinearSRGBColorSpace,
        ),
      },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'StudioCurlBokehField';
  points.frustumCulled = false;

  const dispose = (): void => {
    geometry.dispose();
    material.dispose();
  };

  return { points, material, dispose };
}
