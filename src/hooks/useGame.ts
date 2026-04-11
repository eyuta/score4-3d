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
  | { type: "RESET" }
  | { type: "UNDO" };

interface InternalState {
  current: GameState;
  history: GameState[];
}

function getInitialState(): GameState {
  return {
    board: createBoard(),
    currentPlayer: 1,
    status: "playing",
    winningLine: null,
  };
}

function getInitialInternalState(): InternalState {
  return { current: getInitialState(), history: [] };
}

function reducer(state: InternalState, action: Action): InternalState {
  if (action.type === "RESET") {
    return getInitialInternalState();
  }

  if (action.type === "UNDO") {
    const { history } = state;
    if (history.length === 0) return state;
    const stepsBack = Math.min(2, history.length);
    return {
      current: history[history.length - stepsBack],
      history: history.slice(0, history.length - stepsBack),
    };
  }

  if (action.type === "MOVE") {
    const { current } = state;
    if (current.status !== "playing") return state;

    const { move } = action;
    if (!isEmpty(current.board, move.x, move.y, move.z)) return state;

    const newBoard = applyMove(current.board, move, current.currentPlayer);
    const winLine = checkWin(newBoard, current.currentPlayer);

    if (winLine) {
      return {
        current: {
          board: newBoard,
          currentPlayer: current.currentPlayer,
          status: current.currentPlayer === 1 ? "player1_wins" : "player2_wins",
          winningLine: winLine,
        },
        history: [...state.history, current],
      };
    }

    if (isBoardFull(newBoard)) {
      return {
        current: {
          board: newBoard,
          currentPlayer: current.currentPlayer,
          status: "draw",
          winningLine: null,
        },
        history: [...state.history, current],
      };
    }

    const next: Player = current.currentPlayer === 1 ? 2 : 1;
    return {
      current: {
        board: newBoard,
        currentPlayer: next,
        status: "playing",
        winningLine: null,
      },
      history: [...state.history, current],
    };
  }

  return state;
}

export function useGame({ mode, difficulty }: UseGameOptions) {
  const [internalState, dispatch] = useReducer(
    reducer,
    undefined,
    getInitialInternalState
  );

  const state = internalState.current;
  const canUndo = internalState.history.length > 0;

  const makeMove = useCallback(
    (move: Move) => {
      dispatch({ type: "MOVE", move });
    },
    []
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  const undo = useCallback(() => {
    dispatch({ type: "UNDO" });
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

  return { state, makeMove, reset, undo, canUndo };
}
