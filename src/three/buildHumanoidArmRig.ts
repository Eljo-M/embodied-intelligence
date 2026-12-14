import * as THREE from 'three';
import {
  createHardwareMaterials,
  type HardwareMaterialSet,
} from './studioEnvironment';
import { tagGeometryStress } from '../shaders/feaVonMises';
import type { JointAngles } from '../utils/kinematics';

export type ViewportRenderMode = 'pbr' | 'xray' | 'fea';

export type CalloutAnchorKey = 'shoulder' | 'elbow' | 'forearm' | 'wrist' | 'hand';

export interface HumanoidArmRig {
  root: THREE.Group;
  anchors: Record<CalloutAnchorKey, THREE.Object3D>;
  setMode: (mode: ViewportRenderMode) => void;
  setPose: (joints: JointAngles) => void;
  setExploded: (amount: number) => void;
  setLoadScale: (scale: number) => void;
  setTime: (elapsedSec: number) => void;
  dispose: () => void;
}

interface TrackedMesh {
  mesh: THREE.Mesh;
  pbrMaterial: THREE.Material;
  isInternal: boolean;
  isGlass?: boolean;
}

interface ExplodeEntry {
  group: THREE.Group;
  base: THREE.Vector3;
  offset: THREE.Vector3;
}

interface FingerRig {
  mcp: THREE.Group;
  pip: THREE.Group;
  dip: THREE.Group;
  isThumb: boolean;
  lead: number;
  mcpGearL?: THREE.Group;
  mcpGearR?: THREE.Group;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.48, hh * 0.48);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createSpurGearGeometry(
  teeth: number,
  outerR: number,
  rootR: number,
  width: number,
  boreR: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.30;
    const a3 = a0 + step * 0.58;
    const a4 = a0 + step * 0.70;
    const pts: Array<[number, number]> = [
      [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
      [Math.cos(a1) * rootR, Math.sin(a1) * rootR],
      [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
      [Math.cos(a3) * outerR, Math.sin(a3) * outerR],
      [Math.cos(a4) * rootR, Math.sin(a4) * rootR],
    ];
    if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
    else shape.lineTo(pts[0][0], pts[0][1]);
    for (let p = 1; p < pts.length; p += 1) {
      shape.lineTo(pts[p][0], pts[p][1]);
    }
  }
  shape.closePath();

  if (boreR > 0.002) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: Math.min(0.004, width * 0.1),
    bevelSize: Math.min(0.003, (outerR - rootR) * 0.18),
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function createTimingBeltGeometry(
  r1: number,
  r2: number,
  centerDist: number,
  thickness: number,
  width: number,
): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  const inner = new THREE.Path();
  const segs = 32;
  const o1 = r1 + thickness;
  const o2 = r2 + thickness;

  for (let i = 0; i <= segs; i += 1) {
    const t = Math.PI * 0.5 + (Math.PI * i) / segs;
    const x = -centerDist * 0.5 + Math.cos(t) * o1;
    const y = Math.sin(t) * o1;
    if (i === 0) outer.moveTo(x, y);
    else outer.lineTo(x, y);
  }
  for (let i = 0; i <= segs; i += 1) {
    const t = -Math.PI * 0.5 + (Math.PI * i) / segs;
    outer.lineTo(centerDist * 0.5 + Math.cos(t) * o2, Math.sin(t) * o2);
  }
  outer.closePath();

  for (let i = 0; i <= segs; i += 1) {
    const t = Math.PI * 0.5 + (Math.PI * i) / segs;
    const x = -centerDist * 0.5 + Math.cos(t) * r1;
    const y = Math.sin(t) * r1;
    if (i === 0) inner.moveTo(x, y);
    else inner.lineTo(x, y);
  }
  for (let i = 0; i <= segs; i += 1) {
    const t = -Math.PI * 0.5 + (Math.PI * i) / segs;
    inner.lineTo(centerDist * 0.5 + Math.cos(t) * r2, Math.sin(t) * r2);
  }
  inner.closePath();
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

function createPalmGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.108, 0.0);
  s.quadraticCurveTo(-0.146, -0.075, -0.154, -0.165);
  s.quadraticCurveTo(-0.158, -0.258, -0.128, -0.298);
  s.lineTo(0.124, -0.284);
  s.quadraticCurveTo(0.146, -0.225, 0.134, -0.12);
  s.quadraticCurveTo(0.122, -0.04, 0.098, 0.0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.064,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.032);
  return geo;
}

function createYokeCheekGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.14, 0.13);
  s.lineTo(0.14, 0.13);
  s.quadraticCurveTo(0.175, 0.13, 0.175, 0.095);
  s.lineTo(0.155, -0.175);
  s.absarc(0, -0.175, 0.155, 0, Math.PI, true);
  s.lineTo(-0.175, 0.095);
  s.quadraticCurveTo(-0.175, 0.13, -0.14, 0.13);
  s.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, -0.175, 0.062, 0, Math.PI * 2, true);
  s.holes.push(bore);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.022);
  return geo;
}

function createKnuckleArchGeometry(
  spanHalfX: number,
  depthZ: number,
  wallThick: number,
): THREE.BufferGeometry {
  const ox = spanHalfX;
  const ix = Math.max(0.004, spanHalfX - wallThick);
  const yBot = -ix * 0.56;
  const yInnerSpring = ix * 0.12;
  const yTop = yInnerSpring + ix + wallThick * 1.15;
  const chamfer = Math.min(wallThick * 1.45, ox * 0.34);
  const yOuterChamfer = yTop - chamfer;

  const s = new THREE.Shape();
  s.moveTo(-ox, yBot);
  s.lineTo(-ix, yBot);
  s.lineTo(-ix, yInnerSpring);
  s.absarc(0, yInnerSpring, ix, Math.PI, 0, true);
  s.lineTo(ix, yBot);
  s.lineTo(ox, yBot);
  s.lineTo(ox, yOuterChamfer);
  s.lineTo(ox - chamfer, yTop);
  s.lineTo(-ox + chamfer, yTop);
  s.lineTo(-ox, yOuterChamfer);
  s.closePath();

  const bevelSize = Math.min(0.0012, wallThick * 0.2);
  const bevelThickness = Math.min(0.0016, depthZ * 0.12);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: depthZ,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depthZ * 0.5);
  return geo;
}

