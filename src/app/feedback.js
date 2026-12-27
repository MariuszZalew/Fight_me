// Turns combat and match events into effects, sound, popups, camera shake and screen changes.
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { restartAnimation, byId } from '../ui/dom.js';
import { updatePips } from '../ui/hud.js';
import { renderControls } from '../ui/controls-help.js';
import { renderResult } from '../ui/result-screen.js';
import { showFightScreens, showResultScreen, showTitleScreens } from '../ui/menus.js';

// game is read lazily: the match is created after its feedback.
export function createFeedback(game) {
  const { effects, audio, announcer, cameraRig } = game;

  const popup = (text, x, y, color) => {
    if (game.match.screen !== 'title') game.popups.spawn(text, x, y, color);
  };

  const tintProjectile = (visual, color) => {
    visual.mat.color.setHex(color);
    visual.mat.emissive.setHex(color);
    visual.halo.material.color.setHex(color);
  };

  return {
    moveSwung(fighter) {
      audio.swing(fighter.move.heavy);
    },

    projectileSpawned(projectile) {
      const visual = effects.projVisuals[projectile.idx];
      visual.group.visible = true;
      tintProjectile(visual, projectile.color);
      visual.group.position.set(projectile.x, projectile.y, 0);
      effects.ring(projectile.x, projectile.y, 0.2, 0.2, 1.4, 0.25, projectile.color, false);
    },

    fireballCast(fighter) {
      audio.fireball();
      effects.flash(fighter.x + fighter.facing * 0.75, fighter.y + 1.35, 0.2, fighter.color, 2, 0.2);
    },

    overdriveStarted(fighter) {
      const profile = FIGHTER_PROFILES[fighter.id];
      announcer.showUltBanner(
        profile.overdriveTitle,
        `${fighter.name} • ${profile.overdriveSubtitle}`,
      );
      audio.ultCharge();
      cameraRig.addTrauma(0.4);
      effects.ring(fighter.x, 0.08, 0, 0.4, 5.5, 0.65, fighter.color, true);
    },

    overdrivePulsed(fighter, pulseIndex, isFinal) {
      const { x, y, facing, color } = fighter;
      if (isFinal) effects.ring(x + facing * 1.4, y + 1.2, 0.3, 0.3, 3.6, 0.3, color, false);
      if (isFinal || pulseIndex % 2 === 0) {
        const angle = isFinal ? -0.4 : pulseIndex % 4 ? 0.9 : -0.3;
        effects.slash(x + 0.2, y + 1.3, 0, facing, color, true, angle);
      }
      effects.burst(
        x + facing * 1.5,
        y + 1.2,
        0,
        isFinal ? 24 : 7,
        color,
        isFinal ? 12 : 7,
        0.07,
        10,
      );
      cameraRig.addTrauma(isFinal ? 0.7 : 0.25);
    },

    dashed(fighter) {
      audio.dash();
      effects.ring(fighter.x, 1, 0, 0.4, 1.8, 0.25, fighter.color, false);
      effects.burst(fighter.x, 0.4, 0, 12, fighter.color, 6, 0.06, 2, 0.3);
    },

    jumped(fighter) {
      audio.jump();
      effects.ring(fighter.x, 0.06, 0, 0.3, 1.5, 0.3, fighter.color, true);
      effects.burst(fighter.x, 0.1, 0, 8, 0x9a8f88, 4, 0.1, 6, 0.35);
    },

    landed(fighter) {
      effects.burst(fighter.x, 0.08, 0, 7, 0x8f8790, 4.5, 0.09, 8, 0.32);
      effects.ring(fighter.x, 0.05, 0, 0.3, 1.3, 0.25, fighter.color, true);
    },

    wallBounced(fighter, side) {
      effects.burst(fighter.x, fighter.y + 1.3, 0, 24, 0xffb347, 11, 0.09, 14);
      effects.ring(fighter.x, fighter.y + 1.3, 0.4, 0.3, 3.2, 0.4, 0xffb347, false);
      popup('WALL BOUNCE!', fighter.x - side * 1.2, fighter.y + 2.8, '#ffb347');
      audio.hit(true);
      cameraRig.addTrauma(0.55);
    },

    furyDenied(fighter, cost) {
      popup(`${cost} FURY NEEDED`, fighter.x, fighter.y + 2.7, '#ffd166');
      restartAnimation(byId(`p${fighter.id + 1}-fury-wrap`), 'denied');
    },

    projectileMoved(projectile, dt) {
      const visual = effects.projVisuals[projectile.idx];
      visual.group.position.set(projectile.x, projectile.y, 0);
      visual.ring.rotation.z += dt * 15;
      visual.ring.rotation.x = Math.sin(game.match.time * 10) * 0.4;
    },

    projectileTrailed(projectile) {
      const { x, y, color } = projectile;
      effects.burst(x, y, 0, 2, color, 2.5, 0.07, 0, 0.25, 0.6);
    },

    projectileReflected(projectile, reflector) {
      tintProjectile(effects.projVisuals[projectile.idx], reflector.color);
      popup('REFLECTED!', reflector.x, reflector.y + 3.3, reflector.cssColor);
    },

    projectileExploded(projectile, isImpact) {
      const { x, y, color } = projectile;
      effects.projVisuals[projectile.idx].group.visible = false;
      effects.burst(x, y, 0, isImpact ? 24 : 10, color, isImpact ? 10 : 5, 0.08, 8, 0.42);
      effects.ring(x, y, 0.3, 0.25, isImpact ? 2.8 : 1.5, 0.3, color, false);
      if (isImpact) {
        effects.flash(x, y, 0.3, color, 3.2, 0.22);
        audio.explosion();
      }
    },

    parried(defender) {
      const { x, y } = defender;
      effects.ring(x, y + 1.4, 0.5, 0.3, 3.6, 0.36, 0x5efcf5, false);
      effects.burst(x, y + 1.4, 0.2, 32, 0x5efcf5, 11, 0.08, 8, 0.45);
      effects.flash(x, y + 1.4, 0.6, 0x5efcf5, 4.2, 0.24);
      audio.parry();
      cameraRig.addTrauma(0.42);
      announcer.flash('94,252,245', 0.2);
      popup('PARRY!', x, y + 2.85, '#5efcf5');
    },

    blocked(defender, pushDirection) {
      const y = defender.y + 1.35;
      effects.burst(defender.x - pushDirection * 0.35, y, 0.2, 10, 0x7be8ff, 6, 0.06, 12, 0.3);
      effects.ring(defender.x - pushDirection * 0.3, y, 0.4, 0.2, 1.25, 0.22, 0x7be8ff, false);
      audio.block();
      cameraRig.addTrauma(0.12);
    },

    guardBroken(fighter) {
      const { x, y } = fighter;
      effects.burst(x, y + 1.4, 0, 42, 0xffd166, 13, 0.1, 16, 0.65);
      effects.ring(x, y + 1.4, 0.5, 0.4, 4.2, 0.45, 0xffd166, false);
      effects.flash(x, y + 1.4, 0.5, 0xffd166, 4.5, 0.28);
      audio.guardBreak();
      popup('GUARD BREAK!', x, y + 2.95, '#ffd166');
      cameraRig.addTrauma(0.65);
    },

    hit({ attacker, defender, move, isProjectile, isPulse, isCounter }) {
      const x = isProjectile ? defender.x : (attacker.x + defender.x) * 0.5;
      const y = defender.y + move.hitY;
      const heavy = move.heavy;
      const color = attacker.color;
      effects.burst(x, y, 0.25, heavy ? 30 : 16, 0xffb347, heavy ? 13 : 9, 0.085, 15, 0.42);
      effects.burst(x, y, 0.25, heavy ? 14 : 8, color, heavy ? 10 : 7, 0.07, 10, 0.36);
      // An overdrive pulse shows no ring here, and a flash only on the finisher.
      if (!isPulse || move.dmg > 80) {
        const size = isPulse ? 2.6 : heavy ? 2.8 : 2;
        effects.flash(x, y, 0.4, heavy ? 0xffc46b : color, size, isPulse ? 0.16 : 0.2);
      }
      if (!isPulse) {
        effects.ring(x, y, 0.45, 0.2, heavy ? 2.2 : 1.4, 0.22, heavy ? 0xffc46b : color, false);
      }
      if (!isProjectile && !isPulse) {
        const angle = move.id === 'kick' ? -0.5 : 0.65;
        effects.slash(x - attacker.facing * 0.4, y, 0, attacker.facing, color, heavy, angle);
      }
      audio.hit(heavy);
      cameraRig.addTrauma(heavy ? 0.5 : 0.22);
      if (isCounter) {
        popup('COUNTER!', defender.x, defender.y + 2.9, '#ff9f1c');
        announcer.flash('255,170,50', 0.16);
      } else if (heavy) {
        announcer.flash('255,120,50', 0.1);
      }
    },

    attractRecovered(fighter) {
      effects.ring(fighter.x, 0.1, 0, 0.5, 3.4, 0.55, fighter.color, true);
    },

    fieldCleared() {
      for (const visual of effects.projVisuals) visual.group.visible = false;
      effects.clear();
      announcer.hideUltBanner();
      game.popups.clear();
    },

    matchStarted() {
      audio.unlock();
      audio.mode = 'fight';
      game.persist();
      showFightScreens();
      game.updateTouchVisibility();
    },

    roundStarted(round) {
      const subtitle =
        round >= 3
          ? 'FINAL ROUND — NO RETREAT'
          : round === 2
            ? 'RAISE THE HEAT'
            : 'FIRST TO 2 ROUNDS';
      announcer.announce(`ROUND ${round}`, subtitle, 1.25);
      audio.announce(false);
    },

    pipsChanged() {
      updatePips(game.match.fighters);
    },

    fightStarted() {
      announcer.announce('FIGHT!', '', 0.72);
      audio.announce(true);
      cameraRig.addTrauma(0.3);
    },

    roundEnded(reason) {
      announcer.hideUltBanner();
      if (reason !== 'K.O.' && reason !== 'DOUBLE K.O.') {
        audio.announce(false);
        announcer.announce('TIME UP', '', 1.5);
        return;
      }
      const [first, second] = game.match.fighters;
      audio.ko();
      // Assigned, not max: a knock out always shakes exactly this much.
      cameraRig.trauma = 0.95;
      announcer.flash('255,235,210', 0.42);
      effects.ring(first.hp <= 0 ? first.x : second.x, 1.2, 0, 0.5, 7, 0.7, 0xffc36b, false);
      const subtitle = reason === 'DOUBLE K.O.' ? 'BOTH WARRIORS FALL' : 'DEVASTATING FINISH';
      announcer.announce('K.O.', subtitle, 1.55);
    },

    roundAwarded(winnerIndex) {
      if (winnerIndex === null && game.match.fighters.some((fighter) => fighter.hp > 0)) {
        announcer.announce('DRAW', 'NO ONE GIVES AN INCH', 2);
      } else if (winnerIndex === null) {
        announcer.announce('DOUBLE K.O.', 'NO ONE GIVES AN INCH', 2);
      } else {
        const winner = game.match.fighters[winnerIndex];
        announcer.announce(winner.name, `${winner.title} TAKES THE ROUND`, 2);
      }
      audio.announce(true);
    },

    matchEnded(winnerIndex) {
      const winner = game.match.fighters[winnerIndex];
      announcer.announce(`${winner.name} WINS`, FIGHTER_PROFILES[winnerIndex].winSubtitle, 2);
      audio.announce(true);
    },

    resultShown(winnerIndex) {
      renderResult(game.match.fighters, winnerIndex, game.online.localId);
      game.persist();
      showResultScreen();
      audio.mode = 'title';
    },

    titleShown() {
      showTitleScreens();
      announcer.hideUltBanner();
      audio.mode = 'title';
      cameraRig.resetYaw();
      renderControls(game.match.mode, game.save);
    },
  };
}
