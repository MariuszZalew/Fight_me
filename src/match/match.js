// Match flow: title attract fight, rounds, KO and time up, match end and pause.
import {
  INTRO_SECONDS,
  MATCH_END_SECONDS,
  MAX_FURY,
  MAX_HP,
  PROJECTILE_POOL_SIZE,
  ROUND_END_SECONDS,
  ROUND_SECONDS,
  ROUNDS_TO_WIN,
  START_FURY,
} from '../config/constants.js';
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { thinkCpu } from '../combat/cpu.js';
import { createFighter, resetFighterForRound } from '../combat/fighter.js';
import { updateFighter, updateFighterPassive } from '../combat/fighter-controller.js';
import { separateFighters } from '../combat/physics.js';
import { createProjectiles, updateProjectiles } from '../combat/projectiles.js';

const newTutorial = () => ({
  moved: false,
  attacked: false,
  guarded: false,
  timer: 0,
  step: -1,
});

export class Match {
  constructor({ rng, input, feedback, save }) {
    this.rng = rng;
    this.input = input;
    this.feedback = feedback;
    this.save = save;
    this.mode = 'solo';
    this.difficulty = save.difficulty || 'warrior';
    // The fighter whose record is saved. Local two player matches save the better one.
    this.localPlayer = 0;
    this.screen = 'title';
    this.phase = 'idle';
    this.paused = false;
    this.round = 1;
    this.roundTimer = ROUND_SECONDS;
    this.phaseTimer = 0;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    this.hitstop = 0;
    this.time = 0;
    this.attractTimer = 0;
    this.cinematic = null;
    this.cpuFrozen = false;
    this.tutorial = newTutorial();
    this.roundWinner = undefined;
    this.resultShown = false;
    this.fighters = [createFighter(0), createFighter(1)];
    this.projectiles = createProjectiles(PROJECTILE_POOL_SIZE);
    // Silent on purpose: the feedback side may not be wired yet and has nothing to clear.
    this.placeForAttract(true);
  }

  step(dt) {
    this.time += dt;
    this.input.update(dt);
    if (this.screen === 'title') {
      this.stepAttract(dt);
    } else if (this.screen === 'fight') {
      if (this.phase === 'intro') this.stepIntro(dt);
      else if (this.phase === 'playing') this.stepPlaying(dt);
      else if (this.phase === 'roundEnd' || this.phase === 'matchEnd') this.stepAftermath(dt);
    }
  }

  // Both fighters are CPU controlled behind the title screen and never stay down.
  stepAttract(dt) {
    this.attractTimer += dt;
    for (let i = 0; i < 2; i++) {
      const fighter = this.fighters[i];
      const opponent = this.fighters[1 - i];
      thinkCpu(this, fighter, opponent, dt, 'warrior');
      updateFighter(this, fighter, opponent, dt, true);
    }
    separateFighters(this);
    updateProjectiles(this, dt);
    for (const fighter of this.fighters) {
      const down = fighter.hp < 260 || fighter.state === 'ko';
      if (!down && this.attractTimer <= 14) continue;
      fighter.hp = MAX_HP;
      fighter.ghostHp = MAX_HP;
      fighter.fury = Math.min(MAX_FURY, fighter.fury + 30);
      if (down) {
        fighter.state = 'idle';
        fighter.move = null;
        fighter.stun = 0;
        fighter.invuln = 0.5;
        fighter.y = 0;
        fighter.grounded = true;
        fighter.vx = 0;
        fighter.vy = 0;
      }
      this.feedback.attractRecovered(fighter);
    }
    if (this.attractTimer > 14) this.attractTimer = 0;
  }

  stepIntro(dt) {
    this.phaseTimer -= dt;
    for (const fighter of this.fighters) {
      fighter.stateTime += dt;
      fighter.facing = fighter.id === 0 ? 1 : -1;
      fighter.state = 'intro';
      fighter.vx = 0;
    }
    if (this.phaseTimer <= 0.75 && !this.introFightShown) {
      this.introFightShown = true;
      this.phase = 'playing';
      for (const fighter of this.fighters) {
        fighter.state = 'idle';
        fighter.stateTime = 0;
      }
      this.feedback.fightStarted();
    }
  }

  stepPlaying(dt) {
    this.roundTimer -= dt;
    if (this.roundTimer <= 0) {
      this.roundTimer = 0;
      const [first, second] = this.fighters;
      const winner = first.hp === second.hp ? null : first.hp > second.hp ? 0 : 1;
      this.triggerRoundEnd(winner, 'TIME UP');
      return;
    }
    for (let i = 0; i < 2; i++) {
      const fighter = this.fighters[i];
      const opponent = this.fighters[1 - i];
      const isCpu = this.mode === 'solo' && i === 1;
      if (isCpu) {
        if (this.cpuFrozen) {
          fighter.aiHeld.left = fighter.aiHeld.right = fighter.aiHeld.down = false;
        } else {
          thinkCpu(this, fighter, opponent, dt, this.difficulty);
        }
      }
      updateFighter(this, fighter, opponent, dt, isCpu);
    }
    separateFighters(this);
    updateProjectiles(this, dt);
    this.trackTutorial(dt);
    const [first, second] = this.fighters;
    if (this.phase === 'playing' && (first.hp <= 0 || second.hp <= 0)) {
      const firstDown = first.hp <= 0;
      const secondDown = second.hp <= 0;
      const both = firstDown && secondDown;
      const winner = both ? null : firstDown ? 1 : 0;
      this.triggerRoundEnd(winner, both ? 'DOUBLE K.O.' : 'K.O.');
    }
  }

