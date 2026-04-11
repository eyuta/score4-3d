import { applyMove, getGravityMoves, isBoardFull } from "../game/board";
import { checkWin, countThreats } from "../game/winChecker";
import type { Board, Difficulty, Move, Player } from "../game/types";

/** Map difficulty to maximum search depth */
const DEPTH_MAP: Record<Difficulty, number> = {
  easy: 1,
  medium: 3,
  hard: 5,
};

/** Evaluate the board from the perspective of `aiPlayer`. */
function evaluate(board: Board, aiPlayer: Player): number {
  const opponent = aiPlayer === 1 ? 2 : 1;

  if (checkWin(board, aiPlayer)) return 100_000;
  if (checkWin(board, opponent)) return -100_000;

  // Heuristic: weighted count of open threats
  const score =
    countThreats(board, aiPlayer, 3) * 1000 +
    countThreats(board, aiPlayer, 2) * 10 +
    countThreats(board, aiPlayer, 1) * 1 -
    countThreats(board, opponent, 3) * 1000 -
    countThreats(board, opponent, 2) * 10 -
    countThreats(board, opponent, 1) * 1;

  return score;
}

/** Minimax with alpha-beta pruning */
function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  aiPlayer: Player
): number {
  const opponent: Player = aiPlayer === 1 ? 2 : 1;

  if (checkWin(board, aiPlayer)) return 100_000 + depth;
  if (checkWin(board, opponent)) return -(100_000 + depth);
  if (isBoardFull(board) || depth === 0) return evaluate(board, aiPlayer);

  const currentPlayer: Player = isMaximizing ? aiPlayer : opponent;
  const moves = getGravityMoves(board);

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      const next = applyMove(board, move, currentPlayer);
      const score = minimax(next, depth - 1, alpha, beta, false, aiPlayer);
      maxEval = Math.max(maxEval, score);
      alpha = Math.max(alpha, score);
      if (beta <= alpha) break; // beta cut-off
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      const next = applyMove(board, move, currentPlayer);
      const score = minimax(next, depth - 1, alpha, beta, true, aiPlayer);
      minEval = Math.min(minEval, score);
      beta = Math.min(beta, score);
      if (beta <= alpha) break; // alpha cut-off
    }
    return minEval;
  }
}

/** Return the best move for `aiPlayer` given the current board and difficulty. */
export function getBestMove(
  board: Board,
  aiPlayer: Player,
  difficulty: Difficulty
): Move | null {
  const depth = DEPTH_MAP[difficulty];
  const moves = getGravityMoves(board);
  if (moves.length === 0) return null;

  let bestMove: Move = moves[0];
  let bestScore = -Infinity;

  // Shuffle moves to add variety (especially at lower depths)
  const shuffled = [...moves].sort(() => Math.random() - 0.5);

  for (const move of shuffled) {
    const next = applyMove(board, move, aiPlayer);
    const score = minimax(next, depth - 1, -Infinity, Infinity, false, aiPlayer);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}
