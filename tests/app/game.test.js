// @vitest-environment jsdom
// Smoke test of the wiring: boots the real game logic and UI with the WebGL parts replaced.
import { describe, test, expect, beforeAll, vi } from 'vitest';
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
vi.mock('../../src/net/session.js', () => ({
  // A session whose opponent always has an empty input ready, unless the test stalls it.
  OnlineSession: class {
    constructor(options) {
      Object.assign(this, options, { rtt: 40, localId: options.role === 'host' ? 0 : 1 });
      this.sent = [];
      this.stalled = false;
      this.rematches = 0;
      this.left = false;
    }
    canTick() {
      return !this.stalled;
    }
    tick(frame) {
      this.sent.push(frame);
      const idle = { held: 0, actions: [] };
      return this.localId === 0 ? [frame, idle] : [idle, frame];
    }
    reportState() {}
    requestRematch() {
      this.rematches++;
    }
    leave() {
      this.left = true;
    }
  },
}));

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

const shown = (id) => !byId(id).classList.contains('hidden');
const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
const release = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code }));
const runFrames = (count) => {
  for (let i = 0; i < count; i++) game.frame(game.lastTs + 1000 / 60);
};

function openLobby() {
  game.toTitle();
  document.querySelector('[data-mode="online"]').click();
}

function startOnline(role) {
  openLobby();
  if (role === 'host') {
    byId('btn-create-room').click();
  } else {
    byId('join-code').value = 'k7m-pq';
    byId('btn-join-room').click();
  }
  const { session } = game.online;
  session.events.onConnected();
  session.events.onStart();
  return session;
}

function finishOnlineMatch(winner) {
  for (let round = 0; round < 2; round++) {
    window.__game.skipIntro();
    game.match.forceRoundWin(winner);
    for (let i = 0; i < 900 && game.match.fighters[winner].wins === round; i++) runFrames(1);
    while (game.match.phase === 'roundEnd') runFrames(1);
  }
  for (let i = 0; i < 300 && game.match.screen === 'fight'; i++) runFrames(1);
}

