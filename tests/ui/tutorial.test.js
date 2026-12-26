// @vitest-environment jsdom
// Tests for the tutorial strip steps.
import { test, expect, beforeEach } from 'vitest';
import { updateTutorial } from '../../src/ui/tutorial.js';
import { loadPage, byId } from './page.js';

const match = (over = {}, tutorial = {}, fury = 20) => ({
  screen: 'fight',
  mode: 'solo',
  round: 1,
  tutorial: { moved: false, attacked: false, guarded: false, timer: 0, step: -1, ...tutorial },
  fighters: [{ fury }, { fury: 20 }],
  ...over,
});

const strip = () => byId('tutorial-strip');

beforeEach(loadPage);

test('starts with the movement keys', () => {
  const state = match();
  updateTutorial(state, false);
  expect(state.tutorial.step).toBe(1);
  expect(strip().textContent).toContain('Guard');
  expect(strip().querySelector('kbd').textContent).toBe('A');
});

test('walks through chain, ember wave and overdrive steps', () => {
  const chain = match({}, { moved: true, attacked: true });
  updateTutorial(chain, false);
  expect(chain.tutorial.step).toBe(2);
  const wave = match({}, { attacked: true, timer: 6 }, 30);
  updateTutorial(wave, false);
  expect(strip().textContent).toContain('EMBER WAVE READY');
  const overdrive = match({}, {}, 100);
  updateTutorial(overdrive, true);
  expect(overdrive.tutorial.step).toBe(4);
  expect(strip().innerHTML).toContain('<b>ULT</b>');
});

test('touch devices get button names instead of keys', () => {
  updateTutorial(match(), true);
  expect(strip().textContent).toContain('LGT');
  expect(strip().querySelector('kbd')).toBeNull();
});

test('hides after the first round, after 26 seconds and in two player mode', () => {
  for (const state of [match({ round: 2 }), match({}, { timer: 27 }), match({ mode: 'two' })]) {
    strip().classList.remove('hidden');
    updateTutorial(state, false);
    expect(strip().classList.contains('hidden')).toBe(true);
  }
});
