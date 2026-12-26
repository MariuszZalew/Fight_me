// Fight and title camera: framing, smoothing and trauma-based shake.
import { INTRO_SECONDS } from '../config/constants.js';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.trauma = 0;
    this.camFocusX = 0;
    this.camDist = 15;
    this.camYaw = 0;
    this.camY = undefined;
    this.camTargetY = undefined;
  }

  addTrauma(amount) {
    this.trauma = Math.max(this.trauma, amount);
  }

  decayTrauma(amount) {
    this.trauma = Math.max(0, this.trauma - amount);
  }

  resetYaw() {
    this.camYaw = 0;
  }

  update(dt, { match, timeVisual, isTouch, reducedMotion }) {
    const { lookY, yaw, height } =
      match.screen === 'title'
        ? this.frameTitle(dt, match, timeVisual)
        : this.frameFight(dt, match, timeVisual, isTouch);

    const distance = this.camDist;
    const shakeScale = reducedMotion ? 0.2 : 1;
    const shake = this.trauma * this.trauma * shakeScale;
    const clock = performance.now() * 0.001;
    const shakeX = Math.sin(clock * 83) * 0.42 * shake;
    const shakeY = Math.cos(clock * 67) * 0.32 * shake;
    const shakeZ = Math.sin(clock * 91) * 0.22 * shake;
    this.camera.position.set(
      this.camFocusX + Math.sin(yaw) * distance + shakeX,
      height + shakeY,
      Math.cos(yaw) * distance + shakeZ,
    );
    this.camera.lookAt(this.camFocusX + shakeX * 0.4, lookY + shakeY * 0.4, 0);
    if (shake > 0.001) this.camera.rotation.z += Math.sin(clock * 73) * 0.025 * shake;
  }

  frameTitle(dt, match, timeVisual) {
    const aspect = this.camera.aspect;
    const middle = (match.fighters[0].x + match.fighters[1].x) * 0.5;
    const focus = aspect > 1.25 ? middle - 2.1 : middle;
    const lookY = aspect > 1.25 ? 2.45 : 2.8;
    const yaw = Math.sin(timeVisual * 0.2) * 0.22 + 0.12;
    const distance = aspect < 0.9 ? 20.5 : 16.6;
    const height = aspect < 0.9 ? 4.3 : 3.65;
    this.camFocusX += (focus - this.camFocusX) * Math.min(1, dt * 3);
    this.camDist += (distance - this.camDist) * Math.min(1, dt * 3);
    return { lookY, yaw, height };
  }

  frameFight(dt, match, timeVisual, isTouch) {
    const aspect = this.camera.aspect;
    const [first, second] = match.fighters;
    const middle = Math.max(-4.6, Math.min(4.6, (first.x + second.x) * 0.5));
    const gap = Math.abs(first.x - second.x);
    const halfFovTan = Math.tan(((this.camera.fov * Math.PI) / 180) * 0.5);
    let distance = Math.max(3.7, gap * 0.5 + 3.3) / (halfFovTan * aspect) + 0.8;
    const minDistance = aspect > 1.75 ? 12.6 : 14.2;
    distance = Math.max(minDistance, Math.min(29, distance));
    let focus = middle;
    let lookY = isTouch ? 1.85 : 2.28;
    let height = isTouch ? 3.35 : 3.55;
    let yaw = 0;
    if (match.phase === 'intro') {
      yaw = (match.phaseTimer / INTRO_SECONDS) * 0.5;
      distance *= 0.93;
    }
    if (match.cinematic) {
      const owner = match.fighters[match.cinematic.owner];
      focus = owner.x + owner.facing * 1.2;
      distance *= 0.78;
      height = 2.25;
      lookY = 1.5;
    } else if (match.phase === 'roundEnd') {
      const fallen = first.state === 'ko' ? first : second.state === 'ko' ? second : first;
      focus = Math.max(-5.5, Math.min(5.5, fallen.x * 0.65 + middle * 0.35));
      distance *= 0.82;
      yaw = Math.sin(timeVisual * 0.7) * 0.12;
      height = 2.5;
    }
    // Never zoom in so far that a fighter leaves the frame
    const reach = Math.max(Math.abs(first.x - middle), Math.abs(second.x - middle));
    distance = Math.max(distance, (reach + 2.4) / (halfFovTan * aspect));

    const follow = 1 - Math.exp(-dt * (match.phase === 'intro' ? 2.4 : 7));
    this.camFocusX += (focus - this.camFocusX) * follow;
    this.camDist += (distance - this.camDist) * (1 - Math.exp(-dt * 5));
    this.camY = (this.camY || 3.1) + (height - (this.camY || 3.1)) * follow;
    this.camTargetY = (this.camTargetY || 1.45) + (lookY - (this.camTargetY || 1.45)) * follow;
    this.camYaw += (yaw - this.camYaw) * follow;
    return { lookY: this.camTargetY, yaw: this.camYaw, height: this.camY };
  }
}
