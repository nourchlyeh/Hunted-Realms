import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { BuiltMaze, buildMazeGroup, gridToLocal, localToGrid } from './mazeBuilder';
import { generateMaze } from './mazeGenerator';
import {
  CrystalRig,
  ExitPortalRig,
  ExplorerRig,
  GhostRig,
  createCrystalModel,
  createExitPortalModel,
  createExplorerModel,
  createGhostModel,
} from './models';
import { isWalkable, runAlgorithm, runArenaComparison } from './pathfinding';
import { generateRandomSeed, sanitizeSeed } from './prng';
import { BuilderDuelController, BuilderHeaderPos } from './builderScene';
import {
  ALGORITHM_META,
  AdventurePhase,
  AdventureSnapshot,
  AlgorithmId,
  AlgorithmResult,
  AppScreen,
  ArenaPhase,
  ArenaSnapshot,
  ArenaTool,
  BlueprintId,
  BuilderSnapshot,
  DIFFICULTY_CONFIGS,
  Difficulty,
  GameSettings,
  GridCoord,
  MazeData,
  TERRAIN_INFO,
  TerrainSymbol,
} from './types';
import { VoxelTextureSet, createVoxelTextures } from './voxelTextures';

interface GhostEntity {
  id: AlgorithmId;
  rig: GhostRig;
  x: number;
  z: number;
  yaw: number;
  path: GridCoord[];
  pathIndex: number;
  pathCost: number;
  lastPlayerTileKey: string;
  trailMesh: THREE.InstancedMesh;
  trailMat: THREE.MeshBasicMaterial;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface ArenaTrack {
  id: AlgorithmId;
  offsetX: number;
  built: BuiltMaze;
  result: AlgorithmResult;
  exploredMesh: THREE.InstancedMesh;
  pathMesh: THREE.InstancedMesh;
  pathCountVisible: number;
  exploredRevealed: number;
  startMarker: THREE.Mesh;
  goalMarker: THREE.Mesh;
  anchorWorld: THREE.Vector3;
}

export interface ArenaHeaderPos {
  id: AlgorithmId;
  x: number;
  y: number;
  visible: boolean;
}

export interface EngineCallbacks {
  onAdventureUpdate: (snapshot: AdventureSnapshot) => void;
  onArenaUpdate: (snapshot: ArenaSnapshot) => void;
  onArenaHeaders: (positions: Record<AlgorithmId, ArenaHeaderPos>) => void;
  onBuilderUpdate: (snapshot: BuilderSnapshot) => void;
  onBuilderHeaders: (positions: Record<AlgorithmId, BuilderHeaderPos>) => void;
  onContextLost: (lost: boolean) => void;
}

const _dummy = new THREE.Object3D();
const _projVec = new THREE.Vector3();
const _color = new THREE.Color();

const MAX_PARTICLES = 120;
const PLAYER_RADIUS = 0.28;
const CATCH_DISTANCE = 0.56;
const CRYSTAL_PICKUP_DIST = 0.68;

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class HauntedRealmsEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;
  private sound = new SoundEngine();

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: VoxelTextureSet;

  private mode: AppScreen = 'menu';
  private activeMaze: MazeData;
  private worldRoot = new THREE.Group();
  private arenaRoot = new THREE.Group();
  private ambientParticles!: THREE.Points;
  private burstPoints!: THREE.Points;
  private burstPool: BurstParticle[] = [];

  // Shared lights
  private keyLight!: THREE.DirectionalLight;
  private playerLanternLight!: THREE.PointLight;

  // Adventure runtime state
  private builtAdventureMaze: BuiltMaze | null = null;
  private explorer: ExplorerRig | null = null;
  private crystals: CrystalRig[] = [];
  private exitPortal: ExitPortalRig | null = null;
  private ghosts: GhostEntity[] = [];

  private adventurePhase: AdventurePhase = 'playing';
  private playerX = 0;
  private playerZ = 0;
  private playerYaw = 0;
  private playerStamina = 1;
  private isSprinting = false;
  private elapsedAdventure = 0;
  private crystalsCollected = 0;
  private exitUnlocked = false;
  private caughtBy: AlgorithmId | null = null;
  private walkAnimPhase = 0;
  private currentTerrain: TerrainSymbol = '.';

  // Camera orbit state
  private camYaw = Math.PI * 0.75;
  private camPitch = 0.62;
  private camDist = 11.5;
  private arenaCamYaw = 0;
  private arenaCamPitch = 0.92;
  private arenaCamDist = 36;
  private builder: BuilderDuelController;
  private builderCamYaw = 0;
  private builderCamPitch = 0.42;
  private builderCamDist = 32;
  private camTargetPos = new THREE.Vector3();
  private camSmoothPos = new THREE.Vector3(0, 12, 16);
  private camSmoothLook = new THREE.Vector3();
  private dragging = false;
  private dragMoved = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private menuOrbitAngle = 0;
  private menuPitch = 0.52;

  // Input state (supports QWERTY, AZERTY, Arrows, Virtual D-Pad, and Click-to-Move)
  private keys = new Set<string>();
  private keyLetters = new Set<string>();
  private virtualForward = 0;
  private virtualRight = 0;
  private virtualSprint = false;
  private autoMovePath: GridCoord[] = [];
  private autoMoveIndex = 0;
  private waypointMesh: THREE.Mesh | null = null;
  private playerHalo: THREE.Mesh | null = null;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointerNdc = new THREE.Vector2();
  private hitPoint = new THREE.Vector3();

  // Arena runtime state
  private arenaPhase: ArenaPhase = 'ready';
  private arenaTool: ArenaTool = 'orbit';
  private arenaAStarWeight: 1 | 3 = 1;
  private arenaPlaybackSpeed = 1.0;
  private arenaPlaybackTime = 0;
  private arenaTracks: ArenaTrack[] = [];
  private arenaResults: Record<AlgorithmId, AlgorithmResult> | null = null;
  private arenaSpacing = 18;
  private arenaFastest: AlgorithmId = 'astar';
  private arenaFewest: AlgorithmId = 'astar';
  private arenaOptimals: AlgorithmId[] = ['dijkstra', 'astar'];
  private arenaStepsDiff = 0;
  private lastPaintedTileKey = '';

  // Loop & throttling
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private clockElapsed = 0;
  private lastUiEmit = 0;
  private trailGeo: THREE.BoxGeometry;
  private exploredGeo: THREE.BoxGeometry;
  private pathStepGeo: THREE.BoxGeometry;

  constructor(container: HTMLElement, initialSettings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    this.sound.setConfig(this.settings.soundEnabled, this.settings.volume);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Scene & moonlit indigo atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1326);
    this.scene.fog = new THREE.FogExp2(0x0c1326, 0.0175);

    // Studio environment reflection for metallic brass, crystal, and water sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 220);

    this.textures = createVoxelTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.trailGeo = new THREE.BoxGeometry(0.28, 0.07, 0.28);
    this.exploredGeo = new THREE.BoxGeometry(0.84, 0.08, 0.84);
    this.pathStepGeo = new THREE.BoxGeometry(0.56, 0.2, 0.56);

    this.setupLightingAndSky();
    this.scene.add(this.worldRoot);
    this.scene.add(this.arenaRoot);
    this.builder = new BuilderDuelController(this.textures.contactShadow, this.isSoftwareGl, {
      onPeakReached: () => this.sound.playCrystalCollect(),
      onRaceFinished: () => this.sound.playRaceSignal(true),
      onSnapshot: (snap) => this.callbacks.onBuilderUpdate(snap),
    });
    this.builder.group.visible = false;
    this.scene.add(this.builder.group);
    this.setupParticles();

