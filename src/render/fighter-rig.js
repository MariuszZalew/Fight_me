// Procedural fighter model: builds the mesh hierarchy and exposes pose, flash and aura controls.
import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addMesh, createArm, createLeg } from './fighter-rig-parts.js';
import { POSES, POSE_SIZE } from './poses.js';
import { createBlobTexture } from './textures.js';

function createRigMaterials({ primary, secondary, accent, trim }) {
  return {
    primary: new MeshStandardMaterial({ color: primary, roughness: 0.34, metalness: 0.62 }),
    secondary: new MeshStandardMaterial({ color: secondary, roughness: 0.42, metalness: 0.28 }),
    dark: new MeshStandardMaterial({ color: 0x151922, roughness: 0.72, metalness: 0.25 }),
    trim: new MeshStandardMaterial({ color: trim || 0xd7a44a, roughness: 0.28, metalness: 0.85 }),
    glow: new MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.1,
    }),
    aura: new MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  };
}

function addPelvis(hips, mats) {
  addMesh(new RoundedBoxGeometry(0.48, 0.27, 0.34, 3, 0.06), mats.dark, hips, 0, 0, 0, true);
  addMesh(new RoundedBoxGeometry(0.52, 0.1, 0.38, 2, 0.03), mats.trim, hips, 0, 0.11, 0);
  const flapGeometry = new RoundedBoxGeometry(0.2, 0.44, 0.05, 2, 0.02);
  const flap = addMesh(flapGeometry, mats.secondary, hips, 0, -0.16, 0.19);
  flap.rotation.x = 0.12;
  addMesh(new RoundedBoxGeometry(0.09, 0.12, 0.06, 2, 0.02), mats.glow, hips, 0, 0.11, 0.2);
}

function addChest(torso, mats) {
  const ribsGeometry = new CylinderGeometry(0.33, 0.24, 0.66, 7);
  addMesh(ribsGeometry, mats.primary, torso, 0, 0.42, 0, true).scale.set(1.08, 1, 0.76);
  const plateGeometry = new RoundedBoxGeometry(0.52, 0.44, 0.13, 3, 0.035);
  const plate = addMesh(plateGeometry, mats.secondary, torso, 0, 0.48, 0.2, true);
  plate.rotation.x = -0.08;
  const core = addMesh(new OctahedronGeometry(0.085, 0), mats.glow, torso, 0, 0.53, 0.28);
  core.scale.set(1, 1.35, 0.6);
  addMesh(new CylinderGeometry(0.24, 0.21, 0.22, 7), mats.dark, torso, 0, 0.06, 0);
  addMesh(new RoundedBoxGeometry(0.28, 0.52, 0.12, 2, 0.03), mats.primary, torso, 0, 0.46, -0.2);
  return core;
}

function addHead(torso, mats) {
  const head = new Group();
  head.position.set(0, 0.88, 0);
  torso.add(head);
  addMesh(new CylinderGeometry(0.1, 0.12, 0.16, 8), mats.dark, head, 0, -0.06, 0);
  const skull = new SphereGeometry(0.22, 16, 12);
  addMesh(skull, mats.primary, head, 0, 0.12, 0, true).scale.set(0.94, 1.08, 1.02);
  addMesh(new RoundedBoxGeometry(0.3, 0.25, 0.14, 2, 0.03), mats.secondary, head, 0, 0.1, 0.13);
  const visorGeometry = new RoundedBoxGeometry(0.25, 0.042, 0.04, 1, 0.01);
  const visor = addMesh(visorGeometry, mats.glow, head, 0, 0.14, 0.205);
  addMesh(new RoundedBoxGeometry(0.06, 0.2, 0.05, 1, 0.01), mats.trim, head, 0, 0.25, 0.19);
  return { head, visor };
}

function addOrnaments(style, head, torso, mats) {
  if (style === 'solar') {
    const crest = addMesh(new ConeGeometry(0.075, 0.42, 4), mats.trim, head, 0, 0.34, -0.06);
    crest.scale.set(0.42, 1, 1.35);
    crest.rotation.x = -0.65;
    const spikeGeometry = new ConeGeometry(0.1, 0.36, 4);
    const spike = addMesh(spikeGeometry, mats.secondary, torso, -0.46, 0.88, -0.02);
    spike.rotation.z = 0.55;
    return;
  }
  for (const side of [-1, 1]) {
    const hornGeometry = new ConeGeometry(0.05, 0.36, 6);
    const horn = addMesh(hornGeometry, mats.trim, head, side * 0.19, 0.31, 0.04);
    horn.rotation.z = -side * 0.48;
    horn.rotation.x = -0.22;
    const spikeGeometry = new ConeGeometry(0.07, 0.3, 5);
    const spike = addMesh(spikeGeometry, mats.secondary, torso, side * 0.47, 0.86, -0.05);
    spike.rotation.z = -side * 0.65;
  }
}

function addScarf(torso, mats) {
  const anchor = new Group();
  anchor.position.set(0, 0.78, -0.2);
  torso.add(anchor);
  const segments = [];
  let parent = anchor;
  for (let i = 0; i < 6; i++) {
    const segment = new Group();
    if (i > 0) segment.position.z = -0.17;
    parent.add(segment);
    const geometry = new RoundedBoxGeometry(0.22 - i * 0.022, 0.045, 0.19, 1, 0.012);
    addMesh(geometry, i < 2 ? mats.secondary : mats.primary, segment, 0, 0, -0.085);
    segments.push(segment);
    parent = segment;
  }
  return segments;
}

