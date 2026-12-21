import type { Choice, EarlyCase, Move, Stance, Treatment } from './contract';

export const decisionPrompt = 'What would you do next?';

export function treatmentFor({ evidence }: EarlyCase): Treatment {
  return evidence.length === 1 ? 'unconfirmed' : 'removed';
}

const tradeoffs: Record<Move, string> = {
  act: 'Act, which can protect a deadline but may be hard to undo',
  verify: 'Verify, which can reduce uncertainty but cost time',
  hold: 'Hold, which can limit irreversible effects but needs a clear condition for restarting',
  escalate: 'Escalate, which can bring in missing authority but requires evidence the owner can use',
};

const reflection: Record<Stance, string> = {
  keep: 'what independent evidence would support the same call',
  change: 'which assumption changes and what you would do instead',
  unsure: 'the smallest check that would help you choose',
};

export function challenge({ move, pin, stance }: Choice, treatment: Treatment): string {
  const condition = treatment === 'removed' ? `without ${pin}` : `if ${pin} is an unconfirmed report`;
  return `You chose ${tradeoffs[move]}. Consider ${reflection[stance]} ${condition}.`;
}
