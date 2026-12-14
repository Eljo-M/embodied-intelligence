import * as THREE from 'three';
import { createFeaVonMisesMaterial } from '../shaders/feaVonMises';
import { createFresnelXrayMaterial } from '../shaders/fresnelXray';

export interface StudioEnvironment {
  envMap: THREE.Texture;
  dispose: () => void;
}

export interface ProceduralTextureMaps {
  map?: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface HardwareMaterialSet {
  ceramicShell: THREE.MeshPhysicalMaterial;
  ceramicMatte: THREE.MeshPhysicalMaterial;
  darkTitanium: THREE.MeshPhysicalMaterial;
  carbonFrame: THREE.MeshPhysicalMaterial;
  braidedMuscle: THREE.MeshPhysicalMaterial;
  machinedSteel: THREE.MeshPhysicalMaterial;
  chromeRod: THREE.MeshPhysicalMaterial;
  steelBlueAccent: THREE.MeshPhysicalMaterial;
  bronzePin: THREE.MeshPhysicalMaterial;
  tactileGrip: THREE.MeshPhysicalMaterial;
  crimsonCable: THREE.MeshPhysicalMaterial;
  forearmShellGlass: THREE.MeshPhysicalMaterial;
  tendonLine: THREE.MeshPhysicalMaterial;
  beltRubber: THREE.MeshPhysicalMaterial;
  xrayOuter: THREE.ShaderMaterial;
  xrayInner: THREE.ShaderMaterial;
  xrayEdge: THREE.LineBasicMaterial;
  feaMaterial: THREE.ShaderMaterial;
  dispose: () => void;
}

interface SoftboxPanelSpec {
  color: string;
  intensity: number;
  width: number;
  height: number;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

const STUDIO_SOFTBOXES: readonly SoftboxPanelSpec[] = [
  // Overhead cool-white primary diffuser
  {
    color: '#E2ECFA',
    intensity: 3.7,
    width: 11.0,
    height: 5.5,
    position: [0, 6.2, 0.6],
    target: [0, 0, 0],
  },
  // Left rim steel-blue strip kicker
  {
    color: '#5B8EC9',
    intensity: 3.1,
    width: 4.8,
    height: 9.5,
    position: [-6.8, 1.4, -1.6],
    target: [0, 0.5, 0],
  },
  // Right subtle warm key panel to lift pearl ceramic and burnished bronze
  {
    color: '#ECE3D6',
    intensity: 3.0,
    width: 6.4,
    height: 6.8,
    position: [6.4, 2.2, 3.2],
    target: [0, 0.4, 0],
  },
  // Subtle dark slate floor bounce to lift downward-facing metals
  {
    color: '#141B26',
    intensity: 1.2,
    width: 22.0,
    height: 22.0,
    position: [0, -4.8, 0],
    target: [0, 0, 0],
  },
  // Low rear fill card for gear-tooth and silhouette separation
  {
    color: '#2B3A50',
    intensity: 1.4,
    width: 12.0,
    height: 4.4,
    position: [0.4, -0.6, -7.2],
    target: [0, 0, 0],
  },
  // Restrained frontal fill card for continuous chrome and titanium specular sweep
  {
    color: '#202938',
    intensity: 1.0,
    width: 10.0,
    height: 5.0,
    position: [0, 1.0, 8.2],
    target: [0, 0.2, 0],
  },
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createOffscreenCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  tracked: THREE.Texture[],
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  tracked.push(texture);
  return texture;
}

/**
 * Generates satin pearl-ceramic white (#E4E8EE) panel-seam armor maps (albedo,
 * chamfered seam bump, and micro-stippled satin roughness).
 */
export function createCeramicArmorTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 512;
  const albedoSurface = createOffscreenCanvas(size, size);
  const bumpSurface = createOffscreenCanvas(size, size);
  const roughSurface = createOffscreenCanvas(size, size);
  if (!albedoSurface || !bumpSurface || !roughSurface) return null;

  const { canvas: albedoCanvas, ctx: aCtx } = albedoSurface;
  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const { canvas: roughCanvas, ctx: rCtx } = roughSurface;
  const rand = createSeededRandom(104729);

