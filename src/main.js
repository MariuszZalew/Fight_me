// Entry point: boots the game once the page is parsed, or shows the WebGL fallback.
import { Game } from './app/game.js';
import { installDebugApi } from './app/debug-api.js';

window.addEventListener('DOMContentLoaded', () => {
  try {
    installDebugApi(new Game());
  } catch (error) {
    console.error('Failed to boot Cinder Ring', error);
    document.getElementById('webgl-fallback')?.classList.remove('hidden');
  }
});
