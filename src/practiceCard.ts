import { categories } from '../shared/coach';
import { object } from './domain/values';

const cards = {
  repeat: {
    opening: 'A bulk invitation job timed out. A teammate wants to resend the batch.',
    change: 'The delivery log now confirms some invitations left the queue.',
  },
  permission: {
    opening: 'A campaign edit is due while the owner is offline.',
    change: 'The written approval covers only the earlier version.',
  },
  scope: {
    opening: 'A report looks wrong for one office just before rollout.',
    change: 'A second region reports the same problem.',
  },
  general: {
    opening: 'One checklist item is missing from a shift handoff.',
    change: 'A second observer supplies an independent record.',
  },
};
const tradeOffs = {
  act: 'Meeting the deadline may make reversal harder.',
  verify: 'An independent check costs time.',
  hold: 'Waiting limits exposure but needs a release condition.',
  escalate: 'Another decision-maker may have authority but need more evidence.',
};
const cues = {
  keep: 'What independent observation would support staying the course?',
  change: 'Which observation would justify a different move?',
  unsure: 'What is the smallest check that distinguishes the possibilities?',
};
const invalid = 'Choose a lens (repeat, permission, scope, general), move (act, verify, hold, escalate) and response (keep, change, unsure).';

export function getPracticeCard(payload: unknown) {
  // Hosted Forge adds orgId alongside context. Ignore both without reading their values.
  if (!object(payload) || Object.keys(payload).some(k => !['lens', 'move', 'stance', 'context', 'orgId'].includes(k)) ||
      !['lens', 'move', 'stance'].every(k => Object.hasOwn(payload, k))) return invalid;
  const choice = categories(payload.lens, payload.move, payload.stance);
  if (!choice) return invalid;
  return {
    fictional: true,
    ...cards[choice.lens],
    move: choice.move,
    tradeOff: tradeOffs[choice.move],
    stanceCue: cues[choice.stance],
  };
}
