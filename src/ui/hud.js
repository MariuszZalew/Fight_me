// Fight HUD: health, fury and guard bars, combo badges, timer, round label and round pips.
import { MAX_FURY, MAX_GUARD, MAX_HP, ROUNDS_TO_WIN } from '../config/constants.js';
import { byId, restartAnimation } from './dom.js';
import { updateTutorial } from './tutorial.js';

export function updateHud(match, dt, isTouch) {
  if (match.screen === 'title') return;
  for (const fighter of match.fighters) {
    updateBars(fighter, dt);
    updateComboBadge(fighter);
  }
  updateClock(match);
  updateTutorial(match, isTouch);
}

export function updatePips(fighters) {
  for (let i = 0; i < 2; i++) {
    const wins = fighters[i].wins;
    let pips = '';
    for (let round = 0; round < ROUNDS_TO_WIN; round++) {
      pips += `<span class="pip ${wins > round ? 'won' : ''}"></span>`;
    }
    byId(`p${i + 1}-pips`).innerHTML = pips;
  }
}

function updateBars(fighter, dt) {
  const player = fighter.id + 1;
  // The ghost bar trails the health: it waits after a hit, then drains.
  if (fighter.hp < fighter.ghostHp) {
    if (fighter.ghostDelay <= 0 && fighter.ghostHp === fighter.lastGhostHp) {
      fighter.ghostDelay = 0.42;
    }
    fighter.ghostDelay -= dt;
    if (fighter.ghostDelay <= 0) fighter.ghostHp = Math.max(fighter.hp, fighter.ghostHp - dt * 420);
  } else {
    fighter.ghostHp = fighter.hp;
    fighter.ghostDelay = 0.42;
  }
  fighter.lastGhostHp = fighter.ghostHp;
  byId(`p${player}-hp`).style.transform = `scaleX(${(fighter.hp / MAX_HP).toFixed(4)})`;
  byId(`p${player}-ghost`).style.transform = `scaleX(${(fighter.ghostHp / MAX_HP).toFixed(4)})`;
  byId(`p${player}-fury`).style.transform = `scaleX(${(fighter.fury / MAX_FURY).toFixed(4)})`;
  byId(`p${player}-guard`).style.transform =
    `scaleX(${(Math.max(0, fighter.guard) / MAX_GUARD).toFixed(4)})`;
  byId(`p${player}-fury-wrap`).classList.toggle('full', fighter.fury >= MAX_FURY);

  const label = byId(`p${player}-fury-label`);
  const text = fighter.fury >= MAX_FURY ? 'OVERDRIVE READY' : `FURY ${Math.floor(fighter.fury)}`;
  if (label.textContent !== text) label.textContent = text;
}

function comboRank(combo) {
  if (combo >= 9) return 'GODLIKE';
  if (combo >= 6) return 'SAVAGE';
  if (combo >= 4) return 'BRUTAL';
  return 'SHARP';
}

function updateComboBadge(fighter) {
  const badge = byId(`combo${fighter.id}`);
  const visible = fighter.combo >= 2 && fighter.comboTimer > 0;
  badge.classList.toggle('show', visible);
  if (!visible) {
    fighter.lastComboShown = 0;
    return;
  }
  if (fighter.lastComboShown === fighter.combo) return;
  fighter.lastComboShown = fighter.combo;
  badge.querySelector('.combo-num').textContent = fighter.combo;
  badge.querySelector('.combo-dmg').textContent = `${fighter.comboDmg} DMG`;
  badge.querySelector('.combo-rank').textContent = comboRank(fighter.combo);
  restartAnimation(badge, 'bump');
}

function updateClock(match) {
  const seconds = Math.ceil(match.roundTimer);
  const timer = byId('timer');
  if (timer.textContent !== String(seconds)) timer.textContent = String(seconds);
  timer.classList.toggle('low', seconds <= 10 && match.phase === 'playing');

  const text =
    match.phase !== 'intro' && match.round >= 3 ? 'FINAL ROUND' : `ROUND ${match.round}`;
  const label = byId('round-label');
  if (label.textContent !== text) label.textContent = text;
}
