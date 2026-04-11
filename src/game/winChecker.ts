import { BOARD_SIZE } from "./board";
import type { Board, Player } from "./types";

type Coord = [number, number, number]; // [x, y, z]
type Line = Coord[];

/**
 * Precompute all 76 winning lines in a 4x4x4 board.
 *
 * Categories:
 *   - 16 lines along X axis  (fixed y, z; x varies)
 *   - 16 lines along Y axis  (fixed x, z; y varies)
 *   - 16 lines along Z axis  (fixed x, y; z varies)
 *   -  8 lines along XY diag (fixed z; x+y or x-y diagonal)
 *   -  8 lines along XZ diag (fixed y; x+z or x-z diagonal)
 *   -  8 lines along YZ diag (fixed x; y+z or y-z diagonal)
 *   -  4 lines along XYZ space diagonals
 *   Total: 76
 */
function buildWinningLines(): Line[] {
  const N = BOARD_SIZE;
  const lines: Line[] = [];

  // Along X axis: for each (y, z), x=0..3
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      lines.push([[0, y, z], [1, y, z], [2, y, z], [3, y, z]]);
    }
  }

  // Along Y axis: for each (x, z), y=0..3
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      lines.push([[x, 0, z], [x, 1, z], [x, 2, z], [x, 3, z]]);
    }
  }

  // Along Z axis: for each (x, y), z=0..3
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      lines.push([[x, y, 0], [x, y, 1], [x, y, 2], [x, y, 3]]);
    }
  }

  // XY diagonals (fixed z)
  for (let z = 0; z < N; z++) {
    // x+ y+ diagonal
    lines.push([[0, 0, z], [1, 1, z], [2, 2, z], [3, 3, z]]);
    // x+ y- diagonal
    lines.push([[0, 3, z], [1, 2, z], [2, 1, z], [3, 0, z]]);
  }

  // XZ diagonals (fixed y)
  for (let y = 0; y < N; y++) {
    // x+ z+ diagonal
    lines.push([[0, y, 0], [1, y, 1], [2, y, 2], [3, y, 3]]);
    // x+ z- diagonal
    lines.push([[0, y, 3], [1, y, 2], [2, y, 1], [3, y, 0]]);
  }

  // YZ diagonals (fixed x)
  for (let x = 0; x < N; x++) {
    // y+ z+ diagonal
    lines.push([[x, 0, 0], [x, 1, 1], [x, 2, 2], [x, 3, 3]]);
    // y+ z- diagonal
    lines.push([[x, 0, 3], [x, 1, 2], [x, 2, 1], [x, 3, 0]]);
  }

  // 4 main space diagonals
  lines.push([[0, 0, 0], [1, 1, 1], [2, 2, 2], [3, 3, 3]]);
  lines.push([[3, 0, 0], [2, 1, 1], [1, 2, 2], [0, 3, 3]]);
  lines.push([[0, 3, 0], [1, 2, 1], [2, 1, 2], [3, 0, 3]]);
  lines.push([[3, 3, 0], [2, 2, 1], [1, 1, 2], [0, 0, 3]]);

  return lines;
}

export const WINNING_LINES: Line[] = buildWinningLines();

/** Bitmask for each winning line (bit index = z*16 + y*4 + x) */
const WIN_MASKS: { mask: bigint; coords: Coord[] }[] = WINNING_LINES.map(
  (line) => ({
    coords: line,
    mask: line.reduce(
      (m, [x, y, z]) => m | (1n << BigInt(z * 16 + y * 4 + x)),
      0n
    ),
  })
);

/**
 * Check if a player has won using bitmask operations.
 * Returns the winning line coordinates, or null if no win.
 */
export function checkWin(
  board: Board,
  player: Player
): Coord[] | null {
  const playerBits = player === 1 ? board.p1 : board.p2;
  for (const { mask, coords } of WIN_MASKS) {
    if ((playerBits & mask) === mask) return coords;
  }
  return null;
}

/**
 * Count how many lines contain exactly `count` pieces of `player` and 0 of the other.
 * Used as a heuristic in the AI evaluation function.
 */
