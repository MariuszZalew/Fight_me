// Arena backdrop: shader sky dome, eclipsed moon with its animated corona, and mountain rings.
import {
  AdditiveBlending,
  BackSide,
  CircleGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { createMountainTexture } from './arena-textures.js';

const SKY_VERTEX_SHADER = `
  varying vec3 vPos;
  void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`;

const SKY_FRAGMENT_SHADER = `
  varying vec3 vPos;
  uniform float uTime;
  float hash(vec3 p){ p = fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){
    vec3 d = normalize(vPos);
    float h = clamp(d.y, -0.2, 1.0);
    vec3 horizon = vec3(0.92, 0.28, 0.12);
    vec3 mid = vec3(0.32, 0.08, 0.20);
    vec3 top = vec3(0.035, 0.045, 0.11);
    vec3 col = mix(horizon, mid, smoothstep(-0.05, 0.28, h));
    col = mix(col, top, smoothstep(0.22, 0.75, h));
    float star = step(0.9982, hash(floor(d*520.0)));
    col += star * smoothstep(0.25, 0.65, h) * (0.5 + 0.5*sin(uTime*2.0 + d.x*90.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORONA_VERTEX_SHADER =
  'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

const CORONA_FRAGMENT_SHADER = `
  varying vec2 vUv; uniform float uTime;
  void main(){
    vec2 p = (vUv - 0.5)*2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float rays = 0.82 + 0.18*sin(a*23.0 + uTime*0.4) * sin(a*11.0 - uTime*0.7);
    float ring = smoothstep(0.39, 0.43, r) * exp(-max(0.0, r-0.43)*8.5/rays);
    float halo = exp(-max(0.0, r-0.41)*2.8) * smoothstep(0.36,0.43,r);
    vec3 col = mix(vec3(1.0,0.25,0.08), vec3(1.0,0.82,0.42), exp(-max(0.0,r-0.41)*20.0));
    float alpha = (ring*1.9 + halo*0.55) * smoothstep(1.0, 0.65, r);
    gl_FragColor = vec4(col*alpha, alpha);
  }
`;

export function createSky(group) {
  const skyGeometry = new SphereGeometry(160, 32, 20);
  const skyMaterial = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });
  group.add(new Mesh(skyGeometry, skyMaterial));

  const moonPosition = new Vector3(-10, 27, -135);
  const moon = new Mesh(new CircleGeometry(15, 64), new MeshBasicMaterial({ color: 0x08070f }));
  moon.position.copy(moonPosition);
  group.add(moon);

  const coronaMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: CORONA_VERTEX_SHADER,
    fragmentShader: CORONA_FRAGMENT_SHADER,
  });
  const corona = new Mesh(new PlaneGeometry(76, 76), coronaMaterial);
  corona.position.copy(moonPosition).add(new Vector3(0, 0, -0.5));
  group.add(corona);

  return function updateSky(time) {
    skyMaterial.uniforms.uTime.value = time;
    coronaMaterial.uniforms.uTime.value = time;
  };
}

export function addMountains(group, rng) {
  for (let layer = 0; layer < 3; layer++) {
    const map = createMountainTexture(rng, layer);
    const radius = 150 - layer * 16;
    const height = 52 - layer * 5;
    const geometry = new CylinderGeometry(radius, radius, height, 64, 1, true);
    const material = new MeshBasicMaterial({
      map,
      transparent: true,
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    const mountains = new Mesh(geometry, material);
    mountains.position.y = height * 0.5 - 14 - layer * 1.5;
    mountains.rotation.y = layer * 1.7;
    group.add(mountains);
  }
}
