import * as THREE from 'three';

export interface FresnelXrayOptions {
  rimColor?: number;
  coreColor?: number;
  fresnelPow?: number;
  opacity?: number;
  gridScale?: number;
  scanStrength?: number;
}

const FRESNEL_XRAY_VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vWorldPos;

void main() {
  vec4 localPos = vec4(position, 1.0);
  vec3 localNorm = normal;
  #ifdef USE_INSTANCING
    localPos = instanceMatrix * localPos;
    localNorm = mat3(instanceMatrix) * localNorm;
  #endif

  vec4 worldPos = modelMatrix * localPos;
  vWorldPos = worldPos.xyz;
  vec3 wn = mat3(modelMatrix) * localNorm;
  float wnLen = length(wn);
  vNormalWorld = wnLen > 0.00001 ? wn / wnLen : vec3(0.0, 1.0, 0.0);
  vec3 vd = cameraPosition - worldPos.xyz;
  float vdLen = length(vd);
  vViewDir = vdLen > 0.00001 ? vd / vdLen : vec3(0.0, 0.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRESNEL_XRAY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColorRim;
uniform vec3 uColorCore;
uniform float uFresnelPow;
uniform float uTime;
uniform float uScanY;
uniform float uOpacity;
uniform float uGridScale;
uniform float uScanStrength;

varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vWorldPos;

float gridLineFromFract(float fVal, float coord, float widthMul) {
  float d = abs(fVal - 0.5);
  #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
    float fw = max(fwidth(coord), 0.00025);
    float line = 1.0 - smoothstep(fw * 0.42 * widthMul, fw * 1.38 * widthMul, d);
    float moireFade = 1.0 - smoothstep(0.24, 0.56, fw);
    return line * moireFade;
  #else
    return 1.0 - smoothstep(0.015 * widthMul, 0.045 * widthMul, d);
  #endif
}

void main() {
  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float oneMinusV = max(1.0 - ndotv, 0.0001);

  // Layered cubic Fresnel rim + sharp grazing silhouette filament
  float fresnel = pow(oneMinusV, max(uFresnelPow, 0.001));
  float cubicRim = oneMinusV * oneMinusV * oneMinusV;
  float sharpEdge = pow(oneMinusV, max(uFresnelPow * 2.2, 5.0));
  float rimProfile = clamp(fresnel * 0.58 + cubicRim * 0.52 + sharpEdge * 0.40, 0.0, 1.25);

  // 3D tri-planar world-space architectural grid + millimeter contour lattice
  vec3 an = abs(N);
  vec3 triW = an * an;
  triW = triW * triW;
  triW /= max(triW.x + triW.y + triW.z, 0.0001);

  vec3 wpMajor = vWorldPos * uGridScale;
  vec3 fmMajor = fract(wpMajor + 0.5);
  float gx = gridLineFromFract(fmMajor.x, wpMajor.x, 1.1);
  float gy = gridLineFromFract(fmMajor.y, wpMajor.y, 1.1);
  float gz = gridLineFromFract(fmMajor.z, wpMajor.z, 1.1);
  float majorGrid = max(gy, gz) * triW.x + max(gx, gz) * triW.y + max(gx, gy) * triW.z;

  vec3 wpMm = vWorldPos * 26.0;
  vec3 fmMm = fract(wpMm);
  float mx = gridLineFromFract(fmMm.x, wpMm.x, 0.78);
  float my = gridLineFromFract(fmMm.y, wpMm.y, 0.78);
  float mz = gridLineFromFract(fmMm.z, wpMm.z, 0.78);
  float mmLattice = max(my, mz) * triW.x + max(mx, mz) * triW.y + max(mx, my) * triW.z;

  // Sweeping double-line CAD elevation scan front
  float scanPos = uScanY + sin(uTime * 0.65) * 0.55;
  float dy = vWorldPos.y - scanPos;
  float pairGap = 0.026 + 0.003 * sin(uTime * 3.1);
  float scanLead = exp(-abs(dy) * 160.0);
  float scanTrail = exp(-abs(dy + pairGap) * 135.0) * 0.85;
  float scanHalo = exp(-abs(dy + pairGap * 0.45) * 14.0) * 0.30;
  float scan = (scanLead + scanTrail + scanHalo) * uScanStrength;

  float backDim = gl_FrontFacing ? 1.0 : 0.38;
  vec3 col = mix(uColorCore, uColorRim, clamp(rimProfile * 0.88, 0.0, 1.0));
  col += uColorRim * ((majorGrid * 0.18 + mmLattice * 0.22) * (1.0 + scan * 1.8 + cubicRim * 0.5));
  col += vec3(0.88, 0.96, 1.0) * (scan * 0.52);

  float alpha = clamp((0.08 + rimProfile * 0.82 + majorGrid * 0.14 + mmLattice * 0.12 + scan * 0.40) * uOpacity * backDim, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

const DEFAULT_RIM_COLOR = 0x7faee3;
const DEFAULT_CORE_COLOR = 0x102344;
const DEFAULT_FRESNEL_POW = 2.4;
const DEFAULT_OPACITY = 0.88;

/**
 * Creates an additive Fresnel X-Ray CAD blueprint cutaway ShaderMaterial
 * with 3D tri-planar millimeter contour lattice and sweeping scan front.
 */
export function createFresnelXrayMaterial(
  options: FresnelXrayOptions = {},
): THREE.ShaderMaterial {
  const rimColor = options.rimColor ?? DEFAULT_RIM_COLOR;
  const coreColor = options.coreColor ?? DEFAULT_CORE_COLOR;
  const fresnelPow =
    options.fresnelPow !== undefined && Number.isFinite(options.fresnelPow)
      ? Math.max(options.fresnelPow, 0.001)
      : DEFAULT_FRESNEL_POW;
  const opacity =
    options.opacity !== undefined && Number.isFinite(options.opacity)
      ? THREE.MathUtils.clamp(options.opacity, 0, 1)
      : DEFAULT_OPACITY;
  const gridScale =
    options.gridScale !== undefined && Number.isFinite(options.gridScale)
      ? Math.max(options.gridScale, 0.5)
      : 4.5;
  const scanStrength =
    options.scanStrength !== undefined && Number.isFinite(options.scanStrength)
      ? Math.max(options.scanStrength, 0)
      : 0.95;

  return new THREE.ShaderMaterial({
    name: 'FresnelXrayMaterial',
    vertexShader: FRESNEL_XRAY_VERTEX_SHADER,
    fragmentShader: FRESNEL_XRAY_FRAGMENT_SHADER,
    uniforms: {
      uColorRim: {
        value: new THREE.Color().setHex(rimColor, THREE.LinearSRGBColorSpace),
      },
      uColorCore: {
        value: new THREE.Color().setHex(coreColor, THREE.LinearSRGBColorSpace),
      },
      uFresnelPow: { value: fresnelPow },
      uTime: { value: 0 },
      uScanY: { value: 0.45 },
      uOpacity: { value: opacity },
      uGridScale: { value: gridScale },
      uScanStrength: { value: scanStrength },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
