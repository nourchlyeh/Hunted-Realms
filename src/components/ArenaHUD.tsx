import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Home,
  MousePointer2,
  Move,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import { ArenaHeaderPos } from '../game/engine';
import {
  ALGORITHM_META,
  AlgorithmId,
  ArenaSnapshot,
  ArenaTool,
  DIFFICULTY_CONFIGS,
  Difficulty,
  TERRAIN_INFO,
} from '../game/types';

interface ArenaHUDProps {
  snapshot: ArenaSnapshot;
  headers: Record<AlgorithmId, ArenaHeaderPos> | null;
  onStartRace: () => void;
  onPauseToggle: () => void;
  onReplay: () => void;
  onRevealInstant: () => void;
  onToolChange: (tool: ArenaTool) => void;
  onNewMaze: (seed?: string, difficulty?: Difficulty) => void;
  onWeightChange: (w: 1 | 3) => void;
  onSpeedChange: (speed: number) => void;
  onBackToMenu: () => void;
}

function formatMs(ms: number): string {
  if (ms < 0.01) return `${(ms * 1000).toFixed(1)} µs`;
  if (ms < 1) return `${ms.toFixed(3)} ms`;
  return `${ms.toFixed(2)} ms`;
}

const TOOL_BUTTONS: { id: ArenaTool; label: string; color?: string; cost?: string }[] = [
  { id: 'orbit', label: 'Orbiter' },
  { id: 'start', label: 'Départ', color: '#38bdf8' },
  { id: 'goal', label: 'Arrivée', color: '#fbbf24' },
  { id: '.', label: 'Sol', color: TERRAIN_INFO['.'].color, cost: '1' },
  { id: 'h', label: 'Herbe', color: TERRAIN_INFO.h.color, cost: '2' },
  { id: 'b', label: 'Boue', color: TERRAIN_INFO.b.color, cost: '5' },
  { id: '~', label: 'Eau', color: TERRAIN_INFO['~'].color, cost: '10' },
  { id: '#', label: 'Mur', color: TERRAIN_INFO['#'].color },
];

