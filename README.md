# 🎮 Trail Rush

### Explore. Survive. Outsmart the Maze.

Trail Rush is an immersive 3D voxel-based maze adventure that combines survival gameplay, procedural world generation, and interactive pathfinding algorithm visualizations.

Explore mysterious haunted labyrinths, collect magical crystals, avoid intelligent pursuing ghosts, and discover how different pathfinding algorithms solve the same maze.

Built with React, TypeScript, and Three.js, Trail Rush transforms a classic maze concept into an interactive 3D gaming and learning experience.

---

## ✨ Features

### 🏰 Survival Adventure
- Explore procedurally generated 3D voxel mazes.
- Collect magical crystals to unlock the final exit.
- Avoid three intelligent ghosts using different pathfinding algorithms.
- Navigate different terrain types with different movement costs.
- Track your progress using an interactive minimap.
- Discover new worlds with customizable maze seeds and difficulty levels.

### 🧠 Algorithm Arena
Watch three pathfinding algorithms compete simultaneously on identical mazes:

- **BFS (Breadth-First Search):** Explores the maze using breadth-first traversal.
- **Dijkstra:** Finds the lowest-cost path using weighted terrain.
- **A\* (A-Star):** Uses a heuristic to guide the search toward the destination.

Compare their performance through:
- Execution time.
- Number of explored nodes.
- Path length.
- Total path cost.
- Path optimality.

### 🧩 Procedural Maze Generation
- Randomized maze generation.
- Deterministic worlds using custom seeds.
- Multiple maze sizes and difficulty levels.
- Different terrain types, including grass, mud, water, and walls.
- Guaranteed reachability of important objectives.

### 🎨 Immersive 3D Experience
- Atmospheric haunted forest environment.
- Third-person camera with smooth movement.
- Procedural voxel models and textures.
- Dynamic lighting and visual effects.
- Synthesized sound effects and ambient audio.
- Interactive HUD and minimap.

### ⚙️ Customization
- Three difficulty presets: Small, Medium, and Large.
- Custom world seeds.
- Adjustable algorithm playback speed.
- Configurable A* heuristic weight.
- Sound and visual settings.
- Local settings persistence.

---

## 🛠️ Technologies

| Technology | Purpose |
|---|---|
| React 19 | User interface |
| TypeScript | Application logic and type safety |
| Three.js | 3D rendering and game engine |
| Vite | Development and build tooling |
| Tailwind CSS | Interface styling |
| Web Audio API | Sound effects and ambient audio |
| WebGL | Real-time 3D graphics |

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- npm

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/trail-rush.git
```

**2. Navigate to the project directory**

```bash
cd trail-rush
```

**3. Install dependencies**

```bash
npm install
```

**4. Start the development server**

```bash
npm run dev
```

**5. Open the application**

Visit:

```text
http://localhost:3000
```

---

## 🎮 Game Modes

| Mode | Description |
|---|---|
| Survival Adventure | Explore the haunted maze, collect crystals, and escape the ghosts. |
| Algorithm Arena | Compare BFS, Dijkstra, and A* in real-time. |
| Builder Mode | Explore the voxel construction challenge and compare algorithm-generated solutions. |

---

## 🗺️ Terrain System

The maze contains different terrain types, each with its own traversal cost.

| Terrain | Symbol | Movement Cost |
|---|---|---:|
| Normal Ground | `.` | 1 |
| Thick Grass | `h` | 2 |
| Mud | `b` | 5 |
| Water | `~` | 10 |
| Wall | `#` | Impassable |

These different costs create interesting situations where the shortest path is not necessarily the cheapest path.

---

## 🧠 Educational Purpose

Trail Rush is also designed as an interactive way to understand fundamental computer science concepts.

Instead of simply reading about pathfinding algorithms, players can observe how they explore a maze, compare their decisions, and understand the differences between shortest-path and lowest-cost solutions.

---

## 📸 Screenshots

Add screenshots or GIF demonstrations of your game here.

```markdown
![Main Menu](screenshots/main-menu.png)
![Survival Mode](screenshots/survival-mode.png)
![Algorithm Arena](screenshots/algorithm-arena.png)
![Builder Mode](screenshots/builder-mode.png)
```

---

## 📂 Project Structure

```text
trail-rush/
│
├── src/
│   ├── components/
│   │   ├── MainMenu.tsx
│   │   ├── AdventureHUD.tsx
│   │   ├── ArenaHUD.tsx
│   │   ├── BuilderHUD.tsx
│   │   ├── Minimap.tsx
│   │   └── Overlays.tsx
│   │
│   ├── game/
│   │   ├── engine.ts
│   │   ├── mazeGenerator.ts
│   │   ├── mazeBuilder.ts
│   │   ├── pathfinding.ts
│   │   ├── priorityQueue.ts
│   │   ├── models.ts
│   │   ├── audio.ts
│   │   ├── storage.ts
│   │   └── types.ts
│   │
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
│
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 🔮 Future Improvements

Potential future enhancements include:

- Multiplayer maze challenges.
- Online leaderboards.
- Additional maze environments and biomes.
- More pathfinding algorithms.
- Advanced maze-building tools.
- Player achievements and progression.
- Mobile gameplay optimization.

---

## 👨‍💻 Author

**YOUR NAME**

Developed as an interactive 3D game project combining game development, procedural generation, and computer science algorithms.

---

⭐ If you find this project interesting, consider giving it a star!

**Trail Rush — Every Maze Has a Way Out.**
