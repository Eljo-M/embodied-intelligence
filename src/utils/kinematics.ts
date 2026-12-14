/**
 * Kinematic pose contract, joint limits, and calibrated static torque telemetry
 * for the Embodied Intelligence 22-DOF humanoid robotic arm.
 *
 * Coordinate convention (right-handed, Y-up, gravity along (0, -1, 0)):
 * - Zero pose (`shoulderFlexDeg = 0`, `shoulderAbdDeg = 0`, `elbowDeg = 0`):
 *   arm hangs vertically downward along `(0, -1, 0)` with anterior flexion
 *   direction `(0, 0, +1)` and lateral abduction direction `(+1, 0, 0)`.
 * - Worst-case horizontal sizing reach (`shoulderFlexDeg = 90`,
 *   `shoulderAbdDeg = 0`, `elbowDeg = 0`, `withPayload = true`):
 *   both `upperVec` and `forearmVec` align with `(0, 0, +1)` and reproduce the
 *   exact verified `PROJECT_SPEC.json` values:
 *   - Shoulder static torque: 1.30 + 6.50 + 3.80 = 11.60 N·m
 *   - Shoulder 1.5× design torque: 17.40 N·m
 *   - Elbow static / 1.5× design torque: 4.80 N·m / 7.20 N·m
 *   - Elbow required actuator force at r⊥ = 0.025 m: 288 N
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  y: number;
  z: number;
}

export interface JointAngles {
  shoulderFlexDeg: number;
  shoulderAbdDeg: number;
  shoulderAxialDeg: number;
  elbowDeg: number;
  forearmRollDeg: number;
  wristPitchDeg: number;
  wristYawDeg: number;
  /** Coordinated percentage drive across all 5 articulated fingers (15 DOF). */
  fingerGraspPct: number;
}

export interface PosePreset {
  id: 'home' | 'reach' | 'grasp' | 'overhead';
  label: string;
  description: string;
  joints: JointAngles;
}

export interface KinematicTelemetry {
  upperVec: Vec3;
  forearmVec: Vec3;
  effectiveUpperFromVerticalDeg: number;
  effectiveForearmFromVerticalDeg: number;
  shoulderUpperArmNm: number;
  shoulderForearmHandNm: number;
  shoulderPayloadNm: number;
  shoulderStaticNm: number;
  shoulderDesignNm: number;
  elbowStaticNm: number;
  elbowDesignNm: number;
  /** Constant verified minimum design moment arm (0.025 m = 25 mm). */
  elbowMomentArmM: number;
  elbowActuatorForceN: number;
  /** Percentage of the verified 25.0 N·m force-limited elbow torque capacity. */
  elbowCapacityPct: number;
  /** Remaining torque margin against Axis 1 capacity (20.5 N·m). */
  shoulderMarginAxis1Nm: number;
  /** Remaining torque margin against Axes 2 & 3 differential capacity (24.6 N·m). */
  shoulderMarginDiffNm: number;
  /** Design load normalized to the verified 18.7 N·m bevel gear FEA study, clamped to [0, 1]. */
  normalizedStress: number;
  /**
   * Scaled linear-static preview of peak von Mises stress referenced to the
   * verified 20.09 MPa SolidWorks result at 18.7 N·m design torque.
   */
  estimatedBevelMpa: number;
  /**
   * Scaled linear-static preview of minimum Factor of Safety referenced to the
   * verified FOS of 2.986 at 18.7 N·m design torque (capped at 20 at near-zero load).
   */
  estimatedFos: number;
  withPayload: boolean;
  totalDof: number;
}

export interface LinearActuatorClevis {
  /** Upper-arm clevis pin position in meters relative to elbow pivot (schematic rig geometry). */
  upper: Point2D;
  /** Forearm clevis pin position in meters relative to elbow pivot (schematic rig geometry). */
  lower: Point2D;
  /** Instantaneous pin-to-pin Euclidean length in meters. */
  lengthM: number;
  /** Stroke extension ratio across 0° (100% extended) to 135° (0% retracted). */
  strokeExtensionPct: number;
  /** Actuator vector angle in the local sagittal plane (`atan2(dz, dy)`). */
  angleRad: number;
  /** Instantaneous schematic perpendicular lever arm in meters (guarded >= 0.01 m). */
  geometricMomentArmM: number;
  /** Verified minimum design moment arm from `PROJECT_SPEC.json` (0.025 m). */
  designMinMomentArmM: number;
}

