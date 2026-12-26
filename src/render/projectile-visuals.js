// Pool of projectile models (core, orbit ring, halo sprite) added hidden to the scene.
import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
} from 'three';
import { PROJECTILE_POOL_SIZE } from '../config/constants.js';

export function createProjectileVisuals(scene, glowTexture) {
  const visuals = [];
  const coreGeometry = new SphereGeometry(0.24, 14, 10);
  const ringGeometry = new TorusGeometry(0.38, 0.045, 8, 24);
  for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
    const group = new Group();
    const mat = new MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 3.5,
      roughness: 0.2,
    });
    const core = new Mesh(coreGeometry, mat);
    const ring = new Mesh(ringGeometry, mat);
    const haloMaterial = new SpriteMaterial({
      map: glowTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const halo = new Sprite(haloMaterial);
    halo.scale.set(2.3, 2.3, 1);
    group.add(core, ring, halo);
    group.visible = false;
    scene.add(group);
    visuals.push({ group, ring, halo, mat, color: 0xffffff });
  }
  return visuals;
}
