export type ThemeId = "classic" | "cyber" | "planet" | "vivid";

export interface PieceMaterial {
  color: string;
  roughness: number;
  metalness: number;
  /** Base emissive glow intensity for normal pieces (not winning) */
  baseEmissiveIntensity: number;
  /** Thin-film iridescence strength for a subtle Fresnel-like edge highlight (0 = off, 1 = max) */
  iridescence?: number;
  /** Index of refraction for the iridescent thin film (default 1.5) */
  iridescenceIOR?: number;
}

/** Material for board base and rods — supports glass via transmission */
export interface SurfaceMaterial {
  color: string;
  roughness: number;
  metalness: number;
  /** Glass-like transmission: 0 = opaque, 1 = fully transparent glass (meshPhysicalMaterial) */
  transmission: number;
  clearcoat: number;
  clearcoatRoughness: number;
  opacity: number;
  /** Physical thickness of the glass volume (world units) — used by MeshPhysicalMaterial for IOR-based refraction */
  thickness?: number;
  /** Index of refraction (default 1.5 = standard glass; higher = more refractive/diamond-like) */
  ior?: number;
  /** Optional emissive color for glowing effects (e.g. neon tubes in cyber mode) */
  emissive?: string;
  /** Emissive glow intensity — works with bloom post-processing */
  emissiveIntensity?: number;
}

export interface LightingConfig {
  ambientIntensity: number;
  directionalIntensity: number;
  directionalColor: string;
  /** Optional second directional light for fill/rim lighting from an opposite angle */
  directional2Intensity?: number;
  directional2Color?: string;
  pointLight1Color: string;
  pointLight1Intensity: number;
  pointLight2Color: string;
  pointLight2Intensity: number;
}

export interface BloomConfig {
  intensity: number;
  luminanceThreshold: number;
  luminanceSmoothing: number;
}

export interface VignetteConfig {
  offset: number;
  darkness: number;
}

export interface SSAOConfig {
  enabled: boolean;
  /** Radius of the AO sampling hemisphere */
  radius: number;
  intensity: number;
  bias: number;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  /** P1 piece material */
  player1: PieceMaterial;
  /** P2 piece material */
  player2: PieceMaterial;
  /** Win highlight color per player: index 0 = player 1, index 1 = player 2 */
  winColor: [string, string];
  /** Board base mesh material (supports glass via transmission) */
  boardMaterial: SurfaceMaterial;
  /** Rod/column mesh material (supports glass via transmission) */
  rodMaterial: SurfaceMaterial;
  gridColor1: string;
  gridColor2: string;
  /** @react-three/drei Environment preset */
  environmentPreset:
    | "studio"
    | "night"
    | "dawn"
    | "sunset"
    | "city"
    | "forest"
    | "lobby"
    | "warehouse"
    | "apartment"
    | "park";
  /** @react-three/drei Environment intensity multiplier (default 1) */
  environmentIntensity?: number;
  /** When true, the Environment map is also used as the visible scene background (skybox) */
  useEnvironmentBackground?: boolean;
  /** Three.js scene background color — used when useEnvironmentBackground is false/absent */
  sceneBackground: string;
  /** App-level CSS background (gradient or color) */
  appBackground: string;
  /** CSS text color for app-level UI */
  appTextColor: string;
  bloom: BloomConfig;
  vignette: VignetteConfig;
  ssao: SSAOConfig;
  lighting: LightingConfig;
  /** WebGL renderer tone mapping exposure — lower = darker/higher-contrast (default 1.0) */
  toneMappingExposure?: number;
}

