import type { Difficulty, GameMode, GameStatus, Player } from "../game/types";

interface GameInfoProps {
  status: GameStatus;
  currentPlayer: Player;
  mode: GameMode;
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onModeChange: (m: GameMode) => void;
  onReset: () => void;
  onUndo: () => void;
  canUndo: boolean;
  assistMode: boolean;
  onAssistModeChange: (v: boolean) => void;
}

const STATUS_TEXT: Record<GameStatus, (p: Player, mode: GameMode) => string> = {
  playing: (p, mode) => {
    if (mode === "cvc") return "Computer vs Computer";
    return `Player ${p}'s Turn ${p === 1 ? "🟢" : "🔴"}`;
  },
  player1_wins: () => "🟢 Player 1 Wins! 🎉",
  player2_wins: () => "🔴 Player 2 Wins! 🎉",
  draw: () => "It's a Draw! 🤝",
};

export function GameInfo({
  status,
  currentPlayer,
  mode,
  difficulty,
  onDifficultyChange,
  onModeChange,
  onReset,
  onUndo,
  canUndo,
  assistMode,
  onAssistModeChange,
}: GameInfoProps) {
  const statusText = STATUS_TEXT[status](currentPlayer, mode);
  const isOver = status !== "playing";

  const statusColor = isOver
    ? status === "draw"
      ? "text-slate-400"
      : status === "player1_wins"
      ? "text-emerald-400"
      : "text-rose-400"
    : "text-cyan-300";

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-4 rounded-2xl border border-cyan-900/50 min-w-[300px]"
      style={{
        background: "rgba(0,0,0,0.82)",
        borderColor: "rgba(34,211,238,0.22)",
        boxShadow: "0 12px 28px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.04)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      {/* Status */}
      <div className={`font-bold font-mono text-center tracking-wide ${isOver ? "text-xl" : "text-lg"} ${statusColor}`}>
        {statusText}
      </div>

      {/* Controls row */}
      <div className="flex gap-2 flex-wrap justify-center">
        {/* Game mode */}
        <select
          value={mode}
          onChange={(e) => onModeChange(e.target.value as GameMode)}
          className="bg-slate-900 text-cyan-200 border border-cyan-900 rounded-lg px-2.5 py-1.5 text-sm cursor-pointer font-mono focus:outline-none focus:border-cyan-500 hover:border-cyan-700 transition-colors"
        >
          <option value="pvp">👥 Player vs Player</option>
          <option value="pvc">🤖 Player vs CPU</option>
          <option value="cvc">🤖 CPU vs CPU</option>
        </select>

        {/* Difficulty (shown when AI is involved) */}
        {mode !== "pvp" && (
          <select
            value={difficulty}
            onChange={(e) => onDifficultyChange(e.target.value as Difficulty)}
            className="bg-slate-900 text-cyan-200 border border-cyan-900 rounded-lg px-2.5 py-1.5 text-sm cursor-pointer font-mono focus:outline-none focus:border-cyan-500 hover:border-cyan-700 transition-colors"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        )}

        {/* Reset */}
        <button
          onClick={onReset}
          className="bg-slate-900 text-cyan-200 border border-cyan-900 rounded-lg px-4 py-1.5 text-sm cursor-pointer font-mono font-bold hover:bg-cyan-950 hover:border-cyan-600 hover:text-cyan-100 transition-all"
          style={{ boxShadow: "0 0 8px rgba(6,182,212,0.05)" }}
        >
          ⟳ New Game
        </button>

        {/* Undo (hidden in CPU vs CPU mode) */}
        {mode !== "cvc" && (
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="bg-slate-900 text-cyan-200 border border-cyan-900 rounded-lg px-4 py-1.5 text-sm font-mono font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed enabled:cursor-pointer enabled:hover:bg-cyan-950 enabled:hover:border-cyan-600 enabled:hover:text-cyan-100"
            style={{ boxShadow: "0 0 8px rgba(6,182,212,0.05)" }}
          >
            ↩ Undo
          </button>
        )}

        {/* Assist mode toggle */}
        <button
          onClick={() => onAssistModeChange(!assistMode)}
          title="Assist mode: highlights reach lines (3-in-a-row) and shows where to win or block"
          className={`rounded-lg px-4 py-1.5 text-sm font-mono font-bold border transition-all cursor-pointer ${
            assistMode
              ? "bg-amber-950 border-amber-500 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
              : "bg-slate-900 text-slate-400 border-slate-700 hover:border-slate-500 hover:text-slate-300"
          }`}
        >
          💡 Assist{assistMode ? " ON" : " OFF"}
        </button>
      </div>
    </div>
  );
}
