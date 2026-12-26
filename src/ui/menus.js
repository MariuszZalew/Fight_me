// Menu buttons, screen visibility, mode/difficulty selection, sound and quality labels.
import { byId } from './dom.js';
import { MENU_ICON, PAUSE_ICON, soundIcon } from './icons.js';

const setHidden = (id, hidden) => byId(id).classList.toggle('hidden', hidden);

export function bindMenus(handlers) {
  byId('btn-pause').innerHTML = PAUSE_ICON;
  for (const button of document.querySelectorAll('.mode-btn')) {
    button.addEventListener('click', () => {
      handlers.click();
      handlers.selectMode(button.dataset.mode);
    });
  }
  for (const button of document.querySelectorAll('.diff-btn')) {
    button.addEventListener('click', () => {
      handlers.click();
      handlers.selectDifficulty(button.dataset.diff);
    });
  }
  const onClick = (id, action) => {
    byId(id).addEventListener('click', (event) => {
      event.preventDefault();
      handlers.click();
      action();
    });
  };
  onClick('btn-start', handlers.start);
  onClick('btn-rematch', handlers.start);
  onClick('btn-title', handlers.title);
  onClick('btn-resume', handlers.resume);
  onClick('btn-restart', handlers.restart);
  onClick('btn-quit', handlers.quit);
  onClick('btn-pause', handlers.pause);
  onClick('btn-mute', handlers.mute);
  onClick('btn-sound-title', handlers.mute);
  onClick('btn-sound-pause', handlers.mute);
  onClick('btn-quality-title', handlers.quality);
  onClick('btn-quality-pause', handlers.quality);
  onClick('btn-close-pause', handlers.resume);
  onClick('btn-fullscreen', handlers.fullscreen);
  // A button left focused by the mouse would take Space away from the game.
  document.addEventListener('click', (event) => {
    if (event.detail > 0) document.activeElement?.closest('button')?.blur();
  });
}

export function toggleFullscreen(showToast) {
  try {
    if (document.fullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen();
      return;
    }
    const root = document.documentElement;
    const request = root.requestFullscreen && root.requestFullscreen();
    if (request && request.catch) {
      request.catch(() => showToast('Fullscreen is unavailable in this browser view'));
    }
  } catch {
    showToast('Fullscreen is unavailable here');
  }
}

export function showMenuSelections(mode, difficulty, isTouch) {
  if (isTouch) document.querySelector('.mode-btn[data-mode="two"]')?.classList.add('hidden');
  for (const button of document.querySelectorAll('.mode-btn')) {
    button.classList.toggle('active', button.dataset.mode === mode);
  }
  for (const button of document.querySelectorAll('.diff-btn')) {
    button.classList.toggle('active', button.dataset.diff === difficulty);
    button.disabled = mode === 'two';
  }
  byId('difficulty-row').classList.toggle('dimmed', mode === 'two');
  setHidden('difficulty-row', mode === 'online');
  setHidden('btn-start', mode === 'online');
  setHidden('online-panel', mode !== 'online');
}

export function showSettings(muted, quality) {
  const sound = `${soundIcon(muted)}<span>${muted ? 'SOUND OFF' : 'SOUND ON'}</span>`;
  byId('btn-mute').innerHTML = soundIcon(muted);
  byId('btn-mute').setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
  byId('btn-sound-title').innerHTML = sound;
  byId('btn-sound-pause').innerHTML = sound;

  const label = quality === 'high' ? 'FX: HIGH' : 'FX: LITE';
  const chip = `<span class="fx-dot"></span><span>${label}</span>`;
  byId('btn-quality-title').innerHTML = chip;
  byId('btn-quality-pause').innerHTML = chip;
}

export function showFightScreens() {
  document.body.classList.add('in-fight');
  setHidden('title-screen', true);
  setHidden('result-screen', true);
  setHidden('pause-screen', true);
  setHidden('hud', false);
  setHidden('tutorial-strip', false);
}

export function showTitleScreens() {
  document.body.classList.remove('in-fight', 'in-cinematic');
  setHidden('title-screen', false);
  setHidden('result-screen', true);
  setHidden('pause-screen', true);
  setHidden('hud', true);
  setHidden('touch-controls', true);
  setHidden('tutorial-strip', true);
}

export function showResultScreen() {
  setHidden('result-screen', false);
  setHidden('touch-controls', true);
  setHidden('tutorial-strip', true);
}

export const isResultScreenOpen = () => !byId('result-screen').classList.contains('hidden');

// An online fight cannot stop, so its dialog is a menu and not a pause.
export function setPauseOnline(online) {
  const setLabel = (id, text) => byId(id).setAttribute('aria-label', text);
  setHidden('btn-restart', online);
  byId('pause-screen').classList.toggle('see-through', online);
  byId('pause-kicker').textContent = online ? 'THE FIGHT GOES ON' : 'MATCH SUSPENDED';
  byId('pause-title').textContent = online ? 'MENU' : 'PAUSED';
  byId('pause-hint').textContent = online ? 'ESC / P TO CLOSE' : 'ESC / P TO RESUME';
  byId('btn-resume').firstElementChild.textContent = online ? 'BACK TO FIGHT' : 'RESUME FIGHT';
  byId('btn-quit').firstElementChild.textContent = online ? 'LEAVE MATCH' : 'QUIT TO TITLE';
  byId('btn-pause').innerHTML = online ? MENU_ICON : PAUSE_ICON;
  setLabel('pause-screen', online ? 'Match menu' : 'Game paused');
  setLabel('btn-pause', online ? 'Open menu' : 'Pause game');
  setLabel('btn-close-pause', online ? 'Close menu' : 'Resume game');
}

export const setPauseVisible = (visible) => setHidden('pause-screen', !visible);

export const setTouchControlsVisible = (visible) => setHidden('touch-controls', !visible);
