export type CellState = 0 | 1 | 2; // 0=empty, 1=player1, 2=player2

export type Board = CellState[][][]; // board[z][y][x], z=layer, y=row, x=col, each 0-3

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
