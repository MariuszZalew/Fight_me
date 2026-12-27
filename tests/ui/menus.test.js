// @vitest-environment jsdom
// Tests for menu buttons, screen switching, settings labels and the controls help.
import { test, expect, beforeEach, vi } from 'vitest';
import {
  bindMenus,
  showMenuSelections,
  showSettings,
  showFightScreens,
  showTitleScreens,
  showResultScreen,
  setPauseOnline,
  setPauseVisible,
  setTouchControlsVisible,
} from '../../src/ui/menus.js';
import { FIGHTER_PROFILES } from '../../src/config/fighters.js';
import { renderControls } from '../../src/ui/controls-help.js';
import { loadPage, byId } from './page.js';

const hidden = (id) => byId(id).classList.contains('hidden');

beforeEach(loadPage);

test('buttons call their handlers and play the click first', () => {
  const calls = [];
  const names = [
    'start',
    'title',
    'resume',
    'restart',
    'quit',
    'pause',
    'mute',
    'quality',
    'fullscreen',
  ];
  const handlers = Object.fromEntries(names.map((name) => [name, () => calls.push(name)]));
  bindMenus({
    ...handlers,
    click: () => calls.push('click'),
    selectMode: (mode) => calls.push(mode),
    selectDifficulty: (difficulty) => calls.push(difficulty),
  });
  byId('btn-start').click();
  byId('btn-rematch').click();
  byId('btn-close-pause').click();
  byId('btn-sound-pause').click();
  document.querySelector('[data-mode="two"]').click();
  document.querySelector('[data-diff="master"]').click();
  expect(calls).toEqual([
    'click',
    'start',
    'click',
    'start',
    'click',
    'resume',
    'click',
    'mute',
    'click',
    'two',
    'click',
    'master',
  ]);
  expect(byId('btn-pause').innerHTML).toContain('<rect');
});

test('two player mode dims and disables the difficulty buttons', () => {
  showMenuSelections('two', 'master', false);
  expect(document.querySelector('[data-mode="two"]').classList.contains('active')).toBe(true);
  expect(document.querySelector('[data-diff="master"]').classList.contains('active')).toBe(true);
  expect(document.querySelector('[data-diff="master"]').disabled).toBe(true);
  expect(byId('difficulty-row').classList.contains('dimmed')).toBe(true);
});

test('touch devices hide the two player button', () => {
  showMenuSelections('solo', 'warrior', true);
  expect(document.querySelector('[data-mode="two"]').classList.contains('hidden')).toBe(true);
});

test('online mode swaps difficulty and start for the online panel', () => {
  showMenuSelections('online', 'warrior', true);
  const ids = ['difficulty-row', 'btn-start', 'online-panel'];
  expect(document.querySelector('[data-mode="online"]').classList.contains('active')).toBe(true);
  expect(ids.map(hidden)).toEqual([true, true, false]);
  showMenuSelections('solo', 'warrior', false);
  expect(ids.map(hidden)).toEqual([false, false, true]);
  expect(document.querySelector('[data-diff="warrior"]').disabled).toBe(false);
});

test('the online menu says that the fight goes on, local play gets its texts back', () => {
  const texts = () => [
    byId('pause-kicker').textContent,
    byId('pause-title').textContent,
    byId('pause-hint').textContent,
    byId('btn-resume').textContent,
    byId('btn-quit').textContent,
    byId('pause-screen').getAttribute('aria-label'),
    byId('btn-pause').getAttribute('aria-label'),
    byId('btn-close-pause').getAttribute('aria-label'),
  ];
  const local = texts();
  setPauseOnline(true);
  expect(hidden('btn-restart')).toBe(true);
  expect(texts()).toEqual([
    'THE FIGHT GOES ON',
    'MENU',
    'ESC / P TO CLOSE',
    'BACK TO FIGHT',
    'LEAVE MATCH',
    'Match menu',
    'Open menu',
    'Close menu',
  ]);
  setPauseOnline(false);
  expect(hidden('btn-restart')).toBe(false);
  expect(texts()).toEqual(local);
});

test('settings labels follow mute and quality', () => {
  showSettings(true, 'low');
  expect(byId('btn-sound-title').textContent).toBe('SOUND OFF');
  expect(byId('btn-mute').getAttribute('aria-label')).toBe('Unmute audio');
  expect(byId('btn-quality-pause').textContent).toBe('FX: LITE');
  showSettings(false, 'high');
  expect(byId('btn-sound-pause').textContent).toBe('SOUND ON');
  expect(byId('btn-quality-title').textContent).toBe('FX: HIGH');
});

test('screens switch between title, fight, pause and result', () => {
  showFightScreens();
  expect(document.body.classList.contains('in-fight')).toBe(true);
  expect([hidden('title-screen'), hidden('hud')]).toEqual([true, false]);
  setPauseVisible(true);
  expect(hidden('pause-screen')).toBe(false);
  setTouchControlsVisible(true);
  expect(hidden('touch-controls')).toBe(false);
  showResultScreen();
  expect([hidden('result-screen'), hidden('touch-controls')]).toEqual([false, true]);
  showTitleScreens();
  expect(document.body.classList.contains('in-fight')).toBe(false);
  expect([hidden('title-screen'), hidden('result-screen'), hidden('pause-screen')]).toEqual([
    false,
    true,
    true,
  ]);
  expect([hidden('hud'), hidden('tutorial-strip')]).toEqual([true, true]);
});

test('controls help lists solo keys and career stats', () => {
  renderControls('solo', { bestCombo: 7, wins: 2 });
  expect(byId('controls-grid').querySelectorAll('.ctrl-pill')).toHaveLength(8);
  expect(byId('pause-controls').innerHTML).toBe(byId('controls-grid').innerHTML);
  expect(byId('career-stats').textContent).toBe('BEST COMBO 7 HITS   •   SOLO VICTORIES 2');
});

test('controls help shows the solo keys in online mode', () => {
  renderControls('online', { bestCombo: 0, wins: 0 });
  expect(byId('controls-grid').querySelectorAll('.ctrl-pill')).toHaveLength(8);
});

test('controls help lists both players in two player mode', () => {
  renderControls('two', { bestCombo: 0, wins: 0 });
  const heads = [...byId('controls-grid').querySelectorAll('.ctrl-head')];
  expect(heads.map((head) => head.textContent)).toEqual([
    `P1 · ${FIGHTER_PROFILES[0].name}`,
    `P2 · ${FIGHTER_PROFILES[1].name}`,
  ]);
});