export function countThreats(
  board: Board,
  player: Player,
  count: number
): number {
  const playerBits = player === 1 ? board.p1 : board.p2;
  const oppBits = player === 1 ? board.p2 : board.p1;
  let threats = 0;
  for (const { mask, coords } of WIN_MASKS) {
    // Skip if the opponent has any piece on this line
    if ((oppBits & mask) !== 0n) continue;
    // Count player pieces on this line
    let playerCount = 0;
    for (const [x, y, z] of coords) {
      const idx = BigInt(z * 16 + y * 4 + x);
      if ((playerBits >> idx) & 1n) playerCount++;
    }
    if (playerCount === count) threats++;
  }
  return threats;
}

/**
 * Assist mode: find reach lines (3-in-a-row with one empty cell) for the current
 * player and their opponent, returning pieces to highlight and immediately playable
 * positions to show as guides.
 *
 * A position (ex, ey, ez) is "immediately playable" under gravity rules when all
 * cells below it in column (ex, ey) are already occupied.
 */
export function getAssistInfo(
  board: Board,
  currentPlayer: Player
): {
  /** Coordinates of current player's pieces that form a 3-in-a-row (potential win). */
  reachCells: Set<string>;
  /** Immediately playable cells where current player can complete a 4-in-a-row. */
  winMoves: [number, number, number][];
  /** Coordinates of opponent's pieces that form a 3-in-a-row (danger). */
  threatCells: Set<string>;
  /** Immediately playable cells where opponent could complete a 4-in-a-row. */
  blockMoves: [number, number, number][];
} {
  const playerBits = currentPlayer === 1 ? board.p1 : board.p2;
  const oppBits = currentPlayer === 1 ? board.p2 : board.p1;
  const occupied = board.p1 | board.p2;

  const reachCells = new Set<string>();
  const threatCells = new Set<string>();
  const winMovesSet = new Set<string>();
  const blockMovesSet = new Set<string>();
  const winMoves: [number, number, number][] = [];
  const blockMoves: [number, number, number][] = [];

  /** True when the cell is the next gravity slot in its column (all below are filled). */
  function isPlayable(ex: number, ey: number, ez: number): boolean {
    for (let zz = 0; zz < ez; zz++) {
      const idx = BigInt(zz * 16 + ey * 4 + ex);
      if (!((occupied >> idx) & 1n)) return false;
    }
    return true;
  }

  for (const { mask, coords } of WIN_MASKS) {
    // --- Current player's reach lines ---
    if ((oppBits & mask) === 0n) {
      let playerCount = 0;
      let emptyCell: [number, number, number] | null = null;
      for (const [x, y, z] of coords) {
        const idx = BigInt(z * 16 + y * 4 + x);
        if ((playerBits >> idx) & 1n) playerCount++;
        else emptyCell = [x, y, z];
      }
      if (playerCount === 3 && emptyCell !== null) {
        for (const [x, y, z] of coords) {
          const idx = BigInt(z * 16 + y * 4 + x);
          if ((playerBits >> idx) & 1n) reachCells.add(`${x},${y},${z}`);
        }
        const [ex, ey, ez] = emptyCell;
        if (isPlayable(ex, ey, ez)) {
          const key = `${ex},${ey},${ez}`;
          if (!winMovesSet.has(key)) {
            winMovesSet.add(key);
            winMoves.push(emptyCell);
          }
        }
      }
    }

    // --- Opponent's reach lines (threats to block) ---
    if ((playerBits & mask) === 0n) {
      let oppCount = 0;
      let emptyCell: [number, number, number] | null = null;
      for (const [x, y, z] of coords) {
        const idx = BigInt(z * 16 + y * 4 + x);
        if ((oppBits >> idx) & 1n) oppCount++;
        else emptyCell = [x, y, z];
      }
      if (oppCount === 3 && emptyCell !== null) {
        for (const [x, y, z] of coords) {
          const idx = BigInt(z * 16 + y * 4 + x);
          if ((oppBits >> idx) & 1n) threatCells.add(`${x},${y},${z}`);
        }
        const [ex, ey, ez] = emptyCell;
        if (isPlayable(ex, ey, ez)) {
          const key = `${ex},${ey},${ez}`;
          if (!blockMovesSet.has(key)) {
            blockMovesSet.add(key);
            blockMoves.push(emptyCell);
          }
        }
      }
    }
  }

  return { reachCells, winMoves, threatCells, blockMoves };
}
