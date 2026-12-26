// Effect pools: recycling, expiry, clearing and rng consumption.
import { test, expect, describe, beforeAll, afterAll, vi } from 'vitest';
import { PerspectiveCamera, Scene } from 'three';
import { createRng } from '../../src/core/rng.js';
import { Effects } from '../../src/render/effects.js';
import { stubCanvasDocument } from './canvas-stub.js';

beforeAll(() => stubCanvasDocument());
afterAll(() => vi.unstubAllGlobals());

const createEffects = (rng = createRng(1)) => new Effects(new Scene(), rng);

describe('Effects', () => {
  test('adds its pools to the scene', () => {
    const effects = createEffects();
    // particle mesh, 16 rings, 12 slashes, 1 light, 10 flashes, 10 projectiles
    expect(effects.scene.children).toHaveLength(50);
    expect(effects.projVisuals).toHaveLength(10);
  });

  test('burst draws five rng values per particle and wraps the pool', () => {
    let calls = 0;
    const effects = createEffects(() => {
      calls++;
      return 0.5;
    });
    effects.burst(0, 1, 0, 300, 0xffffff);
    expect(calls).toBe(1500);
    expect(effects.cursor).toBe(20);
  });

  test('rings, slashes and flashes expire', () => {
    const effects = createEffects();
    effects.ring(0, 1, 0, 0.2, 2, 0.3, 0xffffff);
    effects.slash(0, 1, 0, 1, 0xffffff);
    effects.flash(0, 1, 0, 0xffffff);
    expect(effects.flashLight.intensity).toBe(28);
    effects.update(1, new PerspectiveCamera());
    expect(effects.rings[0].mesh.visible).toBe(false);
    expect(effects.slashes[0].mesh.visible).toBe(false);
    expect(effects.flashes[0].sprite.visible).toBe(false);
    expect(effects.flashLight.intensity).toBe(0);
  });

  test('ring pool recycles the oldest entry', () => {
    const effects = createEffects();
    for (let i = 0; i < 17; i++) effects.ring(i, 0, 0, 0, 1, 1, 0xffffff);
    expect(effects.rings[0].mesh.position.x).toBe(16);
  });

  test('clear kills everything', () => {
    const effects = createEffects();
    effects.burst(0, 1, 0, 10, 0xffffff);
    effects.ring(0, 1, 0, 0.2, 2, 0.3, 0xffffff);
    effects.clear();
    expect(effects.life.every((life) => life === 0)).toBe(true);
    expect(effects.rings[0].mesh.visible).toBe(false);
  });
});
