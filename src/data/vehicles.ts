export const SCENES = ['hero', 'range', 'battery', 'body', 'interior', 'launch'] as const;
export type Scene = (typeof SCENES)[number];

export type ModelId = 'luma' | 'velo' | 'tera' | 'nova' | 'aero';

export interface RouteStop {
  name: string;
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  anchor?: 'start' | 'middle' | 'end';
  isCharge?: boolean;
}

export interface SchematicRoute {
  id: 'coast' | 'city' | 'hills';
  name: string;
  subtitle: string;
  km: number;
  path: string;
  stops: readonly RouteStop[];
}

export interface VehicleInteriorSpec {
  layout: string;
  materials: string;
  console: string;
  lighting: string;
  highlights: readonly { label: string; value: string }[];
}

export interface WheelShadowAnchor {
  /** Horizontal center (%) inside the 1360x720 normalized vehicle frame */
  x: number;
  /** Vertical tire contact point (%) inside the 1360x720 frame */
  y: number;
  /** Contact shadow ellipse width (%) */
  w: number;
  /** Contact shadow ellipse height (%) */
  h: number;
}

export interface VehicleStageProfile {
  /** Normalized visual scale factor for balanced pedestal presence */
  scale: number;
  /** Horizontal micro-centering offset (%) so visual mass centers dead-on pedestal */
  offsetX: number;
  /** Vertical grounding offset (%) anchoring rubber tires directly to pedestal deck */
  offsetY: number;
  /** Individual tire contact shadow anchors (rear-left, front-left, front-right) */
  wheels: readonly [WheelShadowAnchor, WheelShadowAnchor, WheelShadowAnchor];
  /** Underbody ambient shadow horizontal inset [left%, right%, bottom%] */
  ambientBox: readonly [number, number, number];
  /** Subtle frosted-deck reflection opacity */
  reflectionOpacity: number;
}

export interface VehicleLaunchProfile {
  /** Vehicle wrapper width (%) relative to the 1376x768 showroom turntable plane */
  widthPct: number;
  /** Vertical tire contact anchor (%) aligned with the white turntable deck */
  topPct: number;
  /** Uniform physical scale factor matching real-world vehicle proportions on the turntable */
  scale: number;
  /** Horizontal micro-centering offset (%) to center wheelbase on circular turntable */
  offsetX: number;
  /** Vertical micro-grounding offset (%) keeping all four tires flush with the deck */
  offsetY: number;
}

export interface VehicleMaterialShader {
  /** Lifts crushed dark underbody/wheel-arch blacks for balanced studio bounce lighting */
  shadowLift: number;
  /** Calibrated studio key exposure multiplier */
  brightness: number;
  /** Metallic clearcoat micro-contrast multiplier */
  contrast: number;
  /** Automotive metallic pigment saturation multiplier */
  saturation: number;
  /** Subtle Kelvin color balance shift (+ warm metallic, - cool alpine daylight) */
  warmth: number;
  /** Gamma exponent for clearcoat specular roll-off (lower = crisper studio softbox highlight) */
  clearcoatSpec: number;
}

export interface LampAnchor {
  /** Normalized horizontal center (0..1) inside the 1376x768 front studio frame */
  x: number;
  /** Normalized vertical center (0..1) inside the 1376x768 front studio frame */
  y: number;
  /** Normalized horizontal lens span (0..1) */
  width: number;
  /** Normalized vertical lens span (0..1) */
  height: number;
  /** Optical beam flare angle in degrees */
  angleDeg: number;
}

export interface BodyCalibration {
  left: LampAnchor;
  right: LampAnchor;
  /** Normalized vertical position (0..1) of the subtle dark studio floor spill */
  floorY: number;
}

export interface Vehicle {
  id: ModelId;
  name: string;
  kind: string;
  /** Model signature accent used for active controls, gauge fill, route blocks */
  accent: string;
  /** Coordinated lighter curved-field surface color for Hero */
  tint: string;
  /** Opacity of the unified Hero silver + curved-field composite over the living environment (0.68..0.72) */
  heroThemeOpacity: number;
  /** High-contrast foreground color when text sits on `accent` */
  accentInk: string;
  /** High-contrast stroke/text accent on light `#FCFCF8` paper */
  routeStroke: string;
  /** Subtle secondary dark studio tint for Launch background */
  studioGlow: string;
  /** Per-vehicle normalized Hero pedestal geometry & individual wheel contact shadows */
  stageProfile: VehicleStageProfile;
  /** Per-vehicle calibrated Launch circular turntable placement & scale */
  launchProfile: VehicleLaunchProfile;
  /** Per-vehicle high-fidelity studio clearcoat material shader calibration */
  materialShader: VehicleMaterialShader;
  /** Per-vehicle pixel-measured Body scene headlight lens coordinates */
  bodyCalibration: BodyCalibration;
  range: readonly [number, number];
  motorKW: number;
  sprintNote: string;
  chargeMinutes: number;
  seats: number;
  heroCaption: readonly [string, string, string];
  rangeCopy: string;
  batteryHeadline: string;
  batteryBody: string;
  bodyCaption: string;
  interiorSubtitle: string;
  description: string;
  interior: VehicleInteriorSpec;
}

