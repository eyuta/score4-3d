import { useState } from "react";
import { getCellState } from "../game/board";
import type { Board, CellState, Move, Player } from "../game/types";

interface BoardLayer3DProps {
  board: Board;
  z: number;
  yOffset: number;
  currentPlayer: Player;
  onMove: (move: Move) => void;
  isPlaying: boolean;
  winningLine: [number, number, number][] | null;
}

const CELL_SPACING = 1.8;
const CELL_SIZE = 0.7;
const BALL_RADIUS = 0.55;

const PLAYER_COLORS: Record<Player, string> = {
  1: "#4ade80", // green
  2: "#f87171", // red
};

const EMPTY_COLOR = "#0c1a2e";
const WIN_COLOR = "#fbbf24"; // amber highlight

function Cell3D({
  x,
  y,
  z,
  value,
  xPos,
  yPos,
  currentPlayer,
  onMove,
  isPlaying,
  isWinning,
}: {
  x: number;
  y: number;
  z: number;
  value: CellState;
  xPos: number;
  yPos: number;
  currentPlayer: Player;
  onMove: (move: Move) => void;
  isPlaying: boolean;
  isWinning: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const isEmpty = value === 0;
  const canClick = isPlaying && isEmpty;

  let color: string;
  if (isWinning) {
    color = WIN_COLOR;
  } else if (value !== 0) {
    color = PLAYER_COLORS[value as Player];
  } else if (hovered && canClick) {
    color = PLAYER_COLORS[currentPlayer];
  } else {
    color = EMPTY_COLOR;
  }

  const emissiveIntensity = isWinning ? 0.8 : hovered && canClick ? 0.3 : 0;

  return (
    <group position={[xPos, yPos, 0]}>
      {/* Slot frame (cube) */}
      <mesh receiveShadow>
        <boxGeometry args={[CELL_SIZE, CELL_SIZE, CELL_SIZE]} />
        <meshStandardMaterial
          color="#0a2040"
          transparent
          opacity={0.5}
          wireframe={false}
        />
      </mesh>
      {/* Piece or hover indicator */}
      <mesh
        castShadow
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onClick={() => {
          if (canClick) onMove({ x, y, z });
        }}
      >
        <sphereGeometry args={[BALL_RADIUS, 24, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          transparent={isEmpty && !hovered}
          opacity={isEmpty ? (hovered ? 0.6 : 0.15) : 1}
          roughness={0.3}
          metalness={0.2}
        />
      </mesh>
    </group>
  );
}

export function BoardLayer3D({
  board,
  z,
  yOffset,
  currentPlayer,
  onMove,
  isPlaying,
  winningLine,
}: BoardLayer3DProps) {
  const winSet = new Set(
    (winningLine ?? []).map(([wx, wy, wz]) => `${wx},${wy},${wz}`)
  );

  return (
    <group position={[0, yOffset, 0]}>
      {Array.from({ length: 4 }, (_, y) =>
        Array.from({ length: 4 }, (_, x) => {
          const cell = getCellState(board, x, y, z);
          const xPos = (x - 1.5) * CELL_SPACING;
          const zPos = (y - 1.5) * CELL_SPACING;
          const isWinning = winSet.has(`${x},${y},${z}`);
          return (
            <group key={`${x}-${y}`} position={[xPos, 0, zPos]}>
              <Cell3D
                x={x}
                y={y}
                z={z}
                value={cell}
                xPos={0}
                yPos={0}
                currentPlayer={currentPlayer}
                onMove={onMove}
                isPlaying={isPlaying}
                isWinning={isWinning}
              />
            </group>
          );
        })
      )}
      {/* Grid frame lines */}
      <gridHelper
        args={[CELL_SPACING * 3, 3, "#1e4a7f", "#0a2040"]}
        position={[0, -CELL_SIZE / 2 - 0.05, 0]}
        rotation={[0, 0, 0]}
      />
    </group>
  );
}