  trackTutorial(dt) {
    const player = this.fighters[0];
    this.tutorial.timer += dt;
    if (Math.abs(player.vx) > 2) this.tutorial.moved = true;
    if (player.state === 'attack' || player.combo > 0) this.tutorial.attacked = true;
  }

  stepAftermath(dt) {
    this.phaseTimer -= dt;
    for (let i = 0; i < 2; i++) updateFighterPassive(this, this.fighters[i], dt);
    separateFighters(this);
    updateProjectiles(this, dt);
    if (this.phase === 'roundEnd') {
      if (this.phaseTimer <= 2.55 && !this.roundBannerShown) this.awardRound();
      if (this.phaseTimer <= 0) this.leaveRound();
    } else if (this.phase === 'matchEnd' && this.phaseTimer <= 0 && !this.resultShown) {
      this.resultShown = true;
      this.showResult(this.roundWinner);
    }
  }

  triggerRoundEnd(winner, reason) {
    if (this.phase !== 'playing') return;
    this.phase = 'roundEnd';
    this.roundWinner = winner;
    this.phaseTimer = ROUND_END_SECONDS;
    this.roundBannerShown = false;
    this.timeScale = 0.24;
    this.slowmoTimer = 1.25;
    this.cinematic = null;
    this.feedback.roundEnded(reason);
  }

  awardRound() {
    this.roundBannerShown = true;
    const winner = this.roundWinner;
    if (winner != null) {
      const fighter = this.fighters[winner];
      fighter.wins++;
      this.feedback.pipsChanged();
      if (fighter.state !== 'ko' && fighter.grounded) {
        fighter.state = 'win';
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
    }
    this.feedback.roundAwarded(winner);
  }

  leaveRound() {
    const winner = this.roundWinner;
    if (winner != null && this.fighters[winner].wins >= ROUNDS_TO_WIN) this.beginMatchEnd(winner);
    else this.startRound(winner === null ? this.round : this.round + 1);
  }

  beginMatchEnd(winner) {
    this.phase = 'matchEnd';
    this.phaseTimer = MATCH_END_SECONDS;
    this.resultShown = false;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    const fighter = this.fighters[winner];
    if (fighter.state !== 'ko') {
      fighter.state = 'win';
      fighter.vx = 0;
    }
    this.feedback.matchEnded(winner);
  }

  showResult(winner) {
    this.screen = 'result';
    if (this.mode === 'solo' && winner === 0) this.save.wins++;
    const [first, second] = this.fighters;
    const bestCombo =
      this.mode === 'two'
        ? Math.max(first.stats.maxCombo, second.stats.maxCombo)
        : this.fighters[this.localPlayer].stats.maxCombo;
    if (bestCombo > this.save.bestCombo) this.save.bestCombo = bestCombo;
    this.feedback.resultShown(winner);
  }

  startMatch() {
    this.save.difficulty = this.difficulty;
    this.input.mode = this.mode;
    this.screen = 'fight';
    this.paused = false;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    this.round = 1;
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    for (const fighter of this.fighters) {
      fighter.stats = { maxCombo: 0, parries: 0, damage: 0, specials: 0 };
    }
    this.tutorial = newTutorial();
    this.feedback.matchStarted();
    this.startRound(1);
  }

  startRound(round) {
    this.round = round;
    this.roundTimer = ROUND_SECONDS;
    this.phase = 'intro';
    this.phaseTimer = INTRO_SECONDS;
    this.introFightShown = false;
    this.roundBannerShown = false;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    this.hitstop = 0;
    this.roundWinner = undefined;
    this.clearField();
    for (const fighter of this.fighters) {
      resetFighterForRound(fighter);
      const keptFury = Math.max(START_FURY, Math.round(fighter.fury * 0.5));
      fighter.fury = round === 1 ? START_FURY : keptFury;
    }
    this.feedback.roundStarted(round);
    this.feedback.pipsChanged();
  }

  clearField() {
    for (const projectile of this.projectiles) projectile.active = false;
    this.cinematic = null;
    this.input.clearBuffers();
    this.feedback.fieldCleared();
  }

  resetAttract(spread = false) {
    this.clearField();
    this.placeForAttract(spread);
  }

  placeForAttract(spread) {
    for (const fighter of this.fighters) {
      resetFighterForRound(fighter);
      fighter.state = 'idle';
      fighter.fury = 80;
      fighter.hp = MAX_HP;
      if (spread) fighter.x = FIGHTER_PROFILES[fighter.id].attractX;
    }
    this.attractTimer = 0;
  }

  showTitle() {
    this.screen = 'title';
    this.phase = 'idle';
    this.paused = false;
    this.timeScale = 1;
    this.slowmoTimer = 0;
    this.cinematic = null;
    this.resetAttract(true);
    this.feedback.titleShown();
  }

  // Returns true when the pause state was applied, which only happens during a fight.
  setPaused(paused) {
    if (this.screen !== 'fight') return false;
    this.paused = Boolean(paused);
    if (this.paused) this.input.releaseAll();
    else this.input.clearBuffers();
    return true;
  }

  // Debug helper: knocks out the other fighter.
  forceRoundWin(winner) {
    if (this.phase !== 'playing') return;
    const loser = this.fighters[winner === 0 ? 1 : 0];
    loser.hp = 0;
    loser.state = 'ko';
    loser.vy = 8;
    loser.grounded = false;
  }
}
