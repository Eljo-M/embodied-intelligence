/**
 * Single source of truth for the Embodied Intelligence 22-DOF humanoid arm site.
 *
 * Asset & content maintenance guide (no component edits required):
 * 1. Swapping CAD / FEA renders:
 *    Place updated raster plates in `public/assets/cad/` (or replace
 *    `public/assets/hero-arm-studio.jpg` for the hero) and update the matching
 *    relative `./assets/...` path below. Set `blendMultiply: true` only for
 *    light-background CAD plates composited onto the recessed drafting surface;
 *    keep `false` for dark renders, full reference slides, and color FEA plots.
 * 2. Loading SolidWorks `.glb` 3D exports:
 *    Export an assembly from SolidWorks / Blender to binary glTF (`.glb`), drop
 *    it into `public/models/` (for example `public/models/full-arm.glb`), and
 *    set `PROJECT_DATA.cadViewer.modelUrl = './models/full-arm.glb'` (or set
 *    `modelUrl` on an individual entry inside `PROJECT_DATA.subsystems`). Leave
 *    as `undefined` to render the interactive procedural 22-DOF kinematic rig.
 * 3. Tracking Spring 2027 fabrication & bench validation:
 *    Update `PROJECT_DATA.engineeringValidation.stages` and `bom` as fabrication
 *    and experimental bench-test instrumentation milestones advance.
 * 4. Updating the team roster:
 *    Edit `TEAM_MEMBERS` below (re-exported via `PROJECT_DATA.team.members`),
 *    rendered in names-only architectural typography led by index 0 (Elsa Cobaj).
 */

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export interface HeroStat {
  value: string;
  label: string;
}

export interface CadAsset {
  id: string;
  src: string;
  label: string;
  plateCode: string;
  caption: string;
  sourceSlide?: number;
  blendMultiply?: boolean;
}

export interface SubsystemSpec {
  label: string;
  value: string;
}

export interface Subsystem {
  id: string;
  index: string;
  title: string;
  dof: number;
  status:
    | 'DEVELOPMENT PREVIEW'
    | 'ACTIVE DEVELOPMENT'
    | 'PROTOTYPE IN DEVELOPMENT'
    | 'VALIDATION PENDING';
  summary: string;
  highlights: string[];
  specs: SubsystemSpec[];
  assets: CadAsset[];
  /** Optional relative path to a `.glb` assembly in `public/models/`. */
  modelUrl?: string;
  /** Optional relative path to a subsystem clip in `public/media/`. */
  videoUrl?: string;
}

export interface FeaComparisonStudy {
  id: string;
  tabLabel: string;
  component: string;
  metricBadge: string;
  beforeAsset: CadAsset;
  afterAsset: CadAsset;
  metrics: SubsystemSpec[];
  note?: string;
}

export interface ProcessStage {
  index: string;
  title: string;
  status: string;
  detail: string;
}

export interface ReplaceableSlot {
  id: string;
  code: string;
  status: 'PROTOTYPE IN DEVELOPMENT' | 'VALIDATION PENDING';
  title: string;
  caption: string;
  /** Drop media in `public/media/` and set `./media/<filename>` to fill slot. */
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
}

export interface RoadmapPhase {
  phase: string;
  title: string;
  timeframe: string;
  status: 'Completed' | 'Active Development' | 'Upcoming' | 'Planned';
  detail: string;
}

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  subsystem: string;
  /** Full profile URL (`https://www.linkedin.com/in/...`) or `null` until added. */
  linkedin: string | null;
  /** Relative path (e.g. `./assets/team/<file>.jpg`) or `null` for monogram plate. */
  photo: string | null;
}

export interface PipelineStep {
  step: string;
  label: string;
  detail: string;
  status: string;
  interfaceNote: string;
}

export interface PurposeObjective {
  index: string;
  title: string;
  description: string;
}

export interface ApplicationItem {
  index: string;
  title: string;
  detail: string;
}

export interface BomSummary {
  budgetLimitUsd: number;
  estimatedTotalUsd: number;
  remainingUsd: number;
  allocatedPct: number;
}

