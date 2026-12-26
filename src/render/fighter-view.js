// Per-frame sync of one fighter's rig with its simulation state: pose, placement, glow and shadow.
import { MAX_FURY } from '../config/constants.js';
import { selectPose } from './pose-selector.js';

export function updateFighterView(fighter, rig, poseBuffer, dt, timeVisual) {
  fighter.aura = Math.max(0, fighter.aura - dt * 1.7);
  const stiffness = selectPose(fighter, timeVisual, poseBuffer);
  rig.applyPose(
    poseBuffer,
    stiffness,
    timeVisual + fighter.id * 1.7,
    fighter.vx * fighter.facing,
    fighter.grounded,
    fighter.facing,
  );
  rig.root.position.set(fighter.x, 0, 0);
  rig.lift.position.y = fighter.y;

  // Turn towards the facing side along the shortest arc
  let turn = (fighter.facing === 1 ? Math.PI / 2 : -Math.PI / 2) - rig.lift.rotation.y;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  rig.lift.rotation.y += turn * Math.min(1, dt * 24);

  const full = fighter.fury >= MAX_FURY;
  rig.setHitFlash(fighter.flash * 0.75);
  rig.setAura(Math.min(1.3, fighter.aura + (full ? 0.28 : 0)), timeVisual);
  rig.ring.material.color.setHex(full ? 0xffd166 : fighter.color);
  const pulse = 1 + Math.sin(timeVisual * (full ? 12 : 4)) * 0.08;
  rig.ring.scale.set(pulse, pulse, 1);
  rig.ring.material.opacity = fighter.state === 'ko' ? 0.12 : 0.45 + (full ? 0.25 : 0);

  const shadow = Math.max(0.4, 1 - fighter.y * 0.14);
  rig.blob.scale.set(shadow, shadow, 1);
  rig.blob.material.opacity = 0.5 * shadow;
}
