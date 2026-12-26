// Projectiles: a fixed pool, flight, clashes, reflection and hits.
import { resolveHit } from './hits.js';

export function createProjectiles(count) {
  const projectiles = [];
  for (let idx = 0; idx < count; idx++) {
    projectiles.push({
      active: false,
      idx,
      owner: 0,
      x: 0,
      y: 0,
      vx: 0,
      life: 0,
      trailAcc: 0,
      move: null,
    });
  }
  return projectiles;
}

export function spawnProjectile(match, fighter) {
  const projectile = match.projectiles.find((candidate) => !candidate.active);
  if (!projectile) return;
  projectile.active = true;
  projectile.owner = fighter.id;
  projectile.x = fighter.x + fighter.facing * 0.85;
  projectile.y = fighter.y + 1.35;
  projectile.vx = fighter.facing * 16.5;
  projectile.life = 1.8;
  projectile.trailAcc = 0;
  projectile.color = fighter.color;
  projectile.move = fighter.move;
  match.feedback.projectileSpawned(projectile, fighter);
}

export function updateProjectiles(match, dt) {
  for (const projectile of match.projectiles) {
    if (!projectile.active) continue;
    projectile.life -= dt;
    projectile.x += projectile.vx * dt;
    match.feedback.projectileMoved(projectile, dt);
    projectile.trailAcc += dt;
    if (projectile.trailAcc > 0.035) {
      projectile.trailAcc = 0;
      match.feedback.projectileTrailed(projectile);
    }
    if (projectile.life <= 0 || Math.abs(projectile.x) > 11.6) {
      explodeProjectile(match, projectile, false);
      continue;
    }
    clashWithOthers(match, projectile);
    if (!projectile.active) continue;
    hitTarget(match, projectile);
  }
}

function clashWithOthers(match, projectile) {
  for (const other of match.projectiles) {
    if (other === projectile || !other.active || other.owner === projectile.owner) continue;
    if (Math.abs(other.x - projectile.x) < 0.62 && Math.abs(other.y - projectile.y) < 0.7) {
      explodeProjectile(match, other, true);
      explodeProjectile(match, projectile, true);
      break;
    }
  }
}

function hitTarget(match, projectile) {
  const target = match.fighters[projectile.owner === 0 ? 1 : 0];
  const touches =
    match.phase !== 'roundEnd' &&
    match.phase !== 'matchEnd' &&
    target.state !== 'ko' &&
    Math.abs(projectile.x - target.x) < 0.66 &&
    projectile.y > target.y + 0.12 &&
    projectile.y < target.y + 2.38;
  if (!touches) return;
  const shooter = match.fighters[projectile.owner];
  const sourceX = projectile.x - projectile.vx * 0.05;
  const result = resolveHit(match, shooter, target, projectile.move, sourceX, true, false);
  if (result === 'parry') {
    projectile.owner = target.id;
    projectile.color = target.color;
    projectile.vx = -projectile.vx * 1.4;
    projectile.x += Math.sign(projectile.vx) * 0.95;
    projectile.life = 1.6;
    match.feedback.projectileReflected(projectile, target);
  } else if (result === 'hit' || result === 'block') {
    explodeProjectile(match, projectile, true);
  }
}

export function explodeProjectile(match, projectile, isImpact) {
  projectile.active = false;
  match.feedback.projectileExploded(projectile, isImpact);
}