// Verified static sizing constants from PROJECT_SPEC.json
const SAFETY_FACTOR = 1.5;
const SHOULDER_UPPER_ARM_MAX_NM = 1.3;
const SHOULDER_FOREARM_HAND_MAX_NM = 6.5;
const SHOULDER_PAYLOAD_MAX_NM = 3.8;
const SHOULDER_DISTAL_RATED_NM =
  SHOULDER_FOREARM_HAND_MAX_NM + SHOULDER_PAYLOAD_MAX_NM; // 10.30 N·m
const ELBOW_STATIC_RATED_NM = 4.8; // 1.7 kg moving mass & rated payload
const ELBOW_MIN_MOMENT_ARM_M = 0.025; // 25 mm verified minimum lever arm
const MIN_MOMENT_ARM_GUARD_M = 0.01;
const ELBOW_FORCE_LIMITED_CAPACITY_NM = 25.0;
const SHOULDER_AXIS1_CAPACITY_NM = 20.5;
const SHOULDER_DIFF_CAPACITY_NM = 24.6;
const SHOULDER_FEA_DESIGN_TORQUE_NM = 18.7;
const BEVEL_FEA_PEAK_MPA = 20.09;
const BEVEL_FEA_MIN_FOS = 2.986;
const TOTAL_DESIGNED_DOF = 22;

/**
 * Exact distal-to-total horizontal moment share derived solely from verified
 * static torque endpoints (4.80 / 10.30). Guarantees that when the upper arm
 * hangs vertically downward and the forearm is horizontal, shoulder static
 * torque matches elbow static torque in static equilibrium, and when fully
 * horizontal (`upperVec = forearmVec`), individual components recover 1.30,
 * 6.50, and 3.80 N·m exactly.
 */
const DISTAL_LEVER_SHARE = ELBOW_STATIC_RATED_NM / SHOULDER_DISTAL_RATED_NM;
const PROXIMAL_LEVER_SHARE = 1 - DISTAL_LEVER_SHARE;
const ELBOW_STATIC_UNLOADED_NM =
  SHOULDER_FOREARM_HAND_MAX_NM * DISTAL_LEVER_SHARE;

// Schematic sagittal clevis geometry for the 3D kinematic visualization rig
// (elbow hinge at origin; monotonically retracts across 0°–135° with r⊥ >= 0.025 m).
const CLEVIS_UPPER_Y_M = 0.175;
const CLEVIS_UPPER_Z_M = 0.0;
const CLEVIS_LOWER_RADIUS_M = 0.068;
const CLEVIS_LOWER_OFFSET_DEG = 30;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const JOINT_LIMITS = {
  shoulderFlexDeg: {
    min: -45,
    max: 120,
    step: 1,
    unit: '°',
    label: 'Shoulder Flexion',
  },
  shoulderAbdDeg: {
    min: 0,
    max: 90,
    step: 1,
    unit: '°',
    label: 'Shoulder Abduction',
  },
  shoulderAxialDeg: {
    min: -60,
    max: 60,
    step: 1,
    unit: '°',
    label: 'Shoulder Axial Rotation',
  },
  elbowDeg: {
    min: 0,
    max: 135,
    step: 1,
    unit: '°',
    label: 'Elbow Flexion',
  },
  forearmRollDeg: {
    min: -180,
    max: 180,
    step: 1,
    unit: '°',
    label: 'Forearm Axial Roll',
  },
  wristPitchDeg: {
    min: -60,
    max: 60,
    step: 1,
    unit: '°',
    label: 'Wrist Pitch',
  },
  wristYawDeg: {
    min: -35,
    max: 35,
    step: 1,
    unit: '°',
    label: 'Wrist Yaw',
  },
  fingerGraspPct: {
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    label: 'Finger Grasp (15 DOF)',
  },
} as const;

export const DEFAULT_JOINTS: JointAngles = {
  shoulderFlexDeg: 18,
  shoulderAbdDeg: 8,
  shoulderAxialDeg: 0,
  elbowDeg: 32,
  forearmRollDeg: 0,
  wristPitchDeg: 0,
  wristYawDeg: 0,
  fingerGraspPct: 15,
};

