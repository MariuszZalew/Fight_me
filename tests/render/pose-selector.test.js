// Pose blending and the pose chosen for each fighter state.
import { test, expect, describe } from 'vitest';
import { MOVES } from '../../src/config/moves.js';
import { POSES, POSE_SIZE, blendPose } from '../../src/render/poses.js';
import { ATTACK_POSES, selectPose } from '../../src/render/pose-selector.js';

const fighter = (changes) => ({
  id: 0,
  state: 'idle',
  move: null,
  moveTime: 0,
  grounded: true,
  vx: 0,
  facing: 1,
  ...changes,
});

const select = (changes, timeVisual = 0) => {
  const out = new Float32Array(POSE_SIZE);
  const stiffness = selectPose(fighter(changes), timeVisual, out);
  return { out, stiffness };
};

describe('poses', () => {
  test('every pose has all joint channels', () => {
    for (const values of Object.values(POSES)) expect(values).toHaveLength(POSE_SIZE);
  });

  test('blendPose interpolates each channel into the output buffer', () => {
    const out = new Float32Array(POSE_SIZE);
    expect(blendPose(POSES.idle, POSES.ko, 0.5, out)).toBe(out);
    expect(out[0]).toBeCloseTo((POSES.idle[0] + POSES.ko[0]) / 2);
    expect(out[16]).toBeCloseTo((POSES.idle[16] + POSES.ko[16]) / 2);
  });
});

describe('selectPose', () => {
  test.each([
    ['ko', 'ko', 5],
    ['hitstun', 'hit', 22],
    ['guardbreak', 'break', 14],
    ['block', 'block', 24],
    ['dash', 'dash', 26],
  ])('state %s uses the %s pose', (state, name, expected) => {
    const { out, stiffness } = select({ state });
    expect(out).toEqual(POSES[name]);
    expect(stiffness).toBe(expected);
  });

  test('walking towards the facing side or away from it', () => {
    expect(select({ state: 'walk', vx: 2 }).out).toEqual(POSES.walkF);
    expect(select({ state: 'walk', vx: -2 }).out).toEqual(POSES.walkB);
  });

  test('airborne fighters use the jump pose', () => {
    const { out, stiffness } = select({ grounded: false });
    expect(out).toEqual(POSES.jump);
    expect(stiffness).toBe(11);
  });

  test('attack goes rest, windup, strike, rest', () => {
    const move = MOVES.kick;
    const at = (moveTime) => select({ state: 'attack', move, moveTime }).out;
    expect(at(0)).toEqual(POSES.idle);
    expect(at(move.startup)).toEqual(POSES.kickW);
    expect(at(move.startup + move.active)).toEqual(POSES.kickS);
    expect(at(move.dur)).toEqual(POSES.idle);
    expect(select({ state: 'attack', move, moveTime: 0 }).stiffness).toBe(34);
  });

  test.each(Object.values(MOVES).map((move) => [move.id, move.anim]))(
    'move %s has poses for its anim %s',
    (id, anim) => {
      expect(ATTACK_POSES[anim]).toEqual([expect.any(Float32Array), expect.any(Float32Array)]);
    },
  );

  test('idle breathes around the idle pose', () => {
    const { out, stiffness } = select({ id: 1 }, 0.5);
    expect(out[0]).toBeCloseTo(POSES.idle[0] + Math.sin(0.5 * 3.4 + 1) * 0.018);
    expect(stiffness).toBe(10);
  });
});
