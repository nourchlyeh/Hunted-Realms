import { FifoQueue, MinHeap } from './priorityQueue';
import {
  AlgorithmId,
  AlgorithmResult,
  GridCoord,
  TERRAIN_INFO,
  TerrainSymbol,
} from './types';

const DIRS: readonly GridCoord[] = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

export function coordKey(x: number, z: number, width: number): number {
  return z * width + x;
}

export function isWalkable(cells: TerrainSymbol[][], x: number, z: number): boolean {
  if (z < 0 || z >= cells.length) return false;
  if (x < 0 || x >= cells[0].length) return false;
  return cells[z][x] !== '#';
}

export function getTerrainCost(cells: TerrainSymbol[][], x: number, z: number): number {
  if (!isWalkable(cells, x, z)) return Infinity;
  return TERRAIN_INFO[cells[z][x]].cost;
}

export function manhattan(a: GridCoord, b: GridCoord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
}

/** Calculate the true movement cost of a path by summing the cost of every entered tile. */
export function computePathCost(cells: TerrainSymbol[][], path: GridCoord[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += getTerrainCost(cells, path[i].x, path[i].z);
  }
  return total;
}

function reconstructPath(
  cameFrom: Int32Array,
  startIdx: number,
  goalIdx: number,
  width: number,
): GridCoord[] {
  const path: GridCoord[] = [];
  let curr = goalIdx;
  while (curr !== -1) {
    const x = curr % width;
    const z = (curr - x) / width;
    path.push({ x, z });
    if (curr === startIdx) break;
    curr = cameFrom[curr];
  }
  path.reverse();
  if (path.length === 0 || path[0].x !== startIdx % width || path[0].z !== Math.floor(startIdx / width)) {
    return [];
  }
  return path;
}

/**
 * Breadth-First Search (FIFO queue).
 * Finds the shortest path by number of steps, ignoring terrain movement costs.
 */
export function runBFS(
  cells: TerrainSymbol[][],
  start: GridCoord,
  goal: GridCoord,
  optimalCostRef?: number,
): AlgorithmResult {
  const t0 = performance.now();
  const height = cells.length;
  const width = cells[0].length;
  const total = width * height;
  const startIdx = coordKey(start.x, start.z, width);
  const goalIdx = coordKey(goal.x, goal.z, width);

  const visited = new Uint8Array(total);
  const cameFrom = new Int32Array(total).fill(-1);
  const queue = new FifoQueue<number>();
  const exploredOrder: GridCoord[] = [];

  visited[startIdx] = 1;
  queue.enqueue(startIdx);

  let found = false;

  while (!queue.isEmpty()) {
    const current = queue.dequeue()!;
    const cx = current % width;
    const cz = (current - cx) / width;
    exploredOrder.push({ x: cx, z: cz });

    if (current === goalIdx) {
      found = true;
      break;
    }

    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].x;
      const nz = cz + DIRS[i].z;
      if (!isWalkable(cells, nx, nz)) continue;
      const nIdx = coordKey(nx, nz, width);
      if (visited[nIdx]) continue;
      visited[nIdx] = 1;
      cameFrom[nIdx] = current;
      queue.enqueue(nIdx);
    }
  }

  const path = found ? reconstructPath(cameFrom, startIdx, goalIdx, width) : [];
  const totalCost = found ? computePathCost(cells, path) : Infinity;
  const executionTimeMs = performance.now() - t0;

  return {
    algorithm: 'bfs',
    weight: 0,
    path,
    exploredOrder,
    totalCost,
    pathLength: found ? Math.max(0, path.length - 1) : 0,
    executionTimeMs,
    isOptimal: found && optimalCostRef !== undefined ? totalCost === optimalCostRef : false,
    found,
  };
}

/**
 * Dijkstra's Algorithm (Binary Min-Heap).
 * Guarantees the lowest total terrain movement cost path.
 */
export function runDijkstra(
  cells: TerrainSymbol[][],
  start: GridCoord,
  goal: GridCoord,
): AlgorithmResult {
  const t0 = performance.now();
  const height = cells.length;
  const width = cells[0].length;
  const total = width * height;
  const startIdx = coordKey(start.x, start.z, width);
  const goalIdx = coordKey(goal.x, goal.z, width);

  const dist = new Float64Array(total).fill(Infinity);
  const closed = new Uint8Array(total);
  const cameFrom = new Int32Array(total).fill(-1);
  const pq = new MinHeap<number>();
  const exploredOrder: GridCoord[] = [];

  dist[startIdx] = 0;
  pq.push(startIdx, 0);

  let found = false;

  while (!pq.isEmpty()) {
    const { value: current, priority: currCost } = pq.pop()!;
    if (closed[current]) continue;
    closed[current] = 1;

    const cx = current % width;
    const cz = (current - cx) / width;
    exploredOrder.push({ x: cx, z: cz });

    if (current === goalIdx) {
      found = true;
      break;
    }

    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].x;
      const nz = cz + DIRS[i].z;
      if (!isWalkable(cells, nx, nz)) continue;
      const nIdx = coordKey(nx, nz, width);
      if (closed[nIdx]) continue;
      const stepCost = TERRAIN_INFO[cells[nz][nx]].cost;
      const tentative = currCost + stepCost;
      if (tentative < dist[nIdx]) {
        dist[nIdx] = tentative;
        cameFrom[nIdx] = current;
        pq.push(nIdx, tentative);
      }
    }
  }

  const path = found ? reconstructPath(cameFrom, startIdx, goalIdx, width) : [];
  const totalCost = found ? dist[goalIdx] : Infinity;
  const executionTimeMs = performance.now() - t0;

  return {
    algorithm: 'dijkstra',
    weight: 0,
    path,
    exploredOrder,
    totalCost,
    pathLength: found ? Math.max(0, path.length - 1) : 0,
    executionTimeMs,
    isOptimal: found,
    found,
  };
}

