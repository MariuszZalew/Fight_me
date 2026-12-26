// Checks the seeded maths and the rules that every entry of the tuning tables must follow.
import { test, expect, describe } from 'vitest';
import { createRng } from '../../src/core/rng.js';
import { clamp, smoothstep01 } from '../../src/core/math.js';
import { ARENA_HALF_WIDTH, MAX_FURY, SPECIAL_COST } from '../../src/config/constants.js';
import { MOVES, OVERDRIVE_FINISHER } from '../../src/config/moves.js';
import { DIFFICULTIES } from '../../src/config/difficulties.js';
import { FIGHTER_PROFILES } from '../../src/config/fighters.js';

describe('core', () => {
  test('createRng reproduces the original mulberry32 sequence', () => {
    const rng = createRng(20261226);
    expect([rng(), rng(), rng()]).toEqual([
      0.9716588440351188, 0.2640949599444866, 0.24997869040817022,
    ]);
  });

  test('clamp and smoothstep01', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-5, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(smoothstep01(-1)).toBe(0);
    expect(smoothstep01(0.25)).toBe(0.15625);
    expect(smoothstep01(2)).toBe(1);
  });
});

const NUMERIC_MOVE_FIELDS = [
  ...['dur', 'startup', 'active', 'dmg', 'range', 'hitY', 'vRange', 'kbX', 'kbY', 'launch'],
  ...['stun', 'bstun', 'gd', 'fury', 'lunge'],
];

describe('moves', () => {
  test.each(Object.entries(MOVES))('%s is complete and consistent', (key, move) => {
    expect(move.id).toBe(key);
    expect(move.name).toEqual(expect.any(String));
    expect(move.heavy).toEqual(expect.any(Boolean));
    for (const field of NUMERIC_MOVE_FIELDS) expect(move[field], field).toSatisfy(Number.isFinite);
    expect(move.startup).toBeGreaterThan(0);
    expect(move.active).toBeGreaterThan(0);
    expect(move.startup + move.active).toBeLessThanOrEqual(move.dur);
    expect(move.dmg).toBeGreaterThan(0);
    if (move.next !== null) expect(MOVES).toHaveProperty(move.next);
    if (move.cost !== undefined) {
      expect(move.cost).toBeGreaterThan(0);
      expect(move.cost).toBeLessThanOrEqual(MAX_FURY);
    }
  });

  test('the fury checks of the input match the cost of the moves', () => {
    expect(MOVES.special.cost).toBe(SPECIAL_COST);
    expect(MOVES.ult.cost).toBe(MAX_FURY);
  });

  test('the overdrive finisher only changes known values and hits harder', () => {
    expect(NUMERIC_MOVE_FIELDS).toEqual(expect.arrayContaining(Object.keys(OVERDRIVE_FINISHER)));
    expect(OVERDRIVE_FINISHER.dmg).toBeGreaterThan(MOVES.ult.dmg);
  });
});

describe('difficulties', () => {
  test('the default difficulty exists', () => {
    expect(DIFFICULTIES).toHaveProperty('warrior');
  });

  test.each(Object.entries(DIFFICULTIES))('%s has every CPU setting', (key, profile) => {
    expect(profile.label).toEqual(expect.any(String));
    expect(profile.react).toBeGreaterThan(0);
    expect(profile.ultCd).toBeGreaterThan(0);
    for (const chance of ['aggro', 'block', 'parry', 'combo', 'special', 'antiAir']) {
      expect(profile[chance], chance).toBeGreaterThanOrEqual(0);
      expect(profile[chance], chance).toBeLessThanOrEqual(1);
    }
  });
});

describe('fighter profiles', () => {
  test.each(FIGHTER_PROFILES)('$name is complete', (profile) => {
    expect(FIGHTER_PROFILES[profile.id]).toBe(profile);
    for (const field of ['name', 'title', 'overdriveTitle', 'overdriveSubtitle', 'winSubtitle']) {
      expect(profile[field], field).toMatch(/\S/);
    }
    expect(profile.resultColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(profile.cssColor).toBe(`#${profile.color.toString(16).padStart(6, '0')}`);
    for (const color of ['primary', 'secondary', 'accent', 'trim']) {
      expect(profile.rig[color], color).toSatisfy(Number.isInteger);
    }
  });

  test('both start inside the arena and face each other', () => {
    const [first, second] = FIGHTER_PROFILES;
    expect([first.facing, second.facing]).toEqual([1, -1]);
    for (const place of ['startX', 'attractX']) {
      expect(first[place]).toBeLessThan(second[place]);
      expect(first[place]).toBeGreaterThan(-ARENA_HALF_WIDTH);
      expect(second[place]).toBeLessThan(ARENA_HALF_WIDTH);
    }
  });
});
