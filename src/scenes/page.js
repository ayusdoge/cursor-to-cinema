import * as THREE from 'three';
import { StoryScene, toon, noise, ease, range, cameraPath } from './kit.js';

// Act I — a giant cursor on notebook paper. Scroll to type: real code types itself out line by line,
// then the lines lift off the page and stand up into a floating city of code.

// EDIT: the code that gets typed
const CODE = [
  '// portfolio.js — ayush rawat',
  "import { Scene, Camera } from 'three';",
  "import { timeline } from './edit.js';",
  '',
  'const me = {',
  "  name: 'Ayush Rawat',",
  "  school: 'Newton School of Technology',",
  "  course: 'B.Tech CSE', year: 1,",
  "  code: ['python', 'java', 'javascript'],",
  "  edit: ['after effects', 'photoshop'],",
  "  hobbies: ['music', 'editing', 'gaming'],",
  '};',
  '',
  'function buildWorld(idea) {',
  '  const scene = new Scene();',
  '  scene.add(hills(), trees(), sky());',
  '  return scene;',
  '}',
  '',
  'function cut(footage) {',
  '  return footage',
  '    .filter((shot) => shot.servesStory)',
  '    .sort(byFeeling);',
  '}',
  '',
  '// coding mind-visuals into reality',
  'while (curious) {',
  '  build(); film(); edit();',
  '}',
  'export default render(me);'
];

const SYNTAX = [
  [/^\/\/.*/, '#8a94a6'], // comment
  [/^'[^']*'/, '#3f8f84'], // string
  [/^\b(import|from|const|function|return|new|while|export|default)\b/, '#c8553d'], // keyword
  [/^\d+/, '#c48a1c'], // number
  [/^[A-Za-z_]\w*(?=\()/, '#7a5fb5'], // function call
  [/^[\s\S]/, '#2b2a33'] // anything else
];

const LINE = 1.6; // ruled-line spacing on the paper
const FONT_PX = 40;
const ROW_PX = 64;
const SCALE = 1.1 / ROW_PX; // canvas px → world units
const GUTTER = 4; // chars reserved for the line number
const KEYS = [
  [0, [-8, 30, 34], [2, 0, 4]],
  [2.3, [-2.6, 2.2, 7.2], [0.4, 1.5, 0]],
  [4.0, [2, 16, 38], [9, 0, 18]],
  [5.6, [-16, 16, 78], [10, 6, 26]],
  [7.0, [34, 20, 82], [14, 7, 24]]
];

// one paper strip per line of code, syntax colored, with a gray line number
function codeStrip(text, n, ctx, cw) {
  const chars = GUTTER + Math.max(text.length, 1) + 1;
  const c = document.createElement('canvas');
  c.width = Math.ceil(chars * cw);
  c.height = ROW_PX;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf6ea';
  g.fillRect(0, 0, c.width, c.height);
  g.font = ctx.font;
  g.textBaseline = 'middle';
  g.fillStyle = '#b9b3a6';
  g.fillText(String(n).padStart(2, ' '), cw * 0.5, ROW_PX / 2);
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const [re, color] = SYNTAX.find(([r]) => r.test(rest));
    const token = rest.match(re)[0];
    g.fillStyle = color;
    g.fillText(token, (GUTTER + i) * cw, ROW_PX / 2);
    i += token.length;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, width: c.width * SCALE };
}

