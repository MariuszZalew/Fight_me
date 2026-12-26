// window.__game: hooks that let tests and tools drive the game from the console.
import { STEP } from '../config/constants.js';
import { selectPose } from '../render/pose-selector.js';
import { updateHud } from '../ui/hud.js';

const fighterState = (fighter) => ({
  x: fighter.x,
  y: fighter.y,
  hp: fighter.hp,
  fury: fighter.fury,
  guard: fighter.guard,
  state: fighter.state,
  combo: fighter.combo,
  wins: fighter.wins,
});

export function installDebugApi(game) {
  const { match, input } = game;

  window.__game = {
    game,
    getState: () => ({
      screen: match.screen,
      phase: match.phase,
      paused: match.paused,
      mode: match.mode,
      difficulty: match.difficulty,
      round: match.round,
      timer: Number(match.roundTimer.toFixed(2)),
      cinematic: !!match.cinematic,
      projectiles: match.projectiles.filter((projectile) => projectile.active).length,
      p1: fighterState(match.fighters[0]),
      p2: fighterState(match.fighters[1]),
      calls: game.stage.renderer.info.render.calls,
      triangles: game.stage.renderer.info.render.triangles,
    }),
    start: (mode = 'solo', difficulty = 'warrior') => {
      match.mode = mode;
      match.difficulty = difficulty;
      game.startMatch();
    },
    skipIntro: () => {
      match.phase = 'playing';
      match.phaseTimer = 0;
      for (const fighter of match.fighters) fighter.state = 'idle';
    },
    press: (action, player = 0) => input.pushAction(player, action),
    hold: (code, down) => {
      if (down) input.held.add(code);
      else input.held.delete(code);
    },
    setFury: (player, fury) => {
      match.fighters[player].fury = fury;
    },
    setHP: (player, hp) => {
      match.fighters[player].hp = hp;
      match.fighters[player].ghostHp = hp;
    },
    setPositions: (first, second) => {
      match.fighters[0].x = first;
      match.fighters[1].x = second;
      match.fighters[0].vx = 0;
      match.fighters[1].vx = 0;
    },
    setAIFrozen: (frozen) => {
      match.cpuFrozen = !!frozen;
      if (frozen) input.buf[1].length = 0;
    },
    stepSim: (seconds) => {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        if (match.hitstop > 0) match.hitstop = Math.max(0, match.hitstop - STEP);
        else match.step(STEP);
        game.effects.update(STEP, game.stage.camera);
      }
      game.arena.update(match.time, seconds);
      game.timeVisual += seconds;
      game.updateVisuals(0.016);
      updateHud(match, 0.016, game.isTouch);
    },
    // Renders one settled frame: poses jump to their targets.
    snap: () => {
      game.stage.renderer.shadowMap.enabled = game.quality === 'high';
      game.updateVisuals(0.016);
      for (let i = 0; i < 2; i++) {
        const fighter = match.fighters[i];
        selectPose(fighter, game.timeVisual, game.poseBuffers[i]);
        game.rigs[i].applyPose(
          game.poseBuffers[i],
          1000,
          game.timeVisual + i * 1.7,
          fighter.vx * fighter.facing,
          fighter.grounded,
          fighter.facing,
        );
      }
      game.updateCamera(1);
      updateHud(match, 0.016, game.isTouch);
      game.stage.render();
    },
    forceRoundWin: (winner) => match.forceRoundWin(winner),
  };
  window.__gameProbe = () => window.__game.getState();
}
