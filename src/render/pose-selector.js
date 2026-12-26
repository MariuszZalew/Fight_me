// Chooses the target pose for a fighter's state and how stiffly the rig should follow it.
import { smoothstep01 } from '../core/math.js';
import { POSES, blendPose } from './poses.js';

// move.anim -> [windup, strike]
export const ATTACK_POSES = {
  jab: [POSES.jabW, POSES.jabS],
  cross: [POSES.crossW, POSES.crossS],
  kick: [POSES.kickW, POSES.kickS],
  heavy: [POSES.heavyW, POSES.heavyS],
  airKick: [POSES.jump, POSES.airKick],
  spec: [POSES.specW, POSES.specS],
  ult: [POSES.ultW, POSES.ultS],
};

function attackPose(fighter, out) {
  const { move, moveTime } = fighter;
  const { startup, active, dur } = move;
  const [windup, strike] = ATTACK_POSES[move.anim];
  const rest = fighter.grounded ? POSES.idle : POSES.jump;
  if (moveTime < startup) {
    blendPose(rest, windup, smoothstep01(moveTime / Math.max(0.01, startup)), out);
  } else if (moveTime < startup + active) {
    const progress = (moveTime - startup) / Math.max(0.02, active * 0.65);
    blendPose(windup, strike, smoothstep01(progress), out);
  } else {
    const progress = (moveTime - startup - active) / Math.max(0.05, dur - startup - active);
    blendPose(strike, rest, smoothstep01(progress), out);
  }
}

// Writes the pose into `out` and returns the stiffness
export function selectPose(fighter, timeVisual, out) {
  const state = fighter.state;
  if (state === 'ko') {
    out.set(POSES.ko);
    return 5;
  }
  if (state === 'hitstun') {
    out.set(POSES.hit);
    return 22;
  }
  if (state === 'guardbreak') {
    out.set(POSES.break);
    return 14;
  }
  if (state === 'win') {
    blendPose(POSES.win, POSES.idle, 0.08 + 0.05 * Math.sin(timeVisual * 3), out);
    return 8;
  }
  if (state === 'intro') {
    blendPose(POSES.idle, POSES.specS, 0.25 + 0.15 * Math.sin(timeVisual * 4), out);
    return 6;
  }
  if (state === 'block') {
    out.set(POSES.block);
    return 24;
  }
  if (state === 'dash') {
    out.set(POSES.dash);
    return 26;
  }
  if (state === 'attack' && fighter.move) {
    attackPose(fighter, out);
    return 34;
  }
  if (!fighter.grounded) {
    out.set(POSES.jump);
    return 11;
  }
  if (state === 'walk') {
    const forward = Math.sign(fighter.vx) === fighter.facing || fighter.vx === 0;
    out.set(forward ? POSES.walkF : POSES.walkB);
    return 15;
  }
  out.set(POSES.idle);
  out[0] += Math.sin(timeVisual * 3.4 + fighter.id) * 0.018;
  return 10;
}
