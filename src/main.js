import { Stage } from './engine/stage.js';
import { Sound } from './engine/sound.js';
import { STORY } from './story.js';

const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = new Stage($('#gl'), { reducedMotion: reduced });
const sound = new Sound();

// ---------- chapters laid out on one scroll line ----------
let chapters, TOTAL;
function build() {
  let start = 0;
  chapters = STORY.map((c, i) => {
    const ch = { ...c, index: i, scene: new c.Scene(), start, locks: c.locks.map((l) => ({ ...l, done: false })) };
    start += c.len - (c.out?.len ?? 0);
    return ch;
  });
  const last = chapters.at(-1);
  TOTAL = last.start + last.len;
  resize();
}

// ---------- slow, weighted scroll with locks ----------
let target = 0, current = 0, started = false;
const limit = () => {
  for (const ch of chapters) for (const l of ch.locks) if (!l.done) return ch.start + l.at;
  return TOTAL;
};
const push = (d) => {
  if (started) target = Math.min(limit(), Math.max(0, target + d));
};
addEventListener('wheel', (e) => {
  e.preventDefault();
  push((e.deltaMode ? e.deltaY * 33 : e.deltaY) * 0.0011);
}, { passive: false });
let touchY = null;
addEventListener('touchstart', (e) => (touchY = e.touches[0].clientY), { passive: true });
addEventListener('touchmove', (e) => {
  e.preventDefault();
  const y = e.touches[0].clientY;
  push((touchY - y) * 0.004);
  touchY = y;
}, { passive: false });

// ---------- tap & hold ----------
let holding = false, holdP = 0, activeLock = null;
const startHold = (e) => {
  if (activeLock && !e.target.closest('button, a')) holding = true;
};
const endHold = () => (holding = false);
addEventListener('pointerdown', startHold);
addEventListener('pointerup', endHold);
addEventListener('pointercancel', endHold);
addEventListener('blur', endHold);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ((e.key === ' ' || e.key === 'Enter') && activeLock) {
    e.preventDefault();
    holding = true;
  } else if (['ArrowDown', 'PageDown', ' '].includes(e.key)) push(0.4);
  else if (['ArrowUp', 'PageUp'].includes(e.key)) push(-0.4);
});
addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') holding = false;
});

const pointer = { x: 0, y: 0 }, smooth = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -((e.clientY / innerHeight) * 2 - 1);
}, { passive: true });

// ---------- UI ----------
const ui = {
  act: $('#act'),
  subs: $('#subs'),
  prompt: $('#prompt'),
  promptLabel: $('#prompt span'),
  ring: $('#prompt .fill'),
  chapter: $('#chapter'),
  dashes: $('#dashes'),
  end: $('#end')
};
const RING = 2 * Math.PI * 44;
ui.ring.style.strokeDasharray = RING;
STORY.forEach(() => ui.dashes.append(Object.assign(document.createElement('i'), { innerHTML: '<b></b>' })));
const subEls = STORY.map((c) =>
  c.subs.map((s) => {
    const el = Object.assign(document.createElement('p'), { className: `sub ${s.pos}`, textContent: s.text });
    ui.subs.append(el);
    return el;
  })
);

let shownAct = -1;
function showActTitle(ch) {
  ui.act.innerHTML = `<small>${ch.act[0]}</small>` + ch.act.slice(1).map((line) =>
    `<span>${[...line].map((l) =>
      `<i style="--dx:${(Math.random() - 0.5) * 600}px;--dy:${(Math.random() - 0.3) * -400}px;--r:${(Math.random() - 0.5) * 120}deg">${l}</i>`
    ).join('')}</span>`).join('');
}

const project = (v, cam) => {
  const p = v.clone().project(cam);
  return [(p.x + 1) / 2, (p.y + 1) / 2, p.z < 1];
};

