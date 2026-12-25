import { GameSettings } from './types';

const STORAGE_KEY = 'haunted_realms_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  volume: 0.65,
  defaultDifficulty: 'medium',
  lastSeed: 'MOON-4821',
  showGhostPaths: true,
  mouseSensitivity: 1.0,
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT_SETTINGS.volume,
      defaultDifficulty:
        parsed.defaultDifficulty === 'small' ||
        parsed.defaultDifficulty === 'medium' ||
        parsed.defaultDifficulty === 'large'
          ? parsed.defaultDifficulty
          : DEFAULT_SETTINGS.defaultDifficulty,
      lastSeed: typeof parsed.lastSeed === 'string' && parsed.lastSeed.trim() ? parsed.lastSeed : DEFAULT_SETTINGS.lastSeed,
      showGhostPaths:
        typeof parsed.showGhostPaths === 'boolean' ? parsed.showGhostPaths : DEFAULT_SETTINGS.showGhostPaths,
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? Math.min(2, Math.max(0.4, parsed.mouseSensitivity))
          : DEFAULT_SETTINGS.mouseSensitivity,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
