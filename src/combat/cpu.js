// CPU opponent: dodges projectiles, guards against attacks and picks the next plan.
import { DIFFICULTIES } from '../config/difficulties.js';
import { MAX_FURY, SPECIAL_COST } from '../config/constants.js';

// The order of the rng() calls is part of the behaviour: seeded fights must replay exactly.
export function thinkCpu(match, fighter, opponent, dt, difficulty) {
  const profile = DIFFICULTIES[difficulty] || DIFFICULTIES.warrior;
  const { ai, aiHeld } = fighter;
  ai.timer -= dt;
  ai.ultCd = Math.max(0, ai.ultCd - dt);
  ai.blockHold = Math.max(0, ai.blockHold - dt);
  ai.projCd = Math.max(0, (ai.projCd || 0) - dt);
  const distance = Math.abs(opponent.x - fighter.x);
  const toward = opponent.x >= fighter.x ? 1 : -1;
  if (ai.projCd <= 0) dodgeProjectiles(match, fighter, toward);
  if (opponent.state === 'attack' && opponent.move && !opponent.move.projectile) {
    reactToAttack(match, fighter, opponent, distance, profile);
  }
  const free = fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'block';
  if (ai.timer <= 0 && free) {
    ai.timer = profile.react * (0.75 + match.rng() * 0.5);
    pickPlan(match, fighter, opponent, distance, toward, profile);
  }
  aiHeld.down = ai.blockHold > 0;
  aiHeld.left = !aiHeld.down && ai.dir < 0;
  aiHeld.right = !aiHeld.down && ai.dir > 0;
}

function dodgeProjectiles(match, fighter, toward) {
  const { ai } = fighter;
  for (const projectile of match.projectiles) {
    if (!projectile.active || projectile.owner === fighter.id) continue;
    const approaching = (fighter.x - projectile.x) * Math.sign(projectile.vx) > 0;
    if (approaching && Math.abs(fighter.x - projectile.x) < 5.8) {
      ai.projCd = 0.55;
      if (match.rng() < 0.62 && fighter.grounded) {
        match.input.pushAction(fighter.id, 'jump');
        ai.dir = toward;
      } else {
        ai.blockHold = Math.max(ai.blockHold, 0.42);
      }
      break;
    }
  }
}

function reactToAttack(match, fighter, opponent, distance, profile) {
  const { ai } = fighter;
  // Decide once per attack whether to parry or block it.
  if (ai.assessed !== opponent.attackSerial) {
    ai.assessed = opponent.attackSerial;
    ai.wantParry = match.rng() < profile.parry;
    ai.wantBlock = !ai.wantParry && match.rng() < profile.block;
  }
  const move = opponent.move;
  const inRange = distance < (move.range || 2.3) + 0.65;
  const untilActive = move.startup - opponent.moveTime;
  if (!inRange || fighter.state === 'hitstun' || fighter.state === 'guardbreak') return;
  if (ai.wantParry && untilActive <= 0.1 && fighter.grounded && fighter.state !== 'attack') {
    ai.blockHold = Math.max(ai.blockHold, 0.24);
  } else if (ai.wantBlock && opponent.moveTime < move.startup + move.active) {
    ai.blockHold = Math.max(ai.blockHold, 0.34);
  }
}

function pickPlan(match, fighter, opponent, distance, toward, profile) {
  const { ai } = fighter;
  const push = (action) => match.input.pushAction(fighter.id, action);
  if (opponent.y > 0.85 && distance < 2.65 && match.rng() < profile.antiAir) {
    push('heavy');
    ai.dir = toward;
  } else if (
    fighter.fury >= MAX_FURY &&
    ai.ultCd <= 0 &&
    distance < 4.2 &&
    (match.rng() < profile.aggro * 0.55 || opponent.state === 'hitstun')
  ) {
    push('ult');
    ai.ultCd = profile.ultCd;
    ai.dir = toward;
  } else if (distance > 4.4) {
    planFar(match, fighter, toward, profile);
  } else if (distance > 2.1) {
    planMid(match, fighter, opponent, distance, toward, profile);
  } else {
    planClose(match, fighter, toward, profile);
  }
}

function planFar(match, fighter, toward, profile) {
  const { ai } = fighter;
  const push = (action) => match.input.pushAction(fighter.id, action);
  ai.dashDir = toward;
  if (fighter.fury >= SPECIAL_COST && match.rng() < profile.special) {
    push('special');
  } else if (match.rng() < 0.26) {
    push('dash');
    ai.dir = toward;
  }
  if (ai.dir === 0 || match.rng() < 0.7) {
    if (match.rng() < profile.aggro + 0.18) ai.dir = toward;
    else ai.dir = match.rng() < 0.45 ? -toward : 0;
  }
}

function planMid(match, fighter, opponent, distance, toward, profile) {
  const { ai } = fighter;
  const push = (action) => match.input.pushAction(fighter.id, action);
  const whiffed =
    opponent.state === 'attack' &&
    opponent.move &&
    opponent.moveTime > opponent.move.startup + opponent.move.active;
  if (whiffed && match.rng() < profile.combo) {
    push('heavy');
    ai.dir = toward;
  } else if (match.rng() < profile.aggro) {
    ai.dir = toward;
    if (distance < 2.9 && match.rng() < 0.6) {
      push('light');
      ai.comboPlan = match.rng() < profile.combo ? 1 + Math.floor(match.rng() * 2) : 0;
      ai.comboSpecial = match.rng() < profile.combo * 0.55;
    } else if (fighter.fury >= SPECIAL_COST && match.rng() < profile.special * 0.5) {
      push('special');
    }
  } else {
    ai.dir = match.rng() < 0.55 ? -toward : 0;
  }
}

function planClose(match, fighter, toward, profile) {
  const { ai } = fighter;
  const push = (action) => match.input.pushAction(fighter.id, action);
  if (match.rng() < profile.aggro) {
    ai.dir = toward;
    const light = match.rng() < 0.72;
    push(light ? 'light' : 'heavy');
    ai.comboPlan = light && match.rng() < profile.combo ? 1 + Math.floor(match.rng() * 2) : 0;
    ai.comboSpecial = match.rng() < profile.combo * 0.6;
  } else if (match.rng() < 0.36) {
    ai.dashDir = -toward;
    push('dash');
    ai.dir = toward;
  } else {
    ai.blockHold = Math.max(ai.blockHold, 0.32);
  }
}
