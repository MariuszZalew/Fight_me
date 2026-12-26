// Stage quality switching, resizing and render path, with WebGL classes replaced by fakes.
import { test, expect, describe, beforeAll, afterAll, vi } from 'vitest';
import { Stage } from '../../src/render/stage.js';

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal()),
  WebGLRenderer: class {
    shadowMap = {};
    info = { reset: vi.fn() };
    setClearColor() {}
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
  },
}));
vi.mock('three/addons/postprocessing/EffectComposer.js', () => ({
  EffectComposer: class {
    addPass() {}
    setSize = vi.fn();
    setPixelRatio = vi.fn();
    render = vi.fn();
  },
}));
vi.mock('three/addons/postprocessing/RenderPass.js', () => ({ RenderPass: class {} }));
vi.mock('three/addons/postprocessing/UnrealBloomPass.js', () => ({ UnrealBloomPass: class {} }));
vi.mock('three/addons/postprocessing/OutputPass.js', () => ({ OutputPass: class {} }));

beforeAll(() =>
  vi.stubGlobal('window', { devicePixelRatio: 2, innerWidth: 800, innerHeight: 600 }),
);
afterAll(() => vi.unstubAllGlobals());

describe('Stage', () => {
  test('adds the four lights', () => {
    const stage = new Stage({}, 'high');
    expect(stage.scene.children.map((child) => child.type)).toEqual([
      'HemisphereLight',
      'DirectionalLight',
      'DirectionalLight',
      'DirectionalLight',
    ]);
  });

  test('high quality renders through the composer with shadows', () => {
    const stage = new Stage({}, 'high');
    stage.render();
    expect(stage.renderer.shadowMap.enabled).toBe(true);
    expect(stage.renderer.setPixelRatio).toHaveBeenLastCalledWith(1.75);
    expect(stage.composer.render).toHaveBeenCalledOnce();
    expect(stage.renderer.render).not.toHaveBeenCalled();
  });

  test('low quality renders directly without shadows', () => {
    const stage = new Stage({}, 'high');
    stage.setQuality('low');
    stage.render();
    expect(stage.renderer.shadowMap.enabled).toBe(false);
    expect(stage.renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    expect(stage.renderer.render).toHaveBeenCalledWith(stage.scene, stage.camera);
    expect(stage.composer.render).not.toHaveBeenCalled();
  });

  test('a quality switch also sets the pixel ratio of the composer', () => {
    const stage = new Stage({}, 'low');
    stage.setQuality('high');
    expect(stage.composer.setPixelRatio).toHaveBeenLastCalledWith(1.75);
  });

  test('resize never goes below one pixel', () => {
    const stage = new Stage({}, 'high');
    stage.resize(0, 500);
    expect(stage.camera.aspect).toBe(1 / 500);
    expect(stage.renderer.setSize).toHaveBeenLastCalledWith(1, 500, false);
    expect(stage.composer.setSize).toHaveBeenLastCalledWith(1, 500);
  });
});
