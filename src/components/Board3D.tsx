import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import type { GameState, Move } from "../game/types";
import { BoardLayer3D } from "./BoardLayer3D";

interface Board3DProps {
  gameState: GameState;
  onMove: (move: Move) => void;
}

const LAYER_SPACING = 2.2;

export function Board3D({ gameState, onMove }: Board3DProps) {
  const { board, currentPlayer, status, winningLine } = gameState;
  const isPlaying = status === "playing";

  return (
    <div style={{ width: "100%", height: "480px" }}>
      <Canvas
        camera={{ position: [8, 8, 12], fov: 45 }}
        shadows
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 15, 10]} intensity={0.7} castShadow />
        <pointLight position={[-10, -10, -10]} color="#06b6d4" intensity={0.5} />
        <pointLight position={[10, -5, -5]} color="#7c3aed" intensity={0.3} />

        {Array.from({ length: 4 }, (_, z) => (
          <BoardLayer3D
            key={z}
            board={board}
            z={z}
            yOffset={(z - 1.5) * LAYER_SPACING}
            currentPlayer={currentPlayer}
            onMove={onMove}
            isPlaying={isPlaying}
            winningLine={winningLine}
          />
        ))}

        <OrbitControls
          enablePan={false}
          minDistance={8}
          maxDistance={30}
        />
      </Canvas>
    </div>
  );
}
