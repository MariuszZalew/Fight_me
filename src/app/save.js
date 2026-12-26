// Settings and career stats kept in localStorage.
import { DIFFICULTIES } from '../config/difficulties.js';

const SAVE_KEY = 'cinderRingSave_v1';

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      muted: !!data.muted,
      quality: data.quality === 'low' ? 'low' : 'high',
      difficulty: DIFFICULTIES[data.difficulty] ? data.difficulty : 'warrior',
      bestCombo: Number.isFinite(data.bestCombo) ? Math.max(0, data.bestCombo) : 0,
      wins: Number.isFinite(data.wins) ? Math.max(0, data.wins) : 0,
    };
  } catch {
    return { muted: false, quality: 'high', difficulty: 'warrior', bestCombo: 0, wins: 0 };
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be blocked, the game then runs without saving.
  }
}
