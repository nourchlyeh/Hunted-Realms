import { useCallback, useEffect, useRef, useState } from 'react';
import { AdventureHUD } from './components/AdventureHUD';
import { ArenaHUD } from './components/ArenaHUD';
import { BuilderHUD } from './components/BuilderHUD';
import { MainMenu } from './components/MainMenu';
import {
  InstructionsModal,
  PauseModal,
  ResultsModal,
  SettingsModal,
} from './components/Overlays';
import { BuilderHeaderPos } from './game/builderScene';
import { ArenaHeaderPos, HauntedRealmsEngine } from './game/engine';
import { generateRandomSeed } from './game/prng';
import { loadSettings, saveSettings } from './game/storage';
import {
  AdventureSnapshot,
  AlgorithmId,
  AppScreen,
  ArenaSnapshot,
  BlueprintId,
  BuilderSnapshot,
  Difficulty,
  GameSettings,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HauntedRealmsEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [menuDifficulty, setMenuDifficulty] = useState<Difficulty>(settings.defaultDifficulty);
  const [menuSeed, setMenuSeed] = useState<string>(settings.lastSeed);

  const [adventureSnap, setAdventureSnap] = useState<AdventureSnapshot | null>(null);
  const [arenaSnap, setArenaSnap] = useState<ArenaSnapshot | null>(null);
  const [arenaHeaders, setArenaHeaders] = useState<Record<AlgorithmId, ArenaHeaderPos> | null>(null);
  const [builderSnap, setBuilderSnap] = useState<BuilderSnapshot | null>(null);
  const [builderHeaders, setBuilderHeaders] = useState<Record<AlgorithmId, BuilderHeaderPos> | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  // Mount Three.js engine once inside isolated container ref
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new HauntedRealmsEngine(el, loadSettings(), {
      onAdventureUpdate: (snap) => setAdventureSnap(snap),
      onArenaUpdate: (snap) => setArenaSnap(snap),
      onArenaHeaders: (pos) => setArenaHeaders(pos),
      onBuilderUpdate: (snap) => setBuilderSnap(snap),
      onBuilderHeaders: (pos) => setBuilderHeaders(pos),
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const persistSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleSound = useCallback(() => {
    engineRef.current?.unlockAudio();
    persistSettings({ ...settings, soundEnabled: !settings.soundEnabled });
  }, [settings, persistSettings]);

  const handlePlayAdventure = useCallback(() => {
    const seed = menuSeed.trim() || generateRandomSeed();
    setMenuSeed(seed);
    persistSettings({ ...settings, lastSeed: seed, defaultDifficulty: menuDifficulty });
    setScreen('adventure');
    engineRef.current?.startAdventure(seed, menuDifficulty);
  }, [menuSeed, menuDifficulty, settings, persistSettings]);

  const handleOpenArena = useCallback(() => {
    const seed = menuSeed.trim() || generateRandomSeed();
    setMenuSeed(seed);
    persistSettings({ ...settings, lastSeed: seed, defaultDifficulty: menuDifficulty });
    setScreen('arena');
    engineRef.current?.openArena(seed, menuDifficulty);
  }, [menuSeed, menuDifficulty, settings, persistSettings]);

  const handleOpenBuilder = useCallback((blueprintId?: BlueprintId) => {
    setScreen('builder');
    engineRef.current?.openBuilder(blueprintId);
  }, []);

  const handleBackToMenu = useCallback(() => {
    setShowSettings(false);
    setShowInstructions(false);
    setScreen('menu');
    engineRef.current?.goToMenu();
  }, []);

  const handleTogglePaths = useCallback(() => {
    const next = { ...settings, showGhostPaths: !settings.showGhostPaths };
    persistSettings(next);
  }, [settings, persistSettings]);

  const handleArenaNewMaze = useCallback((seed?: string, difficulty?: Difficulty) => {
    engineRef.current?.arenaNewMaze(seed, difficulty);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1020]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Graceful WebGL context loss fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1020] p-6 text-center">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">Graphics Context Paused</h2>
            <p className="mt-2 text-sm text-slate-400">Waiting for WebGL to restore the 3D realm...</p>
          </div>
        </div>
      )}

      {/* Main Menu over live 3D moonlit maze diorama */}
      {screen === 'menu' && (
        <MainMenu
          difficulty={menuDifficulty}
          seed={menuSeed}
          soundEnabled={settings.soundEnabled}
          onDifficultyChange={(d) => {
            setMenuDifficulty(d);
            persistSettings({ ...settings, defaultDifficulty: d });
          }}
          onSeedChange={setMenuSeed}
          onRandomSeed={() => {
            const s = generateRandomSeed();
            setMenuSeed(s);
          }}
          onPlayAdventure={handlePlayAdventure}
          onOpenArena={handleOpenArena}
          onOpenBuilder={() => handleOpenBuilder()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenInstructions={() => setShowInstructions(true)}
          onToggleSound={handleToggleSound}
        />
      )}

      {/* Survival Adventure HUD & overlays */}
      {screen === 'adventure' && adventureSnap && (
        <>
          <AdventureHUD
            snapshot={adventureSnap}
            soundEnabled={settings.soundEnabled}
            onPause={() => engineRef.current?.setAdventurePaused(true)}
            onNewWorld={() => engineRef.current?.restartAdventure(true)}
            onResetCamera={() => engineRef.current?.resetAdventureCamera()}
            onTogglePaths={handleTogglePaths}
            onToggleSound={handleToggleSound}
            onVirtualMove={(r, f) => engineRef.current?.setVirtualMove(r, f)}
            onVirtualSprint={(active) => engineRef.current?.setVirtualSprint(active)}
          />

          {adventureSnap.phase === 'paused' && !showSettings && (
            <PauseModal
              onResume={() => engineRef.current?.setAdventurePaused(false)}
              onRestartSame={() => engineRef.current?.restartAdventure(false)}
              onNewWorld={() => engineRef.current?.restartAdventure(true)}
              onSettings={() => setShowSettings(true)}
              onMainMenu={handleBackToMenu}
            />
          )}

          {(adventureSnap.phase === 'victory' || adventureSnap.phase === 'defeat') && (
            <ResultsModal
              snapshot={adventureSnap}
              onPlayAgainSame={() => engineRef.current?.restartAdventure(false)}
              onNewWorld={() => engineRef.current?.restartAdventure(true)}
              onOpenArena={() => {
                setScreen('arena');
                engineRef.current?.openArena(adventureSnap.seed, adventureSnap.difficulty);
              }}
              onMainMenu={handleBackToMenu}
            />
          )}
        </>
      )}

      {/* Algorithm Arena HUD */}
      {screen === 'arena' && arenaSnap && (
        <ArenaHUD
          snapshot={arenaSnap}
          headers={arenaHeaders}
          onStartRace={() => engineRef.current?.arenaStartRace()}
          onPauseToggle={() => engineRef.current?.arenaPauseToggle()}
          onReplay={() => engineRef.current?.arenaReplay()}
          onRevealInstant={() => engineRef.current?.arenaRevealInstant()}
          onToolChange={(tool) => engineRef.current?.arenaSetTool(tool)}
          onNewMaze={handleArenaNewMaze}
          onWeightChange={(w) => engineRef.current?.arenaSetWeight(w)}
          onSpeedChange={(spd) => engineRef.current?.arenaSetSpeed(spd)}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* 3D Voxel Construction Duel HUD */}
      {screen === 'builder' && builderSnap && (
        <BuilderHUD
          snapshot={builderSnap}
          headers={builderHeaders}
          onStart={() => engineRef.current?.builderStart()}
          onPauseToggle={() => engineRef.current?.builderPauseToggle()}
          onReplay={() => engineRef.current?.builderReplay()}
          onRevealInstant={() => engineRef.current?.builderRevealInstant()}
          onNewModel={(seed) => engineRef.current?.builderNewModel(seed)}
          onBlueprintChange={(id) => engineRef.current?.builderSetBlueprint(id)}
          onWeightChange={(w) => engineRef.current?.builderSetWeight(w)}
          onSpeedChange={(spd) => engineRef.current?.builderSetSpeed(spd)}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Global Settings & Instructions modals */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={persistSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showInstructions && (
        <InstructionsModal onClose={() => setShowInstructions(false)} />
      )}
    </div>
  );
}
