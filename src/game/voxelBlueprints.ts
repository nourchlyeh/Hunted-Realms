import { createRng, generateRandomSeed } from './prng';
import { FifoQueue, MinHeap } from './priorityQueue';
import { AlgorithmId, BlueprintId } from './types';

export type VoxelMaterialKind =
  | 'cobble'
  | 'mossy'
  | 'wood'
  | 'slate'
  | 'glass'
  | 'lantern'
  | 'crystal'
  | 'plank';

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  kind: VoxelMaterialKind;
  cost: number;
  color: number;
}

export interface BlueprintMeta {
  id: BlueprintId;
  label: string;
  description: string;
}

export const BLUEPRINT_LIST: BlueprintMeta[] = [
  {
    id: 'tower',
    label: 'Tour Hantée',
    description: 'Donjon médiéval en pierre, balcon en bois et cristal sommital.',
  },
  {
    id: 'chapel',
    label: 'Chapelle Crypte',
    description: 'Nef gothique à vitraux lumineux, toit en ardoise et clocher.',
  },
  {
    id: 'portal',
    label: 'Portail Ancien',
    description: 'Arche runique à piliers doubles, lanternes et noyau astral.',
  },
  {
    id: 'procedural',
    label: 'Aléatoire',
    description: 'Bâtiment voxel généré de façon procédurale selon la graine.',
  },
];

export const VOXEL_PALETTE: Record<VoxelMaterialKind, { color: number; cost: number; label: string }> = {
  plank: { color: 0x8b6240, cost: 1, label: 'Bois léger' },
  wood: { color: 0x5c3c24, cost: 1, label: 'Chêne sombre' },
  mossy: { color: 0x456350, cost: 2, label: 'Pierre moussue' },
  slate: { color: 0x33415c, cost: 2, label: 'Ardoise' },
  cobble: { color: 0x62708a, cost: 5, label: 'Pierre taillée' },
  glass: { color: 0x60a5fa, cost: 10, label: 'Vitrail' },
  lantern: { color: 0xfbbf24, cost: 10, label: 'Lanterne' },
  crystal: { color: 0xc084fc, cost: 10, label: 'Cristal' },
};

export interface VoxelBlueprint {
  id: BlueprintId;
  label: string;
  width: number;
  height: number;
  depth: number;
  blocks: VoxelBlock[];
  anchorIndex: number; // Ground start block where algorithms begin building
  peakIndex: number; // Highest beacon/crown block (A* heuristic target)
}

export interface BuildRaceResult {
  algorithm: AlgorithmId;
  weight: number;
  buildOrderIndices: number[]; // Genuine order in which blocks are visited/placed
  executionTimeMs: number;
  totalMaterialCost: number;
  peakStep: number; // Step index when the crown/peak block is placed
  peakCostAccumulated: number; // Cumulative cost at the moment the peak is placed
  peakOrderRank: number; // 1 = reached the peak first
  isOptimalPeakCost: boolean;
}

class BlueprintBuilder {
  private map = new Map<string, VoxelBlock>();

  set(x: number, y: number, z: number, kind: VoxelMaterialKind): void {
    const k = `${x},${y},${z}`;
    const info = VOXEL_PALETTE[kind];
    this.map.set(k, { x, y, z, kind, cost: info.cost, color: info.color });
  }

  delete(x: number, y: number, z: number): void {
    this.map.delete(`${x},${y},${z}`);
  }

  finalize(id: BlueprintId, label: string, anchorHint: [number, number, number], peakHint: [number, number, number]): VoxelBlueprint {
    const rawBlocks = Array.from(this.map.values());
    const findClosest = (list: VoxelBlock[], hint: [number, number, number]): number => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const d = Math.abs(b.x - hint[0]) + Math.abs(b.y - hint[1]) + Math.abs(b.z - hint[2]);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    };

    // Keep only the 6-neighbor connected component containing the ground anchor
    // so BFS, Dijkstra, and A* always build 100% of the structure.
    const startRaw = findClosest(rawBlocks, anchorHint);
    const keyToIdx = new Map<string, number>();
    for (let i = 0; i < rawBlocks.length; i++) {
      const bl = rawBlocks[i];
      keyToIdx.set(`${bl.x},${bl.y},${bl.z}`, i);
    }
    const reachable = new Set<number>([startRaw]);
    const queue = [startRaw];
    while (queue.length > 0) {
      const curr = rawBlocks[queue.shift()!];
      for (const [dx, dy, dz] of DIRS_3D) {
        const ni = keyToIdx.get(`${curr.x + dx},${curr.y + dy},${curr.z + dz}`);
        if (ni !== undefined && !reachable.has(ni)) {
          reachable.add(ni);
          queue.push(ni);
        }
      }
    }

