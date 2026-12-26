// Keyboard layouts per mode and the keys whose browser default is suppressed.

export const SOLO_BINDINGS = [
  {
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    jump: ['KeyW', 'ArrowUp', 'Space'],
    down: ['KeyS', 'ArrowDown'],
    light: ['KeyJ', 'KeyZ'],
    heavy: ['KeyK', 'KeyX'],
    special: ['KeyL', 'KeyC'],
    ult: ['KeyU', 'KeyV'],
    dash: ['ShiftLeft', 'ShiftRight'],
  },
];

export const TWO_PLAYER_BINDINGS = [
  {
    left: ['KeyA'],
    right: ['KeyD'],
    jump: ['KeyW'],
    down: ['KeyS'],
    light: ['KeyF'],
    heavy: ['KeyG'],
    special: ['KeyH'],
    ult: ['KeyR'],
    dash: ['ShiftLeft'],
  },
  {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    jump: ['ArrowUp'],
    down: ['ArrowDown'],
    light: ['KeyJ'],
    heavy: ['KeyK'],
    special: ['KeyL'],
    ult: ['KeyU'],
    dash: ['ShiftRight', 'Period'],
  },
];

export const GAME_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyJ',
  'KeyK',
  'KeyL',
  'KeyU',
  'KeyF',
  'KeyG',
  'KeyH',
  'KeyR',
  'KeyV',
  'KeyZ',
  'KeyX',
  'KeyC',
]);

export function bindingsForMode(mode) {
  return mode === 'two' ? TWO_PLAYER_BINDINGS : SOLO_BINDINGS;
}
