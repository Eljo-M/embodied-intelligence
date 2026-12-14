import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as THREE from 'three';
import {
  buildHumanoidArmRig,
  type HumanoidArmRig,
  type ViewportRenderMode,
} from '../three/buildHumanoidArmRig';
import {
  createStudioEnvironment,
  type StudioEnvironment,
} from '../three/studioEnvironment';
import {
  createCurlBokehField,
  type CurlBokehField,
} from '../shaders/curlBokehParticles';
import {
  createFeaVonMisesMaterial,
  tagGeometryStress,
} from '../shaders/feaVonMises';
import { createFresnelXrayMaterial } from '../shaders/fresnelXray';
import {
  DEFAULT_JOINTS,
  JOINT_LIMITS,
  POSE_PRESETS,
  computeTelemetry,
  type JointAngles,
} from '../utils/kinematics';
import { PROJECT_DATA } from '../data/projectData';

export interface CadViewportProps {
  /** Optional relative path to a SolidWorks/Blender binary glTF (`.glb`) file. */
  modelUrl?: string;
  /** Optional handler triggered when the user clicks a subsystem callout chip. */
  onSelectSubsystem?: (subsystemId: string) => void;
}

type WebglStatus = 'ready' | 'context-lost' | 'unavailable';
type GlbStatus = 'idle' | 'loading' | 'loaded' | 'error';
type JointKey = keyof JointAngles;
type CalloutAnchorKey = 'shoulder' | 'elbow' | 'forearm' | 'wrist' | 'hand';

interface RenderModeOption {
  id: ViewportRenderMode;
  label: string;
}

interface CalloutDefinition {
  key: CalloutAnchorKey;
  subsystemId: string;
  label: string;
  shortLabel: string;
  side: 'left' | 'right';
}

interface SliderField {
  key: JointKey;
  label: string;
}

interface OrbitState {
  yaw: number;
  pitch: number;
  distance: number;
  targetYaw: number;
  targetPitch: number;
  targetDistance: number;
  defaultDistance: number;
  minDistance: number;
  maxDistance: number;
  target: THREE.Vector3;
}

interface DragState {
  active: boolean;
  pointerId: number;
  pointerType: string;
  lastX: number;
  lastY: number;
}

interface ExternalGlbHandle {
  group: THREE.Group;
  originals: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  xrayMaterial: THREE.ShaderMaterial;
  feaMaterial: THREE.ShaderMaterial;
  dispose: () => void;
}

interface CalloutDomRefs {
  line: SVGPolylineElement | null;
  dot: SVGCircleElement | null;
  ring: SVGCircleElement | null;
  chip: HTMLButtonElement | null;
}

const RENDER_MODES: readonly RenderModeOption[] = [
  { id: 'pbr', label: 'Studio PBR' },
  { id: 'xray', label: 'X-Ray Blueprint' },
  { id: 'fea', label: 'FEA Stress' },
] as const;

const CALLOUT_DEFS: readonly CalloutDefinition[] = [
  {
    key: 'shoulder',
    subsystemId: 'shoulder',
    label: '04 / SHOULDER · 3 DOF',
    shortLabel: '04 SHOULDER',
    side: 'left',
  },
  {
    key: 'elbow',
    subsystemId: 'elbow',
    label: '03 / ELBOW · 1 DOF',
    shortLabel: '03 ELBOW',
    side: 'right',
  },
  {
    key: 'forearm',
    subsystemId: 'wrist-and-forearm',
    label: '02 / FOREARM ROLL · ±180°',
    shortLabel: '02 ROLL',
    side: 'left',
  },
  {
    key: 'wrist',
    subsystemId: 'wrist-and-forearm',
    label: '02 / WRIST · 2 DOF',
    shortLabel: '02 WRIST',
    side: 'right',
  },
  {
    key: 'hand',
    subsystemId: 'hand-and-fingers',
    label: '01 / HAND & TSA · 15 DOF',
    shortLabel: '01 HAND',
    side: 'left',
  },
] as const;

const PRIMARY_SLIDERS: readonly SliderField[] = [
  { key: 'shoulderFlexDeg', label: 'Shoulder Flexion' },
  { key: 'shoulderAbdDeg', label: 'Shoulder Abduction' },
  { key: 'elbowDeg', label: 'Elbow Flexion' },
  { key: 'fingerGraspPct', label: 'Hand Grasp' },
] as const;

const SECONDARY_SLIDERS: readonly SliderField[] = [
  { key: 'shoulderAxialDeg', label: 'Shoulder Axial' },
  { key: 'forearmRollDeg', label: 'Forearm Roll' },
  { key: 'wristPitchDeg', label: 'Wrist Pitch' },
  { key: 'wristYawDeg', label: 'Wrist Yaw' },
] as const;

const JOINT_KEYS: readonly JointKey[] = [
  'shoulderFlexDeg',
  'shoulderAbdDeg',
  'shoulderAxialDeg',
  'elbowDeg',
  'forearmRollDeg',
  'wristPitchDeg',
  'wristYawDeg',
  'fingerGraspPct',
] as const;

const FEA_SCALE_TICKS: readonly string[] = [
  '20.09',
  '15.1',
  '10.0',
  '5.0',
  '0.0',
] as const;

const FEA_GRADIENT_CSS =
  'linear-gradient(to bottom, #F22929 0%, #FABD0D 25%, #14D673 50%, #00B8F5 75%, #0A1C70 100%)';

const STAGE_BACKDROP_CSS =
  'radial-gradient(ellipse 74% 68% at 50% 44%, #121B2A 0%, #0D1420 56%, #090D14 100%)';

const DEFAULT_YAW = 0.62;
const DEFAULT_PITCH = 0.16;
const MIN_PITCH = -0.65;
const MAX_PITCH = 0.85;
const BASE_DAMPING = 0.1;
const REDUCED_MOTION_DAMPING = 0.58;
const ZOOM_STEP_FACTOR = 1.2;
const MAX_PIXEL_RATIO = 1.5;
const BEVEL_FEA_REF_TORQUE_NM = 18.7;
const CALLOUT_MIN_GAP_PX = 32;
const CALLOUT_DESKTOP_MIN_WIDTH = 640;

function formatJointValue(key: JointKey, value: number): string {
  const { min, unit } = JOINT_LIMITS[key];
  const rounded = Math.round(value);
  if (unit === '%') return `${rounded}%`;
  if (rounded < 0) return `−${Math.abs(rounded)}${unit}`;
  if (min < 0 && rounded > 0) return `+${rounded}${unit}`;
  return `${rounded}${unit}`;
}

function jointsMatch(a: JointAngles, b: JointAngles): boolean {
  for (const key of JOINT_KEYS) {
    if (Math.abs(a[key] - b[key]) > 0.01) return false;
  }
  return true;
}

