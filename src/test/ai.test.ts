import { describe, it, expect } from "vitest";
import { getBestMove } from "../ai/minimax";
import { applyMove, createBoard } from "../game/board";

describe("getBestMove", () => {
  it("returns null on a full board", () => {
    let board = createBoard();
    for (let z = 0; z < 4; z++) {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const player = ((z * 16 + y * 4 + x) % 2 === 0 ? 1 : 2) as 1 | 2;
          board = applyMove(board, { x, y, z }, player);
        }
      }
    }
    expect(getBestMove(board, 1, "easy")).toBeNull();
  });

  it("returns a valid move on an empty board (easy)", () => {
    const board = createBoard();
    const move = getBestMove(board, 1, "easy");
    expect(move).not.toBeNull();
    if (move) {
      expect(move.x).toBeGreaterThanOrEqual(0);
      expect(move.x).toBeLessThanOrEqual(3);
      expect(move.y).toBeGreaterThanOrEqual(0);
      expect(move.y).toBeLessThanOrEqual(3);
      expect(move.z).toBeGreaterThanOrEqual(0);
      expect(move.z).toBeLessThanOrEqual(3);
    }
  });

  it("blocks opponent 3-in-a-row (medium)", () => {
    // Player 1 has 3 in a row on z=0, y=0, x=0..2
    // Player 2 (AI) should block at x=3, y=0, z=0
    let board = createBoard();
    board = applyMove(board, { x: 0, y: 0, z: 0 }, 1);
    board = applyMove(board, { x: 1, y: 0, z: 0 }, 1);
    board = applyMove(board, { x: 2, y: 0, z: 0 }, 1);

    const move = getBestMove(board, 2, "medium");
    // Should block at x=3, y=0, z=0
    expect(move).not.toBeNull();
    if (move) {
      expect(move).toMatchObject({ x: 3, y: 0, z: 0 });
    }
  });

  it("takes winning move when available (medium)", () => {
    // Player 1 has 3 in a row on z=0, y=0, x=0..2
    // AI is player 1 – should complete the 4th
    let board = createBoard();
    board = applyMove(board, { x: 0, y: 0, z: 0 }, 1);
    board = applyMove(board, { x: 1, y: 0, z: 0 }, 1);
    board = applyMove(board, { x: 2, y: 0, z: 0 }, 1);

    const move = getBestMove(board, 1, "medium");
    expect(move).not.toBeNull();
    if (move) {
      expect(move).toMatchObject({ x: 3, y: 0, z: 0 });
    }
  });
});
