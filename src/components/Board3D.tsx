import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ContactShadows, Environment, OrbitControls, Stars } from "@react-three/drei";
import type React from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette, SSAO } from "@react-three/postprocessing";
import gsap from "gsap";
import * as THREE from "three";
import type { GameState, Move, Player } from "../game/types";
import { BOARD_SIZE, getCellState, getDropZ } from "../game/board";
import { getAssistInfo } from "../game/winChecker";
import { useTheme } from "../hooks/useTheme";
import { useSound } from "../hooks/useSound";
import type { ThemeConfig } from "../constants/themes";

interface Board3DProps {
  gameState: GameState;
  onMove: (move: Move) => void;
  assistMode?: boolean;
  isAiTurn?: boolean;
}

const CELL_SPACING = 1.8;
const LAYER_SPACING = 1.6;
const BALL_RADIUS = 0.55;
const ROD_RADIUS = 0.15;
const STACK_GAP = LAYER_SPACING - BALL_RADIUS * 2;
const STACK_COLLISION_CLEARANCE = 0.02;

// y position of each layer's center: (z - 1.5) * LAYER_SPACING
// Preview ball sits just above the rod tip (rod top + 1 ball diameter + small gap)
const PREVIEW_Y = 1.5 * LAYER_SPACING + 2 * BALL_RADIUS + 0.3;

const BOARD_THICKNESS = 0.3;
const BOARD_PADDING = 1.2;
const CLASSIC_CAP_THICKNESS = 0.26;
const CLASSIC_PLINTH_THICKNESS = 0.72;
const CLASSIC_PLINTH_PADDING = 2.0;
const CLASSIC_PLINTH_LIFT = 0.12;
const MOON_GROUND_SIZE = 88;

function columnToIndex(x: number, y: number): number {
  return y * BOARD_SIZE + x;
}

