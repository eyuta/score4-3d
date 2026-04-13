export type ThemeId = "classic" | "cyber" | "planet";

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
  hemisphereIntensity?: number;
  hemisphereSkyColor?: string;
  hemisphereGroundColor?: string;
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
  /** When true, render a procedural starfield as the scene background (planet/space themes) */
  useStars?: boolean;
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
  /** Gold — warmer and slightly glossier so it keeps a rich brass identity from top-down angles */
  player1: { color: "#d4af37", roughness: 0.12, metalness: 1.0, baseEmissiveIntensity: 0, iridescence: 0.22, iridescenceIOR: 1.5 },
  /** Silver — cooler and a bit rougher to avoid blending into gold under strong overhead lighting */
  player2: { color: "#d2dbe8", roughness: 0.28, metalness: 0.86, baseEmissiveIntensity: 0, iridescence: 0.06, iridescenceIOR: 1.45 },
  /** Gold player wins → warm amber glow; Silver player wins → whitish glow */
  winColor: ["#fbbf24", "#e8e8ff"],
  /** White tint so the procedural wood grain texture shows its natural mahogany/walnut tones */
  boardMaterial: {
    color: "#ffffff",
    roughness: 0.98,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    opacity: 1.0,
  },
  /** Wooden rod to match the classic solid wood board */
  rodMaterial: {
    color: "#8d6038",
    roughness: 0.92,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    opacity: 1.0,
  },
  gridColor1: "#6b4c35",
  gridColor2: "#4a3020",
  environmentPreset: "studio",
  /** Higher environment intensity for richer metallic reflections */
  environmentIntensity: 1.2,
  sceneBackground: "#181619",
  appBackground: "linear-gradient(145deg, #01040e 0%, #030818 48%, #020510 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 0.2, luminanceThreshold: 0.6, luminanceSmoothing: 0.9 },
  vignette: { offset: 1, darkness: 0 },
  /** SSAO enabled to add depth shadows at piece joints and rod bases for clear positional reading */
  ssao: { enabled: true, radius: 0.07, intensity: 7, bias: 0.05 },
  /** Slight exposure lift so the classic board reads brighter in the 3D frame */
  toneMappingExposure: 0.98,
  lighting: {
    /** Raised ambient for better overall brightness */
    ambientIntensity: 0.6,
    hemisphereIntensity: 0.76,
    hemisphereSkyColor: "#edd9bc",
    hemisphereGroundColor: "#b58f67",
    /** Strong key light from upper-right diagonal for metallic highlights */
    directionalIntensity: 0.74,
    directionalColor: "#ffe8c8",
    /** Fill light from the opposite upper-left angle for even tone and reduced harsh shadows */
    directional2Intensity: 0.82,
    directional2Color: "#d0e8ff",
    pointLight1Color: "#fff5e0",
    pointLight1Intensity: 0.8,
    pointLight2Color: "#ffd9a0",
    pointLight2Intensity: 0.72,
  },
};

const cyber: ThemeConfig = {
  id: "cyber",
  name: "Cyber",
  /** Neon magenta channel */
  player1: { color: "#ff48e0", roughness: 0.08, metalness: 0.22, baseEmissiveIntensity: 1.55 },
  /** Neon cyan channel */
  player2: { color: "#35e8ff", roughness: 0.08, metalness: 0.22, baseEmissiveIntensity: 1.45 },
  winColor: ["#ffb347", "#ffb347"],
  /** Dark glass board — restrained glow to keep the scene heavy and calm */
  boardMaterial: {
    color: "#22143a",
    roughness: 0.1,
    metalness: 0,
    transmission: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    opacity: 1.0,
    thickness: 0.3,
    ior: 1.5,
    emissive: "#1a1033",
    emissiveIntensity: 0.22,
  },
  /** Vertical rods mimic data channels — dark alloy with a subtle amber signal glow */
  rodMaterial: {
    color: "#2a3452",
    roughness: 0.15,
    metalness: 0,
    transmission: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    opacity: 1.0,
    thickness: 0.2,
    ior: 1.5,
    emissive: "#7fa7ff",
    emissiveIntensity: 0.54,
  },
  gridColor1: "#35e8ff",
  gridColor2: "#ff48e0",
  environmentPreset: "night",
  /** Near-zero environment intensity — the `night` preset is pitch-black; any higher washes out the dark bg */
  environmentIntensity: 0.1,
  sceneBackground: "#1a2c4f",
  appBackground: "radial-gradient(circle at 18% 24%, rgba(53,232,255,0.3) 0%, rgba(53,232,255,0) 40%), radial-gradient(circle at 80% 22%, rgba(255,72,224,0.32) 0%, rgba(255,72,224,0) 36%), radial-gradient(circle at 72% 72%, rgba(255,179,71,0.2) 0%, rgba(255,179,71,0) 34%), linear-gradient(145deg, #090412 0%, #160b2a 52%, #090513 100%)",
  appTextColor: "#f2eaff",
  bloom: { intensity: 1.85, luminanceThreshold: 0.1, luminanceSmoothing: 0.82 },
  vignette: { offset: 0.4, darkness: 0.9 },
  ssao: { enabled: false, radius: 0.1, intensity: 30, bias: 0.5 },
  /** Slightly dark exposure — makes blacks blacker and neon contrast punchier under ACES tonemapping */
  toneMappingExposure: 0.82,
  lighting: {
    ambientIntensity: 0.1,
    directionalIntensity: 0.4,
    directionalColor: "#b99eff",
    pointLight1Color: "#ff48e0",
    pointLight1Intensity: 1.35,
    pointLight2Color: "#35e8ff",
    pointLight2Intensity: 1.15,
  },
};


const PLANET_BG_URL = `${import.meta.env.BASE_URL}textures/planets/space_bg.svg`;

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
    color: "#b7caeb",
    roughness: 0.08,
    metalness: 0,
    transmission: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    thickness: 0.28,
    ior: 1.46,
    emissive: "#243a66",
    emissiveIntensity: 0.12,
    opacity: 1.0,
  },
  /** Dusty moon-stone rods with restrained translucency to avoid blue-glass look */
  rodMaterial: {
    color: "#b8b1a3",
    roughness: 0.66,
    metalness: 0,
    transmission: 0.18,
    clearcoat: 0.08,
    clearcoatRoughness: 0.74,
    thickness: 0.14,
    ior: 1.36,
    emissive: "#6f6757",
    emissiveIntensity: 0.03,
    opacity: 0.78,
  },
  gridColor1: "#2a3a5c",
  gridColor2: "#1a2440",
  environmentPreset: "night",
  useEnvironmentBackground: false,
  useStars: true,
  sceneBackground: "#020818",
  appBackground:
    `linear-gradient(145deg, rgba(1, 4, 14, 0.72) 0%, rgba(3, 8, 24, 0.58) 45%, rgba(2, 5, 16, 0.78) 100%), url('${PLANET_BG_URL}') center / cover no-repeat fixed`,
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


export const THEMES: Record<ThemeId, ThemeConfig> = { classic, cyber, planet };

export const THEME_IDS: ThemeId[] = ["classic", "cyber", "planet"];
