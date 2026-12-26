// Decides what a strike does to its target: miss, parry, block, guard break, hit or KO.
import { MAX_FURY, PARRY_WINDOW } from '../config/constants.js';

export function meleeCheck(match, attacker, defender, move, isPulse = false) {
  const reach = (defender.x - attacker.x) * attacker.facing;
  const heightGap = defender.y + 1.15 - (attacker.y + move.hitY);
  if (reach > -0.42 && reach < move.range && Math.abs(heightGap) < move.vRange) {
    return resolveHit(match, attacker, defender, move, attacker.x, false, isPulse);
  }
  return 'miss';
}

export function resolveHit(
  match,
  attacker,
  defender,
  move,
  sourceX,
  isProjectile,
  isPulse = false,
) {
  if (defender.state === 'ko' || defender.invuln > 0) return 'miss';
  const pushDirection = defender.x >= sourceX ? 1 : -1;
  const facesSource = (sourceX - defender.x) * defender.facing >= -0.3;
  if (defender.state === 'block' && facesSource) {
    if (defender.blockTime <= PARRY_WINDOW) {
      return parry(match, attacker, defender, pushDirection, isProjectile);
    }
    return block(match, attacker, defender, move, pushDirection, isProjectile);
  }
  return land(match, attacker, defender, move, pushDirection, isProjectile, isPulse);
}

function parry(match, attacker, defender, pushDirection, isProjectile) {
  // Pushing blockTime past the window stops one guard from parrying twice.
  defender.blockTime = 0.55;
  defender.fury = Math.min(MAX_FURY, defender.fury + 22);
  defender.stats.parries++;
  match.feedback.parried(defender);
  match.hitstop = Math.max(match.hitstop, 0.1);
  if (!isProjectile) {
    attacker.state = 'hitstun';
    attacker.stun = 0.5;
    attacker.move = null;
    attacker.stateTime = 0;
    attacker.vx = -pushDirection * 5.5;
  }
  return 'parry';
}

function block(match, attacker, defender, move, pushDirection, isProjectile) {
  const chip = Math.max(2, Math.round(move.dmg * (move.ult ? 0.2 : 0.12)));
  defender.hp = Math.max(1, defender.hp - chip);
  attacker.stats.damage += chip;
  defender.guard -= move.gd;
  defender.guardDelay = 1.5;
  defender.vx = pushDirection * move.kbX * 0.52;
  if (!isProjectile) attacker.vx -= pushDirection * 1.3;
  match.feedback.blocked(defender, pushDirection);
  match.hitstop = Math.max(match.hitstop, 0.032);
  if (defender.guard <= 0) guardBreak(match, defender, pushDirection);
  return 'block';
}

function land(match, attacker, defender, move, pushDirection, isProjectile, isPulse) {
  const juggled = defender.state === 'hitstun' || !defender.grounded;
  attacker.combo = juggled ? attacker.combo + 1 : 1;
  attacker.comboTimer = 1.15;
  const scaling = Math.max(0.38, 1 - (attacker.combo - 1) * 0.075);
  const isCounter = Boolean(
    defender.state === 'attack' && defender.move && defender.moveTime < defender.move.startup,
  );
  const damage = Math.max(1, Math.round(move.dmg * scaling * (isCounter ? 1.18 : 1)));
  defender.hp = Math.max(0, defender.hp - damage);
  attacker.stats.damage += damage;
  attacker.stats.maxCombo = Math.max(attacker.stats.maxCombo, attacker.combo);
  if (match.mode === 'solo' && attacker.id === 0) {
    match.save.bestCombo = Math.max(match.save.bestCombo, attacker.stats.maxCombo);
  }
  defender.fury = Math.min(MAX_FURY, defender.fury + damage * 0.085);
  attacker.fury = Math.min(MAX_FURY, attacker.fury + (move.fury ?? 6));
  defender.flash = 1;
  defender.guardDelay = 1.4;
  if (attacker.combo === 1) attacker.comboDmg = 0;
  attacker.comboDmg += damage;
  match.feedback.hit({ attacker, defender, move, isProjectile, isPulse, isCounter });
  match.hitstop = Math.max(match.hitstop, move.ult ? 0.042 : move.heavy ? 0.075 : 0.042);
  if (defender.hp <= 0) {
    defender.state = 'ko';
    defender.move = null;
    defender.stun = 99;
    defender.stateTime = 0;
    defender.vy = Math.max(8.2, move.launch || 8.2);
    defender.vx = pushDirection * Math.max(10.5, move.kbX);
    defender.grounded = false;
  } else {
    defender.state = 'hitstun';
    defender.stateTime = 0;
    defender.move = null;
    defender.stun = Math.max(defender.stun, move.stun);
    const launch = move.launch || (defender.grounded ? 0 : 2.2);
    if (launch > 0) {
      defender.vy = launch;
      defender.grounded = false;
    }
    defender.vx = pushDirection * move.kbX * (defender.grounded ? 1 : 0.84);
    defender.facing = -pushDirection;
  }
  return 'hit';
}

export function guardBreak(match, fighter, pushDirection) {
  fighter.guard = 0;
  fighter.state = 'guardbreak';
  fighter.stun = 1.2;
  fighter.stateTime = 0;
  fighter.move = null;
  fighter.vx = pushDirection * 7.5;
  match.feedback.guardBroken(fighter);
  match.hitstop = Math.max(match.hitstop, 0.11);
}