function createGroovedRollerGeometry(
  outerR: number,
  grooveR: number,
  width: number,
  radialSegments = 16,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const gw = width * 0.27;
  const ch = Math.min((outerR - grooveR) * 0.24, width * 0.08);
  const minR = 0.0005;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(minR, -hw),
    new THREE.Vector2(outerR - ch, -hw),
    new THREE.Vector2(outerR, -hw + ch),
    new THREE.Vector2(outerR, -gw),
    new THREE.Vector2(grooveR, -gw * 0.42),
    new THREE.Vector2(grooveR, gw * 0.42),
    new THREE.Vector2(outerR, gw),
    new THREE.Vector2(outerR, hw - ch),
    new THREE.Vector2(outerR - ch, hw),
    new THREE.Vector2(minR, hw),
  ];
  const geo = new THREE.LatheGeometry(profile, radialSegments);
  geo.rotateZ(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createThenarSaddleBraceGeometry(
  depth: number,
  bevelSize: number,
  bevelThickness: number,
  insetInnerX = 0,
): THREE.BufferGeometry {
  const ixTop = -0.098 - insetInnerX;
  const ixMid = -0.108 - insetInnerX;
  const ixBot = -0.098 - insetInnerX;
  const s = new THREE.Shape();
  s.moveTo(ixTop, -0.088);
  s.lineTo(-0.132, -0.090);
  s.lineTo(-0.158, -0.108);
  s.quadraticCurveTo(-0.171, -0.122, -0.168, -0.152);
  s.lineTo(-0.164, -0.180);
  s.quadraticCurveTo(-0.158, -0.206, -0.136, -0.220);
  s.lineTo(ixBot, -0.230);
  s.quadraticCurveTo(ixMid, -0.160, ixTop, -0.088);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function createPClampGeometry(
  cableR: number,
  bandThick: number,
  tabLen: number,
  width: number,
): THREE.BufferGeometry {
  const ir = cableR * 1.12;
  const or = ir + bandThick;
  const tabHalfH = or * 0.46;
  const ang = Math.asin(tabHalfH / or);
  const tabEnd = or + tabLen;

  const s = new THREE.Shape();
  s.absarc(0, 0, or, ang, Math.PI * 2 - ang, false);
  s.lineTo(tabEnd, -tabHalfH);
  s.lineTo(tabEnd, tabHalfH);
  s.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, ir, 0, Math.PI * 2, true);
  s.holes.push(bore);

  const bevelSize = Math.min(0.0009, bandThick * 0.18);
  const bevelThickness = Math.min(0.0011, width * 0.1);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 16,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

export function buildHumanoidArmRig(): HumanoidArmRig {
  const mats: HardwareMaterialSet = createHardwareMaterials();
  const root = new THREE.Group();
  root.name = 'EmbodiedHumanoidArm22DOF';

  const geometries: THREE.BufferGeometry[] = [];
  const edgeLines: THREE.LineSegments[] = [];
  const trackedMeshes: TrackedMesh[] = [];
  const explodeEntries: ExplodeEntry[] = [];
  const fingers: FingerRig[] = [];

  const registerGeo = (
    geo: THREE.BufferGeometry,
    baseStress: number,
    peakStress: number,
    radialBias = false,
  ): THREE.BufferGeometry => {
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const minY = bb ? bb.min.y : -0.5;
    const spanY = bb ? Math.max(bb.max.y - bb.min.y, 0.001) : 1;
    const maxR = bb
      ? Math.max(
          Math.abs(bb.max.x),
          Math.abs(bb.min.x),
          Math.abs(bb.max.z),
          Math.abs(bb.min.z),
          0.001,
        )
      : 1;

    tagGeometryStress(geo, (x, y, z) => {
      if (radialBias) {
        const r = Math.hypot(x, z) / maxR;
        const lobe = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 2.0);
        const factor = Math.min(1, r * 0.72 + lobe * 0.28);
        return baseStress + (peakStress - baseStress) * factor;
      }
      const ny = 1 - Math.abs(((y - minY) / spanY) - 0.5) * 1.4;
      return baseStress + (peakStress - baseStress) * Math.max(0, Math.min(1, ny));
    });
    geometries.push(geo);
    return geo;
  };

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    pbrMaterial: THREE.Material,
    options?: {
      isInternal?: boolean;
      isGlass?: boolean;
      withEdges?: boolean;
      position?: [number, number, number];
      rotation?: [number, number, number];
    },
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, pbrMaterial);
    if (options?.position) mesh.position.set(...options.position);
    if (options?.rotation) mesh.rotation.set(...options.rotation);
    parent.add(mesh);
    trackedMeshes.push({
      mesh,
      pbrMaterial,
      isInternal: Boolean(options?.isInternal),
      isGlass: Boolean(options?.isGlass),
    });

    if (options?.withEdges) {
      const eg = new THREE.EdgesGeometry(geo, 26);
      geometries.push(eg);
      const lines = new THREE.LineSegments(eg, mats.xrayEdge);
      lines.visible = false;
      mesh.add(lines);
      edgeLines.push(lines);
    }
    return mesh;
  };

  const sharedBoltGeo = registerGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6), 0.16, 0.34);

  const addBoltCircle = (
    parent: THREE.Object3D,
    count: number,
    radius: number,
    offset: number,
    axis: 'x' | 'y' | 'z',
    mat: THREE.Material = mats.machinedSteel,
  ): void => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const c = Math.cos(a) * radius;
      const s = Math.sin(a) * radius;
      if (axis === 'y') {
        addMesh(parent, sharedBoltGeo, mat, { position: [c, offset, s] });
      } else if (axis === 'x') {
        addMesh(parent, sharedBoltGeo, mat, {
          position: [offset, c, s],
          rotation: [0, 0, Math.PI * 0.5],
        });
      } else {
        addMesh(parent, sharedBoltGeo, mat, {
          position: [c, s, offset],
          rotation: [Math.PI * 0.5, 0, 0],
        });
      }
    }
  };

  const addBraidedCable = (
    parent: THREE.Object3D,
    points: ReadonlyArray<readonly [number, number, number]>,
    radius: number,
    isInternal = false,
  ): THREE.Mesh => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    const geo = registerGeo(new THREE.TubeGeometry(curve, 22, radius, 8, false), 0.12, 0.28);
    return addMesh(parent, geo, mats.crimsonCable, { isInternal });
  };

  const addNema23 = (
    parent: THREE.Object3D,
    position: [number, number, number],
    rotation: [number, number, number],
    gearboxLen: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(...position);
    g.rotation.set(...rotation);
    parent.add(g);

    const flangeGeo = registerGeo(
      new THREE.ExtrudeGeometry(createRoundedRectShape(0.21, 0.21, 0.022), {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      }),
      0.18,
      0.38,
    );
    flangeGeo.center();
    addMesh(g, flangeGeo, mats.machinedSteel, { position: [0, 0, 0], isInternal: true, withEdges: true });

    const stackGeo = registerGeo(
      new THREE.ExtrudeGeometry(createRoundedRectShape(0.196, 0.196, 0.018), {
        depth: 0.026,
        bevelEnabled: false,
      }),
      0.12,
      0.28,
    );
    stackGeo.center();
    for (let i = 0; i < 4; i += 1) {
      addMesh(g, stackGeo, i % 2 === 0 ? mats.darkTitanium : mats.carbonFrame, {
        position: [0, 0, -0.028 - i * 0.032],
        isInternal: true,
      });
    }

    const encGeo = registerGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.048, 20), 0.08, 0.18);
    addMesh(g, encGeo, mats.darkTitanium, {
      position: [0, 0, -0.165],
      rotation: [Math.PI * 0.5, 0, 0],
      isInternal: true,
    });
    const plugGeo = registerGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 12), 0.1, 0.2);
    addMesh(g, plugGeo, mats.bronzePin, { position: [0, 0.075, -0.158], isInternal: true });

    // Planetary gearbox barrel
    const gbGeo = registerGeo(new THREE.CylinderGeometry(0.094, 0.098, gearboxLen, 24), 0.28, 0.56);
    addMesh(g, gbGeo, mats.machinedSteel, {
      position: [0, 0, 0.012 + gearboxLen * 0.5],
      rotation: [Math.PI * 0.5, 0, 0],
      isInternal: true,
      withEdges: true,
    });
    const ringGeo = registerGeo(new THREE.TorusGeometry(0.096, 0.008, 10, 28), 0.25, 0.45);
    addMesh(g, ringGeo, mats.steelBlueAccent, { position: [0, 0, 0.012 + gearboxLen * 0.82], isInternal: true });
    addBoltCircle(g, 4, 0.092, 0.014, 'z', mats.darkTitanium);
    return g;
  };

  const addBevelGear = (
    parent: THREE.Object3D,
    teeth: number,
    baseR: number,
    topR: number,
    height: number,
    minStress: number,
    peakStress: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    parent.add(g);
    const coneGeo = registerGeo(
      new THREE.CylinderGeometry(topR * 0.94, baseR * 0.94, height, teeth),
      minStress,
      peakStress * 0.82,
      true,
    );
    addMesh(g, coneGeo, mats.machinedSteel, { isInternal: true, withEdges: true });

    const bossGeo = registerGeo(
      new THREE.CylinderGeometry(topR * 0.52, topR * 0.58, height * 0.65, 20),
      minStress * 0.8,
      minStress * 1.1,
    );
    addMesh(g, bossGeo, mats.darkTitanium, { position: [0, -height * 0.48, 0], isInternal: true });

    const toothLen = Math.hypot(baseR - topR, height) * 0.86;
    const toothW = (Math.PI * 2 * ((baseR + topR) * 0.5)) / (teeth * 2.15);
    const toothH = (baseR - topR) * 0.28 + Math.min(0.014, baseR * 0.24);
    const toothGeo = registerGeo(
      new THREE.BoxGeometry(toothW, toothLen, toothH),
      minStress + (peakStress - minStress) * 0.35,
      peakStress,
    );
    const tilt = Math.atan2(baseR - topR, height);
    const midR = (baseR + topR) * 0.5;
    for (let i = 0; i < teeth; i += 1) {
      const ang = (i / teeth) * Math.PI * 2;
      const tHolder = new THREE.Group();
      tHolder.rotation.y = ang;
      const tMesh = addMesh(tHolder, toothGeo, mats.machinedSteel, {
        position: [0, 0.004, midR],
        rotation: [-tilt, 0, 0],
        isInternal: true,
      });
      tMesh.castShadow = false;
      g.add(tHolder);
    }
    return g;
  };

  const addOpticalEncoderPuck = (
    parent: THREE.Object3D,
    radius: number,
    thickness: number,
    position: [number, number, number],
    rotation: [number, number, number],
    baseStress = 0.26,
    peakStress = 0.50,
  ): THREE.Group => {
    const puck = new THREE.Group();
    puck.position.set(...position);
    puck.rotation.set(...rotation);
    parent.add(puck);

    const bodyGeo = registerGeo(
      new THREE.CylinderGeometry(radius * 0.95, radius, thickness, 24),
      baseStress,
      peakStress,
      true,
    );
    addMesh(puck, bodyGeo, mats.darkTitanium, { withEdges: true });

    const faceGeo = registerGeo(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, thickness * 0.16, 20),
      baseStress * 0.75,
      peakStress * 0.72,
    );
    addMesh(puck, faceGeo, mats.carbonFrame, { position: [0, thickness * 0.45, 0] });

    const rawBezelGeo = new THREE.TorusGeometry(radius * 0.84, radius * 0.125, 10, 26);
    rawBezelGeo.rotateX(Math.PI * 0.5);
    const bezelGeo = registerGeo(rawBezelGeo, baseStress * 0.92, peakStress * 0.92, true);
    addMesh(puck, bezelGeo, mats.bronzePin, { position: [0, thickness * 0.47, 0] });

    const slitGeo = registerGeo(
      new THREE.BoxGeometry(radius * 0.86, thickness * 0.24, radius * 0.14),
      baseStress * 0.65,
      peakStress * 0.65,
    );
    addMesh(puck, slitGeo, mats.steelBlueAccent, {
      position: [radius * 0.20, thickness * 0.49, 0],
    });

    const hubDotGeo = registerGeo(
      new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, thickness * 0.26, 12),
      baseStress * 0.65,
      peakStress * 0.65,
    );
    addMesh(puck, hubDotGeo, mats.steelBlueAccent, { position: [0, thickness * 0.49, 0] });

    const vernierGeo = registerGeo(
      new THREE.BoxGeometry(radius * 0.24, thickness * 0.22, radius * 0.085),
      baseStress * 0.65,
      peakStress * 0.65,
    );
    addMesh(puck, vernierGeo, mats.steelBlueAccent, {
      position: [-radius * 0.46, thickness * 0.49, 0],
    });

    const screwGeo = registerGeo(
      new THREE.CylinderGeometry(radius * 0.082, radius * 0.082, thickness * 0.22, 6),
      baseStress * 0.8,
      peakStress * 0.78,
    );
    for (let i = 0; i < 4; i += 1) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      addMesh(puck, screwGeo, mats.machinedSteel, {
        position: [Math.cos(ang) * radius * 0.60, thickness * 0.48, Math.sin(ang) * radius * 0.60],
      });
    }

    return puck;
  };

  // =========================================================================
  // 1. TORSO MOUNT & AXIS-1 DRIVE (M1 · 30:1 Planetary + 1:1 Timing Belt)
  // =========================================================================
  const shoulderOrigin = new THREE.Vector3(0, 1.52, 0);

  const torsoMount = new THREE.Group();
  torsoMount.position.copy(shoulderOrigin);
  root.add(torsoMount);
  explodeEntries.push({
    group: torsoMount,
    base: shoulderOrigin.clone(),
    offset: new THREE.Vector3(-0.56, 0.22, 0),
  });

  const basePlateGeo = registerGeo(new THREE.CylinderGeometry(0.30, 0.33, 0.06, 32), 0.16, 0.38, true);
  addMesh(torsoMount, basePlateGeo, mats.darkTitanium, {
    position: [-0.46, 0.04, 0],
    rotation: [0, 0, Math.PI * 0.5],
    withEdges: true,
  });
  addBoltCircle(torsoMount, 8, 0.245, -0.425, 'x', mats.bronzePin);

  const collarGeo = registerGeo(new THREE.CylinderGeometry(0.145, 0.185, 0.24, 24), 0.32, 0.62);
  addMesh(torsoMount, collarGeo, mats.carbonFrame, {
    position: [-0.32, 0, 0],
    rotation: [0, 0, Math.PI * 0.5],
    withEdges: true,
  });
  const preloadRingGeo = registerGeo(new THREE.TorusGeometry(0.155, 0.016, 12, 32), 0.38, 0.68);
  addMesh(torsoMount, preloadRingGeo, mats.bronzePin, {
    position: [-0.20, 0, 0],
    rotation: [0, Math.PI * 0.5, 0],
  });

  // M1 NEMA 23 offset superior-posterior with timing belt to Axis 1
  addNema23(torsoMount, [-0.38, 0.31, -0.05], [0, Math.PI * 0.5, 0], 0.11);
  const pulleyGeo = registerGeo(createSpurGearGeometry(20, 0.088, 0.074, 0.036, 0.022), 0.34, 0.66, true);
  const pulleyDrive = addMesh(torsoMount, pulleyGeo, mats.machinedSteel, {
    position: [-0.23, 0.31, -0.05],
    rotation: [0, Math.PI * 0.5, 0],
    isInternal: true,
  });
  const pulleyDriven = addMesh(torsoMount, pulleyGeo, mats.machinedSteel, {
    position: [-0.23, 0.0, 0.0],
    rotation: [0, Math.PI * 0.5, 0],
    isInternal: true,
  });
  const beltDist = Math.hypot(0.31, 0.05);
  const beltGeo = registerGeo(createTimingBeltGeometry(0.085, 0.085, beltDist, 0.014, 0.032), 0.22, 0.44);
  addMesh(torsoMount, beltGeo, mats.beltRubber, {
    position: [-0.23, 0.155, -0.025],
    rotation: [Math.atan2(0.31, 0.05), Math.PI * 0.5, 0],
    isInternal: true,
  });

  // =========================================================================
  // 2. SHOULDER 3-DOF DIFFERENTIAL BEVEL GEAR (M2 + M3 -> G1, G2, G3)
  // =========================================================================
  const shoulderAxis1 = new THREE.Group();
  shoulderAxis1.position.copy(shoulderOrigin);
  root.add(shoulderAxis1);

  const shoulderYoke = new THREE.Group();
  shoulderAxis1.add(shoulderYoke);
  explodeEntries.push({
    group: shoulderYoke,
    base: new THREE.Vector3(0, 0, 0),
    offset: new THREE.Vector3(0, 0.24, 0),
  });

  const bridgeGeo = registerGeo(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.46, 0.30, 0.035), {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
    0.42,
    0.78,
  );
  bridgeGeo.center();
  addMesh(shoulderYoke, bridgeGeo, mats.darkTitanium, {
    position: [0, 0.15, 0],
    rotation: [Math.PI * 0.5, 0, 0],
    withEdges: true,
  });

  const cheekGeo = registerGeo(createYokeCheekGeometry(), 0.44, 0.84);
  addMesh(shoulderYoke, cheekGeo, mats.darkTitanium, {
    position: [-0.195, 0.02, 0],
    rotation: [0, Math.PI * 0.5, 0],
    withEdges: true,
  });
  addMesh(shoulderYoke, cheekGeo, mats.darkTitanium, {
    position: [0.195, 0.02, 0],
    rotation: [0, Math.PI * 0.5, 0],
    withEdges: true,
  });

  // Dark braided synthetic deltoid muscle sub-shell nested beneath pearl-ceramic armor
  const deltoidMuscleGeo = registerGeo(
    new THREE.CylinderGeometry(0.242, 0.258, 0.45, 28, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
    0.16,
    0.34,
  );
  addMesh(shoulderYoke, deltoidMuscleGeo, mats.braidedMuscle, {
    position: [0, -0.005, 0],
    rotation: [0, 0, Math.PI * 0.5],
  });

  // Sculpted pearl-ceramic white deltoid crown shell with woven carbon side trim & bronze accent arc
  const deltoidGeo = registerGeo(
    new THREE.CylinderGeometry(0.285, 0.305, 0.48, 28, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    0.08,
    0.26,
  );
  addMesh(shoulderYoke, deltoidGeo, mats.ceramicShell, {
    position: [0, 0.02, 0],
    rotation: [0, 0, Math.PI * 0.5],
    withEdges: true,
  });
  const deltoidCarbonTrimGeo = registerGeo(
    new THREE.TorusGeometry(0.288, 0.011, 10, 28, Math.PI * 0.76),
    0.1,
    0.24,
  );
  addMesh(shoulderYoke, deltoidCarbonTrimGeo, mats.carbonFrame, {
    position: [-0.236, 0.02, 0],
    rotation: [Math.PI * 0.12, Math.PI * 0.5, 0],
  });
  const deltoidCapGeo = registerGeo(new THREE.TorusGeometry(0.295, 0.012, 10, 28, Math.PI * 0.76), 0.1, 0.24);
  addMesh(shoulderYoke, deltoidCapGeo, mats.bronzePin, {
    position: [0.235, 0.02, 0],
    rotation: [Math.PI * 0.12, Math.PI * 0.5, 0],
  });

  // Routed muted crimson-copper braided actuator cables crossing posterior shoulder yoke
  addBraidedCable(
    shoulderYoke,
    [
      [-0.28, 0.12, -0.14],
      [-0.14, 0.20, -0.20],
      [0.08, 0.18, -0.21],
      [0.29, -0.02, -0.13],
    ],
    0.011,
  );
  addBraidedCable(
    shoulderYoke,
    [
      [-0.29, 0.06, -0.16],
      [-0.16, 0.13, -0.22],
      [-0.04, 0.04, -0.22],
      [-0.22, -0.10, -0.15],
    ],
    0.009,
    true,
  );

  // Opposing M2 (left) and M3 (right) differential stepper actuators
  addNema23(shoulderYoke, [-0.34, -0.155, 0], [0, Math.PI * 0.5, 0], 0.085);
  addNema23(shoulderYoke, [0.34, -0.155, 0], [0, -Math.PI * 0.5, 0], 0.085);

  // Differential bevel gear triad: G1 (left pinion), G2 (right pinion), G3 (crown gear — peak FEA 20.09 MPa)
  const gearG1 = addBevelGear(shoulderYoke, 18, 0.118, 0.068, 0.056, 0.58, 0.96);
  gearG1.position.set(-0.132, -0.155, 0);
  gearG1.rotation.z = -Math.PI * 0.5;

  const gearG2 = addBevelGear(shoulderYoke, 18, 0.118, 0.068, 0.056, 0.58, 0.96);
  gearG2.position.set(0.132, -0.155, 0);
  gearG2.rotation.z = Math.PI * 0.5;

  const gearAxleGeo = registerGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.44, 16), 0.52, 0.88);
  addMesh(shoulderYoke, gearAxleGeo, mats.chromeRod, {
    position: [0, -0.155, 0],
    rotation: [0, 0, Math.PI * 0.5],
    isInternal: true,
  });

  const shoulderAnchor = new THREE.Object3D();
  shoulderAnchor.position.set(0, -0.12, 0.12);
  shoulderYoke.add(shoulderAnchor);

  const shoulderAxis2 = new THREE.Group();
  shoulderAxis2.position.set(0, -0.155, 0);
  shoulderAxis1.add(shoulderAxis2);

  const shoulderAxis3 = new THREE.Group();
  shoulderAxis2.add(shoulderAxis3);

  const gearG3 = addBevelGear(shoulderAxis3, 24, 0.145, 0.084, 0.062, 0.64, 1.0);
  gearG3.position.set(0, -0.118, 0);

  // =========================================================================
  // 3. UPPER ARM LINK + SCULPTED CERAMIC FAIRINGS + CLEVIS LINEAR ACTUATOR
  // =========================================================================
  const upperArmGroup = new THREE.Group();
  shoulderAxis3.add(upperArmGroup);
  explodeEntries.push({
    group: upperArmGroup,
    base: new THREE.Vector3(0, 0, 0),
    offset: new THREE.Vector3(0, -0.02, 0),
  });

  const humeralHubGeo = registerGeo(new THREE.CylinderGeometry(0.128, 0.118, 0.09, 24), 0.48, 0.82);
  addMesh(upperArmGroup, humeralHubGeo, mats.carbonFrame, { position: [0, -0.19, 0], withEdges: true });
  addBoltCircle(upperArmGroup, 6, 0.096, -0.236, 'y', mats.bronzePin);

  // Dark braided synthetic bicep/tricep muscle fiber core nested inside humeral armor
  const humeralMuscleGeo = registerGeo(new THREE.CylinderGeometry(0.102, 0.084, 0.68, 22), 0.22, 0.46);
  addMesh(upperArmGroup, humeralMuscleGeo, mats.braidedMuscle, { position: [0, -0.58, -0.004] });

  // Paired muted crimson-copper braided power/sensor cables flanking the humeral fairing
  const humeralCableSpecs: ReadonlyArray<{
    side: -1 | 1;
    radius: number;
    points: ReadonlyArray<readonly [number, number, number]>;
  }> = [
    {
      side: -1,
      radius: 0.0085,
      points: [
        [-0.108, -0.25, 0.04],
        [-0.126, -0.46, 0.07],
        [-0.112, -0.70, 0.06],
        [-0.082, -0.92, 0.04],
      ],
    },
    {
      side: 1,
      radius: 0.008,
      points: [
        [0.108, -0.26, 0.04],
        [0.122, -0.48, 0.075],
        [0.106, -0.71, 0.06],
        [0.082, -0.92, 0.04],
      ],
    },
  ];
  for (const spec of humeralCableSpecs) {
    addBraidedCable(upperArmGroup, spec.points, spec.radius);
  }

  // Twin internal dark-titanium structural spars
  const sparGeo = registerGeo(new THREE.CylinderGeometry(0.032, 0.028, 0.78, 16), 0.34, 0.64);
  addMesh(upperArmGroup, sparGeo, mats.darkTitanium, { position: [-0.062, -0.60, 0], isInternal: true });
  addMesh(upperArmGroup, sparGeo, mats.darkTitanium, { position: [0.062, -0.60, 0], isInternal: true });

  // 3 axial titanium cable retention P-clamp stations anchored to the upper-arm truss spars
  const pClampParams: readonly number[] = [0.39, 0.61, 0.86];
  const pClampBandThick = 0.0048;
  const pClampTabLen = 0.014;
  const pClampWidth = 0.018;
  const sparCollarGeo = registerGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.020, 16), 0.30, 0.56, true);
  const pClampBoltGeo = registerGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.018, 6), 0.24, 0.44);
  pClampBoltGeo.rotateX(Math.PI * 0.5);

  for (const spec of humeralCableSpecs) {
    const curve = new THREE.CatmullRomCurve3(
      spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    const loopOuterR = spec.radius * 1.12 + pClampBandThick;
    const pClampGeo = registerGeo(
      createPClampGeometry(spec.radius, pClampBandThick, pClampTabLen, pClampWidth),
      0.22,
      0.44,
      true,
    );
    for (const t of pClampParams) {
      const pt = curve.getPoint(t);
      const sparX = spec.side * 0.062;
      addMesh(upperArmGroup, sparCollarGeo, mats.darkTitanium, {
        position: [sparX, pt.y, 0],
        isInternal: true,
        withEdges: true,
      });

      const inX = sparX - pt.x;
      const inZ = -pt.z;
      const sparDist = Math.hypot(inX, inZ);
      const yaw = Math.atan2(-inZ, inX);

      const clampGroup = new THREE.Group();
      clampGroup.position.set(pt.x, pt.y, pt.z);
      clampGroup.rotation.y = yaw;
      upperArmGroup.add(clampGroup);

      addMesh(clampGroup, pClampGeo, mats.darkTitanium, { withEdges: true });

      const armLen = Math.max(0.016, sparDist - loopOuterR - 0.022);
      const armGeo = registerGeo(new THREE.BoxGeometry(armLen, 0.013, 0.010), 0.24, 0.46);
      addMesh(clampGroup, armGeo, mats.darkTitanium, {
        position: [loopOuterR + armLen * 0.5, 0, 0],
        withEdges: true,
      });
      addMesh(clampGroup, pClampBoltGeo, mats.bronzePin, {
        position: [loopOuterR + pClampTabLen * 0.58, 0, 0],
      });
    }
  }

  // Internal bulkheads
  const ribGeo = registerGeo(new THREE.CylinderGeometry(0.106, 0.102, 0.036, 22), 0.28, 0.52);
  addMesh(upperArmGroup, ribGeo, mats.machinedSteel, { position: [0, -0.44, 0], isInternal: true });
  addMesh(upperArmGroup, ribGeo, mats.machinedSteel, { position: [0, -0.76, 0], isInternal: true });

  // Sculpted matte-ceramic lateral/posterior humeral armor shells
  const outerShellGeo = registerGeo(
    new THREE.CylinderGeometry(0.132, 0.108, 0.62, 24, 1, false, Math.PI * 0.22, Math.PI * 1.56),
    0.08,
    0.26,
  );
  addMesh(upperArmGroup, outerShellGeo, mats.ceramicShell, { position: [0, -0.58, -0.01], withEdges: true });

  const ventGeo = registerGeo(new THREE.BoxGeometry(0.06, 0.012, 0.018), 0.06, 0.14);
  for (let v = 0; v < 3; v += 1) {
    addMesh(upperArmGroup, ventGeo, mats.carbonFrame, {
      position: [0.118, -0.46 - v * 0.036, -0.02],
      rotation: [0, Math.PI * 0.45, 0],
    });
  }

  // Upper actuator clevis mount clamping anterior face
  const upperClevisPos = new THREE.Vector3(0, -0.34, 0.145);
  const clevisClampGeo = registerGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.072, 24), 0.44, 0.78);
  addMesh(upperArmGroup, clevisClampGeo, mats.bronzePin, { position: [0, upperClevisPos.y, 0], withEdges: true });
  const clevisEarGeo = registerGeo(new THREE.BoxGeometry(0.024, 0.085, 0.13), 0.52, 0.84);
  addMesh(upperArmGroup, clevisEarGeo, mats.darkTitanium, { position: [-0.034, upperClevisPos.y, 0.10] });
  addMesh(upperArmGroup, clevisEarGeo, mats.darkTitanium, { position: [0.034, upperClevisPos.y, 0.10] });
  const clevisPinGeo = registerGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.10, 14), 0.56, 0.88);
  addMesh(upperArmGroup, clevisPinGeo, mats.bronzePin, {
    position: [0, upperClevisPos.y, upperClevisPos.z],
    rotation: [0, 0, Math.PI * 0.5],
    isInternal: true,
  });

  // Real-IK 12 V linear actuator (barrel + offset DC motor + telescoping chrome rod)
  const actuatorBarrel = new THREE.Group();
  actuatorBarrel.position.copy(upperClevisPos);
  shoulderAxis3.add(actuatorBarrel);

  const gearboxBlockGeo = registerGeo(new THREE.BoxGeometry(0.088, 0.086, 0.095), 0.36, 0.66);
  addMesh(actuatorBarrel, gearboxBlockGeo, mats.darkTitanium, { position: [0, 0, 0.055], isInternal: true, withEdges: true });
  const dcMotorGeo = registerGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.21, 18), 0.2, 0.42);
  addMesh(actuatorBarrel, dcMotorGeo, mats.carbonFrame, {
    position: [0.056, 0, 0.165],
    rotation: [Math.PI * 0.5, 0, 0],
    isInternal: true,
    withEdges: true,
  });
  const barrelTubeGeo = registerGeo(new THREE.CylinderGeometry(0.030, 0.030, 0.46, 20), 0.44, 0.78);
  addMesh(actuatorBarrel, barrelTubeGeo, mats.darkTitanium, {
    position: [0, 0, 0.29],
    rotation: [Math.PI * 0.5, 0, 0],
    isInternal: true,
    withEdges: true,
  });
  const wiperGeo = registerGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.032, 20), 0.42, 0.72);
  addMesh(actuatorBarrel, wiperGeo, mats.bronzePin, {
    position: [0, 0, 0.515],
    rotation: [Math.PI * 0.5, 0, 0],
    isInternal: true,
  });

  const actuatorRod = new THREE.Group();
  shoulderAxis3.add(actuatorRod);
  const unitRodGeo = registerGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.0, 16), 0.52, 0.86);
  unitRodGeo.rotateX(Math.PI * 0.5);
  unitRodGeo.translate(0, 0, 0.5);
  const rodMesh = addMesh(actuatorRod, unitRodGeo, mats.chromeRod, { isInternal: true });
  const rodEyeGeo = registerGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.044, 16), 0.54, 0.88);
  addMesh(actuatorRod, rodEyeGeo, mats.machinedSteel, { rotation: [0, 0, Math.PI * 0.5], isInternal: true });

  // =========================================================================
  // 4. ELBOW 1-DOF CLEVIS HINGE
  // =========================================================================
  const elbowBase = new THREE.Vector3(0, -1.04, 0);
  const elbowPivot = new THREE.Group();
  elbowPivot.position.copy(elbowBase);
  shoulderAxis3.add(elbowPivot);

  const forkCheekGeo = registerGeo(new THREE.CylinderGeometry(0.095, 0.088, 0.032, 24), 0.54, 0.88, true);
  addMesh(upperArmGroup, forkCheekGeo, mats.machinedSteel, {
    position: [-0.088, -1.04, 0],
    rotation: [0, 0, Math.PI * 0.5],
    withEdges: true,
  });
  addMesh(upperArmGroup, forkCheekGeo, mats.machinedSteel, {
    position: [0.088, -1.04, 0],
    rotation: [0, 0, Math.PI * 0.5],
    withEdges: true,
  });
  const elbowAxleGeo = registerGeo(new THREE.CylinderGeometry(0.040, 0.040, 0.24, 20), 0.58, 0.92);
  addMesh(elbowPivot, elbowAxleGeo, mats.bronzePin, { rotation: [0, 0, Math.PI * 0.5], isInternal: true });
  const elbowCapRing = registerGeo(new THREE.TorusGeometry(0.068, 0.011, 10, 24), 0.42, 0.72);
  addMesh(elbowPivot, elbowCapRing, mats.bronzePin, { position: [-0.106, 0, 0], rotation: [0, Math.PI * 0.5, 0] });
  addMesh(elbowPivot, elbowCapRing, mats.bronzePin, { position: [0.106, 0, 0], rotation: [0, Math.PI * 0.5, 0] });

  const elbowCoreGeo = registerGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.132, 22), 0.52, 0.84);
  addMesh(elbowPivot, elbowCoreGeo, mats.darkTitanium, { rotation: [0, 0, Math.PI * 0.5], withEdges: true });

  // Olecranon ceramic guard
  const olecranonGeo = registerGeo(
    new THREE.SphereGeometry(0.106, 20, 14, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.55),
    0.1,
    0.26,
  );
  addMesh(elbowPivot, olecranonGeo, mats.ceramicShell, { rotation: [0, Math.PI * 0.5, 0] });

  // Lower actuator clevis bracket fixed to forearm entrance
  const lowerTabGeo = registerGeo(new THREE.BoxGeometry(0.095, 0.078, 0.18), 0.56, 0.90);
  addMesh(elbowPivot, lowerTabGeo, mats.darkTitanium, { position: [0, -0.12, 0.11], withEdges: true });
  const lowerClevisMarker = new THREE.Object3D();
  lowerClevisMarker.position.set(0, -0.135, 0.195);
  elbowPivot.add(lowerClevisMarker);
  addMesh(elbowPivot, clevisPinGeo, mats.bronzePin, {
    position: [0, -0.135, 0.195],
    rotation: [0, 0, Math.PI * 0.5],
    isInternal: true,
  });

  // Machined lateral optical encoder puck press-fitted inside the bronze elbow cap ring
  addOpticalEncoderPuck(
    elbowPivot,
    0.056,
    0.028,
    [0.118, 0, 0],
    [0, 0, -Math.PI * 0.5],
    0.34,
    0.64,
  );

  const elbowAnchor = new THREE.Object3D();
  elbowAnchor.position.set(0.11, 0, 0.14);
  elbowPivot.add(elbowAnchor);

  // =========================================================================
  // 5. FOREARM ROTATING SHELL & PROXIMAL ROLL DRIVE (±180°)
  // =========================================================================
  const forearmRollGroup = new THREE.Group();
  elbowPivot.add(forearmRollGroup);
  explodeEntries.push({
    group: forearmRollGroup,
    base: new THREE.Vector3(0, 0, 0),
    offset: new THREE.Vector3(0, -0.28, 0),
  });

  // Stationary proximal roll actuator block tucked near elbow
  const rollHouseGeo = registerGeo(new THREE.CylinderGeometry(0.125, 0.132, 0.22, 28), 0.34, 0.62);
  addMesh(elbowPivot, rollHouseGeo, mats.carbonFrame, { position: [0, -0.19, 0], withEdges: true });
  const rollServoGeo = registerGeo(new THREE.BoxGeometry(0.09, 0.115, 0.072), 0.28, 0.52);
  addMesh(elbowPivot, rollServoGeo, mats.darkTitanium, { position: [0, -0.21, 0], isInternal: true });
  const couplerGeo = registerGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 18), 0.42, 0.68);
  addMesh(forearmRollGroup, couplerGeo, mats.steelBlueAccent, { position: [0, -0.31, 0], isInternal: true });

  // Compact braided synthetic flexor collar below the stationary carbon roll block
  const flexorCollarGeo = registerGeo(new THREE.CylinderGeometry(0.114, 0.098, 0.12, 24), 0.24, 0.46);
  addMesh(forearmRollGroup, flexorCollarGeo, mats.braidedMuscle, { position: [0, -0.39, 0], isInternal: true });

  // Dual slim muted crimson-copper braided conduits routed cleanly through the forearm bay
  addBraidedCable(
    forearmRollGroup,
    [
      [-0.072, -0.34, 0.042],
      [-0.066, -0.54, 0.056],
      [-0.058, -0.74, 0.044],
      [-0.052, -0.90, 0.028],
    ],
    0.0062,
    true,
  );
  addBraidedCable(
    forearmRollGroup,
    [
      [0.072, -0.34, -0.042],
      [0.066, -0.54, -0.056],
      [0.058, -0.74, -0.044],
      [0.052, -0.90, -0.028],
    ],
    0.0062,
    true,
  );

  // Central stainless axial drive shaft (matches SolidWorks proximal roll plate)
  const driveShaftGeo = registerGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.62, 18), 0.38, 0.66);
  addMesh(forearmRollGroup, driveShaftGeo, mats.chromeRod, { position: [0, -0.62, 0], isInternal: true });

  // Dedicated radial ball-bearing race with gleaming spheres
  const bearingOuterGeo = registerGeo(new THREE.TorusGeometry(0.120, 0.016, 12, 32), 0.38, 0.64);
  addMesh(forearmRollGroup, bearingOuterGeo, mats.machinedSteel, {
    position: [0, -0.32, 0],
    rotation: [Math.PI * 0.5, 0, 0],
    isInternal: true,
  });
  const ballGeo = registerGeo(new THREE.SphereGeometry(0.012, 10, 10), 0.34, 0.58);
  for (let b = 0; b < 10; b += 1) {
    const ba = (b / 10) * Math.PI * 2;
    addMesh(forearmRollGroup, ballGeo, mats.chromeRod, {
      position: [Math.cos(ba) * 0.105, -0.32, Math.sin(ba) * 0.105],
      isInternal: true,
    });
  }

  // Tapered translucent forearm shell revealing central proximal roll shaft
  const glassShellGeo = registerGeo(new THREE.CylinderGeometry(0.130, 0.088, 0.60, 28, 1, true), 0.14, 0.42);
  addMesh(forearmRollGroup, glassShellGeo, mats.forearmShellGlass, {
    position: [0, -0.62, 0],
    isGlass: true,
    withEdges: true,
  });

  // Three sculpted matte-ceramic longitudinal stiffening slats hugging the forearm taper
  const slatGeo = registerGeo(
    new THREE.CylinderGeometry(0.135, 0.092, 0.56, 10, 1, false, -0.26, 0.52),
    0.12,
    0.34,
  );
  for (let s = 0; s < 3; s += 1) {
    addMesh(forearmRollGroup, slatGeo, mats.ceramicShell, {
      position: [0, -0.62, 0],
      rotation: [0, (s * Math.PI * 2) / 3, 0],
      withEdges: true,
    });
  }

  // Rotating distal flange + 8-bolt burnished bronze circle
  const distalFlangeGeo = registerGeo(new THREE.CylinderGeometry(0.096, 0.094, 0.044, 24), 0.34, 0.62, true);
  addMesh(forearmRollGroup, distalFlangeGeo, mats.carbonFrame, { position: [0, -0.92, 0], withEdges: true });
  const distalTrimGeo = registerGeo(new THREE.TorusGeometry(0.095, 0.008, 10, 28), 0.28, 0.48);
  addMesh(forearmRollGroup, distalTrimGeo, mats.bronzePin, {
    position: [0, -0.942, 0],
    rotation: [Math.PI * 0.5, 0, 0],
  });
  addBoltCircle(forearmRollGroup, 8, 0.076, -0.944, 'y', mats.bronzePin);

  const forearmAnchor = new THREE.Object3D();
  forearmAnchor.position.set(-0.12, -0.60, 0);
  forearmRollGroup.add(forearmAnchor);

  // =========================================================================
  // 6. WRIST 2-DOF GIMBAL & RADIAL MICRO-SERVO BAY
  // =========================================================================
  const wristBase = new THREE.Vector3(0, -0.96, 0);
  const wristPitchGroup = new THREE.Group();
  wristPitchGroup.position.copy(wristBase);
  forearmRollGroup.add(wristPitchGroup);
  explodeEntries.push({
    group: wristPitchGroup,
    base: wristBase.clone(),
    offset: new THREE.Vector3(0, -0.22, 0),
  });

  // 4 radially arranged miniature MG90D micro-servos inside proximal wrist drum
  const microServoGeo = registerGeo(new THREE.BoxGeometry(0.032, 0.068, 0.048), 0.16, 0.34);
  const pushrodGeo = registerGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8), 0.22, 0.42);
  for (let m = 0; m < 4; m += 1) {
    const ma = (m / 4) * Math.PI * 2 + Math.PI * 0.25;
    addMesh(forearmRollGroup, microServoGeo, mats.darkTitanium, {
      position: [Math.cos(ma) * 0.056, -0.84, Math.sin(ma) * 0.056],
      rotation: [0, -ma, 0],
      isInternal: true,
    });
    addMesh(forearmRollGroup, pushrodGeo, mats.chromeRod, {
      position: [Math.cos(ma) * 0.048, -0.92, Math.sin(ma) * 0.048],
      isInternal: true,
    });
  }

  const wristCupGeo = registerGeo(new THREE.CylinderGeometry(0.088, 0.078, 0.075, 22), 0.26, 0.48);
  addMesh(wristPitchGroup, wristCupGeo, mats.ceramicMatte, { position: [0, -0.04, 0], withEdges: true });
  const wristCuffGeo = registerGeo(new THREE.TorusGeometry(0.084, 0.008, 10, 26), 0.22, 0.40);
  addMesh(wristPitchGroup, wristCuffGeo, mats.carbonFrame, {
    position: [0, -0.012, 0],
    rotation: [Math.PI * 0.5, 0, 0],
  });
  const gimbalCrossGeo = registerGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.155, 14), 0.34, 0.58);
  addMesh(wristPitchGroup, gimbalCrossGeo, mats.machinedSteel, {
    position: [0, -0.09, 0],
    rotation: [0, 0, Math.PI * 0.5],
    isInternal: true,
  });

  const wristYawGroup = new THREE.Group();
  wristYawGroup.position.set(0, -0.09, 0);
  wristPitchGroup.add(wristYawGroup);
  addMesh(wristYawGroup, gimbalCrossGeo, mats.bronzePin, {
    rotation: [Math.PI * 0.5, 0, 0],
    isInternal: true,
  });
  const palmPlateGeo = registerGeo(new THREE.BoxGeometry(0.185, 0.032, 0.082), 0.24, 0.44);
  addMesh(wristYawGroup, palmPlateGeo, mats.darkTitanium, { position: [0, -0.045, 0], withEdges: true });

  // Machined optical encoder pucks seated on the wrist gimbal pitch and dorsal yaw trunnions
  const wristTrunnionCollarGeo = registerGeo(
    new THREE.CylinderGeometry(0.021, 0.022, 0.014, 16),
    0.28,
    0.50,
    true,
  );
  addMesh(wristPitchGroup, wristTrunnionCollarGeo, mats.darkTitanium, {
    position: [0.075, -0.09, 0],
    rotation: [0, 0, Math.PI * 0.5],
  });
  addOpticalEncoderPuck(
    wristPitchGroup,
    0.025,
    0.018,
    [0.087, -0.09, 0],
    [0, 0, -Math.PI * 0.5],
    0.26,
    0.50,
  );

  addMesh(wristYawGroup, wristTrunnionCollarGeo, mats.darkTitanium, {
    position: [0, 0, -0.076],
    rotation: [Math.PI * 0.5, 0, 0],
  });
  addOpticalEncoderPuck(
    wristYawGroup,
    0.022,
    0.016,
    [0, 0, -0.088],
    [-Math.PI * 0.5, 0, 0],
    0.24,
    0.46,
  );

  const wristAnchor = new THREE.Object3D();
  wristAnchor.position.set(0.09, -0.08, 0.02);
  wristPitchGroup.add(wristAnchor);

  // =========================================================================
  // 7. 15-DOF ANTHROPOMORPHIC 5-FINGER HAND + THUMB BEVEL GEAR + TSA TENDONS
  // =========================================================================
  const handBase = new THREE.Vector3(0, -0.062, 0);
  const handGroup = new THREE.Group();
  handGroup.position.copy(handBase);
  wristYawGroup.add(handGroup);
  explodeEntries.push({
    group: handGroup,
    base: handBase.clone(),
    offset: new THREE.Vector3(0, -0.24, 0),
  });

  const palmGeo = registerGeo(createPalmGeometry(), 0.10, 0.28);
  addMesh(handGroup, palmGeo, mats.ceramicShell, { withEdges: true });

  const palmCoreGeo = registerGeo(new THREE.BoxGeometry(0.175, 0.18, 0.056), 0.18, 0.36);
  addMesh(handGroup, palmCoreGeo, mats.darkTitanium, { position: [-0.005, -0.145, 0.008], isInternal: true });

  // Contoured volar micro-ridged dark elastomer palm grip pad
  const palmGripGeo = registerGeo(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.184, 0.186, 0.028), {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
    0.06,
    0.16,
  );
  palmGripGeo.center();
  addMesh(handGroup, palmGripGeo, mats.tactileGrip, { position: [-0.004, -0.156, 0.043] });

  const knuckleTrimGeo = registerGeo(new THREE.BoxGeometry(0.262, 0.024, 0.084), 0.20, 0.38);
  addMesh(handGroup, knuckleTrimGeo, mats.bronzePin, { position: [-0.002, -0.286, 0] });

  // Dedicated thumb CMC saddle opposition housing + visible induction bevel gear (0.405 MPa SolidWorks FEA study)
  const thumbSaddleYokeGeo = registerGeo(new THREE.BoxGeometry(0.052, 0.066, 0.058), 0.22, 0.42);
  addMesh(handGroup, thumbSaddleYokeGeo, mats.darkTitanium, {
    position: [-0.144, -0.158, 0.024],
    rotation: [0.18, 0.48, -0.45],
    withEdges: true,
  });
  const thumbSaddleCollarGeo = registerGeo(new THREE.TorusGeometry(0.032, 0.006, 8, 20), 0.24, 0.44);
  addMesh(handGroup, thumbSaddleCollarGeo, mats.bronzePin, {
    position: [-0.152, -0.168, 0.034],
    rotation: [0.28, 0.76, -0.72],
  });
  // Chamfered carbon/titanium thenar saddle brace anchoring the thumb CMC turret to the metacarpal palm
  const thenarCarbonGeo = registerGeo(
    createThenarSaddleBraceGeometry(0.056, 0.004, 0.005, 0),
    0.20,
    0.42,
  );
  addMesh(handGroup, thenarCarbonGeo, mats.carbonFrame, {
    position: [0, 0, 0.018],
    withEdges: true,
  });
  const thenarTiRibGeo = registerGeo(
    createThenarSaddleBraceGeometry(0.009, 0.0022, 0.0022, 0.010),
    0.24,
    0.46,
  );
  addMesh(handGroup, thenarTiRibGeo, mats.darkTitanium, {
    position: [0, 0, 0.051],
    withEdges: true,
  });
  const thenarDorsalTieGeo = registerGeo(
    createThenarSaddleBraceGeometry(0.011, 0.0022, 0.0022, 0.008),
    0.22,
    0.44,
  );
  addMesh(handGroup, thenarDorsalTieGeo, mats.darkTitanium, {
    position: [0, 0, -0.043],
    withEdges: true,
  });
  const thenarDatumGeo = registerGeo(new THREE.BoxGeometry(0.0055, 0.058, 0.005), 0.16, 0.30);
  addMesh(handGroup, thenarDatumGeo, mats.steelBlueAccent, {
    position: [-0.156, -0.154, 0.056],
    rotation: [0, 0, 0.07],
  });
  const thenarBoltGeo = registerGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.009, 6), 0.22, 0.42);
  thenarBoltGeo.rotateX(Math.PI * 0.5);
  const thenarPalmarBolts: ReadonlyArray<readonly [number, number]> = [
    [-0.120, -0.104],
    [-0.130, -0.162],
    [-0.122, -0.214],
  ];
  for (const [bx, by] of thenarPalmarBolts) {
    addMesh(handGroup, thenarBoltGeo, mats.bronzePin, { position: [bx, by, 0.057] });
  }
  const thenarDorsalBolts: ReadonlyArray<readonly [number, number]> = [
    [-0.120, -0.112],
    [-0.124, -0.208],
  ];
  for (const [bx, by] of thenarDorsalBolts) {
    addMesh(handGroup, thenarBoltGeo, mats.bronzePin, { position: [bx, by, -0.050] });
  }

  // Shared thumb CMC turret coordinate frame holding the crown bevel gear + orthogonal 14:10 bevel pinion
  const thumbCmcTurret = new THREE.Group();
  thumbCmcTurret.position.set(-0.142, -0.152, 0.030);
  thumbCmcTurret.rotation.z = Math.PI * 0.42;
  handGroup.add(thumbCmcTurret);

  const thumbGear = addBevelGear(thumbCmcTurret, 14, 0.040, 0.024, 0.022, 0.18, 0.42);

  const thumbPinionMount = new THREE.Group();
  thumbPinionMount.position.set(0.031, 0.029, 0);
  thumbPinionMount.rotation.z = Math.PI * 0.5;
  thumbCmcTurret.add(thumbPinionMount);

  const thumbCmcPinion = addBevelGear(thumbPinionMount, 10, 0.028, 0.016, 0.016, 0.20, 0.44);
  thumbCmcPinion.rotation.y = Math.PI / 10;

  const thumbPinionShaftGeo = registerGeo(
    new THREE.CylinderGeometry(0.0072, 0.0072, 0.036, 12),
    0.26,
    0.48,
  );
  addMesh(thumbPinionMount, thumbPinionShaftGeo, mats.chromeRod, {
    position: [0, -0.016, 0],
    isInternal: true,
  });
  const thumbPinionBearingGeo = registerGeo(
    new THREE.CylinderGeometry(0.014, 0.0155, 0.015, 16),
    0.24,
    0.46,
    true,
  );
  addMesh(thumbPinionMount, thumbPinionBearingGeo, mats.darkTitanium, {
    position: [0, -0.021, 0],
    withEdges: true,
  });
  const thumbPinionRingGeo = registerGeo(
    new THREE.TorusGeometry(0.0132, 0.003, 8, 18),
    0.26,
    0.48,
  );
  thumbPinionRingGeo.rotateX(Math.PI * 0.5);
  addMesh(thumbPinionMount, thumbPinionRingGeo, mats.bronzePin, { position: [0, -0.028, 0] });

  const buildFinger = (cfg: {
    basePos: [number, number, number];
    baseRot: [number, number, number];
    lengths: [number, number, number];
    radius: number;
    isThumb: boolean;
    lead: number;
  }): void => {
    const mount = new THREE.Group();
    mount.position.set(...cfg.basePos);
    mount.rotation.set(...cfg.baseRot);
    handGroup.add(mount);

    let mcpGearL: THREE.Group | undefined;
    let mcpGearR: THREE.Group | undefined;
    const mcpR = cfg.radius;
    const mcpGearBaseR = mcpR * 0.78;
    const mcpGearTopR = mcpR * 0.46;
    const mcpGearH = mcpR * 0.36;

    if (!cfg.isThumb) {
      const innerHalf = mcpR * 1.02;
      const wallThick = mcpR * 0.28;
      const spanHalf = innerHalf + wallThick;

      // Chamfered dark-titanium MCP knuckle bridge arch framing exposed 1:1 bevel gears
      const archGeo = registerGeo(
        createKnuckleArchGeometry(spanHalf, mcpR * 1.36, wallThick),
        0.26,
        0.50,
      );
      addMesh(mount, archGeo, mats.darkTitanium, {
        position: [0, mcpR * 0.06, -mcpR * 0.04],
        withEdges: true,
      });

      const bossGeo = registerGeo(
        new THREE.CylinderGeometry(mcpR * 0.52, mcpR * 0.58, wallThick * 1.18, 14),
        0.28,
        0.52,
        true,
      );
      bossGeo.rotateZ(Math.PI * 0.5);
      const shimGeo = registerGeo(
        new THREE.TorusGeometry(mcpR * 0.42, mcpR * 0.075, 8, 16),
        0.30,
        0.54,
      );
      shimGeo.rotateY(Math.PI * 0.5);
      const capBoltGeo = registerGeo(
        new THREE.CylinderGeometry(mcpR * 0.19, mcpR * 0.19, wallThick * 0.45, 6),
        0.26,
        0.48,
      );
      capBoltGeo.rotateZ(Math.PI * 0.5);

      for (const side of [-1, 1] as const) {
        addMesh(mount, bossGeo, mats.darkTitanium, {
          position: [side * (innerHalf + wallThick * 0.5), 0, 0],
        });
        addMesh(mount, shimGeo, mats.bronzePin, {
          position: [side * (innerHalf - mcpR * 0.04), 0, 0],
        });
        addMesh(mount, capBoltGeo, mats.machinedSteel, {
          position: [side * (spanHalf + wallThick * 0.16), 0, 0],
        });
      }

      const crossAxleGeo = registerGeo(
        new THREE.CylinderGeometry(mcpR * 0.24, mcpR * 0.24, spanHalf * 2.12, 12),
        0.34,
        0.60,
      );
      crossAxleGeo.rotateZ(Math.PI * 0.5);
      addMesh(mount, crossAxleGeo, mats.chromeRod, { isInternal: true });

      const gearOffsetX = innerHalf - mcpGearH * 0.62;
      mcpGearL = addBevelGear(mount, 12, mcpGearBaseR, mcpGearTopR, mcpGearH, 0.24, 0.48);
      mcpGearL.position.set(-gearOffsetX, 0, 0);
      mcpGearL.rotation.z = -Math.PI * 0.5;

      mcpGearR = addBevelGear(mount, 12, mcpGearBaseR, mcpGearTopR, mcpGearH, 0.24, 0.48);
      mcpGearR.position.set(gearOffsetX, 0, 0);
      mcpGearR.rotation.z = Math.PI * 0.5;
      mcpGearR.rotation.y = Math.PI / 12;
    }

    const makePhalanx = (
      parent: THREE.Group,
      len: number,
      r: number,
      isTip: boolean,
      stage: 0 | 1 | 2,
    ): { joint: THREE.Group; nextPivot: THREE.Group } => {
      const joint = new THREE.Group();
      parent.add(joint);

      const isMcpBay = !cfg.isThumb && stage === 0;
      const pinRadius = isMcpBay ? r * 0.38 : r * 0.88;
      const pinLength = isMcpBay ? r * 1.48 : r * 2.25;
      const pinGeo = registerGeo(new THREE.CylinderGeometry(pinRadius, pinRadius, pinLength, 14), 0.16, 0.34);
      addMesh(joint, pinGeo, mats.darkTitanium, { rotation: [0, 0, Math.PI * 0.5] });

      if (isMcpBay) {
        const mcpSpider = addBevelGear(
          joint,
          12,
          mcpGearBaseR * 0.86,
          mcpGearTopR * 0.86,
          mcpGearH * 0.88,
          0.26,
          0.50,
        );
        mcpSpider.position.set(0, -mcpGearBaseR * 0.68, 0);
      }

      const endFactor = isTip ? 0.68 : 0.82;
      const bodyStart = isMcpBay ? r * 0.62 : 0;
      const bodyLen = Math.max(len * 0.55, len - bodyStart);
      const bodyCenterY = -(bodyStart + bodyLen * 0.5);
      const bodyGeo = registerGeo(
        new THREE.CylinderGeometry(r * 0.88, r * endFactor, bodyLen, 14),
        0.08,
        0.22,
      );
      addMesh(joint, bodyGeo, mats.ceramicShell, { position: [0, bodyCenterY, 0], withEdges: !isTip });

      // Lateral titanium phalanx rail brackets flanking each joint segment
      const railGeo = registerGeo(new THREE.BoxGeometry(r * 0.24, bodyLen * 0.78, r * 0.62), 0.16, 0.34);
      addMesh(joint, railGeo, mats.darkTitanium, { position: [-r * 0.86, bodyCenterY, 0], withEdges: !isTip });
      addMesh(joint, railGeo, mats.darkTitanium, { position: [r * 0.86, bodyCenterY, 0], withEdges: !isTip });

      // Brushed-chrome dorsal extensor return strip with dark-titanium retaining clips
      const stripLen = isTip ? bodyLen * 0.58 : bodyLen * 0.80;
      const stripW = r * (isTip ? 0.36 : 0.44);
      const stripT = r * 0.12;
      const stripCenterY = isTip ? -(bodyStart + bodyLen * 0.36) : bodyCenterY;
      const fracY = Math.min(1, Math.max(0, (-stripCenterY - bodyStart) / bodyLen));
      const dorsalMidR = r * (0.88 + (endFactor - 0.88) * fracY);
      const dorsalTilt = Math.atan2(r * (0.88 - endFactor), bodyLen);

      const extensorStripGeo = registerGeo(new THREE.BoxGeometry(stripW, stripLen, stripT), 0.14, 0.30);
      addMesh(joint, extensorStripGeo, mats.chromeRod, {
        position: [0, stripCenterY, -(dorsalMidR + stripT * 0.32)],
        rotation: [-dorsalTilt, 0, 0],
      });

      const clipGeo = registerGeo(new THREE.BoxGeometry(stripW * 1.56, r * 0.20, stripT * 1.45), 0.18, 0.34);
      const clipOffsets = isTip ? [-stripLen * 0.22] : [-stripLen * 0.32, stripLen * 0.32];
      for (const dy of clipOffsets) {
        const cy = stripCenterY + dy;
        const cFrac = Math.min(1, Math.max(0, (-cy - bodyStart) / bodyLen));
        const cR = r * (0.88 + (endFactor - 0.88) * cFrac);
        addMesh(joint, clipGeo, mats.darkTitanium, {
          position: [0, cy, -(cR + stripT * 0.34)],
          rotation: [-dorsalTilt, 0, 0],
        });
      }

      if (stage > 0) {
        // Dorsal extensor return leaf spanning across PIP/DIP flexion hinge
        const bridgeLeafGeo = registerGeo(
          new THREE.BoxGeometry(r * 0.34, r * 0.46, r * 0.085),
          0.16,
          0.32,
        );
        addMesh(joint, bridgeLeafGeo, mats.chromeRod, {
          position: [0, 0, -r * 0.90],
        });

        // Grooved steel palmar tendon guide roller with chrome axle pin and retainer lugs
        const rollerGeo = registerGeo(
          createGroovedRollerGeometry(r * 0.45, r * 0.29, r * 0.90, 16),
          0.26,
          0.50,
          true,
        );
        addMesh(joint, rollerGeo, mats.machinedSteel, { position: [0, 0, r * 0.62] });

        const rollerAxleGeo = registerGeo(
          new THREE.CylinderGeometry(r * 0.13, r * 0.13, r * 1.24, 10),
          0.28,
          0.52,
        );
        rollerAxleGeo.rotateZ(Math.PI * 0.5);
        addMesh(joint, rollerAxleGeo, mats.chromeRod, { position: [0, 0, r * 0.62] });

        const lugGeo = registerGeo(new THREE.BoxGeometry(r * 0.14, r * 0.42, r * 0.50), 0.22, 0.42);
        addMesh(joint, lugGeo, mats.darkTitanium, { position: [-r * 0.54, 0, r * 0.42] });
        addMesh(joint, lugGeo, mats.darkTitanium, { position: [r * 0.54, 0, r * 0.42] });
      }

      // Volar micro-ridged dark tactile elastomer grip pad
      const padGeo = registerGeo(new THREE.BoxGeometry(r * 1.25, bodyLen * 0.72, r * 0.52), 0.06, 0.16);
      addMesh(joint, padGeo, mats.tactileGrip, { position: [0, bodyCenterY, r * 0.58] });

      // Internal TSA tendon filament (illuminates brightly in X-Ray mode)
      const tendonGeo = registerGeo(new THREE.CylinderGeometry(0.0038, 0.0038, len * 1.05, 6), 0.22, 0.42);
      addMesh(joint, tendonGeo, mats.tendonLine, { position: [0, -len * 0.5, r * 0.36], isInternal: true });

      if (isTip) {
        const tipGeo = registerGeo(new THREE.SphereGeometry(r * 0.70, 12, 10), 0.06, 0.14);
        addMesh(joint, tipGeo, mats.tactileGrip, { position: [0, -len, 0] });
      }

      const nextPivot = new THREE.Group();
      nextPivot.position.set(0, -len, 0);
      joint.add(nextPivot);
      return { joint, nextPivot };
    };

    const mcpSeg = makePhalanx(mount, cfg.lengths[0], cfg.radius, false, 0);
    const pipSeg = makePhalanx(mcpSeg.nextPivot, cfg.lengths[1], cfg.radius * 0.88, false, 1);
    const dipSeg = makePhalanx(pipSeg.nextPivot, cfg.lengths[2], cfg.radius * 0.78, true, 2);

    fingers.push({
      mcp: mcpSeg.joint,
      pip: pipSeg.joint,
      dip: dipSeg.joint,
      isThumb: cfg.isThumb,
      lead: cfg.lead,
      mcpGearL,
      mcpGearR,
    });
  };

  // Widened anatomical metacarpal spread + distinct thumb saddle opposition (5 × 3 = 15 DOF)
  buildFinger({ basePos: [-0.152, -0.168, 0.034], baseRot: [0.28, 0.76, -0.72], lengths: [0.092, 0.072, 0.058], radius: 0.025, isThumb: true, lead: 0.92 });
  buildFinger({ basePos: [-0.104, -0.296, 0.006], baseRot: [0.04, 0.04, -0.095], lengths: [0.104, 0.072, 0.056], radius: 0.021, isThumb: false, lead: 0.96 });
  buildFinger({ basePos: [-0.034, -0.304, 0.007], baseRot: [0.03, 0, -0.015], lengths: [0.116, 0.078, 0.058], radius: 0.022, isThumb: false, lead: 1.0 });
  buildFinger({ basePos: [0.036, -0.297, 0.004], baseRot: [0.04, -0.03, 0.065], lengths: [0.106, 0.074, 0.055], radius: 0.0205, isThumb: false, lead: 1.06 });
  buildFinger({ basePos: [0.104, -0.284, -0.002], baseRot: [0.06, -0.07, 0.145], lengths: [0.088, 0.060, 0.048], radius: 0.0185, isThumb: false, lead: 1.12 });

  const handAnchor = new THREE.Object3D();
  handAnchor.position.set(-0.11, -0.24, 0.03);
  handGroup.add(handAnchor);

  // Reusable scratch vectors for linear actuator clevis-to-clevis kinematics
  const tmpWorld = new THREE.Vector3();
  const tmpLowerLocal = new THREE.Vector3();
  const tmpUpperWorld = new THREE.Vector3();

  const updateLinearActuatorIK = (): void => {
    shoulderAxis3.updateMatrixWorld(true);
    lowerClevisMarker.getWorldPosition(tmpWorld);
    tmpLowerLocal.copy(tmpWorld);
    shoulderAxis3.worldToLocal(tmpLowerLocal);

    const dist = Math.max(upperClevisPos.distanceTo(tmpLowerLocal), 0.16);
    actuatorBarrel.position.copy(upperClevisPos);
    actuatorBarrel.lookAt(tmpWorld);

    actuatorRod.position.copy(tmpLowerLocal);
    tmpUpperWorld.copy(upperClevisPos).applyMatrix4(shoulderAxis3.matrixWorld);
    actuatorRod.lookAt(tmpUpperWorld);
    rodMesh.scale.set(1, 1, Math.min(dist * 0.88, 0.92));
  };

  const setMode = (mode: ViewportRenderMode): void => {
    for (const item of trackedMeshes) {
      if (mode === 'pbr') {
        item.mesh.material = item.pbrMaterial;
        item.mesh.visible = true;
      } else if (mode === 'xray') {
        item.mesh.material = item.isInternal ? mats.xrayInner : mats.xrayOuter;
        item.mesh.visible = true;
      } else {
        item.mesh.material = mats.feaMaterial;
        item.mesh.visible = !item.isGlass;
      }
    }
    const showEdges = mode === 'xray';
    for (const line of edgeLines) {
      line.visible = showEdges;
    }
  };

  const setPose = (joints: JointAngles): void => {
    const flex = THREE.MathUtils.degToRad(joints.shoulderFlexDeg);
    const abd = THREE.MathUtils.degToRad(joints.shoulderAbdDeg);
    const ax = THREE.MathUtils.degToRad(joints.shoulderAxialDeg);
    const elbow = THREE.MathUtils.degToRad(joints.elbowDeg);
    const roll = THREE.MathUtils.degToRad(joints.forearmRollDeg);
    const wPitch = THREE.MathUtils.degToRad(joints.wristPitchDeg);
    const wYaw = THREE.MathUtils.degToRad(joints.wristYawDeg);
    const grasp = THREE.MathUtils.clamp(joints.fingerGraspPct / 100, 0, 1);

    shoulderAxis1.rotation.x = -flex;
    shoulderAxis2.rotation.z = abd;
    shoulderAxis3.rotation.y = ax;
    elbowPivot.rotation.x = -elbow;
    forearmRollGroup.rotation.y = roll;
    wristPitchGroup.rotation.x = -wPitch;
    wristYawGroup.rotation.z = wYaw;

    // Coupled belt pulleys & differential shoulder bevel gear kinematics
    pulleyDrive.rotation.z = flex;
    pulleyDriven.rotation.z = flex;
    gearG1.rotation.y = abd + ax;
    gearG2.rotation.y = -abd + ax;
    gearG3.rotation.y = ax * 1.5;

    // 15-DOF anatomical finger flexion with natural opposing thumb cadence
    for (const f of fingers) {
      const g = Math.min(1, grasp * f.lead);
      if (f.isThumb) {
        f.mcp.rotation.x = -g * 0.85;
        f.mcp.rotation.z = g * 0.42;
        f.pip.rotation.x = -g * 0.92;
        f.dip.rotation.x = -g * 0.78;
        const thumbDriveAngle = g * 1.45;
        thumbGear.rotation.y = thumbDriveAngle;
        thumbCmcPinion.rotation.y = -thumbDriveAngle * (14 / 10) + Math.PI / 10;
      } else {
        const mcpFlex = g * 1.32;
        f.mcp.rotation.x = -mcpFlex;
        f.pip.rotation.x = -g * 1.48;
        f.dip.rotation.x = -g * 1.05;
        if (f.mcpGearL) f.mcpGearL.rotation.y = -mcpFlex;
        if (f.mcpGearR) f.mcpGearR.rotation.y = mcpFlex + Math.PI / 12;
      }
    }
    updateLinearActuatorIK();
  };

  const setExploded = (amount: number): void => {
    const t = THREE.MathUtils.clamp(amount, 0, 1);
    for (const entry of explodeEntries) {
      entry.group.position.copy(entry.base).addScaledVector(entry.offset, t);
    }
    updateLinearActuatorIK();
  };

  const setLoadScale = (scale: number): void => {
    const s = THREE.MathUtils.clamp(scale, 0.05, 1.0);
    mats.feaMaterial.uniforms.uLoadScale.value = s;
  };

  const setTime = (elapsedSec: number): void => {
    mats.xrayOuter.uniforms.uTime.value = elapsedSec;
    mats.xrayInner.uniforms.uTime.value = elapsedSec;
  };

  const dispose = (): void => {
    for (const g of geometries) {
      g.dispose();
    }
    mats.dispose();
  };

  updateLinearActuatorIK();

  return {
    root,
    anchors: {
      shoulder: shoulderAnchor,
      elbow: elbowAnchor,
      forearm: forearmAnchor,
      wrist: wristAnchor,
      hand: handAnchor,
    },
    setMode,
    setPose,
    setExploded,
    setLoadScale,
    setTime,
    dispose,
  };
}
