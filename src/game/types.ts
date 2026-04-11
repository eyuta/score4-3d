/**
 * Bitboard representation of the 4×4×4 board.
 * Each bigint has 64 bits; bit index = z*16 + y*4 + x.
 * p1 has a 1-bit for every cell occupied by player 1.
 * p2 has a 1-bit for every cell occupied by player 2.
 */
export interface Bitboard {
  p1: bigint;
  p2: bigint;
}

export type Board = Bitboard;

export type CellState = 0 | 1 | 2; // 0=empty, 1=player1, 2=player2

export type Player = 1 | 2;

export type GameStatus =
  | "playing"
  | "player1_wins"
  | "player2_wins"
  | "draw";

export interface GameState {
  board: Board;
  currentPlayer: Player;
  status: GameStatus;
  winningLine: [number, number, number][] | null;
}

export interface Move {
  x: number;
  y: number;
  z: number;
}

export type Difficulty = "easy" | "medium" | "hard";

export type GameMode = "pvp" | "pvc" | "cvc";
