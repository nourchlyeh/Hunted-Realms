import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Hammer,
  Home,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import { BuilderHeaderPos } from '../game/builderScene';
import {
  ALGORITHM_META,
  AlgorithmId,
  BlueprintId,
  BuilderSnapshot,
} from '../game/types';
import { BLUEPRINT_LIST, VOXEL_PALETTE, VoxelMaterialKind } from '../game/voxelBlueprints';

interface BuilderHUDProps {
  snapshot: BuilderSnapshot;
  headers: Record<AlgorithmId, BuilderHeaderPos> | null;
  onStart: () => void;
  onPauseToggle: () => void;
  onReplay: () => void;
  onRevealInstant: () => void;
  onNewModel: (seed?: string) => void;
  onBlueprintChange: (id: BlueprintId) => void;
  onWeightChange: (w: 1 | 3) => void;
  onSpeedChange: (speed: number) => void;
  onBackToMenu: () => void;
}

function formatMs(ms: number): string {
  if (ms < 0.01) return `${(ms * 1000).toFixed(1)} µs`;
  if (ms < 1) return `${ms.toFixed(3)} ms`;
  return `${ms.toFixed(2)} ms`;
}

const LEGEND_KINDS: VoxelMaterialKind[] = ['plank', 'mossy', 'cobble', 'crystal'];

