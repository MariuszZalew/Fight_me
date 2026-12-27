// @vitest-environment jsdom
// Tests for announcements, toast, overdrive banner, screen flash, popups and the result screen.
import { test, expect, beforeEach, vi } from 'vitest';
import { PerspectiveCamera } from 'three';
import { Announcer } from '../../src/ui/announcer.js';
import { Popups } from '../../src/ui/popups.js';
import { renderResult, showRematchState } from '../../src/ui/result-screen.js';
import { loadPage, byId } from './page.js';

beforeEach(loadPage);

test('announcement sets both lines and its duration', () => {
  new Announcer().announce('ROUND 2', 'RAISE THE HEAT', 1.25);
  expect(byId('announce-main').textContent).toBe('ROUND 2');
  expect(byId('announce-sub').textContent).toBe('RAISE THE HEAT');
  expect(byId('announce').style.getPropertyValue('--dur')).toBe('1.25s');
  expect(byId('announce').classList.contains('pop')).toBe(true);
});

test('toast disappears after 2.2 seconds', () => {
  vi.useFakeTimers();
  new Announcer().showToast('hello');
  expect(byId('toast').classList.contains('show')).toBe(true);
  vi.advanceTimersByTime(2200);
  expect(byId('toast').classList.contains('show')).toBe(false);
  vi.useRealTimers();
});

test('overdrive banner shows with the letterbox and hides again', () => {
  const announcer = new Announcer();
  announcer.showUltBanner('SOLAR OVERDRIVE', 'KAI • CELESTIAL JUDGEMENT');
  expect(byId('ult-title').textContent).toBe('SOLAR OVERDRIVE');
  expect(document.body.classList.contains('in-cinematic')).toBe(true);
  announcer.hideUltBanner();
  expect(document.body.classList.contains('in-cinematic')).toBe(false);
  expect(byId('ult-banner').classList.contains('show')).toBe(false);
});

test('screen flash keeps the strongest alpha and fades out', () => {
  const announcer = new Announcer();
  announcer.flash('1,2,3', 0.4);
  announcer.flash('4,5,6', 0.1);
  announcer.updateFlash(0.05);
  expect(byId('fx-flash').style.opacity).toBe('0.23');
  expect(byId('fx-flash').style.background).toBe('rgb(4, 5, 6)');
  announcer.updateFlash(1);
  expect(byId('fx-flash').style.opacity).toBe('0');
});

test('popups use a ring of twelve elements, rise and expire', () => {
  const popups = new Popups(byId('popup-layer'));
  const camera = new PerspectiveCamera(43, 1, 0.1, 320);
  camera.position.set(0, 0, 10);
  camera.updateMatrixWorld();
  expect(byId('popup-layer').children).toHaveLength(12);
  popups.spawn('PARRY!', 0, 0, '#5efcf5');
  const element = byId('popup-layer').firstElementChild;
  expect(element.textContent).toBe('PARRY!');
  popups.update(0.1, camera, 800, 600);
  expect(element.style.transform).toContain('translate(400px,');
  popups.update(1, camera, 800, 600);
  expect(element.style.opacity).toBe('0');
  popups.spawn('AGAIN', 0, 0, '#fff');
  popups.clear();
  expect(byId('popup-layer').children[1].style.opacity).toBe('0');
});

const stats = { maxCombo: 3, parries: 1, damage: 200, specials: 2 };
const fighters = [
  { name: 'KAI', title: 'SOLARIS VANGUARD', cssColor: '#28f5ec', wins: 1, stats },
  { name: 'RAZ', title: 'CRIMSON WRAITH', cssColor: '#ff4b24', wins: 2, stats },
];

test('result screen names the winner and lists both fighters', () => {
  renderResult(fighters, 1);
  expect(byId('result-title').textContent).toBe('RAZ WINS');
  expect(byId('result-title').style.color).toBe('rgb(255, 107, 74)');
  expect(byId('result-sub').textContent).toBe('CRIMSON WRAITH  •  MATCH 1 — 2');
  expect(byId('result-stats').querySelectorAll('.stat-col')).toHaveLength(2);
  expect(byId('result-stats').textContent).toContain('3 hits');
});

test('online result tells the local player victory or defeat', () => {
  renderResult(fighters, 1, 1);
  expect(byId('result-title').textContent).toBe('VICTORY');
  expect(byId('result-sub').textContent).toBe('RAZ WINS  •  MATCH 1 — 2');
  const winnerColor = byId('result-title').style.color;
  renderResult(fighters, 1, 0);
  expect(byId('result-title').textContent).toBe('DEFEAT');
  expect(byId('result-title').style.color).not.toBe(winnerColor);
});

test('rematch button follows what both players asked for', () => {
  const button = byId('btn-rematch');
  const localText = button.textContent;
  const state = () => [button.textContent, button.disabled, byId('rematch-status').textContent];
  showRematchState('requested');
  expect(state()).toEqual(['WAITING FOR OPPONENT…', true, '']);
  showRematchState('wanted');
  expect(state()).toEqual(['ACCEPT REMATCH', false, 'Your opponent wants a rematch.']);
  showRematchState('gone', 'The connection dropped.');
  expect(state()).toEqual(['REMATCH', true, 'The connection dropped.']);
  showRematchState('ready');
  expect(state()).toEqual([localText, false, '']);
});
