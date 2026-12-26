// Checks match flow: intro, rounds, time up, double KO, best of three, pause, title.
import { test, expect, describe } from 'vitest';
import { makeMatch, startFight, stepUntil, stepFor } from './make-match.js';
import { createNullFeedback, FEEDBACK_METHODS } from '../../src/match/null-feedback.js';
import { STEP } from '../../src/config/constants.js';
import { MOVES } from '../../src/config/moves.js';

const knockOut = (fighter) => Object.assign(fighter, { hp: 0, state: 'ko' });

describe('null feedback', () => {
  test('has a no-op for every listed method', () => {
    const feedback = createNullFeedback();
    for (const name of FEEDBACK_METHODS) expect(feedback[name]()).toBe(undefined);
  });
});

describe('setup', () => {
  test('a new match waits on the title screen with the attract fighters placed', () => {
    const { match, p1, p2, log } = makeMatch();
    expect(log).toEqual([]);
    expect(match).toMatchObject({
      screen: 'title',
      phase: 'idle',
      paused: false,
      round: 1,
      roundTimer: 60,
      timeScale: 1,
      time: 0,
      cinematic: null,
      tutorial: { moved: false, attacked: false, guarded: false, timer: 0, step: -1 },
    });
    expect(match.projectiles).toHaveLength(10);
    expect([p1.x, p1.facing, p1.fury]).toEqual([-1.7, 1, 80]);
    expect([p2.x, p2.facing, p2.hp]).toEqual([1.7, -1, 1000]);
  });

  test('startMatch records settings and starts round one', () => {
    const { match, input, save, names } = makeMatch({ difficulty: 'master' });
    match.startMatch();
    expect(save.difficulty).toBe('master');
    expect(input.mode).toBe('two');
    expect([match.screen, match.phase, match.phaseTimer]).toEqual(['fight', 'intro', 1.95]);
    expect(names()).toEqual(['matchStarted', 'fieldCleared', 'roundStarted', 'pipsChanged']);
  });

  test('the intro turns into playing at 0.75 s left', () => {
    const { match, p1, names, log } = makeMatch();
    match.startMatch();
    log.length = 0;
    const steps = stepUntil(match, () => match.phase === 'playing');
    expect([72, 73]).toContain(steps);
    expect(p1.state).toBe('idle');
    expect(names()).toEqual(['fightStarted']);
    expect(match.roundTimer).toBe(60);
  });
});

describe('round flow', () => {
  test('a KO ends the round, awards it and starts the next one', () => {
    const { match, p1, p2, calls } = startFight();
    p1.fury = 90;
    knockOut(p2);
    match.step(STEP);
    expect([match.phase, match.roundWinner, match.timeScale, match.slowmoTimer]).toEqual([
      'roundEnd',
      0,
      0.24,
      1.25,
    ]);
    expect(calls('roundEnded')).toEqual([['K.O.']]);
    stepUntil(match, () => p1.wins === 1);
    expect(calls('roundAwarded')).toEqual([[0]]);
    expect(p1.state).toBe('win');
    stepUntil(match, () => match.phase === 'intro');
    expect([match.round, p1.hp, p2.hp, p1.fury, p2.fury]).toEqual([2, 1000, 1000, 45, 20]);
  });

  test('time up goes to the fighter with more health', () => {
    const { match, p1, p2, calls } = startFight();
    p1.hp = 900;
    p2.hp = 800;
    match.roundTimer = 0.01;
    match.step(STEP);
    expect([match.phase, match.roundTimer, match.roundWinner]).toEqual(['roundEnd', 0, 0]);
    expect(calls('roundEnded')).toEqual([['TIME UP']]);
  });

  test('a double KO awards nothing and replays the round', () => {
    const { match, p1, p2, calls } = startFight();
    knockOut(p1);
    knockOut(p2);
    match.step(STEP);
    expect(match.roundWinner).toBe(null);
    expect(calls('roundEnded')).toEqual([['DOUBLE K.O.']]);
    stepUntil(match, () => match.phase === 'intro');
    expect(calls('roundAwarded')).toEqual([[null]]);
    expect([match.round, p1.wins, p2.wins]).toEqual([1, 0, 0]);
  });

  test('two round wins take the match and fill the save', () => {
    const { match, save, p1, p2, calls } = startFight({ mode: 'solo' });
    match.cpuFrozen = true;
    match.forceRoundWin(0);
    expect([p2.hp, p2.state, p2.vy, p2.grounded]).toEqual([0, 'ko', 8, false]);
    stepUntil(match, () => match.phase === 'intro');
    stepUntil(match, () => match.phase === 'playing');
    p1.stats.maxCombo = 4;
    match.forceRoundWin(0);
    stepUntil(match, () => match.phase === 'matchEnd');
    expect(calls('matchEnded')).toEqual([[0]]);
    expect(match.screen).toBe('fight');
    stepUntil(match, () => match.screen === 'result');
    expect(match.resultShown).toBe(true);
    expect(calls('resultShown')).toEqual([[0]]);
    expect(save).toMatchObject({ wins: 1, bestCombo: 4 });
  });

  test('the solo best combo ignores the combos of the CPU', () => {
    const { match, save, p2 } = startFight({ mode: 'solo' });
    p2.stats.maxCombo = 9;
    match.showResult(1);
    expect(save.bestCombo).toBe(0);
  });

  test('time up ends the step: a strike in the same step changes nothing', () => {
    const { match, p1, p2, calls } = startFight();
    Object.assign(p1, { x: 0, hp: 60 });
    Object.assign(p2, { x: 1.5, hp: 50, facing: -1, state: 'attack', move: MOVES.heavy });
    p2.moveTime = MOVES.heavy.startup;
    match.roundTimer = 0.01;
    match.step(STEP);
    expect([match.roundWinner, p1.hp, p1.state]).toEqual([0, 60, 'idle']);
    expect(calls('hit')).toEqual([]);
  });

  test('forceRoundWin only works while playing', () => {
    const { match, p2 } = makeMatch();
    match.startMatch();
    match.forceRoundWin(0);
    expect(p2.hp).toBe(1000);
  });
});

