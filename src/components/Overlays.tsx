import { X } from 'lucide-react';
import {
  ALGORITHM_META,
  AdventureSnapshot,
  Difficulty,
  GameSettings,
  TERRAIN_INFO,
  TerrainSymbol,
} from '../game/types';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PauseModal({
  onResume,
  onRestartSame,
  onNewWorld,
  onSettings,
  onMainMenu,
}: {
  onResume: () => void;
  onRestartSame: () => void;
  onNewWorld: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/75 p-4">
      <div className="w-full max-w-sm bg-[#0d1428] border border-white/14 rounded-xl p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-slate-50">Pause</h2>
        <p className="mt-1 text-xs text-slate-400">Le labyrinthe et les fantômes sont en attente.</p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Reprendre
          </button>
          <button
            type="button"
            onClick={onRestartSame}
            className="w-full py-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
          >
            Recommencer cette graine
          </button>
          <button
            type="button"
            onClick={onNewWorld}
            className="w-full py-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
          >
            Nouveau monde
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
          >
            Paramètres
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-lg text-slate-400 hover:text-slate-100 font-medium text-sm transition-colors cursor-pointer"
          >
            Menu principal
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResultsModal({
  snapshot,
  onPlayAgainSame,
  onNewWorld,
  onOpenArena,
  onMainMenu,
}: {
  snapshot: AdventureSnapshot;
  onPlayAgainSame: () => void;
  onNewWorld: () => void;
  onOpenArena: () => void;
  onMainMenu: () => void;
}) {
  const won = snapshot.phase === 'victory';
  const catcher = snapshot.caughtBy ? ALGORITHM_META[snapshot.caughtBy] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/78 p-4">
      <div className="w-full max-w-md bg-[#0d1428] border border-white/14 rounded-xl p-6 shadow-2xl">
        <h2 className={`font-display text-3xl font-bold ${won ? 'text-amber-300' : 'text-red-400'}`}>
          {won ? 'Sortie franchie !' : 'Attrapé dans la brume'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-300">
          {won
            ? 'Vous avez réuni tous les cristaux et franchi le portail sous la lune.'
            : catcher
              ? `Le fantôme ${catcher.ghostTitle} (${catcher.name}) vous a intercepté.`
              : 'Un gardien spectral a bloqué votre chemin.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-center">
          <div>
            <div className="text-[11px] text-slate-400">Temps</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-50">
              {formatClock(snapshot.elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Cristaux</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-sky-300">
              {snapshot.crystalsCollected}/{snapshot.crystalsTotal}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Graine</div>
            <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-slate-200 pt-1">
              {snapshot.seed}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onNewWorld}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Nouveau monde
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onPlayAgainSame}
              className="py-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
            >
              Rejouer la graine
            </button>
            <button
              type="button"
              onClick={onOpenArena}
              className="py-2.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-purple-200 font-medium text-sm transition-colors cursor-pointer"
            >
              Voir l’Arène
            </button>
          </div>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2 text-sm text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            Menu principal
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}) {
  const diffs: Difficulty[] = ['small', 'medium', 'large'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/80 p-4">
      <div className="w-full max-w-md bg-[#0d1428] border border-white/14 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-50">Paramètres</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-100">Son & ambiance</div>
              <div className="text-xs text-slate-400">Pas sur le terrain, cristaux et vent nocturne</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...settings, soundEnabled: !settings.soundEnabled })}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                settings.soundEnabled
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                  : 'bg-white/5 text-slate-400 border-white/12'
              }`}
            >
              {settings.soundEnabled ? 'Activé' : 'Coupé'}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-slate-100">Volume général</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onChange({ ...settings, volume: parseFloat(e.target.value) })}
              className="hr-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-slate-100">Sensibilité caméra</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                {settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: parseFloat(e.target.value) })}
              className="hr-slider w-full"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-100">Afficher les chemins fantômes</div>
              <div className="text-xs text-slate-400">Trace BFS / Dijkstra / A* au sol (touche G)</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...settings, showGhostPaths: !settings.showGhostPaths })}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                settings.showGhostPaths
                  ? 'bg-purple-500/25 text-purple-200 border-purple-400/40'
                  : 'bg-white/5 text-slate-400 border-white/12'
              }`}
            >
              {settings.showGhostPaths ? 'Visible' : 'Masqué'}
            </button>
          </div>

          <div>
            <div className="font-medium text-slate-100 mb-2">Taille par défaut</div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#080d1a] p-1 rounded-md">
              {diffs.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChange({ ...settings, defaultDifficulty: d })}
                  className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    settings.defaultDifficulty === d
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {d === 'small' ? 'Petit' : d === 'medium' ? 'Moyen' : 'Grand'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}

