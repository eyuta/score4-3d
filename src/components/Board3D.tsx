import { useCallback, useEffect, useRef, useState } from "react";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import gsap from "gsap";
import * as THREE from "three";
import type { GameState, Move, Player } from "../game/types";
import { BOARD_SIZE, getCellState, getDropZ } from "../game/board";

interface Board3DProps {
  gameState: GameState;
  onMove: (move: Move) => void;
}

const CELL_SPACING = 1.8;
const LAYER_SPACING = 2.2;
const BALL_RADIUS = 0.55;
const ROD_RADIUS = 0.06;

// y position of each layer's center: (z - 1.5) * LAYER_SPACING
// Layer 0: -3.3, Layer 1: -1.1, Layer 2: 1.1, Layer 3: 3.3
const PREVIEW_Y = (BOARD_SIZE - 1.5) * LAYER_SPACING; // just above the top layer (~5.5)

const PLAYER_COLORS: Record<Player, string> = {
  1: "#d4af37", // P1: Gold
  2: "#c0c0c0", // P2: Silver
};
const PLAYER_ROUGHNESS: Record<Player, number> = {
  1: 0.1,
  2: 0.15,
};
const WIN_COLOR = "#fbbf24";

const BOARD_THICKNESS = 0.3;
const BOARD_PADDING = 1.2;
const BOARD_Y_OFFSET = 0.15; // gap between rods bottom and board top

// Post-processing constants
const BLOOM_INTENSITY = 0.2;
const BLOOM_LUMINANCE_THRESHOLD = 0.6;
const BLOOM_LUMINANCE_SMOOTHING = 0.9;
const VIGNETTE_OFFSET = 0.3;
const VIGNETTE_DARKNESS = 0.6;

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
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  isWinning: boolean;
}) {
  const [wx, wy, wz] = worldPos(x, y, z);
  const color = isWinning ? WIN_COLOR : PLAYER_COLORS[player];
  const roughness = isWinning ? 0.1 : PLAYER_ROUGHNESS[player];
  return (
    <mesh position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        color={color}
        emissive={isWinning ? color : "#000000"}
        emissiveIntensity={isWinning ? 0.5 : 0}
        roughness={roughness}
        metalness={1.0}
      />
    </mesh>
  );
}

