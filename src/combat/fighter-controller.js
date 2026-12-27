// Per-step state machine of a fighter: timers, stun, dash, attacks, chaining and movement.
import { OVERDRIVE_FINISHER } from '../config/moves.js';
import {
  ARENA_HALF_WIDTH,
  DASH_SPEED,
  JUMP_VELOCITY,
  MAX_FURY,
  MAX_GUARD,
  SPECIAL_COST,
} from '../config/constants.js';
import { startDash, startMove, tryStartAction, warnFury } from './actions.js';
import { clamp, decay } from '../core/math.js';
import { meleeCheck } from './hits.js';
import { integrateBody } from './physics.js';
import { spawnProjectile } from './projectiles.js';

const ATTACK_ACTIONS = ['ult', 'special', 'heavy', 'light'];
const NEUTRAL_ACTIONS = ['ult', 'special', 'heavy', 'light', 'dash', 'jump'];

export function updateFighter(match, fighter, opponent, dt, isCpu) {
  updateTimers(fighter, dt);
  if (fighter.state === 'ko') {
    integrateBody(match, fighter, dt);
    return;
  }
  const held = isCpu ? fighter.aiHeld : match.input.readHeld(fighter.id);
  if (fighter.state === 'hitstun') {
    updateHitstun(match, fighter, dt);
    return;
  }
  if (fighter.state === 'guardbreak') {
    updateGuardBreak(match, fighter, dt);
    return;
  }
  const { state } = fighter;
  if (
    fighter.grounded &&
    (state === 'idle' || state === 'walk' || state === 'block' || state === 'intro')
  ) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }
  if (fighter.state === 'dash') updateDash(match, fighter, dt);
  else if (fighter.state === 'attack') updateAttack(match, fighter, opponent, dt, isCpu);
  else updateNeutral(match, fighter, held, dt, isCpu);
}

// Used after the round is decided: bodies settle, nobody acts.
export function updateFighterPassive(match, fighter, dt) {
  fighter.stateTime += dt;
  if (fighter.flash > 0) fighter.flash = Math.max(0, fighter.flash - dt * 5);
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) fighter.combo = 0;
  }
  if (!fighter.grounded || fighter.state === 'ko' || fighter.state === 'hitstun') {
    integrateBody(match, fighter, dt, fighter.grounded ? 5 : 0.8);
  } else {
    fighter.vx *= decay(10, dt);
    fighter.x = clamp(fighter.x + fighter.vx * dt, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
  }
  if (fighter.state === 'hitstun' && fighter.grounded) {
    fighter.stun -= dt;
    if (fighter.stun <= 0) fighter.state = 'idle';
  }
}

function updateTimers(fighter, dt) {
  fighter.stateTime += dt;
  if (fighter.invuln > 0) fighter.invuln = Math.max(0, fighter.invuln - dt);
  if (fighter.dashCd > 0) fighter.dashCd = Math.max(0, fighter.dashCd - dt);
  if (fighter.wallCd > 0) fighter.wallCd = Math.max(0, fighter.wallCd - dt);
  if (fighter.flash > 0) fighter.flash = Math.max(0, fighter.flash - dt * 5);
  if (fighter.guardDelay > 0) {
    fighter.guardDelay -= dt;
  } else {
    const regen = fighter.state !== 'block' ? 28 : 4;
    fighter.guard = Math.min(MAX_GUARD, fighter.guard + regen * dt);
  }
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) {
      fighter.combo = 0;
      fighter.comboDmg = 0;
    }
  }
}

function updateHitstun(match, fighter, dt) {
  fighter.stun -= dt;
  integrateBody(match, fighter, dt, 5.5);
  if (fighter.stun <= 0 && fighter.grounded) {
    fighter.state = 'idle';
    fighter.stateTime = 0;
    fighter.invuln = 0.2;
    fighter.guard = Math.max(fighter.guard, 40);
  }
}