export function BuilderHUD({
  snapshot,
  headers,
  onStart,
  onPauseToggle,
  onReplay,
  onRevealInstant,
  onNewModel,
  onBlueprintChange,
  onWeightChange,
  onSpeedChange,
  onBackToMenu,
}: BuilderHUDProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const [seedInput, setSeedInput] = useState(snapshot.seed);
  const [prevSeed, setPrevSeed] = useState(snapshot.seed);

  if (snapshot.seed !== prevSeed) {
    setPrevSeed(snapshot.seed);
    setSeedInput(snapshot.seed);
  }

  const ids: AlgorithmId[] = ['bfs', 'dijkstra', 'astar'];
  const firstPeakName = ALGORITHM_META[snapshot.firstToPeakAlgorithm].name;
  const fastestCpuName = ALGORITHM_META[snapshot.fastestCpuAlgorithm].name;
  const firstPeakStep = snapshot.competitors[snapshot.firstToPeakAlgorithm].peakStep;
  const fastestCpuTime = formatMs(snapshot.competitors[snapshot.fastestCpuAlgorithm].executionTimeMs);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Floating DOM stat headers positioned over each 3D construction plot */}
      {headers &&
        ids.map((id) => {
          const pos = headers[id];
          const comp = snapshot.competitors[id];
          const meta = ALGORITHM_META[id];
          if (!pos || !pos.visible) return null;
          const clampedX = Math.max(122, Math.min(window.innerWidth - 122, pos.x));
          const clampedY = Math.max(76, Math.min(window.innerHeight - 235, pos.y));
          const pct = Math.round((comp.placedCount / Math.max(1, comp.totalBlocks)) * 100);

          return (
            <div
              key={id}
              className="fixed -translate-x-1/2 -translate-y-full bg-[#0b1122]/90 border border-white/12 rounded-lg px-3.5 py-2 shadow-xl min-w-[216px]"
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

              {/* Build progress bar */}
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{ width: `${pct}%`, backgroundColor: meta.color }}
                />
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Blocs</div>
                  <div className="text-slate-100">
                    {comp.placedCount}/{comp.totalBlocks}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Sommet</div>
                  <div className={comp.peakOrderRank === 1 ? 'text-amber-300 font-semibold' : 'text-slate-100'}>
                    #{comp.peakStep}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-sans text-slate-400">Coût pic</div>
                  <div className={comp.isOptimalPeakCost ? 'text-emerald-300 font-semibold' : 'text-slate-200'}>
                    {comp.peakCostAccumulated}
                  </div>
                </div>
              </div>

              <div className="mt-1 pt-1 border-t border-white/8 text-[10px] flex items-center justify-between">
                <span className={comp.peakOrderRank === 1 ? 'text-amber-300' : comp.isOptimalPeakCost ? 'text-emerald-300' : 'text-slate-400'}>
                  {comp.peakOrderRank === 1
                    ? '1er au sommet'
                    : comp.isOptimalPeakCost
                      ? 'Coût pic optimal'
                      : `Rang sommet ${comp.peakOrderRank}`}
                </span>
                <span className="text-slate-400">
                  {snapshot.phase === 'ready'
                    ? 'Prêt'
                    : comp.finished
                      ? 'Terminé'
                      : comp.reachedPeak
                        ? 'Finition'
                        : 'Construction'}
                </span>
              </div>
            </div>
          );
        })}

      {/* Compact top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3 bg-[#0b1122]/90 border border-white/12 rounded-lg px-4 py-2">
          <Hammer className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-display text-base font-semibold text-slate-50 whitespace-nowrap">
            Duel de Construction
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-xs text-slate-200 whitespace-nowrap">{snapshot.blueprintLabel}</span>
          {snapshot.blueprintId === 'procedural' && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-xs font-mono-tabular text-amber-300 whitespace-nowrap">
                {snapshot.seed}
              </span>
            </>
          )}
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-xs font-mono-tabular text-slate-300 whitespace-nowrap">
            {snapshot.totalBlocks} blocs
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
            Coût total{' '}
            <span className="font-mono-tabular text-slate-200">{snapshot.totalMaterialCost}</span>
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

      {/* Bottom dock: winner summary + construction controls */}
      <div className="flex flex-col items-center gap-2.5 px-4 pb-4">
        {snapshot.phase === 'finished' && (
          <div className="pointer-events-auto max-w-3xl w-full bg-[#0b1122]/94 border border-amber-400/35 rounded-lg px-5 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-50">
                  1er au sommet : {firstPeakName} (bloc #{firstPeakStep})
                </span>
              </div>
              <span className="text-xs text-slate-300">
                Plus rapide CPU : <strong className="text-white">{fastestCpuName}</strong>{' '}
                <span className="font-mono-tabular text-slate-200">({fastestCpuTime})</span>
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              BFS étend la structure couche par couche sans regarder le coût des matériaux. Dijkstra pose d’abord les blocs les moins chers (bois, ardoise). A* vise directement la balise du sommet grâce à la distance de Manhattan 3D.
            </p>
          </div>
        )}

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
              {/* Row 1: Playback, blueprint switcher, A* weight, speed */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {snapshot.phase === 'ready' || snapshot.phase === 'finished' ? (
                  <button
                    type="button"
                    onClick={onStart}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{snapshot.phase === 'finished' ? 'Rejouer' : 'Lancer la construction'}</span>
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
                  title="Terminer immédiatement les trois constructions"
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
                  onClick={() => onNewModel()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Générer un nouveau modèle voxel aléatoire"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Nouveau modèle</span>
                </button>

                <div className="w-px h-5 bg-white/12 hidden sm:block" />

                {/* Blueprint selector */}
                <div className="flex items-center gap-0.5 bg-[#080d1a] p-0.5 rounded-md border border-white/8">
                  {BLUEPRINT_LIST.map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => onBlueprintChange(bp.id)}
                      title={bp.description}
                      className={`px-2.5 py-1 text-[11px] rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        snapshot.blueprintId === bp.id
                          ? 'bg-amber-500/22 text-amber-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>

                {/* Seed input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onNewModel(seedInput);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value)}
                    maxLength={18}
                    aria-label="Graine du modèle"
                    className="w-24 px-2 py-1 text-[11px] font-mono-tabular uppercase bg-[#080d1a] border border-white/12 rounded text-slate-100 focus:outline-none focus:border-amber-400/70"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 text-[11px] bg-white/8 hover:bg-white/15 border border-white/10 rounded text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    OK
                  </button>
                </form>

                {/* A* Weight */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">A* Poids</span>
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

                {/* Speed */}
                <div className="flex items-center gap-1.5 pl-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">Vitesse</span>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.25}
                    value={snapshot.playbackSpeed}
                    onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                    className="hr-slider w-16"
                    aria-label="Vitesse de construction"
                  />
                  <span className="text-[11px] font-mono-tabular text-slate-200 w-8">
                    {snapshot.playbackSpeed.toFixed(2).replace(/\.00$/, '')}x
                  </span>
                </div>
              </div>

              {/* Row 2: Material cost legend & camera hint */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-[11px] text-slate-400">
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                  <span className="text-slate-300 font-medium">Coût des blocs :</span>
                  {LEGEND_KINDS.map((kind) => {
                    const info = VOXEL_PALETTE[kind];
                    const hex = `#${info.color.toString(16).padStart(6, '0')}`;
                    return (
                      <span key={kind} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{info.label}</span>
                        <span className="font-mono-tabular text-slate-300">{info.cost}</span>
                      </span>
                    );
                  })}
                </div>
                <span className="text-slate-400/90 whitespace-nowrap">
                  Glisser pour pivoter · Molette pour zoomer
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
