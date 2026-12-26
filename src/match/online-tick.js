// One tick of an online match without any frame time, and the state hash that both sides compare.
import { STEP } from '../config/constants.js';

// One per match: a fraction left over on one side only would split the slow motion steps.
export function createOnlineClock() {
  return { accumulator: 0 };
}

// Hitstop freezes the match, and without it slow motion decides whether this tick steps it.
export function advanceOnlineTick(match, clock) {
  if (match.hitstop > 0) {
    match.hitstop -= STEP;
    return;
  }
  if (match.slowmoTimer > 0) {
    match.slowmoTimer -= STEP;
    if (match.slowmoTimer <= 0) match.timeScale = 1;
  }
  clock.accumulator += STEP * match.timeScale;
  if (clock.accumulator >= STEP) {
    match.step(STEP);
    clock.accumulator -= STEP;
  }
}

// FNV-1a over the fields in which a divergence shows.
export function hashMatch(match) {
  const fields = [match.phase, match.round];
  for (const { wins, state, move, x, y, hp, fury, guard } of match.fighters) {
    const rounded = [x, y, hp, fury, guard].map((value) => Math.round(value * 100));
    fields.push(wins, state, move?.id, ...rounded);
  }
  let hash = 0x811c9dc5;
  for (const char of fields.join('|')) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  return hash >>> 0;
}
