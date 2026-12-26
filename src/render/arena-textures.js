// Procedural canvas textures of the arena: stone floor, gate banners and mountain silhouettes.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { clamp } from '../core/math.js';

export function createFloorTexture(rng) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#3a4052';
  context.fillRect(0, 0, 512, 512);

  // Offset rows of tiles
  const tile = 64;
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const offset = (row % 2) * 32;
      const x = (column * tile + offset) % 512;
      const shade = Math.floor(56 + rng() * 28);
      context.fillStyle = `rgb(${shade},${shade + 2},${shade + 10})`;
      context.fillRect(x + 2, row * tile + 2, tile - 4, tile - 4);
      context.strokeStyle = 'rgba(255,190,120,0.08)';
      context.strokeRect(x + 3, row * tile + 3, tile - 6, tile - 6);
    }
  }

  // Speckles
  for (let i = 0; i < 3800; i++) {
    const tone = rng() > 0.5 ? 255 : 0;
    context.fillStyle = `rgba(${tone},${tone},${tone},${0.02 + rng() * 0.05})`;
    context.fillRect(rng() * 512, rng() * 512, 1 + rng() * 2, 1 + rng() * 2);
  }

  // Cracks
  context.strokeStyle = 'rgba(8,10,16,0.55)';
  context.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    let x = rng() * 512;
    let y = rng() * 512;
    context.beginPath();
    context.moveTo(x, y);
    for (let segment = 0; segment < 5; segment++) {
      x += (rng() - 0.5) * 34;
      y += (rng() - 0.5) * 34;
      context.lineTo(x, y);
    }
    context.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const context = canvas.getContext('2d');
  context.fillStyle = '#7b1322';
  context.fillRect(0, 0, 128, 384);
  context.fillStyle = '#2a0810';
  context.fillRect(0, 340, 128, 44);
  context.strokeStyle = '#e8b65c';
  context.lineWidth = 5;
  context.strokeRect(10, 10, 108, 324);
  context.beginPath();
  context.arc(64, 105, 34, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = '#e8b65c';
  context.beginPath();
  context.arc(64, 105, 20, 0, Math.PI * 2);
  context.fill();
  context.lineCap = 'round';
  for (const [y, width] of [
    [185, 66],
    [222, 44],
    [262, 72],
    [298, 50],
  ]) {
    context.beginPath();
    context.moveTo(64 - width / 2, y);
    context.lineTo(64 + width / 2, y - 4);
    context.stroke();
  }
  context.beginPath();
  context.moveTo(64, 172);
  context.lineTo(58, 312);
  context.stroke();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// layer 0 is the farthest ridge
export function createMountainTexture(rng, layer) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, 2048, 512);

  // Ridge heights: five octaves of fading random bumps
  const samples = 256;
  const ridge = new Float32Array(samples);
  for (let octave = 0; octave < 5; octave++) {
    const amplitude = (75 / (octave + 1)) * (1 + layer * 0.15);
    const step = Math.max(4, 64 >> octave);
    for (let start = 0; start < samples; start += step) {
      const offset = (rng() - 0.5) * amplitude;
      const span = Math.min(step, samples - start);
      for (let i = 0; i < span; i++) ridge[(start + i) % samples] += offset * (1 - i / span);
    }
  }

  const [red, green, blue] =
    layer === 0 ? [96, 45, 66] : layer === 1 ? [64, 30, 48] : [39, 20, 36];
  const gradient = context.createLinearGradient(0, 40, 0, 512);
  gradient.addColorStop(0, `rgb(${red + 18},${green + 10},${blue + 12})`);
  gradient.addColorStop(0.45, `rgb(${red},${green},${blue})`);
  gradient.addColorStop(
    1,
    `rgb(${Math.round(red * 0.7)},${Math.round(green * 0.65)},${Math.round(blue * 0.75)})`,
  );
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(0, 512);
  const base = 150 + layer * 58;
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * 2048;
    context.lineTo(x, clamp(base - ridge[i % samples], 35, 430));
  }
  context.lineTo(2048, 512);
  context.closePath();
  context.fill();

  // Lit gullies
  context.strokeStyle = `rgba(255,150,95,${0.12 - layer * 0.03})`;
  context.lineWidth = 2;
  for (let i = 4; i < samples - 4; i += 9) {
    const x = (i / samples) * 2048;
    const y = base - ridge[i];
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 26, y + 80);
    context.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
