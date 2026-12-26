// Match result dialog: winner headline and the per-fighter stats.
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { byId } from './dom.js';

function statColumn(fighter) {
  const stats = fighter.stats;
  return `<div class="stat-col"><div class="stat-name" style="color:${fighter.cssColor}">${fighter.name}</div>
      <div class="stat-line"><span>Damage dealt</span><b>${stats.damage}</b></div>
      <div class="stat-line"><span>Max combo</span><b>${stats.maxCombo} hits</b></div>
      <div class="stat-line"><span>Parries</span><b>${stats.parries}</b></div>
      <div class="stat-line"><span>Specials</span><b>${stats.specials}</b></div></div>`;
}

export function renderResult(fighters, winnerIndex) {
  const winner = fighters[winnerIndex];
  byId('result-title').textContent = `${winner.name} WINS`;
  byId('result-title').style.color = FIGHTER_PROFILES[winnerIndex].resultColor;
  byId('result-sub').textContent =
    `${winner.title}  •  MATCH ${fighters[0].wins} — ${fighters[1].wins}`;
  byId('result-stats').innerHTML = statColumn(fighters[0]) + statColumn(fighters[1]);
}
