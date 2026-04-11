import { useState } from "react";
import { Board3D } from "./components/Board3D";
import { BoardFlat } from "./components/BoardFlat";
import { GameInfo } from "./components/GameInfo";
import { useGame } from "./hooks/useGame";
import type { Difficulty, GameMode } from "./game/types";

export default function App() {
  const [mode, setMode] = useState<GameMode>("pvc");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [view, setView] = useState<"3d" | "flat">("3d");

  const { state, makeMove, reset } = useGame({ mode, difficulty });

  function handleModeChange(newMode: GameMode) {
    setMode(newMode);
    reset();
  }

  function handleDifficultyChange(d: Difficulty) {
    setDifficulty(d);
    reset();
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #020617 0%, #0f172a 100%)",
        color: "#f8fafc",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "24px 16px",
        gap: 20,
      }}
    >
      {/* Title */}
      <h1
        style={{
          margin: 0,
          fontSize: 32,
          fontWeight: 900,
          letterSpacing: -1,
          background: "linear-gradient(90deg, #4ade80, #60a5fa)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        Score4 3D
      </h1>
      <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
        4×4×4 Connect Four — get four in a row in any direction
      </p>

      {/* Game info & controls */}
      <GameInfo
        status={state.status}
        currentPlayer={state.currentPlayer}
        mode={mode}
        difficulty={difficulty}
        onDifficultyChange={handleDifficultyChange}
        onModeChange={handleModeChange}
        onReset={reset}
      />

      {/* View toggle */}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={() => setView("3d")}
          style={{
            ...toggleBtnStyle,
            background: view === "3d" ? "#3b82f6" : "#1e293b",
            borderColor: view === "3d" ? "#3b82f6" : "#475569",
          }}
        >
          🎲 3D View
        </button>
        <button
          onClick={() => setView("flat")}
          style={{
            ...toggleBtnStyle,
            background: view === "flat" ? "#3b82f6" : "#1e293b",
            borderColor: view === "flat" ? "#3b82f6" : "#475569",
          }}
        >
          📋 Layered View
        </button>
      </div>

      {/* Board */}
      <div
        style={{
          width: "100%",
          maxWidth: 720,
          background: "#0f172a",
          borderRadius: 16,
          border: "1px solid #334155",
          overflow: "hidden",
        }}
      >
        {view === "3d" ? (
          <Board3D gameState={state} onMove={makeMove} />
        ) : (
          <BoardFlat gameState={state} onMove={makeMove} />
        )}
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: 20, fontSize: 13, color: "#94a3b8" }}>
        <span>
          <span style={{ color: "#4ade80", fontWeight: "bold" }}>●</span> Player 1
        </span>
        <span>
          <span style={{ color: "#f87171", fontWeight: "bold" }}>●</span> Player 2
        </span>
        <span>
          <span style={{ color: "#fbbf24", fontWeight: "bold" }}>●</span> Winning
        </span>
      </div>

      {view === "3d" && (
        <p style={{ margin: 0, color: "#475569", fontSize: 12 }}>
          Drag to rotate • Scroll to zoom • Hover a column to preview • Click a column to drop your piece
        </p>
      )}
    </div>
  );
}

const toggleBtnStyle: React.CSSProperties = {
  color: "#f8fafc",
  border: "1px solid",
  borderRadius: 8,
  padding: "6px 14px",
  fontSize: 13,
  cursor: "pointer",
  fontWeight: "bold",
  transition: "background 0.15s",
};