    const connected = rawBlocks.filter((_, i) => reachable.has(i));
    let minX = Infinity;
    let minZ = Infinity;
    for (const b of connected) {
      if (b.x < minX) minX = b.x;
      if (b.z < minZ) minZ = b.z;
    }
    const blocks = connected.map((b) => ({
      ...b,
      x: b.x - (Number.isFinite(minX) ? minX : 0),
      z: b.z - (Number.isFinite(minZ) ? minZ : 0),
    }));
    const normAnchor: [number, number, number] = [
      anchorHint[0] - (Number.isFinite(minX) ? minX : 0),
      anchorHint[1],
      anchorHint[2] - (Number.isFinite(minZ) ? minZ : 0),
    ];
    const normPeak: [number, number, number] = [
      peakHint[0] - (Number.isFinite(minX) ? minX : 0),
      peakHint[1],
      peakHint[2] - (Number.isFinite(minZ) ? minZ : 0),
    ];

    let maxX = 0;
    let maxY = 0;
    let maxZ = 0;
    for (const b of blocks) {
      if (b.x > maxX) maxX = b.x;
      if (b.y > maxY) maxY = b.y;
      if (b.z > maxZ) maxZ = b.z;
    }

    return {
      id,
      label,
      width: maxX + 1,
      height: maxY + 1,
      depth: maxZ + 1,
      blocks,
      anchorIndex: findClosest(blocks, normAnchor),
      peakIndex: findClosest(blocks, normPeak),
    };
  }
}

