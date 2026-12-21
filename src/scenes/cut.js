import * as THREE from 'three';
import { StoryScene, toon, rng, ease, cameraPath } from './kit.js';

// Act IV — a giant video editor lying in the desert (CapCut / Premiere style): track headers,
// timecode ruler, clips with thumbnails and waveforms, a playhead.
// Hold to cut: gaps ripple closed. Hold to grade: flat LOG thumbnails turn into graded color.
// Both waves start at the playhead.

const PH = 40; // playhead x
const X0 = -44; // where clips start
const X1 = 118; // where the timeline ends
const TRACK_D = 1.4;
const TOP = 0.5; // panel surface height
const TRACKS = [
  { id: 'T1', z: -6.2, kind: 'text' },
  { id: 'V2', z: -4.6, kind: 'fx' },
  { id: 'V1', z: -3.0, kind: 'video' },
  { id: 'A1', z: -1.4, kind: 'voice' },
  { id: 'A2', z: 0.2, kind: 'music' }
];
const SKY = ['#ecd3b5', '#cfe0cf', '#f0b88a'].map((c) => new THREE.Color(c));
const GROUND = ['#e6c49c', '#b9d3ae', '#3d7d80'].map((c) => new THREE.Color(c));
const KEYS = [
  [0, [-62, 14, 16], [-40, 0, -3]],
  [2.0, [28, 8.5, 8], [PH, 1, -4.5]],
  [3.5, [54, 9, 9], [PH, 0.5, -4]],
  [5.4, [PH, 46, 10], [PH, 0, -4]]
];

const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const roundRect = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

