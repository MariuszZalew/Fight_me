// Checks hit resolution: damage, block, parry, guard break, counter, KO.
import { test, expect, describe } from 'vitest';
import { startFight } from '../match/make-match.js';
import { meleeCheck, resolveHit } from '../../src/combat/hits.js';
import { MOVES } from '../../src/config/moves.js';

function duel() {
  const setup = startFight();
  setup.p1.x = 0;
  setup.p2.x = 1.5;
  return setup;
}

function guard(fighter, blockTime) {
  fighter.state = 'block';
  fighter.blockTime = blockTime;
}

describe('clean hits', () => {
  test('damage, fury, combo, hitstun and hitstop', () => {
    const { match, p1, p2, calls } = duel();
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('hit');
    expect(p2.hp).toBe(950);
    expect(p1.fury).toBe(28);
    expect(p2.fury).toBe(20 + 50 * 0.085);
    expect([p1.combo, p1.comboTimer, p1.comboDmg]).toEqual([1, 1.15, 50]);
    expect(p1.stats).toMatchObject({ damage: 50, maxCombo: 1 });
    expect([p2.state, p2.stun, p2.vx, p2.facing, p2.flash]).toEqual(['hitstun', 0.3, 2.3, -1, 1]);
    expect(p2.guardDelay).toBe(1.4);
    expect(match.hitstop).toBe(0.042);
    expect(calls('hit')[0][0]).toMatchObject({
      attacker: p1,
      defender: p2,
      move: MOVES.jab,
      isProjectile: false,
      isPulse: false,
      isCounter: false,
    });
  });

  test('combo damage scales down with a floor of 38%', () => {
    const { match, p1, p2 } = duel();
    p2.state = 'hitstun';
    p1.combo = 1;
    resolveHit(match, p1, p2, MOVES.cross, p1.x, false);
    expect(p2.hp).toBe(1000 - 57);
    resolveHit(match, p1, p2, MOVES.kick, p1.x, false);
    expect(p2.hp).toBe(943 - 78);
    p1.combo = 30;
    resolveHit(match, p1, p2, MOVES.heavy, p1.x, false);
    expect(p2.hp).toBe(865 - 50);
  });

  test('a new combo restarts its damage total', () => {
    const { match, p1, p2 } = duel();
    resolveHit(match, p1, p2, MOVES.jab, p1.x, false);
    p2.state = 'idle';
    resolveHit(match, p1, p2, MOVES.jab, p1.x, false);
    expect([p1.combo, p1.comboDmg]).toEqual([1, 50]);
  });

  test('counter hit on a move in startup deals 18% more', () => {
    const { match, p1, p2, calls } = duel();
    p2.state = 'attack';
    p2.move = MOVES.heavy;
    p2.moveTime = 0.1;
    resolveHit(match, p1, p2, MOVES.jab, p1.x, false);
    expect(p2.hp).toBe(1000 - 59);
    expect(calls('hit')[0][0].isCounter).toBe(true);
  });

  test('invulnerable and knocked out defenders are missed', () => {
    const { match, p1, p2 } = duel();
    p2.invuln = 0.1;
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('miss');
    p2.invuln = 0;
    p2.state = 'ko';
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('miss');
    expect(p2.hp).toBe(1000);
  });

  test('a lethal hit launches the defender into ko', () => {
    const { match, p1, p2 } = duel();
    p2.hp = 40;
    resolveHit(match, p1, p2, MOVES.jab, p1.x, false);
    expect([p2.hp, p2.state, p2.stun, p2.vy, p2.vx, p2.grounded]).toEqual([
      0,
      'ko',
      99,
      8.2,
      10.5,
      false,
    ]);
  });

  test('meleeCheck respects range and height', () => {
    const { match, p1, p2 } = duel();
    p2.x = 1.9;
    expect(meleeCheck(match, p1, p2, MOVES.jab)).toBe('miss');
    p2.x = 1.5;
    p2.y = 1.4;
    expect(meleeCheck(match, p1, p2, MOVES.jab)).toBe('miss');
    p2.y = 0;
    expect(meleeCheck(match, p1, p2, MOVES.jab)).toBe('hit');
  });
});

describe('guard', () => {
  test('block takes chip damage and pushes both fighters', () => {
    const { match, p1, p2, calls } = duel();
    guard(p2, 0.5);
    expect(resolveHit(match, p1, p2, MOVES.heavy, p1.x, false)).toBe('block');
    expect([p2.hp, p2.guard, p2.guardDelay]).toEqual([984, 58, 1.5]);
    expect(p2.vx).toBe(1 * 11.2 * 0.52);
    expect(p1.vx).toBe(-1.3);
    expect(p1.stats.damage).toBe(16);
    expect(match.hitstop).toBe(0.032);
    expect(calls('blocked')).toEqual([[p2, 1]]);
  });

  test('block does not protect the back', () => {
    const { match, p1, p2 } = duel();
    guard(p2, 0.5);
    p2.facing = 1;
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('hit');
  });

  test('a fresh block parries and stuns the attacker', () => {
    const { match, p1, p2, names } = duel();
    guard(p2, 0.1);
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('parry');
    expect([p2.hp, p2.fury, p2.blockTime, p2.stats.parries]).toEqual([1000, 42, 0.55, 1]);
    expect([p1.state, p1.stun, p1.vx]).toEqual(['hitstun', 0.5, -5.5]);
    expect(match.hitstop).toBe(0.1);
    expect(names()).toEqual(['parried']);
  });

  test('draining the guard breaks it', () => {
    const { match, p1, p2, names } = duel();
    guard(p2, 0.5);
    p2.guard = 40;
    resolveHit(match, p1, p2, MOVES.heavy, p1.x, false);
    expect([p2.guard, p2.state, p2.stun, p2.vx]).toEqual([0, 'guardbreak', 1.2, 7.5]);
    expect(match.hitstop).toBe(0.11);
    expect(names()).toEqual(['blocked', 'guardBroken']);
  });
});
