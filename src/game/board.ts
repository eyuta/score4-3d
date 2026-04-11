import type { Board, CellState, Move, Player } from "./types";

export const BOARD_SIZE = 4;

/** All 64 board bits set to 1 */
const ALL_BITS = (1n << 64n) - 1n;

/** Bit index for cell (x, y, z): z*16 + y*4 + x */
function bitIdx(x: number, y: number, z: number): bigint {
  return BigInt(z * 16 + y * 4 + x);
}

/** Create an empty bitboard */
export function createBoard(): Board {
  return { p1: 0n, p2: 0n };
}

/** Clone a bitboard (bigints are immutable; this is a shallow struct copy) */
export function cloneBoard(board: Board): Board {
  return { p1: board.p1, p2: board.p2 };
}

/** Return the cell state at (x, y, z) */
export function getCellState(board: Board, x: number, y: number, z: number): CellState {
  const idx = bitIdx(x, y, z);
  if ((board.p1 >> idx) & 1n) return 1;
  if ((board.p2 >> idx) & 1n) return 2;
  return 0;
}

/** Return true if the cell (x, y, z) is empty */
export function isEmpty(board: Board, x: number, y: number, z: number): boolean {
  const idx = bitIdx(x, y, z);
  return !((board.p1 | board.p2) >> idx & 1n);
}

/** Place a piece on the board (returns new board, does not mutate) */
export function applyMove(board: Board, move: Move, player: Player): Board {
  const bit = 1n << bitIdx(move.x, move.y, move.z);
  if (player === 1) {
    return { p1: board.p1 | bit, p2: board.p2 };
  }
  return { p1: board.p1, p2: board.p2 | bit };
}

/** Return all valid moves (empty cells) */
export function getValidMoves(board: Board): Move[] {
  const occupied = board.p1 | board.p2;
  const moves: Move[] = [];
  for (let z = 0; z < BOARD_SIZE; z++) {
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const idx = bitIdx(x, y, z);
        if (!((occupied >> idx) & 1n)) {
          moves.push({ x, y, z });
        }
      }
    }
  }
  return moves;
}

/** Return true if the board is completely full */
export function isBoardFull(board: Board): boolean {
  return (board.p1 | board.p2) === ALL_BITS;
}

/** Return the lowest empty z for column (x, y), or -1 if the column is full */
export function getDropZ(board: Board, x: number, y: number): number {
  for (let z = 0; z < BOARD_SIZE; z++) {
    if (isEmpty(board, x, y, z)) return z;
  }
  return -1;
}

/** Return one valid move per non-full column (gravity rules: pieces fall to lowest z) */
export function getGravityMoves(board: Board): Move[] {
  const moves: Move[] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const z = getDropZ(board, x, y);
      if (z !== -1) {
        moves.push({ x, y, z });
      }
    }
  }
  return moves;
}