// a strip of video thumbnails; `graded` picks rich color, otherwise flat washed-out LOG footage
function thumbs(graded) {
  const scenes = graded
    ? [['#f2a85b', '#2f7f86', '#16484f'], ['#ffcf8a', '#d96c3b', '#3b2a4a'], ['#8fd3e0', '#2a9d8f', '#e76f51'], ['#f7b267', '#4a6fa5', '#1d2d44']]
    : [['#b8b4ab', '#8d9590', '#6f7672'], ['#c4beb2', '#a89a8e', '#7d7680'], ['#b6c0c2', '#8fa19c', '#a39286'], ['#c2b8a8', '#8e97a2', '#6c737c']];
  const t = canvas(4 * 192, 108, (g) => {
    scenes.forEach(([sky, mid, low], i) => {
      const x = i * 192;
      g.fillStyle = sky;
      g.fillRect(x, 0, 192, 108);
      g.fillStyle = mid;
      g.beginPath();
      g.ellipse(x + 60 + i * 20, 108, 120, 48, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = low;
      g.fillRect(x, 84, 192, 24);
      g.fillStyle = graded ? '#fff1d0' : '#d6d2ca';
      g.beginPath();
      g.arc(x + 140 - i * 18, 30, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#15161a';
      g.fillRect(x, 0, 4, 108); // frame divider
    });
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function waveform(bg, fg, seed) {
  const r = rng(seed);
  const t = canvas(512, 96, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    for (let x = 0; x < w; x += 6) {
      const a = (0.15 + 0.85 * Math.abs(Math.sin(x * 0.045 + seed)) * r()) * h * 0.4;
      g.fillRect(x, h / 2 - a, 4, a * 2);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const label = (bg, text) =>
  canvas(384, 96, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6e6';
    g.font = '700 38px ui-monospace, Menlo, monospace';
    g.textBaseline = 'middle';
    g.fillText(text, 20, h / 2);
  });

function ruler() {
  const len = X1 - X0 + 12;
  const t = canvas(4096, 64, (g, w, h) => {
    g.fillStyle = '#17181c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9a9aa3';
    g.font = '500 20px ui-monospace, Menlo, monospace';
    const px = w / len;
    for (let i = 0; i <= len; i++) {
      const x = i * px;
      const major = i % 5 === 0;
      g.fillRect(x, h - (major ? 26 : 12), 2, major ? 26 : 12);
      if (major) g.fillText(`00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`, x + 5, 22);
    }
  });
  return { t, len };
}

export class CutScene extends StoryScene {
  constructor() {
    super({ background: '#ecd3b5', ink: '#1b1a20', fog: [60, 190] });
    const s = this.scene;
    const r = rng(3);
    this.c = new THREE.Color();

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), toon(GROUND[0].clone()));
    this.ground.rotation.x = -Math.PI / 2;
    s.add(this.ground);

    // the editor panel
    const width = X1 - X0 + 24;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, TOP, 11.4), toon('#1c1d22'));
    panel.position.set((X0 + X1) / 2 - 6, TOP / 2, -3.4);
    s.add(panel);
    const flat = (w, d, mat, x, z, y = TOP + 0.005) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      s.add(m);
      return m;
    };
    const lane = toon('#26272e');
    for (const tr of TRACKS) {
      flat(X1 - X0 + 2, TRACK_D, lane, (X0 + X1) / 2, tr.z);
      // track header: name + eye / lock / mute dots
      flat(9, TRACK_D, toon('#ffffff', {
        map: canvas(384, 64, (g, w, h) => {
          g.fillStyle = '#2d2e36';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#e9e6df';
          g.font = '700 30px ui-monospace, Menlo, monospace';
          g.textBaseline = 'middle';
          g.fillText(tr.id, 18, h / 2);
          g.fillStyle = '#8b8b95';
          [250, 300, 350].forEach((x) => g.fillRect(x - 10, h / 2 - 10, 20, 20));
        })
      }), X0 - 6, tr.z);
    }
    const { t: rulerTex, len } = ruler();
    flat(len, 1.1, toon('#ffffff', { map: rulerTex }), X0 + len / 2, -7.8);

    // clips: built with gaps; after the cut each slides to a packed spot (anchored at the playhead)
    const raw = thumbs(false), graded = thumbs(true);
    const voice = waveform('#2f8f6e', '#a8f0cf', 1), music = waveform('#3a6fb8', '#b9d4ff', 2);
    const text = label('#d9822b', 'T  Title'), fx = label('#7a5cff', '✦ Glow');
    const sideMat = toon('#0f1014');
    this.clips = [];
    for (const tr of TRACKS) {
      const list = [];
      let x = X0 + r() * 2, packed = X0;
      while (x < X1 - 4) {
        const w = { text: 5, fx: 4, video: 3 + r() * 5, voice: 4 + r() * 6, music: 18 + r() * 20 }[tr.kind];
        if (x + w > X1) break;
        const gap = { text: 6 + r() * 10, fx: 5 + r() * 9, video: 0.4 + r() * 3, voice: 1 + r() * 5, music: 1 + r() * 3 }[tr.kind];
        const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), toon('#ffffff'));
        top.rotation.x = -Math.PI / 2;
        top.position.y = 0.101;
        const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), sideMat);
        const clip = new THREE.Group();
        body.position.y = 0;
        clip.add(body, top);
        s.add(clip);

        const thumbW = TRACK_D * (192 / 108);
        const offset = r();
        const wrap = (tex, k) => {
          const t = tex.clone();
          t.repeat.x = k;
          t.offset.x = offset;
          t.needsUpdate = true;
          return t;
        };
        const maps =
          tr.kind === 'video' ? [wrap(raw, w / (thumbW * 4)), wrap(graded, w / (thumbW * 4))]
          : tr.kind === 'voice' ? [wrap(voice, w / 8)]
          : tr.kind === 'music' ? [wrap(music, w / 8)]
          : [tr.kind === 'text' ? text : fx];
        top.material.map = maps[0];
        list.push({ tr, w, clip, top, maps, x0: x + w / 2, x1: packed + w / 2, z: (r() - 0.5) * 0.6, yaw: (r() - 0.5) * 0.12 });
        x += w + gap;
        packed += w + (tr.kind === 'video' || tr.kind === 'voice' ? 0.1 : gap);
      }
      const anchor = list.reduce((a, b) => (Math.abs(b.x0 - PH) < Math.abs(a.x0 - PH) ? b : a));
      const shift = anchor.x0 - anchor.x1;
      for (const c of list) c.x1 += shift;
      this.clips.push(...list);
    }

    // playhead: a line across the tracks with a handle standing up from the ruler
    const white = toon('#f4f1ea');
    this.playhead = new THREE.Group();
    this.playhead.position.x = PH;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 9.4), white);
    line.position.set(0, TOP + 0.24, -3.3);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.4, 0.14), white);
    pole.position.set(0, TOP + 2.2, -7.8);
    const handle = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 5), white);
    handle.rotation.x = Math.PI;
    handle.position.set(0, TOP + 4.8, -7.8);
    this.playhead.add(line, pole, handle);
    s.add(this.playhead);
  }

  update(local, pointer) {
    const cut = this.since('cut');
    const grade = this.since('grade');
    const wave = (t, x) => (t < 0 ? 0 : ease((t - Math.abs(x - PH) * 0.018) / 0.8));
    const gc = cut < 0 ? 0 : ease(cut / 1.6);
    const gg = grade < 0 ? 0 : ease(grade / 1.6);
    this.setBg(this.c.copy(SKY[0]).lerp(SKY[1], gc).lerp(SKY[2], gg));
    this.ground.material.color.copy(GROUND[0]).lerp(GROUND[1], gc).lerp(GROUND[2], gg);

    for (const c of this.clips) {
      const k = wave(cut, c.x0);
      const g = wave(grade, c.x0);
      c.clip.position.set(c.x0 + (c.x1 - c.x0) * k, TOP + 0.1 + Math.sin(k * Math.PI) * 0.8, c.tr.z + c.z * (1 - k));
      c.clip.rotation.y = c.yaw * (1 - k);
      c.clip.scale.set(c.w - 0.06, 1, TRACK_D - 0.1);
      if (c.maps[1]) c.top.material.map = c.maps[g > 0.5 ? 1 : 0];
    }

    // the playhead pulses for a moment when it cuts or grades
    const pulse = Math.max(cut < 0 ? 0 : 1 - cut * 2, grade < 0 ? 0 : 1 - grade * 2, 0);
    this.playhead.scale.set(1 + pulse * 2, 1, 1);

    cameraPath(KEYS, local, this.pos, this.look);
    this.aim(pointer);
  }

  holdPoint() {
    return new THREE.Vector3(PH, TOP + 4.8, -7.8);
  }

  focusPoint() {
    return new THREE.Vector3(PH, TOP, -3.3);
  }
}
