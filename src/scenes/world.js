import * as THREE from 'three';
import { StoryScene, toon, rng, noise, ease, cameraPath } from './kit.js';

// Act II — the code becomes hills, trees and sky. A film camera waits on the hilltop. Hold to roll.

const height = (x, z) =>
  (noise(x * 0.04, z * 0.04) - 0.5) * 10 +
  (noise(x * 0.11 + 9, z * 0.11) - 0.5) * 3 +
  6 * Math.exp(-(x * x + (z + 10) ** 2) / 90);

export class WorldScene extends StoryScene {
  constructor() {
    super({ background: '#bcd7c6', ink: '#2c3a3a', fog: [45, 170] });
    const s = this.scene;
    const r = rng(11);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();

    const ground = new THREE.PlaneGeometry(240, 240, 120, 120);
    ground.rotateX(-Math.PI / 2);
    const p = ground.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    const faceted = ground.toNonIndexed(); // per-face normals give the cut-paper facets
    faceted.computeVertexNormals();
    s.add(new THREE.Mesh(faceted, toon('#cfe3b8')));

    const coneGeo = new THREE.ConeGeometry(0.9, 2.6, 6);
    coneGeo.translate(0, 1.3, 0);
    const trees = new THREE.InstancedMesh(coneGeo, toon('#ffffff'), 260);
    const greens = [new THREE.Color('#5f9e7f'), new THREE.Color('#7fb98a'), new THREE.Color('#4f8a76')];
    for (let i = 0; i < 260; i++) {
      let x, z;
      do {
        x = (r() - 0.5) * 180;
        z = (r() - 0.5) * 180;
      } while (Math.hypot(x, z + 10) < 7);
      const k = 0.7 + r() * 0.9;
      trees.setMatrixAt(i, m.compose(v.set(x, height(x, z) - 0.2, z), q.identity(), sc.set(k, k * (0.8 + r() * 0.6), k)));
      trees.setColorAt(i, greens[i % 3]);
    }
    s.add(trees);

    const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 0), toon('#b7b0c9'), 50);
    for (let i = 0; i < 50; i++) {
      const x = (r() - 0.5) * 120, z = (r() - 0.5) * 120, k = 0.5 + r() * 1.4;
      q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0));
      rocks.setMatrixAt(i, m.compose(v.set(x, height(x, z), z), q, sc.set(k, k * 0.7, k)));
    }
    s.add(rocks);

    this.clouds = [];
    const cloudMat = toon('#fbf7ee');
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + r(), 12, 10), cloudMat);
        puff.position.set(j * 1.8 - 2.7, r() * 0.8, (r() - 0.5) * 1.5);
        c.add(puff);
      }
      c.position.set((r() - 0.5) * 140, 20 + r() * 8, (r() - 0.5) * 140 - 20);
      c.userData.x = c.position.x;
      this.clouds.push(c);
      s.add(c);
    }

    // film camera on a tripod, on the hilltop
    this.top = height(0, -10);
    this.rig = new THREE.Group();
    this.rig.position.set(0, this.top, -10);
    s.add(this.rig);
    const dark = toon('#3b3f4a');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.1, 6), dark);
      leg.position.set(Math.cos(a) * 0.45, 0.95, Math.sin(a) * 0.45);
      leg.rotation.set(-Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25);
      this.rig.add(leg);
    }
    this.head = new THREE.Group();
    this.head.position.y = 2.05;
    this.rig.add(this.head);
    this.head.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.8), dark));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.7, 16), toon('#2b2a33'));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.75;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 16), toon('#9cc3d5'));
    glass.rotation.x = Math.PI / 2;
    glass.position.z = 1.1;
    this.head.add(lens, glass);
    this.reels = [-0.38, 0.38].map((z) => {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 20), toon('#e9dcc0'));
      reel.rotation.z = Math.PI / 2;
      reel.position.set(0, 0.95, z);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10), dark);
      reel.add(hub);
      this.head.add(reel);
      return reel;
    });
    this.tally = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), toon('#6b6b6b'));
    this.tally.position.set(0.55, 0.35, 0.41);
    this.head.add(this.tally);
    this.tallyOff = new THREE.Color('#6b6b6b');
    this.tallyOn = new THREE.Color('#ff4a3a');

    const t = this.top;
    this.keys = [
      [0, [34, 20, 64], [0, 8, -10]],
      [1.4, [14, t + 6, 26], [0, t + 2, -10]],
      [2.6, [3.2, t + 2.6, -4.2], [0, t + 2.1, -10]],
      [3.4, [0, t + 2.2, -5.4], [0, t + 2.05, -10]],
      [4.4, [0, t + 2.05, -8.6], [0, t + 2.05, -12]]
    ];
  }

  update(local, pointer) {
    const roll = this.since('roll');
    this.head.rotation.y = (-Math.PI / 2) * (1 - (roll < 0 ? 0 : ease(roll / 1.4)));
    for (const reel of this.reels) reel.rotation.x = roll < 0 ? 0 : roll * 4;
    this.tally.material.color.copy(roll >= 0 && Math.floor(this.now * 2) % 2 === 0 ? this.tallyOn : this.tallyOff);
    this.clouds.forEach((c, i) => (c.position.x = c.userData.x + Math.sin(this.now * 0.05 + i) * 3));

    cameraPath(this.keys, local, this.pos, this.look);
    this.aim(pointer);
  }

  holdPoint() {
    return new THREE.Vector3(0, this.top + 2.9, -10);
  }

  focusPoint() {
    return new THREE.Vector3(0, this.top + 2.05, -8.9);
  }
}
