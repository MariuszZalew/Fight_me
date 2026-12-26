// The list of feedback methods the match calls, and a silent implementation of them.

export const FEEDBACK_METHODS = [
  'moveSwung',
  'projectileSpawned',
  'fireballCast',
  'overdriveStarted',
  'overdrivePulsed',
  'dashed',
  'jumped',
  'landed',
  'wallBounced',
  'furyDenied',
  'projectileMoved',
  'projectileTrailed',
  'projectileReflected',
  'projectileExploded',
  'parried',
  'blocked',
  'guardBroken',
  'hit',
  'attractRecovered',
  'fieldCleared',
  'matchStarted',
  'roundStarted',
  'pipsChanged',
  'fightStarted',
  'roundEnded',
  'roundAwarded',
  'matchEnded',
  'resultShown',
  'titleShown',
];

export function createNullFeedback() {
  return Object.fromEntries(FEEDBACK_METHODS.map((name) => [name, () => {}]));
}