export const POSE_PRESETS: readonly PosePreset[] = [
  {
    id: 'home',
    label: 'Home',
    description: 'Neutral resting posture with relaxed articulated fingers.',
    joints: { ...DEFAULT_JOINTS },
  },
  {
    id: 'reach',
    label: 'Reach Forward',
    description:
      'Worst-case horizontal extension calibrated to static torque sizing.',
    joints: {
      shoulderFlexDeg: 90,
      shoulderAbdDeg: 0,
      shoulderAxialDeg: 0,
      elbowDeg: 0,
      forearmRollDeg: 0,
      wristPitchDeg: 0,
      wristYawDeg: 0,
      fingerGraspPct: 0,
    },
  },
  {
    id: 'grasp',
    label: 'Precision Grasp',
    description: 'Mid-workspace reaching stance with coordinated finger flexion.',
    joints: {
      shoulderFlexDeg: 45,
      shoulderAbdDeg: 12,
      shoulderAxialDeg: -10,
      elbowDeg: 78,
      forearmRollDeg: 35,
      wristPitchDeg: -12,
      wristYawDeg: 8,
      fingerGraspPct: 82,
    },
  },
  {
    id: 'overhead',
    label: 'Overhead Lift',
    description: 'Elevated flexion pose illustrating differential shoulder range.',
    joints: {
      shoulderFlexDeg: 118,
      shoulderAbdDeg: 22,
      shoulderAxialDeg: 15,
      elbowDeg: 24,
      forearmRollDeg: -20,
      wristPitchDeg: 10,
      wristYawDeg: 0,
      fingerGraspPct: 45,
    },
  },
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function snapTrigZero(value: number): number {
  return Math.abs(value) < 1e-12 ? 0 : value;
}

function clevisLengthRaw(elbowDeg: number): number {
  const alphaRad = (CLEVIS_LOWER_OFFSET_DEG + elbowDeg) * DEG_TO_RAD;
  const lowerY = -CLEVIS_LOWER_RADIUS_M * Math.cos(alphaRad);
  const lowerZ = CLEVIS_LOWER_RADIUS_M * Math.sin(alphaRad);
  return Math.hypot(lowerZ - CLEVIS_UPPER_Z_M, lowerY - CLEVIS_UPPER_Y_M);
}

const CLEVIS_LEN_EXTENDED_M = clevisLengthRaw(JOINT_LIMITS.elbowDeg.min);
const CLEVIS_LEN_RETRACTED_M = clevisLengthRaw(JOINT_LIMITS.elbowDeg.max);

/**
 * Computes static joint torques, required linear elbow actuator force, drive
 * margins, and linear-static scaled bevel gear FEA preview metrics for a pose.
 */
export function computeTelemetry(
  joints: JointAngles,
  withPayload: boolean
): KinematicTelemetry {
  const flexRad =
    clamp(
      joints.shoulderFlexDeg,
      JOINT_LIMITS.shoulderFlexDeg.min,
      JOINT_LIMITS.shoulderFlexDeg.max
    ) * DEG_TO_RAD;
  const abdRad =
    clamp(
      joints.shoulderAbdDeg,
      JOINT_LIMITS.shoulderAbdDeg.min,
      JOINT_LIMITS.shoulderAbdDeg.max
    ) * DEG_TO_RAD;
  const axialRad =
    clamp(
      joints.shoulderAxialDeg,
      JOINT_LIMITS.shoulderAxialDeg.min,
      JOINT_LIMITS.shoulderAxialDeg.max
    ) * DEG_TO_RAD;
  const elbowRad =
    clamp(
      joints.elbowDeg,
      JOINT_LIMITS.elbowDeg.min,
      JOINT_LIMITS.elbowDeg.max
    ) * DEG_TO_RAD;

  const cf = snapTrigZero(Math.cos(flexRad));
  const sf = snapTrigZero(Math.sin(flexRad));
  const ca = snapTrigZero(Math.cos(abdRad));
  const sa = snapTrigZero(Math.sin(abdRad));
  const cr = snapTrigZero(Math.cos(axialRad));
  const sr = snapTrigZero(Math.sin(axialRad));
  const ce = snapTrigZero(Math.cos(elbowRad));
  const se = snapTrigZero(Math.sin(elbowRad));

  // Step 1: Flexion swings hanging upper arm (0, -1, 0) toward forward (0, 0, +1).
  const u1y = -cf;
  const u1z = sf;
  const f1y = sf;
  const f1z = cf;

  // Step 2: Abduction rotates upper arm around f1 toward lateral axis (+1, 0, 0).
  const upperVec: Vec3 = {
    x: snapTrigZero(sa),
    y: snapTrigZero(u1y * ca),
    z: snapTrigZero(u1z * ca),
  };

  const r2x = ca;
  const r2y = -u1y * sa;
  const r2z = -u1z * sa;

  // Step 3: Axial humeral rotation spins flexion reference axis around upperVec.
  const f3x = r2x * sr;
  const f3y = f1y * cr + r2y * sr;
  const f3z = f1z * cr + r2z * sr;

  // Step 4: Elbow flexion rotates forearm from upperVec toward f3.
  const forearmVec: Vec3 = {
    x: snapTrigZero(upperVec.x * ce + f3x * se),
    y: snapTrigZero(upperVec.y * ce + f3y * se),
    z: snapTrigZero(upperVec.z * ce + f3z * se),
  };

  // Horizontal gravity moment-arm components under g = (0, -1, 0): r x g = (r.z, 0, -r.x)
  const upperHorizX = upperVec.z;
  const upperHorizZ = -upperVec.x;

  const distalLeverX =
    PROXIMAL_LEVER_SHARE * upperVec.x + DISTAL_LEVER_SHARE * forearmVec.x;
  const distalLeverZ =
    PROXIMAL_LEVER_SHARE * upperVec.z + DISTAL_LEVER_SHARE * forearmVec.z;
  const distalHorizX = distalLeverZ;
  const distalHorizZ = -distalLeverX;

  const activePayloadMaxNm = withPayload ? SHOULDER_PAYLOAD_MAX_NM : 0;

  const tauUpperX = SHOULDER_UPPER_ARM_MAX_NM * upperHorizX;
  const tauUpperZ = SHOULDER_UPPER_ARM_MAX_NM * upperHorizZ;
  const tauForearmX = SHOULDER_FOREARM_HAND_MAX_NM * distalHorizX;
  const tauForearmZ = SHOULDER_FOREARM_HAND_MAX_NM * distalHorizZ;
  const tauPayloadX = activePayloadMaxNm * distalHorizX;
  const tauPayloadZ = activePayloadMaxNm * distalHorizZ;

  const shoulderUpperArmNm = roundTo(Math.hypot(tauUpperX, tauUpperZ), 6);
  const shoulderForearmHandNm = roundTo(
    Math.hypot(tauForearmX, tauForearmZ),
    6
  );
  const shoulderPayloadNm = roundTo(Math.hypot(tauPayloadX, tauPayloadZ), 6);

  const shoulderStaticNm = roundTo(
    Math.hypot(
      tauUpperX + tauForearmX + tauPayloadX,
      tauUpperZ + tauForearmZ + tauPayloadZ
    ),
    6
  );
  const shoulderDesignNm = roundTo(shoulderStaticNm * SAFETY_FACTOR, 6);

  // Angle from downward vertical (0, -1, 0); |sin(angle)| equals horizontal projection magnitude
  const sinForearmFromVertical = clamp(
    Math.hypot(forearmVec.x, forearmVec.z),
    0,
    1
  );
  const effectiveUpperFromVerticalDeg = roundTo(
    Math.acos(clamp(-upperVec.y, -1, 1)) * RAD_TO_DEG,
    2
  );
  const effectiveForearmFromVerticalDeg = roundTo(
    Math.acos(clamp(-forearmVec.y, -1, 1)) * RAD_TO_DEG,
    2
  );

  const elbowBaseStaticNm = withPayload
    ? ELBOW_STATIC_RATED_NM
    : ELBOW_STATIC_UNLOADED_NM;
  const elbowStaticNm = roundTo(elbowBaseStaticNm * sinForearmFromVertical, 6);
  const elbowDesignNm = roundTo(elbowStaticNm * SAFETY_FACTOR, 6);

  const rPerp = ELBOW_MIN_MOMENT_ARM_M;
  const elbowMomentArmM = Math.max(rPerp, MIN_MOMENT_ARM_GUARD_M);
  const elbowActuatorForceN = roundTo(elbowDesignNm / elbowMomentArmM, 6);
  const elbowCapacityPct = roundTo(
    (elbowDesignNm / ELBOW_FORCE_LIMITED_CAPACITY_NM) * 100,
    6
  );

  const shoulderMarginAxis1Nm = roundTo(
    SHOULDER_AXIS1_CAPACITY_NM - shoulderDesignNm,
    6
  );
  const shoulderMarginDiffNm = roundTo(
    SHOULDER_DIFF_CAPACITY_NM - shoulderDesignNm,
    6
  );

  const normalizedStress = Math.min(
    1,
    shoulderDesignNm / SHOULDER_FEA_DESIGN_TORQUE_NM
  );
  // Linear static preview scaled from verified 20.09 MPa peak at 18.7 N·m design torque
  const estimatedBevelMpa = normalizedStress * BEVEL_FEA_PEAK_MPA;
  // Inverse linear static preview scaled from verified FOS 2.986 at 18.7 N·m
  const estimatedFos =
    normalizedStress > 0.05
      ? Math.min(20, BEVEL_FEA_MIN_FOS / normalizedStress)
      : 20;

  return {
    upperVec,
    forearmVec,
    effectiveUpperFromVerticalDeg,
    effectiveForearmFromVerticalDeg,
    shoulderUpperArmNm,
    shoulderForearmHandNm,
    shoulderPayloadNm,
    shoulderStaticNm,
    shoulderDesignNm,
    elbowStaticNm,
    elbowDesignNm,
    elbowMomentArmM,
    elbowActuatorForceN,
    elbowCapacityPct,
    shoulderMarginAxis1Nm,
    shoulderMarginDiffNm,
    normalizedStress,
    estimatedBevelMpa,
    estimatedFos,
    withPayload,
    totalDof: TOTAL_DESIGNED_DOF,
  };
}

/**
 * Solves local sagittal-plane upper and lower clevis pin positions, pin-to-pin
 * length, and extension ratio for the elbow 12 V linear actuator assembly.
 */
export function computeLinearActuatorClevis(
  elbowDeg: number
): LinearActuatorClevis {
  const clampedDeg = clamp(
    elbowDeg,
    JOINT_LIMITS.elbowDeg.min,
    JOINT_LIMITS.elbowDeg.max
  );
  const alphaRad = (CLEVIS_LOWER_OFFSET_DEG + clampedDeg) * DEG_TO_RAD;

  const upper: Point2D = {
    y: CLEVIS_UPPER_Y_M,
    z: CLEVIS_UPPER_Z_M,
  };
  const lower: Point2D = {
    y: roundTo(-CLEVIS_LOWER_RADIUS_M * Math.cos(alphaRad), 6),
    z: roundTo(CLEVIS_LOWER_RADIUS_M * Math.sin(alphaRad), 6),
  };

  const dy = lower.y - upper.y;
  const dz = lower.z - upper.z;
  const lengthM = Math.hypot(dz, dy);
  const strokeSpan = Math.max(
    CLEVIS_LEN_EXTENDED_M - CLEVIS_LEN_RETRACTED_M,
    1e-6
  );
  const strokeExtensionPct = roundTo(
    clamp(((lengthM - CLEVIS_LEN_RETRACTED_M) / strokeSpan) * 100, 0, 100),
    2
  );
  const angleRad = Math.atan2(dz, dy);

  // Perpendicular distance from elbow pivot (0, 0) to line segment upper -> lower
  const crossMag = Math.abs(upper.y * lower.z - upper.z * lower.y);
  const rawPerp = lengthM > 1e-6 ? crossMag / lengthM : ELBOW_MIN_MOMENT_ARM_M;
  const geometricMomentArmM = roundTo(
    Math.max(rawPerp, MIN_MOMENT_ARM_GUARD_M),
    6
  );

  return {
    upper,
    lower,
    lengthM: roundTo(lengthM, 6),
    strokeExtensionPct,
    angleRad,
    geometricMomentArmM,
    designMinMomentArmM: ELBOW_MIN_MOMENT_ARM_M,
  };
}
