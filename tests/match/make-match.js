// Test helpers: a match with a recording feedback and a few drivers.
import { Match } from '../../src/match/match.js';
import { createNullFeedback, FEEDBACK_METHODS } from '../../src/match/null-feedback.js';
import { InputState } from '../../src/input/input-state.js';
import { createRng } from '../../src/core/rng.js';
import { STEP } from '../../src/config/constants.js';

export function makeMatch({ rng = createRng(1), mode = 'two', difficulty = 'warrior' } = {}) {
  const log = [];
  const feedback = createNullFeedback();
  for (const name of FEEDBACK_METHODS) feedback[name] = (...args) => log.push([name, ...args]);
  const input = new InputState();
  const save = { muted: false, quality: 'high', difficulty: 'warrior', bestCombo: 0, wins: 0 };
  const match = new Match({ rng, input, feedback, save });
  match.mode = mode;
  match.difficulty = difficulty;
  const names = () => log.map((entry) => entry[0]);
  const calls = (name) => log.filter((entry) => entry[0] === name).map((entry) => entry.slice(1));
  return { match, input, save, log, names, calls, p1: match.fighters[0], p2: match.fighters[1] };
}

// Starts a match and skips the intro.
export function startFight(options) {
  const setup = makeMatch(options);
  setup.match.startMatch();
  setup.match.phase = 'playing';
  setup.match.phaseTimer = 0;
  for (const fighter of setup.match.fighters) fighter.state = 'idle';
  setup.log.length = 0;
  return setup;
}

// Steps until the predicate holds and returns the number of steps taken.
export function stepUntil(match, predicate, maxSteps = 600) {
  for (let steps = 0; steps <= maxSteps; steps++) {
    if (predicate()) return steps;
    match.step(STEP);
  }
  throw new Error('condition not reached');
}

export function stepFor(match, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) match.step(STEP);
}
