import * as THREE from 'three';

const FEA_VON_MISES_VERTEX_SHADER = /* glsl */ `
attribute float aStress;
varying float vStress;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

void main() {
  vStress = aStress;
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

const FEA_VON_MISES_FRAGMENT_SHADER = /* glsl */ `
uniform float uLoadScale;
uniform float uTime;
uniform float uScanY;

varying float vStress;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

vec3 vonMisesPalette(float t) {
  vec3 c0 = vec3(0.0431, 0.1765, 0.4784); // 0.00 deep cobalt
  vec3 c1 = vec3(0.0549, 0.5294, 0.7882); // 0.22 steel cyan
  vec3 c2 = vec3(0.0980, 0.7216, 0.4784); // 0.45 emerald teal
  vec3 c3 = vec3(0.9412, 0.7059, 0.1608); // 0.68 amber gold
  vec3 c4 = vec3(0.9176, 0.3451, 0.0471); // 0.88 signal orange
  vec3 c5 = vec3(0.8627, 0.1490, 0.1490); // 1.00 crimson peak

  vec3 col = mix(c0, c1, clamp((t - 0.00) / 0.22, 0.0, 1.0));
  col = mix(col, c2, clamp((t - 0.22) / 0.23, 0.0, 1.0));
  col = mix(col, c3, clamp((t - 0.45) / 0.23, 0.0, 1.0));
  col = mix(col, c4, clamp((t - 0.68) / 0.20, 0.0, 1.0));
  col = mix(col, c5, clamp((t - 0.88) / 0.12, 0.0, 1.0));
  return col;
}

void main() {
  float rawStress = max(0.0, vStress) * max(0.0, uLoadScale);
  float stress = clamp(rawStress, 0.0, 1.0);

  // SolidWorks-style 0.10-step quantized band terracing blended with smooth ramp
  float bandPos = clamp(stress, 0.0, 0.9999) * 10.0;
  float bandIndex = floor(bandPos);
  float bandFrac = fract(bandPos);
  #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
    float bandFw = clamp(fwidth(bandPos), 0.002, 0.35);
    float bandEdge = smoothstep(0.0, bandFw * 1.55, bandFrac);
  #else
    float bandEdge = smoothstep(0.0, 0.045, bandFrac);
  #endif
  float prevBand = max(bandIndex - 1.0, 0.0) * 0.10 + 0.05;
  float currBand = bandIndex * 0.10 + 0.05;
  vec3 quantCol = mix(vonMisesPalette(prevBand), vonMisesPalette(currBand), bandEdge);
  vec3 smoothCol = vonMisesPalette(stress);
  vec3 baseCol = mix(smoothCol, quantCol, mix(0.40, 0.18, smoothstep(0.92, 1.0, stress)));

  // 3-point shaded curvature + dual-lobe metallic specular + Fresnel edge
  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  vec3 Lkey = normalize(vec3(0.58, 0.72, 0.48));
  vec3 Lfill = normalize(vec3(-0.62, 0.26, 0.56));
  vec3 Lrim = normalize(vec3(-0.66, 0.34, -0.66));

  float wrapKey = clamp(dot(N, Lkey) * 0.58 + 0.42, 0.0, 1.0);
  float diffFill = max(dot(N, Lfill), 0.0) * 0.21;
  float hemi = mix(0.58, 1.06, N.y * 0.5 + 0.5);
  float lightTerm = (wrapKey * 0.80 + diffFill + 0.12) * hemi;

  vec3 Hkey = normalize(Lkey + V);
  float ndoth = max(dot(N, Hkey), 0.0001);
  float specTight = pow(ndoth, 56.0) * 0.30;
  float specBroad = pow(ndoth, 14.0) * 0.12;
  float rimBack = pow(max(dot(N, Lrim), 0.0), 2.0) * 0.22;
  float oneMinusV = max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0001);
  float fresnel = oneMinusV * oneMinusV * oneMinusV;

  vec3 shaded = baseCol * lightTerm;
  shaded += mix(baseCol, vec3(0.92, 0.96, 1.0), 0.35) * specBroad;
  shaded += vec3(0.90, 0.95, 1.0) * (specTight + rimBack * (0.28 + fresnel * 1.45));
  shaded += mix(baseCol, vec3(0.76, 0.88, 1.0), 0.64) * fresnel * 0.34;

  // Peak stress concentration subtle pulse (> 0.88)
  float hotMask = smoothstep(0.88, 1.0, stress);
  float hotPulse = 0.5 + 0.5 * sin(uTime * 4.0);
  shaded += vec3(0.30, 0.05, 0.03) * hotMask * (0.22 + 0.40 * hotPulse);

  // Anti-aliased iso-stress contour hairlines every 0.10 increment
  float coordMinor = rawStress * 10.0;
  float dMinor = abs(fract(coordMinor + 0.5) - 0.5);
  float rangeClip = smoothstep(0.015, 0.045, rawStress) * (1.0 - smoothstep(0.992, 1.018, rawStress));
  #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
    float fwMin = max(fwidth(coordMinor), 0.0001);
    float gMask = smoothstep(0.00025, 0.0040, fwMin) * (1.0 - smoothstep(0.30, 0.62, fwMin));
    float contour = (1.0 - smoothstep(fwMin * 0.44, fwMin * 1.32, dMinor)) * gMask * 0.64 * rangeClip;
  #else
    float contour = (1.0 - smoothstep(0.014, 0.040, dMinor)) * 0.54 * rangeClip;
  #endif

  vec3 inkDark = shaded * 0.20 + vec3(0.012, 0.018, 0.032);
  shaded = mix(shaded, inkDark, contour);

  gl_FragColor = vec4(shaded, 1.0);
}
`;

/**
 * Creates a SolidWorks-style FEA von Mises stress colormap ShaderMaterial
 * with 0.10-step iso-stress contours, 3-point shaded curvature, and Fresnel rim.
 */
export function createFeaVonMisesMaterial(
  initialLoadScale = 1.0,
): THREE.ShaderMaterial {
  const safeLoadScale = Number.isFinite(initialLoadScale)
    ? Math.max(0, initialLoadScale)
    : 1.0;

  return new THREE.ShaderMaterial({
    name: 'FeaVonMisesMaterial',
    vertexShader: FEA_VON_MISES_VERTEX_SHADER,
    fragmentShader: FEA_VON_MISES_FRAGMENT_SHADER,
    uniforms: {
      uLoadScale: { value: safeLoadScale },
      uTime: { value: 0 },
      uScanY: { value: 0.4 },
    },
  });
}

/**
 * Evaluates a local-space scalar stress callback at every vertex and writes a
 * sanitized, clamped [0, 1] Float32BufferAttribute named `aStress`.
 */
export function tagGeometryStress(
  geometry: THREE.BufferGeometry,
  stressFn: (x: number, y: number, z: number) => number,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  if (!position) {
    return geometry;
  }

  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }

  const count = position.count;
  const stressValues = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const raw = stressFn(position.getX(i), position.getY(i), position.getZ(i));
    stressValues[i] = Number.isFinite(raw)
      ? THREE.MathUtils.clamp(raw, 0, 1)
      : 0;
  }

  geometry.setAttribute(
    'aStress',
    new THREE.Float32BufferAttribute(stressValues, 1),
  );
  return geometry;
}
