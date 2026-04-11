import { useMemo } from "react";
import { getCellState } from "../game/board";
import { getAssistInfo } from "../game/winChecker";
import type { CellState, GameState, Move, Player } from "../game/types";

interface BoardFlatProps {
  gameState: GameState;
  onMove: (move: Move) => void;
  assistMode?: boolean;
  isAiTurn?: boolean;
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
  isReach,
  isThreat,
  isWinGuide,
  isBlockGuide,
  canClick,
  currentPlayer,
  onMove,
}: {
  value: CellState;
  x: number;
  y: number;
  z: number;
  isWinning: boolean;
  isReach: boolean;
  isThreat: boolean;
  isWinGuide: boolean;
  isBlockGuide: boolean;
  canClick: boolean;
  currentPlayer: Player;
  onMove: (move: Move) => void;
}) {
  const isEmpty = value === 0;

  let bg = "#0f172a";
  let border = "#1e3a5f";
  let shadow = "";
  let extraClass = "";
  let cssVars: React.CSSProperties = {};

  if (isWinning) {
    bg = "#fbbf24";
    border = "#f59e0b";
    shadow = "0 0 12px #fbbf24, 0 0 24px #f59e0b66";
  } else if (isWinGuide) {
    bg = "#78350f88";
    border = "#fbbf24";
    extraClass = "assist-guide";
    cssVars = { "--guide-color": "#fbbf2466" } as React.CSSProperties;
  } else if (isBlockGuide) {
    bg = "#7f1d1d88";
    border = "#f97316";
    extraClass = "assist-guide";
    cssVars = { "--guide-color": "#f9731666" } as React.CSSProperties;
  } else if (isReach) {
    bg = PLAYER_COLORS[value as Player];
    border = bg;
    extraClass = "assist-reach";
    cssVars = { "--reach-color": bg + "99" } as React.CSSProperties;
  } else if (isThreat) {
    bg = PLAYER_COLORS[value as Player];
    border = bg;
    extraClass = "assist-reach";
    cssVars = { "--reach-color": bg + "99" } as React.CSSProperties;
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
      className={extraClass}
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
        ...cssVars,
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
          if (isWinGuide) {
            el.style.background = "#78350f88";
            el.style.border = "2px solid #fbbf24";
            el.style.boxShadow = "";
          } else if (isBlockGuide) {
            el.style.background = "#7f1d1d88";
            el.style.border = "2px solid #f97316";
            el.style.boxShadow = "";
          } else {
            el.style.background = "#0f172a";
            el.style.border = "2px solid #1e3a5f";
            el.style.boxShadow = "";
          }
        }
      }}
    />
  );
}

export function BoardFlat({ gameState, onMove, assistMode, isAiTurn }: BoardFlatProps) {
  const { board, currentPlayer, status, winningLine } = gameState;
  const isPlaying = status === "playing";
  const isInteractive = isPlaying && !isAiTurn;

  const winSet = new Set(
    (winningLine ?? []).map(([wx, wy, wz]) => `${wx},${wy},${wz}`)
  );

  const assistInfo = useMemo(() => {
    if (!assistMode || !isPlaying) return null;
    return getAssistInfo(board, currentPlayer);
  }, [assistMode, board, currentPlayer, isPlaying]);

  const winGuideSet = new Set(
    (assistInfo?.winMoves ?? []).map(([x, y, z]) => `${x},${y},${z}`)
  );
  const blockGuideSet = new Set(
    (assistInfo?.blockMoves ?? []).map(([x, y, z]) => `${x},${y},${z}`)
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
                const key = `${x},${y},${z}`;
                return (
                  <Cell2D
                    key={`${x}-${y}`}
                    value={cell}
                    x={x}
                    y={y}
                    z={z}
                    isWinning={winSet.has(key)}
                    isReach={!!(assistInfo?.reachCells.has(key))}
                    isThreat={!!(assistInfo?.threatCells.has(key))}
                    isWinGuide={winGuideSet.has(key)}
                    isBlockGuide={blockGuideSet.has(key)}
                    canClick={isInteractive}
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
