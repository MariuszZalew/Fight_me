// Movement of a fighter body: friction, gravity, landing, arena walls and separation.
import { ARENA_HALF_WIDTH } from '../config/constants.js';
import { clamp } from '../core/math.js';

export function integrateBody(match, fighter, dt, friction = 10) {
  if (fighter.grounded) {
    fighter.vx *= Math.exp(-friction * dt);
  } else {
    const gravity = fighter.state === 'attack' && fighter.move && fighter.move.air ? 15 : 27;
    fighter.vy -= gravity * dt;
    fighter.vx *= Math.exp(-0.9 * dt);
    fighter.y += fighter.vy * dt;
    if (fighter.y <= 0) land(match, fighter);
  }
  fighter.x += fighter.vx * dt;
  if (fighter.x < -ARENA_HALF_WIDTH || fighter.x > ARENA_HALF_WIDTH) hitWall(match, fighter);
}

function land(match, fighter) {
  fighter.y = 0;
  fighter.vy = 0;
  fighter.grounded = true;
  // Landing ends the active part of an air attack.
  if (fighter.state === 'attack' && fighter.move && fighter.move.air) {
    fighter.moveTime = Math.max(fighter.moveTime, fighter.move.startup + fighter.move.active);
  }
  match.feedback.landed(fighter);
}

function hitWall(match, fighter) {
  const side = fighter.x < 0 ? -1 : 1;
  if (fighter.state === 'hitstun' && Math.abs(fighter.vx) > 6.2 && fighter.wallCd <= 0) {
    fighter.x = side * ARENA_HALF_WIDTH;
    fighter.vx = -fighter.vx * 0.66;
    fighter.vy = Math.max(fighter.vy, 6.2);
    fighter.grounded = false;
    fighter.stun = Math.max(fighter.stun, 0.5);
    fighter.wallCd = 1.3;
    fighter.hp = Math.max(1, fighter.hp - 22);
    match.feedback.wallBounced(fighter, side);
    match.hitstop = Math.max(match.hitstop, 0.06);
  } else {
    fighter.x = clamp(fighter.x, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
    if (Math.sign(fighter.vx) === side) fighter.vx = 0;
  }
}

export function separateFighters(match) {
  const [first, second] = match.fighters;
  if (first.state === 'ko' || second.state === 'ko' || Math.abs(first.y - second.y) > 1.65) return;
  const minDistance = 0.84;
  const offset = second.x - first.x;
  const distance = Math.abs(offset);
  if (distance < minDistance) {
    const push = (minDistance - distance) * 0.5;
    const direction = offset >= 0 ? 1 : -1;
    first.x = clamp(first.x - direction * push, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
    second.x = clamp(second.x + direction * push, -ARENA_HALF_WIDTH, ARENA_HALF_WIDTH);
  }
}