export function ArenaHUD({
  snapshot,
  headers,
  onStartRace,
  onPauseToggle,
  onReplay,
  onRevealInstant,
  onToolChange,
  onNewMaze,
  onWeightChange,
  onSpeedChange,
  onBackToMenu,
}: ArenaHUDProps) {
  const [seedInput, setSeedInput] = useState(snapshot.seed);
  const [dockOpen, setDockOpen] = useState(true);
  const [prevSeed, setPrevSeed] = useState(snapshot.seed);

  if (snapshot.seed !== prevSeed) {
    setPrevSeed(snapshot.seed);
    setSeedInput(snapshot.seed);
  }

  const ids: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
  const diffs: Difficulty[] = ['small', 'medium', 'large'];

  const winnerName = ALGORITHM_META[snapshot.fastestAlgorithm].name;
  const fewestName = ALGORITHM_META[snapshot.fewestNodesAlgorithm].name;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Floating semantic DOM labels positioned neatly above each 3D maze */}
      {headers &&
        ids.map((id) => {
          const pos = headers[id];
          const comp = snapshot.competitors[id];
          const meta = ALGORITHM_META[id];
          if (!pos || !pos.visible) return null;
          const clampedX = Math.max(120, Math.min(window.innerWidth - 120, pos.x));
          const clampedY = Math.max(76, Math.min(window.innerHeight - 235, pos.y));
          return (
            <div
              key={id}
              className="fixed -translate-x-1/2 -translate-y-full bg-[#0b1122]/90 border border-white/12 rounded-lg px-3.5 py-2 shadow-xl min-w-[205px]"
              style={{ left: clampedX, top: clampedY }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="font-semibold text-sm text-slate-50">
                    {meta.name}
                    {id === 'astar' && (
                      <span className="ml-1 text-xs font-mono-tabular text-purple-300">
                        w={snapshot.aStarWeight}
                      </span>
                    )}
                  </span>
                </div>
                <span className="text-[11px] font-mono-tabular text-slate-300">
                  {formatMs(comp.executionTimeMs)}
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Explorés</div>
                  <div className="text-slate-100">
                    {comp.exploredCount}/{comp.totalExplored}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Pas</div>
                  <div className="text-slate-100">{comp.pathLength}</div>
                </div>
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Coût</div>
                  <div className={comp.isOptimal ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                    {Number.isFinite(comp.totalCost) ? comp.totalCost : '∞'}
                  </div>
                </div>
              </div>

              <div className="mt-1 pt-1 border-t border-white/8 text-[10px] flex items-center justify-between">
                <span className={comp.isOptimal ? 'text-emerald-300' : 'text-slate-400'}>
                  {!comp.found
                    ? 'Bloqué'
                    : comp.isOptimal
                      ? 'Coût optimal'
                      : 'Non optimal'}
                </span>
                <span className="text-slate-400">
                  {snapshot.phase === 'ready'
                    ? 'Prêt'
                    : comp.finishedPlayback
                      ? 'Terminé'
                      : 'En cours'}
                </span>
              </div>
            </div>
          );
        })}

      {/* Compact top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3 bg-[#0b1122]/90 border border-white/12 rounded-lg px-4 py-2">
          <span className="font-display text-base font-semibold text-slate-50 whitespace-nowrap">
            Arène des Algorithmes
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-xs font-mono-tabular text-slate-300">{snapshot.seed}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-xs text-slate-300">
            {snapshot.maze.width}×{snapshot.maze.height}
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-xs text-slate-400">
            Coût optimal <span className="font-mono-tabular text-slate-200">{Number.isFinite(snapshot.optimalCost) ? snapshot.optimalCost : '∞'}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onBackToMenu}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0b1122]/90 border border-white/12 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Menu</span>
        </button>
      </div>

      {/* Bottom interactive stack: winner summary + brush editor + playback dock */}
      <div className="flex flex-col items-center gap-2.5 px-4 pb-4">
        {snapshot.phase === 'finished' && (
          <div className="pointer-events-auto max-w-3xl w-full bg-[#0b1122]/94 border border-amber-400/35 rounded-lg px-5 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-50">
                  Plus rapide : {winnerName} ({formatMs(snapshot.competitors[snapshot.fastestAlgorithm].executionTimeMs)})
                </span>
              </div>
              <span className="text-xs text-slate-300">
                Moins de nœuds : <strong className="text-white">{fewestName}</strong> ({snapshot.competitors[snapshot.fewestNodesAlgorithm].totalExplored})
                <span className="mx-1.5 text-slate-600">·</span>
                Optimal : <strong className="text-emerald-300">{snapshot.optimalAlgorithms.map((a) => ALGORITHM_META[a].name).join(', ') || 'Aucun'}</strong>
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              {snapshot.competitors.bfs.found && !snapshot.competitors.bfs.isOptimal
                ? `BFS a traversé des cases coûteuses (coût ${snapshot.competitors.bfs.totalCost} contre ${snapshot.optimalCost} optimal) pour réduire le nombre de pas.`
                : `Cliquez sur un pinceau ci-dessous (Eau, Boue, Mur, Départ, Arrivée) pour modifier directement les 3 labyrinthes et observer la réaction en direct.`}{' '}
            </p>
          </div>
        )}

        {/* Collapsible interactive dock */}
        <div className="pointer-events-auto flex flex-col items-center max-w-full">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1 px-3 py-1 rounded-t-md bg-[#0b1122]/90 border border-b-0 border-white/12 text-[11px] text-slate-300 hover:text-white cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Masquer les contrôles' : 'Afficher les contrôles'}</span>
          </button>

          {dockOpen && (
            <div className="flex flex-col gap-2 px-4 py-2.5 rounded-lg bg-[#0b1122]/92 border border-white/12 shadow-2xl max-w-[96vw]">
              {/* Row 1: Playback & Maze controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {snapshot.phase === 'ready' || snapshot.phase === 'finished' ? (
                  <button
                    type="button"
                    onClick={onStartRace}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{snapshot.phase === 'finished' ? 'Rejouer' : 'Lancer la course'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPauseToggle}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {snapshot.phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{snapshot.phase === 'paused' ? 'Reprendre' : 'Pause'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onRevealInstant}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Afficher immédiatement le résultat complet"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Instantané</span>
                </button>

                <button
                  type="button"
                  onClick={onReplay}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/6 hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNewMaze(undefined, snapshot.difficulty)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/6 hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Nouveau</span>
                </button>

                <div className="w-px h-5 bg-white/12 hidden sm:block" />

                {/* Difficulty */}
                <div className="flex items-center gap-0.5 bg-[#080d1a] p-0.5 rounded-md border border-white/8">
                  {diffs.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onNewMaze(snapshot.seed, d)}
                      className={`px-2 py-1 text-[11px] rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        snapshot.difficulty === d
                          ? 'bg-white/14 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {DIFFICULTY_CONFIGS[d].label}
                    </button>
                  ))}
                </div>

                {/* A* Weight */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">A* Poids</span>
                  <div className="flex items-center gap-0.5 bg-[#080d1a] p-0.5 rounded-md border border-white/8">
                    {([1, 3] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onWeightChange(w)}
                        className={`px-2 py-1 text-[11px] font-mono-tabular rounded font-medium transition-colors cursor-pointer ${
                          snapshot.aStarWeight === w
                            ? 'bg-purple-500/30 text-purple-200'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Seed */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onNewMaze(seedInput, snapshot.difficulty);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value)}
                    maxLength={18}
                    aria-label="Maze seed"
                    className="w-24 px-2 py-1 text-[11px] font-mono-tabular uppercase bg-[#080d1a] border border-white/12 rounded text-slate-100 focus:outline-none focus:border-amber-400/70"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 text-[11px] bg-white/8 hover:bg-white/15 border border-white/10 rounded text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    OK
                  </button>
                </form>

                {/* Speed */}
                <div className="flex items-center gap-1.5 pl-1">
                  <span className="text-[11px] text-slate-400">Vitesse</span>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.25}
                    value={snapshot.playbackSpeed}
                    onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                    className="hr-slider w-16"
                    aria-label="Playback speed"
                  />
                  <span className="text-[11px] font-mono-tabular text-slate-200 w-8">
                    {snapshot.playbackSpeed.toFixed(2).replace(/\.00$/, '')}x
                  </span>
                </div>
              </div>

              {/* Row 2: Interactive 3D Tile Brush Editor */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-white/10">
                <span className="text-[11px] text-slate-400 mr-1 whitespace-nowrap">
                  Éditer en 3D :
                </span>
                {TOOL_BUTTONS.map((tool) => {
                  const active = snapshot.activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onToolChange(tool.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                          : 'bg-[#080d1a] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {tool.id === 'orbit' ? (
                        <Move className="w-3 h-3" />
                      ) : tool.id === 'start' ? (
                        <MousePointer2 className="w-3 h-3 text-sky-400" />
                      ) : tool.id === 'goal' ? (
                        <Flag className="w-3 h-3 text-amber-400" />
                      ) : (
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                          style={{ backgroundColor: tool.color }}
                        />
                      )}
                      <span>{tool.label}</span>
                      {tool.cost && (
                        <span className="font-mono-tabular text-[10px] text-slate-400">
                          {tool.cost}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
