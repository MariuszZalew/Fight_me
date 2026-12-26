// Key reference on the title and pause screens, plus the career stats line.
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { byId } from './dom.js';

const SOLO_CONTROLS = [
  ['Move', 'A / D'],
  ['Jump', 'W or Space'],
  ['Guard', 'S (hold)'],
  ['Light chain', 'J'],
  ['Heavy launcher', 'K'],
  ['Ember Wave · 30', 'L'],
  ['Overdrive · 100', 'U'],
  ['Dash (i-frames)', 'Shift / 2× tap'],
];

const PLAYER_ONE_CONTROLS = [
  ['Move', 'A / D'],
  ['Jump', 'W'],
  ['Guard', 'S (hold)'],
  ['Light chain', 'F'],
  ['Heavy launcher', 'G'],
  ['Ember Wave · 30', 'H'],
  ['Overdrive · 100', 'R'],
  ['Dash', 'Left Shift'],
];

const PLAYER_TWO_CONTROLS = [
  ['Move', '← / →'],
  ['Jump', '↑'],
  ['Guard', '↓ (hold)'],
  ['Light chain', 'J'],
  ['Heavy launcher', 'K'],
  ['Ember Wave · 30', 'L'],
  ['Overdrive · 100', 'U'],
  ['Dash', 'Right Shift'],
];

function column(title, controls, color) {
  const rows = controls
    .map(([name, key]) => `<div class="ctrl-row"><span>${name}</span><kbd>${key}</kbd></div>`)
    .join('');
  return `<div class="ctrl-col"><div class="ctrl-head" style="color:${color}">${title}</div>${rows}</div>`;
}

function soloGrid() {
  const pills = SOLO_CONTROLS.map(
    ([name, key]) => `<div class="ctrl-pill"><span>${name}</span><kbd>${key}</kbd></div>`,
  ).join('');
  return `<div class="ctrl-solo">${pills}</div>`;
}

function twoPlayerGrid() {
  const [kai, raz] = FIGHTER_PROFILES;
  const one = column(`P1 · ${kai.name}`, PLAYER_ONE_CONTROLS, kai.resultColor);
  const two = column(`P2 · ${raz.name}`, PLAYER_TWO_CONTROLS, raz.resultColor);
  return `<div class="ctrl-two">${one}${two}</div>`;
}

export function renderControls(mode, save) {
  const grid = mode === 'solo' ? soloGrid() : twoPlayerGrid();
  byId('controls-grid').innerHTML = grid;
  byId('pause-controls').innerHTML = grid;
  renderCareerStats(save);
}

export function renderCareerStats(save) {
  byId('career-stats').textContent =
    `BEST COMBO ${save.bestCombo} HITS   •   SOLO VICTORIES ${save.wins}`;
}
