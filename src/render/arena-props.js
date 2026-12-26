// Animated arena props: swaying banners, brazier flames, floating boulders and rising embers.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
} from 'three';
import { createBannerTexture } from './arena-textures.js';
import { createGlowTexture } from './textures.js';
import { GATE_Z } from './arena-structures.js';

const BOULDER_COUNT = 26;
const EMBER_COUNT = 180;

export function addBanners(group) {
  const material = new MeshStandardMaterial({
    map: createBannerTexture(),
    side: DoubleSide,
    roughness: 0.85,
    transparent: true,
  });
  const banners = [];
  for (const side of [-1, 1]) {
    const banner = new Group();
    banner.position.set(side * 5.4, 9.85, GATE_Z + 0.55);
    const cloth = new Mesh(new PlaneGeometry(1.35, 4.2, 1, 8), material);
    cloth.position.y = -2.1;
    banner.add(cloth);
    group.add(banner);
    banners.push(banner);
  }

  return function updateBanners(time) {
    for (let i = 0; i < banners.length; i++) {
      banners[i].rotation.x = Math.sin(time * 1.7 + i) * 0.08;
      banners[i].rotation.z = Math.sin(time * 1.2 + i * 2) * 0.04;
    }
  };
}

export function addFlames(group) {
  const flameMaterial = (color, opacity) =>
    new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
    });
  const outerMaterial = flameMaterial(0xff8a24, 0.85);
  const innerMaterial = flameMaterial(0xffe2a0, 0.9);
  const flames = [];
  for (const side of [-1, 1]) {
    const flame = new Group();
    flame.position.set(side * 11.6, 1.75, 0);
    const outer = new Mesh(new ConeGeometry(0.72, 1.9, 9), outerMaterial);
    outer.position.y = 0.7;
    const inner = new Mesh(new ConeGeometry(0.4, 1.3, 8), innerMaterial);
    inner.position.y = 0.5;
    flame.add(outer, inner);
    group.add(flame);
    flames.push({ flame, outer, inner });
  }

  return function updateFlames(time) {
    for (let i = 0; i < flames.length; i++) {
      const { flame, outer, inner } = flames[i];
      const flicker =
        0.88 + Math.sin(time * 17 + i * 3) * 0.12 + Math.sin(time * 29 + i) * 0.07;
      outer.scale.set(1 + Math.sin(time * 13) * 0.08, flicker, 1);
      inner.scale.set(1, 0.85 + Math.cos(time * 23) * 0.15, 1);
      flame.rotation.y = time * 1.8 * (i ? -1 : 1);
    }
  };
}

export function addBoulders(group, rng) {
  const material = new MeshStandardMaterial({
    color: 0x2a2838,
    roughness: 0.85,
    flatShading: true,
  });
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 0), material, BOULDER_COUNT);
  const boulders = [];
  for (let i = 0; i < BOULDER_COUNT; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 20 + rng() * 42;
    boulders.push({
      angle,
      radius,
      y: 3 + rng() * 24,
      scale: 0.7 + rng() * 2.4,
      speed: 0.015 + rng() * 0.03,
      phase: rng() * 10,
    });
  }
  group.add(mesh);
  const dummy = new Object3D();

  return function updateBoulders(time) {
    for (let i = 0; i < boulders.length; i++) {
      const boulder = boulders[i];
      const angle = boulder.angle + time * boulder.speed;
      dummy.position.set(
        Math.cos(angle) * boulder.radius,
        boulder.y + Math.sin(time * 0.8 + boulder.phase) * 0.8,
        Math.sin(angle) * boulder.radius - 8,
      );
      dummy.rotation.set(time * 0.15 + boulder.phase, time * 0.12, boulder.phase);
      dummy.scale.set(boulder.scale, boulder.scale * 0.75, boulder.scale * 1.1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function addEmbers(group, rng) {
  const positions = new Float32Array(EMBER_COUNT * 3);
  const speeds = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) {
    positions[i * 3] = (rng() - 0.5) * 46;
    positions[i * 3 + 1] = rng() * 22;
    positions[i * 3 + 2] = (rng() - 0.5) * 36 - 4;
    speeds[i] = rng();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const material = new PointsMaterial({
    color: 0xff9d42,
    size: 0.14,
    map: createGlowTexture(),
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  group.add(new Points(geometry, material));

  return function updateEmbers(time, dt) {
    const array = geometry.attributes.position.array;
    for (let i = 0; i < EMBER_COUNT; i++) {
      array[i * 3 + 1] += dt * (0.8 + speeds[i] * 1.6);
      array[i * 3] += Math.sin(time * 1.5 + i) * dt * 0.35;
      if (array[i * 3 + 1] > 23) array[i * 3 + 1] = -1;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
