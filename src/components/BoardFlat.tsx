import { getCellState } from "../game/board";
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

  let bg = "#0f172a";
  let border = "#1e3a5f";
  let shadow = "";
  if (isWinning) {
    bg = "#fbbf24";
    border = "#f59e0b";
    shadow = "0 0 12px #fbbf24, 0 0 24px #f59e0b66";
  } else if (!isEmpty) {
    bg = PLAYER_COLORS[value as Player];
    border = bg;
    shadow = `0 0 8px ${bg}99`;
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
        transition: "background 0.15s, border 0.15s, box-shadow 0.15s",
        boxShadow: shadow || undefined,
      }}
      onMouseEnter={(e) => {
        if (canClick && isEmpty) {
          const el = e.currentTarget as HTMLDivElement;
          el.style.background = PLAYER_COLORS[currentPlayer] + "55";
          el.style.border = `2px solid ${PLAYER_COLORS[currentPlayer]}`;
          el.style.boxShadow = `0 0 8px ${PLAYER_COLORS[currentPlayer]}88`;
        }
      }}
      onMouseLeave={(e) => {
        if (canClick && isEmpty) {
          const el = e.currentTarget as HTMLDivElement;
          el.style.background = "#0f172a";
          el.style.border = "2px solid #1e3a5f";
          el.style.boxShadow = "";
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
    <div className="flex flex-wrap gap-4 justify-center p-4">
      {Array.from({ length: 4 }, (_, z) => (
        <div key={z} className="text-center">
          <div className="text-cyan-500 text-xs mb-1.5 tracking-widest uppercase font-mono">
            Layer {z + 1}
          </div>
          <div
            className="inline-grid gap-1.5 p-2.5 rounded-xl border border-cyan-900/60"
            style={{
              gridTemplateColumns: "repeat(4, 44px)",
              background: "rgba(2,8,23,0.85)",
              boxShadow: "0 0 16px rgba(6,182,212,0.08)",
            }}
          >
            {Array.from({ length: 4 }, (_, y) =>
              Array.from({ length: 4 }, (_, x) => {
                const cell = getCellState(board, x, y, z);
                return (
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
                );
              })
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
