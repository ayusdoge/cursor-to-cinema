import * as THREE from 'three';

// Shared helpers for every story scene: toon material, seeded random, noise, easing, camera paths.

let gradient;
function gradientMap() {
  if (!gradient) {
    // three flat bands: shadow, mid, lit — keeps the drawn, cel look
    gradient = new THREE.DataTexture(new Uint8Array([165, 215, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

export const toon = (color, extra = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra });

export function rng(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const ease = (t) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
export const range = (v, a, b) => clamp01((v - a) / (b - a));

// keys: [[t, [px, py, pz], [lookX, lookY, lookZ]], ...] sorted by t
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
export function cameraPath(keys, t, outPos, outLook) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, p0, l0] = keys[i];
  const [t1, p1, l1] = keys[i + 1];
  const k = ease((t - t0) / (t1 - t0));
  outPos.set(...p0).lerp(_a.set(...p1), k);
  outLook.set(...l0).lerp(_b.set(...l1), k);
}

export class StoryScene {
  constructor({ background, ink, fog = null, hemi = 1.3, sun = 1.7 }) {
    this.scene = new THREE.Scene();
    this.bg = new THREE.Color(background);
    this.scene.background = this.bg;
    if (fog) this.scene.fog = new THREE.Fog(this.bg, fog[0], fog[1]);
    this.ink = new THREE.Color(ink);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
    this.noEdge = []; // objects skipped by the outline pass (points, glows)
    this.events = {};
    this.now = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, hemi));
    const light = new THREE.DirectionalLight(0xffffff, sun);
    light.position.set(6, 12, 8);
    this.scene.add(light);
  }

  setBg(color) {
    this.bg.copy(color);
    this.scene.fog?.color.copy(color);
  }

  trigger(name) {
    this.events[name] = this.now;
  }

  since(name) {
    return name in this.events ? this.now - this.events[name] : -1;
  }

  // place the camera from this.pos/this.look plus a little pointer parallax
  aim(pointer) {
    this.camera.position.copy(this.pos);
    this.camera.position.x += pointer.x * 0.35;
    this.camera.position.y += pointer.y * 0.2;
    this.camera.lookAt(this.look);
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    // shots are framed for a 16:10 screen; on narrower (phone) screens widen the vertical fov
    // to keep the same width in frame, capped so the perspective doesn't fisheye
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(1, 1.6 / aspect));
    this.camera.fov = Math.min(80, THREE.MathUtils.radToDeg(half * 2));
    this.camera.updateProjectionMatrix();
  }

  focusPoint() {
    return null; // world position the outgoing transition centers on
  }

  update() {}
}
