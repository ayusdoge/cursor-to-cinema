import * as THREE from 'three';

// Renders each story scene with wobbly hand-drawn ink outlines, then blends two scenes
// with an ink-dissolve / zoom / ink-ring wipe and adds film grain.

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}`;

const SKETCH = /* glsl */ `
uniform sampler2D tColor, tDepth, tNormal;
uniform vec2 res;
uniform vec3 ink;
uniform float time, near, far, boil, fogNear, fogFar;
varying vec2 vUv;
${NOISE}
float depthAt(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2. - 1.;
  return 2. * near * far / (far + near - z * (far - near));
}
void main() {
  float frame = floor(time * 8.) * boil;                  // lines "boil" 8 times a second
  vec2 q = vUv * res / 55. + frame * 3.1;
  vec2 uv = vUv + (vec2(vnoise(q), vnoise(q + 17.3)) - .5) * 3.5 / res;
  vec2 px = 1.25 / res;
  // 1/depth is linear across flat surfaces on screen, so its second difference is ~0 there and
  // only spikes at silhouettes — no false lines on ground seen at a grazing angle
  float d = depthAt(uv), w = 1. / d;
  float lap = abs(1. / depthAt(uv + vec2(px.x, 0.)) + 1. / depthAt(uv - vec2(px.x, 0.)) - 2. * w)
            + abs(1. / depthAt(uv + vec2(0., px.y)) + 1. / depthAt(uv - vec2(0., px.y)) - 2. * w);
  float depthEdge = smoothstep(.04, .12, lap / w);
  vec3 nx = texture2D(tNormal, uv + vec2(px.x, 0.)).xyz - texture2D(tNormal, uv - vec2(px.x, 0.)).xyz;
  vec3 ny = texture2D(tNormal, uv + vec2(0., px.y)).xyz - texture2D(tNormal, uv - vec2(0., px.y)).xyz;
  float normalEdge = smoothstep(.3, .7, length(nx) + length(ny));
  float e = max(depthEdge, normalEdge);
  e *= .65 + .35 * vnoise(gl_FragCoord.xy / 3. + frame);  // pencil break-up
  e *= 1. - smoothstep(fogNear, fogFar, d);               // lines fade into the fog
  vec3 col = texture2D(tColor, vUv).rgb;
  gl_FragColor = vec4(mix(col, ink, e * .9), 1.);
}`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tA, tB;
uniform float mixP, mode, time;
uniform vec2 res, center;
uniform vec3 ink;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 uv = vUv;
  vec3 col;
  if (mixP <= 0.) {
    col = texture2D(tA, uv).rgb;
  } else if (mode < .5) {                                 // ink dissolve
    float n = vnoise(uv * res / 140.) * .65 + vnoise(uv * res / 30.) * .35;
    float t = mixP * 1.15 - .075;
    col = mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, step(n, t));
    col = mix(col, ink, (1. - smoothstep(0., .012, abs(n - t))) * .9);
  } else if (mode < 1.5) {                                // zoom through a point
    float k = mixP;
    vec3 a = texture2D(tA, center + (uv - center) / (1. + k * k * 9.)).rgb;
    vec3 b = texture2D(tB, .5 + (uv - .5) * (1. - .35 * (1. - k))).rgb;
    col = mix(a, b, smoothstep(.45, .85, k));
  } else {                                                // ink ring spreading from a point
    vec2 p = (uv - center) * vec2(res.x / res.y, 1.);
    float r = length(p) + (vnoise(uv * res / 45.) - .5) * .08;
    float t = mixP * 2.;
    col = mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, step(r, t));
    col = mix(col, ink, (1. - smoothstep(0., .012, abs(r - t))) * .9);
  }
  col = pow(col, vec3(1. / 2.2));
  col += (hash(uv * res + fract(time * 13.)) - .5) * .06;   // film grain
  col *= 1. - .22 * pow(length(uv - .5) * 1.25, 2.4);      // vignette
  gl_FragColor = vec4(col, 1.);
}`;

const quadMaterial = (fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });

class Pass {
  constructor() {
    this.color = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
    this.normal = new THREE.WebGLRenderTarget(1, 1);
    this.out = new THREE.WebGLRenderTarget(1, 1);
    this.mat = quadMaterial(SKETCH, {
      tColor: { value: this.color.texture },
      tDepth: { value: this.color.depthTexture },
      tNormal: { value: this.normal.texture },
      res: { value: new THREE.Vector2() },
      ink: { value: new THREE.Color() },
      time: { value: 0 },
      near: { value: 0.1 },
      far: { value: 300 },
      boil: { value: 1 },
      fogNear: { value: 1e4 },
      fogFar: { value: 2e4 }
    });
  }

  setSize(w, h) {
    for (const rt of [this.color, this.normal, this.out]) rt.setSize(w, h);
    this.mat.uniforms.res.value.set(w, h);
  }
}

export class Stage {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the composite does the gamma step
    this.passes = [new Pass(), new Pass()];
    this.normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    this.boil = reducedMotion ? 0 : 1;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.Camera();
    this.composite = quadMaterial(COMPOSITE, {
      tA: { value: null },
      tB: { value: null },
      mixP: { value: 0 },
      mode: { value: 0 },
      time: { value: 0 },
      res: { value: new THREE.Vector2() },
      center: { value: new THREE.Vector2(0.5, 0.5) },
      ink: { value: new THREE.Color() }
    });
  }

  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const W = Math.floor(w * dpr), H = Math.floor(h * dpr);
    for (const p of this.passes) p.setSize(W, H);
    this.composite.uniforms.res.value.set(W, H);
  }

  drawStory(pass, story, time) {
    const r = this.renderer, s = story.scene, cam = story.camera;
    r.setRenderTarget(pass.color);
    r.render(s, cam);

    // normals for the outline pass
    const bg = s.background;
    s.background = null;
    s.overrideMaterial = this.normalMat;
    for (const o of story.noEdge) o.visible = false;
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(pass.normal);
    r.render(s, cam);
    s.overrideMaterial = null;
    s.background = bg;
    for (const o of story.noEdge) o.visible = true;

    const u = pass.mat.uniforms;
    u.ink.value.copy(story.ink);
    u.time.value = time;
    u.near.value = cam.near;
    u.far.value = cam.far;
    u.boil.value = this.boil;
    u.fogNear.value = s.fog ? s.fog.near : 1e4;
    u.fogFar.value = s.fog ? s.fog.far : 2e4;
    this.quad.material = pass.mat;
    r.setRenderTarget(pass.out);
    r.render(this.quadScene, this.quadCam);
  }

  render(a, b, mix, mode, center, time) {
    this.drawStory(this.passes[0], a, time);
    if (b && mix > 0) this.drawStory(this.passes[1], b, time);
    const u = this.composite.uniforms;
    u.tA.value = this.passes[0].out.texture;
    u.tB.value = this.passes[1].out.texture;
    u.mixP.value = b ? mix : 0;
    u.mode.value = mode;
    u.center.value.set(center[0], center[1]);
    u.time.value = time;
    u.ink.value.copy(a.ink);
    this.quad.material = this.composite;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
  }
}
