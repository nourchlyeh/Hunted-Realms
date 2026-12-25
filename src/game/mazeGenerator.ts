import { computeReachableDistances, coordKey, isWalkable, manhattan, runDijkstra } from './pathfinding';
import { createRng, sanitizeSeed } from './prng';
import {
  DIFFICULTY_CONFIGS,
  Difficulty,
  GridCoord,
  MazeData,
  TerrainSymbol,
} from './types';

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates a deterministic, guaranteed-connected haunted maze with strategic loops
 * and organic weighted terrain patches ('.', 'h', 'b', '~') so BFS, Dijkstra, and A*
 * exhibit distinct, meaningful path choices.
 */
export function generateMaze(rawSeed: string, difficulty: Difficulty): MazeData {
  const seed = sanitizeSeed(rawSeed);
  const config = DIFFICULTY_CONFIGS[difficulty];
  const size = config.size;
  const rng = createRng(`${seed}:${difficulty}`);

  // 1. Initialize solid wall grid
  const cells: TerrainSymbol[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => '#' as TerrainSymbol),
  );

  // 2. Randomized Recursive Backtracker on odd coordinates
  const stack: GridCoord[] = [{ x: 1, z: 1 }];
  cells[1][1] = '.';

  const stepDirs = [
    { x: 0, z: -2 },
    { x: 2, z: 0 },
    { x: 0, z: 2 },
    { x: -2, z: 0 },
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: GridCoord[] = [];
    for (const d of stepDirs) {
      const nx = curr.x + d.x;
      const nz = curr.z + d.z;
      if (nx > 0 && nx < size - 1 && nz > 0 && nz < size - 1 && cells[nz][nx] === '#') {
        neighbors.push({ x: nx, z: nz });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const next = neighbors[Math.floor(rng() * neighbors.length)];
    const mx = (curr.x + next.x) >> 1;
    const mz = (curr.z + next.z) >> 1;
    cells[mz][mx] = '.';
    cells[next.z][next.x] = '.';
    stack.push(next);
  }

  // 3. Carve loops to create competing routes (short-costly vs long-fast!)
  const candidateWalls: GridCoord[] = [];
  for (let z = 2; z < size - 2; z++) {
    for (let x = 2; x < size - 2; x++) {
      if (cells[z][x] !== '#') continue;
      const horizOpen = cells[z][x - 1] !== '#' && cells[z][x + 1] !== '#';
      const vertOpen = cells[z - 1][x] !== '#' && cells[z + 1][x] !== '#';
      const diagWallH = cells[z - 1][x] === '#' && cells[z + 1][x] === '#';
      const diagWallV = cells[z][x - 1] === '#' && cells[z][x + 1] === '#';
      if ((horizOpen && diagWallH) || (vertOpen && diagWallV)) {
        candidateWalls.push({ x, z });
      }
    }
  }
  shuffle(candidateWalls, rng);
  const carveCount = Math.floor(candidateWalls.length * config.loopChance);
  for (let i = 0; i < carveCount; i++) {
    const w = candidateWalls[i];
    cells[w.z][w.x] = '.';
  }

  // 4. Open a small central ruined courtyard for dramatic sightlines & path divergence
  const mid = (size - 1) >> 1;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = mid + dx;
      const cz = mid + dz;
      if (cx > 1 && cx < size - 2 && cz > 1 && cz < size - 2) {
        if (Math.abs(dx) + Math.abs(dz) <= 1 || rng() < 0.65) {
          cells[cz][cx] = '.';
        }
      }
    }
  }

  // 5. Paint organic weighted terrain clusters ('h' grass, 'b' mud, '~' water)
  const walkableCells: GridCoord[] = [];
  for (let z = 1; z < size - 1; z++) {
    for (let x = 1; x < size - 1; x++) {
      if (cells[z][x] !== '#') walkableCells.push({ x, z });
    }
  }

  const paintBlob = (symbol: TerrainSymbol, center: GridCoord, radius: number, density: number) => {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = center.x + dx;
        const tz = center.z + dz;
        if (tx <= 0 || tx >= size - 1 || tz <= 0 || tz >= size - 1) continue;
        if (cells[tz][tx] === '#') continue;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius + 0.35 && rng() < density * (1 - dist / (radius + 1.2))) {
          cells[tz][tx] = symbol;
        }
      }
    }
  };

  // Seed clusters across interior so both Survival and Arena showcase clear cost trade-offs
  const numWater = Math.max(2, Math.floor((size * size) / 110));
  const numMud = Math.max(3, Math.floor((size * size) / 70));
  const numGrass = Math.max(5, Math.floor((size * size) / 40));

  for (let i = 0; i < numGrass; i++) {
    const c = walkableCells[Math.floor(rng() * walkableCells.length)];
    paintBlob('h', c, 2, 0.92);
  }
  for (let i = 0; i < numMud; i++) {
    const c = walkableCells[Math.floor(rng() * walkableCells.length)];
    paintBlob('b', c, 2, 0.88);
  }
  for (let i = 0; i < numWater; i++) {
    const c = walkableCells[Math.floor(rng() * walkableCells.length)];
    // Bias water slightly toward central shortcuts so BFS cuts through it while Dijkstra/A* detour
    const biased = rng() < 0.6
      ? { x: mid + Math.floor((rng() - 0.5) * (size * 0.45)), z: mid + Math.floor((rng() - 0.5) * (size * 0.45)) }
      : c;
    paintBlob('~', biased, 2, 0.85);
  }

  // Ensure a couple of dry '.' tiles remain around corners
  const spawn: GridCoord = { x: 1, z: 1 };
  const exit: GridCoord = { x: size - 2, z: size - 2 };
  cells[spawn.z][spawn.x] = '.';
  cells[exit.z][exit.x] = '.';

  // Ensure spawn & exit neighbors are open and dry for fair starts
  const carveClear = (p: GridCoord) => {
    cells[p.z][p.x] = '.';
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = p.x + dx;
      const nz = p.z + dz;
      if (nx > 0 && nx < size - 1 && nz > 0 && nz < size - 1 && cells[nz][nx] !== '#') {
        cells[nz][nx] = '.';
      }
    }
  };
  carveClear(spawn);
  carveClear(exit);

  // 6. Strict reachability verification (carve bridge if disconnected)
  let reachable = computeReachableDistances(cells, spawn);
  if (!reachable.has(coordKey(exit.x, exit.z, size))) {
    // Carve a guaranteed L-corridor from spawn to exit
    for (let x = spawn.x; x <= exit.x; x++) cells[spawn.z][x] = '.';
    for (let z = spawn.z; z <= exit.z; z++) cells[z][exit.x] = '.';
    reachable = computeReachableDistances(cells, spawn);
  }

  // Gather all reachable tiles sorted by distance
  const allReachable = Array.from(reachable.values()).map((r) => r.coord);

  // 7. Place 3 ghost spawns far from player in distinct corners/sectors
  const pickFarthestUnused = (
    preferredCorner: GridCoord,
    avoid: GridCoord[],
    minDistFromSpawn: number,
  ): GridCoord => {
    let best = exit;
    let bestScore = -Infinity;
    for (const tile of allReachable) {
      if (tile.x === spawn.x && tile.z === spawn.z) continue;
      if (tile.x === exit.x && tile.z === exit.z) continue;
      const dSpawn = manhattan(tile, spawn);
      if (dSpawn < minDistFromSpawn) continue;
      let minAvoid = Infinity;
      for (const a of avoid) {
        minAvoid = Math.min(minAvoid, manhattan(tile, a));
      }
      const dCorner = manhattan(tile, preferredCorner);
      const score = minAvoid * 1.4 - dCorner * 2.1 + dSpawn * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = tile;
      }
    }
    return best;
  };

  const minGhostDist = Math.max(6, Math.floor(size * 0.45));
  const g0 = pickFarthestUnused({ x: size - 2, z: 1 }, [spawn, exit], minGhostDist);
  const g1 = pickFarthestUnused({ x: 1, z: size - 2 }, [spawn, exit, g0], minGhostDist);
  const g2 = pickFarthestUnused({ x: size - 2, z: size - 2 }, [spawn, exit, g0, g1], minGhostDist);
  cells[g0.z][g0.x] = '.';
  cells[g1.z][g1.x] = '.';
  cells[g2.z][g2.x] = '.';

  // 8. Distribute crystals evenly across reachable tiles (never on spawn/exit/walls)
  const crystals: GridCoord[] = [];
  const crystalCandidates = allReachable.filter(
    (c) =>
      isWalkable(cells, c.x, c.z) &&
      manhattan(c, spawn) >= 3 &&
      !(c.x === exit.x && c.z === exit.z) &&
      !(c.x === g0.x && c.z === g0.z) &&
      !(c.x === g1.x && c.z === g1.z) &&
      !(c.x === g2.x && c.z === g2.z),
  );
  shuffle(crystalCandidates, rng);

  // Pick well-spaced crystals using greedy farthest-point sampling
  const minCrystalSpacing = Math.max(3, Math.floor(size / 5.5));
  for (let i = 0; i < config.crystals; i++) {
    let bestCandidate: GridCoord | null = null;
    let bestMinDist = -1;

    const sampleLimit = Math.min(crystalCandidates.length, 160);
    for (let k = 0; k < sampleLimit; k++) {
      const c = crystalCandidates[k];
      if (crystals.some((e) => e.x === c.x && e.z === c.z)) continue;
      let dMin = manhattan(c, spawn);
      for (const existing of crystals) {
        dMin = Math.min(dMin, manhattan(c, existing));
      }
      if (dMin > bestMinDist) {
        bestMinDist = dMin;
        bestCandidate = c;
      }
    }

    if (bestCandidate && (bestMinDist >= minCrystalSpacing || crystals.length < config.crystals)) {
      crystals.push(bestCandidate);
      // Keep crystal tile on walkable dry or grass so it sits cleanly
      if (cells[bestCandidate.z][bestCandidate.x] === '~') {
        cells[bestCandidate.z][bestCandidate.x] = '.';
      }
    }
  }

  // 9. Compute guaranteed shortest path cost from spawn to exit
  const baseDijkstra = runDijkstra(cells, spawn, exit);

  return {
    seed,
    difficulty,
    width: size,
    height: size,
    cells,
    spawn,
    exit,
    crystals,
    ghostSpawns: [g0, g1, g2],
    guaranteedPathCost: baseDijkstra.found ? baseDijkstra.totalCost : 0,
  };
}
