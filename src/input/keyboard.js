// Keyboard listeners: held keys, buffered actions, double-tap dash and the system keys.
import { GAME_KEYS, bindingsForMode } from '../config/key-bindings.js';

export function bindKeyboard(input, callbacks) {
  window.addEventListener(
    'keydown',
    (event) => {
      if (GAME_KEYS.has(event.code)) event.preventDefault();
      if (event.repeat) return;
      callbacks.onGesture();
      const code = event.code;
      input.held.add(code);
      if (code === 'Escape' || code === 'KeyP') {
        callbacks.onPause();
        return;
      }
      if (code === 'KeyM') {
        callbacks.onMute();
        return;
      }
      if ((code === 'Space' || code === 'Enter') && callbacks.onConfirm(code)) return;
      if (!input.enabled) return;
      pushBoundActions(input, code);
    },
    { passive: false },
  );
  window.addEventListener('keyup', (event) => {
    input.held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.releaseAll();
    callbacks.onBlur();
  });
}

function pushBoundActions(input, code) {
  const bindings = bindingsForMode(input.mode);
  for (let player = 0; player < bindings.length; player++) {
    const keys = bindings[player];
    for (const action of ['light', 'heavy', 'special', 'ult', 'dash', 'jump']) {
      if (keys[action].includes(code)) input.pushAction(player, action);
    }
    for (const direction of ['left', 'right']) {
      if (!keys[direction].includes(code)) continue;
      if (input.simTime - input.lastKeyTap[player][direction] < 0.25) {
        input.pushAction(player, 'dash');
      }
      input.lastKeyTap[player][direction] = input.simTime;
    }
  }
}
