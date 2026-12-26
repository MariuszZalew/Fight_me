// Owns the WebGL renderer, scene, camera, lights and post-processing chain.
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const pixelRatioFor = (quality) =>
  Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1);

function addLights(scene) {
  scene.add(new HemisphereLight(0xffc9a3, 0x1c2338, 0.92));

  const sun = new DirectionalLight(0xffb87c, 2.25);
  sun.position.set(-7, 16, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -13;
  sun.shadow.camera.right = 13;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -4;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  const cyanFill = new DirectionalLight(0x4ef7ff, 1.1);
  cyanFill.position.set(6, 7, 12);
  scene.add(cyanFill);

  const redRim = new DirectionalLight(0xff4a38, 0.85);
  redRim.position.set(-10, 5, 7);
  scene.add(redRim);
}

export class Stage {
  constructor(canvas, quality) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x120c18, 1);
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.info.autoReset = false;
    this.quality = quality;
    this.renderer.shadowMap.enabled = quality === 'high';
    this.renderer.setPixelRatio(pixelRatioFor(quality));

    this.scene = new Scene();
    this.scene.fog = new FogExp2(0x3a1c2c, 0.0075);
    this.camera = new PerspectiveCamera(43, 1, 0.1, 320);
    this.camera.position.set(0, 3.3, 15);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const size = new Vector2(window.innerWidth, window.innerHeight);
    this.bloomPass = new UnrealBloomPass(size, 0.5, 0.42, 1.08);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    addLights(this.scene);
  }

  // The caller resizes afterwards
  setQuality(quality) {
    this.quality = quality;
    this.renderer.shadowMap.enabled = quality === 'high';
    // Materials must recompile when shadows are switched
    this.scene.traverse((object) => {
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.needsUpdate = true;
    });
    this.renderer.setPixelRatio(pixelRatioFor(quality));
    // The composer keeps its own copy of the ratio.
    this.composer.setPixelRatio(pixelRatioFor(quality));
  }

  resize(width, height) {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    this.camera.aspect = safeWidth / safeHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(safeWidth, safeHeight, false);
    this.composer.setSize(safeWidth, safeHeight);
  }

  render() {
    this.renderer.info.reset();
    if (this.quality === 'high') this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
