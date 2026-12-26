// Pointer listeners for the on-screen buttons marked with data-touch.
export function bindTouchButtons(input, callbacks) {
  for (const button of document.querySelectorAll('[data-touch]')) {
    bindButton(input, callbacks, button);
  }
}

function bindButton(input, callbacks, button) {
  const action = button.dataset.touch;
  const player = Number(button.dataset.player || 0);
  const pointers = new Set();

  const release = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    button.classList.remove('pressed');
    if (input.touchHeld[player]) input.touchHeld[player].delete(action);
  };

  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    callbacks.onGesture();
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Capture is optional: the pointer may already be gone.
    }
    pointers.add(event.pointerId);
    button.classList.add('pressed');
    if (!['left', 'right', 'down', 'jump'].includes(action)) {
      input.pushAction(player, action);
      return;
    }
    if (input.touchHeld[player].has(action)) return;
    input.touchHeld[player].add(action);
    if (action === 'left' || action === 'right') {
      const now = performance.now() / 1000;
      if (now - input.touchTapTimes[player][action] < 0.26) input.pushAction(player, 'dash');
      input.touchTapTimes[player][action] = now;
    }
    if (action === 'jump') input.pushAction(player, 'jump');
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}