function updateGuardBreak(match, fighter, dt) {
  fighter.stun -= dt;
  fighter.vx *= decay(9, dt);
  integrateBody(match, fighter, dt);
  if (fighter.stun <= 0) {
    fighter.state = 'idle';
    fighter.invuln = 0.25;
    fighter.guard = 50;
    fighter.stateTime = 0;
  }
}

function updateDash(match, fighter, dt) {
  const elapsed = fighter.stateTime;
  fighter.vx = fighter.dashDir * DASH_SPEED * Math.max(0.35, 1 - elapsed / 0.24);
  // A dash can be cancelled into an attack after 0.1 s.
  if (elapsed > 0.1) {
    const action = match.input.consume(fighter.id, ATTACK_ACTIONS);
    if (action && tryStartAction(match, fighter, action)) {
      integrateBody(match, fighter, dt, 2);
      return;
    }
  }
  integrateBody(match, fighter, dt, 2);
  if (fighter.stateTime >= 0.22) {
    fighter.state = 'idle';
    fighter.stateTime = 0;
  }
}

function updateAttack(match, fighter, opponent, dt, isCpu) {
  const move = fighter.move;
  fighter.moveTime += dt;
  const time = fighter.moveTime;
  const activeStart = move.startup;
  const activeEnd = move.startup + move.active;
  if (!fighter.moveFired && time >= activeStart * 0.82) {
    fighter.moveFired = true;
    match.feedback.moveSwung(fighter);
    if (fighter.grounded) fighter.vx += fighter.facing * move.lunge;
    else fighter.vx = fighter.facing * move.lunge;
  }
  integrateBody(match, fighter, dt, move.air && !fighter.grounded ? 2.2 : 9);
  if (move.projectile && !fighter.projSpawned && time >= move.startup) {
    fighter.projSpawned = true;
    spawnProjectile(match, fighter);
    fighter.aura = 0.7;
    match.feedback.fireballCast(fighter);
  }
  const active = time >= activeStart && time <= activeEnd;
  if (!move.projectile && !move.ult && active && !fighter.meleeDone) {
    const result = meleeCheck(match, fighter, opponent, move);
    if (result !== 'miss') {
      fighter.meleeDone = true;
      fighter.moveConnected = true;
      if (result === 'hit') fighter.moveHitConfirmed = true;
    }
  }
  if (move.ult && time >= activeStart && time <= activeEnd + 0.04) {
    pulseOverdrive(match, fighter, opponent, time - activeStart);
  }
  const canChain =
    (fighter.moveHitConfirmed && time >= activeStart + 0.045) || time >= activeEnd + 0.01;
  if (canChain && !move.ult) {
    if (isCpu) chainCpu(match, fighter, move);
    else chainPlayer(match, fighter, move, time >= activeEnd);
  }
  if (fighter.state === 'attack' && fighter.moveTime >= fighter.move.dur) {
    fighter.state = 'idle';
    fighter.stateTime = 0;
    fighter.move = null;
  }
}

function pulseOverdrive(match, fighter, opponent, activeTime) {
  const pulseIndex = Math.floor(activeTime / 0.105);
  if (pulseIndex < fighter.ultPulses || fighter.ultPulses >= 5) return;
  fighter.ultPulses++;
  const isFinal = fighter.ultPulses === 5;
  match.feedback.overdrivePulsed(fighter, pulseIndex, isFinal);
  const move = isFinal ? { ...fighter.move, ...OVERDRIVE_FINISHER } : fighter.move;
  if (meleeCheck(match, fighter, opponent, move, true) === 'hit') {
    fighter.moveConnected = true;
    fighter.moveHitConfirmed = true;
  }
}

function chainCpu(match, fighter, move) {
  const { ai } = fighter;
  if (ai.comboPlan > 0) {
    ai.comboPlan--;
    if (move.next) startMove(match, fighter, move.next);
    else if (fighter.grounded) startMove(match, fighter, 'heavy');
  } else if (ai.comboSpecial && fighter.moveHitConfirmed && fighter.fury >= SPECIAL_COST) {
    ai.comboSpecial = false;
    startMove(match, fighter, 'special');
  }
}

