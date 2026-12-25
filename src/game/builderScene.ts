import * as THREE from 'three';
import { GhostRig, createGhostModel } from './models';
import {
  ALGORITHM_META,
  AlgorithmId,
  BlueprintId,
  BuilderPhase,
  BuilderSnapshot,
} from './types';
import { generateRandomSeed, sanitizeSeed } from './prng';
import {
  BuildRaceResult,
  VoxelBlueprint,
  generateBlueprint,
  runBuildRace,
} from './voxelBlueprints';

export interface BuilderHeaderPos {
  id: AlgorithmId;
  x: number;
  y: number;
  visible: boolean;
}

interface BuilderTrack {
  id: AlgorithmId;
  offsetX: number;
  result: BuildRaceResult;
  placedMesh: THREE.InstancedMesh;
  ghostShellMesh: THREE.InstancedMesh;
  builderRig: GhostRig;
  peakBeacon: THREE.Mesh;
  blockAnimTimers: Float32Array;
  placedCount: number;
  anchorWorld: THREE.Vector3;
  targetBuilderPos: THREE.Vector3;
  placedPeakChime: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _proj = new THREE.Vector3();

/**
 * Manages three side-by-side Minecraft-style voxel construction plots
 * built genuinely by BFS (Red), Dijkstra (Orange), and A* (Purple).
 */
export class BuilderDuelController {
  readonly group = new THREE.Group();
  private shadowTex: THREE.CanvasTexture;
  private isSoftwareGl: boolean;
  private onPeakReached: (id: AlgorithmId) => void;
  private onRaceFinished: () => void;
  private onSnapshot: (snap: BuilderSnapshot) => void;

  private blueprintId: BlueprintId = 'tower';
  private seed: string = generateRandomSeed();
  private blueprint: VoxelBlueprint;
  private aStarWeight: 1 | 3 = 3;
  private playbackSpeed = 1.0;
  private phase: BuilderPhase = 'ready';
  private playbackTime = 0;
  private elapsed = 0;
  private lastEmit = 0;

  private tracks: BuilderTrack[] = [];
  private results: Record<AlgorithmId, BuildRaceResult> | null = null;
  private firstToPeak: AlgorithmId = 'astar';
  private fastestCpu: AlgorithmId = 'astar';

  private cubeGeo = new THREE.BoxGeometry(0.94, 0.94, 0.94);
  private shellGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
  private disposables: { dispose: () => void }[] = [];

  constructor(
    shadowTex: THREE.CanvasTexture,
    isSoftwareGl: boolean,
    callbacks: {
      onPeakReached: (id: AlgorithmId) => void;
      onRaceFinished: () => void;
      onSnapshot: (snap: BuilderSnapshot) => void;
    },
  ) {
    this.shadowTex = shadowTex;
    this.isSoftwareGl = isSoftwareGl;
    this.onPeakReached = callbacks.onPeakReached;
    this.onRaceFinished = callbacks.onRaceFinished;
    this.onSnapshot = callbacks.onSnapshot;
    this.blueprint = generateBlueprint(this.blueprintId);
  }

  private clearTracks(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.tracks = [];
  }

  buildScene(blueprintId?: BlueprintId, seed?: string): void {
    if (blueprintId) this.blueprintId = blueprintId;
    if (seed) this.seed = sanitizeSeed(seed);
    this.clearTracks();

    const bp = generateBlueprint(this.blueprintId, this.seed);
    this.blueprint = bp;
    const results = runBuildRace(bp, this.aStarWeight);
    this.results = results;

    const ids: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
    this.firstToPeak = ids.reduce((best, id) =>
      results[id].peakStep < results[best].peakStep ? id : best,
    );
    this.fastestCpu = ids.reduce((best, id) =>
      results[id].executionTimeMs < results[best].executionTimeMs ? id : best,
    );

    const spacing = Math.max(bp.width, bp.depth) + 4.8;
    const halfX = (bp.width - 1) / 2;
    const halfZ = (bp.depth - 1) / 2;

    // Ground courtyard plate beneath all three plots
    const plateGeo = new THREE.BoxGeometry(spacing * 3 + 4, 0.35, bp.depth + 8);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x10182b,
      roughness: 0.92,
      metalness: 0.06,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, -0.45, 0);
    plate.receiveShadow = !this.isSoftwareGl;
    this.group.add(plate);
    this.disposables.push(plateGeo, plateMat);

