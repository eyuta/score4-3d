import { useCallback, useState } from "react";
import { Board3D } from "./components/Board3D";
import { BoardFlat } from "./components/BoardFlat";
import { GameInfo } from "./components/GameInfo";
import { ThemeSelector } from "./components/ThemeSelector";
import { SoundControls } from "./components/SoundControls";
import { BuildBadge } from "./components/BuildBadge";
import { useGame } from "./hooks/useGame";
import { useTheme } from "./hooks/useTheme";
import { ThemeProvider } from "./context/ThemeProvider";
import { SoundProvider } from "./context/SoundProvider";
import type { Difficulty, GameMode, Move } from "./game/types";

function AppContent() {
  const [mode, setMode] = useState<GameMode>("pvc");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [view, setView] = useState<"3d" | "flat">("3d");
  const [assistMode, setAssistMode] = useState(false);
  const { theme } = useTheme();

  const { state, makeMove, reset, undo, canUndo } = useGame({ mode, difficulty });

  const isAiTurn =
    state.status === "playing" &&
    ((mode === "pvc" && state.currentPlayer === 2) || mode === "cvc");

  const handleHumanMove = useCallback(
    (move: Move) => {
      if (isAiTurn) return;
      makeMove(move);
    },
    [isAiTurn, makeMove]
  );

  function handleModeChange(newMode: GameMode) {
    setMode(newMode);
    reset();
  }

  function handleDifficultyChange(d: Difficulty) {
    setDifficulty(d);
    reset();
  }

  const isDark = true;

  return (
    <div
      className="min-h-screen flex flex-col items-center gap-5 px-4 py-6 font-mono"
      style={{
        background: theme.appBackground,
        color: theme.appTextColor,
      }}
    >
      {/* Scanlines overlay for cyber effect */}
      {isDark && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
          }}
        />
      )}

      {/* Title */}
      <div className="relative z-10 text-center">
        <h1
          className="m-0 text-4xl font-black tracking-tight"
          style={
            isDark
              ? {
                  background: "linear-gradient(90deg, #06b6d4, #818cf8, #4ade80)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  textShadow: "none",
                  filter: "drop-shadow(0 0 20px rgba(6,182,212,0.4))",
                }
              : {
                  background: "linear-gradient(90deg, #ff3333, #ff8c00, #2266ff)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  textShadow: "none",
                  filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.15))",
                }
          }
        >
          SCORE4·3D
        </h1>
        <p
          className="mt-1 text-xs tracking-widest uppercase"
          style={{ color: isDark ? "#164e63" : "#92400e" }}
        >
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
          onUndo={undo}
          canUndo={canUndo}
          assistMode={assistMode}
          onAssistModeChange={setAssistMode}
        />
      </div>

      {/* View toggle + Theme selector */}
      <div className="relative z-10 flex flex-wrap gap-3 items-center justify-center">
        <div className="flex gap-2">
          <button
            onClick={() => setView("3d")}
            className={`px-4 py-1.5 rounded-lg text-sm font-bold border transition-all ${
              view === "3d"
                ? isDark
                  ? "bg-cyan-950 border-cyan-500 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
                  : "bg-orange-100 border-orange-400 text-orange-700 shadow-[0_2px_8px_rgba(255,140,0,0.3)]"
                : isDark
                ? "bg-slate-900/60 border-slate-700 text-slate-400 hover:border-slate-500"
                : "bg-white/60 border-stone-300 text-stone-500 hover:border-stone-400"
            }`}
          >
            ◈ 3D View
          </button>
          <button
            onClick={() => setView("flat")}
            className={`px-4 py-1.5 rounded-lg text-sm font-bold border transition-all ${
              view === "flat"
                ? isDark
                  ? "bg-cyan-950 border-cyan-500 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
                  : "bg-orange-100 border-orange-400 text-orange-700 shadow-[0_2px_8px_rgba(255,140,0,0.3)]"
                : isDark
                ? "bg-slate-900/60 border-slate-700 text-slate-400 hover:border-slate-500"
                : "bg-white/60 border-stone-300 text-stone-500 hover:border-stone-400"
            }`}
          >
            ▦ Layered View
          </button>
        </div>
        <ThemeSelector />
      </div>

      {/* Board */}
      <div
        className="relative z-10 w-full max-w-3xl rounded-2xl overflow-hidden border"
        style={{
          background: isDark ? "rgba(2,8,23,0.95)" : "rgba(255,255,255,0.7)",
          borderColor: isDark ? "rgba(6,182,212,0.15)" : "rgba(0,0,0,0.12)",
          boxShadow: isDark
            ? "0 0 40px rgba(6,182,212,0.08), 0 0 80px rgba(6,182,212,0.04), inset 0 1px 0 rgba(6,182,212,0.06)"
            : "0 4px 24px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.8)",
        }}
      >
        {view === "3d" ? (
          <Board3D gameState={state} onMove={handleHumanMove} assistMode={assistMode} isAiTurn={isAiTurn} />
        ) : (
          <BoardFlat gameState={state} onMove={handleHumanMove} assistMode={assistMode} isAiTurn={isAiTurn} />
        )}
      </div>

      {/* Legend */}
      <div
        className="relative z-10 flex gap-6 text-xs"
        style={{ color: isDark ? "#64748b" : "#78716c" }}
      >
        <span>
          <span style={{ color: theme.player1.color }} className="font-bold">●</span>{" "}
          <span style={{ color: isDark ? "#94a3b8" : "#57534e" }}>Player 1</span>
        </span>
        <span>
          <span style={{ color: theme.player2.color }} className="font-bold">●</span>{" "}
          <span style={{ color: isDark ? "#94a3b8" : "#57534e" }}>Player 2</span>
        </span>
        <span>
          <span style={{ color: theme.winColor[0] }} className="font-bold">●</span>
          {theme.winColor[1] !== theme.winColor[0] && (
            <span style={{ color: theme.winColor[1] }} className="font-bold">●</span>
          )}{" "}
          <span style={{ color: isDark ? "#94a3b8" : "#57534e" }}>Winning</span>
        </span>
      </div>

      {view === "3d" && (
        <p
          className="relative z-10 text-xs tracking-wide"
          style={{ color: isDark ? "#334155" : "#a8a29e" }}
        >
          Drag to rotate · Scroll to zoom · Hover a column to preview · Click a column to drop your piece
          · On touch: 1-finger drag to snap &amp; drop · 2-finger swipe/pinch to rotate &amp; zoom
        </p>
      )}

      {/* Sound controls — fixed bottom-right, always visible */}
      <SoundControls />

      {/* Build date badge — fixed bottom-right above sound controls */}
      <BuildBadge />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SoundProvider>
        <AppContent />
      </SoundProvider>
    </ThemeProvider>
  );
}
