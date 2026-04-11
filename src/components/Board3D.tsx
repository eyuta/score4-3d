import { useCallback, useEffect, useRef, useState } from "react";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import gsap from "gsap";
import * as THREE from "three";
import type { GameState, Move, Player } from "../game/types";
import { BOARD_SIZE, getCellState, getDropZ } from "../game/board";
import { useTheme } from "../hooks/useTheme";
import type { ThemeConfig } from "../constants/themes";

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

const BOARD_THICKNESS = 0.3;
const BOARD_PADDING = 1.2;
const BOARD_Y_OFFSET = 0.15; // gap between rods bottom and board top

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
  const color = isWinning ? theme.winColor : mat.color;
  const roughness = isWinning ? 0.1 : mat.roughness;
  const emissiveIntensity = isWinning ? 0.5 : mat.baseEmissiveIntensity;
  return (
    <mesh position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        color={color}
        emissive={emissiveIntensity > 0 ? color : "#000000"}
        emissiveIntensity={emissiveIntensity}
        roughness={roughness}
        metalness={mat.metalness}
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

  const mat = player === 1 ? theme.player1 : theme.player2;
  return (
    <mesh ref={meshRef} position={[wx, PREVIEW_Y, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshStandardMaterial
        color={mat.color}
        emissive={mat.baseEmissiveIntensity > 0 ? mat.color : "#000000"}
        emissiveIntensity={mat.baseEmissiveIntensity}
        roughness={mat.roughness}
        metalness={mat.metalness}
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
  theme,
}: {
  x: number;
  y: number;
  currentPlayer: Player;
  isHovered: boolean;
  theme: ThemeConfig;
}) {
  const wx = (x - 1.5) * CELL_SPACING;
  const wz = (y - 1.5) * CELL_SPACING;
  // Rod spans from just below layer 0 to just above layer 3
  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const mat = currentPlayer === 1 ? theme.player1 : theme.player2;
  const color = mat.color;

  return (
    <group position={[wx, 0, wz]}>
      {/* Narrow visible rod — varnished wood with clearcoat */}
      <mesh>
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodHeight, 16]} />
        <meshPhysicalMaterial
          color={isHovered ? color : theme.rodColor}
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
            emissiveIntensity={Math.max(0.3, mat.baseEmissiveIntensity)}
            roughness={mat.roughness}
            metalness={mat.metalness}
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

  // Refs for the 16 invisible tile meshes (one per column, indexed gx * BOARD_SIZE + gy)
  const tileRefs = useRef<(THREE.Mesh | null)[]>(new Array(BOARD_SIZE * BOARD_SIZE).fill(null));

  // Per-frame hover: raycast against the invisible column tiles to find the targeted column.
  // Tile-based raycasting gives accurate per-column detection from any camera angle,
  // including shallow (side) views where ray-to-axis math produces ambiguous results.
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

    // Collect live tile mesh references
    const tiles = tileRefs.current.filter((m): m is THREE.Mesh => m !== null);
    const intersects = raycaster.intersectObjects(tiles, false);

    let bestCol: { x: number; y: number } | null = null;

    if (intersects.length > 0) {
      const hitMesh = intersects[0].object as THREE.Mesh;
      const idx = tileRefs.current.indexOf(hitMesh);
      if (idx !== -1) {
        bestCol = { x: Math.floor(idx / BOARD_SIZE), y: idx % BOARD_SIZE };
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

  // Build a stable per-column click handler using the column's (gx, gy) coordinates.
  // This is called from each invisible tile's onClick so clicks from any camera angle
  // reliably target the correct column.
  const handleTileClick = useCallback(
    (gx: number, gy: number) => {
      if (!isPlayingRef.current) return;
      const dropZ = getDropZ(boardRef.current, gx, gy);
      if (dropZ !== -1) handleColumnClick(gx, gy, dropZ);
    },
    [handleColumnClick]
  );

  const { theme } = useTheme();
  const { lighting, bloom, vignette } = theme;

  return (
    <>
      {/* Scene background color */}
      <color attach="background" args={[theme.sceneBackground]} />

      {/* Environment map for metallic piece reflections */}
      <Environment preset={theme.environmentPreset} />

      {/* Dynamic lighting based on theme */}
      <ambientLight intensity={lighting.ambientIntensity} />
      <directionalLight
        position={[8, 12, 8]}
        intensity={lighting.directionalIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        color={lighting.directionalColor}
      />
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
        <meshStandardMaterial
          color={theme.boardColor}
          roughness={theme.boardRoughness}
          metalness={theme.boardMetalness}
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
        blur={theme.id === "vivid" ? 0.5 : 2}
        scale={10}
      />

      {/* 16 invisible column tiles — one per (x, y) grid position.
          Each tile is a full-height box that spans the entire column volume so it can be
          hit by the raycaster from any camera angle (top-down AND side views).
          Hover detection uses raycaster.intersectObjects against these tiles (see useFrame above).
          Click events are handled directly per-tile, bypassing the old single overlay box. */}
      {Array.from({ length: BOARD_SIZE }, (_, gx) =>
        Array.from({ length: BOARD_SIZE }, (_, gy) => {
          const wx = (gx - 1.5) * CELL_SPACING;
          const wz = (gy - 1.5) * CELL_SPACING;
          return (
            <mesh
              key={`tile-${gx}-${gy}`}
              ref={(el) => { tileRefs.current[gx * BOARD_SIZE + gy] = el; }}
              position={[wx, 0, wz]}
              onClick={() => handleTileClick(gx, gy)}
            >
              <boxGeometry args={[CELL_SPACING, rodHeight, CELL_SPACING]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          );
        })
      )}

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
            return (
              <Piece
                key={`piece-${x}-${y}-${z}`}
                x={x}
                y={y}
                z={z}
                player={cell as Player}
                isWinning={winSet.has(`${x},${y},${z}`)}
                theme={theme}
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
          theme={theme}
        />
      )}

      {/* Horizontal grid markers at each layer */}
      {Array.from({ length: BOARD_SIZE }, (_, z) => (
        <gridHelper
          key={`grid-${z}`}
          args={[CELL_SPACING * 3, 3, theme.gridColor1, theme.gridColor2]}
          position={[0, (z - 1.5) * LAYER_SPACING, 0]}
        />
      ))}

      <OrbitControls enablePan={false} minDistance={8} maxDistance={30} />

      {/* Post-processing: bloom + vignette driven by theme */}
      <EffectComposer>
        <Bloom
          intensity={bloom.intensity}
          luminanceThreshold={bloom.luminanceThreshold}
          luminanceSmoothing={bloom.luminanceSmoothing}
        />
        <Vignette eskil={false} offset={vignette.offset} darkness={vignette.darkness} />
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
