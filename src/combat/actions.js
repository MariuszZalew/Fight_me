// Starts attacks and dashes and warns when there is not enough fury.
import { MOVES } from '../config/moves.js';
import { DASH_SPEED, MAX_FURY, SPECIAL_COST } from '../config/constants.js';

export function startMove(match, fighter, moveId) {
  const move = MOVES[moveId];
  fighter.attackSerial = (fighter.attackSerial || 0) + 1;
  fighter.state = 'attack';
  fighter.stateTime = 0;
  fighter.move = move;
  fighter.moveTime = 0;
  fighter.moveConnected = false;
  fighter.moveHitConfirmed = false;
  fighter.moveFired = false;
  fighter.projSpawned = false;
  fighter.meleeDone = false;
  fighter.ultPulses = 0;
  fighter.blockTime = 0;
  if (move.cost) fighter.fury = Math.max(0, fighter.fury - move.cost);
  if (moveId === 'special') fighter.stats.specials++;
  if (!fighter.grounded) fighter.vy = Math.max(fighter.vy, 1.5);
  if (move.ult) {
    match.cinematic = { owner: fighter.id, timer: 0.98 };
    fighter.invuln = 0.3;
    fighter.aura = 1.5;
    match.feedback.overdriveStarted(fighter);
  } else if (moveId === 'special') {
    fighter.aura = 0.9;
  }
}

export function startDash(match, fighter, direction) {
  fighter.state = 'dash';
  fighter.stateTime = 0;
  fighter.dashDir = direction || fighter.facing;
  fighter.dashCd = 0.5;
  fighter.invuln = 0.13;
  fighter.vx = fighter.dashDir * DASH_SPEED;
  match.feedback.dashed(fighter);
}

// Starts an attack out of a dash; returns false when the action cannot start.
export function tryStartAction(match, fighter, action) {
  if (action === 'ult' && fighter.fury >= MAX_FURY) {
    startMove(match, fighter, 'ult');
  } else if (action === 'special' && fighter.fury >= SPECIAL_COST) {
    startMove(match, fighter, 'special');
  } else if (action === 'heavy') {
    startMove(match, fighter, fighter.grounded ? 'heavy' : 'air');
  } else if (action === 'light') {
    startMove(match, fighter, fighter.grounded ? 'jab' : 'air');
  } else {
    return false;
  }
  return true;
}

export function warnFury(match, fighter, cost) {
  if (fighter.furyWarn && fighter.furyWarn > match.time) return;
  fighter.furyWarn = match.time + 0.9;
  match.feedback.furyDenied(fighter, cost);
}