function generateProceduralBlueprint(seed: string): VoxelBlueprint {
  const rng = createRng(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const intRange = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  const b = new BlueprintBuilder();
  const baseMat: VoxelMaterialKind = pick(['mossy', 'cobble', 'slate']);
  const wallMat: VoxelMaterialKind = pick(['plank', 'mossy', 'cobble']);
  const trimMat: VoxelMaterialKind = pick(['wood', 'cobble', 'slate']);
  const roofMat: VoxelMaterialKind = pick(['slate', 'wood', 'mossy']);
  const glowMat: VoxelMaterialKind = pick(['lantern', 'crystal']);
  const windowMat: VoxelMaterialKind = pick(['glass', 'lantern']);

  const archetype = Math.floor(rng() * 4);

  if (archetype === 0) {
    // Citadelle Jumelle: central keep + twin corner towers + upper skybridge
    const w = intRange(7, 9);
    const d = intRange(5, 7);
    const keepH = intRange(4, 5);
    const towerH = keepH + intRange(2, 4);
    const midX = Math.floor(w / 2);

    // Foundation
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        b.set(x, 0, z, (x + z) % 2 === 0 ? baseMat : 'plank');
      }
    }
    // Central keep walls
    for (let y = 1; y <= keepH; y++) {
      for (let x = 1; x < w - 1; x++) {
        for (let z = 1; z < d - 1; z++) {
          if (x === 1 || x === w - 2 || z === 1 || z === d - 2) {
            b.set(x, y, z, y === 1 ? baseMat : wallMat);
          }
        }
      }
    }
    // Doorway & side lanterns
    b.delete(midX, 1, d - 2);
    b.delete(midX, 2, d - 2);
    b.set(midX - 1, 2, d - 1, 'lantern');
    b.set(midX + 1, 2, d - 1, 'lantern');
    // Stained windows
    if (d >= 5) {
      b.set(1, 3, Math.floor(d / 2), windowMat);
      b.set(w - 2, 3, Math.floor(d / 2), windowMat);
    }
    // Keep roof slab
    for (let x = 1; x < w - 1; x++) {
      for (let z = 1; z < d - 1; z++) {
        b.set(x, keepH + 1, z, roofMat);
      }
    }
    // Twin towers anchored at left & right edges
    for (const tx of [0, w - 2]) {
      for (let y = 1; y <= towerH; y++) {
        for (let dx = 0; dx <= 1; dx++) {
          for (let dz = 1; dz <= 2; dz++) {
            b.set(tx + dx, y, dz, y % 2 === 0 ? trimMat : baseMat);
          }
        }
      }
      b.set(tx, towerH + 1, 1, roofMat);
      b.set(tx + 1, towerH + 1, 1, roofMat);
      b.set(tx, towerH + 1, 2, roofMat);
      b.set(tx + 1, towerH + 1, 2, roofMat);
      b.set(tx, towerH + 2, 1, glowMat);
    }
    // High connecting skybridge between the two towers
    const bridgeY = towerH - 1;
    for (let x = 1; x < w - 1; x++) {
      b.set(x, bridgeY, 2, 'plank');
      b.set(x, bridgeY + 1, 1, x === midX ? 'crystal' : 'wood');
    }
    // Center crown spire rising above bridge
    const peakY = bridgeY + 3;
    b.set(midX, bridgeY + 2, 1, 'cobble');
    b.set(midX, peakY, 1, 'crystal');

    return b.finalize('procedural', 'Citadelle', [midX, 0, d - 1], [midX, peakY, 1]);
  }

  if (archetype === 1) {
    // Phare Hanté: tiered stepped beacon tower with cantilevered gallery
    const w = 7;
    const mid = 3;
    const tiers = intRange(3, 4);

    for (let x = 0; x < w; x++) {
      for (let z = 0; z < w; z++) {
        const edge = x === 0 || x === w - 1 || z === 0 || z === w - 1;
        b.set(x, 0, z, edge ? baseMat : 'plank');
      }
    }

    let y = 1;
    for (let t = 0; t < tiers; t++) {
      const h = t === 0 ? 3 : 2;
      const rad = t === 0 ? 2 : 1;
      for (let ly = 0; ly < h; ly++) {
        for (let x = mid - rad; x <= mid + rad; x++) {
          for (let z = mid - rad; z <= mid + rad; z++) {
            const wall = x === mid - rad || x === mid + rad || z === mid - rad || z === mid + rad;
            if (!wall && !(t > 0 && x === mid && z === mid)) continue;
            const corner = (x === mid - rad || x === mid + rad) && (z === mid - rad || z === mid + rad);
            b.set(x, y, z, corner ? trimMat : ly % 2 === 0 ? wallMat : baseMat);
          }
        }
        if (t === 0 && ly === 1) {
          b.set(mid, y, mid + rad, 'glass');
          b.set(mid, y, mid - rad, 'glass');
        }
        y++;
      }
      // Gallery deck band between tiers
      const deckR = Math.min(3, rad + 1);
      for (let x = mid - deckR; x <= mid + deckR; x++) {
        for (let z = mid - deckR; z <= mid + deckR; z++) {
          b.set(x, y, z, x === mid - deckR || x === mid + deckR || z === mid - deckR || z === mid + deckR ? 'wood' : 'plank');
        }
      }
      if (t === tiers - 1) {
        b.set(mid - deckR, y + 1, mid - deckR, 'lantern');
        b.set(mid + deckR, y + 1, mid - deckR, 'lantern');
        b.set(mid - deckR, y + 1, mid + deckR, 'lantern');
        b.set(mid + deckR, y + 1, mid + deckR, 'lantern');
      }
      y++;
    }
    // Lantern chamber + pointed spire
    b.set(mid - 1, y, mid, 'glass');
    b.set(mid + 1, y, mid, 'glass');
    b.set(mid, y, mid - 1, 'glass');
    b.set(mid, y, mid + 1, 'glass');
    b.set(mid, y, mid, glowMat);
    y++;
    for (let x = mid - 1; x <= mid + 1; x++) {
      for (let z = mid - 1; z <= mid + 1; z++) {
        b.set(x, y, z, roofMat);
      }
    }
    b.set(mid, y + 1, mid, 'slate');
    b.set(mid, y + 2, mid, 'crystal');

    return b.finalize('procedural', 'Phare Hanté', [mid, 0, w - 1], [mid, y + 2, mid]);
  }

  if (archetype === 2) {
    // Donjon Fortifié: asymmetric castle hall with buttresses, battlements, and high spire
    const w = intRange(7, 9);
    const d = intRange(6, 7);
    const wallH = intRange(4, 5);
    const spireX = rng() < 0.5 ? 2 : w - 3;
    const spireH = wallH + intRange(4, 5);

    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        b.set(x, 0, z, x === 0 || x === w - 1 || z === 0 || z === d - 1 ? baseMat : 'plank');
      }
    }
    for (let y = 1; y <= wallH; y++) {
      for (let x = 1; x < w - 1; x++) {
        for (let z = 1; z < d - 1; z++) {
          const isWall = x === 1 || x === w - 2 || z === 1 || z === d - 2;
          if (!isWall) continue;
          const isCorner = (x === 1 || x === w - 2) && (z === 1 || z === d - 2);
          b.set(x, y, z, isCorner ? trimMat : wallMat);
        }
      }
    }
    // Front gate
    const gateX = Math.floor(w / 2);
    b.delete(gateX, 1, d - 2);
    b.delete(gateX, 2, d - 2);
    b.set(gateX - 1, 2, d - 1, 'lantern');
    b.set(gateX + 1, 2, d - 1, 'lantern');

    // Roof platform & crenellations
    for (let x = 1; x < w - 1; x++) {
      for (let z = 1; z < d - 1; z++) {
        b.set(x, wallH + 1, z, roofMat);
      }
    }
    for (let x = 1; x < w - 1; x += 2) {
      b.set(x, wallH + 2, 1, 'cobble');
      b.set(x, wallH + 2, d - 2, 'cobble');
    }
    // Windows
    b.set(1, 3, 3, windowMat);
    b.set(w - 2, 3, 3, windowMat);
    b.set(gateX, 3, 1, 'glass');

    // Asymmetric tall corner spire
    for (let y = wallH + 2; y <= spireH; y++) {
      b.set(spireX, y, 2, y % 2 === 0 ? trimMat : 'cobble');
      if (y <= spireH - 1) {
        b.set(spireX + 1, y, 2, y === spireH - 1 ? 'lantern' : 'wood');
      }
    }
    b.set(spireX, spireH + 1, 2, 'slate');
    b.set(spireX, spireH + 2, 2, 'crystal');

    return b.finalize('procedural', 'Donjon Fortifié', [gateX, 0, d - 1], [spireX, spireH + 2, 2]);
  }

  // archetype === 3: Sanctuaire Double — twin stepped obelisks joined by a glowing rune arch
  const w = 9;
  const d = 5;
  const midX = 4;
  const obH = intRange(6, 8);
  const archY = obH - 2;

  for (let x = 0; x < w; x++) {
    for (let z = 0; z < d; z++) {
      b.set(x, 0, z, x >= 2 && x <= 6 && z >= 1 && z <= 3 ? 'plank' : baseMat);
    }
  }
  // Twin obelisk pillars
  for (const ox of [1, 7]) {
    for (let y = 1; y <= obH; y++) {
      b.set(ox, y, 2, y % 2 === 0 ? trimMat : baseMat);
      if (y <= obH - 2) {
        b.set(ox, y, 1, 'wood');
        b.set(ox, y, 3, 'wood');
      }
    }
    b.set(ox, obH + 1, 2, glowMat);
  }
  // Side torches
  b.set(0, 2, 2, 'lantern');
  b.set(8, 2, 2, 'lantern');
  // Central sanctuary altar connected up to the sky-arch
  for (let x = 3; x <= 5; x++) {
    b.set(x, 1, 2, 'cobble');
  }
  for (let y = 2; y <= archY - 1; y++) {
    b.set(midX, y, 2, y % 2 === 0 ? 'glass' : 'crystal');
  }
  // Sky-arch span joining both obelisks
  for (let x = 1; x <= 7; x++) {
    b.set(x, archY, 2, roofMat);
  }
  for (let x = 2; x <= 6; x++) {
    b.set(x, archY + 1, 2, x % 2 === 0 ? 'cobble' : 'slate');
  }
  b.set(midX, archY + 2, 2, 'slate');
  b.set(midX, archY + 3, 2, 'crystal');
  b.set(midX, archY + 4, 2, 'lantern');

  return b.finalize('procedural', 'Sanctuaire Double', [midX, 0, d - 1], [midX, archY + 4, 2]);
}

