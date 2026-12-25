import * as THREE from 'three';
import { createTorchSconce } from './models';
import { createRng } from './prng';
import { MazeData, TerrainSymbol } from './types';
import { VoxelTextureSet } from './voxelTextures';

export interface BuiltMaze {
  group: THREE.Group;
  wallHeight: number;
  torchFlames: THREE.Mesh[];
  waterMesh: THREE.InstancedMesh | null;
  waterBaseMat: THREE.MeshStandardMaterial | null;
  dispose: () => void;
}

export interface BuildMazeOptions {
  wallHeight?: number;
  includeForest?: boolean;
  includeTorches?: boolean;
  isSoftwareGl?: boolean;
  offsetX?: number;
  offsetZ?: number;
  pedestalColor?: number;
}

export function gridToLocal(x: number, z: number, maze: MazeData): { lx: number; lz: number } {
  return {
    lx: x - (maze.width - 1) / 2,
    lz: z - (maze.height - 1) / 2,
  };
}

export function localToGrid(lx: number, lz: number, maze: MazeData): { x: number; z: number } {
  return {
    x: Math.round(lx + (maze.width - 1) / 2),
    z: Math.round(lz + (maze.height - 1) / 2),
  };
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Builds an optimized instanced voxel maze with distinct terrain materials,
 * castle wall caps, optional wall torches, and surrounding haunted forest perimeter.
 */
export function buildMazeGroup(
  maze: MazeData,
  textures: VoxelTextureSet,
  options: BuildMazeOptions = {},
): BuiltMaze {
  const {
    wallHeight = 1.65,
    includeForest = false,
    includeTorches = false,
    isSoftwareGl = false,
    offsetX = 0,
    offsetZ = 0,
    pedestalColor = 0x161f33,
  } = options;

  const group = new THREE.Group();
  group.position.set(offsetX, 0, offsetZ);

  const disposables: { dispose: () => void }[] = [];
  const torchFlames: THREE.Mesh[] = [];
  const rng = createRng(`build:${maze.seed}:${offsetX}`);

  const groundTiles: { x: number; z: number }[] = [];
  const grassTiles: { x: number; z: number }[] = [];
  const mudTiles: { x: number; z: number }[] = [];
  const waterTiles: { x: number; z: number }[] = [];
  const wallTiles: { x: number; z: number }[] = [];

  for (let z = 0; z < maze.height; z++) {
    for (let x = 0; x < maze.width; x++) {
      const cell: TerrainSymbol = maze.cells[z][x];
      if (cell === '.') groundTiles.push({ x, z });
      else if (cell === 'h') grassTiles.push({ x, z });
      else if (cell === 'b') mudTiles.push({ x, z });
      else if (cell === '~') waterTiles.push({ x, z });
      else wallTiles.push({ x, z });
    }
  }

  // Base foundation plinth under maze
  const plinthGeo = new THREE.BoxGeometry(maze.width + 0.6, 0.5, maze.height + 0.6);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: pedestalColor,
    roughness: 0.92,
    metalness: 0.08,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.35;
  plinth.receiveShadow = !isSoftwareGl;
  group.add(plinth);
  disposables.push(plinthGeo, plinthMat);

  const tileGeo = new THREE.BoxGeometry(1, 0.2, 1);
  disposables.push(tileGeo);

  const addTerrainLayer = (
    tiles: { x: number; z: number }[],
    mat: THREE.MeshStandardMaterial,
    yTop: number,
    tintJitter: number,
    baseHex: number,
  ): THREE.InstancedMesh | null => {
    disposables.push(mat);
    if (tiles.length === 0) return null;
    const mesh = new THREE.InstancedMesh(tileGeo, mat, tiles.length);
    mesh.receiveShadow = !isSoftwareGl;
    const baseCol = new THREE.Color(baseHex);
    for (let i = 0; i < tiles.length; i++) {
      const { lx, lz } = gridToLocal(tiles[i].x, tiles[i].z, maze);
      _dummy.position.set(lx, yTop - 0.1, lz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      const factor = 1 + (rng() * 2 - 1) * tintJitter;
      _color.copy(baseCol).multiplyScalar(factor);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };

  // Normal ground ('.') — mossy earth
  addTerrainLayer(
    groundTiles,
    new THREE.MeshStandardMaterial({
      map: textures.ground,
      roughness: 0.9,
      metalness: 0.04,
    }),
    0,
    0.09,
    0xffffff,
  );

  // Thick grass ('h') — richer green slightly raised + subtle instanced grass tufts
  addTerrainLayer(
    grassTiles,
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      roughness: 0.92,
      metalness: 0.02,
    }),
    0.02,
    0.1,
    0xffffff,
  );

  if (grassTiles.length > 0) {
    const tuftGeo = new THREE.BoxGeometry(0.11, 0.24, 0.11);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0x3b8c63,
      roughness: 0.85,
      metalness: 0.02,
    });
    const tuftCount = grassTiles.length * 3;
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    let idx = 0;
    for (const t of grassTiles) {
      const { lx, lz } = gridToLocal(t.x, t.z, maze);
      for (let k = 0; k < 3; k++) {
        _dummy.position.set(
          lx + (rng() - 0.5) * 0.68,
          0.11,
          lz + (rng() - 0.5) * 0.68,
        );
        _dummy.rotation.set(0, rng() * Math.PI, (rng() - 0.5) * 0.22);
        const sy = 0.72 + rng() * 0.62;
        _dummy.scale.set(1, sy, 1);
        _dummy.updateMatrix();
        tufts.setMatrixAt(idx, _dummy.matrix);
        _color.setHex(rng() < 0.5 ? 0x36805a : 0x4aa174);
        tufts.setColorAt(idx, _color);
        idx++;
      }
    }
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    tufts.computeBoundingSphere();
    group.add(tufts);
    disposables.push(tuftGeo, tuftMat);
  }

  // Mud bog ('b') — slightly recessed dark glossy mire
  addTerrainLayer(
    mudTiles,
    new THREE.MeshStandardMaterial({
      map: textures.mud,
      roughness: 0.42,
      metalness: 0.12,
    }),
    -0.025,
    0.08,
    0xffffff,
  );

  // Haunted water ('~') — recessed reflective cyan-indigo water
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    roughness: 0.18,
    metalness: 0.35,
    emissive: 0x0c3c54,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = addTerrainLayer(waterTiles, waterMat, -0.055, 0.08, 0xffffff);

  // Castle stone walls ('#') + beveled stone cap
  if (wallTiles.length > 0) {
    const wallGeo = new THREE.BoxGeometry(1, wallHeight, 1);
    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.wall,
      roughness: 0.86,
      metalness: 0.08,
    });
    const wallMesh = new THREE.InstancedMesh(wallGeo, wallMat, wallTiles.length);
    wallMesh.castShadow = !isSoftwareGl;
    wallMesh.receiveShadow = !isSoftwareGl;

    const capGeo = new THREE.BoxGeometry(1.04, 0.14, 1.04);
    const capMat = new THREE.MeshStandardMaterial({
      map: textures.wallTop,
      roughness: 0.78,
      metalness: 0.12,
    });
    const capMesh = new THREE.InstancedMesh(capGeo, capMat, wallTiles.length);
    capMesh.castShadow = !isSoftwareGl;
    capMesh.receiveShadow = !isSoftwareGl;

    for (let i = 0; i < wallTiles.length; i++) {
      const wt = wallTiles[i];
      const { lx, lz } = gridToLocal(wt.x, wt.z, maze);
      const isEdge = wt.x === 0 || wt.z === 0 || wt.x === maze.width - 1 || wt.z === maze.height - 1;
      const hBoost = isEdge ? 0.16 : ((wt.x + wt.z) % 4 === 0 ? 0.08 : 0);
      const h = wallHeight + hBoost;

      _dummy.position.set(lx, h / 2 - 0.05, lz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, h / wallHeight, 1);
      _dummy.updateMatrix();
      wallMesh.setMatrixAt(i, _dummy.matrix);

      const shade = 0.9 + rng() * 0.18;
      _color.setRGB(shade, shade * 1.02, shade * 1.06);
      wallMesh.setColorAt(i, _color);

      _dummy.position.set(lx, h - 0.02, lz);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      capMesh.setMatrixAt(i, _dummy.matrix);
      capMesh.setColorAt(i, _color);
    }

    wallMesh.instanceMatrix.needsUpdate = true;
    if (wallMesh.instanceColor) wallMesh.instanceColor.needsUpdate = true;
    wallMesh.computeBoundingSphere();

    capMesh.instanceMatrix.needsUpdate = true;
    if (capMesh.instanceColor) capMesh.instanceColor.needsUpdate = true;
    capMesh.computeBoundingSphere();

    group.add(wallMesh, capMesh);
    disposables.push(wallGeo, wallMat, capGeo, capMat);
  }

  // Warm wall torch sconces (placed sparsely on interior walls facing open corridors)
  if (includeTorches) {
    let torchCount = 0;
    const maxTorches = maze.width <= 15 ? 10 : maze.width <= 21 ? 14 : 18;
    const lightBudget = isSoftwareGl ? 3 : 4;
    let lightsAdded = 0;

    for (let z = 1; z < maze.height - 1 && torchCount < maxTorches; z += 2) {
      for (let x = 1; x < maze.width - 1 && torchCount < maxTorches; x += 2) {
        if (maze.cells[z][x] !== '#') continue;
        if (rng() > 0.36) continue;

        const openDir = [
          { dx: 0, dz: 1, rotY: 0 },
          { dx: 0, dz: -1, rotY: Math.PI },
          { dx: 1, dz: 0, rotY: Math.PI / 2 },
          { dx: -1, dz: 0, rotY: -Math.PI / 2 },
        ].find((d) => maze.cells[z + d.dz]?.[x + d.dx] !== '#');

        if (!openDir) continue;
        const { lx, lz } = gridToLocal(x, z, maze);
        const sconce = createTorchSconce();
        sconce.group.position.set(
          lx + openDir.dx * 0.52,
          wallHeight * 0.58,
          lz + openDir.dz * 0.52,
        );
        sconce.group.rotation.y = openDir.rotY;
        group.add(sconce.group);
        torchFlames.push(sconce.flame);

        if (lightsAdded < lightBudget) {
          const pLight = new THREE.PointLight(0xf59e0b, 3.6, 8.5, 1.5);
          pLight.position.set(
            lx + openDir.dx * 0.85,
            wallHeight * 0.72,
            lz + openDir.dz * 0.85,
          );
          group.add(pLight);
          lightsAdded++;
        }
        torchCount++;
      }
    }
  }

  // Natural haunted forest & rocky perimeter so the outdoor world never floats in a void
  if (includeForest) {
    const outerFloorGeo = new THREE.PlaneGeometry(170, 170);
    const outerFloorMat = new THREE.MeshStandardMaterial({
      color: 0x16202e,
      roughness: 0.96,
      metalness: 0.02,
    });
    const outerFloor = new THREE.Mesh(outerFloorGeo, outerFloorMat);
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.22;
    outerFloor.receiveShadow = !isSoftwareGl;
    group.add(outerFloor);
    disposables.push(outerFloorGeo, outerFloorMat);

    // Instanced haunted voxel pine trees ringing the castle walls
    const treePositions: { x: number; z: number; scale: number }[] = [];
    const half = maze.width / 2;
    const minRing = half + 2.2;
    const maxRing = half + 18;
    const numTrees = isSoftwareGl ? 64 : 96;

    for (let i = 0; i < numTrees; i++) {
      const angle = (i / numTrees) * Math.PI * 2 + (rng() - 0.5) * 0.18;
      const dist = minRing + Math.pow(rng(), 0.75) * (maxRing - minRing);
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      // Keep mostly square outside maze bounds
      if (Math.abs(tx) < half + 1.8 && Math.abs(tz) < half + 1.8) continue;
      treePositions.push({ x: tx, z: tz, scale: 0.8 + rng() * 0.65 });
    }

    if (treePositions.length > 0) {
      const trunkGeo = new THREE.BoxGeometry(0.45, 2.2, 0.45);
      const trunkMat = new THREE.MeshStandardMaterial({
        map: textures.bark,
        roughness: 0.95,
        metalness: 0.02,
      });
      const leafGeo = new THREE.BoxGeometry(1, 1, 1);
      const leafMat = new THREE.MeshStandardMaterial({
        map: textures.pineNeedles,
        roughness: 0.9,
        metalness: 0.02,
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const tiers = new THREE.InstancedMesh(leafGeo, leafMat, treePositions.length * 3);

      let tIdx = 0;
      let lIdx = 0;
      for (const tree of treePositions) {
        const s = tree.scale;
        _dummy.position.set(tree.x, -0.2 + 1.1 * s, tree.z);
        _dummy.rotation.set(0, rng() * 0.3, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        trunks.setMatrixAt(tIdx++, _dummy.matrix);

        const layers = [
          { y: 2.2, w: 2.2, h: 1.0 },
          { y: 3.15, w: 1.65, h: 1.05 },
          { y: 4.1, w: 1.05, h: 1.0 },
        ];
        for (const layer of layers) {
          _dummy.position.set(tree.x, -0.2 + layer.y * s, tree.z);
          _dummy.rotation.set(0, rng() * Math.PI * 0.5, 0);
          _dummy.scale.set(layer.w * s, layer.h * s, layer.w * s);
          _dummy.updateMatrix();
          tiers.setMatrixAt(lIdx, _dummy.matrix);
          const gTint = 0.8 + rng() * 0.35;
          _color.setRGB(gTint * 0.9, gTint, gTint * 1.15);
          tiers.setColorAt(lIdx, _color);
          lIdx++;
        }
      }
      trunks.instanceMatrix.needsUpdate = true;
      trunks.computeBoundingSphere();
      tiers.instanceMatrix.needsUpdate = true;
      if (tiers.instanceColor) tiers.instanceColor.needsUpdate = true;
      tiers.computeBoundingSphere();
      group.add(trunks, tiers);
      disposables.push(trunkGeo, trunkMat, leafGeo, leafMat);
    }

    // Scattered mossy rocks around perimeter
    const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x303b52,
      roughness: 0.92,
      metalness: 0.08,
    });
    const rockCount = 28;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const angle = (i / rockCount) * Math.PI * 2 + rng() * 0.25;
      const dist = half + 1.9 + rng() * 9.5;
      _dummy.position.set(Math.cos(angle) * dist, 0.08, Math.sin(angle) * dist);
      _dummy.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
      const rs = 0.6 + rng() * 0.95;
      _dummy.scale.set(rs * 1.15, rs * 0.65, rs);
      _dummy.updateMatrix();
      rocks.setMatrixAt(i, _dummy.matrix);
      _color.setRGB(0.85 + rng() * 0.25, 0.88 + rng() * 0.22, 0.95 + rng() * 0.2);
      rocks.setColorAt(i, _color);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);
    disposables.push(rockGeo, rockMat);
  }

  return {
    group,
    wallHeight,
    torchFlames,
    waterMesh,
    waterBaseMat: waterMesh ? waterMat : null,
    dispose: () => {
      const seen = new Set<{ dispose: () => void }>();
      for (const d of disposables) {
        if (!seen.has(d)) {
          seen.add(d);
          d.dispose();
        }
      }
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (!seen.has(child.geometry)) {
            seen.add(child.geometry);
            child.geometry.dispose();
          }
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => {
              if (!seen.has(m)) {
                seen.add(m);
                m.dispose();
              }
            });
          } else if (!seen.has(child.material)) {
            seen.add(child.material);
            child.material.dispose();
          }
        }
      });
    },
  };
}
