export type ThemeId = "classic" | "cyber" | "vivid";

export interface PieceMaterial {
  color: string;
  roughness: number;
  metalness: number;
  /** Base emissive glow intensity for normal pieces (not winning) */
  baseEmissiveIntensity: number;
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

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  /** P1 piece material */
  player1: PieceMaterial;
  /** P2 piece material */
  player2: PieceMaterial;
  winColor: string;
  boardColor: string;
  boardRoughness: number;
  boardMetalness: number;
  rodColor: string;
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
    | "park"
    | "abstract";
  /** Three.js scene background color */
  sceneBackground: string;
  /** App-level CSS background (gradient or color) */
  appBackground: string;
  /** CSS text color for app-level UI */
  appTextColor: string;
  bloom: BloomConfig;
  vignette: VignetteConfig;
  lighting: LightingConfig;
}

const classic: ThemeConfig = {
  id: "classic",
  name: "Classic",
  player1: { color: "#d4af37", roughness: 0.1, metalness: 1.0, baseEmissiveIntensity: 0 },
  player2: { color: "#c0c0c0", roughness: 0.15, metalness: 1.0, baseEmissiveIntensity: 0 },
  winColor: "#fbbf24",
  boardColor: "#3d2b1f",
  boardRoughness: 0.3,
  boardMetalness: 0.05,
  rodColor: "#5c4033",
  gridColor1: "#6b4c35",
  gridColor2: "#4a3020",
  environmentPreset: "studio",
  sceneBackground: "#020617",
  appBackground: "linear-gradient(135deg, #020617 0%, #040d20 50%, #020617 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 0.2, luminanceThreshold: 0.6, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.3, darkness: 0.6 },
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
  player1: { color: "#00f5ff", roughness: 0.1, metalness: 0.7, baseEmissiveIntensity: 0.6 },
  player2: { color: "#ff2d9b", roughness: 0.1, metalness: 0.7, baseEmissiveIntensity: 0.6 },
  winColor: "#f0ff00",
  boardColor: "#060d1a",
  boardRoughness: 0.2,
  boardMetalness: 0.4,
  rodColor: "#0a1a30",
  gridColor1: "#00d4e0",
  gridColor2: "#061428",
  environmentPreset: "night",
  sceneBackground: "#000510",
  appBackground: "linear-gradient(135deg, #000510 0%, #000c22 50%, #000510 100%)",
  appTextColor: "#e2e8f0",
  bloom: { intensity: 1.5, luminanceThreshold: 0.2, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.4, darkness: 0.85 },
  lighting: {
    ambientIntensity: 0.1,
    directionalIntensity: 0.4,
    directionalColor: "#6090ff",
    pointLight1Color: "#00ffff",
    pointLight1Intensity: 1.2,
    pointLight2Color: "#ff00aa",
    pointLight2Intensity: 0.9,
  },
};

const vivid: ThemeConfig = {
  id: "vivid",
  name: "Vivid",
  player1: { color: "#ff3333", roughness: 0.85, metalness: 0.0, baseEmissiveIntensity: 0 },
  player2: { color: "#2266ff", roughness: 0.85, metalness: 0.0, baseEmissiveIntensity: 0 },
  winColor: "#ffdd00",
  boardColor: "#c47a2e",
  boardRoughness: 0.9,
  boardMetalness: 0.0,
  rodColor: "#8b4513",
  gridColor1: "#d4883a",
  gridColor2: "#a05a1a",
  environmentPreset: "dawn",
  sceneBackground: "#f0e8d0",
  appBackground: "linear-gradient(135deg, #fff8ec 0%, #fef4e0 50%, #fff8ec 100%)",
  appTextColor: "#1a1a2e",
  bloom: { intensity: 0.0, luminanceThreshold: 0.9, luminanceSmoothing: 0.9 },
  vignette: { offset: 0.0, darkness: 0.0 },
  lighting: {
    ambientIntensity: 1.6,
    directionalIntensity: 2.5,
    directionalColor: "#ffffff",
    pointLight1Color: "#ffffff",
    pointLight1Intensity: 0.0,
    pointLight2Color: "#ffffff",
    pointLight2Intensity: 0.0,
  },
};

export const THEMES: Record<ThemeId, ThemeConfig> = { classic, cyber, vivid };

export const THEME_IDS: ThemeId[] = ["classic", "cyber", "vivid"];
