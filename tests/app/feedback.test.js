// @vitest-environment jsdom
// Tests that each combat event reaches effects, audio, popups and camera as in the original game.
import { test, expect, beforeEach } from 'vitest';
import { createFeedback } from '../../src/app/feedback.js';
import { FEEDBACK_METHODS } from '../../src/match/null-feedback.js';
import { loadPage, byId } from '../ui/page.js';
import { createFakeGame } from './fake-game.js';

let game;
let feedback;
let log;
beforeEach(() => {
  loadPage();
  ({ game, log } = createFakeGame());
  feedback = createFeedback(game);
});

const names = () => log.map(([name]) => name);
const calls = (wanted) => log.filter(([name]) => name === wanted).map(([, ...args]) => args);

test('implements every feedback method', () => {
  for (const name of FEEDBACK_METHODS) expect(typeof feedback[name], name).toBe('function');
});

test('parry keeps the order of effects, sound, flash and popup', () => {
  feedback.parried(game.match.fighters[1]);
  expect(names()).toEqual(['ring', 'burst', 'effects.flash', 'audio.parry', 'flash', 'popup']);
  expect(game.cameraRig.trauma).toBe(0.42);
  expect(calls('popup')[0]).toEqual(['PARRY!', 2, 2.85, '#5efcf5']);
});

test('a heavy melee hit sparks, rings, slashes and shakes harder', () => {
  const [attacker, defender] = game.match.fighters;
  const move = { id: 'heavy', heavy: true, dmg: 90, hitY: 1.2 };
  feedback.hit({ attacker, defender, move, isProjectile: false, isPulse: false, isCounter: false });
  expect(names()).toEqual([
    'burst',
    'burst',
    'effects.flash',
    'ring',
    'slash',
    'audio.hit',
    'flash',
  ]);
  expect(calls('burst')[0]).toEqual([0, 1.2, 0.25, 30, 0xffb347, 13, 0.085, 15, 0.42]);
  expect(calls('slash')[0]).toEqual([-0.4, 1.2, 0, 1, 0x28f5ec, true, 0.65]);
  expect(calls('flash')[0]).toEqual(['255,120,50', 0.1]);
  expect(game.cameraRig.trauma).toBe(0.5);
});

test('projectile counter hits skip the slash and call out the counter', () => {
  const [attacker, defender] = game.match.fighters;
  const move = { id: 'special', dmg: 90, hitY: 1.3 };
  feedback.hit({ attacker, defender, move, isProjectile: true, isPulse: false, isCounter: true });
  expect(names()).not.toContain('slash');
  expect(calls('burst')[0][0]).toBe(2);
  expect(calls('popup')[0][0]).toBe('COUNTER!');
});

test('weak overdrive pulses make no flash or ring, the finisher flashes', () => {
  const [attacker, defender] = game.match.fighters;
  const hit = { attacker, defender, isProjectile: false, isPulse: true, isCounter: false };
  feedback.hit({ ...hit, move: { id: 'ult', heavy: true, dmg: 45, hitY: 1.2 } });
  expect(names()).not.toContain('effects.flash');
  expect(names()).not.toContain('ring');
  feedback.hit({ ...hit, move: { id: 'ult', heavy: true, dmg: 112, hitY: 1.2 } });
  expect(calls('effects.flash')[0].slice(4)).toEqual([2.6, 0.16]);
});

test('knock out stops the cinematic, shakes and announces', () => {
  document.body.classList.add('in-cinematic');
  game.match.fighters[1].hp = 0;
  feedback.roundEnded('K.O.');
  expect(names()).toEqual(['hideUltBanner', 'audio.ko', 'flash', 'ring', 'announce']);
  expect(calls('ring')[0][0]).toBe(2);
  expect(game.cameraRig.trauma).toBe(0.95);
  expect(document.body.classList.contains('in-cinematic')).toBe(false);
});

test('time up announces without shaking', () => {
  feedback.roundEnded('TIME UP');
  expect(names()).toEqual(['hideUltBanner', 'audio.announce', 'announce']);
  expect(calls('announce')[0]).toEqual(['TIME UP', '', 1.5]);
});

test('no popups on the title screen', () => {
  game.match.screen = 'title';
  feedback.wallBounced(game.match.fighters[0], 1);
  expect(names()).not.toContain('popup');
  expect(names()).toContain('audio.hit');
});

test('denied fury pops up and shakes the meter', () => {
  feedback.furyDenied(game.match.fighters[1], 30);
  expect(calls('popup')[0][0]).toBe('30 FURY NEEDED');
  expect(byId('p2-fury-wrap').classList.contains('denied')).toBe(true);
});

test('clearing the field hides projectiles, effects, banner and popups', () => {
  game.effects.projVisuals[0].group.visible = true;
  feedback.fieldCleared();
  expect(game.effects.projVisuals[0].group.visible).toBe(false);
  expect(names()).toEqual(['effects.clear', 'hideUltBanner', 'popups.clear']);
});

test('match start switches music, saves and shows the fight screens', () => {
  feedback.matchStarted();
  expect(game.audio.mode).toBe('fight');
  expect(names()).toEqual(['audio.unlock', 'persist', 'updateTouchVisibility']);
  expect(byId('hud').classList.contains('hidden')).toBe(false);
});

test('result and title screens switch the music back', () => {
  game.audio.mode = 'fight';
  feedback.resultShown(0);
  expect(names()).toContain('persist');
  expect(byId('result-screen').classList.contains('hidden')).toBe(false);
  expect(game.audio.mode).toBe('title');
  feedback.titleShown();
  expect(names()).toContain('cameraRig.resetYaw');
  expect(byId('title-screen').classList.contains('hidden')).toBe(false);
});

test('equal health at time up is announced as a draw, not a double knock out', () => {
  feedback.roundAwarded(null);
  expect(calls('announce')[0][0]).toBe('DRAW');
  log.length = 0;
  for (const fighter of game.match.fighters) fighter.hp = 0;
  feedback.roundAwarded(null);
  expect(calls('announce')[0][0]).toBe('DOUBLE K.O.');
});