export const VEHICLES: readonly Vehicle[] = [
  {
    id: 'luma',
    name: 'LUMA',
    kind: 'Electric MPV',
    accent: '#DCE74D',
    tint: '#DCE74D',
    heroThemeOpacity: 0.72,
    accentInk: '#191B20',
    routeStroke: '#7A8614',
    studioGlow: 'rgba(220, 231, 77, 0.14)',
    stageProfile: {
      scale: 0.96,
      offsetX: 0.4,
      offsetY: 0.3,
      wheels: [
        { x: 16.6, y: 88.2, w: 10.6, h: 2.8 },
        { x: 51.8, y: 96.2, w: 14.2, h: 3.4 },
        { x: 81.1, y: 92.3, w: 11.2, h: 3.0 },
      ],
      ambientBox: [16, 15, 4.4],
      reflectionOpacity: 0.14,
    },
    launchProfile: {
      widthPct: 37.4,
      topPct: 73.6,
      scale: 0.98,
      offsetX: 0.2,
      offsetY: 0.0,
    },
    materialShader: {
      shadowLift: 0.026,
      brightness: 1.015,
      contrast: 1.03,
      saturation: 1.05,
      warmth: 0.008,
      clearcoatSpec: 0.975,
    },
    bodyCalibration: {
      left: { x: 0.318, y: 0.502, width: 0.112, height: 0.068, angleDeg: -10 },
      right: { x: 0.682, y: 0.502, width: 0.112, height: 0.068, angleDeg: 10 },
      floorY: 0.84,
    },
    range: [440, 590],
    motorKW: 260,
    sprintNote: 'Dual-axle electric drive · concept study',
    chargeMinutes: 28,
    seats: 6,
    heroCaption: ['THE NEXT', 'GENERATION', 'OF ELECTRIC MOBILITY'],
    rangeCopy:
      'Explore an illustrative electric journey designed for effortless shared travel across coastal corridors and open highways.',
    batteryHeadline: 'AUVREN LUMA is an electric MPV for a new generation.',
    batteryBody:
      'Flat underfloor packaging opens six full-scale lounge seats over a long wheelbase. Its 800-volt concept architecture supports rapid top-ups during brief stops.',
    bodyCaption: 'SCULPTED BY LIGHT. BUILT AROUND YOU.',
    interiorSubtitle: 'Six-seat open lounge with continuous flat floor and panoramic glazing.',
    description: 'Space for a new generation.',
    interior: {
      layout: '6-Seat Modular Lounge (2 + 2 + 2)',
      materials: 'Warm Mist Woven Textile & Satin Silver Trim',
      console: 'Floating Sliding Island with Dual Inductive Deck',
      lighting: 'Continuous Indirect Architectural Ribbon',
      highlights: [
        { label: 'Seating configuration', value: '6 full-scale individual seats' },
        { label: 'Floor architecture', value: 'Completely flat acoustic deck' },
        { label: 'Roof daylighting', value: 'Full-span electrochromic glass' },
        { label: 'Cabin philosophy', value: 'Open-plan living room proportion' },
      ],
    },
  },
  {
    id: 'velo',
    name: 'VELO',
    kind: 'Sports Coupe',
    accent: '#8C2637',
    tint: '#D9A7B2',
    heroThemeOpacity: 0.70,
    accentInk: '#FCFCF8',
    routeStroke: '#8C2637',
    studioGlow: 'rgba(140, 38, 55, 0.22)',
    stageProfile: {
      scale: 0.98,
      offsetX: 0.4,
      offsetY: 0.3,
      wheels: [
        { x: 15.5, y: 87.5, w: 10.6, h: 2.8 },
        { x: 48.2, y: 96.2, w: 14.2, h: 3.4 },
        { x: 79.4, y: 92.1, w: 11.2, h: 3.0 },
      ],
      ambientBox: [15, 14, 4.2],
      reflectionOpacity: 0.16,
    },
    launchProfile: {
      widthPct: 38.4,
      topPct: 73.7,
      scale: 0.99,
      offsetX: 0.6,
      offsetY: 0.0,
    },
    materialShader: {
      shadowLift: 0.032,
      brightness: 1.022,
      contrast: 1.045,
      saturation: 1.07,
      warmth: 0.008,
      clearcoatSpec: 0.962,
    },
    bodyCalibration: {
      left: { x: 0.312, y: 0.546, width: 0.122, height: 0.056, angleDeg: -14 },
      right: { x: 0.688, y: 0.546, width: 0.122, height: 0.056, angleDeg: 14 },
      floorY: 0.85,
    },
    range: [390, 510],
    motorKW: 320,
    sprintNote: 'Rear-biased dual motor · concept study',
    chargeMinutes: 24,
    seats: 2,
    heroCaption: ['PURE FORM', 'PRECISION', 'ELECTRIC GRAND TOURER'],
    rangeCopy:
      'Explore an illustrative electric journey engineered for low-center-of-gravity poise on winding coastal and alpine tarmac.',
    batteryHeadline: 'AUVREN VELO distills electric performance into two seats.',
    batteryBody:
      'A low-slung central battery spine keeps mass close to the road while delivering immediate torque and rapid illustrative recharge cycles between spirited drives.',
    bodyCaption: 'PRECISION IN EVERY LINE. CARVED FOR MOTION.',
    interiorSubtitle: 'Driver-focused two-seat cockpit with sculpted aluminum center spine.',
    description: 'Precision in every line.',
    interior: {
      layout: '2-Seat Driver-Focused GT Cockpit',
      materials: 'Charcoal Micro-Suede & Warm Stone Leather',
      console: 'Machined Satin Aluminum Structural Spine',
      lighting: 'Focused Low-Glare Contour Illumination',
      highlights: [
        { label: 'Seating configuration', value: '2 deeply bolstered sport shells' },
        { label: 'Cockpit interface', value: 'Minimalist yoke & flush telemetry strip' },
        { label: 'Center structure', value: 'Brushed alloy bridge console' },
        { label: 'Cabin philosophy', value: 'Zero-distraction acoustic envelope' },
      ],
    },
  },
  {
    id: 'tera',
    name: 'TERA',
    kind: 'Electric SUV',
    accent: '#71765C',
    tint: '#C7CCB4',
    heroThemeOpacity: 0.68,
    accentInk: '#FCFCF8',
    routeStroke: '#4F543E',
    studioGlow: 'rgba(113, 118, 92, 0.2)',
    stageProfile: {
      scale: 0.95,
      offsetX: 0.5,
      offsetY: 0.4,
      wheels: [
        { x: 16.9, y: 86.9, w: 11.2, h: 3.0 },
        { x: 52.8, y: 96.2, w: 14.8, h: 3.6 },
        { x: 80.8, y: 92.3, w: 11.6, h: 3.0 },
      ],
      ambientBox: [16, 15, 4.4],
      reflectionOpacity: 0.14,
    },
    launchProfile: {
      widthPct: 37.0,
      topPct: 73.5,
      scale: 0.98,
      offsetX: 0.2,
      offsetY: 0.0,
    },
    materialShader: {
      shadowLift: 0.030,
      brightness: 1.02,
      contrast: 1.038,
      saturation: 1.05,
      warmth: 0.004,
      clearcoatSpec: 0.970,
    },
    bodyCalibration: {
      left: { x: 0.332, y: 0.467, width: 0.096, height: 0.052, angleDeg: -6 },
      right: { x: 0.668, y: 0.467, width: 0.096, height: 0.052, angleDeg: 6 },
      floorY: 0.85,
    },
    range: [430, 570],
    motorKW: 290,
    sprintNote: 'All-wheel electric traction · concept study',
    chargeMinutes: 31,
    seats: 5,
    heroCaption: ['QUIET', 'CONFIDENCE', 'BEYOND THE PAVED'],
    rangeCopy:
      'Explore an illustrative electric journey balancing upright visibility, composed all-weather stability, and serene long-distance range.',
    batteryHeadline: 'AUVREN TERA brings calm capability to every terrain.',
    batteryBody:
      'A shielded structural battery pack lowers the center of gravity beneath a commanding cabin, paired with high-output dual motors and measured thermal control.',
    bodyCaption: 'ARCHITECTURAL STANCE. SILENT COMMAND.',
    interiorSubtitle: 'Five-seat utility sanctuary crafted in tactile oat wool and matte ash.',
    description: 'Explore with quiet confidence.',
    interior: {
      layout: '5-Seat Architectural Cabin (2 + 3)',
      materials: 'Oat Wool-Blend Weave, Slate Leather & Matte Ash',
      console: 'Wide Solid-Surface Utility Bridge',
      lighting: 'Warm Perimeter Shelf Glow',
      highlights: [
        { label: 'Seating configuration', value: '5 upright touring seats with fold-flat deck' },
        { label: 'Material palette', value: 'Natural wool blend & open-pore ash wood' },
        { label: 'Roof daylighting', value: 'Tinted acoustic panoramic canopy' },
        { label: 'Cabin philosophy', value: 'Durable architectural calm' },
      ],
    },
  },
  {
    id: 'nova',
    name: 'NOVA',
    kind: 'Urban EV',
    accent: '#7B6EA3',
    tint: '#D8D1EB',
    heroThemeOpacity: 0.70,
    accentInk: '#FCFCF8',
    routeStroke: '#615588',
    studioGlow: 'rgba(165, 153, 198, 0.22)',
    stageProfile: {
      scale: 0.94,
      offsetX: 0.5,
      offsetY: 0.4,
      wheels: [
        { x: 15.6, y: 84.6, w: 10.4, h: 2.8 },
        { x: 48.8, y: 96.2, w: 14.0, h: 3.4 },
        { x: 79.4, y: 91.3, w: 11.0, h: 2.9 },
      ],
      ambientBox: [15, 15, 4.4],
      reflectionOpacity: 0.14,
    },
    launchProfile: {
      widthPct: 36.6,
      topPct: 73.7,
      scale: 0.98,
      offsetX: 0.6,
      offsetY: 0.0,
    },
    materialShader: {
      shadowLift: 0.025,
      brightness: 1.014,
      contrast: 1.032,
      saturation: 1.06,
      warmth: -0.008,
      clearcoatSpec: 0.974,
    },
    bodyCalibration: {
      left: { x: 0.316, y: 0.506, width: 0.118, height: 0.068, angleDeg: -10 },
      right: { x: 0.684, y: 0.506, width: 0.118, height: 0.068, angleDeg: 10 },
      floorY: 0.85,
    },
    range: [300, 420],
    motorKW: 125,
    sprintNote: 'Compact front-drive motor · concept study',
    chargeMinutes: 26,
    seats: 4,
    heroCaption: ['A LIGHTER', 'WAY THROUGH', 'THE MODERN CITY'],
    rangeCopy:
      'Explore an illustrative electric journey tailored for nimble city circuits, tight urban quarters, and spontaneous weekend loops.',
    batteryHeadline: 'AUVREN NOVA reimagines compact electric efficiency.',
    batteryBody:
      'A right-sized high-density cell array keeps curb mass minimal, maximizing agility in dense streets while maintaining effortless weekly charging.',
    bodyCaption: 'COMPACT GEOMETRY. EFFORTLESS CLARITY.',
    interiorSubtitle: 'Airy four-seat urban lounge with open pass-through floor.',
    description: 'A lighter way through the city.',
    interior: {
      layout: '4-Seat Open Urban Hatch (2 + 2)',
      materials: 'Light Mist Recycled Knit & Pale Pebble Trim',
      console: 'Compact Floating Storage Island',
      lighting: 'Soft Diffused Horizon Wash',
      highlights: [
        { label: 'Seating configuration', value: '4 contoured lightweight seats' },
        { label: 'Floor architecture', value: 'Open front pass-through cabin floor' },
        { label: 'Material palette', value: 'Single-fiber mono-material knit textiles' },
        { label: 'Cabin philosophy', value: 'Bright, uncluttered daily mobility' },
      ],
    },
  },
  {
    id: 'aero',
    name: 'AERO',
    kind: 'Electric Sedan',
    accent: '#AE5846',
    tint: '#E6BFB5',
    heroThemeOpacity: 0.71,
    accentInk: '#FCFCF8',
    routeStroke: '#924333',
    studioGlow: 'rgba(174, 88, 70, 0.22)',
    stageProfile: {
      scale: 0.97,
      offsetX: 0.8,
      offsetY: 0.4,
      wheels: [
        { x: 16.7, y: 86.0, w: 10.8, h: 2.8 },
        { x: 46.1, y: 96.0, w: 14.4, h: 3.4 },
        { x: 80.0, y: 91.3, w: 11.2, h: 3.0 },
      ],
      ambientBox: [15, 14, 4.2],
      reflectionOpacity: 0.16,
    },
    launchProfile: {
      widthPct: 38.4,
      topPct: 73.7,
      scale: 0.99,
      offsetX: 0.8,
      offsetY: 0.0,
    },
    materialShader: {
      shadowLift: 0.028,
      brightness: 1.018,
      contrast: 1.04,
      saturation: 1.06,
      warmth: 0.012,
      clearcoatSpec: 0.966,
    },
    bodyCalibration: {
      left: { x: 0.304, y: 0.550, width: 0.128, height: 0.056, angleDeg: -14 },
      right: { x: 0.696, y: 0.550, width: 0.128, height: 0.056, angleDeg: 14 },
      floorY: 0.85,
    },
    range: [480, 630],
    motorKW: 280,
    sprintNote: 'Low-drag fastback drive · concept study',
    chargeMinutes: 27,
    seats: 5,
    heroCaption: ['EFFORTLESS', 'BY DESIGN', 'LONG-RANGE FASTBACK'],
    rangeCopy:
      'Explore an illustrative electric journey shaped by clean aerodynamic flow for unhurried trans-regional grand touring.',
    batteryHeadline: 'AUVREN AERO pairs sculpted aerodynamics with endurance.',
    batteryBody:
      'A sleek underbody diffuser and slim high-voltage floor pack stretch every kilowatt-hour further while keeping cabin proportions long and restful.',
    bodyCaption: 'SHAPED BY AIR. DEFINED BY SILENCE.',
    interiorSubtitle: 'Executive five-seat fastback lounge in sandstone leather and gunmetal.',
    description: 'Effortless by design.',
    interior: {
      layout: '5-Seat Executive Lounge (2 + 3)',
      materials: 'Warm Sandstone Leather & Brushed Gunmetal',
      console: 'Cantilevered Dual-Zone Horizon Bridge',
      lighting: 'Subtle Warm Sculptural Seam Glow',
      highlights: [
        { label: 'Seating configuration', value: '5 ergonomic long-distance lounge seats' },
        { label: 'Dashboard display', value: 'Edge-to-edge recessed horizon strip' },
        { label: 'Material palette', value: 'Aniline-tone sandstone & dark alloy' },
        { label: 'Cabin philosophy', value: 'Quiet grand-touring refinement' },
      ],
    },
  },
] as const;

