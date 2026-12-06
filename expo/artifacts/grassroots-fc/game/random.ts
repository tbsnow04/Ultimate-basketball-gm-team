import type { GameState, Random } from './types';
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const integer = (rng: Random, min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
export function choose<T>(rng: Random, values: readonly T[]): T {
  if (!values.length) throw new Error('Cannot choose from an empty list.');
  return values[Math.floor(rng() * values.length)]!;
}
export function seededRandom(seed: number): Random {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
export function gameRandom(game: GameState): Random {
  return () => {
    let x = game.rng || 1;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    game.rng = x >>> 0;
    return game.rng / 4294967296;
  };
}
export function poisson(rng: Random, mean: number): number {
  const limit = Math.exp(-mean);
  let product = 1, count = 0;
  do { count++; product *= Math.max(rng(), Number.EPSILON); } while (product > limit);
  return count - 1;
}