export class PageScene extends StoryScene {
  constructor() {
    super({ background: '#efe4d0', ink: '#2b2a33', fog: [40, 140] });
    const s = this.scene;

    // notebook paper: ruled lines painted into a repeating texture (no geometry = no extra outlines)
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4ecdc';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#a9c4d6';
    ctx.fillRect(0, 0, 64, 4);
    const lines = new THREE.CanvasTexture(c);
    lines.colorSpace = THREE.SRGBColorSpace;
    lines.wrapS = lines.wrapT = THREE.RepeatWrapping;
    lines.repeat.set(600 / LINE, 600 / LINE);
    lines.offset.y = 0.5;
    lines.anisotropy = 8;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), toon('#ffffff', { map: lines }));
    paper.rotation.x = -Math.PI / 2;
    s.add(paper);

    const margin = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 600), toon('#e07a6a'));
    margin.rotation.x = -Math.PI / 2;
    margin.position.set(-3, 0.01, 0);
    s.add(margin);

    // I-beam text cursor, lying flat on the paper and spanning one line of text like the code strips
    const ink = toon('#2b2a33');
    this.cursor = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.4, 0.22), ink);
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.22), ink);
    capTop.position.y = 0.7;
    const capBottom = capTop.clone();
    capBottom.position.y = -0.7;
    this.cursor.add(stem, capTop, capBottom);
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.position.y = 0.13; // half the box depth, so it rests on the paper
    s.add(this.cursor);

    // code strips: anchored at their left/bottom edge so they can grow while typing and stand up later
    ctx.font = `500 ${FONT_PX}px ui-monospace, Menlo, monospace`;
    this.cw = ctx.measureText('M').width;
    const charW = this.cw * SCALE;
    this.lines = [];
    let total = 0;
    CODE.forEach((text, row) => {
      if (!text) return; // blank lines stay blank paper
      const { tex, width } = codeStrip(text, row + 1, ctx, this.cw);
      const geo = new THREE.PlaneGeometry(width, 1.1);
      geo.translate(width / 2, 0.55, 0);
      const mesh = new THREE.Mesh(geo, toon('#ffffff', { map: tex }));
      const z = row * LINE + 0.55;
      mesh.position.set(-GUTTER * charW, 0.02, z);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      s.add(mesh);
      this.lines.push({
        mesh,
        tex,
        row,
        z,
        start: total,
        chars: text.length,
        width,
        textStart: GUTTER / (GUTTER + text.length + 1),
        lift: 0.5 + 11 * noise(row * 0.6, 4.2),
        dx: (noise(row * 0.9, 9.1) - 0.5) * 30
      });
      total += text.length;
    });
    this.totalChars = total;
    this.charW = charW;
  }

  update(local, pointer) {
    const typed = this.since('type');
    // the beat types the first line on its own; scrolling types the rest
    const count = typed < 0 ? 0 : Math.max(Math.min(this.lines[0].chars + 4, typed * 14), range(local, 2.4, 4.2) * this.totalChars);
    const rise = range(local, 4.0, 6.4);

    let head = null;
    for (const l of this.lines) {
      const done = Math.min(l.chars, Math.max(0, count - l.start));
      l.mesh.visible = done > 0;
      if (!l.mesh.visible) continue;
      // reveal the gutter + typed characters by cropping the strip
      const r = l.textStart + (1 - l.textStart) * (done / l.chars);
      const k = ease(rise * 1.8 - (l.row / CODE.length) * 0.8);
      const grow = 1 + k * 1.1;
      l.tex.repeat.x = r;
      l.mesh.scale.set(r * grow, grow, grow);
      l.mesh.rotation.x = (-Math.PI / 2) * (1 - k);
      l.mesh.position.y = 0.02 + k * l.lift;
      l.mesh.position.x = -GUTTER * this.charW + k * l.dx; // spread out into a skyline
      l.mesh.position.z = 22 + (l.z - 22) * (1 + k * 0.5);
      if (!head || head.done === head.l.chars) head = { l, done }; // first line still being typed
    }

    // cursor rides the typing head and blinks while it waits
    const cx = head ? head.done * this.charW : 0;
    const cz = head ? head.l.row * LINE : 0;
    this.cursor.position.x += (cx - this.cursor.position.x) * 0.3;
    this.cursor.position.z += (cz - this.cursor.position.z) * 0.3;
    this.cursor.visible = (typed >= 0 && rise < 0.3) || (typed < 0 && (this.now * 0.95) % 1 < 0.65);

    cameraPath(KEYS, local, this.pos, this.look);
    this.aim(pointer);
  }
}
