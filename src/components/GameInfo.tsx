import type { Difficulty, GameMode, GameStatus, Player } from "../game/types";

interface GameInfoProps {
  status: GameStatus;
  currentPlayer: Player;
  mode: GameMode;
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onModeChange: (m: GameMode) => void;
  onReset: () => void;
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
}: GameInfoProps) {
  const statusText = STATUS_TEXT[status](currentPlayer, mode);
  const isOver = status !== "playing";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        padding: "12px 24px",
        background: "#0f172a",
        borderRadius: 12,
        border: "1px solid #334155",
        minWidth: 280,
      }}
    >
      {/* Status */}
      <div
        style={{
          fontSize: isOver ? 22 : 18,
          fontWeight: "bold",
          color: isOver
            ? status === "draw"
              ? "#94a3b8"
              : status === "player1_wins"
              ? "#4ade80"
              : "#f87171"
            : "#f8fafc",
          textAlign: "center",
        }}
      >
        {statusText}
      </div>

      {/* Controls row */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {/* Game mode */}
        <select
          value={mode}
          onChange={(e) => onModeChange(e.target.value as GameMode)}
          style={selectStyle}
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
            style={selectStyle}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        )}

        {/* Reset */}
        <button onClick={onReset} style={buttonStyle}>
          🔄 New Game
        </button>
      </div>
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  background: "#1e293b",
  color: "#f8fafc",
  border: "1px solid #475569",
  borderRadius: 8,
  padding: "6px 10px",
  fontSize: 13,
  cursor: "pointer",
};

const buttonStyle: React.CSSProperties = {
  background: "#1e293b",
  color: "#f8fafc",
  border: "1px solid #475569",
  borderRadius: 8,
  padding: "6px 14px",
  fontSize: 13,
  cursor: "pointer",
  fontWeight: "bold",
};