  // Pearl-ceramic white base coat (#E4E8EE)
  aCtx.fillStyle = '#E4E8EE';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(224,224,224)';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(96,96,96)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle tonal modulation across modular armor quadrants
  const panelTones = [
    { x: 0, y: 0, w: 256, h: 256, a: 'rgba(255,255,255,0.06)', r: 'rgb(92,92,92)' },
    { x: 256, y: 0, w: 256, h: 256, a: 'rgba(182,193,208,0.08)', r: 'rgb(104,104,104)' },
    { x: 0, y: 256, w: 256, h: 256, a: 'rgba(188,198,212,0.06)', r: 'rgb(100,100,100)' },
    { x: 256, y: 256, w: 256, h: 256, a: 'rgba(255,255,255,0.04)', r: 'rgb(94,94,94)' },
  ];
  for (const panel of panelTones) {
    aCtx.fillStyle = panel.a;
    aCtx.fillRect(panel.x, panel.y, panel.w, panel.h);
    rCtx.fillStyle = panel.r;
    rCtx.fillRect(panel.x, panel.y, panel.w, panel.h);
  }

  // Ultra-fine satin ceramic mineral micro-grain
  for (let i = 0; i < 6500; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const tone = rand() > 0.5 ? 250 : 204;
    aCtx.fillStyle = `rgba(${tone},${tone + 2},${Math.min(255, tone + 5)},0.16)`;
    aCtx.fillRect(x, y, 1.5, 1.5);

    const bv = Math.round(214 + rand() * 18);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 1.5, 1.5);

    const rv = Math.round(86 + rand() * 24);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Chamfered architectural panel seam grooves
  const strokeSeam = (x1: number, y1: number, x2: number, y2: number): void => {
    aCtx.strokeStyle = 'rgba(255,255,255,0.55)';
    aCtx.lineWidth = 5;
    aCtx.beginPath();
    aCtx.moveTo(x1 + 1, y1 + 1);
    aCtx.lineTo(x2 + 1, y2 + 1);
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(134,146,164,0.68)';
    aCtx.lineWidth = 2.2;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    bCtx.strokeStyle = 'rgb(245,245,245)';
    bCtx.lineWidth = 6;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgb(62,62,62)';
    bCtx.lineWidth = 2.5;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = 'rgb(198,198,198)';
    rCtx.lineWidth = 4;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  };

  strokeSeam(0, 256, size, 256);
  strokeSeam(256, 0, 256, size);
  strokeSeam(0, 128, 192, 128);
  strokeSeam(192, 128, 256, 192);
  strokeSeam(256, 352, 320, 416);
  strokeSeam(320, 416, size, 416);

