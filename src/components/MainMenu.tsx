import { Compass, FlaskConical, Hammer, HelpCircle, RefreshCw, Settings, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_CONFIGS, Difficulty } from '../game/types';

interface MainMenuProps {
  difficulty: Difficulty;
  seed: string;
  soundEnabled: boolean;
  onDifficultyChange: (d: Difficulty) => void;
  onSeedChange: (s: string) => void;
  onRandomSeed: () => void;
  onPlayAdventure: () => void;
  onOpenArena: () => void;
  onOpenBuilder: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onToggleSound: () => void;
}

export function MainMenu({
  difficulty,
  seed,
  soundEnabled,
  onDifficultyChange,
  onSeedChange,
  onRandomSeed,
  onPlayAdventure,
  onOpenArena,
  onOpenBuilder,
  onOpenSettings,
  onOpenInstructions,
  onToggleSound,
}: MainMenuProps) {
  const diffs: Difficulty[] = ['small', 'medium', 'large'];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Subtle directional scrim so typography stays crisp while the 3D moonlit courtyard shines on the right */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,15,30,0.88) 0%, rgba(10,15,30,0.52) 44%, rgba(10,15,30,0.12) 100%)',
        }}
      />

      {/* Minimal top bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="text-xs text-slate-300/90 tracking-wide">
          <span>Labyrinthe Voxel 3D</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>BFS / Dijkstra / A*</span>
        </div>
        <button
          type="button"
          onClick={onToggleSound}
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1428]/85 border border-white/12 text-xs text-slate-200 hover:border-amber-400/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={soundEnabled ? 'Couper le son' : 'Activer le son'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          <span>{soundEnabled ? 'Audio actif' : 'Muet'}</span>
        </button>
      </div>

      {/* Main focal title & actions anchored left */}
      <div className="max-w-lg my-auto py-4">
        <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight text-slate-50 leading-[1.05] text-balance">
          Haunted Realms
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-slate-300 max-w-md">
          Récupérez tous les cristaux dans un labyrinthe voxel hanté tout en échappant à trois fantômes intelligents — ou modifiez et comparez BFS, Dijkstra et A* côte à côte en direct.
        </p>

        {/* Primary actions */}
        <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPlayAdventure}
            className="flex items-center gap-2.5 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors shadow-lg shadow-amber-950/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Jouer l’Aventure</span>
          </button>

          <button
            type="button"
            onClick={onOpenArena}
            className="flex items-center gap-2.5 px-5 py-3 rounded-lg bg-[#121c36]/92 hover:bg-[#1a2748] text-slate-100 border border-white/15 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="w-4 h-4 text-purple-300" />
            <span>Arène des Algorithmes</span>
          </button>

          <button
            type="button"
            onClick={onOpenBuilder}
            className="flex items-center gap-2.5 px-5 py-3 rounded-lg bg-[#121c36]/92 hover:bg-[#1a2748] text-slate-100 border border-amber-400/25 hover:border-amber-400/50 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Hammer className="w-4 h-4 text-amber-300" />
            <span>Duel de Construction</span>
          </button>
        </div>

        {/* World configuration strip */}
        <div className="pointer-events-auto mt-6 bg-[#0d1428]/88 border border-white/12 rounded-lg p-4 max-w-md">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-medium text-slate-300">Taille du monde</span>
            <span className="text-xs font-mono-tabular text-slate-400">
              {DIFFICULTY_CONFIGS[difficulty].size}×{DIFFICULTY_CONFIGS[difficulty].size} · {DIFFICULTY_CONFIGS[difficulty].crystals} cristaux
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 bg-[#080d1a] p-1 rounded-md">
            {diffs.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDifficultyChange(d)}
                className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  difficulty === d
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {d === 'small' ? 'Petit' : d === 'medium' ? 'Moyen' : 'Grand'}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <label htmlFor="menu-seed" className="text-xs font-medium text-slate-300 shrink-0">
              Graine
            </label>
            <input
              id="menu-seed"
              type="text"
              value={seed}
              onChange={(e) => onSeedChange(e.target.value)}
              placeholder="MOON-4821"
              maxLength={18}
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono-tabular uppercase bg-[#080d1a] border border-white/12 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
            <button
              type="button"
              onClick={onRandomSeed}
              title="Graine aléatoire"
              className="p-1.5 rounded-md bg-[#121c36] border border-white/12 text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Secondary links */}
        <div className="pointer-events-auto mt-5 flex items-center gap-5 text-sm text-slate-300">
          <button
            type="button"
            onClick={onOpenInstructions}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Comment jouer</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Paramètres</span>
          </button>
        </div>
      </div>

      {/* Quiet bottom legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><span className="inline-block w-2 h-2 rounded-sm bg-red-500 mr-1.5 align-middle" />BFS (Rouge)</span>
          <span><span className="inline-block w-2 h-2 rounded-sm bg-orange-500 mr-1.5 align-middle" />Dijkstra (Orange)</span>
          <span><span className="inline-block w-2 h-2 rounded-sm bg-purple-500 mr-1.5 align-middle" />A* (Violet)</span>
        </div>
        <span className="text-slate-400/85">Glisser la souris pour pivoter la scène 3D</span>
      </div>
    </div>
  );
}
