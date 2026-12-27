// Composition root: builds the game, runs the frame loop and handles settings, menus and pause.
import { createRng } from '../core/rng.js';
import { STEP } from '../config/constants.js';
import { FIGHTER_PROFILES } from '../config/fighters.js';
import { Match } from '../match/match.js';
import { Stage } from '../render/stage.js';
import { createArena } from '../render/arena.js';
import { Effects } from '../render/effects.js';
import { createFighterRig } from '../render/fighter-rig.js';
import { updateFighterView } from '../render/fighter-view.js';
import { POSE_SIZE } from '../render/poses.js';
import { CameraRig } from '../render/camera-rig.js';
import { AudioEngine } from '../audio/audio-engine.js';
import { InputState } from '../input/input-state.js';
import { bindKeyboard } from '../input/keyboard.js';
import { bindTouchButtons } from '../input/touch.js';
import { byId } from '../ui/dom.js';
import { Announcer } from '../ui/announcer.js';
import { Popups } from '../ui/popups.js';
import { updateHud } from '../ui/hud.js';
import { renderControls } from '../ui/controls-help.js';
import * as menus from '../ui/menus.js';
import { createFeedback } from './feedback.js';
import { OnlinePlay } from './online.js';
import { loadSave, persistSave } from './save.js';

const RNG_SEED = 20261226;
const MAX_FRAME_SECONDS = 0.133;
const MAX_STEPS_PER_FRAME = 8;

const isTouchDevice = () =>
  window.matchMedia('(pointer: coarse)').matches ||
  new URLSearchParams(location.search).has('touch');

