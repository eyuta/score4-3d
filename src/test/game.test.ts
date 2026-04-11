import { describe, it, expect } from "vitest";
import { createBoard, applyMove, getValidMoves, isBoardFull, getCellState } from "../game/board";
import { checkWin, WINNING_LINES, countThreats } from "../game/winChecker";

describe("createBoard", () => {
  it("creates an empty bitboard with p1=0n and p2=0n", () => {
    const board = createBoard();
    expect(board.p1).toBe(0n);
    expect(board.p2).toBe(0n);
  });

  it("all 64 cells are empty on a new board", () => {
    const board = createBoard();
    for (let z = 0; z < 4; z++) {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          expect(getCellState(board, x, y, z)).toBe(0);
        }
      }
    }
  });
});

describe("WINNING_LINES", () => {
  it("has exactly 76 winning lines", () => {
    expect(WINNING_LINES).toHaveLength(76);
  });

  it("every line has exactly 4 cells", () => {
    WINNING_LINES.forEach((line) => expect(line).toHaveLength(4));
  });

  it("all coordinates are in range [0,3]", () => {
    WINNING_LINES.forEach((line) => {
      line.forEach(([x, y, z]) => {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(3);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(3);
        expect(z).toBeGreaterThanOrEqual(0);
        expect(z).toBeLessThanOrEqual(3);
      });
    });
  });
});

describe("checkWin", () => {
  it("returns null on empty board", () => {
    const board = createBoard();
    expect(checkWin(board, 1)).toBeNull();
    expect(checkWin(board, 2)).toBeNull();
  });

  it("detects win along X axis (z=0, y=0)", () => {
    let board = createBoard();
    for (let x = 0; x < 4; x++) {
      board = applyMove(board, { x, y: 0, z: 0 }, 1);
    }
    const line = checkWin(board, 1);
    expect(line).not.toBeNull();
    expect(line).toHaveLength(4);
  });

  it("detects win along Z axis (x=0, y=0)", () => {
    let board = createBoard();
    for (let z = 0; z < 4; z++) {
      board = applyMove(board, { x: 0, y: 0, z }, 2);
    }
    const line = checkWin(board, 2);
    expect(line).not.toBeNull();
  });

  it("detects win along main space diagonal", () => {
    let board = createBoard();
    const diag = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [3, 3, 3]];
    for (const [x, y, z] of diag) {
      board = applyMove(board, { x, y, z }, 1);
    }
    expect(checkWin(board, 1)).not.toBeNull();
  });

  it("detects win along XY diagonal in layer 0", () => {
    let board = createBoard();
    const diag = [[0, 0, 0], [1, 1, 0], [2, 2, 0], [3, 3, 0]];
    for (const [x, y, z] of diag) {
      board = applyMove(board, { x, y, z }, 1);
    }
    expect(checkWin(board, 1)).not.toBeNull();
  });

  it("does not detect win for opponent's pieces", () => {
    let board = createBoard();
    for (let x = 0; x < 4; x++) {
      board = applyMove(board, { x, y: 0, z: 0 }, 1);
    }
    expect(checkWin(board, 2)).toBeNull();
  });

  it("does not detect partial win (3 in a row)", () => {
    let board = createBoard();
    for (let x = 0; x < 3; x++) {
      board = applyMove(board, { x, y: 0, z: 0 }, 1);
    }
    expect(checkWin(board, 1)).toBeNull();
  });
});

describe("applyMove", () => {
  it("places a piece correctly and does not mutate the original", () => {
    const board = createBoard();
    const next = applyMove(board, { x: 1, y: 2, z: 3 }, 1);
    expect(getCellState(next, 1, 2, 3)).toBe(1);
    expect(getCellState(board, 1, 2, 3)).toBe(0); // original untouched
    // Bitboard: original p1 must still be 0
    expect(board.p1).toBe(0n);
  });
});

describe("getValidMoves", () => {
  it("returns 64 moves on empty board", () => {
    const board = createBoard();
    expect(getValidMoves(board)).toHaveLength(64);
  });

  it("decreases by 1 after each move", () => {
    let board = createBoard();
    board = applyMove(board, { x: 0, y: 0, z: 0 }, 1);
    expect(getValidMoves(board)).toHaveLength(63);
  });
});

describe("isBoardFull", () => {
  it("returns false on empty board", () => {
    expect(isBoardFull(createBoard())).toBe(false);
  });

  it("returns true when all 64 cells are filled", () => {
    let board = createBoard();
    for (let z = 0; z < 4; z++) {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const player = ((z * 16 + y * 4 + x) % 2 === 0 ? 1 : 2) as 1 | 2;
          board = applyMove(board, { x, y, z }, player);
        }
      }
    }
    expect(isBoardFull(board)).toBe(true);
  });
});

describe("countThreats", () => {
  it("returns 0 threats on empty board", () => {
    const board = createBoard();
    expect(countThreats(board, 1, 3)).toBe(0);
  });

  it("counts 3-in-a-row threats correctly", () => {
    let board = createBoard();
    // Place 3 in a row along x-axis (z=0, y=0)
    for (let x = 0; x < 3; x++) {
      board = applyMove(board, { x, y: 0, z: 0 }, 1);
    }
    const threats = countThreats(board, 1, 3);
    expect(threats).toBeGreaterThanOrEqual(1);
  });
});
