// Pooled combat visuals: spark particles, shock rings, slash arcs and flashes.
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  RingGeometry,
  Sprite,
  SpriteMaterial,
} from 'three';
import { createProjectileVisuals } from './projectile-visuals.js';
import { createGlowTexture } from './textures.js';

const additiveMaterial = () =>
  new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: DoubleSide,
    blending: AdditiveBlending,
    depthWrite: false,
  });

export class Effects {
  constructor(scene, rng = Math.random) {
    this.scene = scene;
    this.rng = rng;
    this.createParticles();
    this.createRings();
    this.createSlashes();
    this.createFlashes();
    this.projVisuals = createProjectileVisuals(scene, this.glowTex);
  }

  createParticles() {
    this.maxP = 280;
    this.px = new Float32Array(this.maxP);
    this.py = new Float32Array(this.maxP);
    this.pz = new Float32Array(this.maxP);
    this.vx = new Float32Array(this.maxP);
    this.vy = new Float32Array(this.maxP);
    this.vz = new Float32Array(this.maxP);
    this.life = new Float32Array(this.maxP);
    this.maxLife = new Float32Array(this.maxP);
    this.size = new Float32Array(this.maxP);
    this.grav = new Float32Array(this.maxP);
    this.cursor = 0;
    this.dummy = new Object3D();
    this.col = new Color();
    const geometry = new OctahedronGeometry(1, 0);
    const material = new MeshBasicMaterial({
      color: 0xffffff,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.pMesh = new InstancedMesh(geometry, material, this.maxP);
    this.pMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.pMesh.frustumCulled = false;
    const hidden = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxP; i++) {
      this.pMesh.setMatrixAt(i, hidden);
      this.pMesh.setColorAt(i, this.col.setHex(0xffffff));
    }
    this.scene.add(this.pMesh);
  }

  createRings() {
    this.rings = [];
    const geometry = new RingGeometry(0.84, 1, 48);
    for (let i = 0; i < 16; i++) {
      const mesh = new Mesh(geometry, additiveMaterial());
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ mesh, life: 0, max: 1, r0: 0, r1: 1, ground: false });
    }
    this.ringCursor = 0;
  }

  createSlashes() {
    this.slashes = [];
    const geometry = new RingGeometry(1.08, 1.26, 28, 1, 0, Math.PI * 0.62);
    for (let i = 0; i < 12; i++) {
      const mesh = new Mesh(geometry, additiveMaterial());
      mesh.visible = false;
      this.scene.add(mesh);
      this.slashes.push({ mesh, life: 0, max: 0.22, dir: 1 });
    }
    this.slashCursor = 0;
  }

  createFlashes() {
    this.flashLight = new PointLight(0xffaa66, 0, 12, 2);
    this.scene.add(this.flashLight);
    this.flashLightLife = 0;
    this.glowTex = createGlowTexture();
    this.flashes = [];
    for (let i = 0; i < 10; i++) {
      const material = new SpriteMaterial({
        map: this.glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new Sprite(material);
      sprite.visible = false;
      this.scene.add(sprite);
      this.flashes.push({ sprite, life: 0, max: 0.2, size: 2 });
    }
    this.flashCursor = 0;
  }

  burst(x, y, z, count, color, speed = 9, size = 0.085, gravity = 16, life = 0.45, zSpread = 1.8) {
    this.col.setHex(color);
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxP;
      const angle = this.rng() * Math.PI * 2;
      const rise = (this.rng() - 0.25) * 1.6;
      const velocity = speed * (0.35 + this.rng() * 0.85);
      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      this.vx[i] = Math.cos(angle) * velocity;
      this.vy[i] = rise * velocity * 0.65;
      this.vz[i] = Math.sin(angle) * velocity * zSpread * 0.5;
      this.life[i] = this.maxLife[i] = life * (0.6 + this.rng() * 0.6);
      this.size[i] = size * (0.6 + this.rng() * 0.8);
      this.grav[i] = gravity;
      this.pMesh.setColorAt(i, this.col);
    }
    if (this.pMesh.instanceColor) this.pMesh.instanceColor.needsUpdate = true;
  }

  ring(x, y, z, r0, r1, life, color, ground = false) {
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.life = ring.max = life;
    ring.r0 = r0;
    ring.r1 = r1;
    ring.ground = ground;
    ring.mesh.position.set(x, y, z);
    ring.mesh.material.color.setHex(color);
    ring.mesh.visible = true;
  }

  slash(x, y, z, dir, color, long = false, angle = 0.5) {
    const slash = this.slashes[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % this.slashes.length;
    slash.life = slash.max = long ? 0.2 : 0.15;
    slash.dir = dir;
    const mesh = slash.mesh;
    mesh.position.set(x + dir * 0.35, y, z + 0.15);
    mesh.rotation.set(
      0.18,
      dir === 1 ? -0.35 : 0.35,
      dir === 1 ? angle - 1.2 : Math.PI - angle - 0.4,
    );
    mesh.material.color.setHex(color);
    mesh.visible = true;
  }

  flash(x, y, z, color, size = 2.4, life = 0.16) {
    const flash = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
    flash.life = flash.max = life;
    flash.size = size;
    flash.sprite.position.set(x, y, z);
    flash.sprite.material.color.setHex(color);
    flash.sprite.visible = true;
    this.flashLight.position.set(x, y, z + 1.5);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = 28;
    this.flashLightLife = life;
  }

  update(dt, camera) {
    this.updateParticles(dt);
    this.updateRings(dt, camera);
    this.updateSlashes(dt);
    this.updateFlashes(dt);
  }

  hideParticle(i) {
    this.dummy.position.set(0, -50, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.pMesh.setMatrixAt(i, this.dummy.matrix);
  }

  updateParticles(dt) {
    for (let i = 0; i < this.maxP; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.hideParticle(i);
        continue;
      }
      this.vy[i] -= this.grav[i] * dt;
      this.vx[i] *= 1 - dt * 2.2;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.04) {
        this.py[i] = 0.04;
        this.vy[i] = Math.abs(this.vy[i]) * 0.35;
      }
      const remaining = this.life[i] / this.maxLife[i];
      const scale = this.size[i] * remaining;
      const speed = Math.hypot(this.vx[i], this.vy[i]);
      this.dummy.position.set(this.px[i], this.py[i], this.pz[i]);
      this.dummy.rotation.set(0, 0, Math.atan2(this.vy[i], this.vx[i]));
      this.dummy.scale.set(scale * (1 + speed * 0.09), scale * 0.65, scale * 0.65);
      this.dummy.updateMatrix();
      this.pMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.pMesh.instanceMatrix.needsUpdate = true;
  }

  updateRings(dt, camera) {
    for (const ring of this.rings) {
      if (ring.life <= 0) continue;
      ring.life -= dt;
      if (ring.life <= 0) {
        ring.mesh.visible = false;
        continue;
      }
      const age = 1 - ring.life / ring.max;
      const eased = 1 - Math.pow(1 - age, 3);
      const radius = ring.r0 + (ring.r1 - ring.r0) * eased;
      ring.mesh.scale.set(radius, radius, radius);
      ring.mesh.material.opacity = (1 - age) * 0.95;
      if (ring.ground) ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
      else ring.mesh.quaternion.copy(camera.quaternion);
    }
  }

  updateSlashes(dt) {
    for (const slash of this.slashes) {
      if (slash.life <= 0) continue;
      slash.life -= dt;
      if (slash.life <= 0) {
        slash.mesh.visible = false;
        continue;
      }
      const age = 1 - slash.life / slash.max;
      slash.mesh.material.opacity = (1 - age) * 0.55;
      const scale = 0.95 + age * 0.5;
      slash.mesh.scale.set(scale * slash.dir, scale, 1);
    }
  }

  updateFlashes(dt) {
    for (const flash of this.flashes) {
      if (flash.life <= 0) continue;
      flash.life -= dt;
      if (flash.life <= 0) {
        flash.sprite.visible = false;
        continue;
      }
      const remaining = flash.life / flash.max;
      flash.sprite.material.opacity = remaining;
      const scale = flash.size * (1.4 - remaining * 0.5);
      flash.sprite.scale.set(scale, scale, 1);
    }
    if (this.flashLightLife > 0) {
      this.flashLightLife -= dt;
      if (this.flashLightLife <= 0) this.flashLight.intensity = 0;
      else this.flashLight.intensity *= Math.pow(0.002, dt);
    }
  }

  clear() {
    this.life.fill(0);
    for (let i = 0; i < this.maxP; i++) this.hideParticle(i);
    this.pMesh.instanceMatrix.needsUpdate = true;
    for (const ring of this.rings) {
      ring.life = 0;
      ring.mesh.visible = false;
    }
    for (const slash of this.slashes) {
      slash.life = 0;
      slash.mesh.visible = false;
    }
    for (const flash of this.flashes) {
      flash.life = 0;
      flash.sprite.visible = false;
    }
  }
}