function updateUI(primary, local) {
  if (primary.index !== shownAct) {
    shownAct = primary.index;
    showActTitle(primary);
    ui.chapter.textContent = primary.act.slice(1).join(' ');
    sound.setAct(primary.index);
  }
  // act title fades in, then the letters fly apart as you scroll on
  ui.act.style.setProperty('--k', Math.min(1, Math.max(0, (local - 0.45) / 0.6)));
  ui.act.style.opacity = local < 1.1 ? Math.min(1, (local + 0.15) / 0.3) : 0;

  subEls.forEach((list, ci) =>
    list.forEach((el, si) => {
      const s = STORY[ci].subs[si];
      el.classList.toggle('on', ci === primary.index && local >= s.from && local <= s.to);
    })
  );
  [...ui.dashes.children].forEach((d, i) => {
    const c = chapters[i];
    d.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, (current - c.start) / c.len))})`;
  });

  if (activeLock) {
    const [x, y, inFront] = project(primary.scene.holdPoint(), primary.scene.camera);
    ui.prompt.classList.toggle('on', inFront);
    ui.prompt.classList.toggle('flip', x > 0.62); // keep the label on screen
    ui.prompt.style.transform = `translate(${x * innerWidth}px, ${(1 - y) * innerHeight}px)`;
    ui.promptLabel.textContent = activeLock.label;
  } else ui.prompt.classList.remove('on');
  ui.ring.style.strokeDashoffset = RING * (1 - holdP);

  const ended = current > TOTAL - 0.7;
  ui.end.classList.toggle('on', ended);
  ui.end.setAttribute('aria-hidden', String(!ended));
}

// ---------- loop ----------
let prev = performance.now(), time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  time += dt;
  current += (target - current) * (1 - Math.pow(0.94, dt * 60));
  const follow = 1 - Math.pow(0.93, dt * 60);
  smooth.x += (pointer.x - smooth.x) * follow;
  smooth.y += (pointer.y - smooth.y) * follow;

  let i = chapters.findIndex((c) => current < c.start + c.len);
  if (i < 0) i = chapters.length - 1;
  const A = chapters[i], B = chapters[i + 1];
  const mix = B && current > B.start ? Math.min(1, (current - B.start) / A.out.len) : 0;
  A.scene.now = time;
  A.scene.update(current - A.start, smooth);
  if (mix > 0) {
    B.scene.now = time;
    B.scene.update(current - B.start, smooth);
  }

  activeLock = null;
  for (const l of A.locks) {
    if (!l.done && target >= A.start + l.at - 1e-4 && current > A.start + l.at - 0.06) activeLock = l;
  }
  if (activeLock) {
    holdP = holding ? holdP + dt / 1.4 : Math.max(0, holdP - dt * 2);
    if (holdP >= 1) {
      activeLock.done = true;
      A.scene.trigger(activeLock.event);
      sound.whoosh();
      holdP = 0;
      holding = false;
      target += 0.3;
    }
  } else holdP = 0;
  sound.hold(holding && activeLock ? holdP : 0);

  const primary = mix > 0.5 ? B : A;
  updateUI(primary, current - primary.start);

  const focus = mix > 0 && A.scene.focusPoint();
  const center = focus ? project(focus, A.scene.camera) : [0.5, 0.5];
  stage.render(A.scene, mix > 0 ? B.scene : null, mix, A.out?.mode ?? 0, center, time);
}

function resize() {
  stage.resize(innerWidth, innerHeight);
  for (const c of chapters) c.scene.setAspect(innerWidth / innerHeight);
}
addEventListener('resize', resize);

// ---------- buttons ----------
$('#start').addEventListener('click', () => {
  sound.start();
  $('#gate').classList.add('off');
  $('.ui').classList.add('on');
  started = true;
  $('#sound').classList.toggle('muted', !sound.on);
});
$('#sound').addEventListener('click', () => $('#sound').classList.toggle('muted', !sound.toggle()));
$('#home').addEventListener('click', () => (target = 0));
$('#contact').addEventListener('click', (e) => {
  e.preventDefault();
  for (const c of chapters) for (const l of c.locks) l.done = true;
  target = TOTAL;
});
$('#again').addEventListener('click', () => {
  build();
  target = current = 0;
  shownAct = -1;
});

build();
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.__film = { chapters: () => chapters, state: () => ({ current, target }) };