const classic: ThemeConfig = {
  id: "classic",
  name: "Classic",
  /** Gold — roughness 0.15 for a more polished, premium metallic sheen */
  player1: { color: "#d4af37", roughness: 0.15, metalness: 1.0, baseEmissiveIntensity: 0, iridescence: 0.3, iridescenceIOR: 1.5 },
  /** Silver — roughness 0.15 to match gold; polished mirror-like surface */
  player2: { color: "#c0c0c0", roughness: 0.15, metalness: 1.0, baseEmissiveIntensity: 0, iridescence: 0.3, iridescenceIOR: 1.5 },
  /** Gold player wins → warm amber glow; Silver player wins → whitish glow */
  winColor: ["#fbbf24", "#e8e8ff"],
  boardMaterial: {
    color: "#3d2b1f",
    roughness: 0.25,
    metalness: 0.1,
    transmission: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    opacity: 1.0,
  },
  /** Dark antique brass rod — clearly darker than gold/silver pieces so pieces stand out */
  rodMaterial: {
    color: "#6B4713",
    roughness: 0.3,
    metalness: 0.8,
    transmission: 0,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    opacity: 1.0,
  },
  gridColor1: "#6b4c35",
  gridColor2: "#4a3020",
  environmentPreset: "studio",
  /** Higher environment intensity for richer metallic reflections */
  environmentIntensity: 1.2,
  sceneBackground: "#1e1e1e",
  appBackground: "linear-gradient(135deg, #1a1a1a 0%, #222222 50%, #1a1a1a 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 0.2, luminanceThreshold: 0.6, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.3, darkness: 0.6 },
  /** SSAO enabled to add depth shadows at piece joints and rod bases for clear positional reading */
  ssao: { enabled: true, radius: 0.12, intensity: 25, bias: 0.03 },
  lighting: {
    /** Raised ambient for better overall brightness */
    ambientIntensity: 0.5,
    /** Strong key light from upper-right diagonal for metallic highlights */
    directionalIntensity: 1.0,
    directionalColor: "#ffe8c8",
    /** Fill light from the opposite upper-left angle for even tone and reduced harsh shadows */
    directional2Intensity: 0.5,
    directional2Color: "#d0e8ff",
    pointLight1Color: "#fff5e0",
    pointLight1Intensity: 0.8,
    pointLight2Color: "#ffd9a0",
    pointLight2Intensity: 0.4,
  },
};

const cyber: ThemeConfig = {
  id: "cyber",
  name: "Cyber",
  /** Fluorescent blue — high emissive so neon bleeds into the glass rods via Bloom */
  player1: { color: "#00f5ff", roughness: 0.0, metalness: 0.1, baseEmissiveIntensity: 3.0 },
  /** Fluorescent pink — same treatment */
  player2: { color: "#ff2d9b", roughness: 0.0, metalness: 0.1, baseEmissiveIntensity: 3.0 },
  winColor: ["#f0ff00", "#f0ff00"],
  /** Transparent glass board — fully refractive with a subtle cyan emissive glow so it catches neon bloom */
  boardMaterial: {
    color: "#80e8ff",
    roughness: 0.0,
    metalness: 0,
    transmission: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0,
    opacity: 1.0,
    thickness: 0.3,
    ior: 1.5,
    emissive: "#0077bb",
    emissiveIntensity: 0.6,
  },
  /** Fully transparent glass rods with intense cyan emissive — bloom makes them glow like neon tubes */
  rodMaterial: {
    color: "#40d8ff",
    roughness: 0.0,
    metalness: 0,
    transmission: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0,
    opacity: 1.0,
    thickness: 0.2,
    ior: 1.5,
    emissive: "#00e5ff",
    emissiveIntensity: 2.5,
  },
  gridColor1: "#00ffff",
  gridColor2: "#ff00aa",
  environmentPreset: "night",
  /** Near-zero environment intensity — the `night` preset is pitch-black; any higher washes out the dark bg */
  environmentIntensity: 0.15,
  sceneBackground: "#000000",
  appBackground: "linear-gradient(135deg, #000000 0%, #000c22 50%, #000000 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 2.5, luminanceThreshold: 0.1, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.4, darkness: 0.9 },
  ssao: { enabled: false, radius: 0.1, intensity: 30, bias: 0.5 },
  /** Slightly dark exposure — makes blacks blacker and neon contrast punchier under ACES tonemapping */
  toneMappingExposure: 0.8,
  lighting: {
    ambientIntensity: 0.05,
    directionalIntensity: 0.3,
    directionalColor: "#6090ff",
    pointLight1Color: "#00ffff",
    pointLight1Intensity: 1.5,
    pointLight2Color: "#ff00aa",
    pointLight2Intensity: 1.2,
  },
};


