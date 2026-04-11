import type { Board, CellState, Move, Player } from "./types";

export const BOARD_SIZE = 4;

/** Create an empty 4x4x4 board */
export function createBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => 0 as CellState)
    )
  );
}

/** Deep clone a board */
export function cloneBoard(board: Board): Board {
  return board.map((layer) => layer.map((row) => [...row]));
}

/** Return true if the cell (x, y, z) is empty */
export function isEmpty(board: Board, x: number, y: number, z: number): boolean {
  return board[z][y][x] === 0;
}

/** Place a piece on the board (returns new board, does not mutate) */
export function applyMove(board: Board, move: Move, player: Player): Board {
  const next = cloneBoard(board);
  next[move.z][move.y][move.x] = player;
  return next;
}

/** Return all valid moves (empty cells) */
export function getValidMoves(board: Board): Move[] {
  const moves: Move[] = [];
  for (let z = 0; z < BOARD_SIZE; z++) {
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        if (board[z][y][x] === 0) {
          moves.push({ x, y, z });
        }
      }
    }
  }
  return moves;
}

/** Return true if the board is completely full */
export function isBoardFull(board: Board): boolean {
  return getValidMoves(board).length === 0;
}
