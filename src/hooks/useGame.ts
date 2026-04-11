import { useCallback, useEffect, useReducer } from "react";
import { applyMove, createBoard, isEmpty, isBoardFull } from "../game/board";
import { checkWin } from "../game/winChecker";
import { getBestMove } from "../ai/minimax";
import type {
  Difficulty,
  GameMode,
  GameState,
  Move,
  Player,
} from "../game/types";

interface UseGameOptions {
  mode: GameMode;
  difficulty: Difficulty;
}

type Action =
  | { type: "MOVE"; move: Move }
  | { type: "RESET" };

function getInitialState(): GameState {
  return {
    board: createBoard(),
    currentPlayer: 1,
    status: "playing",
    winningLine: null,
  };
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === "RESET") {
    return getInitialState();
  }

  if (action.type === "MOVE") {
    if (state.status !== "playing") return state;

    const { move } = action;
    if (!isEmpty(state.board, move.x, move.y, move.z)) return state;

    const newBoard = applyMove(state.board, move, state.currentPlayer);
    const winLine = checkWin(newBoard, state.currentPlayer);

    if (winLine) {
      return {
        board: newBoard,
        currentPlayer: state.currentPlayer,
        status: state.currentPlayer === 1 ? "player1_wins" : "player2_wins",
        winningLine: winLine,
      };
    }

    if (isBoardFull(newBoard)) {
      return {
        board: newBoard,
        currentPlayer: state.currentPlayer,
        status: "draw",
        winningLine: null,
      };
    }

    const next: Player = state.currentPlayer === 1 ? 2 : 1;
    return {
      board: newBoard,
      currentPlayer: next,
      status: "playing",
      winningLine: null,
    };
  }

  return state;
}

export function useGame({ mode, difficulty }: UseGameOptions) {
  const [state, dispatch] = useReducer(reducer, undefined, getInitialState);

  const makeMove = useCallback(
    (move: Move) => {
      dispatch({ type: "MOVE", move });
    },
    []
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  // Trigger AI move when it's the computer's turn
  useEffect(() => {
    if (state.status !== "playing") return;

    const isAiTurn =
      (mode === "pvc" && state.currentPlayer === 2) ||
      mode === "cvc";

    if (!isAiTurn) return;

    const timer = setTimeout(() => {
      const aiPlayer = state.currentPlayer;
      const best = getBestMove(state.board, aiPlayer, difficulty);
      if (best) {
        dispatch({ type: "MOVE", move: best });
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [state.board, state.currentPlayer, state.status, mode, difficulty]);

  return { state, makeMove, reset };
}
