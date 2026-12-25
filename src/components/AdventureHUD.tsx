import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Gem,
  Pause,
  RefreshCw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AdventureSnapshot, TERRAIN_INFO } from '../game/types';
import { Minimap } from './Minimap';

interface AdventureHUDProps {
  snapshot: AdventureSnapshot;
  soundEnabled: boolean;
  onPause: () => void;
  onNewWorld: () => void;
  onResetCamera: () => void;
  onTogglePaths: () => void;
  onToggleSound: () => void;
  onVirtualMove: (right: number, forward: number) => void;
  onVirtualSprint: (active: boolean) => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AdventureHUD({
  snapshot,
  soundEnabled,
  onPause,
  onNewWorld,
  onResetCamera,
  onTogglePaths,
  onToggleSound,
  onVirtualMove,
  onVirtualSprint,
}: AdventureHUDProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const terrain = TERRAIN_INFO[snapshot.currentTerrain];
  const danger =
    snapshot.closestGhostDistance < 4.5
      ? Math.max(0, Math.min(1, 1 - snapshot.closestGhostDistance / 4.5))
      : 0;

  const holdMove = (right: number, forward: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      onVirtualMove(right, forward);
    },
    onPointerUp: () => onVirtualMove(0, 0),
    onPointerLeave: () => onVirtualMove(0, 0),
    onPointerCancel: () => onVirtualMove(0, 0),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Subtle screen-edge threat vignette when a ghost closes in */}
      {danger > 0.05 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-150"
          style={{
            opacity: danger * 0.55,
            boxShadow: 'inset 0 0 110px rgba(239, 68, 68, 0.55)',
          }}
        />
      )}

      {/* Top HUD bar */}
      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="flex items-center gap-4 bg-[#0b1122]/90 border border-white/12 rounded-lg px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-sky-400" />
            <span className="font-mono-tabular text-sm font-semibold text-slate-50">
              {snapshot.crystalsCollected}/{snapshot.crystalsTotal}
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">Cristaux</span>
          </div>

          <span className="text-slate-600" aria-hidden="true">·</span>

          <div className="font-mono-tabular text-sm font-medium text-slate-100">
            {formatClock(snapshot.elapsedSeconds)}
          </div>

          <span className="text-slate-600" aria-hidden="true">·</span>

          <div className={`text-xs font-semibold ${snapshot.exitUnlocked ? 'text-amber-300' : 'text-slate-400'}`}>
            {snapshot.exitUnlocked ? 'Sortie ouverte' : 'Sortie verrouillée'}
          </div>

          <span className="hidden md:inline text-slate-600" aria-hidden="true">·</span>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-300">
            <span className="font-mono-tabular text-slate-400">{snapshot.seed}</span>
            <span className="text-slate-600">/</span>
            <span>{terrain.name}</span>
            <span className="font-mono-tabular text-slate-400">coût {terrain.cost}</span>
          </div>
        </div>

        {/* Ghost proximity readout strip */}
        <div className="flex items-center gap-3 bg-[#0b1122]/90 border border-white/12 rounded-lg px-3.5 py-2">
          {snapshot.ghosts.map((g) => (
            <div key={g.id} className="flex items-center gap-1.5 text-xs">
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: g.color }}
              />
              <span className="text-slate-300 font-medium">{g.name}</span>
              <span
                className={`font-mono-tabular ${
                  g.distance < 3.5 ? 'text-red-300 font-semibold' : 'text-slate-400'
                }`}
              >
                {g.distance.toFixed(1)}m
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom area: interactive D-Pad + centered collapsible dock + bottom-right minimap */}
      <div className="flex items-end justify-between gap-4 p-4">
        {/* Interactive on-screen D-Pad + Sprint (playable via mouse or touch) */}
        <div className="pointer-events-auto flex items-end gap-2">
          <div className="bg-[#0b1122]/88 border border-white/12 rounded-lg p-2 shadow-xl">
            <div className="grid grid-cols-3 gap-1 w-[116px]">
              <div />
              <button
                type="button"
                aria-label="Avancer"
                {...holdMove(0, 1)}
                className="h-9 flex items-center justify-center rounded bg-white/10 hover:bg-amber-500/30 active:bg-amber-500/50 text-slate-100 border border-white/10 cursor-pointer touch-none"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Sprinter"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onVirtualSprint(true);
                }}
                onPointerUp={() => onVirtualSprint(false)}
                onPointerLeave={() => onVirtualSprint(false)}
                onPointerCancel={() => onVirtualSprint(false)}
                className={`h-9 flex items-center justify-center rounded border cursor-pointer touch-none ${
                  snapshot.isSprinting
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 border-sky-400/30'
                }`}
                title="Maintenir pour sprinter (Shift)"
              >
                <Zap className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Aller à gauche"
                {...holdMove(-1, 0)}
                className="h-9 flex items-center justify-center rounded bg-white/10 hover:bg-amber-500/30 active:bg-amber-500/50 text-slate-100 border border-white/10 cursor-pointer touch-none"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Reculer"
                {...holdMove(0, -1)}
                className="h-9 flex items-center justify-center rounded bg-white/10 hover:bg-amber-500/30 active:bg-amber-500/50 text-slate-100 border border-white/10 cursor-pointer touch-none"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Aller à droite"
                {...holdMove(1, 0)}
                className="h-9 flex items-center justify-center rounded bg-white/10 hover:bg-amber-500/30 active:bg-amber-500/50 text-slate-100 border border-white/10 cursor-pointer touch-none"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-1.5 text-[10px] text-center text-slate-400 whitespace-nowrap">
              ZQSD / WASD / Clic au sol
            </div>
          </div>
        </div>

        {/* Unified collapsible bottom control dock */}
        <div className="pointer-events-auto flex flex-col items-center mx-auto">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1 px-3 py-1 rounded-t-md bg-[#0b1122]/90 border border-b-0 border-white/12 text-[11px] text-slate-300 hover:text-white cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Masquer' : 'Contrôles'}</span>
          </button>

          {dockOpen && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#0b1122]/92 border border-white/12 shadow-2xl">
              {/* Stamina gauge */}
              <div className="flex items-center gap-2 pr-1">
                <span className="text-[11px] text-slate-400">Sprint</span>
                <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100 rounded-full"
                    style={{
                      width: `${Math.round(snapshot.stamina * 100)}%`,
                      backgroundColor: snapshot.isSprinting ? '#f59e0b' : '#38bdf8',
                    }}
                  />
                </div>
              </div>

              <div className="w-px h-5 bg-white/10" />

              <button
                type="button"
                onClick={onTogglePaths}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  snapshot.showGhostPaths
                    ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {snapshot.showGhostPaths ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>Chemins (G)</span>
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white/5 text-slate-300 border border-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Recentrer la caméra (R)"
              >
                <Camera className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Caméra</span>
              </button>

              <button
                type="button"
                onClick={onNewWorld}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white/5 text-slate-300 border border-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Générer un nouveau labyrinthe"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nouvelle carte</span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white/5 text-slate-300 border border-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="Toggle sound"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              </button>

              <button
                type="button"
                onClick={onPause}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-amber-500/90 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom-right corner minimap */}
        <div className="shrink-0 hidden sm:block">
          <Minimap snapshot={snapshot} />
        </div>
      </div>
    </div>
  );
}