  // Flush micro-alignment fastener dimples beside seams
  const fasteners: ReadonlyArray<readonly [number, number]> = [
    [24, 24],
    [232, 24],
    [280, 24],
    [488, 24],
    [24, 232],
    [232, 232],
    [280, 280],
    [488, 280],
    [24, 488],
    [280, 488],
  ];
  for (const [fx, fy] of fasteners) {
    aCtx.fillStyle = 'rgba(130,141,158,0.58)';
    aCtx.beginPath();
    aCtx.arc(fx, fy, 3.1, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = 'rgb(78,78,78)';
    bCtx.beginPath();
    bCtx.arc(fx, fy, 3.4, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = 'rgb(176,176,176)';
    rCtx.beginPath();
    rCtx.arc(fx, fy, 3.6, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: finalizeCanvasTexture(albedoCanvas, 1.5, 1.5, true, tracked),
    bumpMap: finalizeCanvasTexture(bumpCanvas, 1.5, 1.5, false, tracked),
    roughnessMap: finalizeCanvasTexture(roughCanvas, 1.5, 1.5, false, tracked),
  };
}

/**
 * Generates seamless 2x2 twill woven carbon-fiber maps with anisotropic tow
 * sheen gradients simulating clear-coated prepreg graphite weave.
 */
export function createCarbonTwillTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 256;
  const cells = 16;
  const cellPx = size / cells;
  const albedoSurface = createOffscreenCanvas(size, size);
  const bumpSurface = createOffscreenCanvas(size, size);
  const roughSurface = createOffscreenCanvas(size, size);
  if (!albedoSurface || !bumpSurface || !roughSurface) return null;

  const { canvas: albedoCanvas, ctx: aCtx } = albedoSurface;
  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const { canvas: roughCanvas, ctx: rCtx } = roughSurface;

  aCtx.fillStyle = '#0B0E14';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(42,42,42)';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(172,172,172)';
  rCtx.fillRect(0, 0, size, size);

  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      const isWarp = (col + row) % 4 < 2;
      const x = col * cellPx;
      const y = row * cellPx;
      const pad = 0.85;
      const w = cellPx - pad * 2;
      const h = cellPx - pad * 2;

      const aGrad = isWarp
        ? aCtx.createLinearGradient(x, y, x + cellPx, y)
        : aCtx.createLinearGradient(x, y, x, y + cellPx);

      if (isWarp) {
        aGrad.addColorStop(0, '#12161E');
        aGrad.addColorStop(0.5, '#2E3644');
        aGrad.addColorStop(1, '#12161E');
      } else {
        aGrad.addColorStop(0, '#0E1219');
        aGrad.addColorStop(0.5, '#222936');
        aGrad.addColorStop(1, '#0E1219');
      }
      aCtx.fillStyle = aGrad;
      aCtx.fillRect(x + pad, y + pad, w, h);

      // Subtle micro-filament striping along each graphite tow
      aCtx.strokeStyle = 'rgba(255,255,255,0.045)';
      aCtx.lineWidth = 0.7;
      for (let s = 3; s < cellPx - 2; s += 3) {
        aCtx.beginPath();
        if (isWarp) {
          aCtx.moveTo(x + s, y + pad);
          aCtx.lineTo(x + s, y + cellPx - pad);
        } else {
          aCtx.moveTo(x + pad, y + s);
          aCtx.lineTo(x + cellPx - pad, y + s);
        }
        aCtx.stroke();
      }

      const bGrad = isWarp
        ? bCtx.createLinearGradient(x, y, x + cellPx, y)
        : bCtx.createLinearGradient(x, y, x, y + cellPx);
      bGrad.addColorStop(0, 'rgb(88,88,88)');
      bGrad.addColorStop(0.5, 'rgb(228,228,228)');
      bGrad.addColorStop(1, 'rgb(88,88,88)');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x + pad, y + pad, w, h);

      const rGrad = isWarp
        ? rCtx.createLinearGradient(x, y, x + cellPx, y)
        : rCtx.createLinearGradient(x, y, x, y + cellPx);
      rGrad.addColorStop(0, 'rgb(148,148,148)');
      rGrad.addColorStop(0.5, isWarp ? 'rgb(74,74,74)' : 'rgb(98,98,98)');
      rGrad.addColorStop(1, 'rgb(148,148,148)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(x + pad, y + pad, w, h);
    }
  }

  return {
    map: finalizeCanvasTexture(albedoCanvas, 4, 4, true, tracked),
    bumpMap: finalizeCanvasTexture(bumpCanvas, 4, 4, false, tracked),
    roughnessMap: finalizeCanvasTexture(roughCanvas, 4, 4, false, tracked),
  };
}

/**
 * Generates dark braided synthetic deltoid muscle texture evoking interlaced
 * helical myofiber actuation sleeves seen beneath humanoid shoulder armor.
 */
export function createBraidedMuscleTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 256;
  const albedoSurface = createOffscreenCanvas(size, size);
  const bumpSurface = createOffscreenCanvas(size, size);
  const roughSurface = createOffscreenCanvas(size, size);
  if (!albedoSurface || !bumpSurface || !roughSurface) return null;

  const { canvas: albedoCanvas, ctx: aCtx } = albedoSurface;
  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const { canvas: roughCanvas, ctx: rCtx } = roughSurface;

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;

      // Cross-helical synthetic braid strands plus axial muscle bundle ribbing
      const strandA = 0.5 + 0.5 * Math.cos(twoPi * (u * 12 + v * 6));
      const strandB = 0.5 + 0.5 * Math.cos(twoPi * (u * 12 - v * 6) + Math.PI);
      const bundle = 0.5 + 0.5 * Math.cos(twoPi * u * 4);
      const microFiber = 0.5 + 0.5 * Math.sin(twoPi * (u * 48 + v * 12));

