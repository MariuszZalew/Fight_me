// Match result dialog: headline, per-fighter stats and the state of the rematch button.
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { byId } from './dom.js';

const DEFEAT_COLOR = '#b9b3c2';

function statColumn(fighter) {
  const stats = fighter.stats;
  return `<div class="stat-col"><div class="stat-name" style="color:${fighter.cssColor}">${fighter.name}</div>
      <div class="stat-line"><span>Damage dealt</span><b>${stats.damage}</b></div>
      <div class="stat-line"><span>Max combo</span><b>${stats.maxCombo} hits</b></div>
      <div class="stat-line"><span>Parries</span><b>${stats.parries}</b></div>
      <div class="stat-line"><span>Specials</span><b>${stats.specials}</b></div></div>`;
}

const REMATCH_STATES = {
  ready: { label: 'REMATCH \u00a0 (SPACE)', disabled: false, status: '' },
  requested: { label: 'WAITING FOR OPPONENT…', disabled: true, status: '' },
  wanted: { label: 'ACCEPT REMATCH', disabled: false, status: 'Your opponent wants a rematch.' },
  gone: { label: 'REMATCH', disabled: true, status: '' },
};

// reason: why no rematch is possible any more, for the state 'gone'
export function showRematchState(state, reason = '') {
  const { label, disabled, status } = REMATCH_STATES[state];
  const button = byId('btn-rematch');
  button.firstElementChild.textContent = label;
  button.disabled = disabled;
  byId('rematch-status').textContent = status || reason;
}

function headline(winner, winnerIndex, localId) {
  if (localId === null) return `${winner.name} WINS`;
  return winnerIndex === localId ? 'VICTORY' : 'DEFEAT';
}

export function renderResult(fighters, winnerIndex, localId = null) {
  const winner = fighters[winnerIndex];
  byId('result-title').textContent = headline(winner, winnerIndex, localId);
  const lost = localId !== null && localId !== winnerIndex;
  byId('result-title').style.color = lost
    ? DEFEAT_COLOR
    : FIGHTER_PROFILES[winnerIndex].resultColor;
  const subject = localId === null ? winner.title : `${winner.name} WINS`;
  byId('result-sub').textContent =
    `${subject}  •  MATCH ${fighters[0].wins} — ${fighters[1].wins}`;
  byId('result-stats').innerHTML = statColumn(fighters[0]) + statColumn(fighters[1]);
}
