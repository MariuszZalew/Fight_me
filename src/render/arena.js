// Builds the whole arena into the scene and returns its group and per-frame animation update.
import { Group, MeshStandardMaterial } from 'three';
import { createSky, addMountains } from './arena-sky.js';
import {
  addPlatform,
  createStaticBatch,
  placeFloorInlays,
  placeGate,
  placeLanterns,
  placeBraziers,
} from './arena-structures.js';
import { addBanners, addFlames, addBoulders, addEmbers } from './arena-props.js';

function createArenaMaterials() {
  const standard = (parameters) => new MeshStandardMaterial(parameters);
  return {
    basalt: standard({ color: 0x22242e, roughness: 0.82, metalness: 0.18 }),
    basaltDark: standard({ color: 0x141620, roughness: 0.88, metalness: 0.2 }),
    lacquer: standard({ color: 0x6d1522, roughness: 0.36, metalness: 0.35 }),
    lacquerDark: standard({ color: 0x2d0d16, roughness: 0.55, metalness: 0.3 }),
    gold: standard({ color: 0xc9923b, roughness: 0.3, metalness: 0.85 }),
    ember: standard({
      color: 0xff7a24,
      emissive: 0xff5a14,
      emissiveIntensity: 2.8,
      roughness: 0.3,
    }),
    roof: standard({ color: 0x191b26, roughness: 0.5, metalness: 0.55 }),
  };
}

export function createArena(scene, rng) {
  const group = new Group();
  scene.add(group);
  const materials = createArenaMaterials();

  // The call order below fixes both the rng sequence and the order of scene children
  const updateSky = createSky(group);
  const batch = createStaticBatch();
  addPlatform(group, materials, rng);
  placeFloorInlays(batch.place, materials);
  placeGate(batch.place, materials);
  placeLanterns(batch.place, materials);
  placeBraziers(batch.place, materials);
  addMountains(group, rng);
  batch.addTo(group, materials.ember);
  const updateBanners = addBanners(group);
  const updateFlames = addFlames(group);
  const updateBoulders = addBoulders(group, rng);
  const updateEmbers = addEmbers(group, rng);

  function update(time, dt) {
    updateSky(time);
    updateBanners(time);
    updateFlames(time);
    updateBoulders(time);
    updateEmbers(time, dt);
  }

  return { group, update };
}
