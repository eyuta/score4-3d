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

// y position of each layer's center: (z - 1.5) * LAYER_SPACING
// Preview ball sits just above the rod tip (rod top + 1 ball diameter + small gap)
const PREVIEW_Y = 1.5 * LAYER_SPACING + 2 * BALL_RADIUS + 0.3;

const BOARD_THICKNESS = 0.3;
const BOARD_PADDING = 1.2;
const BOARD_Y_OFFSET = 0.15; // gap between rods bottom and board top

/** Planet theme texture paths (served from public/textures/planets/) */
const EARTH_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/planets/earth_atmos_2048.jpg`;
const MARS_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/planets/mars_1k_color.jpg`;

/**
 * Generates a procedural mahogany/walnut wood grain texture using the Canvas 2D API.
 * The grain runs along the X axis (left-to-right when the board is viewed from above).
 * Returns a THREE.CanvasTexture ready to be used as a `map` on a material.
 */
function createWoodTexture(): THREE.CanvasTexture {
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

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W; // maps to board X (left-right when viewed from top)
      const v = py / H; // maps to board Z (front-back)

      // Per-row warp gives each "fiber column" a slightly different drift
      const fiberWarp = (hash(Math.floor(v * 22), 0) - 0.5) * 0.09;
      // Fine micro-noise adds texture detail
      const microNoise = (hash(u * 88, v * 7) - 0.5) * 0.06;

      // Main annular rings — grain running along X (U direction)
      const rings = Math.sin((u + fiberWarp + microNoise) * Math.PI * 20);
      const ringVal = (rings + 1) * 0.5;

      // Broad swirl noise for organic figure
      const swirl = hash(u * 9 + v * 4, v * 6 - u * 3) * 0.18;

      const t = Math.max(0, Math.min(1, ringVal * 0.7 + swirl + 0.08));

      // Rich mahogany/walnut palette: dark reddish-brown → warm caramel
      const r = Math.round(88 + t * 100); // 88 → 188
      const g = Math.round(40 + t * 58);  // 40 → 98
      const b = Math.round(12 + t * 22);  // 12 → 34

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
  tex.repeat.set(2, 2);
  tex.anisotropy = 16; // reduce blurring at glancing angles
  return tex;
}