export interface FacultyAdvisor {
  label: string;
  name: string;
  affiliation: string;
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'elsa-cobaj',
    name: 'Elsa Cobaj',
    initials: 'EC',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
  {
    id: 'alisher-yokubjonov',
    name: 'Alisher Yokubjonov',
    initials: 'AY',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
  {
    id: 'kyle-lewis',
    name: 'Kyle Lewis',
    initials: 'KL',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
  {
    id: 'steven-dahie',
    name: 'Steven Dahie',
    initials: 'SD',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
  {
    id: 'amina-khelifi',
    name: 'Amina Khelifi',
    initials: 'AK',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
  {
    id: 'harris-ismail',
    name: 'Harris Ismail',
    initials: 'HI',
    role: 'Mechanical Engineering',
    subsystem: '',
    linkedin: null,
    photo: null,
  },
];

export const PROJECT_DATA = {
  brand: {
    name: 'Embodied Intelligence',
    wordmark: 'Embodied Intelligence',
    tagline:
      'An AI-powered humanoid arm designed with 22 degrees of freedom to achieve human-like dexterity, intelligent motion, and adaptive manipulation.',
    status: 'ACTIVE DEVELOPMENT / 2026-2027',
    institution: {
      university: 'The City College of New York',
      school: 'Grove School of Engineering',
      department: 'Mechanical Engineering',
      program: 'Senior Design 2026-2027',
      location: 'New York, NY',
    },
  },

  nav: [
    { id: 'purpose', label: 'Overview', href: '#purpose' },
    { id: 'technology', label: 'Technology', href: '#technology' },
    { id: 'roadmap', label: 'Development', href: '#roadmap' },
    { id: 'team', label: 'Team', href: '#team' },
  ] satisfies NavItem[] as NavItem[],

  hero: {
    status: 'ACTIVE DEVELOPMENT / 2026-2027',
    headline: 'Embodied Intelligence',
    tagline:
      'An AI-powered humanoid arm designed with 22 degrees of freedom to achieve human-like dexterity, intelligent motion, and adaptive manipulation.',
    /** Swap hero visual by replacing `public/assets/hero-arm-studio.jpg`. */
    image: './assets/hero-arm-studio.jpg',
    imageAlt:
      'Dark-studio render of the Embodied Intelligence 22-DOF humanoid robotic arm',
    imageCaption:
      'Primary dark-studio humanoid robotic arm render for hero showcase',
    markers: [
      { label: 'SHOULDER', value: '3 DOF' },
      { label: 'ELBOW', value: '1 DOF' },
      { label: 'WRIST', value: '3 DOF' },
      { label: 'HAND', value: '15 DOF' },
    ],
    stats: [
      { value: '22', label: 'Designed Degrees of Freedom' },
      { value: '5', label: 'Articulated Fingers' },
      { value: '4', label: 'Mechanical Subsystems' },
      { value: 'AI', label: 'Intelligent Control' },
    ] satisfies HeroStat[] as HeroStat[],
  },

  purpose: {
    eyebrow: '01 / PURPOSE',
    headline: 'Engineering human-like movement.',
    summary:
      'Recreating the versatility and mechanical complexity of the human arm by maximizing degrees of freedom while uniting practical low-cost fabrication, structural rigor, and intelligent control.',
    objectives: [
      {
        index: '01',
        title: 'Human-like dexterity',
        description:
          'Anthropomorphic kinematics spanning 22 designed degrees of freedom from shoulder differential to five articulated fingers.',
      },
      {
        index: '02',
        title: 'Mechanical innovation',
        description:
          'Proximal mass placement, twisted-string actuation, linear elbow drive, and differential bevel transmission within an accessible $400 prototype budget.',
      },
      {
        index: '03',
        title: 'Intelligent manipulation',
        description:
          'Modular mechatronic architecture engineered for closed-loop sensing and planned AI-driven motion control.',
      },
    ] satisfies PurposeObjective[] as PurposeObjective[],
  },

  technology: {
    eyebrow: '02 / TECHNOLOGY',
    headline: 'Designed to move like us.',
    summary:
      'Four integrated mechanical subsystems distribute 22 designed degrees of freedom from a 3-DOF differential bevel shoulder down to five twisted-string-actuated fingers.',
    totalDof: 22,
    dofBreakdown: '15 + 3 + 1 + 3 = 22 DOF',
  },

  /**
   * Interactive 3D CAD viewport configuration.
   * Drop a SolidWorks `.glb` export into `public/models/` and set `modelUrl`
   * (e.g. `'./models/full-arm-assembly.glb'`) to replace the procedural rig.
   */
  cadViewer: {
    modelUrl: undefined as string | undefined,
    defaultMode: 'pbr' as const,
    statusBadge: 'MODEL SLOT: PROCEDURAL RIG · READY FOR .GLB',
    overviewPlates: [
      {
        id: 'full-arm-iso',
        src: './assets/cad/01-full-arm-assembly-iso.png',
        label: 'Isometric Assembly',
        plateCode: 'FIG 00.A',
        caption: 'Full humanoid arm SolidWorks CAD assembly, isometric view',
        sourceSlide: 9,
        blendMultiply: true,
      },
      {
        id: 'full-arm-extended',
        src: './assets/cad/02-full-arm-assembly-extended.png',
        label: 'Extended Profile',
        plateCode: 'FIG 00.B',
        caption: 'Full humanoid arm SolidWorks CAD assembly, extended profile',
        sourceSlide: 10,
        blendMultiply: true,
      },
    ] satisfies CadAsset[] as CadAsset[],
  },

  subsystems: [
    {
      id: 'hand-and-fingers',
      index: '01',
      title: 'Hand & Fingers',
      dof: 15,
      status: 'DEVELOPMENT PREVIEW',
      summary:
        'Five anthropomorphic fingers with 3 designed degrees of freedom per finger, compact pivot geometry, spring return, and Twisted-String Actuation (TSA) to convert rotary micro-servo motion into compact linear tendon displacement.',
      highlights: [
        '15 designed degrees of freedom (3 DOF per finger)',
        'Five anthropomorphic articulated fingers',
        'Twisted-String Actuation (TSA) and bevel knuckle rotation',
        'Low moving mass with tendon force routing',
      ],
      specs: [
        { label: 'Degrees of Freedom', value: '15 DOF (3 per finger)' },
        { label: 'Actuator', value: 'MG90D micro servo (0.216–0.219 N·m assumed)' },
        { label: 'Gear Ratio / Pitch Diameter', value: '1:1 / 16.8 mm' },
        { label: 'Tangential Gear Force', value: '25.68 N (calculated)' },
        { label: 'Joint Range Target', value: '90°' },
        { label: 'Thumb Gear FEA Peak Stress', value: '0.405 MPa (von Mises)' },
      ],
      assets: [
        {
          id: 'hand-cad-assembly',
          src: './assets/cad/03-hand-and-fingers-cad.png',
          label: 'Hand Assembly',
          plateCode: 'FIG 01.A',
          caption: 'Anthropomorphic 5-finger hand CAD assembly with joint pivots',
          sourceSlide: 11,
          blendMultiply: true,
        },
        {
          id: 'hand-tsa-routing',
          src: './assets/cad/04-hand-tsa-tendon-routing.png',
          label: 'TSA Tendon Routing',
          plateCode: 'FIG 01.B',
          caption:
            'Twisted-String Actuation (TSA) internal tendon routing through fingers',
          sourceSlide: 12,
          blendMultiply: true,
        },
        {
          id: 'hand-knuckle-mechanism',
          src: './assets/cad/05-hand-knuckle-mechanism.png',
          label: 'Knuckle Packaging',
          plateCode: 'FIG 01.C',
          caption: 'Internal knuckle servo and bevel-gear packaging inside palm',
          sourceSlide: 14,
          blendMultiply: true,
        },
        {
          id: 'hand-knuckle-bevel-closeup',
          src: './assets/cad/06-hand-knuckle-bevel-closeup.png',
          label: 'Bevel Close-Up',
          plateCode: 'FIG 01.D',
          caption: 'Close-up of knuckle bevel gear rotation mechanism',
          sourceSlide: 14,
          blendMultiply: false,
        },
      ],
      // modelUrl: './models/<subsystem>.glb',
      // videoUrl: './media/<subsystem>.mp4',
    },
    {
      id: 'wrist-and-forearm',
      index: '02',
      title: 'Wrist & Forearm',
      dof: 3,
      status: 'DEVELOPMENT PREVIEW',
      summary:
        'Three orientation degrees of freedom combining pitch and yaw at the wrist with ±180° axial roll relocated proximally toward the elbow, freeing wrist packaging volume and preserving internal tendon-routing clearance.',
      highlights: [
        '3 degrees of freedom (pitch, yaw, axial forearm roll)',
        'Proximal stationary roll actuator housed at elbow',
        'Coupled rotation of forearm shell, wrist, and hand',
        'Modular mounting flange connecting hand and wrist',
      ],
      specs: [
        { label: 'Degrees of Freedom', value: '3 DOF (Pitch, Yaw, Axial Roll)' },
        { label: 'Target Axial Rotation', value: '±180°' },
        {
          label: 'Roll Actuator Placement',
          value: 'Proximal stationary housing near elbow',
        },
        {
          label: 'Transmission Path',
          value: 'Coupling → Drive shaft → Rotating flange',
        },
        {
          label: 'Bearing Support',
          value: 'Dedicated bearing interface supporting rotating shell',
        },
      ],
      assets: [
        {
          id: 'wrist-assembly-cad',
          src: './assets/cad/08-wrist-assembly-cad.png',
          label: 'Wrist Flange',
          plateCode: 'FIG 02.A',
          caption: 'Wrist pitch/yaw mounting flange and housing CAD assembly',
          sourceSlide: 16,
          blendMultiply: true,
        },
        {
          id: 'forearm-proximal-roll-cad',
          src: './assets/cad/11-forearm-proximal-roll-cad.png',
          label: 'Proximal Roll Shell',
          plateCode: 'FIG 02.B',
          caption:
            'Redesigned rotating forearm shell with proximal elbow-mounted roll actuator (±180°)',
          sourceSlide: 18,
          blendMultiply: true,
        },
        {
          id: 'wrist-internal-servos-side',
          src: './assets/cad/09-wrist-internal-servos-side.png',
          label: 'Internal Servos (Side)',
          plateCode: 'FIG 02.C',
          caption: 'Wrist internal actuation linkage and servo layout, side view',
          sourceSlide: 17,
          blendMultiply: true,
        },
        {
          id: 'wrist-internal-servos-top',
          src: './assets/cad/10-wrist-internal-servos-top.png',
          label: 'Internal Servos (Axial)',
          plateCode: 'FIG 02.D',
          caption: 'Wrist internal radial actuator packaging, axial view',
          sourceSlide: 17,
          blendMultiply: true,
        },
      ],
      // modelUrl: './models/<subsystem>.glb',
      // videoUrl: './media/<subsystem>.mp4',
    },
    {
      id: 'elbow',
      index: '03',
      title: 'Elbow',
      dof: 1,
      status: 'DEVELOPMENT PREVIEW',
      summary:
        'Single-axis flexion and extension driven by a 12 V linear actuator mounted between upper-arm and forearm clevis pins, providing a clean load path and high force-limited torque.',
      highlights: [
        '1 degree of freedom (controlled flexion and extension)',
        '12 V linear actuator with upper and lower clevis pivots',
        'Simple structural load path with geometric moment-arm sizing',
        'Force-limited capacity of 25 N·m at 25 mm lever arm',
      ],
      specs: [
        { label: 'Degrees of Freedom', value: '1 DOF (Flexion / Extension)' },
        { label: 'Actuator', value: '12 V Linear Actuator' },
        { label: 'Expected Moving Mass', value: '1.7 kg' },
        {
          label: 'Max Static / Design Torque (1.5×)',
          value: '4.8 N·m / 7.20 N·m',
        },
        { label: 'Minimum Moment Arm', value: '0.025 m (25 mm)' },
        { label: 'Required Actuator Force', value: '288 N (F = M / r⊥)' },
        {
          label: 'Force-Limited Torque',
          value: '25 N·m (~3.2 kg theoretical payload limit)',
        },
      ],
      assets: [
        {
          id: 'elbow-linear-actuator-fbd',
          src: './assets/cad/14-elbow-linear-actuator-fbd.png',
          label: 'Linear Actuator FBD',
          plateCode: 'FIG 03.A',
          caption:
            'Elbow linear actuator sizing diagram (7.20 N·m moment, 0.025 m moment arm, 288 N force)',
          sourceSlide: 21,
          blendMultiply: true,
        },
        {
          id: 'elbow-shoulder-iso-crop',
          src: './assets/cad/13b-elbow-shoulder-iso-crop.jpg',
          label: 'Isometric Crop',
          plateCode: 'FIG 03.B',
          caption:
            'Isolated upper-arm, linear actuator, and elbow clevis CAD assembly crop',
          sourceSlide: 20,
          blendMultiply: true,
        },
        {
          id: 'elbow-shoulder-labeled-cad',
          src: './assets/cad/13-elbow-shoulder-labeled-cad.jpg',
          label: 'Labeled Reference',
          plateCode: 'FIG 03.C',
          caption:
            'Upper arm, linear actuator, elbow pivot, and shoulder bevel gear callout diagram',
          sourceSlide: 20,
          blendMultiply: false,
        },
      ],
      // modelUrl: './models/<subsystem>.glb',
      // videoUrl: './media/<subsystem>.mp4',
    },
    {
      id: 'shoulder',
      index: '04',
      title: 'Shoulder',
      dof: 3,
      status: 'DEVELOPMENT PREVIEW',
      summary:
        'Three-axis load-bearing shoulder pairing an independent planetary/belt drive on Axis 1 with a dual-motor differential bevel gear transmission on Axes 2 and 3, built around NEMA 23 steppers and mostly FDM-printed PETG/Nylon hardware.',
      highlights: [
        '3 degrees of freedom (Flexion +120°/−45°, Abduction 0°–90°, Axial ±60°)',
        'Differential bevel gear mechanism (M2 + M3 driving G1, G2, G3)',
        'NEMA 23 stepper motors with planetary + timing belt reduction',
        'Closed-loop positioning and mechanical end stops',
      ],
      specs: [
        { label: 'Degrees of Freedom', value: '3 DOF (3 actuated rotations)' },
        {
          label: 'Axis 1 Drive (M1)',
          value: '30:1 planetary → 1:1 belt (20.5 N·m)',
        },
        {
          label: 'Axes 2 & 3 Differential (M2 + M3)',
          value: '20:1 planetary → 1:1 belt → 1:2 bevel (24.6 N·m)',
        },
        {
          label: 'Static Torque Breakdown',
          value: 'Upper Arm 1.30 + Forearm/Hand 6.50 + Payload 3.80 = 11.60 N·m',
        },
        { label: 'Target Design Torque (1.5×)', value: '17.4 N·m' },
        {
          label: 'Bevel Gear FEA (18.7 N·m, Nylon)',
          value: '20.09 MPa von Mises, 0.481 mm disp., FOS 2.986',
        },
      ],
      assets: [
        {
          id: 'shoulder-differential-cad',
          src: './assets/cad/15-shoulder-differential-cad.png',
          label: 'Differential Housing',
          plateCode: 'FIG 04.A',
          caption:
            '3-DOF differential bevel gear shoulder housing (M1, M2, M3, G1, G2, G3)',
          sourceSlide: 23,
          blendMultiply: true,
        },
        {
          id: 'shoulder-bevel-fea-setup',
          src: './assets/cad/16-bevel-gear-fea-setup.png',
          label: 'Bevel FEA Setup',
          plateCode: 'FIG 04.B',
          caption:
            'Shoulder bevel gear FEA setup (18.7 N·m torque, 2 × 226 N opposing tooth flank loads, 1,603,036 elements)',
          sourceSlide: 24,
          blendMultiply: true,
        },
      ],
      // modelUrl: './models/<subsystem>.glb',
      // videoUrl: './media/<subsystem>.mp4',
    },
  ] satisfies Subsystem[] as Subsystem[],

  intelligence: {
    eyebrow: '03 / INTELLIGENCE',
    headline: 'Beyond mechanical motion.',
    status: 'INTELLIGENCE ARCHITECTURE / IN DEVELOPMENT',
    summary:
      'Planned integration of perception, control policies, and closed-loop actuation to coordinate 22 degrees of freedom for adaptive manipulation. Architecture and software stack are currently under active design; no operational AI claims are made prior to hardware validation.',
    pipeline: [
      {
        step: '01',
        label: 'AI Processing',
        detail: 'Task intent, perception & trajectory planning (planned)',
        status: 'PLANNED',
        interfaceNote:
          'High-level perception and trajectory planning remain in architectural design; no operational capabilities are claimed ahead of hardware integration.',
      },
      {
        step: '02',
        label: 'Motion Control',
        detail:
          'Kinematics, joint coordination & safety limits (ESP32 / drivers)',
        status: 'IN DEVELOPMENT',
        interfaceNote:
          'ESP32 control electronics and motor drivers coordinating joint motion, closed-loop positioning feedback, and mechanical safety end stops.',
      },
      {
        step: '03',
        label: 'Actuation',
        detail: 'NEMA 23 steppers, 12 V linear actuator & TSA micro servos',
        status: 'ACTIVE DEVELOPMENT',
        interfaceNote:
          'Actuator stage combining NEMA 23 steppers with planetary/belt reductions, a 12 V elbow linear actuator, proximal forearm roll drive, wrist servos, and MG90D TSA servos.',
      },
      {
        step: '04',
        label: 'Physical Movement',
        detail: 'Controlled 22-DOF reaching, orienting & grasping',
        status: 'VALIDATION PENDING',
        interfaceNote:
          'End-to-end execution across 22 designed degrees of freedom pending Spring 2027 prototype fabrication and experimental bench validation.',
      },
    ] satisfies PipelineStep[] as PipelineStep[],
  },

  engineeringValidation: {
    eyebrow: '04 / ENGINEERING & VALIDATION',
    headline: 'From design to reality.',
    stages: [
      {
        index: '01',
        title: 'CAD Modeling',
        status: 'ACTIVE DEVELOPMENT',
        detail:
          'Full SolidWorks multi-body assemblies across hand, wrist, forearm, elbow, and differential shoulder.',
      },
      {
        index: '02',
        title: 'Mechanical Design & Calculations',
        status: 'ACTIVE DEVELOPMENT',
        detail:
          'Static torque budgeting (11.60 N·m static → 17.4 N·m target at shoulder; 7.20 N·m / 288 N at elbow) and gear tooth load derivation (2 × 226 N).',
      },
      {
        index: '03',
        title: 'Finite Element Analysis',
        status: 'DEVELOPMENT PREVIEW',
        detail:
          'Curvature-based linear static FEA on Nylon shoulder bevel gear (1,603,036 elements, 20.09 MPa, FOS 2.986, 0.481 mm disp.), forearm shell, and thumb induction gear (0.405 MPa).',
      },
      {
        index: '04',
        title: 'Actuator & Transmission Selection',
        status: 'ACTIVE DEVELOPMENT',
        detail:
          'NEMA 23 steppers with 30:1 / 20:1 planetary gearboxes, 12 V linear actuator, MG90D micro servos, and ESP32 control electronics within a $380 estimated BOM ($400 limit).',
      },
      {
        index: '05',
        title: 'Prototype Fabrication',
        status: 'PROTOTYPE IN DEVELOPMENT',
        detail:
          'FDM PETG/Nylon structural printing, shaft/bearing assembly, and subsystem bench integration scheduled for Spring 2027.',
      },
      {
        index: '06',
        title: 'Experimental Validation',
        status: 'VALIDATION PENDING',
        detail:
          'Bench testing of range of motion, load capacity, TSA grasp force, closed-loop positioning, and operational safety stops.',
      },
    ] satisfies ProcessStage[] as ProcessStage[],
    bom: {
      budgetLimitUsd: 400,
      estimatedTotalUsd: 380,
      remainingUsd: 20,
      allocatedPct: 95,
    } satisfies BomSummary as BomSummary,
  },

  /**
   * Before/After CAD-to-FEA scrub divider datasets.
   *
   * NOTE ON EXTRACTED FILENAMES (`18` and `19`):
   * Original filenames from the asset kit are preserved unchanged on disk, while
   * each study points to the plot verified directly from its SolidWorks legend:
   * - `19-bevel-gear-fea-displacement.png` renders the Factor of Safety legend (`5.000e+00` to `2.986e+00`).
   * - `18-bevel-gear-fea-fos.png` renders the Resultant Displacement URES legend (`4.814e-01 mm`).
   */
  feaStudies: [
    {
      id: 'bevel-von-mises',
      tabLabel: 'von Mises · 20.09 MPa',
      component: 'Shoulder Differential Bevel Gear',
      metricBadge: '20.09 MPa Peak',
      beforeAsset: {
        id: 'fea-bevel-vm-before',
        src: './assets/cad/16-bevel-gear-fea-setup.png',
        label: 'CAD Setup & Loads',
        plateCode: 'FEA 01.A',
        caption:
          'Shoulder bevel gear FEA setup (18.7 N·m torque, 2 × 226 N opposing tooth flank loads, 1,603,036 elements)',
        sourceSlide: 24,
        blendMultiply: true,
      },
      afterAsset: {
        id: 'fea-bevel-vm-after',
        src: './assets/cad/17-bevel-gear-fea-von-mises.png',
        label: 'von Mises Stress',
        plateCode: 'FEA 01.B',
        caption:
          'Shoulder bevel gear von Mises stress distribution (20.09 MPa peak)',
        sourceSlide: 25,
        blendMultiply: false,
      },
      metrics: [
        { label: 'Design Torque', value: '18.7 N·m' },
        { label: 'Applied Load', value: '2 × 226 N opposing tooth flanks' },
        { label: 'Mesh', value: '1,603,036 elements (99.7% AR < 3)' },
        { label: 'Peak Stress', value: '20.09 MPa' },
        { label: 'Material', value: 'FDM Nylon (linear static)' },
      ],
      note: 'Curvature-based linear static SolidWorks study evaluated under opposing bevel tooth flank loading.',
    },
    {
      id: 'bevel-fos',
      tabLabel: 'Factor of Safety · 2.986',
      component: 'Shoulder Differential Bevel Gear',
      metricBadge: 'Min FOS 2.986',
      beforeAsset: {
        id: 'fea-bevel-fos-before',
        src: './assets/cad/16-bevel-gear-fea-setup.png',
        label: 'CAD Setup & Loads',
        plateCode: 'FEA 02.A',
        caption:
          'Shoulder bevel gear FEA setup (18.7 N·m torque, 2 × 226 N opposing tooth flank loads, 1,603,036 elements)',
        sourceSlide: 24,
        blendMultiply: true,
      },
      afterAsset: {
        id: 'fea-bevel-fos-after',
        src: './assets/cad/19-bevel-gear-fea-displacement.png',
        label: 'Factor of Safety',
        plateCode: 'FEA 02.B',
        caption:
          'Shoulder bevel gear Factor of Safety plot (SolidWorks legend: 5.000e+00 to 2.986e+00)',
        sourceSlide: 25,
        blendMultiply: false,
      },
      metrics: [
        { label: 'Min Factor of Safety', value: '2.986' },
        { label: 'Design Torque', value: '18.7 N·m' },
        { label: 'Applied Load', value: '2 × 226 N' },
        { label: 'Mesh', value: '1,603,036 elements' },
      ],
      note: 'Displays the visually verified SolidWorks FOS legend (5.000e+00 to 2.986e+00); original kit filename preserved unchanged.',
    },
    {
      id: 'bevel-displacement',
      tabLabel: 'Displacement · 0.481 mm',
      component: 'Shoulder Differential Bevel Gear',
      metricBadge: '0.481 mm URES',
      beforeAsset: {
        id: 'fea-bevel-disp-before',
        src: './assets/cad/16-bevel-gear-fea-setup.png',
        label: 'CAD Setup & Loads',
        plateCode: 'FEA 03.A',
        caption:
          'Shoulder bevel gear FEA setup (18.7 N·m torque, 2 × 226 N opposing tooth flank loads, 1,603,036 elements)',
        sourceSlide: 24,
        blendMultiply: true,
      },
      afterAsset: {
        id: 'fea-bevel-disp-after',
        src: './assets/cad/18-bevel-gear-fea-fos.png',
        label: 'Resultant Displacement',
        plateCode: 'FEA 03.B',
        caption:
          'Shoulder bevel gear resultant displacement plot (SolidWorks URES legend: peak 4.814e-01 mm)',
        sourceSlide: 25,
        blendMultiply: false,
      },
      metrics: [
        { label: 'Peak Resultant Disp.', value: '0.481 mm' },
        { label: 'Design Torque', value: '18.7 N·m' },
        { label: 'Applied Load', value: '2 × 226 N' },
        { label: 'Mesh', value: '1,603,036 elements' },
      ],
      note: 'Displays the visually verified SolidWorks URES legend (4.814e-01 mm peak); original kit filename preserved unchanged.',
    },
    {
      id: 'thumb-gear',
      tabLabel: 'Thumb Gear · 0.405 MPa',
      component: 'Thumb Induction Gear',
      metricBadge: '0.405 MPa Peak',
      beforeAsset: {
        id: 'fea-thumb-before',
        src: './assets/cad/06-hand-knuckle-bevel-closeup.png',
        label: 'Knuckle Bevel CAD',
        plateCode: 'FEA 04.A',
        caption: 'Close-up of knuckle bevel gear rotation mechanism',
        sourceSlide: 14,
        blendMultiply: false,
      },
      afterAsset: {
        id: 'fea-thumb-after',
        src: './assets/cad/07-finger-thumb-gear-fea.png',
        label: 'von Mises Stress',
        plateCode: 'FEA 04.B',
        caption:
          'SolidWorks von Mises FEA on thumb induction gear (max 0.405 MPa, 25.68 N tangential force)',
        sourceSlide: 15,
        blendMultiply: false,
      },
      metrics: [
        { label: 'Peak von Mises', value: '0.405 MPa' },
        { label: 'Input Torque', value: '0.216 N·m (MG90D)' },
        { label: 'Tangential Load', value: '25.68 N' },
        { label: 'Gear Ratio / Pitch', value: '1:1 / 16.8 mm' },
      ],
    },
    {
      id: 'forearm-shell',
      tabLabel: 'Forearm Shell · URES',
      component: 'Rotating Forearm Shell',
      metricBadge: 'DEVELOPMENT PREVIEW',
      beforeAsset: {
        id: 'fea-forearm-before',
        src: './assets/cad/11-forearm-proximal-roll-cad.png',
        label: 'Forearm Roll CAD',
        plateCode: 'FEA 05.A',
        caption:
          'Redesigned rotating forearm shell with proximal elbow-mounted roll actuator (±180°)',
        sourceSlide: 18,
        blendMultiply: true,
      },
      afterAsset: {
        id: 'fea-forearm-after',
        src: './assets/cad/12-forearm-shell-fea.png',
        label: 'Displacement Plot',
        plateCode: 'FEA 05.B',
        caption: 'Forearm rotating shell and drive shaft FEA displacement plot',
        sourceSlide: 19,
        blendMultiply: false,
      },
      metrics: [
        { label: 'Load Path', value: 'Coupling → Shaft → Rotating flange' },
        { label: 'Axial Range', value: '±180° proximal roll' },
        { label: 'Analysis Type', value: 'SolidWorks displacement plot' },
        { label: 'Status', value: 'DEVELOPMENT PREVIEW' },
      ],
    },
  ] satisfies FeaComparisonStudy[] as FeaComparisonStudy[],

  /**
   * Retained typed empty collection; Validation.tsx renders a compact inline
   * Spring 2027 fabrication status strip instead of empty placeholder boxes.
   */
  replaceableSlots: [] satisfies ReplaceableSlot[] as ReplaceableSlot[],

  roadmapSection: {
    eyebrow: '05 / DEVELOPMENT ROADMAP',
    headline: 'Development timeline.',
  },

  roadmap: [
    {
      phase: 'Phase 01',
      title: 'Research & Concept',
      timeframe: 'Fall 2026',
      status: 'Completed',
      detail:
        'Kinematic literature review, anthropomorphic DOF allocation, and architecture selection.',
    },
    {
      phase: 'Phase 02',
      title: 'Mechanical Design & Analysis',
      timeframe: 'Fall 2026',
      status: 'Active Development',
      detail:
        'SolidWorks CAD assemblies, torque sizing, FEA validation, and $380 preliminary BOM.',
    },
    {
      phase: 'Phase 03',
      title: 'Prototype Fabrication',
      timeframe: 'Spring 2027',
      status: 'Upcoming',
      detail:
        'Component procurement, motor bench testing, PETG/Nylon printing, and mechanical integration.',
    },
    {
      phase: 'Phase 04',
      title: 'Intelligence & System Integration',
      timeframe: 'Spring 2027',
      status: 'Upcoming',
      detail:
        'ESP32 embedded motion control, closed-loop sensing, and AI control pipeline integration.',
    },
    {
      phase: 'Phase 05',
      title: 'Testing & Validation',
      timeframe: 'Spring 2027',
      status: 'Planned',
      detail:
        'Load, grasp, range-of-motion validation, and full Senior Design demonstration.',
    },
  ] satisfies RoadmapPhase[] as RoadmapPhase[],

  applicationsSection: {
    eyebrow: '06 / POTENTIAL APPLICATIONS',
    headline: 'Potential future applications.',
    disclaimer:
      'Prospective use cases pending prototype fabrication and experimental validation — not currently demonstrated capabilities.',
  },

  applications: [
    {
      index: '01',
      title: 'Dexterous robotic manipulation',
      detail:
        'Potential future remote handling of everyday tools and irregular objects requiring multi-finger orientation.',
    },
    {
      index: '02',
      title: 'Industrial automation',
      detail:
        'Potential future flexible assembly, warehouse handling, and repetitive maintenance support.',
    },
    {
      index: '03',
      title: 'Assistive robotics',
      detail:
        'Potential future rehabilitation, hospitality, and human-adjacent assistive manipulation research.',
    },
    {
      index: '04',
      title: 'Robotics research',
      detail:
        'Potential open, low-cost anthropomorphic hardware platform for kinematics and embodied control experiments.',
    },
  ] satisfies ApplicationItem[] as ApplicationItem[],

  /**
   * CCNY Mechanical Engineering Senior Design team roster (names-only display).
   */
  team: {
    eyebrow: '07 / TEAM',
    headline: 'Engineering team.',
    members: TEAM_MEMBERS,
    advisor: {
      label: '',
      name: '',
      affiliation:
        'Department of Mechanical Engineering, Grove School of Engineering, CCNY',
    } satisfies FacultyAdvisor as FacultyAdvisor,
  },

  footer: {
    wordmark: 'Embodied Intelligence',
    lines: [
      'The City College of New York',
      'Grove School of Engineering',
      'Mechanical Engineering — Senior Design 2026-2027',
      'New York, NY',
    ],
  },
};

export type ProjectData = typeof PROJECT_DATA;