    // Build initial menu diorama maze
    this.activeMaze = generateMaze(this.settings.lastSeed, this.settings.defaultDifficulty);
    this.loadAdventureScene(this.activeMaze, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private setupLightingAndSky(): void {
    // Cool moonlit sky hemisphere + deep mossy ground bounce
    const hemi = new THREE.HemisphereLight(0x8aa8e8, 0x26332e, 1.05);
    this.scene.add(hemi);

    // Primary moon key light (cool silver-blue)
    this.keyLight = new THREE.DirectionalLight(0xcbd8ff, 1.55);
    this.keyLight.position.set(18, 30, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    // Soft warm amber rim/fill balancing the cool moon
    const rim = new THREE.DirectionalLight(0xfbbf24, 0.38);
    rim.position.set(-22, 12, -18);
    this.scene.add(rim);

    // Player handheld lantern point light
    this.playerLanternLight = new THREE.PointLight(0xf59e0b, 4.6, 11, 1.45);
    this.playerLanternLight.position.set(0, 1.3, 0);
    this.scene.add(this.playerLanternLight);

    // Moon orb in the distant sky
    const moonGeo = new THREE.SphereGeometry(3.2, 16, 16);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xe2e8ff, fog: false });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(42, 46, -68);
    this.scene.add(moon);

    // Crisp distant stars
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 95 + Math.random() * 45;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r + 8;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.75,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      fog: false,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  private setupParticles(): void {
    // Drifting ambient moonlit fireflies
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfde68a,
      map: this.textures.particleGlow,
      size: 0.28,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ambientParticles = new THREE.Points(geo, mat);
    this.scene.add(this.ambientParticles);

    // Burst particle pool for crystal collection
    const bPos = new Float32Array(MAX_PARTICLES * 3);
    const bCol = new Float32Array(MAX_PARTICLES * 3);
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
    const bMat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.textures.particleGlow,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.burstPoints = new THREE.Points(bGeo, bMat);
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);
  }

