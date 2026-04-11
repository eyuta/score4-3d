import type { CellState, GameState, Move, Player } from "../game/types";

interface BoardFlatProps {
  gameState: GameState;
  onMove: (move: Move) => void;
}

const PLAYER_COLORS: Record<Player, string> = {
  1: "#4ade80",
  2: "#f87171",
};

function Cell2D({
  value,
  x,
  y,
  z,
  isWinning,
  canClick,
  currentPlayer,
  onMove,
}: {
  value: CellState;
  x: number;
  y: number;
  z: number;
  isWinning: boolean;
  canClick: boolean;
  currentPlayer: Player;
  onMove: (move: Move) => void;
}) {
  const isEmpty = value === 0;

  let bg = "#1e293b";
  let border = "#334155";
  if (isWinning) {
    bg = "#fbbf24";
    border = "#f59e0b";
  } else if (!isEmpty) {
    bg = PLAYER_COLORS[value as Player];
    border = bg;
  }

  return (
    <div
      title={`Layer ${z + 1}, Row ${y + 1}, Col ${x + 1}`}
      onClick={() => {
        if (canClick && isEmpty) onMove({ x, y, z });
      }}
      style={{
        width: 44,
        height: 44,
        borderRadius: "50%",
        background: bg,
        border: `2px solid ${border}`,
        cursor: canClick && isEmpty ? "pointer" : "default",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "background 0.15s, border 0.15s",
        boxShadow: isWinning ? "0 0 8px #fbbf24" : undefined,
      }}
      onMouseEnter={(e) => {
        if (canClick && isEmpty) {
          (e.currentTarget as HTMLDivElement).style.background =
            PLAYER_COLORS[currentPlayer] + "99";
        }
      }}
      onMouseLeave={(e) => {
        if (canClick && isEmpty) {
          (e.currentTarget as HTMLDivElement).style.background = "#1e293b";
        }
      }}
    />
  );
}

export function BoardFlat({ gameState, onMove }: BoardFlatProps) {
  const { board, currentPlayer, status, winningLine } = gameState;
  const isPlaying = status === "playing";

  const winSet = new Set(
    (winningLine ?? []).map(([wx, wy, wz]) => `${wx},${wy},${wz}`)
  );

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 16,
        justifyContent: "center",
        padding: "16px 0",
      }}
    >
      {board.map((layer, z) => (
        <div key={z} style={{ textAlign: "center" }}>
          <div
            style={{
              color: "#94a3b8",
              fontSize: 12,
              marginBottom: 6,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            Layer {z + 1}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 44px)",
              gap: 6,
              padding: 10,
              background: "#0f172a",
              borderRadius: 10,
              border: "1px solid #334155",
            }}
          >
            {layer.map((row, y) =>
              row.map((cell, x) => (
                <Cell2D
                  key={`${x}-${y}`}
                  value={cell}
                  x={x}
                  y={y}
                  z={z}
                  isWinning={winSet.has(`${x},${y},${z}`)}
                  canClick={isPlaying}
                  currentPlayer={currentPlayer}
                  onMove={onMove}
                />
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
