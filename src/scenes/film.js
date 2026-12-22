import * as THREE from 'three';
import { StoryScene, toon, rng, ease } from './kit.js';

// Act III — fly down a tunnel of spiraling film strip; each frame is a moment from the earlier acts.

const FRAMES = 6;
const FW = 320;
const FH = 240;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawFrame(ctx, i, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2;
  const fill = (c) => (ctx.fillStyle = c);
  const bgs = ['#f4ecdc', '#2b2a33', '#efe4d0', '#bcd7c6', '#e9c9a8', '#e07a6a'];
  fill(bgs[i]);
  ctx.fillRect(x, y, w, h);
  if (i === 0) {
    // cursor on paper
    fill('#a9c4d6');
    for (let k = 1; k < 5; k++) ctx.fillRect(x, y + (h * k) / 5, w, 2);
    fill('#2b2a33');
    ctx.fillRect(cx - 4, cy - 40, 8, 80);
    ctx.fillRect(cx - 16, cy - 44, 32, 6);
    ctx.fillRect(cx - 16, cy + 38, 32, 6);
  } else if (i === 1) {
    // code
    const cols = ['#e07a6a', '#5aa39a', '#9b8bc9', '#e3b04b', '#7fb2d6'];
    for (let row = 0; row < 6; row++) {
      let px = x + 18 + (row % 3) * 16;
      for (let k = 0; k < 4; k++) {
        const len = 18 + ((row * 7 + k * 13) % 40);
        fill(cols[(row + k) % cols.length]);
        ctx.fillRect(px, y + 22 + row * 26, len, 12);
        px += len + 8;
      }
    }
  } else if (i === 2) {
    // city of code
    const cols = ['#e07a6a', '#5aa39a', '#9b8bc9', '#e3b04b'];
    for (let k = 0; k < 9; k++) {
      const bh = 30 + ((k * 37) % 110);
      fill(cols[k % 4]);
      ctx.fillRect(x + 12 + k * 31, y + h - bh, 24, bh);
    }
  } else if (i === 3) {
    // hills and trees
    fill('#cfe3b8');
    ctx.beginPath();
    ctx.ellipse(cx, y + h, w * 0.7, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    fill('#5f9e7f');
    for (let k = 0; k < 5; k++) {
      const tx = x + 30 + k * 58, ty = y + h - 50 - (k % 2) * 18;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 46);
      ctx.lineTo(tx - 18, ty);
      ctx.lineTo(tx + 18, ty);
      ctx.fill();
    }
  } else if (i === 4) {
    // film camera
    fill('#3b3f4a');
    ctx.fillRect(cx - 60, cy - 10, 110, 64);
    ctx.fillRect(cx + 50, cy + 8, 34, 28);
    fill('#e9dcc0');
    ctx.beginPath();
    ctx.arc(cx - 30, cy - 34, 26, 0, Math.PI * 2);
    ctx.arc(cx + 24, cy - 34, 26, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // play button
    fill('#f4ecdc');
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 34);
    ctx.lineTo(cx + 34, cy);
    ctx.lineTo(cx - 26, cy + 34);
    ctx.fill();
  }
}

function filmTexture() {
  const c = document.createElement('canvas');
  c.width = FW * FRAMES;
  c.height = FH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b2a33';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < FRAMES; i++) {
    const x = i * FW;
    drawFrame(ctx, i, x + 14, 40, FW - 28, FH - 80);
    ctx.globalCompositeOperation = 'destination-out'; // sprocket holes
    for (let s = 0; s < 5; s++) {
      ctx.fillRect(x + 12 + s * (FW / 5), 12, 26, 16);
      ctx.fillRect(x + 12 + s * (FW / 5), FH - 28, 26, 16);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// strip wound in a helix around the z axis, its face turned toward the axis
function helixStrip({ radius, turns, length, width, phase, segments = 1600 }) {
  const pos = [], uv = [], index = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3();
  const R = new THREE.Vector3(), W = new THREE.Vector3();
  const at = (t, out) => {
    const a = phase + t * turns * Math.PI * 2;
    return out.set(radius * Math.cos(a), radius * Math.sin(a), -t * length);
  };
  const total = Math.hypot(turns * Math.PI * 2 * radius, length);
  const frameLen = width * (FW / FH);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = phase + t * turns * Math.PI * 2;
    at(t, P);
    at(t + 1e-4, N);
    T.subVectors(N, P).normalize();
    R.set(Math.cos(a), Math.sin(a), 0);
    W.crossVectors(T, R).normalize().multiplyScalar(width / 2);
    pos.push(P.x + W.x, P.y + W.y, P.z + W.z, P.x - W.x, P.y - W.y, P.z - W.z);
    const u = (t * total) / (frameLen * FRAMES);
    uv.push(u, 1, u, 0);
    if (i < segments) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export class FilmScene extends StoryScene {
  constructor() {
    super({ background: '#4d4f87', ink: '#1d1c33', fog: [8, 48], hemi: 1.6, sun: 1.2 });
    const mat = toon('#ffffff', { map: filmTexture(), side: THREE.DoubleSide, alphaTest: 0.5 });
    for (const phase of [0, Math.PI]) {
      this.scene.add(new THREE.Mesh(helixStrip({ radius: 3.4, turns: 7, length: 140, width: 1.7, phase }), mat));
    }

    const r = rng(5);
    const dust = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const a = r() * Math.PI * 2, d = r() * 2.6;
      dust.set([Math.cos(a) * d, Math.sin(a) * d, 4 - r() * 144], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    const points = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f3e3c4', size: 0.035 }));
    this.scene.add(points);
    this.noEdge.push(points);
  }

  update(local, pointer) {
    const k = ease(local / 4.5);
    const z = 4 - k * 124;
    this.pos.set(0, 0, z);
    this.look.set(0, 0, z - 12);
    const roll = REDUCED ? 0 : local * 0.6;
    this.camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    this.aim(pointer);
  }
}
