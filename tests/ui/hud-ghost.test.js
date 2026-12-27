// @vitest-environment jsdom
// Tests that the ghost health bar waits once and then drains without new pauses.
import { test, expect, beforeEach } from 'vitest';
import { updateHud } from '../../src/ui/hud.js';
import { createFighter } from '../../src/combat/fighter.js';
import { loadPage } from './page.js';

beforeEach(loadPage);

test('the ghost bar drains in one go after its delay', () => {
  const fighters = [createFighter(0), createFighter(1)];
  const match = {
    screen: 'fight',
    mode: 'two',
    phase: 'playing',
    round: 1,
    roundTimer: 60,
    tutorial: { moved: false, attacked: false, guarded: false, timer: 0, step: -1 },
    fighters,
  };
  const [kai] = fighters;
  updateHud(match, 1 / 60, false);
  kai.hp -= 132;
  // 0.42 s of delay and 132 / 420 s of draining fit into one second.
  for (let frame = 0; frame < 60; frame++) updateHud(match, 1 / 60, false);
  expect(kai.ghostHp).toBe(kai.hp);
});
