import { useCallback, useRef, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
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
  1: "#4ade80",
  2: "#f87171",
};
const WIN_COLOR = "#fbbf24";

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
  return (
    <mesh position={[wx, wy, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 24, 24]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={isWinning ? 0.8 : 0}
        roughness={0.3}
        metalness={0.2}
      />
    </mesh>
  );
}

/** Piece that animates falling from PREVIEW_Y down to its target position */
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
  const currentY = useRef(PREVIEW_Y);
  const completed = useRef(false);

  useFrame((_, delta) => {
    if (!meshRef.current || completed.current) return;
    const speed = 15; // world units per second
    currentY.current = Math.max(wyTarget, currentY.current - speed * delta);
    meshRef.current.position.y = currentY.current;
    if (currentY.current <= wyTarget) {
      completed.current = true;
      onDone();
    }
  });

  return (
    <mesh ref={meshRef} position={[wx, PREVIEW_Y, wz]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 24, 24]} />
      <meshStandardMaterial
        color={PLAYER_COLORS[player]}
        roughness={0.3}
        metalness={0.2}
      />
    </mesh>
  );
}

/** Interactive column: a transparent rod that the player hovers and clicks to drop a piece */
function Column({
  x,
  y,
  board,
  currentPlayer,
  onColumnClick,
  isPlaying,
}: {
  x: number;
  y: number;
  board: GameState["board"];
  currentPlayer: Player;
  onColumnClick: (x: number, y: number, z: number) => void;
  isPlaying: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  const dropZ = getDropZ(board, x, y);
  const canDrop = isPlaying && dropZ !== -1;

  const wx = (x - 1.5) * CELL_SPACING;
  const wz = (y - 1.5) * CELL_SPACING;
  // Rod spans from just below layer 0 to just above layer 3
  const rodHeight = (BOARD_SIZE - 1) * LAYER_SPACING + BALL_RADIUS * 2;
  const color = PLAYER_COLORS[currentPlayer];

  const handlePointerEnter = useCallback(() => {
    if (!canDrop) return;
    setHovered(true);
    document.body.style.cursor = "pointer";
  }, [canDrop]);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = "auto";
  }, []);

  const handleClick = useCallback(() => {
    if (canDrop) onColumnClick(x, y, dropZ);
  }, [canDrop, onColumnClick, x, y, dropZ]);

  return (
    <group position={[wx, 0, wz]}>
      {/* Narrow visible rod */}
      <mesh>
        <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodHeight, 8]} />
        <meshStandardMaterial
          color={hovered ? color : "#64748b"}
          emissive={hovered ? color : "#000000"}
          emissiveIntensity={hovered ? 0.25 : 0}
          transparent
          opacity={hovered ? 0.9 : 0.35}
        />
      </mesh>
      {/* Wider transparent hitbox — uses opacity={0} instead of visible={false}
          because Three.js skips raycasting on invisible meshes but still
          raycasts fully-transparent ones, giving a larger, easier click target */}
      <mesh
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
      >
        <cylinderGeometry args={[0.7, 0.7, rodHeight, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* Preview piece floating above the column on hover */}
      {hovered && canDrop && (
        <mesh position={[0, PREVIEW_Y, 0]}>
          <sphereGeometry args={[BALL_RADIUS, 24, 24]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.4}
            transparent
            opacity={0.65}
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

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 15, 10]} intensity={0.7} castShadow />
      <pointLight position={[-10, -10, -10]} color="#06b6d4" intensity={0.5} />
      <pointLight position={[10, -5, -5]} color="#7c3aed" intensity={0.3} />

      {/* 16 interactive columns — one per (x, y) grid position */}
      {Array.from({ length: BOARD_SIZE }, (_, x) =>
        Array.from({ length: BOARD_SIZE }, (_, y) => (
          <Column
            key={`col-${x}-${y}`}
            x={x}
            y={y}
            board={board}
            currentPlayer={currentPlayer}
            onColumnClick={handleColumnClick}
            isPlaying={isPlaying}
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
          args={[CELL_SPACING * 3, 3, "#475569", "#334155"]}
          position={[0, (z - 1.5) * LAYER_SPACING, 0]}
        />
      ))}

      <OrbitControls enablePan={false} minDistance={8} maxDistance={30} />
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
