# Haunted Realms: 3D Voxel Adventure & Algorithm Arena

Haunted Realms transforms the 2D haunted maze concept *Le Labyrinthe hanté* into a fully playable 3D voxel fantasy adventure and interactive algorithm competition. Built with Three.js and TypeScript, it pairs atmospheric exploration against three genuinely pathfinding ghosts with a side-by-side Algorithm Arena where BFS, Dijkstra, and A* race on identical procedurally generated mazes.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The four design choices below reflect your Phase 1 answers and override any conflicting defaults. No additional decisions block implementation unless you wish to adjust a preset before we build.

- **Camera Perspective (Confirmed)**: Third-person chase camera behind the explorer with smooth damping, mouse-drag orbit rotation, and scroll-wheel zoom (with a fallback overhead view when watching Algorithm Arena).
- **Visual Atmosphere (Confirmed)**: Moonlit indigo forest with warm amber torchlight, pairing deep twilight fog and cool moonlight shadows against glowing crystal shrines and warm wall lanterns.
- **World Size & Seed Control (Confirmed)**: Selectable difficulty presets — Small (`15×15`, 4 crystals), Medium (`21×21`, 6 crystals), and Large (`27×27`, 9 crystals) — paired with a custom seed input and instant random seed regeneration.
- **Additional Features (Confirmed)**: Synthesized Web Audio sound effects and haunted ambience (with mute/volume controls), a corner minimap showing terrain, crystals, ghosts, and exit status, and an optional ghost path visualization toggle in Survival Adventure.
- **Persistence Scope (Default)**: Single-player client-side state only, storing audio/visual preferences and last used seed in `localStorage` without requiring accounts or cloud setup.

---

## 1. Overview & Core Concept

- **What It Does**: Delivers two complete 3D modes built on one shared grid graph and pathfinding engine:
  1. **Survival Adventure**: Navigate a haunted voxel labyrinth to collect every magical crystal and unlock the exit archway while evading three pursuing ghosts powered by BFS (Red), Dijkstra (Orange), and A* (Purple).
  2. **Algorithm Arena**: Spectate three identical copies of a procedurally generated maze placed side by side as BFS, Dijkstra, and A* execute genuinely, animate their node exploration in exact processing order, reveal final paths, and compare real execution metrics.
- **Target Audience**: Players who enjoy atmospheric indie voxel adventures and learners or enthusiasts who want to *see and feel* how BFS, Dijkstra, and A* behave under weighted terrain costs.
- **Key Value**: Preserves the exact educational rules of *Le Labyrinthe hanté* — where normal ground (`.`, cost `1`), thick grass (`h`, cost `2`), mud (`b`, cost `5`), water (`~`, cost `10`), and walls (`#`, impassable) fundamentally alter optimal routes — while presenting them as a rich, tactile 3D game.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Main Menu (Live 3D Backdrop)**: Opens directly over a slowly orbiting, moonlit haunted voxel castle courtyard populated with swaying mist particles, glowing crystals, and flickering torches. Clean actions provide `Play Adventure`, `Algorithm Arena`, `Settings`, and `Instructions`, plus difficulty preset and optional seed controls.
2. **Survival Adventure Flow**:
   - Spawns the explorer in a safe starting alcove with 3 ghosts positioned across separate corners and glowing crystals placed on guaranteed-reachable tiles.
   - Smooth WASD / arrow-key movement relative to camera facing, `Shift` to sprint, mouse drag to orbit, scroll wheel to zoom, and terrain-dependent speed feedback (mud slows movement noticeably; water drags heavily).
   - Collecting a crystal triggers a rising chime, particle burst, shatter/spin-out animation, and updates both the HUD counter and minimap. Once all crystals are gathered, the sealed exit archway ignites with warm gold-teal runes.
   - Press `G` (or use the HUD toggle) to reveal each ghost's live calculated path ribbon (Red, Orange, Purple) on the ground, illustrating in real time how BFS cuts straight through water while Dijkstra and A* skirt around costly tiles.
   - Pause (`Esc` / `P` / button) opens Resume, Restart (same or new seed), Settings, and Main Menu. Victory or defeat opens a clean Results Screen with elapsed time, crystals collected, seed replay, and New World actions.
