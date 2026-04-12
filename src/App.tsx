import { useCallback, useEffect, useRef, useState } from "react";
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
  const [isThemeTransitioning, setIsThemeTransitioning] = useState(false);
  const themeTransitionTimerRef = useRef<number | null>(null);
  const isCyber = theme.id === "cyber";
  const isDark = true;

  useEffect(() => {
    setIsThemeTransitioning(true);
    if (themeTransitionTimerRef.current !== null) {
      globalThis.clearTimeout(themeTransitionTimerRef.current);
    }
    themeTransitionTimerRef.current = globalThis.setTimeout(() => {
      setIsThemeTransitioning(false);
      themeTransitionTimerRef.current = null;
    }, 170);

    return () => {
      if (themeTransitionTimerRef.current !== null) {
        globalThis.clearTimeout(themeTransitionTimerRef.current);
        themeTransitionTimerRef.current = null;
      }
    };
  }, [theme.id]);

  const titleStyle = isCyber
    ? {
        color: "#f2eaff",
        background: "linear-gradient(90deg, #35e8ff, #ff48e0, #ffb347)",
        backgroundClip: "text" as const,
        WebkitBackgroundClip: "text" as const,
        WebkitTextFillColor: "transparent",
        WebkitTextStroke: "0.35px rgba(242,234,255,0.45)",
        textShadow: "none",
        filter:
          "drop-shadow(0 0 12px rgba(53,232,255,0.45)) drop-shadow(0 0 18px rgba(255,72,224,0.35))",
      }
    : isDark
    ? {
        color: "#c7f9ff",
        background: "linear-gradient(90deg, #06b6d4, #818cf8, #4ade80)",
        backgroundClip: "text" as const,
        WebkitBackgroundClip: "text" as const,
        WebkitTextFillColor: "transparent",
        WebkitTextStroke: "0.35px rgba(199,249,255,0.35)",
        textShadow: "none",
        filter: "drop-shadow(0 0 20px rgba(6,182,212,0.4))",
      }
    : {
        color: "#b91c1c",
        background: "linear-gradient(90deg, #ff3333, #ff8c00, #2266ff)",
        backgroundClip: "text" as const,
        WebkitBackgroundClip: "text" as const,
        WebkitTextFillColor: "transparent",
        WebkitTextStroke: "0.35px rgba(185,28,28,0.25)",
        textShadow: "none",
        filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.15))",
      };

  const subtitleColor =
    theme.id === "cyber"
      ? "#a6a1d4"
      : theme.id === "planet"
      ? "#d6e5ff"
      : theme.id === "classic"
      ? "#e8edf6"
      : isDark
      ? "#94a3b8"
      : "#92400e";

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

  return (
    <div
      className="min-h-screen flex flex-col items-center gap-5 px-4 py-6 font-mono"
      style={{
        background: theme.appBackground,
        color: theme.appTextColor,
      }}
    >
      {/* Scanlines overlay */}
      {isDark && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
          }}
        />
      )}

      {/* Cyber atmosphere overlays: distant city glow + vertical signal rain */}
      {isCyber && (
        <>
          <div
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              background:
                "radial-gradient(circle at 82% 24%, rgba(255,72,224,0.24) 0%, rgba(255,72,224,0) 30%), radial-gradient(circle at 20% 16%, rgba(53,232,255,0.24) 0%, rgba(53,232,255,0) 34%), radial-gradient(circle at 70% 70%, rgba(255,179,71,0.2) 0%, rgba(255,179,71,0) 32%), linear-gradient(180deg, rgba(18,10,36,0.08) 0%, rgba(18,10,36,0.46) 100%)",
            }}
          />
          <div
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              backgroundImage:
                "linear-gradient(115deg, transparent 0%, transparent 28%, rgba(255,72,224,0.2) 28%, rgba(255,72,224,0.2) 29.2%, transparent 29.2%, transparent 100%), linear-gradient(62deg, transparent 0%, transparent 51%, rgba(53,232,255,0.2) 51%, rgba(53,232,255,0.2) 52.2%, transparent 52.2%, transparent 100%), linear-gradient(180deg, transparent 0%, transparent 67%, rgba(255,179,71,0.2) 67%, rgba(255,179,71,0.2) 68.3%, transparent 68.3%, transparent 100%), repeating-linear-gradient(90deg, rgba(53,232,255,0.15) 0px, rgba(53,232,255,0.15) 2px, transparent 2px, transparent 42px), repeating-linear-gradient(0deg, rgba(255,72,224,0.12) 0px, rgba(255,72,224,0.12) 2px, transparent 2px, transparent 34px)",
              backgroundSize: "100% 100%, 100% 100%, 100% 100%, 100% 26%, 100% 100%",
              backgroundPosition: "0 0, 0 0, 0 0, 0 88%, 0 0",
              opacity: 0.44,
            }}
          />
        </>
      )}

      {/* Title */}
      <div className="relative z-10 text-center">
        <h1
          key={theme.id}
          className="m-0 text-4xl font-black tracking-tight"
          style={titleStyle}
        >
          SCORE4·3D
        </h1>
        <p
          className="mt-1 text-xs tracking-widest uppercase"
          style={{ color: subtitleColor }}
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
      <div
        className="relative z-10 flex flex-wrap gap-3 items-center justify-center rounded-2xl border px-4 py-3"
        style={{
          background: "rgba(0,0,0,0.72)",
          borderColor: "rgba(255,255,255,0.08)",
          boxShadow: "0 10px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
        }}
      >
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
          background: isCyber
            ? "linear-gradient(155deg, rgba(18,10,36,0.95) 0%, rgba(28,15,52,0.9) 52%, rgba(17,28,56,0.88) 100%)"
            : theme.id === "classic" && view === "3d"
            ? "rgba(28, 36, 52, 0.9)"
            : isDark
            ? "rgba(2,8,23,0.95)"
            : "rgba(255,255,255,0.7)",
          borderColor: isCyber
            ? "rgba(53,232,255,0.3)"
            : isDark
            ? "rgba(6,182,212,0.15)"
            : "rgba(0,0,0,0.12)",
          boxShadow: isDark
            ? isCyber
              ? "0 0 20px rgba(53,232,255,0.22), 0 0 48px rgba(255,72,224,0.2), inset 0 0 22px rgba(53,232,255,0.08), inset 0 0 30px rgba(255,179,71,0.08), inset 0 1px 0 rgba(214,196,255,0.32)"
              : "0 0 40px rgba(6,182,212,0.08), 0 0 80px rgba(6,182,212,0.04), inset 0 1px 0 rgba(6,182,212,0.06)"
            : "0 4px 24px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.8)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
          style={{
            opacity: isThemeTransitioning ? 1 : 0,
            background: isCyber
              ? "linear-gradient(145deg, rgba(53,232,255,0.13) 0%, rgba(255,72,224,0.16) 56%, rgba(255,179,71,0.14) 100%)"
              : "linear-gradient(145deg, rgba(255,255,255,0.12) 0%, rgba(148,163,184,0.14) 55%, rgba(6,182,212,0.12) 100%)",
            backdropFilter: "blur(3px)",
            WebkitBackdropFilter: "blur(3px)",
          }}
          aria-hidden
        />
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