export class Game {
  constructor() {
    const rng = createRng(RNG_SEED);
    this.save = loadSave();
    this.audio = new AudioEngine();
    this.audio.muted = this.save.muted;
    this.quality = this.save.quality || 'high';

    // Order matters: the arena and then the effects draw from the shared rng.
    this.stage = new Stage(byId('stage'), this.quality);
    this.arena = createArena(this.stage.scene, rng);
    this.effects = new Effects(this.stage.scene, rng);
    this.rigs = FIGHTER_PROFILES.map((profile) => createFighterRig(profile.rig));
    for (const rig of this.rigs) this.stage.scene.add(rig.root);
    this.cameraRig = new CameraRig(this.stage.camera);
    this.announcer = new Announcer();
    this.popups = new Popups(byId('popup-layer'));
    this.poseBuffers = [new Float32Array(POSE_SIZE), new Float32Array(POSE_SIZE)];

    this.timeVisual = 0;
    this.accumulator = 0;
    this.lastTs = performance.now();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isTouch = isTouchDevice();

    this.input = new InputState();
    this.match = new Match({
      rng,
      input: this.input,
      feedback: createFeedback(this),
      save: this.save,
    });
    this.online = new OnlinePlay(this);
    this.bindInput();
    this.input.mode = this.match.mode;
    this.bindMenus();
    this.applySettingsUI();
    this.match.resetAttract(true);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.autoPause();
    });
    requestAnimationFrame((timestamp) => this.frame(timestamp));
  }

  bindInput() {
    const callbacks = {
      onGesture: () => this.audio.unlock(),
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
      onConfirm: () => this.onConfirmKey(),
      onBlur: () => this.autoPause(),
    };
    bindKeyboard(this.input, callbacks);
    bindTouchButtons(this.input, callbacks);
  }

  bindMenus() {
    menus.bindMenus({
      click: () => {
        this.audio.unlock();
        this.audio.ui();
      },
      selectMode: (mode) => this.selectMode(mode),
      selectDifficulty: (difficulty) => this.selectDifficulty(difficulty),
      start: () => this.startMatch(),
      title: () => this.toTitle(),
      resume: () => this.setPaused(false),
      restart: () => {
        this.setPaused(false);
        this.startMatch();
      },
      quit: () => {
        this.setPaused(false);
        this.toTitle();
      },
      pause: () => this.togglePause(),
      mute: () => this.toggleMute(),
      quality: () => this.toggleQuality(),
      fullscreen: () => menus.toggleFullscreen((text) => this.announcer.showToast(text)),
    });
    this.updateMenuSelections();
  }

  selectMode(mode) {
    if (mode !== 'online') this.online.closeRoom();
    this.match.mode = mode;
    this.input.mode = mode;
    this.updateMenuSelections();
  }

  selectDifficulty(difficulty) {
    this.match.difficulty = difficulty;
    this.save.difficulty = difficulty;
    this.persist();
    this.updateMenuSelections();
  }

  updateMenuSelections() {
    // Two players need a keyboard.
    if (this.isTouch && this.match.mode === 'two') {
      this.match.mode = 'solo';
      this.input.mode = 'solo';
    }
    menus.showMenuSelections(this.match.mode, this.match.difficulty, this.isTouch);
    renderControls(this.match.mode, this.save);
  }

  applySettingsUI() {
    menus.showSettings(this.save.muted, this.quality);
  }

  persist() {
    persistSave(this.save);
  }

  toggleMute() {
    this.audio.unlock();
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    this.persist();
    this.applySettingsUI();
  }

  toggleQuality() {
    this.quality = this.quality === 'high' ? 'low' : 'high';
    this.save.quality = this.quality;
    this.persist();
    this.stage.setQuality(this.quality);
    this.applySettingsUI();
    this.resize();
  }

  // An online match starts from the lobby, and a rematch needs both players.
  startMatch() {
    if (this.match.mode === 'online') this.online.requestRematch();
    else this.match.startMatch();
  }

  toTitle() {
    this.online.leaveMatch();
    this.match.showTitle();
  }

  // Returns true when the key was used to start a match.
  onConfirmKey() {
    const onResult = this.match.screen === 'result' && menus.isResultScreenOpen();
    if (this.match.screen !== 'title' && !onResult) return false;
    this.startMatch();
    return true;
  }

  togglePause() {
    if (this.match.screen !== 'fight' || this.match.phase === 'matchEnd') return;
    this.setPaused(!(this.online.playing ? this.online.menuOpen : this.match.paused));
  }

  autoPause() {
    if (this.online.playing) return;
    const { screen, paused, phase } = this.match;
    if (screen === 'fight' && !paused && phase !== 'matchEnd') this.setPaused(true);
  }

  setPaused(paused) {
    if (this.online.playing) {
      this.online.setMenuOpen(paused);
      return;
    }
    if (!this.match.setPaused(paused)) return;
    menus.setPauseVisible(this.match.paused);
    this.updateTouchVisibility();
    this.audio.mode = this.match.paused ? 'paused' : 'fight';
    this.lastTs = performance.now();
  }

  updateTouchVisibility() {
    const { screen, mode } = this.match;
    menus.setTouchControlsVisible(screen === 'fight' && this.isTouch && mode !== 'two');
  }

  resize() {
    this.stage.resize(window.innerWidth, window.innerHeight);
    this.isTouch = isTouchDevice();
    this.updateTouchVisibility();
  }

  frame(timestamp) {
    const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, (timestamp - this.lastTs) / 1000));
    this.lastTs = timestamp;
    if (!this.match.paused) this.advance(dt);
    this.updateVisuals(dt);
    updateHud(this.match, dt, this.isTouch);
    this.updateCamera(dt);
    this.stage.render();
    if (!window.__GAME_READY__) window.__GAME_READY__ = true;
    requestAnimationFrame((next) => this.frame(next));
  }

  // Hitstop freezes the simulation; otherwise it runs in fixed steps, slowed by slow motion.
  advance(dt) {
    const match = this.match;
    const frozen = match.hitstop > 0;
    if (this.online.playing) this.online.advance(dt);
    else if (frozen) match.hitstop -= dt;
    else this.advanceLocal(dt);
    if (frozen) {
      this.cameraRig.decayTrauma(dt * 1.2);
    } else {
      const scale = match.hitstop > 0 ? 0.05 : Math.max(0.45, match.timeScale);
      this.effects.update(dt * scale, this.stage.camera);
    }
    this.arena.update(match.time, dt * (match.slowmoTimer > 0 ? 0.5 : 1));
    this.timeVisual += dt * (match.timeScale > 0.5 ? 1 : 0.4);
  }

  advanceLocal(dt) {
    const match = this.match;
    if (match.slowmoTimer > 0) {
      match.slowmoTimer -= dt;
      if (match.slowmoTimer <= 0) match.timeScale = 1;
    }
    this.accumulator += dt * match.timeScale;
    let steps = 0;
    while (this.accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
      match.step(STEP);
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
  }

  updateVisuals(dt) {
    for (let i = 0; i < 2; i++) {
      const fighter = this.match.fighters[i];
      updateFighterView(fighter, this.rigs[i], this.poseBuffers[i], dt, this.timeVisual);
    }
    this.updateCinematic(dt);
    this.announcer.updateFlash(dt);
    this.cameraRig.decayTrauma(dt * 2.3);
    this.popups.update(dt, this.stage.camera, window.innerWidth, window.innerHeight);
  }

  updateCinematic(dt) {
    const cinematic = this.match.cinematic;
    if (!cinematic || this.match.paused) return;
    cinematic.timer -= dt;
    if (cinematic.timer <= 0) {
      this.match.cinematic = null;
      this.announcer.hideUltBanner();
    }
  }

  updateCamera(dt) {
    const { match, timeVisual, isTouch, reducedMotion } = this;
    this.cameraRig.update(dt, { match, timeVisual, isTouch, reducedMotion });
  }
}