    this.tracks = ids.map((id, idx) => {
      const offsetX = (idx - 1) * spacing;
      const meta = ALGORITHM_META[id];

      // Plot pedestal trimmed with algorithm color border
      const pedGeo = new THREE.BoxGeometry(bp.width + 1.4, 0.42, bp.depth + 1.4);
      const pedMat = new THREE.MeshStandardMaterial({
        color: 0x1a243d,
        roughness: 0.86,
        metalness: 0.14,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.set(offsetX, -0.21, 0);
      ped.receiveShadow = !this.isSoftwareGl;
      this.group.add(ped);

      const trimGeo = new THREE.BoxGeometry(bp.width + 1.56, 0.09, bp.depth + 1.56);
      const trimMat = new THREE.MeshStandardMaterial({
        color: meta.hex,
        emissive: meta.hex,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        metalness: 0.4,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(offsetX, -0.02, 0);
      this.group.add(trim);
      this.disposables.push(pedGeo, pedMat, trimGeo, trimMat);

      // Faint translucent blueprint preview shell so spectators see the model target
      const shellMat = new THREE.MeshBasicMaterial({
        color: meta.hex,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        wireframe: false,
      });
      const ghostShellMesh = new THREE.InstancedMesh(this.shellGeo, shellMat, bp.blocks.length);
      for (let i = 0; i < bp.blocks.length; i++) {
        const bl = bp.blocks[i];
        _dummy.position.set(offsetX + bl.x - halfX, bl.y + 0.47, bl.z - halfZ);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        ghostShellMesh.setMatrixAt(i, _dummy.matrix);
      }
      ghostShellMesh.instanceMatrix.needsUpdate = true;
      ghostShellMesh.computeBoundingSphere();
      this.group.add(ghostShellMesh);
      this.disposables.push(shellMat);

      // Solid placed voxel blocks (multi-material colored instances)
      const placedMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.1,
      });
      const placedMesh = new THREE.InstancedMesh(this.cubeGeo, placedMat, bp.blocks.length);
      placedMesh.castShadow = !this.isSoftwareGl;
      placedMesh.receiveShadow = !this.isSoftwareGl;
      placedMesh.count = 0;
      placedMesh.frustumCulled = false;

      // Initialize instance colors in the exact build order for this algorithm
      const order = results[id].buildOrderIndices;
      for (let i = 0; i < order.length; i++) {
        const bl = bp.blocks[order[i]];
        _color.setHex(bl.color);
        placedMesh.setColorAt(i, _color);
      }
      if (placedMesh.instanceColor) placedMesh.instanceColor.needsUpdate = true;
      this.group.add(placedMesh);
      this.disposables.push(placedMat);

      // Peak target beacon above the highest block
      const pk = bp.blocks[bp.peakIndex];
      const beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const peakBeacon = new THREE.Mesh(beaconGeo, beaconMat);
      peakBeacon.position.set(offsetX + pk.x - halfX, pk.y + 1.55, pk.z - halfZ);
      this.group.add(peakBeacon);
      this.disposables.push(beaconGeo, beaconMat);

      // Anchor start marker glow pad
      const anchor = bp.blocks[bp.anchorIndex];
      const aGeo = new THREE.RingGeometry(0.42, 0.56, 20);
      const aMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const aRing = new THREE.Mesh(aGeo, aMat);
      aRing.rotation.x = -Math.PI / 2;
      aRing.position.set(offsetX + anchor.x - halfX, 0.04, anchor.z - halfZ);
      this.group.add(aRing);
      this.disposables.push(aGeo, aMat);

      // Flying composite ghost builder mascot for this algorithm!
      const builderRig = createGhostModel(id, this.shadowTex);
      const startWorld = new THREE.Vector3(
        offsetX + anchor.x - halfX,
        anchor.y + 1.35,
        anchor.z - halfZ,
      );
      builderRig.group.position.copy(startWorld);
      builderRig.group.scale.setScalar(0.88);
      this.group.add(builderRig.group);

      return {
        id,
        offsetX,
        result: results[id],
        placedMesh,
        ghostShellMesh,
        builderRig,
        peakBeacon,
        blockAnimTimers: new Float32Array(bp.blocks.length),
        placedCount: 0,
        anchorWorld: new THREE.Vector3(offsetX, bp.height + 2.2, 0),
        targetBuilderPos: startWorld.clone(),
        placedPeakChime: false,
      };
    });

    this.playbackTime = 0;
    this.phase = 'ready';
    this.emitSnapshot();
  }

  start(): void {
    if (this.phase === 'finished') {
      this.replay();
      return;
    }
    this.phase = 'building';
    this.emitSnapshot();
  }

  pauseToggle(): void {
    if (this.phase === 'building') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'building';
    this.emitSnapshot();
  }

  replay(): void {
    this.playbackTime = 0;
    for (const t of this.tracks) {
      t.placedCount = 0;
      t.placedPeakChime = false;
      t.placedMesh.count = 0;
      t.blockAnimTimers.fill(0);
    }
    this.phase = 'building';
    this.emitSnapshot();
  }

  revealInstant(): void {
    const bp = this.blueprint;
    const halfX = (bp.width - 1) / 2;
    const halfZ = (bp.depth - 1) / 2;
    for (const track of this.tracks) {
      const order = track.result.buildOrderIndices;
      for (let i = 0; i < order.length; i++) {
        const bl = bp.blocks[order[i]];
        _dummy.position.set(track.offsetX + bl.x - halfX, bl.y + 0.47, bl.z - halfZ);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        track.placedMesh.setMatrixAt(i, _dummy.matrix);
        track.blockAnimTimers[i] = 1;
      }
      track.placedCount = order.length;
      track.placedMesh.count = order.length;
      track.placedMesh.instanceMatrix.needsUpdate = true;
      track.placedPeakChime = true;
    }
    this.phase = 'finished';
    this.onRaceFinished();
    this.emitSnapshot();
  }

  setBlueprint(id: BlueprintId): void {
    if (id === 'procedural') {
      this.buildScene('procedural', this.seed);
    } else {
      this.buildScene(id);
    }
  }

  newModel(seed?: string): void {
    this.seed = seed ? sanitizeSeed(seed) : generateRandomSeed();
    this.buildScene('procedural', this.seed);
  }

  getRecommendedDistance(): number {
    const span = Math.max(this.blueprint.width, this.blueprint.depth);
    return Math.max(30, span * 3.1 + this.blueprint.height * 0.75);
  }

  setWeight(w: 1 | 3): void {
    if (this.aStarWeight === w) return;
    this.aStarWeight = w;
    this.buildScene(this.blueprintId, this.seed);
  }

  setSpeed(speed: number): void {
    this.playbackSpeed = Math.max(0.25, Math.min(4.0, speed));
    this.emitSnapshot();
  }

  update(dt: number): void {
    this.elapsed += dt;
    const bp = this.blueprint;
    const halfX = (bp.width - 1) / 2;
    const halfZ = (bp.depth - 1) / 2;

    if (this.phase === 'building') {
      // Pace blocks placed per second proportionally to material cost so weighted differences show VISIBLY!
      // Lower-cost blocks snap in faster; heavy/expensive blocks take longer to craft!
      this.playbackTime += dt * this.playbackSpeed;
      const budget = this.playbackTime * 54;

      let allDone = true;

      for (const track of this.tracks) {
        const order = track.result.buildOrderIndices;
        let usedCost = 0;
        let targetCount = 0;
        for (let i = 0; i < order.length; i++) {
          const bCost = bp.blocks[order[i]].cost;
          if (usedCost + bCost <= budget || targetCount === 0) {
            usedCost += bCost;
            targetCount++;
          } else {
            break;
          }
        }
        targetCount = Math.min(order.length, targetCount);

        if (targetCount > track.placedCount) {
          for (let i = track.placedCount; i < targetCount; i++) {
            track.blockAnimTimers[i] = 0.01;
            const blockIdx = order[i];
            if (blockIdx === bp.peakIndex && !track.placedPeakChime) {
              track.placedPeakChime = true;
              this.onPeakReached(track.id);
            }
          }
          track.placedCount = targetCount;
          track.placedMesh.count = targetCount;

          const latest = bp.blocks[order[targetCount - 1]];
          track.targetBuilderPos.set(
            track.offsetX + latest.x - halfX,
            latest.y + 1.45,
            latest.z - halfZ,
          );
        }

        if (track.placedCount < order.length) {
          allDone = false;
        }
      }

      if (allDone && this.tracks.length > 0) {
        this.phase = 'finished';
        this.onRaceFinished();
        this.emitSnapshot();
      } else if (this.elapsed - this.lastEmit > 0.09) {
        this.emitSnapshot();
      }
    }

    // Animate block pop-in bounce + floating builder ghosts + rotating beacons
    for (let tIdx = 0; tIdx < this.tracks.length; tIdx++) {
      const track = this.tracks[tIdx];
      const order = track.result.buildOrderIndices;
      let matrixDirty = false;
      for (let i = 0; i < track.placedCount; i++) {
        if (track.blockAnimTimers[i] < 1) {
          track.blockAnimTimers[i] = Math.min(1, track.blockAnimTimers[i] + dt * 5.2);
          const p = track.blockAnimTimers[i];
          // Crisp elastic pop-in scale
          const s = p < 0.7 ? (p / 0.7) * 1.1 : 1.1 - ((p - 0.7) / 0.3) * 0.1;
          const bl = bp.blocks[order[i]];
          _dummy.position.set(track.offsetX + bl.x - halfX, bl.y + 0.47, bl.z - halfZ);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(Math.max(0.08, s));
          _dummy.updateMatrix();
          track.placedMesh.setMatrixAt(i, _dummy.matrix);
          matrixDirty = true;
        }
      }
      if (matrixDirty) track.placedMesh.instanceMatrix.needsUpdate = true;

      // Smoothly glide builder ghost to active placement location
      const bPos = track.builderRig.group.position;
      bPos.x = THREE.MathUtils.damp(bPos.x, track.targetBuilderPos.x, 8, dt);
      bPos.y = THREE.MathUtils.damp(bPos.y, track.targetBuilderPos.y, 8, dt);
      bPos.z = THREE.MathUtils.damp(bPos.z, track.targetBuilderPos.z, 8, dt);
      track.builderRig.floatGroup.position.y = Math.sin(this.elapsed * 3.4 + tIdx * 1.8) * 0.14;
      track.builderRig.accentGroup.rotation.y += dt * 2.2;

      track.peakBeacon.rotation.y += dt * 2.1;
      track.peakBeacon.position.y =
        bp.blocks[bp.peakIndex].y + 1.55 + Math.sin(this.elapsed * 3 + tIdx) * 0.12;
    }
  }

  getHeaderPositions(camera: THREE.Camera, width: number, height: number): Record<AlgorithmId, BuilderHeaderPos> {
    const out = {} as Record<AlgorithmId, BuilderHeaderPos>;
    for (const track of this.tracks) {
      _proj.copy(track.anchorWorld).project(camera);
      out[track.id] = {
        id: track.id,
        x: (_proj.x * 0.5 + 0.5) * width,
        y: (-_proj.y * 0.5 + 0.5) * height,
        visible: _proj.z < 1 && _proj.z > -1,
      };
    }
    return out;
  }

  private emitSnapshot(): void {
    this.lastEmit = this.elapsed;
    if (!this.results || this.tracks.length === 0) return;
    const total = this.blueprint.blocks.length;

    const byId = (id: AlgorithmId) => {
      const track = this.tracks.find((t) => t.id === id)!;
      const r = track.result;
      return {
        id,
        name: ALGORITHM_META[id].name,
        color: ALGORITHM_META[id].color,
        placedCount: track.placedCount,
        totalBlocks: total,
        executionTimeMs: r.executionTimeMs,
        peakStep: r.peakStep,
        peakCostAccumulated: r.peakCostAccumulated,
        peakOrderRank: r.peakOrderRank,
        isOptimalPeakCost: r.isOptimalPeakCost,
        reachedPeak: track.placedPeakChime,
        finished: track.placedCount >= total,
      };
    };

    this.onSnapshot({
      phase: this.phase,
      blueprintId: this.blueprintId,
      blueprintLabel: this.blueprint.label,
      seed: this.seed,
      totalBlocks: total,
      totalMaterialCost: this.results.bfs.totalMaterialCost,
      aStarWeight: this.aStarWeight,
      playbackSpeed: this.playbackSpeed,
      competitors: {
        bfs: byId('bfs'),
        dijkstra: byId('dijkstra'),
        astar: byId('astar'),
      },
      firstToPeakAlgorithm: this.firstToPeak,
      fastestCpuAlgorithm: this.fastestCpu,
    });
  }

  dispose(): void {
    this.clearTracks();
    this.cubeGeo.dispose();
    this.shellGeo.dispose();
  }
}
