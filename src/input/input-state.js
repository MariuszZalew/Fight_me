// Held keys, touch holds and the per-player buffer of recently pressed actions.
import { bindingsForMode } from '../config/key-bindings.js';
import { INPUT_BUFFER_SECONDS, INPUT_BUFFER_SIZE } from '../config/constants.js';

export class InputState {
  constructor() {
    this.held = new Set();
    this.mode = 'solo';
    this.enabled = true;
    this.touchHeld = [new Set(), new Set()];
    this.touchTapTimes = [
      { left: -9, right: -9 },
      { left: -9, right: -9 },
    ];
    this.buf = [[], []];
    this.simTime = 0;
    this.lastKeyTap = [
      { left: -9, right: -9 },
      { left: -9, right: -9 },
    ];
  }

  pushAction(player, action) {
    const buffer = this.buf[player];
    buffer.push({ action, age: 0 });
    if (buffer.length > INPUT_BUFFER_SIZE) buffer.shift();
  }

  // Takes the first buffered action of the list, which is ordered by priority.
  consume(player, actions) {
    const buffer = this.buf[player];
    for (const action of actions) {
      const index = buffer.findIndex((entry) => entry.action === action);
      if (index >= 0) {
        buffer.splice(index, 1);
        return action;
      }
    }
    return null;
  }

  clearBuffers() {
    this.buf[0].length = 0;
    this.buf[1].length = 0;
  }

  releaseAll() {
    this.held.clear();
    this.touchHeld[0].clear();
    this.touchHeld[1].clear();
  }

  readHeld(player) {
    const binding = bindingsForMode(this.mode)[player];
    const touch = this.touchHeld[player];
    const isDown = (codes) => codes.some((code) => this.held.has(code));
    return {
      left: isDown(binding.left) || touch.has('left'),
      right: isDown(binding.right) || touch.has('right'),
      down: isDown(binding.down) || touch.has('down'),
      jump: isDown(binding.jump) || touch.has('jump'),
    };
  }

  update(dt) {
    this.simTime += dt;
    for (let player = 0; player < 2; player++) {
      const buffer = this.buf[player];
      for (let i = buffer.length - 1; i >= 0; i--) {
        buffer[i].age += dt;
        if (buffer[i].age > INPUT_BUFFER_SECONDS) buffer.splice(i, 1);
      }
    }
  }
}
