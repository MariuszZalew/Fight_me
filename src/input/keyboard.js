// Keyboard listeners: held keys, buffered actions, double-tap dash and the system keys.
import { GAME_KEYS, bindingsForMode } from '../config/key-bindings.js';

export function bindKeyboard(input, callbacks) {
  window.addEventListener(
    'keydown',
    (event) => {
      // Shortcuts, text fields and a focused button keep their keys.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select')) return;
      const isConfirmKey = event.code === 'Space' || event.code === 'Enter';
      if (isConfirmKey && event.target.closest?.('button')) return;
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
      if (isConfirmKey && callbacks.onConfirm(code)) return;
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
