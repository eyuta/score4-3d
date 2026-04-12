/// <reference lib="webworker" />

import { getBestMove } from "./minimax";
import type { Board, Difficulty, Move, Player } from "../game/types";

interface AiRequestMessage {
  id: number;
  board: Board;
  aiPlayer: Player;
  difficulty: Difficulty;
}

interface AiResponseMessage {
  id: number;
  move: Move | null;
}

self.addEventListener("message", (event: MessageEvent<AiRequestMessage>) => {
  const { id, board, aiPlayer, difficulty } = event.data;
  const move = getBestMove(board, aiPlayer, difficulty);
  const response: AiResponseMessage = { id, move };
  self.postMessage(response);
});

export {};