describe('pause, title and attract mode', () => {
  test('setPaused applies only during a fight and releases the keys', () => {
    const { match, input } = makeMatch();
    expect(match.setPaused(true)).toBe(false);
    match.startMatch();
    input.held.add('KeyA');
    expect(match.setPaused(true)).toBe(true);
    expect(match.paused).toBe(true);
    expect(input.held.size).toBe(0);
    expect(match.setPaused(false)).toBe(true);
    expect(match.paused).toBe(false);
  });

  test('keys pressed in the pause menu are dropped on resume', () => {
    const { match, input } = startFight();
    match.setPaused(true);
    input.pushAction(0, 'heavy');
    match.setPaused(false);
    expect(input.consume(0, ['heavy'])).toBeNull();
  });

  test('showTitle resets the field', () => {
    const { match, p1, p2, names } = startFight();
    match.cinematic = { owner: 0, timer: 1 };
    match.projectiles[0].active = true;
    match.showTitle();
    expect([match.screen, match.phase, match.cinematic, match.attractTimer]).toEqual([
      'title',
      'idle',
      null,
      0,
    ]);
    expect(match.projectiles[0].active).toBe(false);
    expect([p1.x, p2.x, p1.fury, p1.state]).toEqual([-1.7, 1.7, 80, 'idle']);
    expect(names()).toEqual(['fieldCleared', 'titleShown']);
  });

  test('the attract fight refills both fighters after 14 s', () => {
    const { match, p1, calls } = makeMatch();
    match.resetAttract(true);
    match.attractTimer = 14;
    p1.hp = 500;
    match.step(STEP);
    expect([p1.hp, p1.ghostHp, match.attractTimer]).toEqual([1000, 1000, 0]);
    expect(calls('attractRecovered')).toHaveLength(2);
    stepFor(match, 2);
    expect(match.phase).toBe('idle');
  });
});

describe('tutorial progress', () => {
  test('records moving, attacking and guarding of player one', () => {
    const { match, input } = startFight();
    input.held.add('KeyD');
    stepFor(match, 0.2);
    input.held.delete('KeyD');
    input.held.add('KeyS');
    stepFor(match, 0.1);
    input.held.delete('KeyS');
    input.pushAction(0, 'light');
    stepFor(match, 0.1);
    expect(match.tutorial).toMatchObject({ moved: true, attacked: true, guarded: true });
    expect(match.tutorial.timer).toBeCloseTo(0.4, 6);
  });
});