// The buffered action is consumed even when it cannot chain.
function chainPlayer(match, fighter, move, recovering) {
  const action = match.input.consume(fighter.id, ATTACK_ACTIONS);
  if (!action) return;
  if (action === 'light' && move.next && (fighter.moveConnected || recovering)) {
    startMove(match, fighter, move.next);
  } else if (action === 'heavy' && move.id !== 'heavy' && fighter.moveHitConfirmed) {
    startMove(match, fighter, fighter.grounded ? 'heavy' : 'air');
  } else if (
    action === 'special' &&
    fighter.fury >= SPECIAL_COST &&
    (fighter.moveHitConfirmed || recovering)
  ) {
    startMove(match, fighter, 'special');
  } else if (action === 'ult' && fighter.fury >= MAX_FURY) {
    startMove(match, fighter, 'ult');
  } else if (action === 'special' && fighter.fury < SPECIAL_COST) {
    warnFury(match, fighter, SPECIAL_COST);
  }
}

function updateNeutral(match, fighter, held, dt, isCpu) {
  startBufferedAction(match, fighter, held, isCpu);
  if (fighter.state === 'attack' || fighter.state === 'dash') {
    integrateBody(match, fighter, dt, 4);
    return;
  }
  if (fighter.grounded && held.down) {
    if (fighter.state !== 'block') {
      fighter.state = 'block';
      fighter.blockTime = 0;
      fighter.stateTime = 0;
    } else {
      fighter.blockTime += dt;
    }
    fighter.vx *= decay(16, dt);
    if (!isCpu) match.tutorial.guarded = true;
  } else {
    walk(fighter, held, dt);
  }
  integrateBody(match, fighter, dt, 4);
}

// Tries up to three buffered actions until one of them can be performed.
function startBufferedAction(match, fighter, held, isCpu) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const action = match.input.consume(fighter.id, NEUTRAL_ACTIONS);
    if (!action) return;
    if (action === 'ult') {
      if (fighter.fury >= MAX_FURY) {
        startMove(match, fighter, 'ult');
        return;
      }
      warnFury(match, fighter, MAX_FURY);
    } else if (action === 'special') {
      if (fighter.fury >= SPECIAL_COST) {
        startMove(match, fighter, 'special');
        return;
      }
      warnFury(match, fighter, SPECIAL_COST);
    } else if (action === 'heavy' || action === 'light') {
      const groundMove = action === 'heavy' ? 'heavy' : 'jab';
      startMove(match, fighter, fighter.grounded ? groundMove : 'air');
      return;
    } else if (action === 'dash') {
      if (fighter.grounded && fighter.dashCd <= 0) {
        startDash(match, fighter, dashDirection(fighter, held, isCpu));
        return;
      }
    } else if (action === 'jump' && fighter.grounded) {
      fighter.vy = JUMP_VELOCITY;
      fighter.grounded = false;
      fighter.state = 'idle';
      fighter.stateTime = 0;
      match.feedback.jumped(fighter);
      return;
    }
  }
}

function dashDirection(fighter, held, isCpu) {
  if (held.left && !held.right) return -1;
  if (held.right && !held.left) return 1;
  return (isCpu && fighter.ai.dashDir) || fighter.facing;
}

function walk(fighter, held, dt) {
  if (fighter.state === 'block') {
    fighter.state = 'idle';
    fighter.blockTime = 0;
  }
  const direction = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  if (direction !== 0) {
    fighter.state = 'walk';
    const speed = direction === fighter.facing ? 6.6 : 5.3;
    fighter.vx += (direction * speed - fighter.vx) * Math.min(1, dt * 18);
  } else {
    fighter.state = 'idle';
    fighter.vx *= decay(15, dt);
  }
}