export const VEHICLE_MAP: Record<ModelId, Vehicle> = {
  luma: VEHICLES[0],
  velo: VEHICLES[1],
  tera: VEHICLES[2],
  nova: VEHICLES[3],
  aero: VEHICLES[4],
};

export const SCHEMATIC_ROUTES: readonly SchematicRoute[] = [
  {
    id: 'coast',
    name: 'Coastal Loop',
    subtitle: 'VERENA · SOLMAR · KALDEN',
    km: 380,
    path: 'M122 86 C188 46 276 62 324 128 C362 180 356 266 296 302 C228 342 138 300 112 224 C96 176 92 104 122 86',
    stops: [
      { name: 'VERENA', x: 122, y: 86, labelDx: 14, labelDy: -8, anchor: 'start', isCharge: true },
      { name: 'SOLMAR', x: 324, y: 128, labelDx: 14, labelDy: 4, anchor: 'start' },
      { name: 'KALDEN', x: 296, y: 302, labelDx: 14, labelDy: 10, anchor: 'start' },
    ],
  },
  {
    id: 'city',
    name: 'City Circuit',
    subtitle: 'NORDHAUS · ALTON · MERIDIAN',
    km: 240,
    path: 'M106 112 L292 108 Q348 108 352 162 L354 244 Q354 288 304 290 L134 292 Q86 292 84 244 L84 156 Q84 112 106 112',
    stops: [
      { name: 'NORDHAUS', x: 106, y: 112, labelDx: 14, labelDy: -10, anchor: 'start' },
      { name: 'ALTON', x: 352, y: 162, labelDx: 14, labelDy: 4, anchor: 'start' },
      { name: 'MERIDIAN', x: 134, y: 292, labelDx: 0, labelDy: 22, anchor: 'middle' },
    ],
  },
  {
    id: 'hills',
    name: 'Highland Escape',
    subtitle: 'ORENVALE · CRESTLINE · VELDEN',
    km: 520,
    path: 'M78 278 C98 156 162 66 226 118 C272 156 276 248 334 236 C382 226 402 140 420 74',
    stops: [
      { name: 'ORENVALE', x: 78, y: 278, labelDx: 14, labelDy: 6, anchor: 'start' },
      { name: 'CRESTLINE', x: 226, y: 118, labelDx: 14, labelDy: -8, anchor: 'start', isCharge: true },
      { name: 'VELDEN', x: 420, y: 74, labelDx: -12, labelDy: -12, anchor: 'end' },
    ],
  },
] as const;

export function estimateDemoChargeStops(routeKm: number, lowerRangeKm: number): number {
  return Math.max(0, Math.ceil(routeKm / Math.max(1, lowerRangeKm)) - 1);
}