export function generateBlueprint(id: BlueprintId, seed?: string): VoxelBlueprint {
  if (id === 'procedural') {
    return generateProceduralBlueprint(seed || generateRandomSeed());
  }
  const b = new BlueprintBuilder();

  if (id === 'tower') {
    // 7x11x7 Minecraft-inspired Haunted Watchtower
    // Foundation platform
    for (let x = 0; x <= 6; x++) {
      for (let z = 0; z <= 6; z++) {
        const edge = x === 0 || x === 6 || z === 0 || z === 6;
        b.set(x, 0, z, edge ? 'mossy' : 'plank');
      }
    }
    // Lower stone keep walls (y = 1..4)
    for (let y = 1; y <= 4; y++) {
      for (let x = 1; x <= 5; x++) {
        for (let z = 1; z <= 5; z++) {
          const wall = x === 1 || x === 5 || z === 1 || z === 5;
          if (!wall) continue;
          const corner = (x === 1 || x === 5) && (z === 1 || z === 5);
          b.set(x, y, z, corner ? 'cobble' : y % 2 === 0 ? 'mossy' : 'plank');
        }
      }
    }
    // Front doorway facing +Z
    b.delete(3, 1, 5);
    b.delete(3, 2, 5);
    b.set(2, 2, 6, 'lantern');
    b.set(4, 2, 6, 'lantern');
    // Side windows
    b.set(1, 3, 3, 'glass');
    b.set(5, 3, 3, 'glass');
    b.set(3, 3, 1, 'glass');

    // Overhanging wooden balcony (y = 5)
    for (let x = 0; x <= 6; x++) {
      for (let z = 0; z <= 6; z++) {
        const outer = x === 0 || x === 6 || z === 0 || z === 6;
        b.set(x, 5, z, outer ? 'wood' : 'plank');
      }
    }
    // Battlement merlons
    for (const pos of [
      [0, 6, 0], [2, 6, 0], [4, 6, 0], [6, 6, 0],
      [0, 6, 6], [2, 6, 6], [4, 6, 6], [6, 6, 6],
      [0, 6, 2], [0, 6, 4], [6, 6, 2], [6, 6, 4],
    ]) {
      b.set(pos[0], pos[1], pos[2], 'cobble');
    }

    // Upper belfry & slate roof spire (y = 6..10)
    for (let y = 6; y <= 7; y++) {
      for (let x = 2; x <= 4; x++) {
        for (let z = 2; z <= 4; z++) {
          const corner = (x === 2 || x === 4) && (z === 2 || z === 4);
          if (corner) b.set(x, y, z, 'wood');
          else if (x === 3 && z === 3) b.set(x, y, z, 'lantern');
        }
      }
    }
    for (let x = 1; x <= 5; x++) {
      for (let z = 1; z <= 5; z++) {
        b.set(x, 8, z, 'slate');
      }
    }
    for (let x = 2; x <= 4; x++) {
      for (let z = 2; z <= 4; z++) {
        b.set(x, 9, z, 'slate');
      }
    }
    b.set(3, 10, 3, 'crystal');
    b.set(3, 11, 3, 'crystal');

    return b.finalize('tower', 'Tour Hantée', [3, 0, 6], [3, 11, 3]);
  }

  if (id === 'chapel') {
    // 9x9x7 Gothic Chapel
    for (let x = 0; x <= 8; x++) {
      for (let z = 0; z <= 6; z++) {
        b.set(x, 0, z, (x + z) % 2 === 0 ? 'mossy' : 'plank');
      }
    }
    // Nave walls
    for (let y = 1; y <= 4; y++) {
      for (let x = 1; x <= 7; x++) {
        for (let z = 1; z <= 5; z++) {
          const wall = x === 1 || x === 7 || z === 1 || z === 5;
          if (!wall) continue;
          const isCorner = (x === 1 || x === 7) && (z === 1 || z === 5);
          b.set(x, y, z, isCorner ? 'cobble' : y === 1 ? 'mossy' : 'plank');
        }
      }
    }
    // Entrance arch
    b.delete(4, 1, 5);
    b.delete(4, 2, 5);
    b.set(3, 2, 6, 'lantern');
    b.set(5, 2, 6, 'lantern');
    // Stained glass windows
    for (const wx of [2, 4, 6]) {
      b.set(wx, 3, 1, 'glass');
    }
    for (const wz of [2, 4]) {
      b.set(1, 2, wz, 'glass');
      b.set(1, 3, wz, 'glass');
      b.set(7, 2, wz, 'glass');
      b.set(7, 3, wz, 'glass');
    }
    // Stepped pitched slate roof + solid front/back gable walls so all roof & spire voxels are 6-connected
    for (let x = 0; x <= 8; x++) {
      b.set(x, 4, 0, 'slate');
      b.set(x, 4, 6, 'slate');
      b.set(x, 5, 1, 'slate');
      b.set(x, 5, 5, 'slate');
      b.set(x, 5, 2, 'wood');
      b.set(x, 5, 4, 'wood');
      b.set(x, 6, 2, 'slate');
      b.set(x, 6, 4, 'slate');
      b.set(x, 6, 3, 'wood');
      b.set(x, 7, 3, 'slate');
    }
    // Bell tower spire rising on the center ridge
    for (let y = 7; y <= 8; y++) {
      b.set(4, y, 3, 'cobble');
    }
    b.set(4, 9, 3, 'crystal');
    b.set(4, 10, 3, 'lantern');

    return b.finalize('chapel', 'Chapelle Crypte', [4, 0, 6], [4, 10, 3]);
  }

  // Ancient Sanctuary Portal (9x9x5)
  for (let x = 0; x <= 8; x++) {
    for (let z = 0; z <= 4; z++) {
      const center = x >= 2 && x <= 6 && z >= 1 && z <= 3;
      b.set(x, 0, z, center ? 'plank' : 'mossy');
    }
  }
  // Twin rune pillars
  for (let y = 1; y <= 6; y++) {
    for (const px of [1, 2, 6, 7]) {
      const kind: VoxelMaterialKind = y % 2 === 0 ? 'cobble' : 'mossy';
      b.set(px, y, 2, kind);
    }
    b.set(1, y, 1, 'wood');
    b.set(7, y, 1, 'wood');
    b.set(1, y, 3, 'wood');
    b.set(7, y, 3, 'wood');
  }
  // Side torches
  b.set(0, 2, 2, 'lantern');
  b.set(8, 2, 2, 'lantern');
  // Glowing stained-glass & crystal portal membrane
  for (let y = 1; y <= 5; y++) {
    for (let x = 3; x <= 5; x++) {
      b.set(x, y, 2, x === 4 && y === 3 ? 'crystal' : 'glass');
    }
  }
  // Stepped arch crown
  for (let x = 0; x <= 8; x++) {
    b.set(x, 6, 2, 'slate');
  }
  for (let x = 1; x <= 7; x++) {
    b.set(x, 7, 2, 'cobble');
  }
  for (let x = 2; x <= 6; x++) {
    b.set(x, 8, 2, 'slate');
  }
  b.set(3, 9, 2, 'wood');
  b.set(5, 9, 2, 'wood');
  b.set(4, 9, 2, 'crystal');
  b.set(4, 10, 2, 'lantern');

  return b.finalize('portal', 'Portail Ancien', [4, 0, 4], [4, 10, 2]);
}