function disposeMaterialWithTextures(material: THREE.Material): void {
  const candidate = material as unknown as Record<string, unknown>;
  const textureKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'bumpMap',
    'alphaMap',
    'clearcoatMap',
    'clearcoatRoughnessMap',
  ];
  for (const key of textureKeys) {
    const value = candidate[key];
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  }
  material.dispose();
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  const seenGeometries = new Set<THREE.BufferGeometry>();
  const seenMaterials = new Set<THREE.Material>();

  root.traverse((node) => {
    if (
      node instanceof THREE.Mesh ||
      node instanceof THREE.Line ||
      node instanceof THREE.Points
    ) {
      if (node.geometry && !seenGeometries.has(node.geometry)) {
        seenGeometries.add(node.geometry);
        node.geometry.dispose();
      }
      if (Array.isArray(node.material)) {
        for (const mat of node.material) {
          if (!seenMaterials.has(mat)) {
            seenMaterials.add(mat);
            disposeMaterialWithTextures(mat);
          }
        }
      } else if (node.material && !seenMaterials.has(node.material)) {
        seenMaterials.add(node.material);
        disposeMaterialWithTextures(node.material);
      }
    }
  });
}

function buildStudioReferenceFloor(
  floorY: number,
  span: number,
): THREE.Group {
  const floorGroup = new THREE.Group();
  floorGroup.name = 'StudioReferenceFloor';
  floorGroup.position.y = floorY;

  const gridSize = Math.max(span * 2.6, 3.2);
  const grid = new THREE.GridHelper(gridSize, 16, 0x3b587f, 0x1d2b40);
  const gridMaterials = Array.isArray(grid.material)
    ? grid.material
    : [grid.material];
  for (const mat of gridMaterials) {
    mat.transparent = true;
    mat.opacity = 0.28;
    mat.depthWrite = false;
  }
  floorGroup.add(grid);

  const ringRadii = [span * 0.42, span * 0.72];
  const segments = 72;
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx += 1) {
    const radius = Math.max(ringRadii[rIdx], 0.45);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0.002, Math.sin(theta) * radius));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(pts);
    const material = new THREE.LineBasicMaterial({
      color: rIdx === 0 ? 0x5b8ec9 : 0x2d4363,
      transparent: true,
      opacity: rIdx === 0 ? 0.34 : 0.22,
      depthWrite: false,
    });
    floorGroup.add(new THREE.LineLoop(geometry, material));
  }

  return floorGroup;
}

function applyExternalGlbMode(
  handle: ExternalGlbHandle,
  mode: ViewportRenderMode,
  loadScale: number,
): void {
  handle.feaMaterial.uniforms.uLoadScale.value = loadScale;
  handle.originals.forEach((origMat, mesh) => {
    if (mode === 'xray') {
      mesh.material = handle.xrayMaterial;
    } else if (mode === 'fea') {
      mesh.material = handle.feaMaterial;
    } else {
      mesh.material = origMat;
    }
  });
}

function createCornerCrosshairs(): JSX.Element {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-2 z-10 h-3 w-3 before:absolute before:left-[5.5px] before:top-0 before:h-3 before:w-[1px] before:bg-[#7FAEE3]/45 after:absolute after:left-0 after:top-[5.5px] after:h-[1px] after:w-3 after:bg-[#7FAEE3]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-2 z-10 h-3 w-3 before:absolute before:left-[5.5px] before:top-0 before:h-3 before:w-[1px] before:bg-[#7FAEE3]/45 after:absolute after:left-0 after:top-[5.5px] after:h-[1px] after:w-3 after:bg-[#7FAEE3]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 z-10 h-3 w-3 before:absolute before:left-[5.5px] before:top-0 before:h-3 before:w-[1px] before:bg-[#7FAEE3]/45 after:absolute after:left-0 after:top-[5.5px] after:h-[1px] after:w-3 after:bg-[#7FAEE3]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2 z-10 h-3 w-3 before:absolute before:left-[5.5px] before:top-0 before:h-3 before:w-[1px] before:bg-[#7FAEE3]/45 after:absolute after:left-0 after:top-[5.5px] after:h-[1px] after:w-3 after:bg-[#7FAEE3]/45"
      />
    </>
  );
}