/** World-space position for board cell [z][y][x] */
function worldPos(x: number, y: number, z: number): [number, number, number] {
  return [
    (x - 1.5) * CELL_SPACING,
    (z - 1.5) * LAYER_SPACING,
    (y - 1.5) * CELL_SPACING,
  ];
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
  const originRef = useRef<THREE.Vector3 | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (trigger === 0) return;
    tweenRef.current?.kill();

    // Capture current camera position as the baseline
    if (!originRef.current) originRef.current = camera.position.clone();
    const origin = originRef.current.clone();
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
    const tween = gsap.to(obj, {
      y: wyTarget,
      duration: 0.7,
      ease: z === 0 ? "power2.out" : "elastic.out(1, 0.75)",
      onUpdate: () => {
        if (meshRef.current) {
          meshRef.current.position.y = obj.y;
        }
      },
      onComplete: () => {
        onLandRef.current?.();
        onDoneRef.current();
      },
    });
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
    const tween = gsap.to(obj, {
      y: wyTarget,
      duration: 1.2,
      ease: z === 0 ? "power2.out" : "elastic.out(1, 0.5)",
      onUpdate: () => {
        if (meshRef.current) {
          meshRef.current.position.y = obj.y;
        }
      },
      onComplete: () => {
        onDoneRef.current();
      },
    });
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


/** Planet theme — preview piece floating above the hovered column */
function PlanetPreviewBall({ player, theme }: { player: Player; theme: ThemeConfig }) {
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
        opacity={0.7}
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
  theme,
}: {
  x: number;
  y: number;
  currentPlayer: Player;
  isHovered: boolean;
  isAnimating: boolean;
  theme: ThemeConfig;
}) {
  const wx = (x - 1.5) * CELL_SPACING;
  const wz = (y - 1.5) * CELL_SPACING;
  // Rod spans from just below layer 0 to just above layer 3
  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const mat = currentPlayer === 1 ? theme.player1 : theme.player2;
  const color = mat.color;
  // Base pad sits just above the board top (rod bottom = -rodHeight/2)
  const basePadY = -rodHeight / 2 + 0.03;

  return (
    <group position={[wx, 0, wz]}>
      {/* Narrow visible rod — varnished wood with clearcoat */}
      <mesh>
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodHeight, 16]} />
        <meshPhysicalMaterial
          color={isHovered ? color : theme.rodMaterial.color}
          emissive={isHovered ? color : (theme.rodMaterial.emissive ?? "#000000")}
          emissiveIntensity={isHovered ? 0.2 : (theme.rodMaterial.emissiveIntensity ?? 0)}
          roughness={theme.rodMaterial.roughness}
          metalness={theme.rodMaterial.metalness}
          clearcoat={theme.rodMaterial.clearcoat}
          clearcoatRoughness={theme.rodMaterial.clearcoatRoughness}
          transmission={theme.rodMaterial.transmission}
          thickness={theme.rodMaterial.thickness ?? 0}
          ior={theme.rodMaterial.ior ?? 1.5}
          transparent={theme.rodMaterial.transmission > 0 || theme.rodMaterial.opacity < 1}
          opacity={isHovered ? Math.min(theme.rodMaterial.opacity + 0.15, 1) : theme.rodMaterial.opacity}
        />
      </mesh>
      {/* Column area base pad — glowing footprint showing which column is targeted */}
      {isHovered && (
        <mesh position={[0, basePadY, 0]}>
          <boxGeometry args={[CELL_SPACING * 0.92, 0.04, CELL_SPACING * 0.92]} />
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
          <PlanetPreviewBall player={currentPlayer} theme={theme} />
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
              opacity={0.7}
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

  // Camera shake + sparks state
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [sparks, setSparks] = useState<{ pos: [number, number, number]; color: string; id: number } | null>(null);

  // Sound
  const { playLand, playWin } = useSound();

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
  const boardRef = useRef(board);
  const isPlayingRef = useRef(isPlaying);
  const isAiTurnRef = useRef(!!isAiTurn);
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isAiTurnRef.current = !!isAiTurn; }, [isAiTurn]);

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

  const { camera, raycaster, mouse, gl } = useThree();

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

  // Per-frame hover: find the column whose vertical axis is closest to the camera ray.
  // Ray-to-axis distance is computed analytically, so it works from any camera angle
  // including shallow (side) views where box raycasting causes outer columns to occlude
  // the inner four center columns.
  useFrame(() => {
    if (!isPlayingRef.current || isAiTurnRef.current) {
      if (hoveredColumnRef.current !== null) {
        hoveredColumnRef.current = null;
        setHoveredColumn(null);
        document.body.style.cursor = "auto";
      }
      return;
    }

    raycaster.setFromCamera(mouse, camera);
    const ray = raycaster.ray;

    // n = rayDir × (0,1,0) — perpendicular to both the ray and the vertical column axis
    const n = new THREE.Vector3().crossVectors(ray.direction, new THREE.Vector3(0, 1, 0));
    const nLen = n.length();

    let bestCol: { x: number; y: number } | null = null;
    let bestDist = CELL_SPACING / 2; // accept only the nearest column within half a cell

    for (let gx = 0; gx < BOARD_SIZE; gx++) {
      for (let gy = 0; gy < BOARD_SIZE; gy++) {
        const wx = (gx - 1.5) * CELL_SPACING;
        const wz = (gy - 1.5) * CELL_SPACING;

        let dist: number;
        if (nLen < 1e-6) {
          // Ray is nearly vertical — distance is the XZ offset of the ray origin from the column
          const dx = ray.origin.x - wx;
          const dz = ray.origin.z - wz;
          dist = Math.sqrt(dx * dx + dz * dz);
        } else {
          // Distance between the camera ray (infinite line) and the column's vertical axis
          // Formula: |(Q - P) · n| / |n|  where P = ray origin, Q = column base
          const toAxis = new THREE.Vector3(wx - ray.origin.x, -ray.origin.y, wz - ray.origin.z);
          dist = Math.abs(toAxis.dot(n)) / nLen;
        }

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

  // Touch controls for iPad / mobile:
  //  • 1-finger drag  → snap-preview then drop on release (magnet UX)
  //  • 2-finger swipe → camera orbit   (OrbitControls handles this)
  //  • pinch          → camera zoom    (OrbitControls handles this)
  //
  // Strategy: listen in the *capture* phase so our handler runs before OrbitControls'
  // bubble-phase listeners. Setting enabled=false there prevents OrbitControls from
  // calling preventDefault on the touch event, which in turn lets the browser
  // synthesise the pointer events that R3F uses to keep `mouse` up-to-date.
  useEffect(() => {
    const canvas = gl.domElement;
    let touchActive = false; // single-touch gesture is in progress

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // Single finger: take over from OrbitControls for piece placement.
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = false;
        touchActive = true;
      } else {
        // Two or more fingers: hand control back to OrbitControls for camera.
        touchActive = false;
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchActive) return;
      if (e.touches.length > 0) {
        // Finger count increased from 1 to 2+ — switch to camera mode.
        touchActive = false;
        if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
        return;
      }
      // All fingers lifted — re-enable camera for next gesture.
      touchActive = false;
      if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;

      // Drop the piece only when the finger was dragged (not a simple tap).
      // Simple taps generate a synthetic click event which handleBoardClick handles.
      if (isDraggingRef.current && isPlayingRef.current && !isAiTurnRef.current) {
        const col = hoveredColumnRef.current;
        if (col) {
          const dropZ = getDropZ(boardRef.current, col.x, col.y);
          if (dropZ !== -1) handleColumnClickRef.current(col.x, col.y, dropZ);
        }
      }
    };

    // Capture phase ensures we run before OrbitControls' bubble-phase handlers.
    canvas.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    canvas.addEventListener("touchend",   onTouchEnd,   { passive: true });
    canvas.addEventListener("touchcancel", onTouchEnd,  { passive: true });
    return () => {
      canvas.removeEventListener("touchstart", onTouchStart, { capture: true });
      canvas.removeEventListener("touchend",   onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [gl]);

  // Build a stable click handler that forwards the click to the currently hovered column.
  // Hover detection (useFrame above) already identifies the nearest column via ray-to-axis
  // distance, so reading hoveredColumnRef here is always consistent with what the player sees.
  const handleBoardClick = useCallback(() => {
    if (!isPlayingRef.current) return;
    if (isAiTurnRef.current) return;
    if (isDraggingRef.current) return;
    const col = hoveredColumnRef.current;
    if (!col) return;
    const dropZ = getDropZ(boardRef.current, col.x, col.y);
    if (dropZ !== -1) handleColumnClick(col.x, col.y, dropZ);
  }, [handleColumnClick]);

  const { theme } = useTheme();
  const { lighting, bloom, vignette, ssao } = theme;

  /** Procedural wood grain texture — only created for the classic theme */
  const woodTexture = useMemo(() => {
    if (theme.id !== "classic") return null;
    return createWoodTexture();
  }, [theme.id]);
  useEffect(() => () => { woodTexture?.dispose(); }, [woodTexture]);

  return (
    <>
      {/* Apply per-theme renderer settings (tone mapping exposure etc.) */}
      <RendererSettings />

      {/* Scene background: environment skybox for planet theme, solid color otherwise */}
      {!theme.useEnvironmentBackground && (
        <color attach="background" args={[theme.sceneBackground]} />
      )}

      {/* Procedural starfield for space/planet theme */}
      {theme.useStars && (
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      )}

      {/* Environment map for metallic piece reflections; also used as skybox for planet theme */}
      <Environment preset={theme.environmentPreset} background={theme.useEnvironmentBackground ?? false} environmentIntensity={theme.environmentIntensity ?? 1} />

      {/* Dynamic lighting based on theme */}
      <ambientLight intensity={lighting.ambientIntensity} />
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

      {/* Base board */}
      <mesh
        position={[
          0,
          -(1.5 * LAYER_SPACING) - BALL_RADIUS - BOARD_Y_OFFSET,
          0,
        ]}
        receiveShadow
      >
        <boxGeometry
          args={[
            CELL_SPACING * 3 + BOARD_PADDING,
            BOARD_THICKNESS,
            CELL_SPACING * 3 + BOARD_PADDING,
          ]}
        />
        <meshPhysicalMaterial
          map={woodTexture ?? undefined}
          color={woodTexture ? "#ffffff" : theme.boardMaterial.color}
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
      </mesh>

      {/* Contact shadow directly under the board */}
      <ContactShadows
        position={[
          0,
          -(1.5 * LAYER_SPACING) - BALL_RADIUS - BOARD_Y_OFFSET - BOARD_THICKNESS / 2,
          0,
        ]}
        opacity={0.4}
        blur={theme.boardMaterial.roughness >= 0.9 ? 0.5 : 2}
        scale={10}
      />

      {/* Single invisible click-capture box spanning the whole board.
          Hover detection is handled geometrically via ray-to-axis distance (see useFrame),
          so clicks are simply forwarded to the currently highlighted column. */}
      <mesh position={[0, 0, 0]} onClick={handleBoardClick}>
        <boxGeometry args={[CELL_SPACING * BOARD_SIZE, rodHeight, CELL_SPACING * BOARD_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* 16 visual columns — one per (x, y) grid position */}
      {Array.from({ length: BOARD_SIZE }, (_, x) =>
        Array.from({ length: BOARD_SIZE }, (_, y) => (
          <Column
            key={`col-${x}-${y}`}
            x={x}
            y={y}
            currentPlayer={currentPlayer}
            isHovered={
              isPlaying &&
              hoveredColumn?.x === x &&
              hoveredColumn?.y === y
            }
            isAnimating={fallingPiece !== null}
            theme={theme}
          />
        ))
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
            onDone={() => {
              // Play landing sound + camera shake + sparks
              playLand();
              setShakeTrigger((n) => n + 1);
              const [wx, wy, wz] = worldPos(fallingPiece.x, fallingPiece.y, fallingPiece.z);
              const mat = fallingPiece.player === 1 ? theme.player1 : theme.player2;
              setSparks({ pos: [wx, wy, wz], color: mat.color, id: Date.now() });
              setLastPlacedPiece({
                x: fallingPiece.x,
                y: fallingPiece.y,
                z: fallingPiece.z,
                player: fallingPiece.player,
              });
              setFallingPiece(null);
            }}
            theme={theme}
          />
        ) : (
          <FallingPiece
            key={fallingPiece.id}
            x={fallingPiece.x}
            y={fallingPiece.y}
            z={fallingPiece.z}
            player={fallingPiece.player}
            onLand={() => {
              // Play landing sound
              playLand();
              // Camera shake
              setShakeTrigger((n) => n + 1);
              // Spark burst at landing position
              const [wx, wy, wz] = worldPos(fallingPiece.x, fallingPiece.y, fallingPiece.z);
              const mat = fallingPiece.player === 1 ? theme.player1 : theme.player2;
              setSparks({ pos: [wx, wy, wz], color: mat.color, id: Date.now() });
            }}
            onDone={() => {
              setLastPlacedPiece({
                x: fallingPiece.x,
                y: fallingPiece.y,
                z: fallingPiece.z,
                player: fallingPiece.player,
              });
              setFallingPiece(null);
            }}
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