/** Planet theme texture paths (served from public/textures/planets/) */
const EARTH_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/planets/earth_atmos_2048.jpg`;
const MARS_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/planets/mars_1k_color.jpg`;
const MOON_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/planets/moon_1024.jpg`;
const SPACE_BG_URL = `${import.meta.env.BASE_URL}textures/planets/space_bg.svg`;

// Warm image assets early so the first planet-theme switch does not stall on decode.
useLoader.preload(THREE.TextureLoader, EARTH_TEXTURE_URL);
useLoader.preload(THREE.TextureLoader, MARS_TEXTURE_URL);
useLoader.preload(THREE.TextureLoader, MOON_TEXTURE_URL);
useLoader.preload(THREE.TextureLoader, SPACE_BG_URL);

const proceduralTextureCache = new Map<string, THREE.CanvasTexture>();

function getOrCreateProceduralTexture(
  key: string,
  create: () => THREE.CanvasTexture
): THREE.CanvasTexture {
  const cached = proceduralTextureCache.get(key);
  if (cached) return cached;
  const tex = create();
  proceduralTextureCache.set(key, tex);
  return tex;
}

interface WoodTextureOptions {
  variant?: "top" | "side" | "rod";
  tone?: "classic" | "smoked";
}

type RodPatternTheme = "cyber";

/**
 * Generates a procedural hardwood texture for the classic theme.
 * `top` keeps broader grain contrast, `side`/`rod` emphasize long fibers.
 */
function createWoodTexture({
  variant = "top",
  tone = "classic",
}: WoodTextureOptions = {}): THREE.CanvasTexture {
  const W = 512, H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;

  /** Fast deterministic hash noise in [0, 1] */
  const hash = (x: number, y: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const palette =
    tone === "smoked"
      ? {
          low: [92, 58, 30],
          high: [156, 106, 64],
        }
      : {
          low: [114, 72, 36],
          high: [198, 146, 94],
        };

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W;
      const v = py / H;

      const isSide = variant === "side";
      const isRod = variant === "rod";
      const grainAxis = isRod ? v * 2.6 : isSide ? u * 1.55 : u;
      const crossAxis = isRod ? u * 1.1 : isSide ? v * 0.68 : v;
      const fiberWarp = (hash(Math.floor(crossAxis * 28), 0) - 0.5) * (isSide || isRod ? 0.03 : 0.09);
      const microNoise = (hash(grainAxis * 96, crossAxis * 13) - 0.5) * (isSide || isRod ? 0.018 : 0.06);
      const rings = Math.sin((grainAxis + fiberWarp + microNoise) * Math.PI * (isSide || isRod ? 32 : 17));
      const ringVal = (rings + 1) * 0.5;

      const burl = hash(grainAxis * 10 + crossAxis * 4, crossAxis * 7 - grainAxis * 3) * (isSide || isRod ? 0.03 : 0.14);
      const pores = Math.pow(hash(grainAxis * 160, crossAxis * 160), isSide || isRod ? 18 : 15) * (isSide || isRod ? 0.12 : 0.18);
      const darkBands = Math.max(0, Math.sin((crossAxis + hash(grainAxis * 8, 2) * 0.08) * Math.PI * 4)) * (isSide || isRod ? 0.016 : 0.028);
      const longFiber = Math.sin((grainAxis * 0.45 + hash(crossAxis * 9, 4) * 0.12) * Math.PI * 8) * (isSide || isRod ? 0.16 : 0.05);
      const edgeLift = isSide || isRod ? 0.1 : 0.08;

      const raw = Math.max(0, Math.min(1, ringVal * 0.52 + burl + pores + longFiber - darkBands + edgeLift));
      const t = isSide || isRod ? 0.22 + raw * 0.78 : 0.2 + raw * 0.8;

      const r = Math.round(palette.low[0] + t * (palette.high[0] - palette.low[0]));
      const g = Math.round(palette.low[1] + t * (palette.high[1] - palette.low[1]));
      const b = Math.round(palette.low[2] + t * (palette.high[2] - palette.low[2]));

      const i = (py * W + px) * 4;
      d[i]     = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(
    variant === "rod" ? 1.0 : variant === "side" ? 2.4 : 2.0,
    variant === "rod" ? 4.0 : variant === "side" ? 1.2 : 2.0
  );
  tex.anisotropy = 16; // reduce blurring at glancing angles
  return tex;
}

/**
 * Generates a vertical marble-like gradient texture for non-classic rods.
 * Uses domain-warped FBM noise so the veins stay organic instead of striped.
 */
function createRodPatternTexture(theme: RodPatternTheme): THREE.CanvasTexture {
  const W = 512, H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;

  const hash = (x: number, y: number): number => {
    const n = Math.sin(x * 157.13 + y * 311.71) * 43758.5453;
    return n - Math.floor(n);
  };
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const valueNoise = (x: number, y: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;
    const tx = smooth(x - x0);
    const ty = smooth(y - y0);
    const a = hash(x0, y0);
    const b = hash(x1, y0);
    const c = hash(x0, y1);
    const e = hash(x1, y1);
    return lerp(lerp(a, b, tx), lerp(c, e, tx), ty);
  };
  const fbm = (x: number, y: number, octaves = 5): number => {
    let amp = 0.5;
    let freq = 1.0;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += valueNoise(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.0;
    }
    return norm > 0 ? sum / norm : 0;
  };

  const palette =
    theme === "cyber"
      ? {
          low: [34, 20, 60],
          high: [48, 86, 148],
          glow: [169, 232, 255],
        }
      : {
          low: [26, 40, 72],
          high: [90, 132, 196],
          glow: [176, 218, 255],
        };

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W;
      const v = py / H;

      // Soft vertical gradient with light cloud modulation to avoid stripe-like rods.
      const scale = theme === "cyber" ? 3.2 : 4.1;
      const wx = u * scale;
      const wy = v * scale * 1.5;
      const cloud = fbm(wx + 4.7, wy - 1.9, 5);
      const detail = fbm(wx * 1.7 - 2.1, wy * 1.7 + 3.8, 3);
      const verticalGrad = 0.15 + v * 0.85;
      const edgeFalloff = 1 - Math.pow(Math.abs(u - 0.5) * 2, 1.35) * 0.12;
      const base = Math.max(
        0,
        Math.min(1, verticalGrad * edgeFalloff + (cloud - 0.5) * 0.2 + (detail - 0.5) * 0.08)
      );

      const rBase = palette.low[0] + base * (palette.high[0] - palette.low[0]);
      const gBase = palette.low[1] + base * (palette.high[1] - palette.low[1]);
      const bBase = palette.low[2] + base * (palette.high[2] - palette.low[2]);

      const glowMix = Math.pow(Math.max(0, 1 - Math.abs(cloud - 0.55) * 3.8), 1.8) * 0.32;
      const r = Math.round(rBase + (palette.glow[0] - rBase) * glowMix);
      const g = Math.round(gBase + (palette.glow[1] - gBase) * glowMix);
      const b = Math.round(bBase + (palette.glow[2] - bBase) * glowMix);

      const i = (py * W + px) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.25, 2.35);
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates a moon regolith-like texture for planet rods.
 * Keeps tones neutral and dusty so rods blend with a lunar environment.
 */
function createPlanetRodTexture(): THREE.CanvasTexture {
  const W = 512, H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;

  const hash = (x: number, y: number): number => {
    const n = Math.sin(x * 139.7 + y * 387.1) * 43758.5453;
    return n - Math.floor(n);
  };
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const valueNoise = (x: number, y: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;
    const tx = smooth(x - x0);
    const ty = smooth(y - y0);
    const a = hash(x0, y0);
    const b = hash(x1, y0);
    const c = hash(x0, y1);
    const e = hash(x1, y1);
    return lerp(lerp(a, b, tx), lerp(c, e, tx), ty);
  };
  const fbm = (x: number, y: number, octaves = 5): number => {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += valueNoise(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return norm > 0 ? sum / norm : 0;
  };

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W;
      const v = py / H;

      // Multi-scale turbulence to create dusty mineral variation
      const angle = u * Math.PI * 2;
      const ringX = Math.cos(angle) * 1.8;
      const ringY = Math.sin(angle) * 1.8;
      
      const flowX = ringX + v * 3.2;
      const flowY = ringY - v * 2.1 + Math.sin(u * Math.PI) * 1.2;

      // Domain warping for organic regolith clusters
      const warp1 = fbm(flowX * 1.6 + 5.3, flowY * 1.6 - 2.9, 5) - 0.5;
      const warp2 = fbm(flowX * 2.1 - 3.7, flowY * 2.1 + 4.2, 4) - 0.5;
      const nx = flowX + warp1 * 2.8 + warp2 * 0.9;
      const ny = flowY + warp1 * 1.5 - warp2 * 2.2;

      // Multi-octave mineral layers
      const coarse = fbm(nx * 1.8 + 1.4, ny * 1.8 - 0.7, 5);
      const medium = fbm(nx * 3.2 - 2.1, ny * 3.2 + 3.0, 6);
      const fine = fbm(nx * 6.4 + 2.2, ny * 6.4 - 1.5, 4);

      const turbulence = coarse * 0.5 + medium * 0.35 + fine * 0.15;

      // Grain ridges plus tiny pits similar to weathered dust.
      const ridge = Math.max(0, 1 - Math.abs(coarse - 0.5) * 2.35);
      const pitMask = Math.pow(1 - Math.max(0, 1 - Math.abs(fine - 0.35) * 7.5), 1.3);
      const edgeFalloff = 1 - Math.pow(Math.abs(u - 0.5) * 2, 1.2) * 0.1;
      const intensity = Math.max(0, Math.min(1, turbulence * 0.68 + ridge * 0.22 - pitMask * 0.12)) * edgeFalloff;

      // Continuous vertical blend to avoid a visible split around the rod center.
      const gradT = smooth(v);
      const topDust = [196, 186, 172];
      const deepDust = [104, 106, 111];
      const rBase = Math.round(lerp(deepDust[0], topDust[0], gradT));
      const gBase = Math.round(lerp(deepDust[1], topDust[1], gradT));
      const bBase = Math.round(lerp(deepDust[2], topDust[2], gradT));

      // Keep dynamic range restrained to avoid glossy neon look.
      const finalGain = 0.56 + intensity * 0.36;
      const i = (py * W + px) * 4;
      d[i] = Math.max(0, Math.min(255, Math.round(rBase * finalGain)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(gBase * finalGain)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(bBase * finalGain)));
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1.0, 1.0);
  tex.anisotropy = 16;
  return tex;
}

/** Feathered alpha mask for the moon ground so plane edges do not read as a square cutout. */
function createGroundFadeTexture(): THREE.CanvasTexture {
  const W = 1024, H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;

  const hash = (x: number, y: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const v = py / (H - 1);
      const dx = u - 0.5;
      const dy = v - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy) / 0.7071;
      const edgeNoise = (hash(u * 18.3 + 4.1, v * 18.3 - 2.7) - 0.5) * 0.12;
      const threshold = 0.72 + edgeNoise;
      const feather = 0.16;
      const alpha = 1 - THREE.MathUtils.smoothstep(dist, threshold - feather, threshold + feather);
      const value = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
      const i = (py * W + px) * 4;
      d[i] = value;
      d[i + 1] = value;
      d[i + 2] = value;
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 16;
  return tex;
}

function ClassicWoodMaterials({
  topTexture,
  sideTexture,
  color,
  roughness,
  metalness,
  clearcoat,
  clearcoatRoughness,
}: {
  topTexture: THREE.Texture;
  sideTexture: THREE.Texture;
  color: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
}) {
  const sharedProps = {
    emissive: "#000000",
    emissiveIntensity: 0,
    roughness,
    metalness,
    reflectivity: 0,
    envMapIntensity: 0,
    transmission: 0,
    thickness: 0,
    ior: 1.5,
    clearcoat,
    clearcoatRoughness,
  } as const;

  return (
    <>
      <meshPhysicalMaterial attach="material-0" map={sideTexture} bumpMap={sideTexture} bumpScale={0.011} color="#8d6038" {...sharedProps} />
      <meshPhysicalMaterial attach="material-1" map={sideTexture} bumpMap={sideTexture} bumpScale={0.011} color="#8d6038" {...sharedProps} />
      <meshPhysicalMaterial attach="material-2" map={topTexture} bumpMap={topTexture} bumpScale={0.008} color={color} {...sharedProps} roughness={Math.max(0.95, roughness)} />
      <meshPhysicalMaterial attach="material-3" map={sideTexture} bumpMap={sideTexture} bumpScale={0.007} color="#724927" {...sharedProps} />
      <meshPhysicalMaterial attach="material-4" map={sideTexture} bumpMap={sideTexture} bumpScale={0.011} color="#8d6038" {...sharedProps} />
      <meshPhysicalMaterial attach="material-5" map={sideTexture} bumpMap={sideTexture} bumpScale={0.011} color="#8d6038" {...sharedProps} />
    </>
  );
}

/** World-space position for board cell [z][y][x] */
function worldPos(x: number, y: number, z: number): [number, number, number] {
  return [
    (x - 1.5) * CELL_SPACING,
    (z - 1.5) * LAYER_SPACING,
    (y - 1.5) * CELL_SPACING,
  ];
}

function ndcToPixels(point: THREE.Vector3, width: number, height: number) {
  return {
    x: (point.x * 0.5 + 0.5) * width,
    y: (-point.y * 0.5 + 0.5) * height,
  };
}

function distanceToScreenSegment(
  point: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number }
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 1e-6) {
    const px = point.x - start.x;
    const py = point.y - start.y;
    return Math.sqrt(px * px + py * py);
  }

  const t = THREE.MathUtils.clamp(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / lenSq,
    0,
    1
  );
  const closestX = start.x + dx * t;
  const closestY = start.y + dy * t;
  const distX = point.x - closestX;
  const distY = point.y - closestY;
  return Math.sqrt(distX * distX + distY * distY);
}

/** Static rendered piece */
function Piece({
  x,
  y,
  z,
  player,
  isWinning,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  isWinning: boolean;
  theme: ThemeConfig;
}) {
  const [wx, wy, wz] = worldPos(x, y, z);
  const mat = player === 1 ? theme.player1 : theme.player2;
  const color = isWinning ? theme.winColor[player - 1] : mat.color;
  const roughness = isWinning ? 0.0 : mat.roughness;
  const emissiveIntensity = isWinning
    ? Math.max(1.5, mat.baseEmissiveIntensity * 1.5)
    : mat.baseEmissiveIntensity;
  return (
    <mesh position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshPhysicalMaterial
        color={color}
        emissive={emissiveIntensity > 0 ? color : "#000000"}
        emissiveIntensity={emissiveIntensity}
        roughness={roughness}
        metalness={mat.metalness}
        iridescence={mat.iridescence ?? 0}
        iridescenceIOR={mat.iridescenceIOR ?? 1.5}
      />
    </mesh>
  );
}

/** Last-placed ball with a continuous heartbeat (scale + emissive pulse) */
function PulsePiece({
  x,
  y,
  z,
  player,
  isWinning,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  isWinning: boolean;
  theme: ThemeConfig;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const [wx, wy, wz] = worldPos(x, y, z);
  const mat = player === 1 ? theme.player1 : theme.player2;
  const color = isWinning ? theme.winColor[player - 1] : mat.color;

  useFrame(({ clock }) => {
    if (!meshRef.current || !matRef.current) return;
    // ~0.75 Hz heartbeat: smooth 0→1→0 cycle
    const t = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.5);
    meshRef.current.scale.setScalar(1.0 + pulse * 0.08);
    matRef.current.emissiveIntensity = 0.2 + pulse * 0.5;
  });

  return (
    <mesh ref={meshRef} position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshPhysicalMaterial
        ref={matRef}
        color={color}
        emissive={color}
        emissiveIntensity={0.3}
        roughness={isWinning ? 0.1 : mat.roughness}
        metalness={mat.metalness}
        iridescence={mat.iridescence ?? 0}
        iridescenceIOR={mat.iridescenceIOR ?? 1.5}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Camera shake — briefly offsets camera position on landing impact
// ---------------------------------------------------------------------------

interface CameraShakeProps {
  trigger: number; // increment to fire a shake
}

function CameraShake({ trigger }: CameraShakeProps) {
  const { camera } = useThree();
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (trigger === 0) return;
    tweenRef.current?.kill();

    // Capture current camera position as the baseline for this shake.
    // This preserves the latest orbit/zoom state and prevents snapping back.
    const origin = camera.position.clone();
    const obj = { t: 0 };
    tweenRef.current = gsap.to(obj, {
      t: 1,
      duration: 0.45,
      ease: "power2.out",
      onUpdate: () => {
        const decay = Math.exp(-obj.t * 10);
        const freq = 40;
        camera.position.x = origin.x + Math.sin(obj.t * freq) * 0.06 * decay;
        camera.position.y = origin.y + Math.cos(obj.t * freq * 1.3) * 0.04 * decay;
      },
      onComplete: () => {
        camera.position.copy(origin);
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  return null;
}

// ---------------------------------------------------------------------------
// Landing sparks — burst of small quads shooting outward from the impact point
// ---------------------------------------------------------------------------

interface SparksProps {
  position: [number, number, number];
  color: string;
  id: number; // increment to remount and replay
}

const SPARK_COUNT = 16;

function Sparks({ position, color, id }: SparksProps) {
  type SparkData = {
    ref: React.RefObject<THREE.Mesh | null>;
    dir: THREE.Vector3;
  };

  const sparks = useRef<SparkData[]>(
    Array.from({ length: SPARK_COUNT }, () => ({
      ref: { current: null } as React.RefObject<THREE.Mesh | null>,
      dir: new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 0.8 + 0.4,
        Math.random() * 2 - 1
      ).normalize(),
    }))
  );

  useEffect(() => {
    // Reset all spark meshes to origin, then animate outward
    sparks.current.forEach(({ ref, dir }) => {
      if (!ref.current) return;
      ref.current.position.set(...position);
      ref.current.visible = true;
      const speed = 0.8 + Math.random() * 1.2;
      const obj = { t: 0 };
      gsap.to(obj, {
        t: 1,
        duration: 0.5 + Math.random() * 0.3,
        ease: "power2.out",
        onUpdate: () => {
          if (!ref.current) return;
          ref.current.position.set(
            position[0] + dir.x * speed * obj.t,
            position[1] + dir.y * speed * obj.t - 4.9 * obj.t * obj.t * 0.1,
            position[2] + dir.z * speed * obj.t
          );
          (ref.current.material as THREE.MeshStandardMaterial).opacity =
            1 - obj.t;
        },
        onComplete: () => {
          if (ref.current) ref.current.visible = false;
        },
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <>
      {sparks.current.map((spark, i) => (
        <mesh key={i} ref={spark.ref as React.RefObject<THREE.Mesh>} visible={false}>
          <boxGeometry args={[0.06, 0.06, 0.06]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.5}
            transparent
            opacity={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
  );
}

/** Piece that animates falling from PREVIEW_Y down to its target position with a bounce */
function FallingPiece({
  x,
  y,
  z,
  player,
  onDone,
  onLand,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  onDone: () => void;
  onLand?: () => void;
  theme: ThemeConfig;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [wx, wyTarget, wz] = worldPos(x, y, z);
  const onDoneRef = useRef(onDone);
  const onLandRef = useRef(onLand);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    onLandRef.current = onLand;
  }, [onLand]);

  useEffect(() => {
    if (!meshRef.current) return;
    const obj = { y: PREVIEW_Y };
    const layerBlend = THREE.MathUtils.clamp(z / (BOARD_SIZE - 1), 0, 1);
    const layerBounceScale = THREE.MathUtils.lerp(0.8, 1.0, layerBlend);
    const dropDistance = Math.max(0, PREVIEW_Y - wyTarget);
    const dropBlend = THREE.MathUtils.clamp(dropDistance / (LAYER_SPACING * (BOARD_SIZE - 1)), 0, 1);
    const bounceHeight =
      z === 0 ? 0 : Math.min(0.2, BALL_RADIUS * 0.34) * layerBounceScale;
    const collisionDip =
      z === 0
        ? 0
        : Math.max(0, Math.min(STACK_GAP - STACK_COLLISION_CLEARANCE, STACK_GAP * 0.92)) * layerBounceScale;
    const fallDuration = z === 0 ? 0.66 : THREE.MathUtils.lerp(0.62, 0.78, dropBlend);
    const updateY = () => {
      if (meshRef.current) {
        meshRef.current.position.y = obj.y;
      }
    };

    const tween = gsap.timeline();
    tween.to(obj, {
      y: wyTarget,
      duration: fallDuration,
      ease: "power2.in",
      onUpdate: updateY,
      onComplete: () => {
        onLandRef.current?.();
      },
    });

    if (collisionDip > 0) {
      tween.to(obj, {
        y: wyTarget - collisionDip,
        duration: 0.09,
        ease: "power2.out",
        onUpdate: updateY,
      });
    }

    if (bounceHeight > 0) {
      tween
        .to(obj, {
          y: wyTarget + bounceHeight,
          duration: 0.22,
          ease: "sine.out",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget - collisionDip * 0.35,
          duration: 0.2,
          ease: "sine.inOut",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget + bounceHeight * 0.22,
          duration: 0.16,
          ease: "sine.out",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget,
          duration: 0.2,
          ease: "sine.inOut",
          onUpdate: updateY,
          onComplete: () => {
            onDoneRef.current();
          },
        });
    } else {
      tween.to(obj, {
        y: wyTarget,
        duration: 0,
        onUpdate: updateY,
        onComplete: () => {
          onDoneRef.current();
        },
      });
    }

    return () => {
      tween.kill();
    };
  }, [wyTarget, z]);

  const mat = player === 1 ? theme.player1 : theme.player2;
  return (
    <mesh ref={meshRef} position={[wx, PREVIEW_Y, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshPhysicalMaterial
        color={mat.color}
        emissive={mat.baseEmissiveIntensity > 0 ? mat.color : "#000000"}
        emissiveIntensity={mat.baseEmissiveIntensity}
        roughness={mat.roughness}
        metalness={mat.metalness}
        iridescence={mat.iridescence ?? 0}
        iridescenceIOR={mat.iridescenceIOR ?? 1.5}
      />
    </mesh>
  );
}

/** Planet theme — static piece with Earth or Mars texture loaded via TextureLoader */
function PlanetPiece({
  x,
  y,
  z,
  player,
  isWinning,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  isWinning: boolean;
  theme: ThemeConfig;
}) {
  const [wx, wy, wz] = worldPos(x, y, z);
  const mat = player === 1 ? theme.player1 : theme.player2;
  const texUrl = player === 1 ? EARTH_TEXTURE_URL : MARS_TEXTURE_URL;
  const texture = useLoader(THREE.TextureLoader, texUrl);
  const emissiveIntensity = isWinning
    ? Math.max(1.5, mat.baseEmissiveIntensity * 1.5)
    : mat.baseEmissiveIntensity;
  return (
    <mesh position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 64, 64]} />
      <meshStandardMaterial
        map={isWinning ? null : texture}
        color={isWinning ? theme.winColor[player - 1] : "#ffffff"}
        emissive={emissiveIntensity > 0 ? (isWinning ? theme.winColor[player - 1] : mat.color) : "#000000"}
        emissiveIntensity={emissiveIntensity}
        roughness={isWinning ? 0.0 : mat.roughness}
        metalness={mat.metalness}
      />
    </mesh>
  );
}

/** Planet theme — last-placed piece with heartbeat pulse and texture */
function PlanetPulsePiece({
  x,
  y,
  z,
  player,
  isWinning,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  isWinning: boolean;
  theme: ThemeConfig;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const [wx, wy, wz] = worldPos(x, y, z);
  const mat = player === 1 ? theme.player1 : theme.player2;
  const texUrl = player === 1 ? EARTH_TEXTURE_URL : MARS_TEXTURE_URL;
  const texture = useLoader(THREE.TextureLoader, texUrl);

  useFrame(({ clock }) => {
    if (!meshRef.current || !matRef.current) return;
    const t = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.5);
    meshRef.current.scale.setScalar(1.0 + pulse * 0.08);
    matRef.current.emissiveIntensity = 0.2 + pulse * 0.5;
  });

  return (
    <mesh ref={meshRef} position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 64, 64]} />
      <meshStandardMaterial
        ref={matRef}
        map={isWinning ? null : texture}
        color={isWinning ? theme.winColor[player - 1] : "#ffffff"}
        emissive={mat.color}
        emissiveIntensity={0.3}
        roughness={isWinning ? 0.1 : mat.roughness}
        metalness={mat.metalness}
      />
    </mesh>
  );
}

/** Planet theme — falling piece animation with texture */
function PlanetFallingPiece({
  x,
  y,
  z,
  player,
  onDone,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  onDone: () => void;
  theme: ThemeConfig;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [wx, wyTarget, wz] = worldPos(x, y, z);
  const onDoneRef = useRef(onDone);
  const texUrl = player === 1 ? EARTH_TEXTURE_URL : MARS_TEXTURE_URL;
  const texture = useLoader(THREE.TextureLoader, texUrl);
  const mat = player === 1 ? theme.player1 : theme.player2;

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!meshRef.current) return;
    const obj = { y: PREVIEW_Y };
    const layerBlend = THREE.MathUtils.clamp(z / (BOARD_SIZE - 1), 0, 1);
    const layerBounceScale = THREE.MathUtils.lerp(0.8, 1.0, layerBlend);
    const dropDistance = Math.max(0, PREVIEW_Y - wyTarget);
    const dropBlend = THREE.MathUtils.clamp(dropDistance / (LAYER_SPACING * (BOARD_SIZE - 1)), 0, 1);
    const bounceHeight =
      z === 0 ? 0 : Math.min(0.2, BALL_RADIUS * 0.34) * layerBounceScale;
    const collisionDip =
      z === 0
        ? 0
        : Math.max(0, Math.min(STACK_GAP - STACK_COLLISION_CLEARANCE, STACK_GAP * 0.92)) * layerBounceScale;
    const fallDuration = z === 0 ? 1.02 : THREE.MathUtils.lerp(0.94, 1.1, dropBlend);
    const updateY = () => {
      if (meshRef.current) {
        meshRef.current.position.y = obj.y;
      }
    };

    const tween = gsap.timeline();
    tween.to(obj, {
      y: wyTarget,
      duration: fallDuration,
      ease: "power2.in",
      onUpdate: updateY,
    });

    if (collisionDip > 0) {
      tween.to(obj, {
        y: wyTarget - collisionDip,
        duration: 0.11,
        ease: "power2.out",
        onUpdate: updateY,
      });
    }

    if (bounceHeight > 0) {
      tween
        .to(obj, {
          y: wyTarget + bounceHeight,
          duration: 0.24,
          ease: "sine.out",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget - collisionDip * 0.35,
          duration: 0.21,
          ease: "sine.inOut",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget + bounceHeight * 0.22,
          duration: 0.17,
          ease: "sine.out",
          onUpdate: updateY,
        })
        .to(obj, {
          y: wyTarget,
          duration: 0.21,
          ease: "sine.inOut",
          onUpdate: updateY,
          onComplete: () => {
            onDoneRef.current();
          },
        });
    } else {
      tween.to(obj, {
        y: wyTarget,
        duration: 0,
        onUpdate: updateY,
        onComplete: () => {
          onDoneRef.current();
        },
      });
    }

    return () => {
      tween.kill();
    };
  }, [wyTarget, z]);

  return (
    <mesh ref={meshRef} position={[wx, PREVIEW_Y, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 64, 64]} />
      <meshStandardMaterial
        map={texture}
        color="#ffffff"
        emissive={mat.baseEmissiveIntensity > 0 ? mat.color : "#000000"}
        emissiveIntensity={mat.baseEmissiveIntensity}
        roughness={mat.roughness}
        metalness={mat.metalness}
      />
    </mesh>
  );
}


/** Planet theme — preview piece floating above the hovered/selected column */
function PlanetPreviewBall({
  player,
  theme,
  opacity,
}: {
  player: Player;
  theme: ThemeConfig;
  opacity: number;
}) {
  const texUrl = player === 1 ? EARTH_TEXTURE_URL : MARS_TEXTURE_URL;
  const texture = useLoader(THREE.TextureLoader, texUrl);
  const mat = player === 1 ? theme.player1 : theme.player2;
  return (
    <mesh position={[0, PREVIEW_Y, 0]}>
      <sphereGeometry args={[BALL_RADIUS, 64, 64]} />
      <meshStandardMaterial
        map={texture}
        color="#ffffff"
        emissive={mat.color}
        emissiveIntensity={Math.max(0.3, mat.baseEmissiveIntensity)}
        roughness={mat.roughness}
        metalness={mat.metalness}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
}

/** Interactive column: visual rod + hover highlight driven by scene-level ray detection */
function Column({
  x,
  y,
  currentPlayer,
  isHovered,
  isAnimating,
  previewOpacity,
  theme,
  woodRodTexture,
  rodPatternTexture,
  planetRodTexture,
}: {
  x: number;
  y: number;
  currentPlayer: Player;
  isHovered: boolean;
  isAnimating: boolean;
  previewOpacity: number;
  theme: ThemeConfig;
  woodRodTexture: THREE.Texture | null;
  rodPatternTexture: THREE.Texture | null;
  planetRodTexture: THREE.Texture | null;
}) {
  const wx = (x - 1.5) * CELL_SPACING;
  const wz = (y - 1.5) * CELL_SPACING;
  // Rod spans from just below layer 0 to just above layer 3
  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const mat = currentPlayer === 1 ? theme.player1 : theme.player2;
  const color = mat.color;
  const isClassicWoodRod = theme.id === "classic" && woodRodTexture !== null;
  const isCyber = theme.id === "cyber";
  const isPlanet = theme.id === "planet";
  const hasPatternRod = isCyber && rodPatternTexture !== null;
  const hasPlanetRodTexture = isPlanet && planetRodTexture !== null;
  const cyberMix = ((x * 11 + y * 7) % 9) / 8;
  const cyberRodTint = new THREE.Color("#5f72ff").lerp(new THREE.Color("#ffd27a"), cyberMix).getStyle();
  const cyberCoreColor = new THREE.Color("#8eb0ff").lerp(new THREE.Color("#ffe1a5"), Math.min(1, cyberMix + 0.18)).getStyle();
  const planetGlowColor = "#9f988b";
  const planetCoreColor = "#8a8478";
  // Base pad sits just above the board top (rod bottom = -rodHeight/2)
  const basePadY = -rodHeight / 2 + 0.03;

  return (
    <group position={[wx, 0, wz]}>
      {/* Narrow visible rod — varnished wood with clearcoat */}
      <mesh>
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodHeight, 16]} />
        <meshPhysicalMaterial
          map={
            isClassicWoodRod
              ? woodRodTexture ?? undefined
              : hasPatternRod
                ? rodPatternTexture ?? undefined
                : hasPlanetRodTexture
                  ? planetRodTexture ?? undefined
                : undefined
          }
          bumpMap={
            isClassicWoodRod
              ? woodRodTexture ?? undefined
              : hasPatternRod
                ? rodPatternTexture ?? undefined
                : hasPlanetRodTexture
                  ? planetRodTexture ?? undefined
                : undefined
          }
          bumpScale={isClassicWoodRod ? 0.008 : hasPatternRod ? 0.012 : hasPlanetRodTexture ? 0.012 : 0}
          reflectivity={isClassicWoodRod ? 0 : 0.5}
          envMapIntensity={isClassicWoodRod ? 0 : 1}
          color={
            isClassicWoodRod
              ? (isHovered ? "#8d5b36" : theme.rodMaterial.color)
              : hasPatternRod
                ? (isHovered ? "#fbe8ff" : cyberRodTint)
                : hasPlanetRodTexture
                  ? (isHovered ? "#d8cfbd" : "#9e9685")
              : isPlanet
                ? (isHovered ? "#cdc4b1" : theme.rodMaterial.color)
                : (isHovered ? color : theme.rodMaterial.color)
          }
          emissive={
            isHovered
              ? (isClassicWoodRod ? "#000000" : isCyber ? cyberRodTint : isPlanet ? planetGlowColor : color)
              : (theme.rodMaterial.emissive ?? "#000000")
          }
          emissiveIntensity={
            isHovered
              ? (isClassicWoodRod ? 0 : (isCyber ? 0.72 : isPlanet ? 0.14 : 0.2))
              : (theme.rodMaterial.emissiveIntensity ?? 0)
          }
          roughness={isClassicWoodRod ? Math.max(0.74, theme.rodMaterial.roughness) : theme.rodMaterial.roughness}
          metalness={theme.rodMaterial.metalness}
          clearcoat={theme.rodMaterial.clearcoat}
          clearcoatRoughness={theme.rodMaterial.clearcoatRoughness}
          transmission={theme.rodMaterial.transmission}
          thickness={theme.rodMaterial.thickness ?? 0}
          ior={theme.rodMaterial.ior ?? 1.5}
          iridescence={isCyber ? 0.7 : 0}
          iridescenceIOR={isCyber ? 1.25 : 1.5}
          iridescenceThicknessRange={isCyber ? [120, 680] : [100, 400]}
          transparent={theme.rodMaterial.transmission > 0 || theme.rodMaterial.opacity < 1}
          opacity={
            isHovered
              ? Math.min(theme.rodMaterial.opacity + (isPlanet ? 0.24 : 0.15), 1)
              : theme.rodMaterial.opacity
          }
        />
      </mesh>
      {isCyber && (
        <>
          {/* Central signal core to break the single-color rod look */}
          <mesh>
            <cylinderGeometry args={[ROD_RADIUS * 0.35, ROD_RADIUS * 0.35, rodHeight * 0.98, 10]} />
            <meshStandardMaterial
              color={cyberCoreColor}
              emissive={cyberCoreColor}
              emissiveIntensity={0.9}
              roughness={0.2}
              metalness={0.1}
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>
        </>
      )}
      {isPlanet && (
        <>
          {/* Smooth inner glow core */}
          <mesh>
            <cylinderGeometry args={[ROD_RADIUS * 0.34, ROD_RADIUS * 0.34, rodHeight * 0.96, 12]} />
            <meshStandardMaterial
              color={planetCoreColor}
              emissive={planetCoreColor}
              emissiveIntensity={isHovered ? 0.22 : 0.06}
              roughness={0.2}
              metalness={0.05}
              transparent
              opacity={isHovered ? 0.16 : 0.1}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <cylinderGeometry args={[ROD_RADIUS * 0.84, ROD_RADIUS * 0.84, rodHeight * 0.99, 20, 1, true]} />
            <meshStandardMaterial
              color={planetGlowColor}
              emissive={planetGlowColor}
              emissiveIntensity={isHovered ? 0.12 : 0.03}
              roughness={0.45}
              metalness={0.02}
              transparent
              opacity={isHovered ? 0.06 : 0.03}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Subtle top/bottom accents */}
          {[-1, 1].map((dir, idx) => (
            <mesh key={`planet-cap-${idx}`} position={[0, dir * rodHeight * 0.487, 0]}>
              <sphereGeometry args={[ROD_RADIUS * 0.52, 16, 16]} />
              <meshStandardMaterial
                color="#9f998d"
                emissive="#6e685c"
                emissiveIntensity={isHovered ? 0.14 : 0.03}
                roughness={0.6}
                metalness={0.05}
                transparent
                opacity={isHovered ? 0.3 : 0.22}
                depthWrite={false}
              />
            </mesh>
          ))}
        </>
      )}
      {/* Column area base pad — glowing footprint showing which column is targeted */}
      {isHovered && (
        <mesh position={[0, basePadY, 0]}>
              <boxGeometry args={[CELL_SPACING * 0.66, 0.04, CELL_SPACING * 0.66]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.6}
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Preview piece floating above the column on hover, hidden while a ball is falling */}
      {isHovered && !isAnimating && (
        theme.id === "planet" ? (
          <PlanetPreviewBall player={currentPlayer} theme={theme} opacity={previewOpacity} />
        ) : (
          <mesh position={[0, PREVIEW_Y, 0]}>
            <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={Math.max(0.3, mat.baseEmissiveIntensity)}
              roughness={mat.roughness}
              metalness={mat.metalness}
              transparent
              opacity={previewOpacity}
            />
          </mesh>
        )
      )}
    </group>
  );
}

interface FallingPieceState {
  x: number;
  y: number;
  z: number;
  player: Player;
  id: number;
}

interface LastPlacedPieceState {
  x: number;
  y: number;
  z: number;
  player: Player;
}

function isRenderedPieceInBoard(
  board: GameState["board"],
  piece: Pick<FallingPieceState, "x" | "y" | "z" | "player"> | null
): boolean {
  if (!piece) return false;
  return getCellState(board, piece.x, piece.y, piece.z) === piece.player;
}

/** Piece in a reach line — blinks faster to draw attention */
function ReachPiece({
  x,
  y,
  z,
  player,
  theme,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  theme: ThemeConfig;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const [wx, wy, wz] = worldPos(x, y, z);
  const mat = player === 1 ? theme.player1 : theme.player2;

  useFrame(({ clock }) => {
    if (!meshRef.current || !matRef.current) return;
    const t = clock.getElapsedTime();
    // ~3 Hz blink: clear, rapid pulse to signal urgency
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 3.0);
    meshRef.current.scale.setScalar(1.0 + pulse * 0.12);
    matRef.current.emissiveIntensity = 0.4 + pulse * 1.2;
  });

  return (
    <mesh ref={meshRef} position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        ref={matRef}
        color={mat.color}
        emissive={mat.color}
        emissiveIntensity={0.5}
        roughness={mat.roughness}
        metalness={mat.metalness}
      />
    </mesh>
  );
}

/** Semi-transparent guide piece shown at win / block positions in assist mode */
function GhostPiece({
  x,
  y,
  z,
  isWin,
}: {
  x: number;
  y: number;
  z: number;
  /** true = current player's winning move (gold), false = blocking move (orange) */
  isWin: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const [wx, wy, wz] = worldPos(x, y, z);
  const color = isWin ? "#fbbf24" : "#f97316";

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    const t = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2.0);
    matRef.current.opacity = 0.35 + pulse * 0.25;
    matRef.current.emissiveIntensity = 0.3 + pulse * 0.7;
  });

  return (
    <mesh position={[wx, wy, wz]}>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={color}
        emissiveIntensity={0.5}
        transparent
        opacity={0.5}
        roughness={0.15}
        metalness={0.4}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Cyber theme atmospheric data rain (vertical falling light streaks) */
function DataRain({ count = 70 }: { count?: number }) {
  type Drop = {
    x: number;
    y: number;
    z: number;
    speed: number;
    length: number;
    color: string;
  };

  const topY = 10;
  const bottomY = -3;
  const area = 18;
  const colorSet = ["#ff7a2a", "#ff9a5a", "#38d9ff", "#7de8ff"];

  const dropsRef = useRef<Drop[]>(
    Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * area,
      y: Math.random() * (topY - bottomY) + bottomY,
      z: (Math.random() - 0.5) * area,
      speed: 2.6 + Math.random() * 3.2,
      length: 0.35 + Math.random() * 1.2,
      color: colorSet[i % colorSet.length],
    }))
  );

  const meshRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame((_, delta) => {
    for (let i = 0; i < dropsRef.current.length; i++) {
      const drop = dropsRef.current[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      drop.y -= drop.speed * delta;
      if (drop.y < bottomY) {
        drop.y = topY + Math.random() * 4;
        drop.x = (Math.random() - 0.5) * area;
        drop.z = (Math.random() - 0.5) * area;
      }
      mesh.position.set(drop.x, drop.y, drop.z);
    }
  });

  return (
    <group>
      {dropsRef.current.map((drop, i) => (
        <mesh
          key={`rain-${i}`}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          position={[drop.x, drop.y, drop.z]}
          scale={[1, drop.length, 1]}
        >
          <boxGeometry args={[0.02, 0.7, 0.02]} />
          <meshStandardMaterial
            color={drop.color}
            emissive={drop.color}
            emissiveIntensity={0.95}
            roughness={0.2}
            metalness={0.1}
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Cyber theme background panels and floor guides for a futuristic interior look */
function CyberBackdrop() {
  const panelData = [
    { pos: [-6.2, 2.4, -9.5], size: [3.2, 5.0], color: "#2b3f70", emissive: "#5c7fff" },
    { pos: [-2.2, 1.8, -9.2], size: [2.6, 3.8], color: "#3a2a65", emissive: "#9b72ff" },
    { pos: [2.0, 2.2, -9.3], size: [3.0, 4.6], color: "#2d355f", emissive: "#61b0ff" },
    { pos: [6.0, 2.0, -9.4], size: [2.4, 4.0], color: "#4a2d57", emissive: "#ffb76f" },
  ] as const;

  return (
    <group>
      {panelData.map((panel, i) => (
        <group key={`cyber-bg-panel-${i}`} position={panel.pos}>
          <mesh>
            <planeGeometry args={panel.size} />
            <meshStandardMaterial
              color={panel.color}
              emissive={panel.emissive}
              emissiveIntensity={0.22}
              roughness={0.72}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[panel.size[0] * 0.92, panel.size[1] * 0.9]} />
            <meshBasicMaterial color={panel.emissive} transparent opacity={0.12} />
          </mesh>
        </group>
      ))}

      <mesh position={[0, -3.0, -8.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 10]} />
        <meshStandardMaterial color="#1a2948" emissive="#345a9c" emissiveIntensity={0.12} roughness={0.82} metalness={0.06} />
      </mesh>

    </group>
  );
}

/** Applies per-theme WebGL renderer settings (tone mapping exposure) inside the Canvas context */
function RendererSettings() {
  const { gl } = useThree();
  const { theme } = useTheme();
  useLayoutEffect(() => {
    gl.toneMappingExposure = theme.toneMappingExposure ?? 1.0;
  }, [gl, theme]);
  return null;
}

/** Inner scene rendered inside <Canvas> */
function Board3DScene({ gameState, onMove, assistMode, isAiTurn }: Board3DProps) {
  const { board, currentPlayer, status, winningLine } = gameState;
  const isPlaying = status === "playing";

  // Compute assist info when assist mode is active and game is in progress
  const assistInfo = useMemo(() => {
    if (!assistMode || !isPlaying) return null;
    return getAssistInfo(board, currentPlayer);
  }, [assistMode, board, currentPlayer, isPlaying]);

  const [fallingPiece, setFallingPiece] =
    useState<FallingPieceState | null>(null);

  const [lastPlacedPiece, setLastPlacedPiece] =
    useState<LastPlacedPieceState | null>(null);

  const [hoveredColumn, setHoveredColumn] = useState<{ x: number; y: number } | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<number | null>(null);

  // Camera shake + sparks state
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [sparks, setSparks] = useState<{ pos: [number, number, number]; color: string; id: number } | null>(null);

  // Sound
  const { playLand, playWin, playSelect, playConfirm } = useSound();

  // Fire win sound once when game transitions to a win state
  const prevStatusRef = useRef(status);
  useEffect(() => {
    if (prevStatusRef.current === "playing" && (status === "player1_wins" || status === "player2_wins")) {
      playWin();
    }
    prevStatusRef.current = status;
  }, [status, playWin]);

  // Keep a ref in sync so useFrame can read without stale closure
  const hoveredColumnRef = useRef<{ x: number; y: number } | null>(null);
  const renderedHoveredColumnRef = useRef<{ x: number; y: number } | null>(null);
  const selectedColumnRef = useRef<number | null>(null);
  const suppressClickAfterTouchRef = useRef(false);
  const boardRef = useRef(board);
  const isPlayingRef = useRef(isPlaying);
  const isAiTurnRef = useRef(!!isAiTurn);
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isAiTurnRef.current = !!isAiTurn; }, [isAiTurn]);
  useEffect(() => { selectedColumnRef.current = selectedColumn; }, [selectedColumn]);
  useLayoutEffect(() => { renderedHoveredColumnRef.current = hoveredColumn; }, [hoveredColumn]);

  // Keep transient animation/pulse state synced to the authoritative board.
  // This prevents ghost balls after undo, including undo right after a winning move.
  useLayoutEffect(() => {
    if (fallingPiece && !isRenderedPieceInBoard(board, fallingPiece)) {
      setFallingPiece((current) => (current?.id === fallingPiece.id ? null : current));
    }
    if (lastPlacedPiece && !isRenderedPieceInBoard(board, lastPlacedPiece)) {
      setLastPlacedPiece(null);
    }
  }, [board, fallingPiece, lastPlacedPiece]);

  useEffect(() => {
    if (isPlaying && !isAiTurn) return;
    selectedColumnRef.current = null;
    setSelectedColumn(null);
  }, [isAiTurn, isPlaying]);

  // Track whether the latest board change was triggered by a human click.
  // When true the human-click path already set fallingPiece, so the board-diff
  // effect below must not start a second animation for the same cell.
  const humanMoveRef = useRef(false);

  // Track the previous board snapshot to detect newly placed pieces.
  const prevBoardRef = useRef(board);

  // Animate the piece that was just placed — works for both human and AI moves.
  // useLayoutEffect runs before the browser paint, so the static Piece rendered
  // at the final position is immediately hidden by the FallingPiece in the same
  // commit, preventing a one-frame flash of the ball appearing at the bottom.
  useLayoutEffect(() => {
    const prevBoard = prevBoardRef.current;
    prevBoardRef.current = board;
    if (prevBoard === board) return;

    // Detect board reset (no pieces) — clear last-placed pulse indicator.
    let hasPiece = false;
    outer: for (let z = 0; z < BOARD_SIZE; z++) {
      for (let y = 0; y < BOARD_SIZE; y++) {
        for (let x = 0; x < BOARD_SIZE; x++) {
          if (getCellState(board, x, y, z) !== 0) { hasPiece = true; break outer; }
        }
      }
    }
    if (!hasPiece) {
      setLastPlacedPiece(null);
      return;
    }

    // Human moves are already handled by handleColumnClick; skip them here.
    if (humanMoveRef.current) {
      humanMoveRef.current = false;
      return;
    }

    // AI (or any non-human) move: find the newly placed cell and animate it.
    for (let z = 0; z < BOARD_SIZE; z++) {
      for (let y = 0; y < BOARD_SIZE; y++) {
        for (let x = 0; x < BOARD_SIZE; x++) {
          const oldCell = getCellState(prevBoard, x, y, z);
          const newCell = getCellState(board, x, y, z);
          if (oldCell === 0 && newCell !== 0) {
            setFallingPiece({ x, y, z, player: newCell as Player, id: Date.now() });
            return;
          }
        }
      }
    }
  }, [board]);

  const { camera, mouse, gl } = useThree();

  // Ref to OrbitControls instance — used to disable camera during single-finger touch.
  const orbitControlsRef = useRef<React.ElementRef<typeof OrbitControls>>(null);

  // Track pointer drag to prevent a column click from firing after an OrbitControls drag.
  const isDraggingRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const DRAG_THRESHOLD = 5; // pixels

  useEffect(() => {
    const canvas = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      // Reset at the start of each press. We intentionally do NOT reset in onPointerUp
      // because the click event fires after pointerup — resetting there would clear the
      // flag before handleBoardClick can read it.
      isDraggingRef.current = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (pointerDownPosRef.current) {
        const dx = e.clientX - pointerDownPosRef.current.x;
        const dy = e.clientY - pointerDownPosRef.current.y;
        if (Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD) {
          isDraggingRef.current = true;
        }
      }
    };
    const onPointerUp = () => {
      pointerDownPosRef.current = null;
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
    };
  }, [gl]);

  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;

  const pickColumnFromClient = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      const pointer = {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
      if (pointer.x < 0 || pointer.y < 0 || pointer.x > rect.width || pointer.y > rect.height) {
        return null;
      }

      const center = new THREE.Vector3(0, 0, 0).project(camera);
      const stepX = new THREE.Vector3(CELL_SPACING, 0, 0).project(camera);
      const stepZ = new THREE.Vector3(0, 0, CELL_SPACING).project(camera);
      const centerPx = ndcToPixels(center, rect.width, rect.height);
      const stepXPx = ndcToPixels(stepX, rect.width, rect.height);
      const stepZPx = ndcToPixels(stepZ, rect.width, rect.height);
      const threshold = Math.max(
        28,
        Math.min(
          Math.hypot(stepXPx.x - centerPx.x, stepXPx.y - centerPx.y),
          Math.hypot(stepZPx.x - centerPx.x, stepZPx.y - centerPx.y)
        ) * 0.48
      );

      let bestCol: { x: number; y: number } | null = null;
      let bestDist = threshold;

      for (let gx = 0; gx < BOARD_SIZE; gx++) {
        for (let gy = 0; gy < BOARD_SIZE; gy++) {
          const wx = (gx - 1.5) * CELL_SPACING;
          const wz = (gy - 1.5) * CELL_SPACING;

          const topPoint = new THREE.Vector3(wx, PREVIEW_Y, wz).project(camera);
          const bottomPoint = new THREE.Vector3(wx, -rodHeight / 2, wz).project(camera);

          if (topPoint.z < -1 || topPoint.z > 1 || bottomPoint.z < -1 || bottomPoint.z > 1) {
            continue;
          }

          const topPx = ndcToPixels(topPoint, rect.width, rect.height);
          const bottomPx = ndcToPixels(bottomPoint, rect.width, rect.height);
          const dist = distanceToScreenSegment(pointer, topPx, bottomPx);

          if (dist < bestDist) {
            bestDist = dist;
            bestCol = { x: gx, y: gy };
          }
        }
      }

      if (bestCol !== null && getDropZ(boardRef.current, bestCol.x, bestCol.y) === -1) {
        return null;
      }

      return bestCol;
    },
    [camera, gl, rodHeight]
  );

  // Per-frame hover: pick the column whose rendered rod/preview line is closest to the
  // pointer in screen space, so the selected column matches what the player visually sees.
  useFrame(({ size }) => {
    if (!isPlayingRef.current || isAiTurnRef.current) {
      if (hoveredColumnRef.current !== null) {
        hoveredColumnRef.current = null;
        setHoveredColumn(null);
        document.body.style.cursor = "auto";
      }
      return;
    }

    const pointer = {
      x: (mouse.x * 0.5 + 0.5) * size.width,
      y: (-mouse.y * 0.5 + 0.5) * size.height,
    };

    const center = new THREE.Vector3(0, 0, 0).project(camera);
    const stepX = new THREE.Vector3(CELL_SPACING, 0, 0).project(camera);
    const stepZ = new THREE.Vector3(0, 0, CELL_SPACING).project(camera);
    const centerPx = ndcToPixels(center, size.width, size.height);
    const stepXPx = ndcToPixels(stepX, size.width, size.height);
    const stepZPx = ndcToPixels(stepZ, size.width, size.height);
    const threshold = Math.max(
      28,
      Math.min(
        Math.hypot(stepXPx.x - centerPx.x, stepXPx.y - centerPx.y),
        Math.hypot(stepZPx.x - centerPx.x, stepZPx.y - centerPx.y)
      ) * 0.48
    );

    let bestCol: { x: number; y: number } | null = null;
    let bestDist = threshold;

    for (let gx = 0; gx < BOARD_SIZE; gx++) {
      for (let gy = 0; gy < BOARD_SIZE; gy++) {
        const wx = (gx - 1.5) * CELL_SPACING;
        const wz = (gy - 1.5) * CELL_SPACING;

        const topPoint = new THREE.Vector3(wx, PREVIEW_Y, wz).project(camera);
        const bottomPoint = new THREE.Vector3(wx, -rodHeight / 2, wz).project(camera);

        if (topPoint.z < -1 || topPoint.z > 1 || bottomPoint.z < -1 || bottomPoint.z > 1) {
          continue;
        }

        const topPx = ndcToPixels(topPoint, size.width, size.height);
        const bottomPx = ndcToPixels(bottomPoint, size.width, size.height);
        const dist = distanceToScreenSegment(pointer, topPx, bottomPx);

        if (dist < bestDist) {
          bestDist = dist;
          bestCol = { x: gx, y: gy };
        }
      }
    }

    // Disallow hover on full columns
    if (bestCol !== null && getDropZ(boardRef.current, bestCol.x, bestCol.y) === -1) {
      bestCol = null;
    }

    const prev = hoveredColumnRef.current;
    const changed =
      (prev === null) !== (bestCol === null) ||
      prev?.x !== bestCol?.x ||
      prev?.y !== bestCol?.y;

    if (changed) {
      hoveredColumnRef.current = bestCol;
      setHoveredColumn(bestCol);
      document.body.style.cursor = bestCol ? "pointer" : "auto";
    }
  });

  const winSet = new Set(
    (winningLine ?? []).map(([wx, wy, wz]) => `${wx},${wy},${wz}`)
  );

  const handleColumnClick = useCallback(
    (x: number, y: number, z: number) => {
      humanMoveRef.current = true;
      setFallingPiece({ x, y, z, player: currentPlayer, id: Date.now() });
      onMove({ x, y, z });
    },
    [currentPlayer, onMove]
  );

  // Keep a stable ref to handleColumnClick so the touch effect below doesn't
  // need to re-register listeners every time currentPlayer changes.
  const handleColumnClickRef = useRef(handleColumnClick);
  useEffect(() => { handleColumnClickRef.current = handleColumnClick; }, [handleColumnClick]);

  // Touch controls for mobile/tablet:
  //  • 1st tap on column  → select + preview (semi-transparent)
  //  • 2nd tap same column → confirm and place piece
  //  • tap different column → move selection preview
  //  • 2-finger swipe/pinch → camera control via OrbitControls
  //
  // Strategy: listen in the *capture* phase so our handler runs before OrbitControls'
  // bubble-phase listeners. Setting enabled=false there prevents OrbitControls from
  // calling preventDefault on the touch event, which in turn lets the browser
  // synthesise the pointer events that R3F uses to keep `mouse` up-to-date.
  useEffect(() => {
    const canvas = gl.domElement;
    let touchStartPos: { x: number; y: number } | null = null;
    let touchMoved = false;
    const TAP_MOVE_THRESHOLD = 8;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // Single finger: tap-to-select/confirm mode.
        const t = e.touches[0];
        touchStartPos = { x: t.clientX, y: t.clientY };
        touchMoved = false;
        suppressClickAfterTouchRef.current = true;
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = false;
      } else {
        touchStartPos = null;
        touchMoved = false;
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchStartPos || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - touchStartPos.x;
      const dy = t.clientY - touchStartPos.y;
      if (Math.sqrt(dx * dx + dy * dy) > TAP_MOVE_THRESHOLD) {
        touchMoved = true;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        touchStartPos = null;
        touchMoved = false;
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
        return;
      }

      if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;

      const endedTouch = e.changedTouches[0];
      const isTap = Boolean(touchStartPos) && !touchMoved;
      touchStartPos = null;
      touchMoved = false;

      if (!isTap || !endedTouch) return;
      if (!isPlayingRef.current || isAiTurnRef.current) return;

      const col = pickColumnFromClient(endedTouch.clientX, endedTouch.clientY);
      if (!col) return;

      const dropZ = getDropZ(boardRef.current, col.x, col.y);
      if (dropZ === -1) return;

      const nextSelectedIndex = columnToIndex(col.x, col.y);
      if (selectedColumnRef.current === nextSelectedIndex) {
        playConfirm();
        selectedColumnRef.current = null;
        setSelectedColumn(null);
        handleColumnClickRef.current(col.x, col.y, dropZ);
        return;
      }

      selectedColumnRef.current = nextSelectedIndex;
      setSelectedColumn(nextSelectedIndex);
      playSelect();
    };

    const onTouchCancel = () => {
      touchStartPos = null;
      touchMoved = false;
      if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
    };

    // Capture phase ensures we run before OrbitControls' bubble-phase handlers.
    canvas.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    canvas.addEventListener("touchmove", onTouchMove, { passive: true });
    canvas.addEventListener("touchend",   onTouchEnd,   { passive: true });
    canvas.addEventListener("touchcancel", onTouchCancel,  { passive: true });
    return () => {
      canvas.removeEventListener("touchstart", onTouchStart, { capture: true });
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend",   onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [gl, pickColumnFromClient, playConfirm, playSelect]);

  // Build a stable click handler that forwards the click to the currently hovered column.
  // Hover detection (useFrame above) already identifies the nearest column via ray-to-axis
  // distance, so reading hoveredColumnRef here is always consistent with what the player sees.
  const handleBoardClick = useCallback(() => {
    if (suppressClickAfterTouchRef.current) {
      suppressClickAfterTouchRef.current = false;
      return;
    }
    if (!isPlayingRef.current) return;
    if (isAiTurnRef.current) return;
    if (isDraggingRef.current) return;
    const col = renderedHoveredColumnRef.current;
    if (!col) return;
    const dropZ = getDropZ(boardRef.current, col.x, col.y);
    if (dropZ !== -1) handleColumnClick(col.x, col.y, dropZ);
  }, [handleColumnClick]);

  // Handle desktop clicks directly on the canvas so we do not need a hidden
  // scene mesh that can interfere with post-processing in classic mode.
  useEffect(() => {
    const canvas = gl.domElement;
    const onClick = () => {
      handleBoardClick();
    };
    canvas.addEventListener("click", onClick);
    return () => {
      canvas.removeEventListener("click", onClick);
    };
  }, [gl, handleBoardClick]);

  const { theme } = useTheme();
  const handleFallingPieceLand = useCallback(
    (piece: FallingPieceState) => {
      if (!isRenderedPieceInBoard(boardRef.current, piece)) return;

      playLand();
      setShakeTrigger((n) => n + 1);
      const [wx, wy, wz] = worldPos(piece.x, piece.y, piece.z);
      const mat = piece.player === 1 ? theme.player1 : theme.player2;
      setSparks({ pos: [wx, wy, wz], color: mat.color, id: Date.now() });
    },
    [playLand, theme.player1, theme.player2]
  );

  const handleFallingPieceDone = useCallback(
    (piece: FallingPieceState) => {
      const pieceStillExists = isRenderedPieceInBoard(boardRef.current, piece);

      if (pieceStillExists) {
        if (theme.id === "planet") {
          playLand();
          setShakeTrigger((n) => n + 1);
          const [wx, wy, wz] = worldPos(piece.x, piece.y, piece.z);
          const mat = piece.player === 1 ? theme.player1 : theme.player2;
          setSparks({ pos: [wx, wy, wz], color: mat.color, id: Date.now() });
        }

        setLastPlacedPiece({
          x: piece.x,
          y: piece.y,
          z: piece.z,
          player: piece.player,
        });
      }

      setFallingPiece((current) => (current?.id === piece.id ? null : current));
    },
    [playLand, theme.id, theme.player1, theme.player2]
  );

  const { lighting, bloom, vignette, ssao } = theme;
  const boardTopY = -(1.5 * LAYER_SPACING) - BALL_RADIUS;
  const boardThickness = theme.id === "classic" ? CLASSIC_CAP_THICKNESS : BOARD_THICKNESS;
  const boardCenterY = boardTopY - boardThickness / 2;
  const planetSurfaceY = boardTopY - 0.04;
  const classicPlinthCenterY =
    boardTopY - boardThickness - CLASSIC_PLINTH_THICKNESS / 2 + CLASSIC_PLINTH_LIFT;
  const contactShadowY =
    theme.id === "classic"
      ? classicPlinthCenterY - CLASSIC_PLINTH_THICKNESS / 2
      : theme.id === "planet"
        ? planetSurfaceY - 0.02
        : boardCenterY - boardThickness / 2;

  /** Procedural wood grain texture — only created for the classic theme */
  const woodTopTexture = useMemo(() => {
    if (theme.id !== "classic") return null;
    return getOrCreateProceduralTexture("wood-top-classic", () =>
      createWoodTexture({ variant: "top", tone: "classic" })
    );
  }, [theme.id]);
  const woodSideTexture = useMemo(() => {
    if (theme.id !== "classic") return null;
    return getOrCreateProceduralTexture("wood-side-smoked", () =>
      createWoodTexture({ variant: "side", tone: "smoked" })
    );
  }, [theme.id]);
  const rodPatternTexture = useMemo(() => {
    if (theme.id === "cyber") {
      return getOrCreateProceduralTexture("rod-cyber", () =>
        createRodPatternTexture("cyber")
      );
    }
    return null;
  }, [theme.id]);
  const planetRodTexture = useMemo(() => {
    if (theme.id !== "planet") return null;
    return getOrCreateProceduralTexture("rod-planet", createPlanetRodTexture);
  }, [theme.id]);
  const moonFadeTexture = useMemo(() => {
    if (theme.id !== "planet") return null;
    return getOrCreateProceduralTexture("moon-fade", createGroundFadeTexture);
  }, [theme.id]);
  const moonTexture = useLoader(THREE.TextureLoader, MOON_TEXTURE_URL);
  const spaceBgTexture = useLoader(THREE.TextureLoader, SPACE_BG_URL);
  const moonBaseTexture = useMemo(() => moonTexture.clone(), [moonTexture]);
  const moonDetailTexture = useMemo(() => moonTexture.clone(), [moonTexture]);

  useEffect(() => {
    moonBaseTexture.wrapS = THREE.RepeatWrapping;
    moonBaseTexture.wrapT = THREE.RepeatWrapping;
    moonBaseTexture.repeat.set(6.6, 6.6);
    moonBaseTexture.rotation = Math.PI * 0.04;
    moonBaseTexture.anisotropy = 32;
    moonBaseTexture.colorSpace = THREE.SRGBColorSpace;
    moonBaseTexture.needsUpdate = true;

    moonDetailTexture.wrapS = THREE.RepeatWrapping;
    moonDetailTexture.wrapT = THREE.RepeatWrapping;
    moonDetailTexture.repeat.set(16, 16);
    moonDetailTexture.rotation = -Math.PI * 0.09;
    moonDetailTexture.anisotropy = 32;
    moonDetailTexture.colorSpace = THREE.SRGBColorSpace;
    moonDetailTexture.needsUpdate = true;

    return () => {
      moonBaseTexture.dispose();
      moonDetailTexture.dispose();
    };
  }, [moonBaseTexture, moonDetailTexture]);

  useEffect(() => {
    spaceBgTexture.colorSpace = THREE.SRGBColorSpace;
    spaceBgTexture.needsUpdate = true;
  }, [spaceBgTexture]);

  useEffect(() => {
    type IdleCb = (deadline?: { timeRemaining: () => number }) => void;
    const idleHost = globalThis as Window & typeof globalThis;
    const runIdle = (cb: IdleCb): number => {
      if (typeof idleHost.requestIdleCallback === "function") {
        return idleHost.requestIdleCallback(() => cb());
      }
      return globalThis.setTimeout(() => cb(), 0);
    };
    const cancelIdle = (id: number) => {
      if (typeof idleHost.cancelIdleCallback === "function") {
        idleHost.cancelIdleCallback(id);
      } else {
        globalThis.clearTimeout(id);
      }
    };

    const tasks: Array<() => void> = [
      () => getOrCreateProceduralTexture("wood-top-classic", () => createWoodTexture({ variant: "top", tone: "classic" })),
      () => getOrCreateProceduralTexture("wood-side-smoked", () => createWoodTexture({ variant: "side", tone: "smoked" })),
      () => getOrCreateProceduralTexture("rod-cyber", () => createRodPatternTexture("cyber")),
      () => getOrCreateProceduralTexture("rod-planet", createPlanetRodTexture),
    ];

    let canceled = false;
    let idleHandle = 0;
    let i = 0;

    const step = () => {
      if (canceled || i >= tasks.length) return;
      tasks[i++]();
      idleHandle = runIdle(step);
    };

    idleHandle = runIdle(step);
    return () => {
      canceled = true;
      cancelIdle(idleHandle);
    };
  }, []);

  return (
    <>
      {/* Apply per-theme renderer settings (tone mapping exposure etc.) */}
      <RendererSettings />

      {/* Scene background: environment skybox for planet theme, solid color otherwise */}
      {!theme.useEnvironmentBackground && (
        <color attach="background" args={[theme.sceneBackground]} />
      )}

      {/* Cyber atmosphere: slight fog + animated vertical data streaks */}
      {theme.id === "cyber" && (
        <>
          <fog attach="fog" args={["#1a2c4f", 9, 24]} />
          <CyberBackdrop />
          <DataRain />
        </>
      )}

      {/* Procedural starfield for space/planet theme */}
      {theme.useStars && (
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      )}

      {/* Environment map for metallic piece reflections; also used as skybox for planet theme */}
      <Environment preset={theme.environmentPreset} background={theme.useEnvironmentBackground ?? false} environmentIntensity={theme.environmentIntensity ?? 1} />
      {theme.id === "planet" && (
        <mesh>
          <sphereGeometry args={[95, 48, 32]} />
          <meshBasicMaterial map={spaceBgTexture} side={THREE.BackSide} depthWrite={false} />
        </mesh>
      )}

      {/* Dynamic lighting based on theme */}
      <ambientLight intensity={lighting.ambientIntensity} />
      {lighting.hemisphereIntensity ? (
        <hemisphereLight
          intensity={lighting.hemisphereIntensity}
          color={lighting.hemisphereSkyColor ?? "#ffffff"}
          groundColor={lighting.hemisphereGroundColor ?? "#666666"}
        />
      ) : null}
      <directionalLight
        position={[8, 12, 8]}
        intensity={lighting.directionalIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        color={lighting.directionalColor}
      />
      {lighting.directional2Intensity !== null && lighting.directional2Intensity !== undefined && (
        <directionalLight
          position={[-6, 10, -8]}
          intensity={lighting.directional2Intensity}
          color={lighting.directional2Color ?? "#ffffff"}
        />
      )}
      <pointLight position={[-8, 4, -6]} color={lighting.pointLight1Color} intensity={lighting.pointLight1Intensity} />
      <pointLight position={[6, -4, 6]} color={lighting.pointLight2Color} intensity={lighting.pointLight2Intensity} />
      {theme.id === "planet" && (
        <>
          {/* Top-down fill to keep board/rods readable from overhead camera angles */}
          <hemisphereLight
            intensity={0.3}
            color="#d7e8ff"
            groundColor="#1a2748"
          />
          <directionalLight
            position={[0, 20, 0]}
            intensity={0.55}
            color="#ffe0b0"
          />
        </>
      )}
      {/* Hidden overhead sun light for planet mode (placed high above camera framing) */}
      {theme.id === "planet" && (
        <pointLight
          position={[0, 44, 0]}
          color="#ffd18f"
          intensity={1.6}
          distance={180}
          decay={2}
        />
      )}

      {/* Base board */}
      {theme.id === "classic" && woodTopTexture && woodSideTexture && (
        <mesh position={[0, classicPlinthCenterY, 0]} receiveShadow castShadow>
          <boxGeometry
            args={[
              CELL_SPACING * 3 + CLASSIC_PLINTH_PADDING,
              CLASSIC_PLINTH_THICKNESS,
              CELL_SPACING * 3 + CLASSIC_PLINTH_PADDING,
            ]}
          />
          <ClassicWoodMaterials
            topTexture={woodTopTexture}
            sideTexture={woodSideTexture}
            color="#c79a63"
            roughness={0.9}
            metalness={0}
            clearcoat={0}
            clearcoatRoughness={1}
          />
        </mesh>
      )}
      {theme.id !== "planet" && (
        <mesh
          position={[0, boardCenterY, 0]}
          receiveShadow
          castShadow
        >
          <boxGeometry
            args={[
              CELL_SPACING * 3 + BOARD_PADDING,
              boardThickness,
              CELL_SPACING * 3 + BOARD_PADDING,
            ]}
          />
          {theme.id === "classic" && woodTopTexture && woodSideTexture ? (
            <ClassicWoodMaterials
              topTexture={woodTopTexture}
              sideTexture={woodSideTexture}
              color="#d6a872"
              roughness={theme.boardMaterial.roughness}
              metalness={theme.boardMaterial.metalness}
              clearcoat={theme.boardMaterial.clearcoat}
              clearcoatRoughness={theme.boardMaterial.clearcoatRoughness}
            />
          ) : (
            <meshPhysicalMaterial
              color={theme.boardMaterial.color}
              emissive={theme.boardMaterial.emissive ?? "#000000"}
              emissiveIntensity={theme.boardMaterial.emissiveIntensity ?? 0}
              roughness={theme.boardMaterial.roughness}
              metalness={theme.boardMaterial.metalness}
              transmission={theme.boardMaterial.transmission}
              thickness={theme.boardMaterial.thickness ?? 0}
              ior={theme.boardMaterial.ior ?? 1.5}
              clearcoat={theme.boardMaterial.clearcoat}
              clearcoatRoughness={theme.boardMaterial.clearcoatRoughness}
              transparent={theme.boardMaterial.transmission > 0 || theme.boardMaterial.opacity < 1}
              opacity={theme.boardMaterial.opacity}
            />
          )}
        </mesh>
      )}

      {/* Contact shadow directly under the board */}
      {theme.id === "planet" && (
        <>
          {/* Large moon terrain plane avoids sphere-pole UV stretching and platform look */}
          <mesh position={[0, planetSurfaceY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[MOON_GROUND_SIZE, MOON_GROUND_SIZE, 1, 1]} />
            <meshStandardMaterial
              map={moonBaseTexture}
              bumpMap={moonBaseTexture}
              alphaMap={moonFadeTexture ?? undefined}
              bumpScale={0.22}
              color="#dfe3ea"
              emissive="#4f5f78"
              emissiveIntensity={0.01}
              roughness={0.92}
              metalness={0.0}
              transparent
              alphaTest={0.03}
            />
          </mesh>
          {/* High-frequency detail layer to reduce blur impression */}
          <mesh position={[0, planetSurfaceY + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[MOON_GROUND_SIZE, MOON_GROUND_SIZE, 1, 1]} />
            <meshStandardMaterial
              map={moonDetailTexture}
              alphaMap={moonFadeTexture ?? undefined}
              color="#c7ccd6"
              roughness={0.95}
              metalness={0}
              transparent
              opacity={0.2}
              blending={THREE.MultiplyBlending}
              depthWrite={false}
              alphaTest={0.03}
            />
          </mesh>
        </>
      )}
      <ContactShadows
        position={[
          0,
          contactShadowY,
          0,
        ]}
        opacity={theme.id === "classic" ? 0.22 : 0.4}
        blur={theme.boardMaterial.roughness >= 0.9 ? 0.5 : 2}
        scale={theme.id === "planet" ? 17.5 : 10}
      />

      {/* 16 visual columns — one per (x, y) grid position */}
      {Array.from({ length: BOARD_SIZE }, (_, x) =>
        Array.from({ length: BOARD_SIZE }, (_, y) => {
          const idx = columnToIndex(x, y);
          const isSelected = selectedColumn === idx;
          const hoverMatches = hoveredColumn?.x === x && hoveredColumn?.y === y;
          const isTargeted = isPlaying && (selectedColumn !== null ? isSelected : hoverMatches);
          return (
            <Column
              key={`col-${x}-${y}`}
              x={x}
              y={y}
              currentPlayer={currentPlayer}
              isHovered={isTargeted}
              isAnimating={fallingPiece !== null}
              previewOpacity={isSelected ? 0.5 : 0.7}
              theme={theme}
              woodRodTexture={woodSideTexture}
              rodPatternTexture={rodPatternTexture}
              planetRodTexture={planetRodTexture}
            />
          );
        })
      )}

      {/* Static pieces already on the board */}
      {Array.from({ length: BOARD_SIZE }, (_, z) =>
        Array.from({ length: BOARD_SIZE }, (_, y) =>
          Array.from({ length: BOARD_SIZE }, (_, x) => {
            const cell = getCellState(board, x, y, z);
            if (cell === 0) return null;
            // Skip the cell being animated — FallingPiece renders there instead
            if (
              fallingPiece &&
              fallingPiece.x === x &&
              fallingPiece.y === y &&
              fallingPiece.z === z
            )
              return null;
            // Skip the last-placed piece — PulsePiece renders there instead
            if (
              lastPlacedPiece &&
              lastPlacedPiece.x === x &&
              lastPlacedPiece.y === y &&
              lastPlacedPiece.z === z
            )
              return null;
            // In assist mode, render reach / threat pieces with a faster pulse
            const key = `${x},${y},${z}`;
            if (
              assistInfo &&
              (assistInfo.reachCells.has(key) || assistInfo.threatCells.has(key))
            ) {
              return (
                <ReachPiece
                  key={`reach-${x}-${y}-${z}`}
                  x={x}
                  y={y}
                  z={z}
                  player={cell as Player}
                  theme={theme}
                />
              );
            }
            const pieceProps = {
              key: `piece-${x}-${y}-${z}`,
              x, y, z,
              player: cell as Player,
              isWinning: winSet.has(key),
              theme,
            };
            return theme.id === "planet"
              ? <PlanetPiece {...pieceProps} />
              : <Piece {...pieceProps} />;
          })
        )
      )}

      {/* Assist mode: ghost pieces for winning / blocking positions */}
      {assistInfo?.winMoves.map(([x, y, z]) => (
        <GhostPiece key={`win-${x}-${y}-${z}`} x={x} y={y} z={z} isWin={true} />
      ))}
      {assistInfo?.blockMoves.map(([x, y, z]) => (
        <GhostPiece key={`block-${x}-${y}-${z}`} x={x} y={y} z={z} isWin={false} />
      ))}

      {/* Falling piece animation for the most recent player move */}
      {fallingPiece && (
        theme.id === "planet" ? (
          <PlanetFallingPiece
            key={fallingPiece.id}
            x={fallingPiece.x}
            y={fallingPiece.y}
            z={fallingPiece.z}
            player={fallingPiece.player}
            onDone={() => handleFallingPieceDone(fallingPiece)}
            theme={theme}
          />
        ) : (
          <FallingPiece
            key={fallingPiece.id}
            x={fallingPiece.x}
            y={fallingPiece.y}
            z={fallingPiece.z}
            player={fallingPiece.player}
            onLand={() => handleFallingPieceLand(fallingPiece)}
            onDone={() => handleFallingPieceDone(fallingPiece)}
            theme={theme}
          />
        )
      )}

      {/* Camera shake effect on piece landing */}
      <CameraShake trigger={shakeTrigger} />

      {/* Landing spark particles */}
      {sparks && (
        <Sparks
          key={`sparks-${sparks.id}`}
          position={sparks.pos}
          color={sparks.color}
          id={sparks.id}
        />
      )}

      {/* Heartbeat pulse on the last-placed ball */}
      {lastPlacedPiece && (
        theme.id === "planet" ? (
          <PlanetPulsePiece
            x={lastPlacedPiece.x}
            y={lastPlacedPiece.y}
            z={lastPlacedPiece.z}
            player={lastPlacedPiece.player}
            isWinning={winSet.has(
              `${lastPlacedPiece.x},${lastPlacedPiece.y},${lastPlacedPiece.z}`
            )}
            theme={theme}
          />
        ) : (
          <PulsePiece
            x={lastPlacedPiece.x}
            y={lastPlacedPiece.y}
            z={lastPlacedPiece.z}
            player={lastPlacedPiece.player}
            isWinning={winSet.has(
              `${lastPlacedPiece.x},${lastPlacedPiece.y},${lastPlacedPiece.z}`
            )}
            theme={theme}
          />
        )
      )}

      {/* Horizontal grid markers at each layer */}
      {Array.from({ length: BOARD_SIZE }, (_, z) => (
        <gridHelper
          key={`grid-${z}`}
          args={[CELL_SPACING * 3, 3, theme.gridColor1, theme.gridColor2]}
          position={[0, (z - 1.5) * LAYER_SPACING, 0]}
        />
      ))}

      <OrbitControls ref={orbitControlsRef} enablePan={false} minDistance={8} maxDistance={30} />

      {/* Post-processing: bloom + vignette driven by theme; SSAO for toy-depth themes.
          multisampling re-enables MSAA inside the offscreen post-process pass, fixing jagged edges. */}
      <EffectComposer multisampling={4} enableNormalPass={ssao.enabled}>
        <Bloom
          intensity={bloom.intensity}
          luminanceThreshold={bloom.luminanceThreshold}
          luminanceSmoothing={bloom.luminanceSmoothing}
        />
        <Vignette eskil={false} offset={vignette.offset} darkness={vignette.darkness} />
        {ssao.enabled ? (
          <SSAO
            radius={ssao.radius}
            intensity={ssao.intensity}
            bias={ssao.bias}
          />
        ) : <></>}
      </EffectComposer>
    </>
  );
}

export function Board3D({ gameState, onMove, assistMode, isAiTurn }: Board3DProps) {
  return (
    <div style={{ width: "100%", height: "580px" }}>
      <Canvas
        camera={{ position: [7, 7, 10], fov: 45 }}
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      >
        <Suspense fallback={null}>
          <Board3DScene gameState={gameState} onMove={onMove} assistMode={assistMode} isAiTurn={isAiTurn} />
        </Suspense>
      </Canvas>
    </div>
  );
}
