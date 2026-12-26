// Checks the fighter state machine where no other suite reaches it.
import { test, expect } from 'vitest';
import { updateFighterPassive } from '../../src/combat/fighter-controller.js';
import { ARENA_HALF_WIDTH, STEP } from '../../src/config/constants.js';
import { startFight } from '../match/make-match.js';

test.each([1, -1])('a body that slides after the round stays inside the wall (%i)', (side) => {
  const { match, p1 } = startFight();
  Object.assign(p1, { x: side * ARENA_HALF_WIDTH, vx: side * 20 });
  updateFighterPassive(match, p1, STEP);
  expect(p1.x).toBe(side * ARENA_HALF_WIDTH);
});
