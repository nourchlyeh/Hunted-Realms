export type TerrainSymbol = '.' | 'h' | 'b' | '~' | '#';

export type Difficulty = 'small' | 'medium' | 'large';

export type AlgorithmId = 'bfs' | 'dijkstra' | 'astar';

export type AppScreen = 'menu' | 'adventure' | 'arena' | 'builder';

export type AdventurePhase = 'playing' | 'paused' | 'victory' | 'defeat';

export type ArenaPhase = 'ready' | 'racing' | 'paused' | 'finished';

export type BuilderPhase = 'ready' | 'building' | 'paused' | 'finished';

export type BlueprintId = 'tower' | 'chapel' | 'portal' | 'procedural';

export type GhostPersonality = 'bfs' | 'dijkstra' | 'astar';

export interface GridCoord {
  x: number;
  z: number;
}

export interface TerrainInfo {
  symbol: TerrainSymbol;
  name: string;
  cost: number;
  speedMultiplier: number;
  color: string;
  minimapColor: string;
  description: string;
}

export const TERRAIN_INFO: Record<TerrainSymbol, TerrainInfo> = {
  '.': {
    symbol: '.',
    name: 'Normal Ground',
    cost: 1,
    speedMultiplier: 1.0,
    color: '#344c3c',
    minimapColor: '#2d4536',
    description: 'Packed mossy earth. Standard movement speed.',
  },
  h: {
    symbol: 'h',
    name: 'Thick Grass',
    cost: 2,
    speedMultiplier: 0.78,
    color: '#2c6b4d',
    minimapColor: '#24664a',
    description: 'Overgrown twilight grass. Slight movement penalty.',
  },
  b: {
    symbol: 'b',
    name: 'Mud Bog',
    cost: 5,
    speedMultiplier: 0.5,
    color: '#4e3829',
    minimapColor: '#5c412e',
    description: 'Thick muddy mire. Strongly slows explorers and ghosts.',
  },
  '~': {
    symbol: '~',
    name: 'Haunted Water',
    cost: 10,
    speedMultiplier: 0.34,
    color: '#1e5f7f',
    minimapColor: '#1d6f96',
    description: 'Deep icy water. Severely increases pathfinding cost.',
  },
  '#': {
    symbol: '#',
    name: 'Stone Wall',
    cost: Infinity,
    speedMultiplier: 0,
    color: '#323c52',
    minimapColor: '#111827',
    description: 'Impassable castle wall.',
  },
};

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  size: number; // Always odd for clean maze corridors
  crystals: number;
  loopChance: number;
  terrainCoverage: number;
  ghostSpeedBase: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  small: {
    id: 'small',
    label: 'Small',
    size: 15,
    crystals: 4,
    loopChance: 0.28,
    terrainCoverage: 0.44,
    ghostSpeedBase: 2.35,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    size: 21,
    crystals: 6,
    loopChance: 0.26,
    terrainCoverage: 0.48,
    ghostSpeedBase: 2.55,
  },
  large: {
    id: 'large',
    label: 'Large',
    size: 27,
    crystals: 9,
    loopChance: 0.25,
    terrainCoverage: 0.52,
    ghostSpeedBase: 2.7,
  },
};

export const ALGORITHM_META: Record<
  AlgorithmId,
  {
    id: AlgorithmId;
    name: string;
    ghostTitle: string;
    color: string;
    hex: number;
    shortDesc: string;
    behaviorNote: string;
  }
> = {
  bfs: {
    id: 'bfs',
    name: 'BFS',
    ghostTitle: 'Red Wraith',
    color: '#ef4444',
    hex: 0xef4444,
    shortDesc: 'Breadth-First Search',
    behaviorNote: 'Minimizes step count only; ignores mud and water costs.',
  },
  dijkstra: {
    id: 'dijkstra',
    name: 'Dijkstra',
    ghostTitle: 'Orange Sentinel',
    color: '#f97316',
    hex: 0xf97316,
    shortDesc: 'Weighted Shortest Path',
    behaviorNote: 'Guarantees the lowest total terrain cost without a heuristic.',
  },
  astar: {
    id: 'astar',
    name: 'A*',
    ghostTitle: 'Purple Mystic',
    color: '#a855f7',
    hex: 0xa855f7,
    shortDesc: 'Heuristic Search',
    behaviorNote: 'Combines terrain cost with Manhattan distance guidance.',
  },
};

