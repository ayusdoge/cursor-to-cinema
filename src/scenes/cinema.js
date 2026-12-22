import * as THREE from 'three';
import { StoryScene, toon, rng, cameraPath } from './kit.js';

// Act V — lights down, walk down the aisle, your name on the big screen.

const KEYS = [
  [0, [0, 5.5, 13], [0, 4, -14]],
  [3.0, [0, 2.6, 1], [0, 4, -14]],
  [4.2, [0, 3.9, -5], [0, 4.4, -15]]
];

// EDIT: what the cinema screen says
const NAME = 'AYUSH';
const ROLE = 'developer & video editor';

function screenTexture() {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 700;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4ecdc';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#2b2a33';
    ctx.textAlign = 'center';
    let px = 300; // shrink until the name fills 80% of the screen with equal margins
    do ctx.font = `800 ${px--}px Syne, sans-serif`; while (ctx.measureText(NAME).width > c.width * 0.8);
    ctx.fillText(NAME, 800, 400);
    ctx.font = '500 44px ui-monospace, Menlo, monospace';
    ctx.fillText(ROLE.toUpperCase(), 800, 500);
    ctx.fillStyle = '#e0482b';
    ctx.beginPath();
    ctx.arc(800, 590, 14, 0, Math.PI * 2);
    ctx.fill();
    tex.needsUpdate = true;
  };
  draw();
  document.fonts.load('800 300px Syne').then(draw);
  return tex;
}

export class CinemaScene extends StoryScene {
  constructor() {
    super({ background: '#2a2130', ink: '#120d16', hemi: 0.5, sun: 0.4 });
    const s = this.scene;
    const m = new THREE.Matrix4();

    const room = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 34), toon('#4a3646', { side: THREE.BackSide }));
    room.position.set(0, 4.5, 0);
    s.add(room);
    const stage = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 3), toon('#5c3f52'));
    stage.position.set(0, 0.4, -14.6);
    s.add(stage);

    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 4.6), new THREE.MeshBasicMaterial({ map: screenTexture() }));
    this.screen.position.set(0, 4.6, -16.8);
    s.add(this.screen);
    const curtain = toon('#b4545a');
    for (const x of [-6.2, 6.2]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.6, 0.4), curtain);
      c.position.set(x, 3.8, -16.4);
      s.add(c);
    }

    // seats with an aisle down the middle
    const xs = [-5.4, -4.2, -3, -1.8, 1.8, 3, 4.2, 5.4];
    const rows = 9;
    const seat = toon('#b4545a');
    const bases = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.9), seat, rows * xs.length);
    const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.1, 0.2), seat, rows * xs.length);
    let i = 0;
    for (let row = 0; row < rows; row++) {
      const z = -9 + row * 2;
      for (const x of xs) {
        bases.setMatrixAt(i, m.makeTranslation(x, 0.45, z));
        backs.setMatrixAt(i, m.makeTranslation(x, 1.0, z + 0.4));
        i++;
      }
    }
    s.add(bases, backs);

    // projector beam + dust (no outlines on these)
    const beamGeo = new THREE.CylinderGeometry(5, 0.25, 31, 32, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: '#fff2d6', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.set(0, 5.4, -1.3);
    const r = rng(9);
    const dust = new Float32Array(500 * 3);
    for (let k = 0; k < 500; k++) dust.set([(r() - 0.5) * 7, 2 + r() * 6, 14 - r() * 30], k * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#fff2d6', size: 0.03, transparent: true, opacity: 0.7 }));
    s.add(beam, this.dust);
    this.noEdge.push(beam, this.dust);

    const glow = new THREE.PointLight('#fff3dc', 60, 40, 1.2);
    glow.position.set(0, 4.6, -13);
    s.add(glow);
  }

  update(local, pointer) {
    this.dust.position.y = Math.sin(this.now * 0.3) * 0.3;
    cameraPath(KEYS, local, this.pos, this.look);
    this.aim(pointer);
  }
}
