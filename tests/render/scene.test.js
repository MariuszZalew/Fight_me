// Arena and fighter rig construction, and the per-frame fighter view.
import { createHash } from 'node:crypto';
import { test, expect, describe, beforeAll, afterAll, vi } from 'vitest';
import { Scene } from 'three';
import { FIGHTER_PROFILES } from '../../src/config/fighters.js';
import { createRng } from '../../src/core/rng.js';
import { createArena } from '../../src/render/arena.js';
import { createFighterRig } from '../../src/render/fighter-rig.js';
import { updateFighterView } from '../../src/render/fighter-view.js';
import { POSE_SIZE } from '../../src/render/poses.js';
import { stubCanvasDocument } from './canvas-stub.js';

beforeAll(() => stubCanvasDocument());
afterAll(() => vi.unstubAllGlobals());

const fighter = (changes) => ({
  id: 0,
  color: 0x28f5ec,
  state: 'idle',
  move: null,
  moveTime: 0,
  grounded: true,
  x: -3,
  y: 0,
  vx: 0,
  facing: 1,
  aura: 1,
  flash: 0,
  fury: 0,
  ...changes,
});

const view = (changes) => {
  const rig = createFighterRig(FIGHTER_PROFILES[0].rig);
  const state = fighter(changes);
  updateFighterView(state, rig, new Float32Array(POSE_SIZE), 0.1, 0);
  return { rig, state };
};

describe('arena', () => {
  // The effects draw from the same rng after the arena, so a moved draw changes the whole game
  test('draws from the rng in the recorded order', () => {
    const events = [];
    stubCanvasDocument((...call) => events.push(call));
    const rng = createRng(5);
    let draws = 0;
    const countedRng = () => {
      draws++;
      events.push('draw');
      return rng();
    };
    const { group } = createArena(new Scene(), countedRng);
    group.traverse(({ geometry, isPoints }) => {
      if (isPoints) events.push([...geometry.attributes.position.array]);
    });
    const digest = createHash('sha1').update(JSON.stringify(events)).digest('hex');
    expect({ draws, next: rng(), digest }).toEqual({
      draws: 24424,
      next: 0.7185330740176141,
      digest: '2f1bae18b689b61fb153c2e6c0b8e1490e3c2534',
    });
  });

  test('adds one group and animates it', () => {
    const scene = new Scene();
    const arena = createArena(scene, createRng(5));
    expect(scene.children).toEqual([arena.group]);
    expect(() => arena.update(1, 0.016)).not.toThrow();
  });
});

describe('fighter rig and view', () => {
  test('exposes the rig parts and controls', () => {
    const { rig } = view();
    expect(Object.keys(rig)).toEqual([
      ...['root', 'lift', 'tilt', 'hips', 'torso', 'head', 'core', 'visor', 'ring', 'blob', 'mats'],
      ...['applyPose', 'setHitFlash', 'setAura', 'getFistWorld'],
    ]);
  });

  test('places the rig and decays the aura', () => {
    const { rig, state } = view({ y: 2 });
    expect(rig.root.position.x).toBe(-3);
    expect(rig.lift.position.y).toBe(2);
    expect(state.aura).toBeCloseTo(0.83);
    expect(rig.blob.scale.x).toBeCloseTo(0.72);
  });

  test('full fury turns the ground ring gold', () => {
    expect(view({ fury: 100 }).rig.ring.material.color.getHex()).toBe(0xffd166);
    expect(view().rig.ring.material.color.getHex()).toBe(0x28f5ec);
  });
});
