// Checks projectile flight, clash, reflection, hits and expiry.
import { test, expect, describe } from 'vitest';
import { startFight } from '../match/make-match.js';
import {
  createProjectiles,
  spawnProjectile,
  updateProjectiles,
} from '../../src/combat/projectiles.js';
import { STEP } from '../../src/config/constants.js';
import { MOVES } from '../../src/config/moves.js';

function duel() {
  const setup = startFight();
  setup.p1.x = -3;
  setup.p2.x = 3;
  for (const fighter of [setup.p1, setup.p2]) fighter.move = MOVES.special;
  return setup;
}

describe('projectiles', () => {
  test('the pool starts inactive', () => {
    const pool = createProjectiles(10);
    expect(pool).toHaveLength(10);
    expect(pool[3]).toEqual({
      active: false,
      idx: 3,
      owner: 0,
      x: 0,
      y: 0,
      vx: 0,
      life: 0,
      trailAcc: 0,
      move: null,
    });
  });

  test('flies forward and leaves a trail every 0.035 s', () => {
    const { match, p1, calls } = duel();
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    expect([shot.x, shot.y, shot.vx]).toEqual([-3 + 0.85, 1.35, 16.5]);
    for (let i = 0; i < 3; i++) updateProjectiles(match, STEP);
    expect(shot.x).toBeCloseTo(-2.15 + 16.5 * 3 * STEP, 10);
    expect(calls('projectileMoved')).toHaveLength(3);
    expect(calls('projectileTrailed')).toHaveLength(1);
  });

  test('opposing projectiles destroy each other', () => {
    const { match, p1, p2, calls } = duel();
    spawnProjectile(match, p1);
    spawnProjectile(match, p2);
    const [first, second] = match.projectiles;
    first.x = -0.3;
    second.x = 0.3;
    updateProjectiles(match, STEP);
    expect(first.active || second.active).toBe(false);
    expect(calls('projectileExploded')).toEqual([
      [second, true],
      [first, true],
    ]);
  });

  test('a fresh guard reflects the projectile', () => {
    const { match, p1, p2, calls } = duel();
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    Object.assign(p2, { state: 'block', blockTime: 0.05 });
    shot.x = 2.3;
    updateProjectiles(match, STEP);
    expect(shot.active).toBe(true);
    expect([shot.owner, shot.life, shot.color]).toEqual([1, 1.6, p2.color]);
    expect(shot.vx).toBe(-16.5 * 1.4);
    expect(shot.x).toBe(2.3 + 16.5 * STEP - 0.95);
    expect(p1.state).toBe('idle');
    expect(calls('projectileReflected')).toEqual([[shot, p2]]);
  });

  test('explodes on the fighter it hits', () => {
    const { match, p1, p2, calls } = duel();
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    shot.x = 2.3;
    updateProjectiles(match, STEP);
    expect(shot.active).toBe(false);
    expect(p2.hp).toBe(1000 - 96);
    expect(calls('hit')[0][0].isProjectile).toBe(true);
    expect(calls('projectileExploded')).toEqual([[shot, true]]);
  });

  test('hits with the move it was fired with, also after a reflection', () => {
    const { match, p1, p2, calls } = duel();
    const move = { ...MOVES.special, id: 'ice', dmg: 10 };
    p1.move = move;
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    p1.move = null;
    Object.assign(p2, { state: 'block', blockTime: 0.05, move: null });
    shot.x = 2.3;
    updateProjectiles(match, STEP);
    expect(shot.owner).toBe(1);
    shot.x = -2.3;
    updateProjectiles(match, STEP);
    expect(p1.hp).toBe(1000 - 10);
    expect(calls('hit')[0][0].move).toBe(move);
  });

  test('fizzles outside the arena', () => {
    const { match, p1, calls } = duel();
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    shot.x = 11.5;
    updateProjectiles(match, STEP);
    expect(shot.active).toBe(false);
    expect(calls('projectileExploded')).toEqual([[shot, false]]);
  });

  test.each(['roundEnd', 'matchEnd'])('hits nobody once the round is decided (%s)', (phase) => {
    const { match, p1, p2 } = duel();
    spawnProjectile(match, p1);
    const shot = match.projectiles[0];
    shot.x = 2.3;
    match.phase = phase;
    updateProjectiles(match, STEP);
    expect([shot.active, p2.hp]).toEqual([true, 1000]);
  });

  test('a full pool spawns nothing', () => {
    const { match, p1, calls } = duel();
    for (let i = 0; i < 11; i++) spawnProjectile(match, p1);
    expect(calls('projectileSpawned')).toHaveLength(10);
  });
});