describe('online play', () => {
  test('confirm on the online title starts nothing', () => {
    openLobby();
    press('Enter');
    expect(game.match.screen).toBe('title');
    expect(shown('online-panel')).toBe(true);
  });

  test('a wrong code opens no session, a good one is normalized', () => {
    openLobby();
    byId('join-code').value = 'abc';
    byId('btn-join-room').click();
    expect(game.online.session).toBe(null);
    expect(byId('online-status-text').textContent).toContain('Not a room code');
    byId('join-code').value = 'k7m pq';
    byId('btn-join-room').click();
    expect(game.online.session).toMatchObject({ role: 'guest', code: 'K7MPQ' });
  });

  test('a failed connection returns to the lobby with the reason', () => {
    openLobby();
    byId('btn-create-room').click();
    game.online.session.events.onEnded('network');
    expect(shown('online-lobby')).toBe(true);
    expect(byId('online-status-text').textContent).toContain('cannot be reached');
    expect(game.online.session).toBe(null);
  });

  test('another game mode closes the open room', () => {
    openLobby();
    byId('btn-create-room').click();
    const { session } = game.online;
    document.querySelector('[data-mode="solo"]').click();
    expect(session.left).toBe(true);
    expect(game.online.session).toBe(null);
  });

  test('the guest moves the second fighter with the solo keys', () => {
    const session = startOnline('guest');
    expect(shown('p2-you')).toBe(true);
    expect(byId('controls-grid').querySelectorAll('.ctrl-pill')).toHaveLength(8);
    window.__game.skipIntro();
    const [first, second] = game.match.fighters;
    const before = [first.x, second.x];
    press('KeyD');
    press('KeyJ');
    runFrames(5);
    release('KeyD');
    expect(session.sent[0]).toEqual({ held: 2, actions: ['light'] });
    expect(second.state).toBe('attack');
    expect(first.x).toBe(before[0]);
  });

  test('the menu does not stop the fight and releases the controls', () => {
    const session = startOnline('host');
    window.__game.skipIntro();
    press('Escape');
    expect(shown('pause-screen')).toBe(true);
    expect(byId('btn-restart').classList.contains('hidden')).toBe(true);
    const time = game.match.time;
    press('KeyD');
    runFrames(6);
    release('KeyD');
    expect(game.match.time).toBeGreaterThan(time);
    expect(session.sent.at(-1)).toEqual({ held: 0, actions: [] });
    press('Escape');
    expect(shown('pause-screen')).toBe(false);
  });

  test('losing the focus does not pause an online fight', () => {
    startOnline('host');
    window.dispatchEvent(new Event('blur'));
    expect(shown('pause-screen')).toBe(false);
    expect(game.match.paused).toBe(false);
  });

  test('a stall freezes the match and shows the waiting strip', () => {
    const session = startOnline('host');
    session.stalled = true;
    const time = game.match.time;
    runFrames(20);
    expect(shown('waiting-strip')).toBe(false);
    runFrames(20);
    expect(shown('waiting-strip')).toBe(true);
    expect(game.match.time).toBe(time);
    session.stalled = false;
    runFrames(2);
    expect(shown('waiting-strip')).toBe(false);
  });

  test('keys pressed during a stall do not act when the fight goes on', () => {
    const session = startOnline('host');
    session.stalled = true;
    runFrames(2);
    press('KeyJ');
    runFrames(20);
    session.stalled = false;
    runFrames(3);
    expect(session.sent.flatMap((frame) => frame.actions)).toEqual([]);
  });

  test('a lost opponent freezes the fight and leads to the title', () => {
    const session = startOnline('host');
    session.events.onEnded('left');
    expect(byId('notice-title').textContent).toBe('OPPONENT LEFT');
    const time = game.match.time;
    runFrames(5);
    expect(game.match.time).toBe(time);
    byId('btn-notice-title').click();
    expect(game.match.screen).toBe('title');
    expect(game.match.input).toBe(game.input);
    expect([shown('online-notice'), shown('p1-you'), shown('ping')]).toEqual([false, false, false]);
    expect(byId('pause-title').textContent).toBe('PAUSED');
  });

  test('the result names the outcome and a rematch needs both players', () => {
    const session = startOnline('guest');
    finishOnlineMatch(0);
    expect(game.match.screen).toBe('result');
    expect(byId('result-title').textContent).toBe('DEFEAT');
    session.events.onRematchWanted();
    expect(byId('btn-rematch').textContent).toContain('ACCEPT');
    press('Space');
    expect(session.rematches).toBe(1);
    expect(game.match.screen).toBe('result');
    session.events.onStart();
    expect(game.match).toMatchObject({ screen: 'fight', round: 1 });
    expect(shown('result-screen')).toBe(false);
  });

  test('an opponent who leaves after the match ends the rematch', () => {
    const session = startOnline('host');
    finishOnlineMatch(0);
    expect(byId('result-title').textContent).toBe('VICTORY');
    session.events.onEnded('lost');
    expect(byId('btn-rematch').disabled).toBe(true);
    expect(byId('rematch-status').textContent).toContain('dropped');
    byId('btn-title').click();
    expect(game.match.screen).toBe('title');
  });

  test('only the combo of the local fighter becomes the record', () => {
    startOnline('guest');
    game.save.bestCombo = 0;
    game.match.fighters[0].stats.maxCombo = 9;
    game.match.fighters[1].stats.maxCombo = 3;
    game.match.showResult(0);
    expect(game.save.bestCombo).toBe(3);
  });

  test('local play works after an online match', () => {
    startOnline('guest');
    game.toTitle();
    document.querySelector('[data-mode="solo"]').click();
    press('Enter');
    expect(window.__game.getState()).toMatchObject({ screen: 'fight', mode: 'solo' });
    press('Escape');
    expect(game.match.paused).toBe(true);
  });
});