const planet: ThemeConfig = {
  id: "planet",
  name: "Planet",
  /** Earth — blue ocean with green-tinged continents, slight glow */
  player1: { color: "#1a6bbf", roughness: 0.35, metalness: 0.05, baseEmissiveIntensity: 0.15 },
  /** Mars — rusty orange-red, matte dusty surface */
  player2: { color: "#c1440e", roughness: 0.75, metalness: 0.0, baseEmissiveIntensity: 0.05 },
  winColor: ["#f9d71c", "#f9d71c"],
  /** Glass board blending into space — near-fully transparent with subtle blue tint */
  boardMaterial: {
    color: "#aabbdd",
    roughness: 0.05,
    metalness: 0,
    transmission: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    opacity: 1.0,
  },
  /** Ultra-transparent glass rods so the planets inside are clearly visible */
  rodMaterial: {
    color: "#aabbdd",
    roughness: 0.05,
    metalness: 0,
    transmission: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    opacity: 1.0,
  },
  gridColor1: "#2a3a5c",
  gridColor2: "#1a2440",
  environmentPreset: "night",
  useEnvironmentBackground: true,
  sceneBackground: "#020818",
  appBackground:
    "linear-gradient(135deg, #010510 0%, #040d28 40%, #080422 70%, #010510 100%)",
  appTextColor: "#c8d8f0",
  bloom: { intensity: 0.8, luminanceThreshold: 0.3, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.35, darkness: 0.8 },
  ssao: { enabled: false, radius: 0.1, intensity: 30, bias: 0.5 },
  lighting: {
    ambientIntensity: 0.08,
    directionalIntensity: 0.9,
    directionalColor: "#fffbe8",
    pointLight1Color: "#4488ff",
    pointLight1Intensity: 0.5,
    pointLight2Color: "#ff6622",
    pointLight2Intensity: 0.3,
  },
};

const vivid: ThemeConfig = {
  id: "vivid",
  name: "Vivid",
  /** Pastel red — matte plastic (no metalness, high roughness for flat toy look) */
  player1: { color: "#ff3344", roughness: 0.9, metalness: 0.0, baseEmissiveIntensity: 0 },
  /** Pastel yellow — same flat matte treatment */
  player2: { color: "#ffd600", roughness: 0.9, metalness: 0.0, baseEmissiveIntensity: 0 },
  winColor: "#ff6699",
  /** Matte white board — looks like painted wood, sharp SSAO shadows define edges */
  boardMaterial: {
    color: "#f5f5f5",
    roughness: 1.0,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1.0,
  },
  /** Matte white rods — same painted-wood feel, high roughness for flat reflections */
  rodMaterial: {
    color: "#eeeeee",
    roughness: 0.95,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1.0,
  },
  gridColor1: "#dddddd",
  gridColor2: "#bbbbbb",
  environmentPreset: "studio",
  /** High environment intensity for bright, even studio lighting */
  environmentIntensity: 1.5,
  sceneBackground: "#ffffff",
  appBackground: "linear-gradient(135deg, #ffffff 0%, #f0f0f5 50%, #ffffff 100%)",
  appTextColor: "#222222",
  /** Near-zero bloom — flat matte surfaces shouldn't glow */
  bloom: { intensity: 0.05, luminanceThreshold: 0.9, luminanceSmoothing: 0.9 },
  /** Soft vignette so pure white background doesn't feel blown out */
  vignette: { offset: 0.25, darkness: 0.25 },
  /** SSAO enabled at high intensity — crisp ambient occlusion shadows accentuate piece joints for the "toy" feel */
  ssao: { enabled: true, radius: 0.08, intensity: 40, bias: 0.02 },
  /** Slightly boosted exposure — makes the white pop and colours look vibrant */
  toneMappingExposure: 1.2,
  lighting: {
    /** Maximum ambient — eliminates harsh shadows for a bright, flat toy aesthetic */
    ambientIntensity: 1.5,
    directionalIntensity: 0.8,
    directionalColor: "#ffffff",
    pointLight1Color: "#ffe0e0",
    pointLight1Intensity: 0.3,
    pointLight2Color: "#e0f0ff",
    pointLight2Intensity: 0.2,
  },
};

export const THEMES: Record<ThemeId, ThemeConfig> = { classic, cyber, planet, vivid };

export const THEME_IDS: ThemeId[] = ["classic", "cyber", "planet", "vivid"];