3. **Algorithm Arena Flow**:
   - Displays three identical voxel mazes arranged side by side with crisp floor elevation and floating semantic DOM headers identifying **BFS (Red)**, **Dijkstra (Orange)**, and **A\* (Purple)**.
   - Users can generate a **New Maze**, enter a custom **Seed**, choose difficulty size, adjust **Playback Speed**, and toggle **A\* Heuristic Weight (`1` vs `3`)** to observe how weighted A* trades optimality for faster exploration.
   - Clicking `Start Race` runs all three real algorithms immediately using `performance.now()` timing (completely decoupled from visual playback speed), then animates explored voxel tiles in their exact processing order and traces each algorithm's final path ribbon.
   - Live and final statistics display execution time (`ms`), explored nodes, path length (steps), total path cost, and optimality status. A winner summary highlights the fastest execution while explicitly explaining how execution time, explored node count, and path optimality measure different facets of algorithm performance. Users can `Replay`, swap `A* Weight`, or generate a `New Maze`.

### Visual Identity & Theme

- **Aesthetic Direction**: Atmospheric dark-fantasy voxel diorama inspired by haunted forest ruins — sculpted, grounded, and moody without cartoon flatness or harsh neon clutter.
- **Color Palette & Mood** *(Moonlit Indigo & Warm Torchlight)*:
  - *60% Dominant Atmosphere*: Deep indigo night sky and matching exponential horizon fog (`#0f162a` to `#162038`), weathered slate-blue cobblestone maze walls, and surrounding forest cliff perimeter extending beyond the maze so nothing floats in a void.
  - *30% Structural Surfaces*: Procedural pixelated voxel textures for normal moss-ground (`.`, muted forest green), dense tall-grass variation (`h`, richer teal-sage with subtle tufted grass blades), dark wet mud (`b`, glossy low-roughness umber puddles), deep translucent water (`~`, reflective cyan-indigo with gentle surface shimmer), and dark solid UI panels (`rgba(15, 22, 42, 0.88)` with subtle `1px` hairlines — avoiding `backdrop-filter` over WebGL to preserve smooth frame pacing).
  - *10% High-Intent Accents*: Warm torch amber (`#f59e0b`) for primary buttons, flickering wall sconces, and unlocked exit portal; luminous crystal cyan-violet (`#38bdf8` / `#c084fc`) for collectibles; unmistakable algorithm/ghost identities — **BFS Red** (`#ef4444`), **Dijkstra Orange** (`#f97316`), and **A\* Purple** (`#a855f7`).
- **Typography & Hierarchy**:
  - Display headings & title mark: `Cinzel` (semi-bold fantasy serif, balanced wrapping, subtle optical tracking on dark surfaces).
  - Body prose & HUD controls: `Manrope` (clean, legible humanist sans at regular/semibold weights).
  - Metrics, timers, seed codes & Arena stats: `JetBrains Mono` with `tabular-nums` so numbers align crisply during live races.
- **UI Restraint & Viewport Clarity**:
  - Zero pill badge enclosures for metadata (use quiet inline separators like `·` and `/`), zero pulsating dots, and single-line `whitespace-nowrap` controls.
  - Center 3D viewport stays completely unobstructed. Adventure HUD keeps crystal progress, timer, world seed/size, and ghost proximity readouts compact along the top edge, the corner minimap in the bottom-right, and pause/path-toggle/audio controls in a slim collapsible bottom strip.
  - Algorithm Arena consolidates race controls (`Start Race`, `Replay`, `New Maze`, `Seed`, `A* Weight`, `Playback Speed`) into a single collapsible bottom dock, with clean non-intrusive stat strips positioned neatly above each arena.

### Interactive Feedback & Motion

- **Procedural Audio (Web Audio API)**: Subtle wind-and-low-drone haunted ambience, soft footstep taps pitched differently per terrain (crisp stone, rustling grass, squelching mud, splashing water), crystalline harmonic arpeggios on pickup, distant ghostly hum scaled by closest ghost distance, exit unlock fanfare, and race completion chimes. Unlocked safely on first user gesture with master volume and mute toggle.
- **3D Juice & Feedback**: Soft radial contact shadows beneath actors, gently bobbing/rotating multi-part crystals with orbital shard particles, flickering point-light glow on nearby torches, subtle camera FOV widen when sprinting, brief screen-edge vignette warning when a ghost closes within 4 tiles, and shatter particle bursts upon crystal pickup.
- **Motion Hygiene**: Smooth exponential damping (`THREE.MathUtils.damp`) on camera follow, orbit, character turn, and Arena camera presets; UI transitions settle within `200ms` using `transform`/`opacity` only.

