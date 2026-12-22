import { PROJECTS } from './projects.js';
import { PROFILE } from './profile.js';

// Fills the credits that roll after the premiere. All content comes from projects.js and profile.js.
const ext = 'target="_blank" rel="noopener"';

const poster = (p) => `
  <article class="poster">
    <p class="poster-tag">${p.tagline}</p>
    <div class="poster-art" data-name="${p.name}">
      <a href="${p.live || p.repo}" ${ext} tabindex="-1" aria-label="Open ${p.name} (opens in a new tab)"><img src="${p.image}" alt="Screenshot of ${p.name}" width="1440" height="900" loading="lazy" decoding="async" /></a>
    </div>
    <h3 style="--len:${Math.max(...p.name.split(' ').map((w) => w.length))}">${p.name}</h3>
    <p class="poster-about">${p.about}</p>
    <p class="poster-billing">Written and built by ${PROFILE.name}. Starring ${p.stack.join(', ')}.</p>
    <p class="poster-stub">
      ${p.live ? `<a href="${p.live}" ${ext}>Open live demo<span class="sr"> of ${p.name} (opens in a new tab)</span></a>` : ''}
      <a href="${p.repo}" ${ext}>Read the code<span class="sr"> of ${p.name} (opens in a new tab)</span></a>
    </p>
  </article>`;

const rows = (pairs) => pairs.map(([k, v]) => `<dt>${k}</dt><dd>${[].concat(v).join('<br />')}</dd>`).join('');

export function renderCredits() {
  const e = PROFILE.education;
  document.querySelector('#posters').innerHTML = PROJECTS.map(poster).join('');
  document.querySelector('#crew').innerHTML = `
    <h3>Education</h3>
    <dl>${rows([['Degree', e.degree], ['School', e.school], ['Place', e.place], ['Year', e.status]])}</dl>
    <h3>Toolkit</h3>
    <dl>${rows(PROFILE.toolkit.map((t) => [t.dept, t.items]))}</dl>
    <h3>Off camera</h3>
    <dl>${rows([['Hobbies', PROFILE.hobbies]])}</dl>`;
  for (const a of document.querySelectorAll('[data-profile]')) a.href = PROFILE[a.dataset.profile];
  document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
    a.href = `mailto:${PROFILE.email}`;
    a.textContent = PROFILE.email;
  });

  // missing screenshot: drop the img and let the poster-colored art box show the name
  for (const img of document.querySelectorAll('.poster-art img')) {
    img.addEventListener('error', () => img.remove()); // attached before any load can finish: this runs at startup
  }
}