/** Piece that animates falling from PREVIEW_Y down to its target position with a bounce */
function FallingPiece({
  x,
  y,
  z,
  player,
  onDone,
}: {
  x: number;
  y: number;
  z: number;
  player: Player;
  onDone: () => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [wx, wyTarget, wz] = worldPos(x, y, z);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!meshRef.current) return;
    const obj = { y: PREVIEW_Y };
    const tween = gsap.to(obj, {
      y: wyTarget,
      duration: 0.6,
      ease: "elastic.out(1, 0.5)",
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
  }, [wyTarget]);

  return (
    <mesh ref={meshRef} position={[wx, PREVIEW_Y, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        color={PLAYER_COLORS[player]}
        roughness={PLAYER_ROUGHNESS[player]}
        metalness={1.0}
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
}: {
  x: number;
  y: number;
  currentPlayer: Player;
  isHovered: boolean;
}) {
  const wx = (x - 1.5) * CELL_SPACING;
  const wz = (y - 1.5) * CELL_SPACING;
  // Rod spans from just below layer 0 to just above layer 3
  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const color = PLAYER_COLORS[currentPlayer];

  return (
    <group position={[wx, 0, wz]}>
      {/* Narrow visible rod — varnished wood with clearcoat */}
      <mesh>
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodHeight, 16]} />
        <meshPhysicalMaterial
          color={isHovered ? color : "#5c4033"}
          emissive={isHovered ? color : "#000000"}
          emissiveIntensity={isHovered ? 0.2 : 0}
          roughness={0.35}
          metalness={0}
          clearcoat={1.0}
          clearcoatRoughness={0.1}
          transparent
          opacity={isHovered ? 0.95 : 0.8}
        />
      </mesh>
      {/* Preview piece floating above the column on hover */}
      {isHovered && (
        <mesh position={[0, PREVIEW_Y, 0]}>
          <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.3}
            roughness={PLAYER_ROUGHNESS[currentPlayer]}
            metalness={1.0}
            transparent
            opacity={0.7}
          />
        </mesh>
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

/** Inner scene rendered inside <Canvas> */
function Board3DScene({ gameState, onMove }: Board3DProps) {
  const { board, currentPlayer, status, winningLine } = gameState;
  const isPlaying = status === "playing";

  const [fallingPiece, setFallingPiece] =
    useState<FallingPieceState | null>(null);

  const [hoveredColumn, setHoveredColumn] = useState<{ x: number; y: number } | null>(null);

  // Keep a ref in sync so useFrame can read without stale closure
  const hoveredColumnRef = useRef<{ x: number; y: number } | null>(null);
  const boardRef = useRef(board);
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);

  const { camera, raycaster, mouse } = useThree();

  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const rodBottom = -(1.5 * LAYER_SPACING) - BALL_RADIUS;
  const rodTop = (BOARD_SIZE - 1.5) * LAYER_SPACING + BALL_RADIUS;
  // Each column "owns" a cell CELL_SPACING wide; half-width is the hover radius
  const HOVER_RADIUS = CELL_SPACING / 2;
  // Epsilon for detecting a near-vertical ray (XZ direction magnitude near zero)
  const MIN_DENOM = 1e-6;
  // Extra Y tolerance below/above rod ends so shallow-angle rays still register
  const ROD_Y_BUFFER_BELOW = 1; // one unit below the rod base
  const ROD_Y_BUFFER_ABOVE = 2; // two units above the rod top (preview piece)

  // Per-frame custom hover: find the column whose vertical axis is nearest to the mouse ray.
  // This replaces per-mesh hitbox cylinders, which caused outer columns to occlude inner ones
  // when the camera was at a shallow (side) angle.
  useFrame(() => {
    if (!isPlayingRef.current) {
      if (hoveredColumnRef.current !== null) {
        hoveredColumnRef.current = null;
        setHoveredColumn(null);
        document.body.style.cursor = "auto";
      }
      return;
    }

    raycaster.setFromCamera(mouse, camera);
    const ray = raycaster.ray;

    let minDist = Infinity;
    let bestCol: { x: number; y: number } | null = null;

    for (let gx = 0; gx < BOARD_SIZE; gx++) {
      for (let gy = 0; gy < BOARD_SIZE; gy++) {
        const wx = (gx - 1.5) * CELL_SPACING;
        const wz = (gy - 1.5) * CELL_SPACING;

        // Find the closest approach between the ray and the vertical axis of this column.
        // The vertical axis is the line (wx, t, wz) for all t.
        // Project the ray onto the XZ plane: minimize distance in XZ.
        const a = ray.origin.x - wx;
        const b = ray.direction.x;
        const c = ray.origin.z - wz;
        const d = ray.direction.z;
        const denom = b * b + d * d;

        let closestX: number, closestZ: number;
        if (denom < MIN_DENOM) {
          // Ray is nearly vertical — closest XZ point is the ray origin projected down
          closestX = ray.origin.x;
          closestZ = ray.origin.z;
        } else {
          const s = -(a * b + c * d) / denom;
          if (s < 0) continue; // intersection is behind the camera
          // Only consider intersection within or just above/below rod height
          const closestY = ray.origin.y + s * ray.direction.y;
          if (closestY < rodBottom - ROD_Y_BUFFER_BELOW || closestY > rodTop + ROD_Y_BUFFER_ABOVE) continue;
          closestX = ray.origin.x + s * b;
          closestZ = ray.origin.z + s * d;
        }

        const dist = Math.sqrt(
          (closestX - wx) * (closestX - wx) +
          (closestZ - wz) * (closestZ - wz)
        );

        if (dist < HOVER_RADIUS && dist < minDist) {
          minDist = dist;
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
      setFallingPiece({ x, y, z, player: currentPlayer, id: Date.now() });
      onMove({ x, y, z });
    },
    [currentPlayer, onMove]
  );

  // Single overlay box captures click events for the whole board.
  // On click we use the currently hovered column (computed by useFrame above).
  const boardXZSize = CELL_SPACING * 3 + BOARD_PADDING;
  const handleOverlayClick = useCallback(() => {
    const col = hoveredColumnRef.current;
    if (!col) return;
    const dropZ = getDropZ(boardRef.current, col.x, col.y);
    if (dropZ !== -1) handleColumnClick(col.x, col.y, dropZ);
  }, [handleColumnClick]);

  return (
    <>
      {/* Environment map for metallic piece reflections (key to premium feel) */}
      <Environment preset="studio" />

      {/* Warm directional key light */}
      <ambientLight intensity={0.3} />
      <directionalLight
        position={[8, 12, 8]}
        intensity={1.0}
        castShadow
        shadow-mapSize={[2048, 2048]}
        color="#ffe8c8"
      />
      <pointLight position={[-8, 4, -6]} color="#fff5e0" intensity={0.6} />
      <pointLight position={[6, -4, 6]} color="#ffd9a0" intensity={0.3} />

      {/* Base board — dark walnut */}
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
        <meshStandardMaterial
          color="#3d2b1f"
          roughness={0.3}
          metalness={0.05}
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
        blur={2}
        scale={10}
      />

      {/* Single transparent overlay box covering the full board volume.
          Captures click events from any direction (top, sides, front, back).
          Hover is handled by useFrame above via ray-to-axis math, so this
          box does NOT need onPointerMove / onPointerEnter. */}
      <mesh position={[0, 0, 0]} onClick={handleOverlayClick}>
        <boxGeometry args={[boardXZSize, rodHeight, boardXZSize]} />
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
            return (
              <Piece
                key={`piece-${x}-${y}-${z}`}
                x={x}
                y={y}
                z={z}
                player={cell as Player}
                isWinning={winSet.has(`${x},${y},${z}`)}
              />
            );
          })
        )
      )}

      {/* Falling piece animation for the most recent player move */}
      {fallingPiece && (
        <FallingPiece
          key={fallingPiece.id}
          x={fallingPiece.x}
          y={fallingPiece.y}
          z={fallingPiece.z}
          player={fallingPiece.player}
          onDone={() => setFallingPiece(null)}
        />
      )}

      {/* Horizontal grid markers at each layer */}
      {Array.from({ length: BOARD_SIZE }, (_, z) => (
        <gridHelper
          key={`grid-${z}`}
          args={[CELL_SPACING * 3, 3, "#6b4c35", "#4a3020"]}
          position={[0, (z - 1.5) * LAYER_SPACING, 0]}
        />
      ))}

      <OrbitControls enablePan={false} minDistance={8} maxDistance={30} />

      {/* Post-processing: subtle bloom + vignette for premium look */}
      <EffectComposer>
        <Bloom
          intensity={BLOOM_INTENSITY}
          luminanceThreshold={BLOOM_LUMINANCE_THRESHOLD}
          luminanceSmoothing={BLOOM_LUMINANCE_SMOOTHING}
        />
        <Vignette eskil={false} offset={VIGNETTE_OFFSET} darkness={VIGNETTE_DARKNESS} />
      </EffectComposer>
    </>
  );
}

export function Board3D({ gameState, onMove }: Board3DProps) {
  return (
    <div style={{ width: "100%", height: "480px" }}>
      <Canvas camera={{ position: [8, 8, 12], fov: 45 }} shadows>
        <Board3DScene gameState={gameState} onMove={onMove} />
      </Canvas>
    </div>
  );
}
