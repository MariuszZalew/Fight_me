// Mesh helpers and limbs of the fighter rig: the two arms and the two legs.
import {
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function addMesh(geometry, material, parent, x = 0, y = 0, z = 0, castShadow = false) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createArm(torso, mats, side) {
  const shoulder = new Group();
  shoulder.position.set(side * 0.39, 0.71, 0);
  torso.add(shoulder);
  const pad = new DodecahedronGeometry(0.18, 0);
  addMesh(pad, mats.secondary, shoulder, side * 0.04, -0.02, 0, true).scale.set(1.05, 0.85, 1.15);
  const upperGeometry = new CylinderGeometry(0.112, 0.095, 0.38, 8);
  addMesh(upperGeometry, mats.dark, shoulder, 0, -0.22, 0, true);

  const elbow = new Group();
  elbow.position.y = -0.42;
  shoulder.add(elbow);
  addMesh(new CylinderGeometry(0.112, 0.098, 0.34, 8), mats.primary, elbow, 0, -0.17, 0, true);
  const band = addMesh(new TorusGeometry(0.098, 0.018, 6, 12), mats.glow, elbow, 0, -0.2, 0);
  band.rotation.x = Math.PI / 2;
  const fistGeometry = new RoundedBoxGeometry(0.19, 0.19, 0.21, 2, 0.04);
  addMesh(fistGeometry, mats.secondary, elbow, 0, -0.38, 0.01, true);
  addMesh(new RoundedBoxGeometry(0.2, 0.045, 0.04, 1, 0.01), mats.glow, elbow, 0, -0.38, 0.11);

  const fistAnchor = new Object3D();
  fistAnchor.position.set(0, -0.4, 0.08);
  elbow.add(fistAnchor);
  return { sh: shoulder, elbow, fistAnchor };
}

export function createLeg(hips, mats, side) {
  const hip = new Group();
  hip.position.set(side * 0.16, -0.08, 0);
  hips.add(hip);
  addMesh(new CylinderGeometry(0.145, 0.12, 0.46, 8), mats.dark, hip, 0, -0.23, 0, true);
  addMesh(new RoundedBoxGeometry(0.23, 0.32, 0.14, 2, 0.03), mats.primary, hip, 0, -0.22, 0.08);

  const knee = new Group();
  knee.position.y = -0.48;
  hip.add(knee);
  addMesh(new SphereGeometry(0.105, 8, 8), mats.trim, knee, 0, 0, 0.02);
  addMesh(new CylinderGeometry(0.118, 0.095, 0.42, 8), mats.primary, knee, 0, -0.23, 0, true);
  addMesh(new RoundedBoxGeometry(0.2, 0.15, 0.34, 2, 0.04), mats.secondary, knee, 0, -0.45, 0.06);

  return { hip, knee };
}
