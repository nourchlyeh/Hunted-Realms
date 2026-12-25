const SEED_WORDS = [
  'MOON',
  'MIST',
  'CRYPT',
  'PINE',
  'DUSK',
  'RUNE',
  'ASH',
  'OWL',
  'VEIL',
  'SHARD',
  'BOG',
  'GATE',
  'FROST',
  'TORCH',
  'TOMB',
];

/** Hash an arbitrary seed string into a deterministic 32-bit unsigned integer. */
export function hashSeedString(seed: string): number {
  const normalized = seed.trim() || 'MOON-1024';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 deterministic PRNG returning floats in [0, 1). */
export function createRng(seed: string): () => number {
  let state = hashSeedString(seed);
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate a readable random world seed like "MOON-4821". */
export function generateRandomSeed(): string {
  const word = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `${word}-${num}`;
}

export function sanitizeSeed(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 18);
  return cleaned.length > 0 ? cleaned : generateRandomSeed();
}
