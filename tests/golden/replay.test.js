// Replays recorded matches through Match and compares every state.
// The fixtures were recorded from the original Cinder_Ring.html at commit 4af5a09.
// UPDATE_GOLDEN=1 rewrites the expected states after a deliberate balance change.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { STEP } from '../../src/config/constants.js';
import { createRng } from '../../src/core/rng.js';
import { InputState } from '../../src/input/input-state.js';
import { Match } from '../../src/match/match.js';
import { createNullFeedback } from '../../src/match/null-feedback.js';

const FIXTURES = new URL('./fixtures/', import.meta.url);
const PERIODIC_SAMPLE = 60;
const UPDATE = process.env.UPDATE_GOLDEN === '1';

const round6 = (value) => Math.round(value * 1e6) / 1e6 + 0;

const activeProjectiles = (match) => match.projectiles.filter((projectile) => projectile.active);

function fighterRow(fighter) {
  const { stats } = fighter;
  return [
    fighter.state,
    fighter.move ? fighter.move.id : '',
    round6(fighter.x),
    round6(fighter.y),
    round6(fighter.vx),
    round6(fighter.vy),
    round6(fighter.facing),
    round6(fighter.hp),
    round6(fighter.fury),
    round6(fighter.guard),
    round6(fighter.stun),
    round6(fighter.invuln),
    fighter.combo,
    fighter.comboDmg,
    fighter.wins,
    stats.damage,
    stats.maxCombo,
    stats.parries,
    stats.specials,
  ];
}

function matchRow(match, frame) {
  return [
    frame,
    match.screen,
    match.phase,
    match.round,
    round6(match.roundTimer),
    round6(match.hitstop),
    match.timeScale,
    fighterRow(match.fighters[0]),
    fighterRow(match.fighters[1]),
    activeProjectiles(match).map((projectile) => [
      projectile.idx,
      projectile.owner,
      round6(projectile.x),
      round6(projectile.y),
      round6(projectile.vx),
    ]),
  ];
}

// A row is sampled when this key changes, so every state transition is compared on its exact frame.
function transitionKey(match) {
  return JSON.stringify([
    match.screen,
    match.phase,
    match.round,
    activeProjectiles(match).length,
    ...match.fighters.map(({ state, move, hp, wins }) => [state, move?.id, hp, wins]),
  ]);
}

function applyInput(match, input, command) {
  if (command.startsWith('+')) {
    input.held.add(command.slice(1));
    return;
  }
  if (command.startsWith('-')) {
    input.held.delete(command.slice(1));
    return;
  }
  const [name, first, second] = command.split(' ');
  const { fighters } = match;
  switch (name) {
    case 'push':
      input.pushAction(Number(first), second);
      break;
    case 'fury':
      fighters[Number(first)].fury = Number(second);
      break;
    case 'hp':
      fighters[Number(first)].hp = Number(second);
      break;
    case 'x':
      fighters[0].x = Number(first);
      fighters[1].x = Number(second);
      fighters[0].vx = 0;
      fighters[1].vx = 0;
      break;
    default:
      throw new Error(`Unknown input command: ${command}`);
  }
}

function replay({ head, inputs }) {
  const input = new InputState();
  const save = { muted: false, quality: 'high', difficulty: 'warrior', bestCombo: 0, wins: 0 };
  const match = new Match({
    rng: createRng(head.seed),
    input,
    feedback: createNullFeedback(),
    save,
  });
  match.mode = head.mode;
  match.difficulty = head.difficulty;
  if (!head.title) {
    match.startMatch();
  }

  const rows = [matchRow(match, 0)];
  let lastKey = transitionKey(match);
  let nextInput = 0;
  for (let frame = 0; frame < head.frames; frame++) {
    while (nextInput < inputs.length && inputs[nextInput][0] === frame) {
      applyInput(match, input, inputs[nextInput][1]);
      nextInput++;
    }
    if (match.hitstop > 0) {
      match.hitstop = Math.max(0, match.hitstop - STEP);
    } else {
      match.step(STEP);
    }
    const key = transitionKey(match);
    if (key !== lastKey || (frame + 1) % PERIODIC_SAMPLE === 0) {
      rows.push(matchRow(match, frame + 1));
    }
    lastKey = key;
  }
  return { rows, save: { wins: save.wins, bestCombo: save.bestCombo } };
}

// One input list and one row per line keep the diff of an update readable.
function formatFixture({ head, inputs }, { rows, save }) {
  const rowLines = rows.map((row) => JSON.stringify(row)).join(',\n');
  const headLine = JSON.stringify({ ...head, save });
  return `{"head":${headLine},\n"inputs":${JSON.stringify(inputs)},\n"rows":[\n${rowLines}\n]}\n`;
}

describe('golden replay of the recorded matches', () => {
  const files = readdirSync(FIXTURES).filter((file) => file.endsWith('.json'));

  test.each(files)('%s', (file) => {
    const fixture = JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8'));
    const actual = replay(fixture);
    if (UPDATE) {
      writeFileSync(new URL(file, FIXTURES), formatFixture(fixture, actual));
      return;
    }
    const firstDivergence = fixture.rows.findIndex(
      (row, index) => JSON.stringify(row) !== JSON.stringify(actual.rows[index]),
    );
    if (firstDivergence >= 0) {
      expect(actual.rows[firstDivergence]).toEqual(fixture.rows[firstDivergence]);
    }
    expect(actual.rows).toHaveLength(fixture.rows.length);
    expect(actual.save).toEqual(fixture.head.save);
  });
});