const DIRS_3D: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function buildAdjacency(bp: VoxelBlueprint): number[][] {
  const indexMap = new Map<string, number>();
  for (let i = 0; i < bp.blocks.length; i++) {
    const bl = bp.blocks[i];
    indexMap.set(`${bl.x},${bl.y},${bl.z}`, i);
  }
  return bp.blocks.map((bl) => {
    const neighbors: number[] = [];
    for (const [dx, dy, dz] of DIRS_3D) {
      const ni = indexMap.get(`${bl.x + dx},${bl.y + dy},${bl.z + dz}`);
      if (ni !== undefined) neighbors.push(ni);
    }
    return neighbors;
  });
}

function manhattan3D(a: VoxelBlock, b: VoxelBlock): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
}

/**
 * Run genuine BFS, Dijkstra, and A* graph traversals across the 3D voxel blueprint
 * to determine the exact construction order and cost metrics for each algorithm.
 */
export function runBuildRace(
  bp: VoxelBlueprint,
  aStarWeight: 1 | 3 = 1,
): Record<AlgorithmId, BuildRaceResult> {
  const adj = buildAdjacency(bp);
  const n = bp.blocks.length;
  const start = bp.anchorIndex;
  const peak = bp.peakIndex;
  const peakBlock = bp.blocks[peak];

  // 1. BFS — FIFO queue ignoring material cost (builds outward shell-by-shell)
  const bfsOrder: number[] = [];
  const t0Bfs = performance.now();
  {
    const visited = new Uint8Array(n);
    const q = new FifoQueue<number>();
    visited[start] = 1;
    q.enqueue(start);
    while (!q.isEmpty()) {
      const curr = q.dequeue()!;
      bfsOrder.push(curr);
      for (const nb of adj[curr]) {
        if (!visited[nb]) {
          visited[nb] = 1;
          q.enqueue(nb);
        }
      }
    }
  }
  const bfsTime = performance.now() - t0Bfs;

  // 2. Dijkstra — Min-heap ordered by cumulative block placement cost (builds cheapest materials first!)
  const dijOrder: number[] = [];
  const dijDist = new Float64Array(n).fill(Infinity);
  const t0Dij = performance.now();
  {
    const closed = new Uint8Array(n);
    const pq = new MinHeap<number>();
    dijDist[start] = bp.blocks[start].cost;
    pq.push(start, dijDist[start]);
    while (!pq.isEmpty()) {
      const { value: curr, priority: currCost } = pq.pop()!;
      if (closed[curr]) continue;
      closed[curr] = 1;
      dijOrder.push(curr);
      for (const nb of adj[curr]) {
        if (closed[nb]) continue;
        const cand = currCost + bp.blocks[nb].cost;
        if (cand < dijDist[nb]) {
          dijDist[nb] = cand;
          pq.push(nb, cand);
        }
      }
    }
  }
  const dijTime = performance.now() - t0Dij;

  // 3. A* — Min-heap guided by 3D Manhattan distance toward the crown peak block!
  const astarOrder: number[] = [];
  const astarDist = new Float64Array(n).fill(Infinity);
  const t0Ast = performance.now();
  {
    const closed = new Uint8Array(n);
    const pq = new MinHeap<number>();
    astarDist[start] = bp.blocks[start].cost;
    pq.push(start, astarDist[start] + aStarWeight * manhattan3D(bp.blocks[start], peakBlock));
    while (!pq.isEmpty()) {
      const { value: curr } = pq.pop()!;
      if (closed[curr]) continue;
      closed[curr] = 1;
      astarOrder.push(curr);
      for (const nb of adj[curr]) {
        if (closed[nb]) continue;
        const cand = astarDist[curr] + bp.blocks[nb].cost;
        if (cand < astarDist[nb]) {
          astarDist[nb] = cand;
          const h = manhattan3D(bp.blocks[nb], peakBlock);
          pq.push(nb, cand + aStarWeight * h);
        }
      }
    }
  }
  const astarTime = performance.now() - t0Ast;

  const totalCost = bp.blocks.reduce((sum, bl) => sum + bl.cost, 0);

  const summarize = (
    algorithm: AlgorithmId,
    weight: number,
    order: number[],
    executionTimeMs: number,
  ): BuildRaceResult => {
    let peakStep = order.length;
    let peakCostAccumulated = totalCost;
    let running = 0;
    for (let i = 0; i < order.length; i++) {
      running += bp.blocks[order[i]].cost;
      if (order[i] === peak) {
        peakStep = i + 1;
        peakCostAccumulated = running;
        break;
      }
    }
    return {
      algorithm,
      weight,
      buildOrderIndices: order,
      executionTimeMs,
      totalMaterialCost: totalCost,
      peakStep,
      peakCostAccumulated,
      peakOrderRank: 1,
      isOptimalPeakCost: false,
    };
  };

  const results: Record<AlgorithmId, BuildRaceResult> = {
    bfs: summarize('bfs', 0, bfsOrder, bfsTime),
    dijkstra: summarize('dijkstra', 0, dijOrder, dijTime),
    astar: summarize('astar', aStarWeight, astarOrder, astarTime),
  };

  // Rank who reaches the crown/peak block first (fewest blocks placed) and check optimal path cost
  const ids: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
  const minPeakCost = Math.min(...ids.map((id) => results[id].peakCostAccumulated));
  const sortedByPeak = [...ids].sort((a, b) => results[a].peakStep - results[b].peakStep);
  sortedByPeak.forEach((id, idx) => {
    results[id].peakOrderRank = idx + 1;
    results[id].isOptimalPeakCost = results[id].peakCostAccumulated === minPeakCost;
  });

  return results;
}
