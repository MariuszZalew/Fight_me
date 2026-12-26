// Camera trauma, yaw reset and framing of title and fight screens.
import { test, expect, describe } from 'vitest';
import { PerspectiveCamera } from 'three';
import { CameraRig } from '../../src/render/camera-rig.js';

const match = (changes) => ({
  screen: 'fight',
  phase: 'playing',
  phaseTimer: 0,
  cinematic: null,
  fighters: [
    { x: -2, facing: 1, state: 'idle' },
    { x: 2, facing: -1, state: 'idle' },
  ],
  ...changes,
});
const view = (changes) => ({
  match: match(changes),
  timeVisual: 0,
  isTouch: false,
  reducedMotion: false,
});
const createRig = () => new CameraRig(new PerspectiveCamera(43, 16 / 9, 0.1, 320));

describe('CameraRig', () => {
  test('addTrauma keeps the strongest value and decay stops at zero', () => {
    const rig = createRig();
    rig.addTrauma(0.5);
    rig.addTrauma(0.2);
    expect(rig.trauma).toBe(0.5);
    rig.decayTrauma(2);
    expect(rig.trauma).toBe(0);
  });

  test('settles on the fight framing', () => {
    const rig = createRig();
    for (let i = 0; i < 100; i++) rig.update(0.1, view());
    expect(rig.camera.position.x).toBeCloseTo(0);
    expect(rig.camera.position.y).toBeCloseTo(3.55);
    expect(rig.camera.position.z).toBeCloseTo(12.6);
  });

  test('cinematic moves in on the owner', () => {
    const rig = createRig();
    for (let i = 0; i < 100; i++) rig.update(0.1, view({ cinematic: { owner: 0 } }));
    expect(rig.camFocusX).toBeCloseTo(-0.8);
    expect(rig.camera.position.y).toBeCloseTo(2.25);
  });

  test('title screen frames left of the fighters on wide displays', () => {
    const rig = createRig();
    for (let i = 0; i < 100; i++) rig.update(0.1, view({ screen: 'title' }));
    expect(rig.camFocusX).toBeCloseTo(-2.1);
    expect(rig.camDist).toBeCloseTo(16.6);
  });

  test('resetYaw clears the smoothed yaw', () => {
    const rig = createRig();
    rig.update(0.1, view({ phase: 'intro', phaseTimer: 1.95 }));
    expect(rig.camYaw).toBeGreaterThan(0);
    rig.resetYaw();
    expect(rig.camYaw).toBe(0);
  });
});
