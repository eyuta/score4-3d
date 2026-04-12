# score4-3d

Demo: https://eyuta.github.io/score4-3d/

3D Score4 (立体四目並べ) — a 4×4×4 Connect Four web app built with React, TypeScript, and Three.js.

## Features

- **4×4×4 Board**: 64-cell 3D grid with 76 possible winning lines (rows, columns, pillars, and all diagonals including space diagonals)
- **3D View**: Interactive three-dimensional board rendered with [react-three-fiber](https://docs.pmnd.rs/react-three-fiber) — drag to rotate, scroll to zoom
- **Layered View**: Classic 2D grid showing all 4 layers simultaneously
- **AI Opponent**: Minimax algorithm with alpha-beta pruning at three difficulty levels (Easy / Medium / Hard)
- **Game Modes**: Player vs Player, Player vs CPU, CPU vs CPU

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI Framework | React 19 + TypeScript |
| Build Tool | Vite |
| 3D Rendering | Three.js + @react-three/fiber + @react-three/drei |
| AI | Minimax with Alpha-Beta Pruning |
| Testing | Vitest |

## Getting Started

```bash
npm install
npm run dev       # development server at http://localhost:5173
npm run build     # production build
npm test          # run unit tests
npm run lint      # lint
```

## Deployment

This project is configured for deployment on [Vercel](https://vercel.com/).

To deploy, connect your repository to Vercel. The `vercel.json` configuration specifies the build command (`npm run build`), the output directory (`dist`), and a rewrite rule so that the SPA handles all routes correctly.

## Architecture

```
src/
├── game/
│   ├── types.ts        # CellState, Board, Player, GameState types
│   ├── board.ts        # Board creation, cloning, move application
│   └── winChecker.ts   # 76 winning lines, win detection, threat counting
├── ai/
│   └── minimax.ts      # Minimax + alpha-beta pruning, difficulty levels
├── components/
│   ├── Board3D.tsx     # Canvas wrapper (react-three-fiber)
│   ├── BoardLayer3D.tsx# 3D layer + cell rendering
│   ├── BoardFlat.tsx   # 2D layered grid view
│   └── GameInfo.tsx    # Status bar, controls
├── hooks/
│   └── useGame.ts      # Game state reducer + AI effect
└── test/
    ├── game.test.ts    # Board & win detection tests
    └── ai.test.ts      # AI move tests
```

## Winning Lines (76 total)

| Direction | Count |
|-----------|-------|
| Along X axis | 16 |
| Along Y axis | 16 |
| Along Z axis (pillars) | 16 |
| XY planar diagonals | 8 |
| XZ planar diagonals | 8 |
| YZ planar diagonals | 8 |
| 3D space diagonals | 4 |
| **Total** | **76** |
