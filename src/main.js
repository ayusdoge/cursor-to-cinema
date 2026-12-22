import { Stage } from './engine/stage.js';
import { Sound } from './engine/sound.js';
import { STORY } from './story.js';
import { renderCredits } from './credits.js';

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

// ---------- slow, weighted scroll ----------
let target = 0, current = 0, started = false;
const push = (d) => {
  if (d < 0) toWork = false; // heading back: drop a pending jump to the work
  if (started) target = Math.min(TOTAL, Math.max(0, target + d));
};
// once the film has ended the credits overlay scrolls natively; only scrolling up past its top goes back into the film
const endEl = $('#end');
let creditsScrolledAt = 0;
endEl.addEventListener('scroll', () => (creditsScrolledAt = performance.now()), { passive: true });
const inCredits = (e, up) => ended && endEl.contains(e.target) && (!up || endEl.scrollTop > 0);
// a fling that just reached the top keeps firing wheel events; don't let its momentum rewind the film
const settling = () => performance.now() - creditsScrolledAt < 250;

addEventListener('wheel', (e) => {
  if (e.ctrlKey) return; // pinch-zoom
  if (inCredits(e, e.deltaY < 0)) return;
  e.preventDefault();
  if (ended && settling()) return;
  push((e.deltaMode ? e.deltaY * 33 : e.deltaY) * 0.0011);
}, { passive: false });
let touchY = null, touchFromTop = false;
addEventListener('touchstart', (e) => {
  touchY = e.touches[0].clientY;
  touchFromTop = endEl.scrollTop === 0;
}, { passive: true });
addEventListener('touchmove', (e) => {
  const y = e.touches[0].clientY;
  // only a swipe that began at the top of the credits rewinds the film; one that scrolls up to it mid-drag stays put
  if (inCredits(e, y > touchY && touchFromTop)) return void (touchY = y);
  e.preventDefault();
  push((touchY - y) * 0.004);
  touchY = y;
}, { passive: false });

addEventListener('keydown', (e) => {
  const back = ['ArrowUp', 'PageUp'].includes(e.key);
  if (ended && back && endEl.scrollTop === 0) return push(-0.4); // top of the credits: rewind into the film
  if (ended) return; // the credits scroll natively
  if (e.target.closest?.('button, a')) return; // let Space/Enter activate the control
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) push(0.4);
  else if (['ArrowUp', 'PageUp'].includes(e.key)) push(-0.4);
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
  chapter: $('#chapter'),
  dashes: $('#dashes'),
  end: endEl
};
renderCredits();
STORY.forEach(() => ui.dashes.append(Object.assign(document.createElement('i'), { innerHTML: '<b></b>' })));
const subEls = STORY.map((c) =>
  c.subs.map((s) => {
    const el = Object.assign(document.createElement('p'), { className: `sub ${s.pos}`, textContent: s.text });
    el.setAttribute('aria-hidden', 'true');
    ui.subs.append(el);
    return el;
  })
);

let shownAct = -1;
function showActTitle(ch) {
  if (ch.title === false) {
    ui.act.innerHTML = '';
    ui.act.removeAttribute('aria-label');
    return;
  }
  ui.act.setAttribute('aria-label', ch.act.join(' '));
  ui.act.innerHTML = `<small aria-hidden="true">${ch.act[0]}</small>` + ch.act.slice(1).map((line) =>
    `<span aria-hidden="true">${[...line].map((l) =>
      `<i aria-hidden="true" style="--dx:${(Math.random() - 0.5) * 600}px;--dy:${(Math.random() - 0.3) * -400}px;--r:${(Math.random() - 0.5) * 120}deg">${l}</i>`
    ).join('')}</span>`).join('');
}

const project = (v, cam) => {
  const p = v.clone().project(cam);
  return [(p.x + 1) / 2, (p.y + 1) / 2];
};

let ended = null, toWork = false;
function goWork() {
  toWork = false;
  $('#now-showing').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  $('#now-showing .poster-stub a').focus({ preventScroll: true }); // the image links are tabindex -1
}
function updateUI(primary, local) {
  if (primary.index !== shownAct) {
    shownAct = primary.index;
    showActTitle(primary);
    ui.chapter.textContent = primary.act.slice(1).join(' ');
    sound.setAct(primary.index);
  }
  // act title fades in, then the letters fly apart as you scroll on.
  // t counts from the end of the incoming wipe, so the title is readable once the scene is shown.
  const t = local - (primary.index ? STORY[primary.index - 1].out.len : 0);
  ui.act.style.setProperty('--k', reduced ? 0 : Math.min(1, Math.max(0, (t - 0.45) / 0.6)));
  ui.act.style.opacity = t < 1.1 ? Math.min(1, Math.max(0, (t + 0.15) / 0.3)) : 0;

  subEls.forEach((list, ci) =>
    list.forEach((el, si) => {
      const s = STORY[ci].subs[si];
      const on = ci === primary.index && local >= s.from && local <= s.to;
      if (el.classList.contains('on') !== on) {
        el.classList.toggle('on', on);
        el.setAttribute('aria-hidden', String(!on));
      }
    })
  );
  [...ui.dashes.children].forEach((d, i) => {
    const c = chapters[i];
    d.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, (current - c.start) / c.len))})`;
  });

  const nowEnded = current > TOTAL - 0.7;
  if (nowEnded !== ended) {
    const first = ended === false;
    ended = nowEnded;
    ui.end.classList.toggle('on', ended);
    ui.end.setAttribute('aria-hidden', String(!ended));
    ui.end.inert = !ended;
    // wait a beat: the card's `visibility` transition still reads hidden on its first frame, so focus would be ignored
    if (ended && (first || toWork)) setTimeout(() => ended && (toWork ? goWork() : $('#end a').focus({ preventScroll: true })), 100);
  }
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

  // story beats fire on their own as the scroll passes them (any chapter, so a big jump fires them all)
  let fired = false;
  for (const c of chapters) {
    for (const l of c.locks) {
      if (!l.done && current >= c.start + l.at) {
        l.done = true;
        c.scene.now = time;
        c.scene.trigger(l.event);
        fired = true;
      }
    }
  }
  if (fired) sound.whoosh(); // one whoosh even when a jump fires several beats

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
function start() {
  started = true;
  try {
    sound.start();
  } catch (err) {
    console.warn('sound failed to start', err); // the film still plays silently
  }
  $('#gate').classList.add('off');
  $('.ui').classList.add('on');
  $('.ui').inert = false;
  $('#sound').classList.toggle('muted', !sound.on);
}
function jumpToWork() {
  target = TOTAL;
  toWork = true;
  if (ended) goWork(); // already on the credits
}
$('#start').addEventListener('click', start);
$('.gate-skip').addEventListener('click', (e) => {
  e.preventDefault();
  start();
  jumpToWork();
});
$('#sound').addEventListener('click', () => $('#sound').classList.toggle('muted', !sound.toggle()));
$('#home').addEventListener('click', () => {
  toWork = false;
  if (started) target = 0;
});
$('#work').addEventListener('click', (e) => {
  e.preventDefault();
  if (started) jumpToWork();
});
$('#again').addEventListener('click', () => {
  // reset in place: rebuilding would leak every scene's GPU resources
  for (const c of chapters) {
    c.scene.events = {};
    for (const l of c.locks) l.done = false;
  }
  target = current = 0;
  toWork = false;
  ui.end.scrollTop = 0;
  shownAct = -1;
  $('#home').focus();
});

build();
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.__film = { chapters: () => chapters, state: () => ({ current, target }) };