export function InstructionsModal({ onClose }: { onClose: () => void }) {
  const terrains: TerrainSymbol[] = ['.', 'h', 'b', '~', '#'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/80 p-4">
      <div className="w-full max-w-xl max-h-[88vh] overflow-y-auto hr-scroll bg-[#0d1428] border border-white/14 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-50">Comment jouer</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-sm text-slate-300 leading-relaxed">
          <div>
            <h3 className="font-semibold text-slate-100 mb-1">Aventure & Survie</h3>
            <p className="text-xs text-slate-300">
              Déplacez-vous avec <strong className="text-white">ZQSD / WASD / Flèches</strong>, les <strong className="text-white">boutons directionnels</strong> à l’écran, ou en <strong className="text-white">cliquant directement sur une case au sol</strong>. Maintenez <strong className="text-white">Shift</strong> pour sprinter, faites glisser la souris pour pivoter la caméra (<strong className="text-white">R</strong> pour recentrer), et utilisez la molette pour zoomer. Collectez tous les cristaux pour ouvrir le portail de sortie.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 mb-2">Coûts de déplacement par terrain</h3>
            <div className="border border-white/10 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-white/5 text-slate-400 text-left">
                  <tr>
                    <th className="py-2 px-3 font-medium">Terrain</th>
                    <th className="py-2 px-3 font-medium">Symbole</th>
                    <th className="py-2 px-3 font-medium text-right">Coût</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {terrains.map((sym) => {
                    const info = TERRAIN_INFO[sym];
                    return (
                      <tr key={sym}>
                        <td className="py-2 px-3 flex items-center gap-2 text-slate-200">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                            style={{ backgroundColor: info.color }}
                          />
                          <span>{info.name}</span>
                        </td>
                        <td className="py-2 px-3 font-mono-tabular text-slate-300">{sym}</td>
                        <td className="py-2 px-3 font-mono-tabular text-right text-slate-100">
                          {Number.isFinite(info.cost) ? info.cost : 'Infranchissable'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 mb-2">Les trois fantômes intelligents</h3>
            <div className="space-y-2 text-xs">
              {(['bfs', 'dijkstra', 'astar'] as const).map((id) => {
                const meta = ALGORITHM_META[id];
                return (
                  <div key={id} className="flex items-start gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm mt-1 shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                    <div>
                      <span className="font-semibold text-slate-100">{meta.name} — {meta.ghostTitle}</span>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span className="text-slate-300">{meta.behaviorNote}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100 mb-1">Arène interactive des algorithmes</h3>
            <p className="text-xs text-slate-300">
              Regardez BFS, Dijkstra et A* s’exécuter sur trois copies identiques du même labyrinthe. Utilisez les pinceaux en bas (<strong className="text-white">Départ</strong>, <strong className="text-white">Arrivée</strong>, <strong className="text-white">Sol</strong>, <strong className="text-white">Herbe</strong>, <strong className="text-white">Boue</strong>, <strong className="text-white">Eau</strong>, <strong className="text-white">Mur</strong>) pour modifier la carte directement en 3D et observer les nouveaux chemins instantanément.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Compris
        </button>
      </div>
    </div>
  );
}
