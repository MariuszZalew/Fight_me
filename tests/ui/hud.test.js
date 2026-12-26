// @vitest-environment jsdom
// Tests for the fight HUD: bars, combo badge, timer, round label and round pips.
import { test, expect, beforeEach } from 'vitest';
import { updateHud, updatePips } from '../../src/ui/hud.js';
import { loadPage, byId } from './page.js';

const fighter = (id, over = {}) => ({
  id,
  hp: 1000,
  ghostHp: 1000,
  ghostDelay: 0,
  fury: 20,
  guard: 100,
  combo: 0,
  comboTimer: 0,
  comboDmg: 0,
  wins: 0,
  ...over,
});

const match = (over = {}) => ({
  screen: 'fight',
  mode: 'two',
  phase: 'playing',
  round: 1,
  roundTimer: 59.2,
  tutorial: { moved: false, attacked: false, guarded: false, timer: 0, step: -1 },
  fighters: [fighter(0), fighter(1)],
  ...over,
});

beforeEach(loadPage);

test('scales the health, fury and guard bars', () => {
  const state = match();
  Object.assign(state.fighters[0], { hp: 500, fury: 45, guard: -5 });
  updateHud(state, 0.016, false);
  expect(byId('p1-hp').style.transform).toBe('scaleX(0.5)');
  expect(byId('p1-fury').style.transform).toBe('scaleX(0.45)');
  expect(byId('p1-guard').style.transform).toBe('scaleX(0)');
  expect(byId('p1-fury-label').textContent).toBe('FURY 45');
});

test('ghost bar waits, then drains towards the health', () => {
  const state = match();
  const kai = state.fighters[0];
  updateHud(state, 0.1, false);
  kai.hp = 800;
  updateHud(state, 0.1, false);
  expect(kai.ghostHp).toBe(1000);
  updateHud(state, 0.4, false);
  expect(kai.ghostHp).toBe(832);
});

test('full fury shows overdrive ready', () => {
  const state = match();
  state.fighters[1].fury = 100;
  updateHud(state, 0.016, false);
  expect(byId('p2-fury-label').textContent).toBe('OVERDRIVE READY');
  expect(byId('p2-fury-wrap').classList.contains('full')).toBe(true);
});

test('combo badge shows from two hits and ranks the chain', () => {
  const state = match();
  Object.assign(state.fighters[0], { combo: 4, comboTimer: 1, comboDmg: 210 });
  updateHud(state, 0.016, false);
  const badge = byId('combo0');
  expect(badge.classList.contains('show')).toBe(true);
  expect(badge.querySelector('.combo-num').textContent).toBe('4');
  expect(badge.querySelector('.combo-rank').textContent).toBe('BRUTAL');
  expect(badge.querySelector('.combo-dmg').textContent).toBe('210 DMG');
  state.fighters[0].comboTimer = 0;
  updateHud(state, 0.016, false);
  expect(badge.classList.contains('show')).toBe(false);
});

test('timer turns low and the third round is the final round', () => {
  updateHud(match({ roundTimer: 9.5, round: 3 }), 0.016, false);
  expect(byId('timer').textContent).toBe('10');
  expect(byId('timer').classList.contains('low')).toBe(true);
  expect(byId('round-label').textContent).toBe('FINAL ROUND');
});

test('does nothing on the title screen', () => {
  updateHud(match({ screen: 'title', roundTimer: 5 }), 0.016, false);
  expect(byId('timer').textContent).toBe('60');
});

test('pips show the rounds won', () => {
  updatePips([fighter(0, { wins: 2 }), fighter(1, { wins: 1 })]);
  expect(byId('p1-pips').querySelectorAll('.pip.won')).toHaveLength(2);
  expect(byId('p2-pips').querySelectorAll('.pip.won')).toHaveLength(1);
});