      const weaveHeight = Math.max(strandA * strandA, strandB * strandB);
      const elevation = weaveHeight * (0.68 + 0.24 * bundle) + microFiber * 0.08;
      const clamped = Math.max(0, Math.min(1, elevation));

      const idx = (y * size + x) * 4;
      const baseR = Math.round(13 + clamped * 29);
      const baseG = Math.round(16 + clamped * 33);
      const baseB = Math.round(22 + clamped * 41);

      aImg.data[idx] = baseR;
      aImg.data[idx + 1] = baseG;
      aImg.data[idx + 2] = baseB;
      aImg.data[idx + 3] = 255;

      const bumpVal = Math.round(30 + clamped * 218);
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      const roughVal = Math.round(210 - clamped * 86);
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeCanvasTexture(albedoCanvas, 2.5, 2.5, true, tracked),
    bumpMap: finalizeCanvasTexture(bumpCanvas, 2.5, 2.5, false, tracked),
    roughnessMap: finalizeCanvasTexture(roughCanvas, 2.5, 2.5, false, tracked),
  };
}

/**
 * Generates directional brushed CNC titanium bump and roughness grain for
 * machined structural links, planetary housings, and burnished bronze pins.
 */
export function createBrushedTitaniumTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 512;
  const bumpSurface = createOffscreenCanvas(size, size);
  const roughSurface = createOffscreenCanvas(size, size);
  if (!bumpSurface || !roughSurface) return null;

  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const { canvas: roughCanvas, ctx: rCtx } = roughSurface;
  const rand = createSeededRandom(314159);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(116,116,116)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal CNC toolpath feed bands
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin((y / size) * Math.PI * 24) * 10;
    const jitter = (rand() - 0.5) * 28;
    const bv = Math.max(40, Math.min(220, Math.round(128 + wave + jitter)));
    const rv = Math.max(70, Math.min(176, Math.round(118 - wave * 0.6 + jitter * 0.8)));
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 2);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 2);
  }

  // Fine anisotropic hairline brushing scratches wrapping cleanly across width
  for (let i = 0; i < 1600; i += 1) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 36 + rand() * 180;
    const bright = rand() > 0.48;
    const bv = bright ? 196 : 68;
    const rv = bright ? 84 : 158;
    const alpha = 0.14 + rand() * 0.22;

    bCtx.fillStyle = `rgba(${bv},${bv},${bv},${alpha.toFixed(2)})`;
    bCtx.fillRect(x, y, len, 1);
    if (x + len > size) {
      bCtx.fillRect(0, y, x + len - size, 1);
    }

    rCtx.fillStyle = `rgba(${rv},${rv},${rv},${alpha.toFixed(2)})`;
    rCtx.fillRect(x, y, len, 1);
    if (x + len > size) {
      rCtx.fillRect(0, y, x + len - size, 1);
    }
  }

  return {
    bumpMap: finalizeCanvasTexture(bumpCanvas, 2, 2, false, tracked),
    roughnessMap: finalizeCanvasTexture(roughCanvas, 2, 2, false, tracked),
  };
}

/**
 * Generates micro-ridged dark tactile elastomer grip maps for anthropomorphic
 * volar palm inserts and articulated finger pads.
 */
export function createTactileGripTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 256;
  const albedoSurface = createOffscreenCanvas(size, size);
  const bumpSurface = createOffscreenCanvas(size, size);
  const roughSurface = createOffscreenCanvas(size, size);
  if (!albedoSurface || !bumpSurface || !roughSurface) return null;

  const { canvas: albedoCanvas, ctx: aCtx } = albedoSurface;
  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const { canvas: roughCanvas, ctx: rCtx } = roughSurface;
  const rand = createSeededRandom(271828);

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      // Subtle arched grip ridge pattern with matte elastomer pebble grain
      const arch = Math.sin(u * Math.PI) * 0.045;
      const ridge = 0.5 + 0.5 * Math.sin(twoPi * (v + arch) * 26);
      const shaped = Math.pow(ridge, 0.72);
      const pebble = (rand() - 0.5) * 0.14;
      const h = Math.max(0, Math.min(1, shaped * 0.88 + 0.06 + pebble));

      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.round(14 + h * 18);
      aImg.data[idx + 1] = Math.round(17 + h * 21);
      aImg.data[idx + 2] = Math.round(23 + h * 25);
      aImg.data[idx + 3] = 255;

      const bv = Math.round(32 + h * 214);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.round(238 - h * 34);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeCanvasTexture(albedoCanvas, 2, 2, true, tracked),
    bumpMap: finalizeCanvasTexture(bumpCanvas, 2, 2, false, tracked),
    roughnessMap: finalizeCanvasTexture(roughCanvas, 2, 2, false, tracked),
  };
}

