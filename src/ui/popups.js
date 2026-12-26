// Floating combat words: a fixed pool of elements projected from world space onto the screen.
import { Vector3 } from 'three';

const POOL_SIZE = 12;

export class Popups {
  constructor(layer) {
    this.items = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const element = document.createElement('div');
      element.className = 'combat-popup';
      layer.appendChild(element);
      this.items.push({ el: element, life: 0, max: 1, x: 0, y: 0, z: 0, vy: 1.4 });
    }
    this.cursor = 0;
    this.projected = new Vector3();
  }

  spawn(text, x, y, color) {
    const popup = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    popup.life = popup.max = 0.95;
    popup.x = x;
    popup.y = y;
    popup.z = 0.5;
    popup.vy = 1.3;
    popup.el.textContent = text;
    popup.el.style.color = color;
    popup.el.style.opacity = '1';
  }

  clear() {
    for (const popup of this.items) {
      popup.life = 0;
      popup.el.style.opacity = '0';
    }
  }

  update(dt, camera, width, height) {
    for (const popup of this.items) {
      if (popup.life <= 0) continue;
      popup.life -= dt;
      if (popup.life <= 0) {
        popup.el.style.opacity = '0';
        continue;
      }
      popup.y += popup.vy * dt;
      this.projected.set(popup.x, popup.y, popup.z).project(camera);
      const left = (this.projected.x * 0.5 + 0.5) * width;
      const top = (-this.projected.y * 0.5 + 0.5) * height;
      const opacity = Math.min(1, popup.life * 4);
      const scale = 0.85 + Math.min(0.25, (1 - popup.life / popup.max) * 1.2);
      popup.el.style.opacity = opacity.toFixed(2);
      popup.el.style.transform = `translate(-50%,-50%) translate(${left.toFixed(1)}px,${top.toFixed(1)}px) scale(${scale.toFixed(2)})`;
    }
  }
}