export function CadViewport({
  modelUrl,
  onSelectSubsystem,
}: CadViewportProps): JSX.Element {
  const idPrefix = useId();
  const extraJointsId = `${idPrefix}-all-joints`;
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [mode, setMode] = useState<ViewportRenderMode>(
    PROJECT_DATA.cadViewer.defaultMode,
  );
  const [joints, setJoints] = useState<JointAngles>(() => ({ ...DEFAULT_JOINTS }));
  const [withPayload, setWithPayload] = useState<boolean>(true);
  const [exploded, setExploded] = useState<boolean>(false);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [calloutOverride, setCalloutOverride] = useState<boolean | null>(null);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [showAllJoints, setShowAllJoints] = useState<boolean>(false);
  const [webglStatus, setWebglStatus] = useState<WebglStatus>('ready');
  const [glbStatus, setGlbStatus] = useState<GlbStatus>(
    modelUrl ? 'loading' : 'idle',
  );

  const telemetry = useMemo(
    () => computeTelemetry(joints, withPayload),
    [joints, withPayload],
  );

  const activePresetId = useMemo(() => {
    const match = POSE_PRESETS.find((preset) => jointsMatch(joints, preset.joints));
    return match?.id ?? null;
  }, [joints]);

  const calloutsVisible =
    calloutOverride !== null ? calloutOverride : exploded || isHovered;

  const fallbackPlate = PROJECT_DATA.cadViewer.overviewPlates[0];

  // Mutable animation references keep 60fps updates free of React re-render overhead.
  const modeRef = useRef<ViewportRenderMode>(mode);
  const targetJointsRef = useRef<JointAngles>({ ...DEFAULT_JOINTS });
  const currentJointsRef = useRef<JointAngles>({ ...DEFAULT_JOINTS });
  const targetExplodedRef = useRef<number>(0);
  const currentExplodedRef = useRef<number>(0);
  const targetLoadScaleRef = useRef<number>(telemetry.normalizedStress);
  const currentLoadScaleRef = useRef<number>(telemetry.normalizedStress);
  const calloutsVisibleRef = useRef<boolean>(calloutsVisible);
  const reducedMotionRef = useRef<boolean>(false);
  const modelUrlRef = useRef<string | undefined>(modelUrl);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rigRef = useRef<HumanoidArmRig | null>(null);
  const externalGlbRef = useRef<ExternalGlbHandle | null>(null);
  const stageBoundsRef = useRef<{ floorY: number; span: number }>({
    floorY: -1.1,
    span: 2.2,
  });

  const orbitRef = useRef<OrbitState>({
    yaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    distance: 4.2,
    targetYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    targetDistance: 4.2,
    defaultDistance: 4.2,
    minDistance: 1.9,
    maxDistance: 8.8,
    target: new THREE.Vector3(0, 0, 0),
  });

  const dragRef = useRef<DragState>({
    active: false,
    pointerId: -1,
    pointerType: 'mouse',
    lastX: 0,
    lastY: 0,
  });

  const calloutDomRef = useRef<Record<CalloutAnchorKey, CalloutDomRefs>>({
    shoulder: { line: null, dot: null, ring: null, chip: null },
    elbow: { line: null, dot: null, ring: null, chip: null },
    forearm: { line: null, dot: null, ring: null, chip: null },
    wrist: { line: null, dot: null, ring: null, chip: null },
    hand: { line: null, dot: null, ring: null, chip: null },
  });

  useEffect(() => {
    modeRef.current = mode;
    rigRef.current?.setMode(mode);
    if (externalGlbRef.current) {
      applyExternalGlbMode(
        externalGlbRef.current,
        mode,
        currentLoadScaleRef.current,
      );
    }
  }, [mode]);

  useEffect(() => {
    targetJointsRef.current = joints;
  }, [joints]);

  useEffect(() => {
    targetExplodedRef.current = exploded ? 1 : 0;
  }, [exploded]);

  useEffect(() => {
    targetLoadScaleRef.current = telemetry.normalizedStress;
  }, [telemetry.normalizedStress]);

  useEffect(() => {
    calloutsVisibleRef.current = calloutsVisible;
  }, [calloutsVisible]);

  useEffect(() => {
    modelUrlRef.current = modelUrl;
  }, [modelUrl]);

  // Core Three.js WebGL2 lifecycle.
  useEffect(() => {
    const container = stageContainerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = motionQuery.matches;
    const handleMotionChange = (event: MediaQueryListEvent): void => {
      reducedMotionRef.current = event.matches;
    };
    motionQuery.addEventListener('change', handleMotionChange);

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', {
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglStatus('unavailable');
      return () => {
        motionQuery.removeEventListener('change', handleMotionChange);
      };
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglStatus('unavailable');
      return () => {
        motionQuery.removeEventListener('change', handleMotionChange);
      };
    }

    const initialPixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    renderer.setPixelRatio(initialPixelRatio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x0a0f18, 0);

    const initialWidth = Math.max(container.clientWidth, 1);
    const initialHeight = Math.max(container.clientHeight, 1);
    renderer.setSize(initialWidth, initialHeight, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      initialWidth / initialHeight,
      0.05,
      80,
    );

    let studioEnv: StudioEnvironment = createStudioEnvironment(renderer);
    scene.environment = studioEnv.envMap;

    // Key, rim, warm fill, and hemisphere bounce complement the baked PMREM softboxes.
    const hemiLight = new THREE.HemisphereLight(0xdce8f8, 0x162235, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xeaf1fa, 1.8);
    keyLight.position.set(3.6, 5.2, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5b8ec9, 1.35);
    rimLight.position.set(-4.4, 2.2, -3.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe8e2d8, 0.55);
    fillLight.position.set(2.4, -0.8, 3.6);
    scene.add(fillLight);

    const rig = buildHumanoidArmRig();
    rig.setPose(currentJointsRef.current);
    rig.setExploded(currentExplodedRef.current);
    rig.setLoadScale(currentLoadScaleRef.current);
    rig.setMode(modeRef.current);
    scene.add(rig.root);

    // Frame camera automatically around the neutral pose bounding envelope.
    rig.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(rig.root);
    const center = new THREE.Vector3(0, 0, 0);
    const size = new THREE.Vector3(1.4, 2.1, 1.0);
    if (!bounds.isEmpty()) {
      bounds.getCenter(center);
      bounds.getSize(size);
    }
    const maxSpan = Math.max(size.y, size.x * 0.9, size.z * 0.9, 1.2);
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const fitDistance = (maxSpan / (2 * Math.tan(fovRad / 2))) * 1.44;
    const floorY = (bounds.isEmpty() ? -1.05 : bounds.min.y) - maxSpan * 0.06;

    stageBoundsRef.current = { floorY, span: maxSpan };
    const referenceFloor = buildStudioReferenceFloor(floorY, maxSpan);
    scene.add(referenceFloor);

    const orbit = orbitRef.current;
    orbit.target.copy(center);
    orbit.distance = fitDistance;
    orbit.targetDistance = fitDistance;
    orbit.defaultDistance = fitDistance;
    orbit.minDistance = fitDistance * 0.42;
    orbit.maxDistance = fitDistance * 2.15;
    orbit.yaw = DEFAULT_YAW;
    orbit.targetYaw = DEFAULT_YAW;
    orbit.pitch = DEFAULT_PITCH;
    orbit.targetPitch = DEFAULT_PITCH;

    const bokeh: CurlBokehField = createCurlBokehField(360);
    bokeh.points.position.copy(center);
    bokeh.points.frustumCulled = false;
    bokeh.material.uniforms.uPixelRatio.value = initialPixelRatio;
    scene.add(bokeh.points);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    rigRef.current = rig;

    const updateCameraTransform = (elapsedSec: number): void => {
      const reduced = reducedMotionRef.current;
      const swayYaw = reduced || dragRef.current.active ? 0 : Math.sin(elapsedSec * 0.42) * 0.022;
      const swayPitch = reduced || dragRef.current.active ? 0 : Math.cos(elapsedSec * 0.31) * 0.011;

      const yaw = orbit.yaw + swayYaw;
      const pitch = THREE.MathUtils.clamp(orbit.pitch + swayPitch, MIN_PITCH, MAX_PITCH);
      const cosPitch = Math.cos(pitch);

      camera.position.set(
        orbit.target.x + orbit.distance * cosPitch * Math.sin(yaw),
        orbit.target.y + orbit.distance * Math.sin(pitch),
        orbit.target.z + orbit.distance * cosPitch * Math.cos(yaw),
      );
      camera.lookAt(orbit.target);
    };

    const projectedVec = new THREE.Vector3();
    let stageWidth = initialWidth;
    let stageHeight = initialHeight;

    const updateProjectedCallouts = (): void => {
      const showDesktop =
        calloutsVisibleRef.current &&
        stageWidth >= CALLOUT_DESKTOP_MIN_WIDTH &&
        !externalGlbRef.current;

      if (!showDesktop) {
        for (const def of CALLOUT_DEFS) {
          const dom = calloutDomRef.current[def.key];
          if (dom.line) dom.line.setAttribute('opacity', '0');
          if (dom.dot) dom.dot.setAttribute('opacity', '0');
          if (dom.ring) dom.ring.setAttribute('opacity', '0');
          if (dom.chip) {
            dom.chip.style.opacity = '0';
            dom.chip.style.pointerEvents = 'none';
          }
        }
        return;
      }

      const rightReserve = modeRef.current === 'fea' ? 124 : 16;
      const leftMargin = 14;
      const minY = 50;
      const maxY = Math.max(minY + 80, stageHeight - 48);

      interface ProjectedItem {
        def: CalloutDefinition;
        ax: number;
        ay: number;
        chipY: number;
        inFront: boolean;
      }

      const leftItems: ProjectedItem[] = [];
      const rightItems: ProjectedItem[] = [];

      for (const def of CALLOUT_DEFS) {
        const anchor = rig.anchors[def.key];
        if (!anchor) continue;
        anchor.getWorldPosition(projectedVec);
        projectedVec.project(camera);

        const inFront = projectedVec.z >= -1 && projectedVec.z <= 1;
        const ax = (projectedVec.x * 0.5 + 0.5) * stageWidth;
        const ay = (-projectedVec.y * 0.5 + 0.5) * stageHeight;

        const item: ProjectedItem = {
          def,
          ax,
          ay,
          chipY: THREE.MathUtils.clamp(ay, minY, maxY),
          inFront,
        };
        if (def.side === 'left') {
          leftItems.push(item);
        } else {
          rightItems.push(item);
        }
      }

      const relaxColumn = (items: ProjectedItem[]): void => {
        items.sort((a, b) => a.chipY - b.chipY);
        for (let i = 1; i < items.length; i += 1) {
          if (items[i].chipY - items[i - 1].chipY < CALLOUT_MIN_GAP_PX) {
            items[i].chipY = items[i - 1].chipY + CALLOUT_MIN_GAP_PX;
          }
        }
        for (let i = items.length - 1; i >= 0; i -= 1) {
          const ceiling = maxY - (items.length - 1 - i) * CALLOUT_MIN_GAP_PX;
          if (items[i].chipY > ceiling) {
            items[i].chipY = Math.max(minY, ceiling);
          }
        }
      };

      relaxColumn(leftItems);
      relaxColumn(rightItems);

      const applyItems = (items: ProjectedItem[]): void => {
        for (const item of items) {
          const dom = calloutDomRef.current[item.def.key];
          if (!dom.chip || !dom.line || !dom.dot || !dom.ring) continue;

          if (!item.inFront) {
            dom.line.setAttribute('opacity', '0');
            dom.dot.setAttribute('opacity', '0');
            dom.ring.setAttribute('opacity', '0');
            dom.chip.style.opacity = '0';
            dom.chip.style.pointerEvents = 'none';
            continue;
          }

          const chipWidth = dom.chip.offsetWidth || 156;
          const isLeft = item.def.side === 'left';
          const chipX = isLeft
            ? leftMargin
            : Math.max(leftMargin + 160, stageWidth - rightReserve - chipWidth);
          const edgeX = isLeft ? chipX + chipWidth : chipX;
          const elbowOffset = isLeft ? 16 : -16;
          const elbowX = isLeft
            ? Math.min(edgeX + elbowOffset, item.ax - 4)
            : Math.max(edgeX + elbowOffset, item.ax + 4);

          dom.chip.style.transform = `translate3d(${Math.round(chipX)}px, ${Math.round(item.chipY - 12)}px, 0)`;
          dom.chip.style.opacity = '1';
          dom.chip.style.pointerEvents = 'auto';

          const points = `${item.ax.toFixed(1)},${item.ay.toFixed(1)} ${elbowX.toFixed(1)},${item.chipY.toFixed(1)} ${edgeX.toFixed(1)},${item.chipY.toFixed(1)}`;
          dom.line.setAttribute('points', points);
          dom.line.setAttribute('opacity', '0.78');

          dom.dot.setAttribute('cx', item.ax.toFixed(1));
          dom.dot.setAttribute('cy', item.ay.toFixed(1));
          dom.dot.setAttribute('opacity', '1');

          dom.ring.setAttribute('cx', item.ax.toFixed(1));
          dom.ring.setAttribute('cy', item.ay.toFixed(1));
          dom.ring.setAttribute('opacity', '0.45');
        }
      };

      applyItems(leftItems);
      applyItems(rightItems);
    };

    // Position camera, pre-compile shader pipelines, and paint frame 0 immediately.
    updateCameraTransform(0);
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    updateProjectedCallouts();
    setWebglStatus('ready');

    let isVisible = true;
    let isContextLost = false;
    let isDisposed = false;
    let rafId = 0;
    let elapsedSec = 0;
    let lastTimeMs = performance.now();

    const stopLoop = (): void => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (nowMs: number): void => {
      rafId = 0;
      if (isDisposed || !isVisible || isContextLost || document.hidden) return;

      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const dt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0.001), 0.05) : 1 / 60;

      const reduced = reducedMotionRef.current;
      if (!reduced) {
        elapsedSec += dt;
      }

      const baseLerp = reduced ? REDUCED_MOTION_DAMPING : BASE_DAMPING;
      const alpha = 1 - Math.pow(1 - baseLerp, dt * 60);

      orbit.yaw += (orbit.targetYaw - orbit.yaw) * alpha;
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * alpha;
      orbit.distance += (orbit.targetDistance - orbit.distance) * alpha;

      const currentJ = currentJointsRef.current;
      const targetJ = targetJointsRef.current;
      for (const key of JOINT_KEYS) {
        const diff = targetJ[key] - currentJ[key];
        currentJ[key] = Math.abs(diff) < 0.005 ? targetJ[key] : currentJ[key] + diff * alpha;
      }

      const expDiff = targetExplodedRef.current - currentExplodedRef.current;
      currentExplodedRef.current =
        Math.abs(expDiff) < 0.001
          ? targetExplodedRef.current
          : currentExplodedRef.current + expDiff * alpha;

      const loadDiff = targetLoadScaleRef.current - currentLoadScaleRef.current;
      currentLoadScaleRef.current =
        Math.abs(loadDiff) < 0.001
          ? targetLoadScaleRef.current
          : currentLoadScaleRef.current + loadDiff * alpha;

      if (!externalGlbRef.current) {
        rig.setPose(currentJ);
        rig.setExploded(currentExplodedRef.current);
        rig.setLoadScale(currentLoadScaleRef.current);
        rig.setTime(elapsedSec);
        rig.root.updateMatrixWorld(true);
      } else {
        externalGlbRef.current.xrayMaterial.uniforms.uTime.value = elapsedSec;
        externalGlbRef.current.feaMaterial.uniforms.uLoadScale.value =
          currentLoadScaleRef.current;
      }

      bokeh.material.uniforms.uTime.value = elapsedSec;

      updateCameraTransform(elapsedSec);
      renderer.render(scene, camera);
      updateProjectedCallouts();

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = (): void => {
      if (isDisposed || !isVisible || isContextLost || document.hidden || rafId !== 0) {
        return;
      }
      lastTimeMs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || isDisposed || isContextLost) return;
      const nextWidth = Math.max(Math.floor(entry.contentRect.width), 1);
      const nextHeight = Math.max(Math.floor(entry.contentRect.height), 1);
      if (nextWidth === stageWidth && nextHeight === stageHeight) return;

      stageWidth = nextWidth;
      stageHeight = nextHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      renderer.setPixelRatio(dpr);
      renderer.setSize(nextWidth, nextHeight, false);
      bokeh.material.uniforms.uPixelRatio.value = dpr;
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      updateProjectedCallouts();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isVisible = visible;
        if (visible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = (): void => {
      if (document.hidden) {
        stopLoop();
      } else if (isVisible && !isContextLost) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleContextLost = (event: Event): void => {
      event.preventDefault();
      isContextLost = true;
      stopLoop();
      setWebglStatus('context-lost');
    };

    const handleContextRestored = (): void => {
      if (isDisposed) return;
      studioEnv.dispose();
      studioEnv = createStudioEnvironment(renderer);
      scene.environment = studioEnv.envMap;
      renderer.compile(scene, camera);
      isContextLost = false;
      setWebglStatus('ready');
      renderer.render(scene, camera);
      updateProjectedCallouts();
      if (isVisible && !document.hidden) {
        startLoop();
      }
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    startLoop();

    return () => {
      isDisposed = true;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);

      if (externalGlbRef.current) {
        scene.remove(externalGlbRef.current.group);
        externalGlbRef.current.dispose();
        externalGlbRef.current = null;
      }

      scene.remove(referenceFloor);
      disposeObjectSubtree(referenceFloor);

      scene.remove(bokeh.points);
      bokeh.dispose();

      scene.remove(rig.root);
      rig.dispose();

      scene.environment = null;
      studioEnv.dispose();
      renderer.dispose();

      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      rigRef.current = null;
    };
  }, []);

  // Optional lazy GLTFLoader import strictly gated on a truthy `modelUrl` prop.
  useEffect(() => {
    const scene = sceneRef.current;
    const rig = rigRef.current;

    const clearExistingGlb = (): void => {
      if (externalGlbRef.current && scene) {
        scene.remove(externalGlbRef.current.group);
        externalGlbRef.current.dispose();
        externalGlbRef.current = null;
      }
      if (rig) {
        rig.root.visible = true;
      }
    };

    if (!modelUrl || webglStatus === 'unavailable') {
      clearExistingGlb();
      setGlbStatus('idle');
      return;
    }

    if (!scene || !rig) return;

    let cancelled = false;
    setGlbStatus('loading');

    void (async () => {
      try {
        const { GLTFLoader } = await import(
          'three/examples/jsm/loaders/GLTFLoader.js'
        );
        if (cancelled) return;

        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(modelUrl);
        if (cancelled || !sceneRef.current || !rigRef.current) {
          disposeObjectSubtree(gltf.scene);
          return;
        }

        clearExistingGlb();

        const wrapper = new THREE.Group();
        wrapper.name = 'ExternalCadGlbAssembly';
        wrapper.add(gltf.scene);
        wrapper.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(gltf.scene);
        const rawCenter = new THREE.Vector3();
        const rawSize = new THREE.Vector3(1, 1, 1);
        if (!rawBox.isEmpty()) {
          rawBox.getCenter(rawCenter);
          rawBox.getSize(rawSize);
        }
        const rawMax = Math.max(rawSize.x, rawSize.y, rawSize.z, 1e-4);
        const { floorY, span } = stageBoundsRef.current;
        const scale = span / rawMax;
        gltf.scene.scale.setScalar(scale);
        gltf.scene.position.set(
          -rawCenter.x * scale,
          floorY + span * 0.06 - rawBox.min.y * scale,
          -rawCenter.z * scale,
        );

        const minY = rawBox.isEmpty() ? 0 : rawBox.min.y;
        const heightSpan = Math.max(rawSize.y, 1e-4);
        const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
        const xrayMaterial = createFresnelXrayMaterial({
          rimColor: 0x6ba6e6,
          coreColor: 0x0d182b,
          fresnelPow: 2.3,
          opacity: 0.78,
        });
        const feaMaterial = createFeaVonMisesMaterial(currentLoadScaleRef.current);

        gltf.scene.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            originals.set(node, node.material);
            if (!node.geometry.getAttribute('aStress')) {
              tagGeometryStress(node.geometry, (_x, y) => {
                const normY = THREE.MathUtils.clamp((y - minY) / heightSpan, 0, 1);
                return 0.12 + 0.82 * Math.pow(normY, 1.35);
              });
            }
          }
        });

        const handle: ExternalGlbHandle = {
          group: wrapper,
          originals,
          xrayMaterial,
          feaMaterial,
          dispose: () => {
            originals.forEach((origMat, mesh) => {
              mesh.material = origMat;
            });
            originals.clear();
            xrayMaterial.dispose();
            feaMaterial.dispose();
            disposeObjectSubtree(wrapper);
          },
        };

        applyExternalGlbMode(handle, modeRef.current, currentLoadScaleRef.current);
        externalGlbRef.current = handle;
        rigRef.current.root.visible = false;
        sceneRef.current.add(wrapper);

        if (rendererRef.current && cameraRef.current) {
          rendererRef.current.compile(sceneRef.current, cameraRef.current);
        }
        setGlbStatus('loaded');
      } catch {
        if (!cancelled && modelUrlRef.current === modelUrl) {
          clearExistingGlb();
          setGlbStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [modelUrl, webglStatus]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      lastX: event.clientX,
      lastY: event.clientY,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture rejection on synthetic test events.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;

    const orbit = orbitRef.current;
    orbit.targetYaw -= dx * 0.0085;
    if (drag.pointerType !== 'touch' || Math.abs(dx) > Math.abs(dy)) {
      orbit.targetPitch = THREE.MathUtils.clamp(
        orbit.targetPitch + dy * 0.0065,
        MIN_PITCH,
        MAX_PITCH,
      );
    }
  };

  const handlePointerUpOrCancel = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): void => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;
    drag.active = false;
    drag.pointerId = -1;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // No active pointer capture to release.
    }
  };

  // Preserve native vertical scrolling on bare wheel; zoom only with Shift+wheel.
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const handleNativeWheel = (event: WheelEvent): void => {
      if (!event.shiftKey || webglStatus !== 'ready') return;
      event.preventDefault();
      const orbit = orbitRef.current;
      const factor = event.deltaY > 0 ? 1.09 : 1 / 1.09;
      orbit.targetDistance = THREE.MathUtils.clamp(
        orbit.targetDistance * factor,
        orbit.minDistance,
        orbit.maxDistance,
      );
    };

    container.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleNativeWheel);
    };
  }, [webglStatus]);

  const handleZoomIn = (): void => {
    const orbit = orbitRef.current;
    orbit.targetDistance = THREE.MathUtils.clamp(
      orbit.targetDistance / ZOOM_STEP_FACTOR,
      orbit.minDistance,
      orbit.maxDistance,
    );
  };

  const handleZoomOut = (): void => {
    const orbit = orbitRef.current;
    orbit.targetDistance = THREE.MathUtils.clamp(
      orbit.targetDistance * ZOOM_STEP_FACTOR,
      orbit.minDistance,
      orbit.maxDistance,
    );
  };

  const handleToggleExploded = (): void => {
    setExploded((prev) => {
      const next = !prev;
      if (next) {
        setCalloutOverride(null);
      }
      return next;
    });
  };

  const handleFlipRear = (): void => {
    orbitRef.current.targetYaw += Math.PI;
    setIsFlipped((prev) => !prev);
  };

  const handleToggleCallouts = (): void => {
    setCalloutOverride(!calloutsVisible);
  };

  const handleReset = (): void => {
    const orbit = orbitRef.current;
    orbit.targetYaw = DEFAULT_YAW;
    orbit.targetPitch = DEFAULT_PITCH;
    orbit.targetDistance = orbit.defaultDistance;
    setExploded(false);
    setIsFlipped(false);
    setCalloutOverride(null);
    setWithPayload(true);
    setJoints({ ...DEFAULT_JOINTS });
  };

  const handleTabKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % RENDER_MODES.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + RENDER_MODES.length) % RENDER_MODES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = RENDER_MODES.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setMode(RENDER_MODES[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleJointChange = (key: JointKey, rawValue: string): void => {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const { min, max } = JOINT_LIMITS[key];
    const clamped = Math.min(max, Math.max(min, parsed));
    setJoints((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleCalloutClick = useCallback(
    (subsystemId: string): void => {
      if (onSelectSubsystem) {
        onSelectSubsystem(subsystemId);
        return;
      }
      const target = document.getElementById(subsystemId);
      if (target) {
        target.scrollIntoView({
          behavior: reducedMotionRef.current ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    },
    [onSelectSubsystem],
  );

  const stageStatusText =
    webglStatus === 'unavailable'
      ? 'CAD STATIC FALLBACK · WEBGL2 UNAVAILABLE'
      : webglStatus === 'context-lost'
        ? 'WEBGL2 CONTEXT PAUSED · RESTORING'
        : glbStatus === 'loaded'
          ? 'GLB CAD LOADED · DRAG TO ORBIT'
          : glbStatus === 'loading'
            ? 'LOADING .GLB ASSEMBLY…'
            : glbStatus === 'error'
              ? 'GLB UNAVAILABLE · 22-DOF RIG'
              : '22-DOF KINEMATIC RIG · DRAG TO ORBIT';

  const statusDotClass =
    webglStatus === 'unavailable' || glbStatus === 'error'
      ? 'bg-status-dev'
      : glbStatus === 'loaded'
        ? 'bg-status-active'
        : 'bg-steel-bright';

  const isWebglInteractive = webglStatus === 'ready';
  const feaMarkerBottomPct = Math.min(
    100,
    Math.max(0, telemetry.normalizedStress * 100),
  );
  const formattedFos =
    telemetry.estimatedFos >= 20 ? '≥20.0' : telemetry.estimatedFos.toFixed(2);
  const shoulderNearLimit = telemetry.shoulderDesignNm >= 17.4;

  const renderSliderControl = ({ key, label }: SliderField): JSX.Element => {
    const spec = JOINT_LIMITS[key];
    const value = joints[key];
    const inputId = `${idPrefix}-${key}`;
    const displayValue = formatJointValue(key, value);

    return (
      <div key={key} className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={inputId}
            className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-ink-secondary"
          >
            {label}
          </label>
          <span className="shrink-0 font-mono text-[11px] text-ink-primary tabular-nums">
            {displayValue}
          </span>
        </div>
        <input
          id={inputId}
          type="range"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={value}
          aria-valuetext={displayValue}
          onChange={(event) => handleJointChange(key, event.target.value)}
          className="cad-range"
        />
      </div>
    );
  };

  return (
    <div
      className="flex h-full flex-col rounded-[2px] border border-white/[0.11] bg-obsidian-elevated text-ink-primary"
      aria-label="Interactive 22-DOF CAD and kinematic inspection viewport"
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.09] bg-obsidian-elevated px-3 py-2">
        <div
          role="tablist"
          aria-label="Viewport render mode"
          className="inline-flex max-w-full overflow-x-auto rounded-[2px] border border-white/[0.11] bg-[#090D14]"
        >
          {RENDER_MODES.map((option, index) => {
            const isActive = mode === option.id;
            return (
              <button
                key={option.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`${idPrefix}-tab-${option.id}`}
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                disabled={!isWebglInteractive}
                onClick={() => setMode(option.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`relative whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  index > 0 ? 'border-l border-white/[0.09]' : ''
                } ${
                  isActive
                    ? 'bg-obsidian-panel text-ink-primary'
                    : 'text-ink-secondary hover:bg-obsidian-panel/60 hover:text-ink-primary'
                }`}
              >
                {option.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[1px] bg-steel-bright"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={exploded}
            disabled={!isWebglInteractive || glbStatus === 'loaded'}
            onClick={handleToggleExploded}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              exploded
                ? 'border-steel-bright bg-[#5B8EC9]/[0.16] text-ink-primary'
                : 'border-white/[0.11] bg-obsidian-panel text-ink-secondary hover:border-white/[0.22] hover:text-ink-primary'
            }`}
          >
            Exploded View
          </button>

          <button
            type="button"
            aria-pressed={isFlipped}
            disabled={!isWebglInteractive}
            title="Orbit 180° to inspect rear differential bevel gears"
            onClick={handleFlipRear}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              isFlipped
                ? 'border-steel-bright bg-[#5B8EC9]/[0.16] text-ink-primary'
                : 'border-white/[0.11] bg-obsidian-panel text-ink-secondary hover:border-white/[0.22] hover:text-ink-primary'
            }`}
          >
            Flip 180°
          </button>

          <button
            type="button"
            aria-pressed={calloutsVisible}
            disabled={!isWebglInteractive || glbStatus === 'loaded'}
            onClick={handleToggleCallouts}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              calloutsVisible
                ? 'border-steel-bright bg-[#5B8EC9]/[0.16] text-ink-primary'
                : 'border-white/[0.11] bg-obsidian-panel text-ink-secondary hover:border-white/[0.22] hover:text-ink-primary'
            }`}
          >
            Callouts
          </button>

          <div
            role="group"
            aria-label="Viewport zoom controls"
            className="inline-flex rounded-[2px] border border-white/[0.11] bg-obsidian-panel"
          >
            <button
              type="button"
              aria-label="Zoom out"
              disabled={!isWebglInteractive}
              onClick={handleZoomOut}
              className="px-2 py-1 font-mono text-[12px] leading-none text-ink-secondary transition-colors hover:bg-obsidian-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={!isWebglInteractive}
              onClick={handleZoomIn}
              className="border-l border-white/[0.09] px-2 py-1 font-mono text-[12px] leading-none text-ink-secondary transition-colors hover:bg-obsidian-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="rounded-[2px] border border-white/[0.11] bg-obsidian-panel px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-secondary transition-colors hover:border-white/[0.22] hover:text-ink-primary"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Main 3D Stage */}
      <div
        ref={stageContainerRef}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        style={{ background: STAGE_BACKDROP_CSS }}
        className="relative h-[420px] flex-1 select-none overflow-hidden sm:h-[470px]"
      >
        {/* Subtle technical grid layered over the tinted radial studio backdrop */}
        <div
          aria-hidden="true"
          className="cad-grid-bg pointer-events-none absolute inset-0 opacity-70"
        />

        {createCornerCrosshairs()}

        {/* Top-left monospace viewport telemetry status */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex max-w-[calc(100%-24px)] items-center gap-2 rounded-[2px] border border-white/[0.11] bg-[#0C1017]/92 px-2.5 py-1">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass}`}
          />
          <span className="truncate font-mono text-[11px] uppercase tracking-[0.07em] text-ink-secondary tabular-nums">
            {stageStatusText}
          </span>
        </div>

        {/* WebGL2 canvas or graceful static CAD fallback */}
        {webglStatus === 'unavailable' ? (
          <div className="relative z-10 flex h-full w-full items-center justify-center p-8 sm:p-12">
            {fallbackPlate ? (
              <div className="relative flex h-full w-full max-w-[540px] items-center justify-center rounded-[2px] border border-white/[0.14] bg-[#E2E6EC] p-4">
                <img
                  src={fallbackPlate.src}
                  alt={fallbackPlate.caption}
                  className={`h-full w-full object-contain ${
                    fallbackPlate.blendMultiply ? 'mix-blend-multiply' : ''
                  }`}
                />
              </div>
            ) : (
              <div className="rounded-[2px] border border-white/[0.12] bg-[#0C1017]/92 px-4 py-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-secondary">
                CAD STATIC FALLBACK · WEBGL2 UNAVAILABLE
              </div>
            )}
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Interactive 3D view of the 22-DOF humanoid robotic arm. Drag horizontally or vertically to orbit, hold Shift and scroll or use the plus and minus buttons to zoom."
            style={{ touchAction: 'pan-y' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            className="relative z-10 block h-full w-full cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Graceful pause overlay while recovering from a lost GPU context */}
        {webglStatus === 'context-lost' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#090D14]/94 p-6 text-center">
            {fallbackPlate && (
              <div className="h-44 w-60 rounded-[2px] border border-white/[0.14] bg-[#E2E6EC] p-3">
                <img
                  src={fallbackPlate.src}
                  alt={fallbackPlate.caption}
                  className={`h-full w-full object-contain ${
                    fallbackPlate.blendMultiply ? 'mix-blend-multiply' : ''
                  }`}
                />
              </div>
            )}
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-primary">
              WebGL2 context interrupted · Awaiting GPU restore
            </p>
            <p className="max-w-xs font-mono text-[11px] text-ink-secondary">
              Kinematic presets and torque telemetry below remain active.
            </p>
          </div>
        )}

        {/* Desktop 3D-to-2D projected SVG architectural elbow leader lines */}
        {isWebglInteractive && glbStatus !== 'loaded' && (
          <>
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full sm:block"
            >
              {CALLOUT_DEFS.map((def) => (
                <g key={def.key}>
                  <polyline
                    ref={(el) => {
                      calloutDomRef.current[def.key].line = el;
                    }}
                    fill="none"
                    stroke="#7FAEE3"
                    strokeWidth="1"
                    opacity="0"
                  />
                  <circle
                    ref={(el) => {
                      calloutDomRef.current[def.key].ring = el;
                    }}
                    r="5.5"
                    fill="none"
                    stroke="#7FAEE3"
                    strokeWidth="1"
                    opacity="0"
                  />
                  <circle
                    ref={(el) => {
                      calloutDomRef.current[def.key].dot = el;
                    }}
                    r="2.2"
                    fill="#F2F5F9"
                    stroke="#5B8EC9"
                    strokeWidth="1"
                    opacity="0"
                  />
                </g>
              ))}
            </svg>

            <div className="pointer-events-none absolute inset-0 z-20 hidden sm:block">
              {CALLOUT_DEFS.map((def) => (
                <button
                  key={def.key}
                  ref={(el) => {
                    calloutDomRef.current[def.key].chip = el;
                  }}
                  type="button"
                  onClick={() => handleCalloutClick(def.subsystemId)}
                  style={{ opacity: 0, pointerEvents: 'none' }}
                  className="absolute left-0 top-0 h-[24px] whitespace-nowrap rounded-[2px] border border-[#5B8EC9]/70 bg-[#0C1017]/94 px-2 font-mono text-[11px] uppercase leading-none tracking-[0.05em] text-ink-primary transition-colors hover:border-steel-bright hover:bg-obsidian-panel hover:text-steel-bright"
                >
                  {def.label}
                </button>
              ))}
            </div>

            {/* Compact mobile jump chips when callouts are active (< 640px) */}
            {calloutsVisible && (
              <div className="absolute inset-x-3 bottom-11 z-20 flex flex-wrap gap-1.5 sm:hidden">
                {CALLOUT_DEFS.map((def) => (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => handleCalloutClick(def.subsystemId)}
                    className="rounded-[2px] border border-[#5B8EC9]/65 bg-[#0C1017]/94 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.04em] text-ink-primary hover:border-steel-bright hover:text-steel-bright"
                  >
                    {def.shortLabel}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* SolidWorks-style vertical FEA von Mises legend strip */}
        {isWebglInteractive && mode === 'fea' && (
          <aside
            aria-label="FEA von Mises stress scale"
            className="pointer-events-none absolute right-3 top-1/2 z-20 flex w-[104px] -translate-y-1/2 flex-col gap-2 rounded-[2px] border border-white/[0.13] bg-[#0C1017]/94 p-2.5"
          >
            <div className="border-b border-white/[0.09] pb-1">
              <p className="font-mono text-[11px] uppercase leading-tight tracking-[0.06em] text-ink-primary">
                von Mises
              </p>
              <p className="font-mono text-[11px] leading-tight text-ink-muted">
                MPa · scaled
              </p>
            </div>

            <div className="flex items-stretch gap-2">
              <div className="relative h-36 w-3 shrink-0 rounded-[1px] border border-white/[0.2] sm:h-40">
                <div
                  className="h-full w-full"
                  style={{ background: FEA_GRADIENT_CSS }}
                />
                <span
                  aria-hidden="true"
                  style={{ bottom: `${feaMarkerBottomPct}%` }}
                  className="absolute -left-1 -right-1 h-[2px] translate-y-1/2 bg-ink-primary"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between font-mono text-[11px] leading-none text-ink-secondary tabular-nums">
                {FEA_SCALE_TICKS.map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>
            </div>

            <div className="space-y-1 border-t border-white/[0.09] pt-1.5 font-mono text-[11px] leading-tight tabular-nums">
              <div className="flex items-center justify-between gap-1">
                <span className="text-ink-muted">LOAD</span>
                <span className="text-ink-primary">
                  {Math.round(telemetry.normalizedStress * 100)}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-ink-muted">PEAK</span>
                <span className="text-steel-bright">
                  {telemetry.estimatedBevelMpa.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-ink-muted">FOS</span>
                <span className="text-ink-primary">{formattedFos}</span>
              </div>
              <p className="pt-0.5 text-[11px] text-ink-muted">
                Ref {BEVEL_FEA_REF_TORQUE_NM} N·m
              </p>
            </div>
          </aside>
        )}

        {/* Bottom-left model slot badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-[2px] border border-white/[0.09] bg-[#0C1017]/92 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
          {glbStatus === 'loaded'
            ? 'MODEL SLOT: EXTERNAL .GLB'
            : 'MODEL SLOT: READY FOR .GLB'}
        </div>

        {/* Bottom-right zoom or static-pose hint */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-20 hidden rounded-[2px] border border-white/[0.08] bg-[#0C1017]/92 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.05em] text-ink-muted tabular-nums sm:block">
          {isWebglInteractive
            ? 'SHIFT + WHEEL TO ZOOM'
            : `FLEX ${formatJointValue('shoulderFlexDeg', joints.shoulderFlexDeg)} · ELBOW ${formatJointValue('elbowDeg', joints.elbowDeg)}`}
        </div>
      </div>

      {/* Compact 4-cell live torque & actuator telemetry bar */}
      <dl
        aria-label="Live static torque telemetry"
        className="grid grid-cols-2 border-t border-white/[0.09] bg-[#090D14] sm:grid-cols-4"
      >
        <div className="border-b border-r border-white/[0.09] px-3 py-2.5 sm:border-b-0">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
            Shoulder Static
          </dt>
          <dd className="mt-0.5 font-mono text-[15px] font-medium text-ink-primary tabular-nums">
            {telemetry.shoulderStaticNm.toFixed(2)}{' '}
            <span className="text-[11px] font-normal text-ink-secondary">N·m</span>
          </dd>
          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
            11.60 ref
          </p>
        </div>

        <div className="border-b border-white/[0.09] px-3 py-2.5 sm:border-b-0 sm:border-r">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
            Shoulder 1.5× Design
          </dt>
          <dd
            className={`mt-0.5 font-mono text-[15px] font-medium tabular-nums ${
              shoulderNearLimit ? 'text-steel-bright' : 'text-ink-primary'
            }`}
          >
            {telemetry.shoulderDesignNm.toFixed(2)}{' '}
            <span className="text-[11px] font-normal text-ink-secondary">N·m</span>
          </dd>
          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
            17.40 target
          </p>
        </div>

        <div className="border-r border-white/[0.09] px-3 py-2.5">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
            Elbow 1.5× Design
          </dt>
          <dd className="mt-0.5 font-mono text-[15px] font-medium text-ink-primary tabular-nums">
            {telemetry.elbowDesignNm.toFixed(2)}{' '}
            <span className="text-[11px] font-normal text-ink-secondary">N·m</span>
          </dd>
          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
            7.20 target
          </p>
        </div>

        <div className="px-3 py-2.5">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
            Elbow Force (F = M / r⊥)
          </dt>
          <dd className="mt-0.5 font-mono text-[15px] font-medium text-ink-primary tabular-nums">
            {Math.round(telemetry.elbowActuatorForceN)}{' '}
            <span className="text-[11px] font-normal text-ink-secondary">N</span>
          </dd>
          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
            r⊥ = 25 mm
          </p>
        </div>
      </dl>

      {/* Compact kinematics control strip */}
      <div className="border-t border-white/[0.09] bg-obsidian-elevated p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
          <div
            role="group"
            aria-label="Kinematic pose presets"
            className="flex flex-wrap items-center gap-1.5"
          >
            {POSE_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  title={preset.description}
                  onClick={() => setJoints({ ...preset.joints })}
                  className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.05em] transition-colors ${
                    isSelected
                      ? 'border-steel-bright bg-[#5B8EC9]/[0.16] text-ink-primary'
                      : 'border-white/[0.11] bg-obsidian-panel text-ink-secondary hover:border-white/[0.22] hover:text-ink-primary'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Payload load case"
            className="inline-flex rounded-[2px] border border-white/[0.11] bg-[#090D14]"
          >
            <button
              type="button"
              aria-pressed={withPayload}
              onClick={() => setWithPayload(true)}
              className={`px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.05em] transition-colors ${
                withPayload
                  ? 'bg-obsidian-panel text-steel-bright'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Rated Load
            </button>
            <button
              type="button"
              aria-pressed={!withPayload}
              onClick={() => setWithPayload(false)}
              className={`border-l border-white/[0.09] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.05em] transition-colors ${
                !withPayload
                  ? 'bg-obsidian-panel text-steel-bright'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              No Load
            </button>
          </div>
        </div>

        {/* Primary 4 sliders */}
        <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {PRIMARY_SLIDERS.map(renderSliderControl)}
        </div>

        {/* Expandable toggle revealing all 8 joint controls */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
          <button
            type="button"
            aria-expanded={showAllJoints}
            aria-controls={extraJointsId}
            onClick={() => setShowAllJoints((prev) => !prev)}
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-secondary transition-colors hover:text-steel-bright"
          >
            <span className="text-steel-bright tabular-nums">
              {showAllJoints ? '[−]' : '[+]'}
            </span>
            <span>All 8 Joint Controls</span>
          </button>

          <span className="hidden font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted tabular-nums sm:inline">
            {telemetry.totalDof} DOF · {withPayload ? 'RATED LOAD' : 'UNLOADED'}
          </span>
        </div>

        {showAllJoints && (
          <div
            id={extraJointsId}
            className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-2.5 border-t border-white/[0.07] pt-2.5 sm:grid-cols-2 xl:grid-cols-4"
          >
            {SECONDARY_SLIDERS.map(renderSliderControl)}
          </div>
        )}
      </div>
    </div>
  );
}
