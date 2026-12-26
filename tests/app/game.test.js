// @vitest-environment jsdom
// Smoke test of the wiring: boots the real game logic and UI with the WebGL parts replaced.
import { test, expect, beforeAll, vi } from 'vitest';
import { loadPage, byId } from '../ui/page.js';

const stub = vi.hoisted(() => () => {});

vi.mock('../../src/render/stage.js', async () => {
  const { PerspectiveCamera, Scene } = await import('three');
  return {
    Stage: class {
      constructor() {
        this.scene = new Scene();
        this.camera = new PerspectiveCamera(43, 1, 0.1, 320);
        this.renderer = { shadowMap: {}, info: { render: { calls: 0, triangles: 0 }, reset() {} } };
      }
      setQuality() {}
      resize() {}
      render() {}
    },
  };
});
vi.mock('../../src/render/arena.js', () => ({ createArena: () => ({ update() {} }) }));
vi.mock('../../src/render/effects.js', () => {
  const color = () => ({ setHex() {} });
  const visual = () => ({
    group: { visible: false, position: { set() {} } },
    mat: { color: color(), emissive: color() },
    halo: { material: { color: color() } },
    ring: { rotation: { x: 0, z: 0 } },
  });
  return {
    Effects: class {
      constructor() {
        this.projVisuals = Array.from({ length: 10 }, visual);
      }
      burst() {}
      ring() {}
      slash() {}
      flash() {}
      update() {}
      clear() {}
    },
  };
});
vi.mock('../../src/render/fighter-rig.js', async () => {
  const { Group } = await import('three');
  return { createFighterRig: () => ({ root: new Group(), applyPose: stub }) };
});
vi.mock('../../src/render/fighter-view.js', () => ({ updateFighterView: stub }));

let game;
beforeAll(async () => {
  loadPage();
  window.matchMedia = () => ({ matches: false });
  window.requestAnimationFrame = () => 0;
  const { Game } = await import('../../src/app/game.js');
  const { installDebugApi } = await import('../../src/app/debug-api.js');
  game = new Game();
  installDebugApi(game);
});

test('boots on the title screen', () => {
  const state = window.__gameProbe();
  expect(state.screen).toBe('title');
  expect(state.p1.x).toBe(-1.7);
  expect(byId('controls-grid').querySelectorAll('.ctrl-pill')).toHaveLength(8);
});

test('confirm key starts a fight, pause and quit work', () => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  expect(window.__game.getState()).toMatchObject({ screen: 'fight', phase: 'intro', round: 1 });
  byId('btn-pause').click();
  expect(window.__game.getState().paused).toBe(true);
  expect(byId('pause-screen').classList.contains('hidden')).toBe(false);
  byId('btn-quit').click();
  expect(window.__game.getState().screen).toBe('title');
});

test('the debug API plays a round to the result screen', () => {
  window.__game.start('two', 'master');
  window.__game.skipIntro();
  window.__game.stepSim(1);
  window.__game.forceRoundWin(0);
  window.__game.stepSim(6);
  expect(window.__game.getState().p1.wins).toBe(1);
  window.__game.skipIntro();
  window.__game.stepSim(0.1);
  window.__game.forceRoundWin(0);
  window.__game.stepSim(10);
  expect(window.__game.getState().screen).toBe('result');
  expect(byId('result-title').textContent).toBe('KAI WINS');
  window.__game.snap();
});

test('a frame advances the simulation by the elapsed time', () => {
  window.__game.start('solo', 'initiate');
  const before = game.match.time;
  game.frame(game.lastTs + 100);
  expect(game.match.time - before).toBeCloseTo(0.1, 1);
  expect(window.__GAME_READY__).toBe(true);
});

test('mute and quality are saved and shown', () => {
  byId('btn-mute').click();
  byId('btn-quality-title').click();
  expect(game.save).toMatchObject({ muted: true, quality: 'low' });
  expect(byId('btn-sound-pause').textContent).toBe('SOUND OFF');
  expect(JSON.parse(localStorage.getItem('cinderRingSave_v1')).quality).toBe('low');
});
