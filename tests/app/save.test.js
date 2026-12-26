// @vitest-environment jsdom
// Tests for loading, validating and writing the save data.
import { test, expect, beforeEach } from 'vitest';
import { loadSave, persistSave } from '../../src/app/save.js';

const defaults = { muted: false, quality: 'high', difficulty: 'warrior', bestCombo: 0, wins: 0 };

beforeEach(() => localStorage.clear());

test('starts from defaults', () => {
  expect(loadSave()).toEqual(defaults);
});

test('broken JSON falls back to defaults', () => {
  localStorage.setItem('cinderRingSave_v1', '{oops');
  expect(loadSave()).toEqual(defaults);
});

test('invalid fields are replaced and numbers are clamped', () => {
  localStorage.setItem(
    'cinderRingSave_v1',
    JSON.stringify({ muted: 1, quality: 'ultra', difficulty: 'god', bestCombo: -4, wins: 'x' }),
  );
  expect(loadSave()).toEqual({ ...defaults, muted: true });
});

test('a written save is read back', () => {
  const save = { muted: true, quality: 'low', difficulty: 'master', bestCombo: 9, wins: 3 };
  persistSave(save);
  expect(loadSave()).toEqual(save);
});
