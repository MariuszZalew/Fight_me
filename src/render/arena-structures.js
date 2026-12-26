// Static stonework of the arena: fighting platform, floor inlays, gate, lanterns and braziers.
import {
  BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFloorTexture } from './arena-textures.js';

export const GATE_Z = -14.5;

export function addPlatform(group, materials, rng) {
  const map = createFloorTexture(rng);
  const floorMaterial = new MeshStandardMaterial({
    map,
    color: 0xc2c8d8,
    roughness: 0.68,
    metalness: 0.22,
  });
  const platform = new Mesh(new CylinderGeometry(12.6, 13.6, 1.7, 12), floorMaterial);
  platform.position.y = -0.85;
  platform.receiveShadow = true;
  group.add(platform);

  const rim = new Mesh(new TorusGeometry(13.25, 0.09, 8, 72), materials.ember);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -1.3;
  group.add(rim);
}

// Collects placed geometries per material so that each material ends up as one mesh
export function createStaticBatch() {
  const byMaterial = new Map();

  function place(geometry, material, x, y, z, rotationX = 0, rotationY = 0, rotationZ = 0) {
    const matrix = new Matrix4();
    const quaternion = new Quaternion().setFromEuler(new Euler(rotationX, rotationY, rotationZ));
    matrix.compose(new Vector3(x, y, z), quaternion, new Vector3(1, 1, 1));
    const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    // mergeGeometries needs the same attribute set on every input
    for (const name of Object.keys(copy.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') copy.deleteAttribute(name);
    }
    if (!copy.attributes.uv) {
      const uv = new Float32Array(copy.attributes.position.count * 2);
      copy.setAttribute('uv', new BufferAttribute(uv, 2));
    }
    copy.applyMatrix4(matrix);
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material).push(copy);
  }

  function addTo(group, unshadowedMaterial) {
    for (const [material, geometries] of byMaterial.entries()) {
      const mesh = new Mesh(mergeGeometries(geometries, false), material);
      mesh.castShadow = material !== unshadowedMaterial;
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
  }

  return { place, addTo };
}

export function placeFloorInlays(place, materials) {
  for (const radius of [4.2, 8.9, 9.6]) {
    const geometry = new TorusGeometry(radius, radius === 9.6 ? 0.045 : 0.025, 6, 96);
    const material = radius === 9.6 ? materials.ember : materials.gold;
    place(geometry, material, 0, 0.012, 0, Math.PI / 2);
  }
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const radius = 9.25;
    place(
      new RoundedBoxGeometry(0.12, 0.025, i % 3 === 0 ? 0.62 : 0.32, 1, 0.01),
      i % 3 === 0 ? materials.ember : materials.gold,
      Math.cos(angle) * radius,
      0.018,
      Math.sin(angle) * radius,
      0,
      -angle + Math.PI / 2,
      0,
    );
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    place(
      new RoundedBoxGeometry(0.18, 0.03, 2.4, 1, 0.01),
      materials.basaltDark,
      Math.cos(angle) * 2.6,
      0.012,
      Math.sin(angle) * 2.6,
      0,
      -angle + Math.PI / 2,
      0,
    );
  }
}

export function placeGate(place, materials) {
  const { lacquer, lacquerDark, basaltDark, gold, roof, ember } = materials;
  const z = GATE_Z;
  for (const side of [-1, 1]) {
    place(new CylinderGeometry(0.55, 0.78, 11.8, 14), lacquer, side * 7.4, 5.9, z);
    place(new CylinderGeometry(0.88, 0.98, 0.8, 14), basaltDark, side * 7.4, 0.4, z);
    place(new CylinderGeometry(0.72, 0.68, 0.35, 14), gold, side * 7.4, 10.4, z);
    const brace = new RoundedBoxGeometry(0.32, 4.2, 0.32, 2, 0.04);
    place(brace, lacquerDark, side * 8.7, 2.1, z, 0, 0, side * 0.12);
  }
  place(new RoundedBoxGeometry(19.2, 0.62, 1.25, 3, 0.1), roof, 0, 11.85, z);
  place(new RoundedBoxGeometry(17.8, 0.46, 1, 2, 0.06), lacquer, 0, 11.25, z);
  place(new RoundedBoxGeometry(16.4, 0.38, 0.82, 2, 0.05), lacquerDark, 0, 9.9, z);
  for (const side of [-1, 1]) {
    const eave = new RoundedBoxGeometry(2.4, 0.58, 1.3, 2, 0.08);
    place(eave, roof, side * 10.2, 12.12, z, 0, 0, side * 0.2);
    place(new RoundedBoxGeometry(0.9, 1.2, 0.9, 2, 0.06), gold, side * 3.1, 10.6, z);
  }
  place(new RoundedBoxGeometry(1.5, 1.8, 0.24, 3, 0.06), gold, 0, 10.65, z + 0.58);
  place(new TorusGeometry(0.48, 0.075, 8, 32), ember, 0, 10.65, z + 0.73);
}

export function placeLanterns(place, materials) {
  const { basalt, basaltDark, gold, ember } = materials;
  const positions = [
    [-11.4, -3.2],
    [11.4, -3.2],
    [-11.6, 4.5],
    [11.6, 4.5],
    [-10.6, -11.8],
    [10.6, -11.8],
  ];
  for (const [x, z] of positions) {
    place(new RoundedBoxGeometry(1.05, 0.4, 1.05, 2, 0.05), basalt, x, 0.2, z);
    place(new CylinderGeometry(0.26, 0.36, 1.8, 8), basalt, x, 1.2, z);
    place(new RoundedBoxGeometry(0.95, 0.2, 0.95, 2, 0.03), basalt, x, 2.15, z);
    place(new RoundedBoxGeometry(0.62, 0.68, 0.62, 1, 0.02), ember, x, 2.58, z);
    for (const postX of [-1, 1]) {
      for (const postZ of [-1, 1]) {
        const post = new RoundedBoxGeometry(0.1, 0.72, 0.1, 1, 0.01);
        place(post, basaltDark, x + postX * 0.36, 2.58, z + postZ * 0.36);
      }
    }
    place(new ConeGeometry(0.95, 0.55, 4), basaltDark, x, 3.2, z, 0, Math.PI / 4, 0);
    place(new SphereGeometry(0.13, 8, 6), gold, x, 3.55, z);
  }
}

export function placeBraziers(place, materials) {
  const { gold, basaltDark, ember } = materials;
  for (const side of [-1, 1]) {
    const x = side * 11.6;
    place(new CylinderGeometry(0.75, 0.5, 1.4, 8), gold, x, 0.7, 0);
    place(new CylinderGeometry(0.95, 0.62, 0.38, 10), basaltDark, x, 1.45, 0);
    place(new CylinderGeometry(0.78, 0.72, 0.08, 12), ember, x, 1.62, 0);
  }
}