export interface MazeData {
  seed: string;
  difficulty: Difficulty;
  width: number;
  height: number;
  cells: TerrainSymbol[][];
  spawn: GridCoord;
  exit: GridCoord;
  crystals: GridCoord[];
  ghostSpawns: [GridCoord, GridCoord, GridCoord];
  guaranteedPathCost: number;
}

export interface AlgorithmResult {
  algorithm: AlgorithmId;
  weight: number;
  path: GridCoord[];
  exploredOrder: GridCoord[];
  totalCost: number;
  pathLength: number;
  executionTimeMs: number;
  isOptimal: boolean;
  found: boolean;
}

export interface GhostStatus {
  id: AlgorithmId;
  name: string;
  ghostTitle: string;
  color: string;
  x: number;
  z: number;
  distance: number;
  pathSteps: number;
  pathCost: number;
}

export interface AdventureSnapshot {
  phase: AdventurePhase;
  seed: string;
  difficulty: Difficulty;
  elapsedSeconds: number;
  crystalsCollected: number;
  crystalsTotal: number;
  exitUnlocked: boolean;
  currentTerrain: TerrainSymbol;
  stamina: number; // 0..1
  isSprinting: boolean;
  closestGhostDistance: number;
  caughtBy: AlgorithmId | null;
  showGhostPaths: boolean;
  playerPos: GridCoord;
  playerYaw: number;
  crystalsRemaining: GridCoord[];
  exitPos: GridCoord;
  ghosts: GhostStatus[];
  maze: MazeData;
}

export interface ArenaCompetitorSnapshot {
  id: AlgorithmId;
  name: string;
  color: string;
  exploredCount: number;
  totalExplored: number;
  pathLength: number;
  totalCost: number;
  executionTimeMs: number;
  isOptimal: boolean;
  found: boolean;
  finishedPlayback: boolean;
}

export type ArenaTool = 'orbit' | 'start' | 'goal' | TerrainSymbol;

export interface ArenaSnapshot {
  phase: ArenaPhase;
  seed: string;
  difficulty: Difficulty;
  aStarWeight: 1 | 3;
  playbackSpeed: number;
  elapsedPlaybackSec: number;
  activeTool: ArenaTool;
  competitors: Record<AlgorithmId, ArenaCompetitorSnapshot>;
  fastestAlgorithm: AlgorithmId;
  fewestNodesAlgorithm: AlgorithmId;
  optimalAlgorithms: AlgorithmId[];
  maze: MazeData;
  optimalCost: number;
  stepsSavedByCost: number;
}

export interface BuilderCompetitorSnapshot {
  id: AlgorithmId;
  name: string;
  color: string;
  placedCount: number;
  totalBlocks: number;
  executionTimeMs: number;
  peakStep: number;
  peakCostAccumulated: number;
  peakOrderRank: number;
  isOptimalPeakCost: boolean;
  reachedPeak: boolean;
  finished: boolean;
}

export interface BuilderSnapshot {
  phase: BuilderPhase;
  blueprintId: BlueprintId;
  blueprintLabel: string;
  seed: string;
  totalBlocks: number;
  totalMaterialCost: number;
  aStarWeight: 1 | 3;
  playbackSpeed: number;
  competitors: Record<AlgorithmId, BuilderCompetitorSnapshot>;
  firstToPeakAlgorithm: AlgorithmId;
  fastestCpuAlgorithm: AlgorithmId;
}

export interface GameSettings {
  soundEnabled: boolean;
  volume: number; // 0..1
  defaultDifficulty: Difficulty;
  lastSeed: string;
  showGhostPaths: boolean;
  mouseSensitivity: number; // 0.4..2.0
}