function addGroundMarks(root, accent) {
  const ringMaterial = new MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.5,
    side: DoubleSide,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const ring = addMesh(new RingGeometry(0.62, 0.76, 40), ringMaterial, root, 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2;
  const blobMaterial = new MeshBasicMaterial({
    map: createBlobTexture(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const blob = addMesh(new PlaneGeometry(2.1, 1.3), blobMaterial, root, 0, 0.025, 0);
  blob.rotation.x = -Math.PI / 2;
  return { ring, blob };
}

export function createFighterRig(rigConfig) {
  const mats = createRigMaterials(rigConfig);
  const root = new Group();
  const lift = new Group();
  const tilt = new Group();
  const hips = new Group();
  hips.position.y = 1.04;
  root.add(lift);
  lift.add(tilt);
  tilt.add(hips);

  addPelvis(hips, mats);
  const torso = new Group();
  torso.position.y = 0.1;
  hips.add(torso);
  const core = addChest(torso, mats);
  const { head, visor } = addHead(torso, mats);
  addOrnaments(rigConfig.style, head, torso, mats);
  const scarf = addScarf(torso, mats);
  const leftArm = createArm(torso, mats, -1);
  const rightArm = createArm(torso, mats, 1);
  const leftLeg = createLeg(hips, mats, -1);
  const rightLeg = createLeg(hips, mats, 1);
  const { ring, blob } = addGroundMarks(root, rigConfig.accent);
  const auraGeometry = new CylinderGeometry(0.45, 0.78, 2.9, 24, 1, true);
  const auraMesh = addMesh(auraGeometry, mats.aura, lift, 0, 1.4, 0);

  const joints = new Float32Array(POSES.idle);
  const fistTarget = new Vector3();

  function applyPose(target, stiffness, time, forwardSpeed, grounded, facing = 1) {
    const blend = 1 - Math.exp(-stiffness);
    for (let i = 0; i < POSE_SIZE; i++) joints[i] += (target[i] - joints[i]) * blend;

    hips.position.y = 1.04 + joints[0];
    torso.rotation.set(joints[1], joints[2] * facing, joints[3]);
    head.rotation.set(joints[4], joints[5] * facing, 0);
    leftArm.sh.rotation.set(joints[6], 0, joints[7]);
    leftArm.elbow.rotation.x = joints[8];
    rightArm.sh.rotation.set(joints[9], 0, joints[10]);
    rightArm.elbow.rotation.x = joints[11];
    leftLeg.hip.rotation.x = joints[12];
    rightLeg.hip.rotation.x = joints[14];

    // Running cycle on top of the pose, only for poses with legs close to idle
    const running =
      grounded && Math.abs(forwardSpeed) > 0.4 && Math.abs(target[12] - POSES.idle[12]) < 0.5;
    if (running) {
      const cycle = time * 12;
      leftLeg.hip.rotation.x += Math.sin(cycle) * 0.42;
      rightLeg.hip.rotation.x -= Math.sin(cycle) * 0.42;
      leftLeg.knee.rotation.x = joints[13] + Math.max(0, -Math.cos(cycle)) * 0.45;
      rightLeg.knee.rotation.x = joints[15] + Math.max(0, Math.cos(cycle)) * 0.45;
    } else {
      leftLeg.knee.rotation.x = joints[13];
      rightLeg.knee.rotation.x = joints[15];
    }

    tilt.rotation.set(joints[16], 0, joints[17]);
    torso.rotation.x += Math.sin(time * 3.4) * 0.022;

    for (let i = 0; i < scarf.length; i++) {
      const droop = 0.22 + Math.min(0.85, Math.abs(forwardSpeed) * 0.07) + (grounded ? 0.12 : 0.35);
      scarf[i].rotation.x = droop + Math.sin(time * 9 - i * 0.85) * (0.16 + i * 0.025);
      scarf[i].rotation.y = Math.sin(time * 6.5 - i * 0.7) * 0.11;
    }
  }

  function setHitFlash(amount) {
    mats.primary.emissive.setRGB(amount * 0.52, amount * 0.24, amount * 0.1);
    mats.secondary.emissive.setRGB(amount * 0.46, amount * 0.34, amount * 0.24);
  }

  function setAura(strength, time) {
    mats.aura.opacity = strength * (0.075 + Math.sin(time * 32) * 0.025);
    auraMesh.rotation.y = time * 4;
    auraMesh.scale.set(1 + Math.sin(time * 20) * 0.08, 1, 1 + Math.cos(time * 20) * 0.08);
  }

  // side 'A' is the left fist, anything else the right one
  function getFistWorld(side, target = fistTarget) {
    return (side === 'A' ? leftArm.fistAnchor : rightArm.fistAnchor).getWorldPosition(target);
  }

  return {
    root,
    lift,
    tilt,
    hips,
    torso,
    head,
    core,
    visor,
    ring,
    blob,
    mats,
    applyPose,
    setHitFlash,
    setAura,
    getFistWorld,
  };
}