---

## 3. Key Product Decisions & Trade-Offs

- **Shared Weighted Graph & Genuine Algorithms**:
  - *Chosen Approach*: One pure TypeScript graph engine consumed identically by both ghost AI and Algorithm Arena. BFS uses a FIFO queue (ignoring movement costs to minimize step count), Dijkstra uses a binary min-heap priority queue (minimizing cumulative entered-tile cost), and A* uses a binary min-heap priority queue with Manhattan heuristic multiplied by configurable weight (`w = 1` optimal, `w = 3` greedy-weighted). Every run records `exploredOrder`, `path`, `totalCost`, `pathLength`, `executionTimeMs` (via `performance.now()`), and `isOptimal` (verified against Dijkstra's true minimum cost).
  - *Why*: Guarantees educational integrity — BFS genuinely crosses mud and water when fewer steps exist, while Dijkstra and A* detour around costly tiles, and no statistic or winner is ever faked.
  - *Alternatives Considered*: Simulated chase heuristics or fake timer animations — rejected because they contradict the core objective.
- **Seed-Based Connected Maze Generation with Terrain Weighting**:
  - *Chosen Approach*: Mulberry32 deterministic PRNG feeds a randomized recursive-backtracker maze generator, followed by controlled loop-carving (so multiple competing paths exist — crucial for making BFS vs. Dijkstra vs. A* diverge meaningfully!), organic terrain-patch painting (`h`, `b`, `~`), entity spacing rules, and a final BFS reachability verification pass that repairs any rare edge issue and guarantees every crystal and the exit are reachable from spawn.
  - *Why*: Pure perfect mazes have only one path between any two points, which makes BFS, Dijkstra, and A* return the exact same route. Strategic loop-carving creates short-but-costly shortcuts (mud/water) alongside longer-but-fast dry detours, making both Survival strategy and Arena races deeply interesting.
- **Performance Architecture via Instancing & Procedural Composite Models**:
  - *Chosen Approach*: Repeated terrain blocks, wall stones, tufted grass, surrounding haunted forest pine trees, rock outcrops, and Arena exploration tiles render via `THREE.InstancedMesh` with subtle per-instance tint/scale variation (`±15%`). Hero actors (explorer, 3 distinct ghost personalities, crystals, wall torches, and exit portal archway) are sculpted as grounded 3–12 part `THREE.Group` models with bottom-center pivots and varied PBR roughness/metalness. Procedural pixel-art canvas textures use `SRGBColorSpace` and `anisotropy`.
  - *Why*: Keeps draw calls low even on three simultaneous `27×27` mazes in Algorithm Arena while looking far richer than bare primitive cubes.
- **Software WebGL & Zero-404 Safety**:
  - *Chosen Approach*: Detect software WebGL (`isSoftwareGl`) via the WebGL renderer string solely to calibrate pixel ratio, shadow map toggle, and `afterDraw` frame pacing while keeping 100% identical scene objects and layout. Generate all textures, `RoomEnvironment` PMREM reflections, geometries, and Web Audio SFX in code with zero external file requests.
  - *Why*: Eliminates 404 assets and keeps both hardware GPUs and software-rendered browsers responsive and visually consistent.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────┐
│                           React UI & State                             │
│  Main Menu · Adventure HUD · Arena HUD · Pause · Results · Settings    │
│  Instructions · Corner Minimap (2D Canvas) · Local Preferences Store   │
└───────────────────────────────┬────────────────────────────────────────┘
                                │ commands / throttled snapshots (refs)
┌───────────────────────────────▼────────────────────────────────────────┐
│                       Game & Scene Orchestrator                        │
│  WebGLRenderer (r160+, ACES, RoomEnvironment, isSoftwareGl guard)      │
│  Isolated Canvas Mount · rAF / afterDraw Loop · Audio Synth Manager    │
│  ┌───────────────────────────────┬──────────────────────────────────┐  │
│  │    Survival Adventure Mode    │      Algorithm Arena Mode        │  │
│  │  • Player Controller & Sprint │  • 3 Side-by-Side Maze Arenas    │  │
│  │  • Orbit/Zoom Chase Camera    │  • Synced Execution Runner       │  │
│  │  • Crystal Collector & Exit   │  • Decoupled Replay Animator     │  │
│  │  • 3 Intelligent Ghost AIs    │  • Real Metrics & Optimality     │  │
│  │  • Live Path Ribbon Toggle    │  • A* Weight Switch (1 vs 3)     │  │
│  └───────────────┬───────────────┴────────────────┬─────────────────┘  │
└──────────────────┼────────────────────────────────┼────────────────────┘
                   ▼                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Core World & Algorithm Engine                        │
│  • Seeded PRNG (Mulberry32) & Connected Loop-Maze Generator            │
│  • Terrain Cost Table ('.':1  'h':2  'b':5  '~':10  '#':wall)          │
│  • Shared Grid Graph & Collision Resolver (circle-vs-voxel-AABB)       │
│  • Binary Min-Heap Priority Queue & FIFO Queue                         │
│  • Genuine BFS · Dijkstra · A* (Manhattan, configurable weight 1 / 3)  │
└───────────────────────────────┬────────────────────────────────────────┘
                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 Procedural 3D Asset & Material Factory                 │
│  • Pixel-Voxel CanvasTextures (SRGBColorSpace, anisotropy)             │
│  • Instanced Terrain, Walls, Water, Mud, Perimeter Forest & Cliffs     │
│  • Composite 3–12 Part Models (Explorer, 3 Ghosts, Crystals, Portal)   │
│  • Flickering Torch Sconces, Dust/Firefly & Crystal Pickup Particles   │
└────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Maze Grid & Seed Data**:
  - `seed` (string), `difficulty` (`small | medium | large`), `width`, `height`, `cells` (matrix of `'.' | 'h' | 'b' | '~' | '#'`), `spawn`, `exit`, `crystals[]`, `ghostSpawns[3]`, `guaranteedPathCost`.
- **Algorithm Result**:
  - `algorithm` (`bfs | dijkstra | astar`), `weight` (`1 | 3` for A*), `path` (`GridCoord[]`), `exploredOrder` (`GridCoord[]`), `totalCost` (entered-tile sum), `pathLength` (step count), `executionTimeMs`, `isOptimal` (true when `totalCost === dijkstraCost`), `found`.
- **Survival Session State**:
  - Player world position, facing yaw, velocity, current terrain & speed modifier, sprint stamina; crystal collected flags; exit unlock flag; elapsed time; per-ghost position, facing, active path, tile progress, and distance to player; `showGhostPaths` boolean; game status (`menu | playing | paused | victory | defeat`).
- **Arena Session State**:
  - Three independent `AlgorithmResult` snapshots generated from the shared maze; playback progress index (`0..maxExplored`), `playbackSpeed` multiplier, `phase` (`ready | racing | finished`), `aStarWeight` (`1 | 3`), winner summary comparing fastest execution time vs. fewest explored nodes vs. lowest cost.
- **Persistent Settings (`localStorage`)**:
  - `soundEnabled`, `volume`, `defaultDifficulty`, `lastSeed`, `showGhostPaths`, `mouseSensitivity`.

### Interactive Component & State Mapping

- **Main Menu**: `Play Adventure` transitions directly to Survival with the selected preset & seed; `Algorithm Arena` switches immediately to the 3-maze side-by-side scene; `Settings` opens audio/sensitivity/controls panel; `Instructions` displays a crisp terrain-cost & algorithm guide.
- **Survival HUD**: Displays crystals collected (`x / N`), elapsed timer, exit status (`Locked` / `Unlocked`), closest ghost distance warning, compact world seed readout, minimap toggle/overlay, `Ghost Paths` toggle, `Audio` mute, and `Pause`. Updates are pushed from the 3D engine at a gentle throttled cadence so React never stalls the render loop.
- **Algorithm Arena HUD**: Top/arena-anchored semantic labels display each algorithm's live explored count, execution time (`ms`), path steps, path cost, and optimality state. Bottom dock hosts `Start Race` / `Pause`, `Replay`, `New Maze`, `Seed` input + apply, `Difficulty` selector, `A* Weight` (`1` vs `3`), and `Playback Speed` slider, with a clean collapse toggle for unobstructed inspection.
- **Pause & Results Overlays**: `Resume`, `Restart (Same Seed)`, `New World`, `Settings`, and `Main Menu` all wire directly to engine reset/transition methods that cleanly dispose dynamic maze geometry before building the next seed.
- **Error & Recovery Safety**: Custom empty/invalid seed strings gracefully hash to deterministic valid seeds; WebGL context loss/restoration listeners pause and notify cleanly without crashing; an unreachable-cell guard ensures every maze generation call always yields a solvable world.
