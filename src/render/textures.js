// Small radial-gradient canvas textures: the additive glow dot and the fighters' ground shadow.
import { CanvasTexture } from 'three';

function createRadialTexture(innerRadius, stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, innerRadius, 64, 64, 64);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

export function createGlowTexture() {
  return createRadialTexture(2, [
    [0, 'rgba(255,255,255,1)'],
    [0.22, 'rgba(255,255,255,0.85)'],
    [0.5, 'rgba(255,255,255,0.25)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
}

export function createBlobTexture() {
  return createRadialTexture(4, [
    [0, 'rgba(0,0,0,0.85)'],
    [0.5, 'rgba(0,0,0,0.45)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
}
