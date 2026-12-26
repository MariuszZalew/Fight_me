// Screen-wide messages: round banner, toast, overdrive banner with letterbox, colour flash.
import { byId, restartAnimation } from './dom.js';

export class Announcer {
  constructor() {
    this.flashAlpha = 0;
    this.flashColor = '255,220,180';
    this.toastTimer = undefined;
  }

  announce(main, sub = '', duration = 1.2) {
    const banner = byId('announce');
    byId('announce-main').textContent = main;
    byId('announce-sub').textContent = sub;
    banner.style.setProperty('--dur', `${duration}s`);
    restartAnimation(banner, 'pop');
  }

  showToast(text) {
    const toast = byId('toast');
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  showUltBanner(title, subtitle) {
    byId('ult-title').textContent = title;
    byId('ult-sub').textContent = subtitle;
    document.body.classList.add('in-cinematic');
    byId('ult-banner').classList.add('show');
  }

  hideUltBanner() {
    document.body.classList.remove('in-cinematic');
    byId('ult-banner').classList.remove('show');
  }

  flash(rgb, alpha) {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
    this.flashColor = rgb;
  }

  updateFlash(dt) {
    if (this.flashAlpha <= 0) return;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.4);
    const layer = byId('fx-flash');
    layer.style.background = `rgb(${this.flashColor})`;
    layer.style.opacity = this.flashAlpha.toFixed(3);
  }
}