/**
 * Generates a muted crimson-copper (#6E2A2D) braided cable texture matching
 * routed actuator sleeving accents in the studio hero render.
 */
function createCrimsonCableTextures(
  tracked: THREE.Texture[],
): ProceduralTextureMaps | null {
  const size = 128;
  const albedoSurface = createOffscreenCanvas(size, size);
  const bumpSurface = createOffscreenCanvas(size, size);
  if (!albedoSurface || !bumpSurface) return null;

  const { canvas: albedoCanvas, ctx: aCtx } = albedoSurface;
  const { canvas: bumpCanvas, ctx: bCtx } = bumpSurface;
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const braidA = 0.5 + 0.5 * Math.cos(twoPi * (u * 8 + v * 8));
      const braidB = 0.5 + 0.5 * Math.cos(twoPi * (u * 8 - v * 8) + Math.PI);
      const crest = Math.max(braidA, braidB);
      const idx = (y * size + x) * 4;

      // Anchored around muted crimson-copper #6E2A2D (110, 42, 45)
      aImg.data[idx] = Math.round(58 + crest * 76);
      aImg.data[idx + 1] = Math.round(20 + crest * 34);
      aImg.data[idx + 2] = Math.round(23 + crest * 32);
      aImg.data[idx + 3] = 255;

      const bv = Math.round(48 + crest * 196);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: finalizeCanvasTexture(albedoCanvas, 1, 10, true, tracked),
    bumpMap: finalizeCanvasTexture(bumpCanvas, 1, 10, false, tracked),
  };
}

/**
 * Generates a prefiltered studio softbox environment map entirely offscreen via
 * THREE.PMREMGenerator without fetching external HDRI assets.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): StudioEnvironment {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0B0F16');

  const tempGeometries: THREE.BufferGeometry[] = [];
  const tempMaterials: THREE.Material[] = [];

  for (const spec of STUDIO_SOFTBOXES) {
    const geometry = new THREE.PlaneGeometry(spec.width, spec.height);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.color).multiplyScalar(spec.intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const panel = new THREE.Mesh(geometry, material);
    panel.position.set(spec.position[0], spec.position[1], spec.position[2]);
    panel.lookAt(spec.target[0], spec.target[1], spec.target[2]);
    envScene.add(panel);

    tempGeometries.push(geometry);
    tempMaterials.push(material);
  }

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const renderTarget = pmremGenerator.fromScene(envScene, 0.035, 0.1, 50);

  // Release temporary scene geometry, materials, and generator shaders after baking
  for (const geometry of tempGeometries) {
    geometry.dispose();
  }
  for (const material of tempMaterials) {
    material.dispose();
  }
  pmremGenerator.dispose();

  return {
    envMap: renderTarget.texture,
    dispose: (): void => {
      renderTarget.dispose();
    },
  };
}

/**
 * Creates calibrated procedural PBR robotics hardware materials paired with
 * Fresnel X-Ray cutaway shaders and the FEA von Mises stress-map shader.
 */