  private spawnCrystalBurst(x: number, y: number, z: number): void {
    const colors = [0x38bdf8, 0xc084fc, 0xfde68a];
    for (let i = 0; i < 24; i++) {
      if (this.burstPool.length >= MAX_PARTICLES) this.burstPool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      this.burstPool.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 1.8 + Math.random() * 2.8,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.4,
        color: new THREE.Color(colors[i % colors.length]),
      });
    }
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private disposeAdventure(): void {
    if (this.builtAdventureMaze) {
      this.builtAdventureMaze.dispose();
      this.builtAdventureMaze = null;
    }
    for (const g of this.ghosts) {
      g.trailMat.dispose();
    }
    this.ghosts = [];
    this.crystals = [];
    this.explorer = null;
    this.exitPortal = null;
    this.clearGroup(this.worldRoot);
  }

  private disposeArena(): void {
    for (const t of this.arenaTracks) {
      t.built.dispose();
      (t.exploredMesh.material as THREE.Material).dispose();
      (t.pathMesh.material as THREE.Material).dispose();
      t.startMarker.geometry.dispose();
      (t.startMarker.material as THREE.Material).dispose();
      t.goalMarker.geometry.dispose();
      (t.goalMarker.material as THREE.Material).dispose();
    }
    this.arenaTracks = [];
    this.clearGroup(this.arenaRoot);
  }

  private loadAdventureScene(maze: MazeData, isMenuBackdrop = false): void {
    this.disposeAdventure();
    this.activeMaze = maze;
    this.scene.fog = new THREE.FogExp2(0x0c1326, isMenuBackdrop ? 0.015 : 0.02);

    this.builtAdventureMaze = buildMazeGroup(maze, this.textures, {
      wallHeight: isMenuBackdrop ? 1.5 : 1.08,
      includeForest: true,
      includeTorches: true,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.worldRoot.add(this.builtAdventureMaze.group);

    // Explorer + crisp ground locator ring so player is always clearly readable
    this.explorer = createExplorerModel(this.textures.contactShadow);
    const sp = gridToLocal(maze.spawn.x, maze.spawn.z, maze);
    this.playerX = sp.lx;
    this.playerZ = sp.lz;
    this.playerYaw = Math.PI * 0.25;
    this.explorer.group.position.set(this.playerX, 0, this.playerZ);
    const haloGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.playerHalo = new THREE.Mesh(haloGeo, haloMat);
    this.playerHalo.rotation.x = -Math.PI / 2;
    this.playerHalo.position.y = 0.04;
    this.explorer.group.add(this.playerHalo);
    this.worldRoot.add(this.explorer.group);

    // Click-to-move waypoint beacon
    const wpGeo = new THREE.RingGeometry(0.22, 0.36, 20);
    const wpMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waypointMesh = new THREE.Mesh(wpGeo, wpMat);
    this.waypointMesh.rotation.x = -Math.PI / 2;
    this.waypointMesh.position.y = 0.06;
    this.waypointMesh.visible = false;
    this.worldRoot.add(this.waypointMesh);

    // Crystals
    this.crystals = maze.crystals.map((c) => {
      const rig = createCrystalModel(this.textures.contactShadow);
      const p = gridToLocal(c.x, c.z, maze);
      rig.group.position.set(p.lx, 0, p.lz);
      this.worldRoot.add(rig.group);
      return rig;
    });

    // Exit portal archway
    this.exitPortal = createExitPortalModel(this.isSoftwareGl);
    const ep = gridToLocal(maze.exit.x, maze.exit.z, maze);
    this.exitPortal.group.position.set(ep.lx, 0, ep.lz);
    this.exitPortal.setUnlocked(false);
    this.worldRoot.add(this.exitPortal.group);

    // Three distinct intelligent ghosts (BFS Red, Dijkstra Orange, A* Purple)
    const ghostIds: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
    this.ghosts = ghostIds.map((id, i) => {
      const rig = createGhostModel(id, this.textures.contactShadow);
      const gp = gridToLocal(maze.ghostSpawns[i].x, maze.ghostSpawns[i].z, maze);
      rig.group.position.set(gp.lx, 0, gp.lz);
      this.worldRoot.add(rig.group);

      const trailMat = new THREE.MeshBasicMaterial({
        color: ALGORITHM_META[id].hex,
        transparent: true,
        opacity: 0.72,
      });
      const trailMesh = new THREE.InstancedMesh(this.trailGeo, trailMat, 128);
      trailMesh.count = 0;
      trailMesh.frustumCulled = false;
      trailMesh.visible = this.settings.showGhostPaths;
      this.worldRoot.add(trailMesh);

      return {
        id,
        rig,
        x: gp.lx,
        z: gp.lz,
        yaw: 0,
        path: [],
        pathIndex: 0,
        pathCost: 0,
        lastPlayerTileKey: '',
        trailMesh,
        trailMat,
      };
    });

    // Reset survival counters
    this.adventurePhase = 'playing';
    this.elapsedAdventure = 0;
    this.crystalsCollected = 0;
    this.exitUnlocked = false;
    this.caughtBy = null;
    this.playerStamina = 1;
    this.isSprinting = false;
    this.currentTerrain = '.';
    this.autoMovePath = [];
    this.autoMoveIndex = 0;

    // Elevated angled chase camera looking cleanly across the maze from spawn
    this.camYaw = Math.PI * 1.08;
    this.camPitch = 0.88;
    this.camDist = maze.width <= 15 ? 11.2 : 12.6;
    this.camSmoothLook.set(this.playerX, 0.5, this.playerZ);
    const horiz = Math.cos(this.camPitch) * this.camDist;
    this.camSmoothPos.set(
      this.playerX + Math.sin(this.camYaw) * horiz,
      Math.sin(this.camPitch) * this.camDist + 1.4,
      this.playerZ + Math.cos(this.camYaw) * horiz,
    );
    this.playerLanternLight.visible = true;
    this.recomputeAllGhostPaths();
    this.emitAdventureSnapshot(true);
  }

  private loadArenaScene(maze: MazeData): void {
    this.disposeArena();
    this.activeMaze = maze;
    this.scene.fog = new THREE.FogExp2(0x0c1326, 0.008);
    this.playerLanternLight.visible = false;

    this.arenaSpacing = maze.width + 3.4;
    const ids: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
    const results = runArenaComparison(maze.cells, maze.spawn, maze.exit, this.arenaAStarWeight);
    this.arenaResults = results;

    // Determine genuine winner stats (completely separate from playback speed!)
    this.arenaFastest = ids.reduce((best, id) =>
      results[id].executionTimeMs < results[best].executionTimeMs ? id : best,
    );
    this.arenaFewest = ids.reduce((best, id) =>
      results[id].exploredOrder.length < results[best].exploredOrder.length ? id : best,
    );
    this.arenaOptimals = ids.filter((id) => results[id].isOptimal);
    this.arenaStepsDiff = Math.max(
      0,
      results.dijkstra.pathLength - results.bfs.pathLength,
    );

    const maxCells = maze.width * maze.height;

    this.arenaTracks = ids.map((id, idx) => {
      const offsetX = (idx - 1) * this.arenaSpacing;
      const meta = ALGORITHM_META[id];
      const built = buildMazeGroup(maze, this.textures, {
        wallHeight: 0.78,
        includeForest: false,
        includeTorches: false,
        isSoftwareGl: this.isSoftwareGl,
        offsetX,
        pedestalColor: 0x151e34,
      });
      this.arenaRoot.add(built.group);

      // Explored nodes instanced layer
      const expMat = new THREE.MeshStandardMaterial({
        color: meta.hex,
        emissive: meta.hex,
        emissiveIntensity: 0.45,
        roughness: 0.4,
        metalness: 0.1,
        transparent: true,
        opacity: 0.62,
      });
      const exploredMesh = new THREE.InstancedMesh(this.exploredGeo, expMat, maxCells);
      exploredMesh.count = 0;
      exploredMesh.frustumCulled = false;
      exploredMesh.position.set(offsetX, 0, 0);
      this.arenaRoot.add(exploredMesh);

      // Final path instanced ribbon
      const pathMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: meta.hex,
        emissiveIntensity: 1.55,
        roughness: 0.2,
        metalness: 0.15,
      });
      const pathMesh = new THREE.InstancedMesh(this.pathStepGeo, pathMat, maxCells);
      pathMesh.count = 0;
      pathMesh.frustumCulled = false;
      pathMesh.position.set(offsetX, 0, 0);
      this.arenaRoot.add(pathMesh);

      // Start & Goal beacons
      const sp = gridToLocal(maze.spawn.x, maze.spawn.z, maze);
      const ep = gridToLocal(maze.exit.x, maze.exit.z, maze);

      const startGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.48, 8);
      const startMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      });
      const startMarker = new THREE.Mesh(startGeo, startMat);
      startMarker.position.set(offsetX + sp.lx, 0.24, sp.lz);
      this.arenaRoot.add(startMarker);

      const goalGeo = new THREE.OctahedronGeometry(0.36, 0);
      const goalMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      const goalMarker = new THREE.Mesh(goalGeo, goalMat);
      goalMarker.position.set(offsetX + ep.lx, 0.52, ep.lz);
      this.arenaRoot.add(goalMarker);

      return {
        id,
        offsetX,
        built,
        result: results[id],
        exploredMesh,
        pathMesh,
        pathCountVisible: 0,
        exploredRevealed: 0,
        startMarker,
        goalMarker,
        anchorWorld: new THREE.Vector3(offsetX, 1.8, -maze.height / 2 - 0.6),
      };
    });

    // Frame all 3 arenas neatly across the desktop viewport
    this.arenaCamYaw = 0;
    this.arenaCamPitch = 0.88;
    this.arenaCamDist = maze.width <= 15 ? 36 : maze.width <= 21 ? 49 : 63;
    this.camSmoothLook.set(0, 0, -0.5);
    this.arenaPlaybackTime = 0;
    this.arenaPhase = 'ready';

    this.emitArenaSnapshot();
  }

  // ================= Public API =================

  updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sound.setConfig(next.soundEnabled, next.volume);
    for (const g of this.ghosts) {
      g.trailMesh.visible = next.showGhostPaths;
    }
    this.emitAdventureSnapshot(true);
  }

  unlockAudio(): void {
    this.sound.unlock();
  }

  goToMenu(): void {
    this.mode = 'menu';
    this.arenaRoot.visible = false;
    this.builder.group.visible = false;
    this.worldRoot.visible = true;
    this.sound.updateGhostProximity(null);
    if (!this.builtAdventureMaze) {
      this.loadAdventureScene(this.activeMaze, true);
    }
    this.scene.fog = new THREE.FogExp2(0x0c1326, 0.015);
    this.playerLanternLight.visible = true;
  }

  startAdventure(seed?: string, difficulty?: Difficulty): void {
    this.sound.unlock();
    const diff = difficulty ?? this.settings.defaultDifficulty;
    const useSeed = seed ? sanitizeSeed(seed) : generateRandomSeed();
    const maze = generateMaze(useSeed, diff);
    this.mode = 'adventure';
    this.arenaRoot.visible = false;
    this.builder.group.visible = false;
    this.worldRoot.visible = true;
    this.loadAdventureScene(maze, false);
  }

  restartAdventure(newSeed: boolean): void {
    this.sound.unlock();
    const seed = newSeed ? generateRandomSeed() : this.activeMaze.seed;
    const maze = generateMaze(seed, this.activeMaze.difficulty);
    this.mode = 'adventure';
    this.arenaRoot.visible = false;
    this.builder.group.visible = false;
    this.worldRoot.visible = true;
    this.loadAdventureScene(maze, false);
  }

  setAdventurePaused(paused: boolean): void {
    if (this.mode !== 'adventure') return;
    if (paused && this.adventurePhase === 'playing') {
      this.adventurePhase = 'paused';
      this.sound.updateGhostProximity(null);
      this.emitAdventureSnapshot(true);
    } else if (!paused && this.adventurePhase === 'paused') {
      this.adventurePhase = 'playing';
      this.lastTime = performance.now();
      this.emitAdventureSnapshot(true);
    }
  }

  toggleGhostPaths(): void {
    this.settings.showGhostPaths = !this.settings.showGhostPaths;
    for (const g of this.ghosts) {
      g.trailMesh.visible = this.settings.showGhostPaths;
    }
    this.emitAdventureSnapshot(true);
  }

  openArena(seed?: string, difficulty?: Difficulty): void {
    this.sound.unlock();
    const diff = difficulty ?? this.settings.defaultDifficulty;
    const useSeed = seed ? sanitizeSeed(seed) : this.activeMaze.seed;
    const maze = generateMaze(useSeed, diff);
    this.mode = 'arena';
    this.worldRoot.visible = false;
    this.builder.group.visible = false;
    this.arenaRoot.visible = true;
    this.sound.updateGhostProximity(null);
    this.loadArenaScene(maze);
  }

  openBuilder(blueprintId?: BlueprintId): void {
    this.sound.unlock();
    this.mode = 'builder';
    this.worldRoot.visible = false;
    this.arenaRoot.visible = false;
    this.builder.group.visible = true;
    this.playerLanternLight.visible = false;
    this.sound.updateGhostProximity(null);
    this.scene.fog = new THREE.FogExp2(0x0c1326, 0.0075);
    this.builder.buildScene(blueprintId);
    this.builderCamYaw = 0;
    this.builderCamPitch = 0.4;
    this.builderCamDist = 33;
    const horiz = Math.cos(this.builderCamPitch) * this.builderCamDist;
    this.camSmoothPos.set(
      Math.sin(this.builderCamYaw) * horiz,
      4.2 + Math.sin(this.builderCamPitch) * this.builderCamDist,
      Math.cos(this.builderCamYaw) * horiz,
    );
  }

  builderStart(): void {
    this.sound.unlock();
    if (this.mode !== 'builder') return;
    this.sound.playRaceSignal(false);
    this.builder.start();
  }

  builderPauseToggle(): void {
    if (this.mode !== 'builder') return;
    this.builder.pauseToggle();
  }

  builderReplay(): void {
    this.sound.unlock();
    if (this.mode !== 'builder') return;
    this.sound.playRaceSignal(false);
    this.builder.replay();
  }

  builderRevealInstant(): void {
    this.sound.unlock();
    if (this.mode !== 'builder') return;
    this.builder.revealInstant();
  }

  builderSetBlueprint(id: BlueprintId): void {
    this.sound.unlock();
    if (this.mode !== 'builder') return;
    this.builder.setBlueprint(id);
    this.builderCamDist = this.builder.getRecommendedDistance();
  }

  builderNewModel(seed?: string): void {
    this.sound.unlock();
    if (this.mode !== 'builder') return;
    this.builder.newModel(seed);
    this.builderCamDist = this.builder.getRecommendedDistance();
  }

  builderSetWeight(w: 1 | 3): void {
    if (this.mode !== 'builder') return;
    this.builder.setWeight(w);
  }

  builderSetSpeed(speed: number): void {
    if (this.mode !== 'builder') return;
    this.builder.setSpeed(speed);
  }

  arenaNewMaze(seed?: string, difficulty?: Difficulty): void {
    this.sound.unlock();
    const diff = difficulty ?? this.activeMaze.difficulty;
    const useSeed = seed ? sanitizeSeed(seed) : generateRandomSeed();
    const maze = generateMaze(useSeed, diff);
    this.loadArenaScene(maze);
  }

  arenaStartRace(): void {
    this.sound.unlock();
    if (this.mode !== 'arena') return;
    if (this.arenaPhase === 'finished') {
      this.arenaReplay();
      return;
    }
    this.arenaPhase = 'racing';
    this.sound.playRaceSignal(false);
    this.emitArenaSnapshot();
  }

  arenaPauseToggle(): void {
    if (this.mode !== 'arena') return;
    if (this.arenaPhase === 'racing') {
      this.arenaPhase = 'paused';
    } else if (this.arenaPhase === 'paused') {
      this.arenaPhase = 'racing';
    }
    this.emitArenaSnapshot();
  }

  arenaReplay(): void {
    this.sound.unlock();
    if (this.mode !== 'arena') return;
    this.arenaPlaybackTime = 0;
    for (const t of this.arenaTracks) {
      t.exploredRevealed = 0;
      t.pathCountVisible = 0;
      t.exploredMesh.count = 0;
      t.pathMesh.count = 0;
    }
    this.arenaPhase = 'racing';
    this.sound.playRaceSignal(false);
    this.emitArenaSnapshot();
  }

  arenaSetWeight(weight: 1 | 3): void {
    if (this.arenaAStarWeight === weight) return;
    this.arenaAStarWeight = weight;
    if (this.mode === 'arena') {
      this.loadArenaScene(this.activeMaze);
    }
  }

  arenaSetSpeed(speed: number): void {
    this.arenaPlaybackSpeed = Math.max(0.25, Math.min(4.0, speed));
    this.emitArenaSnapshot();
  }

  arenaSetTool(tool: ArenaTool): void {
    this.arenaTool = tool;
    this.emitArenaSnapshot();
  }

  arenaRevealInstant(): void {
    if (this.mode !== 'arena' || this.arenaTracks.length === 0) return;
    this.sound.unlock();
    for (const track of this.arenaTracks) {
      const exp = track.result.exploredOrder;
      for (let i = 0; i < exp.length; i++) {
        const p = gridToLocal(exp[i].x, exp[i].z, this.activeMaze);
        _dummy.position.set(p.lx, 0.055, p.lz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        track.exploredMesh.setMatrixAt(i, _dummy.matrix);
      }
      track.exploredRevealed = exp.length;
      track.exploredMesh.count = exp.length;
      track.exploredMesh.instanceMatrix.needsUpdate = true;

      const path = track.result.path;
      for (let i = 0; i < path.length; i++) {
        const p = gridToLocal(path[i].x, path[i].z, this.activeMaze);
        _dummy.position.set(p.lx, 0.16, p.lz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        track.pathMesh.setMatrixAt(i, _dummy.matrix);
      }
      track.pathCountVisible = path.length;
      track.pathMesh.count = path.length;
      track.pathMesh.instanceMatrix.needsUpdate = true;
    }
    this.arenaPhase = 'finished';
    this.sound.playRaceSignal(true);
    this.emitArenaSnapshot();
  }

  setVirtualMove(right: number, forward: number): void {
    this.virtualRight = right;
    this.virtualForward = forward;
    if (right !== 0 || forward !== 0) {
      this.sound.unlock();
      this.autoMovePath = [];
      if (this.waypointMesh) this.waypointMesh.visible = false;
    }
  }

  setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  resetAdventureCamera(): void {
    this.camYaw = Math.PI * 1.08;
    this.camPitch = 0.88;
    this.camDist = this.activeMaze.width <= 15 ? 11.2 : 12.6;
  }

  private applyArenaEditAtPointer(clientX: number, clientY: number): void {
    if (this.mode !== 'arena' || this.arenaTool === 'orbit') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint)) return;

    // Find whichever of the 3 side-by-side arenas was clicked
    let bestTrack: ArenaTrack | null = null;
    let bestDist = Infinity;
    for (const track of this.arenaTracks) {
      const dx = Math.abs(this.hitPoint.x - track.offsetX);
      if (dx <= this.activeMaze.width / 2 + 0.5 && dx < bestDist) {
        bestDist = dx;
        bestTrack = track;
      }
    }
    if (!bestTrack) return;

    const g = localToGrid(this.hitPoint.x - bestTrack.offsetX, this.hitPoint.z, this.activeMaze);
    if (g.x <= 0 || g.x >= this.activeMaze.width - 1 || g.z <= 0 || g.z >= this.activeMaze.height - 1) return;

    const key = `${this.arenaTool}:${g.x},${g.z}`;
    if (key === this.lastPaintedTileKey) return;
    this.lastPaintedTileKey = key;

    const m = this.activeMaze;
    let changed = false;

    if (this.arenaTool === 'start') {
      if (m.cells[g.z][g.x] !== '#' && !(g.x === m.exit.x && g.z === m.exit.z)) {
        m.spawn = { x: g.x, z: g.z };
        changed = true;
      }
    } else if (this.arenaTool === 'goal') {
      if (m.cells[g.z][g.x] !== '#' && !(g.x === m.spawn.x && g.z === m.spawn.z)) {
        m.exit = { x: g.x, z: g.z };
        changed = true;
      }
    } else {
      const isEndpoint = (g.x === m.spawn.x && g.z === m.spawn.z) || (g.x === m.exit.x && g.z === m.exit.z);
      if (this.arenaTool === '#' && isEndpoint) return;
      if (m.cells[g.z][g.x] !== this.arenaTool) {
        m.cells[g.z][g.x] = this.arenaTool;
        changed = true;
      }
    }

    if (changed) {
      this.loadArenaScene(m);
      this.arenaRevealInstant();
    }
  }

  private handleAdventureClick(clientX: number, clientY: number): void {
    if (this.mode !== 'adventure' || this.adventurePhase !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint)) return;

    const goal = localToGrid(this.hitPoint.x, this.hitPoint.z, this.activeMaze);
    if (!isWalkable(this.activeMaze.cells, goal.x, goal.z)) return;
    const start = localToGrid(this.playerX, this.playerZ, this.activeMaze);
    const result = runAlgorithm('astar', this.activeMaze.cells, start, goal, 1);
    if (result.found && result.path.length > 1) {
      this.autoMovePath = result.path;
      this.autoMoveIndex = 1;
      if (this.waypointMesh) {
        const wp = gridToLocal(goal.x, goal.z, this.activeMaze);
        this.waypointMesh.position.set(wp.lx, 0.06, wp.lz);
        this.waypointMesh.visible = true;
      }
    }
  }

  // ================= Simulation =================

  private canStandAt(lx: number, lz: number): boolean {
    const offsets = [
      [-PLAYER_RADIUS, -PLAYER_RADIUS],
      [PLAYER_RADIUS, -PLAYER_RADIUS],
      [-PLAYER_RADIUS, PLAYER_RADIUS],
      [PLAYER_RADIUS, PLAYER_RADIUS],
    ];
    for (const [ox, oz] of offsets) {
      const g = localToGrid(lx + ox, lz + oz, this.activeMaze);
      if (!isWalkable(this.activeMaze.cells, g.x, g.z)) return false;
    }
    return true;
  }

  private recomputeAllGhostPaths(): void {
    if (!this.activeMaze) return;
    const playerGrid = localToGrid(this.playerX, this.playerZ, this.activeMaze);
    const pKey = `${playerGrid.x},${playerGrid.z}`;

    for (const ghost of this.ghosts) {
      if (ghost.lastPlayerTileKey === pKey && ghost.path.length > 0) continue;
      ghost.lastPlayerTileKey = pKey;
      const gGrid = localToGrid(ghost.x, ghost.z, this.activeMaze);
      if (!isWalkable(this.activeMaze.cells, gGrid.x, gGrid.z)) continue;
      const result = runAlgorithm(
        ghost.id,
        this.activeMaze.cells,
        gGrid,
        playerGrid,
        1,
      );
      ghost.path = result.path;
      ghost.pathIndex = result.path.length > 1 ? 1 : 0;
      ghost.pathCost = result.totalCost;
      this.updateGhostTrailMesh(ghost);
    }
  }

  private updateGhostTrailMesh(ghost: GhostEntity): void {
    const maxCount = Math.min(ghost.path.length, 128);
    const yOffset = ghost.id === 'bfs' ? 0.06 : ghost.id === 'dijkstra' ? 0.095 : 0.13;
    const latOffset = ghost.id === 'bfs' ? -0.18 : ghost.id === 'dijkstra' ? 0 : 0.18;
    for (let i = 0; i < maxCount; i++) {
      const p = gridToLocal(ghost.path[i].x, ghost.path[i].z, this.activeMaze);
      _dummy.position.set(p.lx + latOffset, yOffset, p.lz + latOffset * 0.5);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ghost.trailMesh.setMatrixAt(i, _dummy.matrix);
    }
    ghost.trailMesh.count = maxCount;
    ghost.trailMesh.instanceMatrix.needsUpdate = true;
  }

  private updateAdventure(dt: number): void {
    if (!this.explorer || !this.exitPortal) return;

    // Gentle torch & water shimmer even when paused
    this.animateEnvironment(dt);

    if (this.adventurePhase !== 'playing') {
      this.updateCameraAdventure(dt);
      return;
    }

    this.elapsedAdventure += dt;

    // 1. Movement input (QWERTY WASD, AZERTY ZQSD, Arrows, Virtual D-Pad, or Click-to-Move)
    let inputForward = this.virtualForward;
    let inputRight = this.virtualRight;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.keyLetters.has('z') || this.keyLetters.has('w')) {
      inputForward += 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keyLetters.has('s')) {
      inputForward -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.keyLetters.has('d')) {
      inputRight += 1;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.keyLetters.has('q') || this.keyLetters.has('a')) {
      inputRight -= 1;
    }

    const manualInput = inputForward !== 0 || inputRight !== 0;
    if (manualInput && this.autoMovePath.length > 0) {
      this.autoMovePath = [];
      if (this.waypointMesh) this.waypointMesh.visible = false;
    }

    const hasAutoMove = !manualInput && this.autoMoveIndex < this.autoMovePath.length;
    const moving = manualInput || hasAutoMove;
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;

    if (moving && wantsSprint && this.playerStamina > 0.08) {
      this.isSprinting = true;
      this.playerStamina = Math.max(0, this.playerStamina - dt * 0.34);
    } else {
      this.isSprinting = false;
      this.playerStamina = Math.min(1, this.playerStamina + dt * (moving ? 0.14 : 0.28));
    }

    const pGridBefore = localToGrid(this.playerX, this.playerZ, this.activeMaze);
    const cell = this.activeMaze.cells[pGridBefore.z]?.[pGridBefore.x] ?? '.';
    this.currentTerrain = cell === '#' ? '.' : cell;
    const terrainMult = TERRAIN_INFO[this.currentTerrain].speedMultiplier;

    const baseSpeed = 4.65;
    const sprintMult = this.isSprinting ? 1.45 : 1.0;
    const speed = baseSpeed * terrainMult * sprintMult;

    if (manualInput) {
      const len = Math.hypot(inputForward, inputRight);
      const nf = inputForward / len;
      const nr = inputRight / len;

      // Forward vector from camera look on XZ plane
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const moveX = (fwdX * nf + rightX * nr) * speed * dt;
      const moveZ = (fwdZ * nf + rightZ * nr) * speed * dt;

      // Slide cleanly along walls per axis
      if (this.canStandAt(this.playerX + moveX, this.playerZ)) {
        this.playerX += moveX;
      }
      if (this.canStandAt(this.playerX, this.playerZ + moveZ)) {
        this.playerZ += moveZ;
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);

      this.walkAnimPhase += dt * speed * 2.4;
      this.sound.playFootstep(this.currentTerrain, this.isSprinting);
    } else if (hasAutoMove) {
      const targetNode = this.autoMovePath[this.autoMoveIndex];
      const targetWorld = gridToLocal(targetNode.x, targetNode.z, this.activeMaze);
      const dx = targetWorld.lx - this.playerX;
      const dz = targetWorld.lz - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        this.autoMoveIndex++;
        if (this.autoMoveIndex >= this.autoMovePath.length) {
          this.autoMovePath = [];
          if (this.waypointMesh) this.waypointMesh.visible = false;
        }
      } else {
        const step = Math.min(dist, speed * dt);
        const mx = (dx / dist) * step;
        const mz = (dz / dist) * step;
        if (this.canStandAt(this.playerX + mx, this.playerZ)) this.playerX += mx;
        if (this.canStandAt(this.playerX, this.playerZ + mz)) this.playerZ += mz;
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 12);
        this.walkAnimPhase += dt * speed * 2.4;
        this.sound.playFootstep(this.currentTerrain, this.isSprinting);
      }
    } else {
      this.walkAnimPhase += dt * 1.4;
    }

    if (this.waypointMesh && this.waypointMesh.visible) {
      const pulse = 0.88 + Math.sin(this.clockElapsed * 6) * 0.14;
      this.waypointMesh.scale.set(pulse, pulse, 1);
    }

    // Apply explorer transform & limb animation
    this.explorer.group.position.set(this.playerX, 0, this.playerZ);
    this.explorer.group.rotation.y = this.playerYaw;
    const swing = moving ? Math.sin(this.walkAnimPhase) * 0.58 : 0;
    this.explorer.leftLeg.rotation.x = swing;
    this.explorer.rightLeg.rotation.x = -swing;
    this.explorer.leftArm.rotation.x = -swing * 0.7;
    this.explorer.cape.rotation.x = 0.14 + (moving ? Math.abs(Math.sin(this.walkAnimPhase)) * 0.28 : 0.05);
    this.explorer.bodyGroup.position.y = moving ? Math.abs(Math.cos(this.walkAnimPhase)) * 0.06 : Math.sin(this.clockElapsed * 2.4) * 0.015;

    // Lantern follows player softly
    this.playerLanternLight.position.set(
      this.playerX + Math.sin(this.playerYaw) * 0.3,
      1.2 + Math.sin(this.clockElapsed * 9) * 0.03,
      this.playerZ + Math.cos(this.playerYaw) * 0.3,
    );
    this.playerLanternLight.intensity = 4.6 + Math.sin(this.clockElapsed * 11.3) * 0.35;

    // 2. Crystal collection checks & bobbing animations
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.collected) {
        if (c.collectTimer < 1) {
          c.collectTimer = Math.min(1, c.collectTimer + dt * 3.2);
          c.gemGroup.position.y = 0.58 + c.collectTimer * 1.4;
          c.gemGroup.scale.setScalar(Math.max(0.01, 1 - c.collectTimer));
          c.gemGroup.rotation.y += dt * 10;
          if (c.collectTimer >= 1) c.gemGroup.visible = false;
        }
        continue;
      }

      c.gemGroup.position.y = 0.58 + Math.sin(this.clockElapsed * 2.6 + i) * 0.11;
      c.gemGroup.rotation.y += dt * 1.2;
      c.orbitGroup.rotation.y -= dt * 2.6;

      const dist = Math.hypot(this.playerX - c.group.position.x, this.playerZ - c.group.position.z);
      if (dist < CRYSTAL_PICKUP_DIST) {
        c.collected = true;
        this.crystalsCollected++;
        this.sound.playCrystalCollect();
        this.spawnCrystalBurst(c.group.position.x, 0.72, c.group.position.z);

        if (this.crystalsCollected >= this.crystals.length && !this.exitUnlocked) {
          this.exitUnlocked = true;
          this.exitPortal.setUnlocked(true);
          this.sound.playExitUnlocked();
        }
        this.emitAdventureSnapshot(true);
      }
    }

    // 3. Recompute ghost paths when player steps into a new grid tile
    const pGridAfter = localToGrid(this.playerX, this.playerZ, this.activeMaze);
    if (pGridAfter.x !== pGridBefore.x || pGridAfter.z !== pGridBefore.z) {
      this.recomputeAllGhostPaths();
    }

    // 4. Advance the 3 intelligent ghosts along their genuine paths
    const diffCfg = DIFFICULTY_CONFIGS[this.activeMaze.difficulty];
    let closestDist = Infinity;

    for (let i = 0; i < this.ghosts.length; i++) {
      const ghost = this.ghosts[i];
      const gGrid = localToGrid(ghost.x, ghost.z, this.activeMaze);
      const gTerrain = this.activeMaze.cells[gGrid.z]?.[gGrid.x] ?? '.';
      const gSpeedMult = TERRAIN_INFO[gTerrain === '#' ? '.' : gTerrain].speedMultiplier;
      // Subtle personality speed tuning while preserving algorithm dominance
      const personalityFactor = ghost.id === 'bfs' ? 0.98 : ghost.id === 'dijkstra' ? 1.0 : 1.04;
      const gSpeed = diffCfg.ghostSpeedBase * personalityFactor * gSpeedMult;

      if (ghost.pathIndex < ghost.path.length) {
        const node = ghost.path[ghost.pathIndex];
        const target = gridToLocal(node.x, node.z, this.activeMaze);
        const dx = target.lx - ghost.x;
        const dz = target.lz - ghost.z;
        const distToNode = Math.hypot(dx, dz);

        if (distToNode < 0.08) {
          ghost.pathIndex++;
        } else {
          const step = Math.min(distToNode, gSpeed * dt);
          ghost.x += (dx / distToNode) * step;
          ghost.z += (dz / distToNode) * step;
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - ghost.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ghost.yaw += diff * Math.min(1, dt * 8);
        }
      } else {
        ghost.lastPlayerTileKey = '';
        this.recomputeAllGhostPaths();
      }

      ghost.rig.group.position.set(ghost.x, 0, ghost.z);
      ghost.rig.group.rotation.y = ghost.yaw;
      ghost.rig.floatGroup.position.y = Math.sin(this.clockElapsed * 3.1 + i * 2.1) * 0.12;
      ghost.rig.accentGroup.rotation.y += dt * (ghost.id === 'astar' ? 2.4 : 1.1);

      const distToPlayer = Math.hypot(this.playerX - ghost.x, this.playerZ - ghost.z);
      if (distToPlayer < closestDist) closestDist = distToPlayer;

      if (distToPlayer < CATCH_DISTANCE) {
        this.adventurePhase = 'defeat';
        this.caughtBy = ghost.id;
        this.sound.playDefeat();
        this.sound.updateGhostProximity(null);
        this.emitAdventureSnapshot(true);
        return;
      }
    }

    this.sound.updateGhostProximity(closestDist);

    // 5. Exit check
    if (this.exitUnlocked) {
      const ep = gridToLocal(this.activeMaze.exit.x, this.activeMaze.exit.z, this.activeMaze);
      if (Math.hypot(this.playerX - ep.lx, this.playerZ - ep.lz) < 0.72) {
        this.adventurePhase = 'victory';
        this.sound.playVictory();
        this.sound.updateGhostProximity(null);
        this.emitAdventureSnapshot(true);
        return;
      }
    }

    // 6. Camera follow with smooth exponential damping + sprint FOV feel
    this.updateCameraAdventure(dt);

    // Subtle exit beacon pulse when unlocked
    if (this.exitUnlocked) {
      this.exitPortal.portalMat.emissiveIntensity = 1.45 + Math.sin(this.clockElapsed * 4.5) * 0.35;
    }

    // Throttled UI snapshot updates (~12 Hz)
    if (this.clockElapsed - this.lastUiEmit > 0.085) {
      this.emitAdventureSnapshot(false);
    }
  }

  private updateCameraAdventure(dt: number): void {
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const desiredX = this.playerX + Math.sin(this.camYaw) * horiz;
    const desiredY = Math.sin(this.camPitch) * this.camDist + 1.4;
    const desiredZ = this.playerZ + Math.cos(this.camYaw) * horiz;

    this.camTargetPos.set(desiredX, desiredY, desiredZ);
    const lambda = this.isSoftwareGl ? 18 : 8.5;
    this.camSmoothPos.x = THREE.MathUtils.damp(this.camSmoothPos.x, this.camTargetPos.x, lambda, dt);
    this.camSmoothPos.y = THREE.MathUtils.damp(this.camSmoothPos.y, this.camTargetPos.y, lambda, dt);
    this.camSmoothPos.z = THREE.MathUtils.damp(this.camSmoothPos.z, this.camTargetPos.z, lambda, dt);

    this.camSmoothLook.x = THREE.MathUtils.damp(this.camSmoothLook.x, this.playerX, 10, dt);
    this.camSmoothLook.y = THREE.MathUtils.damp(this.camSmoothLook.y, 0.78, 10, dt);
    this.camSmoothLook.z = THREE.MathUtils.damp(this.camSmoothLook.z, this.playerZ, 10, dt);

    this.camera.position.copy(this.camSmoothPos);
    this.camera.lookAt(this.camSmoothLook);

    const targetFov = this.isSprinting ? 60 : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateMenu(dt: number): void {
    this.animateEnvironment(dt);
    if (!this.dragging) {
      this.menuOrbitAngle += dt * 0.14;
    }
    const radius = this.activeMaze.width * 0.72 + 4.5;
    const cx = Math.cos(this.menuOrbitAngle) * Math.cos(this.menuPitch) * radius;
    const cy = Math.sin(this.menuPitch) * radius + 3.2;
    const cz = Math.sin(this.menuOrbitAngle) * Math.cos(this.menuPitch) * radius;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 0.4, 0);

    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      c.gemGroup.position.y = 0.58 + Math.sin(this.clockElapsed * 2.5 + i) * 0.12;
      c.gemGroup.rotation.y += dt * 1.1;
      c.orbitGroup.rotation.y -= dt * 2.4;
    }
    for (let i = 0; i < this.ghosts.length; i++) {
      this.ghosts[i].rig.floatGroup.position.y = Math.sin(this.clockElapsed * 2.8 + i * 2) * 0.14;
      this.ghosts[i].rig.accentGroup.rotation.y += dt * 1.6;
    }
  }

  private updateArena(dt: number): void {
    // Animate goal beacons
    for (const t of this.arenaTracks) {
      t.goalMarker.rotation.y += dt * 1.9;
      t.goalMarker.position.y = 0.52 + Math.sin(this.clockElapsed * 3) * 0.08;
    }

    if (this.arenaPhase === 'racing') {
      // Base rate scales reasonably with maze size so Small finishes in ~3s, Large in ~6s
      const nodesPerSec = (this.activeMaze.width <= 15 ? 42 : this.activeMaze.width <= 21 ? 68 : 98) * this.arenaPlaybackSpeed;
      this.arenaPlaybackTime += dt;
      const targetIndex = Math.floor(this.arenaPlaybackTime * nodesPerSec);

      let allFinished = true;
      for (const track of this.arenaTracks) {
        const totalExp = track.result.exploredOrder.length;
        const nextCount = Math.min(totalExp, targetIndex);
        if (nextCount > track.exploredRevealed) {
          for (let i = track.exploredRevealed; i < nextCount; i++) {
            const node = track.result.exploredOrder[i];
            const p = gridToLocal(node.x, node.z, this.activeMaze);
            _dummy.position.set(p.lx, 0.055, p.lz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            track.exploredMesh.setMatrixAt(i, _dummy.matrix);
          }
          track.exploredRevealed = nextCount;
          track.exploredMesh.count = nextCount;
          track.exploredMesh.instanceMatrix.needsUpdate = true;
        }

        if (track.exploredRevealed < totalExp) {
          allFinished = false;
        } else {
          // Reveal final path progressively once exploration completes
          const pathLen = track.result.path.length;
          const extra = Math.floor((targetIndex - totalExp) * 0.85) + 1;
          const nextPath = Math.min(pathLen, Math.max(0, extra));
          if (nextPath > track.pathCountVisible) {
            for (let i = track.pathCountVisible; i < nextPath; i++) {
              const node = track.result.path[i];
              const p = gridToLocal(node.x, node.z, this.activeMaze);
              _dummy.position.set(p.lx, 0.16, p.lz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              track.pathMesh.setMatrixAt(i, _dummy.matrix);
            }
            track.pathCountVisible = nextPath;
            track.pathMesh.count = nextPath;
            track.pathMesh.instanceMatrix.needsUpdate = true;
          }
          if (track.pathCountVisible < pathLen) {
            allFinished = false;
          }
        }
      }

      if (allFinished && this.arenaTracks.length > 0) {
        this.arenaPhase = 'finished';
        this.sound.playRaceSignal(true);
        this.emitArenaSnapshot();
      } else if (this.clockElapsed - this.lastUiEmit > 0.08) {
        this.emitArenaSnapshot();
      }
    }

    // Smooth camera orbit for inspecting the 3 side-by-side arenas
    const horiz = Math.cos(this.arenaCamPitch) * this.arenaCamDist;
    const dx = Math.sin(this.arenaCamYaw) * horiz;
    const dy = Math.sin(this.arenaCamPitch) * this.arenaCamDist + 2;
    const dz = Math.cos(this.arenaCamYaw) * horiz;

    this.camSmoothPos.x = THREE.MathUtils.damp(this.camSmoothPos.x, dx, 9, dt);
    this.camSmoothPos.y = THREE.MathUtils.damp(this.camSmoothPos.y, dy, 9, dt);
    this.camSmoothPos.z = THREE.MathUtils.damp(this.camSmoothPos.z, dz, 9, dt);
    this.camera.position.copy(this.camSmoothPos);
    this.camera.lookAt(0, 0, 0.5);

    this.emitArenaHeaders();
  }

  private updateBuilder(dt: number): void {
    this.builder.update(dt);

    const lookY = 4.2;
    const horiz = Math.cos(this.builderCamPitch) * this.builderCamDist;
    const dx = Math.sin(this.builderCamYaw) * horiz;
    const dy = lookY + Math.sin(this.builderCamPitch) * this.builderCamDist;
    const dz = Math.cos(this.builderCamYaw) * horiz;

    this.camSmoothPos.x = THREE.MathUtils.damp(this.camSmoothPos.x, dx, 9, dt);
    this.camSmoothPos.y = THREE.MathUtils.damp(this.camSmoothPos.y, dy, 9, dt);
    this.camSmoothPos.z = THREE.MathUtils.damp(this.camSmoothPos.z, dz, 9, dt);
    this.camera.position.copy(this.camSmoothPos);
    this.camera.lookAt(0, lookY, 0);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.callbacks.onBuilderHeaders(this.builder.getHeaderPositions(this.camera, w, h));
  }

  private animateEnvironment(dt: number): void {
    // Flickering wall torch flames
    if (this.builtAdventureMaze) {
      const flames = this.builtAdventureMaze.torchFlames;
      for (let i = 0; i < flames.length; i++) {
        const s = 0.85 + Math.sin(this.clockElapsed * 12 + i * 1.7) * 0.16;
        flames[i].scale.set(s, 0.9 + Math.cos(this.clockElapsed * 15 + i) * 0.2, s);
      }
      if (this.builtAdventureMaze.waterBaseMat && this.builtAdventureMaze.waterBaseMat.map) {
        this.builtAdventureMaze.waterBaseMat.map.offset.x += dt * 0.04;
        this.builtAdventureMaze.waterBaseMat.map.offset.y += dt * 0.025;
      }
    }

    // Gently float ambient fireflies
    const pos = this.ambientParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + Math.sin(this.clockElapsed * 0.8 + i) * dt * 0.22;
      if (y > 6) y = 0.6;
      if (y < 0.4) y = 5.4;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // Update crystal burst particles
    const bPos = this.burstPoints.geometry.attributes.position as THREE.BufferAttribute;
    const bCol = this.burstPoints.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = this.burstPool.length - 1; i >= 0; i--) {
      const p = this.burstPool[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.burstPool.splice(i, 1);
        continue;
      }
      p.vy -= dt * 5.2;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.burstPool[i];
      if (p) {
        const fade = 1 - p.life / p.maxLife;
        bPos.setXYZ(i, p.x, p.y, p.z);
        _color.copy(p.color).multiplyScalar(fade);
        bCol.setXYZ(i, _color.r, _color.g, _color.b);
      } else {
        bPos.setXYZ(i, 0, -50, 0);
        bCol.setXYZ(i, 0, 0, 0);
      }
    }
    bPos.needsUpdate = true;
    bCol.needsUpdate = true;
  }

  private emitAdventureSnapshot(force: boolean): void {
    if (!force && this.clockElapsed - this.lastUiEmit < 0.08) return;
    this.lastUiEmit = this.clockElapsed;

    const pGrid = localToGrid(this.playerX, this.playerZ, this.activeMaze);
    const ghostStatuses = this.ghosts.map((g) => {
      const dist = Math.hypot(this.playerX - g.x, this.playerZ - g.z);
      const gg = localToGrid(g.x, g.z, this.activeMaze);
      return {
        id: g.id,
        name: ALGORITHM_META[g.id].name,
        ghostTitle: ALGORITHM_META[g.id].ghostTitle,
        color: ALGORITHM_META[g.id].color,
        x: gg.x,
        z: gg.z,
        distance: dist,
        pathSteps: Math.max(0, g.path.length - g.pathIndex),
        pathCost: g.pathCost,
      };
    });

    const closest = ghostStatuses.reduce((m, g) => Math.min(m, g.distance), Infinity);

    this.callbacks.onAdventureUpdate({
      phase: this.adventurePhase,
      seed: this.activeMaze.seed,
      difficulty: this.activeMaze.difficulty,
      elapsedSeconds: this.elapsedAdventure,
      crystalsCollected: this.crystalsCollected,
      crystalsTotal: this.crystals.length,
      exitUnlocked: this.exitUnlocked,
      currentTerrain: this.currentTerrain,
      stamina: this.playerStamina,
      isSprinting: this.isSprinting,
      closestGhostDistance: closest,
      caughtBy: this.caughtBy,
      showGhostPaths: this.settings.showGhostPaths,
      playerPos: pGrid,
      playerYaw: this.playerYaw,
      crystalsRemaining: this.activeMaze.crystals.filter((_, idx) => !this.crystals[idx]?.collected),
      exitPos: this.activeMaze.exit,
      ghosts: ghostStatuses,
      maze: this.activeMaze,
    });
  }

  private emitArenaSnapshot(): void {
    this.lastUiEmit = this.clockElapsed;
    if (!this.arenaResults || this.arenaTracks.length === 0) return;
    const byId = (id: AlgorithmId) => {
      const track = this.arenaTracks.find((t) => t.id === id)!;
      const r = track.result;
      return {
        id,
        name: ALGORITHM_META[id].name,
        color: ALGORITHM_META[id].color,
        exploredCount: track.exploredRevealed,
        totalExplored: r.exploredOrder.length,
        pathLength: r.pathLength,
        totalCost: r.totalCost,
        executionTimeMs: r.executionTimeMs,
        isOptimal: r.isOptimal,
        found: r.found,
        finishedPlayback:
          track.exploredRevealed >= r.exploredOrder.length &&
          track.pathCountVisible >= r.path.length,
      };
    };

    this.callbacks.onArenaUpdate({
      phase: this.arenaPhase,
      seed: this.activeMaze.seed,
      difficulty: this.activeMaze.difficulty,
      aStarWeight: this.arenaAStarWeight,
      playbackSpeed: this.arenaPlaybackSpeed,
      elapsedPlaybackSec: this.arenaPlaybackTime,
      activeTool: this.arenaTool,
      competitors: {
        bfs: byId('bfs'),
        dijkstra: byId('dijkstra'),
        astar: byId('astar'),
      },
      fastestAlgorithm: this.arenaFastest,
      fewestNodesAlgorithm: this.arenaFewest,
      optimalAlgorithms: this.arenaOptimals,
      maze: this.activeMaze,
      optimalCost: this.arenaResults.dijkstra.totalCost,
      stepsSavedByCost: this.arenaStepsDiff,
    });
  }

  private emitArenaHeaders(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const positions = {} as Record<AlgorithmId, ArenaHeaderPos>;
    for (const track of this.arenaTracks) {
      _projVec.copy(track.anchorWorld).project(this.camera);
      positions[track.id] = {
        id: track.id,
        x: (_projVec.x * 0.5 + 0.5) * w,
        y: (-_projVec.y * 0.5 + 0.5) * h,
        visible: _projVec.z < 1 && _projVec.z > -1,
      };
    }
    this.callbacks.onArenaHeaders(positions);
  }

  // ================= Loop & Events =================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clockElapsed += dt;

    if (this.mode === 'menu') this.updateMenu(dt);
    else if (this.mode === 'adventure') this.updateAdventure(dt);
    else if (this.mode === 'arena') this.updateArena(dt);
    else if (this.mode === 'builder') this.updateBuilder(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.key) this.keyLetters.add(e.key.toLowerCase());

    if (this.mode === 'adventure') {
      if (e.code === 'KeyG') {
        this.toggleGhostPaths();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.adventurePhase === 'playing') this.setAdventurePaused(true);
        else if (this.adventurePhase === 'paused') this.setAdventurePaused(false);
      } else if (e.code === 'KeyR') {
        this.resetAdventureCamera();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.key) this.keyLetters.delete(e.key.toLowerCase());
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.keyLetters.clear();
    this.virtualForward = 0;
    this.virtualRight = 0;
    this.virtualSprint = false;
    this.dragging = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    this.dragging = true;
    this.dragMoved = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.lastPaintedTileKey = '';

    if (this.mode === 'arena' && this.arenaTool !== 'orbit') {
      this.applyArenaEditAtPointer(e.clientX, e.clientY);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 6) {
      this.dragMoved = true;
    }

    if (this.mode === 'arena' && this.arenaTool !== 'orbit') {
      this.applyArenaEditAtPointer(e.clientX, e.clientY);
      return;
    }

    const sens = 0.0065 * this.settings.mouseSensitivity;
    if (this.mode === 'menu') {
      this.menuOrbitAngle -= dx * sens * 0.8;
      this.menuPitch = THREE.MathUtils.clamp(this.menuPitch + dy * sens * 0.6, 0.25, 1.15);
    } else if (this.mode === 'adventure') {
      this.camYaw -= dx * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.35, 1.38);
    } else if (this.mode === 'arena') {
      this.arenaCamYaw = THREE.MathUtils.clamp(this.arenaCamYaw - dx * sens * 0.7, -0.95, 0.95);
      this.arenaCamPitch = THREE.MathUtils.clamp(this.arenaCamPitch + dy * sens * 0.7, 0.42, 1.45);
    } else if (this.mode === 'builder') {
      this.builderCamYaw -= dx * sens * 0.8;
      this.builderCamPitch = THREE.MathUtils.clamp(this.builderCamPitch + dy * sens * 0.7, 0.08, 1.32);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.dragging && !this.dragMoved && this.mode === 'adventure') {
      this.handleAdventureClick(e.clientX, e.clientY);
    }
    this.dragging = false;
    this.lastPaintedTileKey = '';
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode === 'menu') return;
    e.preventDefault();
    const delta = e.deltaY * 0.015;
    if (this.mode === 'adventure') {
      this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 5.5, 24);
    } else if (this.mode === 'arena') {
      this.arenaCamDist = THREE.MathUtils.clamp(this.arenaCamDist + delta * 2.2, 18, 82);
    } else if (this.mode === 'builder') {
      this.builderCamDist = THREE.MathUtils.clamp(this.builderCamDist + delta * 2.0, 15, 62);
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const el = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.disposeAdventure();
    this.disposeArena();
    this.builder.dispose();
    this.trailGeo.dispose();
    this.exploredGeo.dispose();
    this.pathStepGeo.dispose();
    this.textures.dispose();
    this.sound.dispose();
    this.renderer.dispose();
  }
}
