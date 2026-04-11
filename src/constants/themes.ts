export type ThemeId = "classic" | "cyber" | "vivid" | "planet";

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
  /** Optional emissive color for glowing effects (e.g. neon tubes in cyber mode) */
  emissive?: string;
  /** Emissive glow intensity — works with bloom post-processing */
  emissiveIntensity?: number;
}

export interface LightingConfig {
  ambientIntensity: number;
  directionalIntensity: number;
  directionalColor: string;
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
  winColor: string;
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
  /** Three.js scene background color */
  sceneBackground: string;
  /** App-level CSS background (gradient or color) */
  appBackground: string;
  /** CSS text color for app-level UI */
  appTextColor: string;
  bloom: BloomConfig;
  vignette: VignetteConfig;
  ssao: SSAOConfig;
  lighting: LightingConfig;
}

const classic: ThemeConfig = {
  id: "classic",
  name: "Classic",
  /** Gold — roughness raised from 0.1 to 0.35 to reduce mirror reflections and show sphere shape clearly */
  player1: { color: "#d4af37", roughness: 0.35, metalness: 1.0, baseEmissiveIntensity: 0, iridescence: 0.3, iridescenceIOR: 1.5 },
  /** Silver — roughness raised from 0.15 to 0.35; matching iridescence for matte luxury look */
  player2: { color: "#c0c0c0", roughness: 0.35, metalness: 1.0, baseEmissiveIntensity: 0, iridescence: 0.3, iridescenceIOR: 1.5 },
  winColor: "#fbbf24",
  boardMaterial: {
    color: "#3d2b1f",
    roughness: 0.3,
    metalness: 0.05,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 0.3,
    opacity: 1.0,
  },
  /** Dark antique brass rod — clearly darker than gold/silver pieces so pieces stand out */
  rodMaterial: {
    color: "#6B4713",
    roughness: 0.5,
    metalness: 0.7,
    transmission: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    opacity: 1.0,
  },
  gridColor1: "#6b4c35",
  gridColor2: "#4a3020",
  environmentPreset: "studio",
  sceneBackground: "#020617",
  appBackground: "linear-gradient(135deg, #020617 0%, #040d20 50%, #020617 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 0.2, luminanceThreshold: 0.6, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.3, darkness: 0.6 },
  /** SSAO enabled to add depth shadows at piece joints and rod bases for clear positional reading */
  ssao: { enabled: true, radius: 0.12, intensity: 25, bias: 0.03 },
  lighting: {
    ambientIntensity: 0.3,
    directionalIntensity: 1.0,
    directionalColor: "#ffe8c8",
    pointLight1Color: "#fff5e0",
    pointLight1Intensity: 0.6,
    pointLight2Color: "#ffd9a0",
    pointLight2Intensity: 0.3,
  },
};

const cyber: ThemeConfig = {
  id: "cyber",
  name: "Cyber",
  /** Fluorescent blue — high emissive so neon bleeds into the glass rods via Bloom */
  player1: { color: "#00f5ff", roughness: 0.0, metalness: 0.1, baseEmissiveIntensity: 3.0 },
  /** Fluorescent pink — same treatment */
  player2: { color: "#ff2d9b", roughness: 0.0, metalness: 0.1, baseEmissiveIntensity: 3.0 },
  winColor: "#f0ff00",
  /** Transparent glass board with subtle neon glow so it stands out against the black background */
  boardMaterial: {
    color: "#80e8ff",
    roughness: 0.05,
    metalness: 0,
    transmission: 0.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    opacity: 1.0,
    emissive: "#0077bb",
    emissiveIntensity: 0.8,
  },
  /** Semi-transparent glass rods with neon cyan emissive glow — visible against the black background */
  rodMaterial: {
    color: "#40d8ff",
    roughness: 0.0,
    metalness: 0,
    transmission: 0.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0,
    opacity: 1.0,
    emissive: "#00e5ff",
    emissiveIntensity: 2.0,
  },
  gridColor1: "#00ffff",
  gridColor2: "#ff00aa",
  environmentPreset: "night",
  sceneBackground: "#000000",
  appBackground: "linear-gradient(135deg, #000000 0%, #000c22 50%, #000000 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 2.5, luminanceThreshold: 0.1, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.4, darkness: 0.9 },
  ssao: { enabled: false, radius: 0.1, intensity: 30, bias: 0.5 },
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

const vivid: ThemeConfig = {
  id: "vivid",
  name: "Vivid",
  /** Bright red matte plastic — toy-like */
  player1: { color: "#ff3333", roughness: 0.9, metalness: 0.0, baseEmissiveIntensity: 0 },
  /** Bright yellow matte plastic — toy-like */
  player2: { color: "#ffdd00", roughness: 0.9, metalness: 0.0, baseEmissiveIntensity: 0 },
  winColor: "#ff6600",
  /** Matte white painted wood — toy/LEGO aesthetic */
  boardMaterial: {
    color: "#ffffff",
    roughness: 1.0,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 0.5,
    opacity: 1.0,
  },
  /** Bright blue rods — visible against dark background, complements vivid pieces */
  rodMaterial: {
    color: "#4a90d9",
    roughness: 0.5,
    metalness: 0.0,
    transmission: 0,
    clearcoat: 0,
    clearcoatRoughness: 0.5,
    opacity: 1.0,
  },
  gridColor1: "#3a5a8a",
  gridColor2: "#2a4070",
  environmentPreset: "studio",
  sceneBackground: "#12172a",
  appBackground: "linear-gradient(135deg, #12172a 0%, #1a2040 50%, #12172a 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 0.0, luminanceThreshold: 0.9, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.0, darkness: 0.0 },
  /** SSAO enhances toy-like depth at piece joints */
  ssao: { enabled: true, radius: 0.08, intensity: 40, bias: 0.03 },
  lighting: {
    ambientIntensity: 1.8,
    directionalIntensity: 2.8,
    directionalColor: "#ffffff",
    pointLight1Color: "#ffffff",
    pointLight1Intensity: 0.0,
    pointLight2Color: "#ffffff",
    pointLight2Intensity: 0.0,
  },
};

const planet: ThemeConfig = {
  id: "planet",
  name: "Planet",
  /** Earth — blue ocean with green-tinged continents, slight glow */
  player1: { color: "#1a6bbf", roughness: 0.35, metalness: 0.05, baseEmissiveIntensity: 0.15 },
  /** Mars — rusty orange-red, matte dusty surface */
  player2: { color: "#c1440e", roughness: 0.75, metalness: 0.0, baseEmissiveIntensity: 0.05 },
  winColor: "#f9d71c",
  /** Dark metallic space-station frame */
  boardMaterial: {
    color: "#1a1f2e",
    roughness: 0.4,
    metalness: 0.8,
    transmission: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    opacity: 1.0,
  },
  /** Brushed titanium rods — semi-transparent so planets inside are visible */
  rodMaterial: {
    color: "#8899bb",
    roughness: 0.2,
    metalness: 0.9,
    transmission: 0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    opacity: 0.7,
  },
  gridColor1: "#2a3a5c",
  gridColor2: "#1a2440",
  environmentPreset: "night",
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

export const THEMES: Record<ThemeId, ThemeConfig> = { classic, cyber, vivid, planet };

export const THEME_IDS: ThemeId[] = ["classic", "cyber", "vivid", "planet"];