export function createHardwareMaterials(): HardwareMaterialSet {
  const trackedTextures: THREE.Texture[] = [];

  const ceramicMaps = createCeramicArmorTextures(trackedTextures);
  const carbonMaps = createCarbonTwillTextures(trackedTextures);
  const muscleMaps = createBraidedMuscleTextures(trackedTextures);
  const titaniumMaps = createBrushedTitaniumTextures(trackedTextures);
  const gripMaps = createTactileGripTextures(trackedTextures);
  const cableMaps = createCrimsonCableTextures(trackedTextures);

  const ceramicShell = new THREE.MeshPhysicalMaterial({
    name: 'CeramicShell',
    color: ceramicMaps?.map ? 0xffffff : 0xe4e8ee,
    ...(ceramicMaps?.map ? { map: ceramicMaps.map } : {}),
    ...(ceramicMaps ? { bumpMap: ceramicMaps.bumpMap, bumpScale: 0.0085 } : {}),
    ...(ceramicMaps?.roughnessMap ? { roughnessMap: ceramicMaps.roughnessMap } : {}),
    roughness: ceramicMaps?.roughnessMap ? 0.78 : 0.3,
    metalness: 0.06,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.16,
    side: THREE.DoubleSide,
  });

  const ceramicMatte = new THREE.MeshPhysicalMaterial({
    name: 'CeramicMatte',
    color: 0xdbe0e8,
    ...(ceramicMaps ? { bumpMap: ceramicMaps.bumpMap, bumpScale: 0.004 } : {}),
    ...(ceramicMaps?.roughnessMap ? { roughnessMap: ceramicMaps.roughnessMap } : {}),
    roughness: ceramicMaps?.roughnessMap ? 0.94 : 0.44,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.34,
  });

  const darkTitanium = new THREE.MeshPhysicalMaterial({
    name: 'DarkTitanium',
    color: 0x1e242e,
    ...(titaniumMaps ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.0055 } : {}),
    ...(titaniumMaps?.roughnessMap ? { roughnessMap: titaniumMaps.roughnessMap } : {}),
    roughness: titaniumMaps?.roughnessMap ? 0.62 : 0.28,
    metalness: 0.88,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
    envMapIntensity: 1.3,
  });

  const carbonFrame = new THREE.MeshPhysicalMaterial({
    name: 'CarbonFrame',
    color: carbonMaps?.map ? 0xffffff : 0x141922,
    ...(carbonMaps?.map ? { map: carbonMaps.map } : {}),
    ...(carbonMaps ? { bumpMap: carbonMaps.bumpMap, bumpScale: 0.011 } : {}),
    ...(carbonMaps?.roughnessMap ? { roughnessMap: carbonMaps.roughnessMap } : {}),
    roughness: carbonMaps?.roughnessMap ? 0.74 : 0.4,
    metalness: 0.32,
    clearcoat: 0.56,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.24,
  });

  const braidedMuscle = new THREE.MeshPhysicalMaterial({
    name: 'BraidedMuscle',
    color: muscleMaps?.map ? 0xffffff : 0x171c25,
    ...(muscleMaps?.map ? { map: muscleMaps.map } : {}),
    ...(muscleMaps ? { bumpMap: muscleMaps.bumpMap, bumpScale: 0.016 } : {}),
    ...(muscleMaps?.roughnessMap ? { roughnessMap: muscleMaps.roughnessMap } : {}),
    roughness: muscleMaps?.roughnessMap ? 0.86 : 0.58,
    metalness: 0.22,
    sheen: 0.45,
    sheenRoughness: 0.56,
    sheenColor: new THREE.Color(0x3a4659),
    envMapIntensity: 1.05,
  });

  const machinedSteel = new THREE.MeshPhysicalMaterial({
    name: 'MachinedSteel',
    color: 0xa2aebd,
    ...(titaniumMaps ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.0035 } : {}),
    ...(titaniumMaps?.roughnessMap ? { roughnessMap: titaniumMaps.roughnessMap } : {}),
    roughness: titaniumMaps?.roughnessMap ? 0.46 : 0.2,
    metalness: 0.94,
    envMapIntensity: 1.25,
  });

  const chromeRod = new THREE.MeshPhysicalMaterial({
    name: 'ChromeRod',
    color: 0xdde4ee,
    roughness: 0.08,
    metalness: 0.98,
    envMapIntensity: 1.3,
  });

  const steelBlueAccent = new THREE.MeshPhysicalMaterial({
    name: 'SteelBlueAccent',
    color: 0x4f80bc,
    ...(titaniumMaps ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.0025 } : {}),
    roughness: 0.28,
    metalness: 0.68,
    envMapIntensity: 1.2,
  });

  const bronzePin = new THREE.MeshPhysicalMaterial({
    name: 'BronzePin',
    color: 0xa87a54,
    ...(titaniumMaps ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.0032 } : {}),
    ...(titaniumMaps?.roughnessMap ? { roughnessMap: titaniumMaps.roughnessMap } : {}),
    roughness: titaniumMaps?.roughnessMap ? 0.56 : 0.28,
    metalness: 0.88,
    clearcoat: 0.24,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.26,
  });

  const tactileGrip = new THREE.MeshPhysicalMaterial({
    name: 'TactileGrip',
    color: gripMaps?.map ? 0xffffff : 0x141820,
    ...(gripMaps?.map ? { map: gripMaps.map } : {}),
    ...(gripMaps ? { bumpMap: gripMaps.bumpMap, bumpScale: 0.014 } : {}),
    ...(gripMaps?.roughnessMap ? { roughnessMap: gripMaps.roughnessMap } : {}),
    roughness: gripMaps?.roughnessMap ? 0.96 : 0.84,
    metalness: 0.04,
    envMapIntensity: 0.75,
  });

  const crimsonCable = new THREE.MeshPhysicalMaterial({
    name: 'CrimsonCable',
    color: cableMaps?.map ? 0xffffff : 0x6e2a2d,
    ...(cableMaps?.map ? { map: cableMaps.map } : {}),
    ...(cableMaps ? { bumpMap: cableMaps.bumpMap, bumpScale: 0.013 } : {}),
    roughness: 0.54,
    metalness: 0.36,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.1,
  });

  const forearmShellGlass = new THREE.MeshPhysicalMaterial({
    name: 'ForearmShellGlass',
    color: 0xcad5e4,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.38,
    transmission: 0,
    clearcoat: 0.7,
    clearcoatRoughness: 0.14,
    depthWrite: false,
  });

  const tendonLine = new THREE.MeshPhysicalMaterial({
    name: 'TendonLine',
    color: 0x7faee3,
    emissive: 0x325d94,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });

  const beltRubber = new THREE.MeshPhysicalMaterial({
    name: 'BeltRubber',
    color: 0x151920,
    ...(gripMaps ? { bumpMap: gripMaps.bumpMap, bumpScale: 0.008 } : {}),
    roughness: 0.82,
    metalness: 0.06,
  });

  const xrayOuter = createFresnelXrayMaterial({
    rimColor: 0x6ba6e6,
    coreColor: 0x0d182b,
    fresnelPow: 2.6,
    opacity: 0.68,
  });

  const xrayInner = createFresnelXrayMaterial({
    rimColor: 0x9bc8fa,
    coreColor: 0x1a3254,
    fresnelPow: 1.85,
    opacity: 0.94,
  });

  const xrayEdge = new THREE.LineBasicMaterial({
    name: 'XrayEdgeLine',
    color: 0x7faee3,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const feaMaterial = createFeaVonMisesMaterial(1.0);

  const allMaterials: THREE.Material[] = [
    ceramicShell,
    ceramicMatte,
    darkTitanium,
    carbonFrame,
    braidedMuscle,
    machinedSteel,
    chromeRod,
    steelBlueAccent,
    bronzePin,
    tactileGrip,
    crimsonCable,
    forearmShellGlass,
    tendonLine,
    beltRubber,
    xrayOuter,
    xrayInner,
    xrayEdge,
    feaMaterial,
  ];

  const dispose = (): void => {
    for (const material of allMaterials) {
      material.dispose();
    }
    for (const texture of trackedTextures) {
      texture.dispose();
    }
  };

  return {
    ceramicShell,
    ceramicMatte,
    darkTitanium,
    carbonFrame,
    braidedMuscle,
    machinedSteel,
    chromeRod,
    steelBlueAccent,
    bronzePin,
    tactileGrip,
    crimsonCable,
    forearmShellGlass,
    tendonLine,
    beltRubber,
    xrayOuter,
    xrayInner,
    xrayEdge,
    feaMaterial,
    dispose,
  };
}
