// Input state fed by the frames of an online match, and the capture of the local frame.
import { STEP } from '../config/constants.js';
import { InputState } from '../input/input-state.js';

const LEFT = 1;
const RIGHT = 2;
const DOWN = 4;

export class OnlineInput extends InputState {
  constructor() {
    super();
    this.frameHeld = [0, 0];
  }

  applyFrames(frames) {
    for (let player = 0; player < 2; player++) {
      this.frameHeld[player] = frames[player].held;
      for (const action of frames[player].actions) this.pushAction(player, action);
    }
  }

  // Jumping is an action, so no frame carries a held jump.
  readHeld(player) {
    const held = this.frameHeld[player];
    return {
      left: Boolean(held & LEFT),
      right: Boolean(held & RIGHT),
      down: Boolean(held & DOWN),
      jump: false,
    };
  }
}

export function captureFrame(input) {
  const { left, right, down } = input.readHeld(0);
  const held = (left ? LEFT : 0) | (right ? RIGHT : 0) | (down ? DOWN : 0);
  const actions = input.buf[0].map((entry) => entry.action);
  input.buf[0].length = 0;
  // The match reads the online input, so this clock of the double tap must be run here.
  input.update(STEP);
  return { held, actions };
}
