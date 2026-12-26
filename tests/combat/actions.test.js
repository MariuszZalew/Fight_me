// Checks move starts, chaining, fury costs, dash invulnerability and overdrive.
import { test, expect, describe } from 'vitest';
import { startFight, stepUntil, stepFor } from '../match/make-match.js';
import { startDash, startMove, tryStartAction, warnFury } from '../../src/combat/actions.js';
import { resolveHit } from '../../src/combat/hits.js';
import { MOVES, OVERDRIVE_FINISHER } from '../../src/config/moves.js';
import { STEP } from '../../src/config/constants.js';

function duel() {
  const setup = startFight();
  setup.p1.x = 0;
  setup.p2.x = 1.5;
  return setup;
}

describe('starting actions', () => {
  test('light starts a jab on the ground and an air kick in the air', () => {
    const { match, input, p1 } = duel();
    input.pushAction(0, 'light');
    match.step(STEP);
    expect(p1.move).toBe(MOVES.jab);
    p1.state = 'idle';
    p1.grounded = false;
    p1.y = 2;
    input.pushAction(0, 'light');
    match.step(STEP);
    expect(p1.move).toBe(MOVES.air);
  });

  test('the light chain goes jab, cross, kick', () => {
    const { match, input, p1, p2, calls } = duel();
    input.pushAction(0, 'light');
    stepUntil(match, () => p1.moveHitConfirmed);
    input.pushAction(0, 'light');
    stepUntil(match, () => p1.move === MOVES.cross);
    stepUntil(match, () => p1.moveHitConfirmed);
    input.pushAction(0, 'light');
    stepUntil(match, () => p1.move === MOVES.kick);
    stepUntil(match, () => p1.moveHitConfirmed);
    expect(p1.combo).toBe(3);
    expect(p2.hp).toBe(1000 - 50 - 57 - 78);
    expect(calls('moveSwung')).toHaveLength(3);
  });

  test('special costs 30 fury and fires a projectile after startup', () => {
    const { match, input, p1, p2, names } = duel();
    p2.x = 6;
    p1.fury = 35;
    input.pushAction(0, 'special');
    match.step(STEP);
    expect([p1.fury, p1.aura, p1.stats.specials]).toEqual([5, 0.9, 1]);
    stepUntil(match, () => p1.projSpawned);
    expect(p1.aura).toBe(0.7);
    expect(match.projectiles.filter((p) => p.active)).toHaveLength(1);
    expect(match.projectiles[0]).toMatchObject({ owner: 0, color: p1.color, life: 1.8 - STEP });
    expect(names().filter((n) => n === 'projectileSpawned' || n === 'fireballCast')).toEqual([
      'projectileSpawned',
      'fireballCast',
    ]);
  });

  test('without fury the action is denied and warned once per 0.9 s', () => {
    const { match, input, p1, calls } = duel();
    input.pushAction(0, 'special');
    match.step(STEP);
    expect(p1.state).toBe('idle');
    expect(calls('furyDenied')).toEqual([[p1, 30]]);
    warnFury(match, p1, 100);
    expect(calls('furyDenied')).toHaveLength(1);
    match.time += 0.91;
    warnFury(match, p1, 100);
    expect(calls('furyDenied')).toHaveLength(2);
  });

  test('tryStartAction refuses unaffordable actions', () => {
    const { match, p1 } = duel();
    expect(tryStartAction(match, p1, 'ult')).toBe(false);
    expect(tryStartAction(match, p1, 'special')).toBe(false);
    expect(tryStartAction(match, p1, 'jump')).toBe(false);
    expect(tryStartAction(match, p1, 'heavy')).toBe(true);
    expect(p1.move).toBe(MOVES.heavy);
  });

  test('jump leaves the ground and landing is reported', () => {
    const { match, input, p1, calls } = duel();
    input.pushAction(0, 'jump');
    match.step(STEP);
    expect(p1.grounded).toBe(false);
    expect(p1.vy).toBeCloseTo(12.4 - 27 * STEP, 10);
    expect(calls('jumped')).toEqual([[p1]]);
    stepUntil(match, () => p1.grounded);
    expect(p1.y).toBe(0);
    expect(calls('landed')).toEqual([[p1]]);
  });

  test('dash gives invulnerability frames', () => {
    const { match, p1, p2, calls } = duel();
    startDash(match, p2, 1);
    expect([p2.state, p2.dashCd, p2.invuln, p2.vx, p2.facing]).toEqual(['dash', 0.5, 0.13, 16, -1]);
    expect(calls('dashed')).toEqual([[p2]]);
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('miss');
    stepFor(match, 0.15);
    expect(p2.invuln).toBe(0);
    expect(resolveHit(match, p1, p2, MOVES.jab, p1.x, false)).toBe('hit');
  });
});

describe('overdrive', () => {
  test('start sets the cinematic and pays the fury', () => {
    const { match, p1, calls } = duel();
    p1.fury = 100;
    startMove(match, p1, 'ult');
    expect(match.cinematic).toEqual({ owner: 0, timer: 0.98 });
    expect([p1.fury, p1.invuln, p1.aura]).toEqual([0, 0.3, 1.5]);
    expect(calls('overdriveStarted')).toEqual([[p1]]);
  });

  test('five pulses, the last one is the finisher', () => {
    const { match, input, p1, p2, calls } = duel();
    p1.fury = 100;
    input.pushAction(0, 'ult');
    stepUntil(match, () => p1.ultPulses === 5);
    expect(calls('overdrivePulsed').map((c) => c.slice(1))).toEqual([
      [0, false],
      [1, false],
      [2, false],
      [3, false],
      [4, true],
    ]);
    const hits = calls('hit').map(([event]) => event);
    expect(hits.every((event) => event.isPulse)).toBe(true);
    expect(hits.at(-1).move.dmg).toBe(112);
    expect(p2.hp).toBeLessThan(1000 - 112);
  });

  test('pulses hit with the move of the fighter', () => {
    const { match, p1, calls } = duel();
    startMove(match, p1, 'ult');
    const move = { ...MOVES.ult, id: 'storm', dmg: 10 };
    p1.move = move;
    stepUntil(match, () => p1.ultPulses === 1);
    expect(calls('hit')[0][0].move).toBe(move);
    stepUntil(match, () => p1.ultPulses === 5);
    expect(calls('hit').at(-1)[0].move).toEqual({ ...move, ...OVERDRIVE_FINISHER });
  });
});
