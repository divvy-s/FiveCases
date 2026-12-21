import type { Lens, Move, Stance } from './contract';

export type Categories = Readonly<{ lens: Lens; move: Move; stance: Stance }>;

// Reconstruct from primitives on both sides. Never interpolate an unchecked bridge value.
export function categories(lens: unknown, move: unknown, stance: unknown): Categories | undefined {
  if ((lens === 'repeat' || lens === 'permission' || lens === 'scope' || lens === 'general') &&
      (move === 'act' || move === 'verify' || move === 'hold' || move === 'escalate') &&
      (stance === 'keep' || stance === 'change' || stance === 'unsure')) return { lens, move, stance };
}
