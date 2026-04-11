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
      className="min-h-screen flex flex-col items-center gap-5 px-4 py-6 font-mono"
      style={{
        background: "linear-gradient(135deg, #020617 0%, #040d20 50%, #020617 100%)",
        color: "#e2e8f0",
      }}
    >
      {/* Scanlines overlay for cyber effect */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
        }}
      />

      {/* Title */}
      <div className="relative z-10 text-center">
        <h1
          className="m-0 text-4xl font-black tracking-tight"
          style={{
            background: "linear-gradient(90deg, #06b6d4, #818cf8, #4ade80)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            textShadow: "none",
            filter: "drop-shadow(0 0 20px rgba(6,182,212,0.4))",
          }}
        >
          SCORE4·3D
        </h1>
        <p className="mt-1 text-cyan-700 text-xs tracking-widest uppercase">
          4×4×4 Connect Four — four in a row in any direction
        </p>
      </div>

      {/* Game info & controls */}
      <div className="relative z-10 w-full flex justify-center">
        <GameInfo
          status={state.status}
          currentPlayer={state.currentPlayer}
          mode={mode}
          difficulty={difficulty}
          onDifficultyChange={handleDifficultyChange}
          onModeChange={handleModeChange}
          onReset={reset}
        />
      </div>

      {/* View toggle */}
      <div className="relative z-10 flex gap-2">
        <button
          onClick={() => setView("3d")}
          className={`px-4 py-1.5 rounded-lg text-sm font-bold border transition-all ${
            view === "3d"
              ? "bg-cyan-950 border-cyan-500 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
              : "bg-slate-900/60 border-slate-700 text-slate-400 hover:border-slate-500"
          }`}
        >
          ◈ 3D View
        </button>
        <button
          onClick={() => setView("flat")}
          className={`px-4 py-1.5 rounded-lg text-sm font-bold border transition-all ${
            view === "flat"
              ? "bg-cyan-950 border-cyan-500 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
              : "bg-slate-900/60 border-slate-700 text-slate-400 hover:border-slate-500"
          }`}
        >
          ▦ Layered View
        </button>
      </div>

      {/* Board */}
      <div
        className="relative z-10 w-full max-w-3xl rounded-2xl overflow-hidden border border-cyan-900/40"
        style={{
          background: "rgba(2,8,23,0.95)",
          boxShadow:
            "0 0 40px rgba(6,182,212,0.08), 0 0 80px rgba(6,182,212,0.04), inset 0 1px 0 rgba(6,182,212,0.06)",
        }}
      >
        {view === "3d" ? (
          <Board3D gameState={state} onMove={makeMove} />
        ) : (
          <BoardFlat gameState={state} onMove={makeMove} />
        )}
      </div>

      {/* Legend */}
      <div className="relative z-10 flex gap-6 text-xs text-slate-500">
        <span>
          <span className="text-emerald-400 font-bold">●</span>{" "}
          <span className="text-slate-400">Player 1</span>
        </span>
        <span>
          <span className="text-rose-400 font-bold">●</span>{" "}
          <span className="text-slate-400">Player 2</span>
        </span>
        <span>
          <span className="text-amber-400 font-bold">●</span>{" "}
          <span className="text-slate-400">Winning</span>
        </span>
      </div>

      {view === "3d" && (
        <p className="relative z-10 text-slate-600 text-xs tracking-wide">
          Drag to rotate · Scroll to zoom · Hover a column to preview · Click a column to drop your piece
        </p>
      )}
    </div>
  );
}
