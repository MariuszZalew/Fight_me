// Input-delay lockstep: holds the frames of both players until a tick has both of them.

// Ticks of the other player that are accepted ahead of the current one.
const MAX_LEAD = 120;

export class Lockstep {
  constructor({ localId, delay }) {
    this.localId = localId;
    this.delay = delay;
    this.tick = 0;
    this.frames = [new Map(), new Map()];
    // Nobody can have sent input for the first `delay` ticks.
    for (let tick = 0; tick < delay; tick++) {
      for (const frames of this.frames) frames.set(tick, { held: 0, actions: [] });
    }
  }

  canAdvance() {
    return this.frames[0].has(this.tick) && this.frames[1].has(this.tick);
  }

  advance(localFrame) {
    const scheduledTick = this.tick + this.delay;
    this.frames[this.localId].set(scheduledTick, localFrame);
    const frames = [this.frames[0].get(this.tick), this.frames[1].get(this.tick)];
    this.frames[0].delete(this.tick);
    this.frames[1].delete(this.tick);
    this.tick++;
    return { scheduledTick, frames };
  }

  receive(tick, frame) {
    const remote = this.frames[1 - this.localId];
    if (tick < this.tick || tick > this.tick + MAX_LEAD || remote.has(tick)) return;
    remote.set(tick, frame);
  }
}
