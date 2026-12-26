// Fighter state: creation and the reset between rounds.
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { MAX_GUARD, MAX_HP, START_FURY } from '../config/constants.js';

export function createFighter(id) {
  const profile = FIGHTER_PROFILES[id];
  return {
    id,
    name: profile.name,
    title: profile.title,
    color: profile.color,
    cssColor: profile.cssColor,
    x: profile.startX,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    facing: profile.facing,
    hp: MAX_HP,
    ghostHp: MAX_HP,
    ghostDelay: 0,
    fury: START_FURY,
    guard: MAX_GUARD,
    guardDelay: 0,
    grounded: true,
    state: 'idle',
    stateTime: 0,
    stun: 0,
    invuln: 0,
    move: null,
    moveTime: 0,
    moveConnected: false,
    moveFired: false,
    ultPulses: 0,
    blockTime: 0,
    dashDir: 1,
    dashCd: 0,
    combo: 0,
    comboTimer: 0,
    comboDmg: 0,
    wallCd: 0,
    flash: 0,
    aura: 0,
    wins: 0,
    ai: {
      timer: 0,
      dir: 0,
      plan: 'idle',
      ultCd: 0,
      blockHold: 0,
      strafe: 0,
      comboPlan: 0,
      comboSpecial: false,
    },
    aiHeld: { left: false, right: false, down: false },
    attackSerial: 0,
    stats: { maxCombo: 0, parries: 0, damage: 0, specials: 0 },
  };
}

// Leaves the fury alone: the match decides how much of it a fighter keeps.
export function resetFighterForRound(fighter) {
  const profile = FIGHTER_PROFILES[fighter.id];
  fighter.x = profile.startX;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = profile.facing;
  fighter.hp = MAX_HP;
  fighter.ghostHp = MAX_HP;
  fighter.ghostDelay = 0;
  fighter.guard = MAX_GUARD;
  fighter.guardDelay = 0;
  fighter.grounded = true;
  fighter.state = 'intro';
  fighter.stateTime = 0;
  fighter.stun = 0;
  fighter.invuln = 0;
  fighter.move = null;
  fighter.moveTime = 0;
  fighter.moveConnected = false;
  fighter.moveFired = false;
  fighter.ultPulses = 0;
  fighter.blockTime = 0;
  fighter.dashCd = 0;
  fighter.combo = 0;
  fighter.comboTimer = 0;
  fighter.comboDmg = 0;
  fighter.wallCd = 0;
  fighter.flash = 0;
  fighter.ai.timer = 0;
  fighter.ai.dir = 0;
  fighter.ai.blockHold = 0;
  fighter.ai.ultCd = 3;
}