/**
 * A* Search (Binary Min-Heap with Manhattan heuristic).
 * Supports configurable heuristic weight (e.g. 1 = optimal admissible, 3 = weighted greedy).
 */
export function runAStar(
  cells: TerrainSymbol[][],
  start: GridCoord,
  goal: GridCoord,
  weight: number = 1,
  optimalCostRef?: number,
): AlgorithmResult {
  const t0 = performance.now();
  const height = cells.length;
  const width = cells[0].length;
  const total = width * height;
  const startIdx = coordKey(start.x, start.z, width);
  const goalIdx = coordKey(goal.x, goal.z, width);

  const gScore = new Float64Array(total).fill(Infinity);
  const closed = new Uint8Array(total);
  const cameFrom = new Int32Array(total).fill(-1);
  const pq = new MinHeap<number>();
  const exploredOrder: GridCoord[] = [];

  gScore[startIdx] = 0;
  const startH = manhattan(start, goal);
  pq.push(startIdx, weight * startH);

  let found = false;

  while (!pq.isEmpty()) {
    const { value: current } = pq.pop()!;
    if (closed[current]) continue;
    closed[current] = 1;

    const cx = current % width;
    const cz = (current - cx) / width;
    exploredOrder.push({ x: cx, z: cz });

    if (current === goalIdx) {
      found = true;
      break;
    }

    const currG = gScore[current];

    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].x;
      const nz = cz + DIRS[i].z;
      if (!isWalkable(cells, nx, nz)) continue;
      const nIdx = coordKey(nx, nz, width);
      if (closed[nIdx]) continue;
      const stepCost = TERRAIN_INFO[cells[nz][nx]].cost;
      const tentativeG = currG + stepCost;
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        cameFrom[nIdx] = current;
        const h = Math.abs(nx - goal.x) + Math.abs(nz - goal.z);
        pq.push(nIdx, tentativeG + weight * h);
      }
    }
  }

  const path = found ? reconstructPath(cameFrom, startIdx, goalIdx, width) : [];
  const totalCost = found ? gScore[goalIdx] : Infinity;
  const executionTimeMs = performance.now() - t0;

  return {
    algorithm: 'astar',
    weight,
    path,
    exploredOrder,
    totalCost,
    pathLength: found ? Math.max(0, path.length - 1) : 0,
    executionTimeMs,
    isOptimal: found && optimalCostRef !== undefined ? totalCost === optimalCostRef : found && weight <= 1,
    found,
  };
}

export function runAlgorithm(
  id: AlgorithmId,
  cells: TerrainSymbol[][],
  start: GridCoord,
  goal: GridCoord,
  aStarWeight: number = 1,
  optimalCostRef?: number,
): AlgorithmResult {
  if (id === 'bfs') return runBFS(cells, start, goal, optimalCostRef);
  if (id === 'dijkstra') return runDijkstra(cells, start, goal);
  return runAStar(cells, start, goal, aStarWeight, optimalCostRef);
}

/** Execute all three algorithms on the exact same maze grid and compute truthful comparative results. */
export function runArenaComparison(
  cells: TerrainSymbol[][],
  start: GridCoord,
  goal: GridCoord,
  aStarWeight: 1 | 3 = 1,
): Record<AlgorithmId, AlgorithmResult> {
  // Run Dijkstra first internally only to know the guaranteed minimum cost reference,
  // while measuring each algorithm independently with performance.now().
  const dijkstra = runDijkstra(cells, start, goal);
  const optimalRef = dijkstra.found ? dijkstra.totalCost : undefined;
  const bfs = runBFS(cells, start, goal, optimalRef);
  const astar = runAStar(cells, start, goal, aStarWeight, optimalRef);

  return {
    bfs,
    dijkstra,
    astar,
  };
}

/** Compute BFS distance map from a source coordinate to verify reachability and pick far spawns. */
export function computeReachableDistances(
  cells: TerrainSymbol[][],
  start: GridCoord,
): Map<number, { coord: GridCoord; dist: number }> {
  const height = cells.length;
  const width = cells[0].length;
  const result = new Map<number, { coord: GridCoord; dist: number }>();
  if (!isWalkable(cells, start.x, start.z)) return result;

  const startIdx = coordKey(start.x, start.z, width);
  const q = new FifoQueue<{ x: number; z: number; dist: number }>();
  q.enqueue({ x: start.x, z: start.z, dist: 0 });
  result.set(startIdx, { coord: { x: start.x, z: start.z }, dist: 0 });

  while (!q.isEmpty()) {
    const curr = q.dequeue()!;
    for (let i = 0; i < 4; i++) {
      const nx = curr.x + DIRS[i].x;
      const nz = curr.z + DIRS[i].z;
      if (!isWalkable(cells, nx, nz)) continue;
      const nIdx = coordKey(nx, nz, width);
      if (result.has(nIdx)) continue;
      result.set(nIdx, { coord: { x: nx, z: nz }, dist: curr.dist + 1 });
      q.enqueue({ x: nx, z: nz, dist: curr.dist + 1 });
    }
  }
  return result;
}
