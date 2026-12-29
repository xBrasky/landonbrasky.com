// landonbrasky.com · v4
// Scroll-linked effects use one rAF loop and transforms only, so they stay smooth on phones.

document.documentElement.classList.add('js');

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ── split hero name into letters ── */
$$('[data-split]').forEach(el => {
  const offset = Number(el.dataset.offset || 0);
  const text = el.textContent;
  el.textContent = '';
  [...text].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = ch;
    s.style.setProperty('--i', i + offset);
    s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
  });
});

/* ── split statement into words (keeps <em> as accent words) ── */
const statement = $('#statement');
let words = [];
if (statement) {
  const frag = document.createDocumentFragment();
  [...statement.childNodes].forEach(node => {
    const accent = node.nodeType === 1;
    node.textContent.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      const w = document.createElement('span');
      w.className = accent ? 'w acc' : 'w';
      w.textContent = part;
      frag.appendChild(w);
    });
  });
  statement.textContent = '';
  statement.appendChild(frag);
  words = $$('.w', statement);
  if (reduce) words.forEach(w => w.classList.add('lit'));
}

/* ── reveal on enter ── */
const revealer = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); }
  });
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
$$('[data-reveal]').forEach(el => revealer.observe(el));

/* ── count-up numbers ── */
function countUp(el) {
  const target = Number(el.dataset.count);
  const suffix = el.dataset.suffix || '';
  if (reduce) { el.textContent = target + suffix; return; }
  const t0 = performance.now(), dur = 1400;
  (function step(now) {
    const p = clamp((now - t0) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}
const counter = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { countUp(e.target); counter.unobserve(e.target); }
  });
}, { threshold: 0.6 });
$$('[data-count]').forEach(el => counter.observe(el));

/* ── nav: active section + scrolled state ── */
const nav = $('#nav');
const navLinks = $$('[data-nav]');
const sectionSpy = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    navLinks.forEach(a => a.classList.toggle('active', a.dataset.nav === e.target.id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['home', 'about', 'work', 'contact'].forEach(id => { const el = document.getElementById(id); if (el) sectionSpy.observe(el); });

/* ── tabs ── */
const tablist = $('#tabs');
const tabs = tablist ? $$('[role="tab"]', tablist) : [];
const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
const indicator = tablist ? $('.tab-ind', tablist) : null;
const tabKeys = tabs.map(t => t.dataset.key);

function moveIndicator() {
  const t = tabs.find(t => t.getAttribute('aria-selected') === 'true');
  if (!t || !indicator) return;
  indicator.style.width = t.offsetWidth + 'px';
  indicator.style.transform = `translateX(${t.offsetLeft}px)`;
}

function selectTab(i, { focus = false, updateHash = true } = {}) {
  tabs.forEach((t, j) => {
    const on = i === j;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    panels[j].hidden = !on;
    panels[j].classList.remove('show');
    if (on) { void panels[j].offsetWidth; panels[j].classList.add('show'); }
  });
  moveIndicator();
  const t = tabs[i];
  tablist.scrollTo({ left: t.offsetLeft - (tablist.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  if (focus) t.focus();
  if (updateHash) history.replaceState(null, '', '#' + tabKeys[i]);
}

tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(i));
  t.addEventListener('keydown', e => {
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft')  n = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End')  n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); selectTab(n, { focus: true }); }
  });
});
window.addEventListener('resize', moveIndicator);
document.fonts && document.fonts.ready.then(moveIndicator);
moveIndicator();

/* deep links like #leadership or #certifications open that tab */
function openFromHash(smooth) {
  const key = location.hash.slice(1);
  const i = tabKeys.indexOf(key);
  if (i < 0) return false;
  selectTab(i, { updateHash: false });
  document.getElementById('work').scrollIntoView({ behavior: smooth && !reduce ? 'smooth' : 'auto' });
  return true;
}
window.addEventListener('hashchange', () => openFromHash(true));
if (location.hash) requestAnimationFrame(() => openFromHash(false));

/* ── card spotlight follows pointer (desktop) ── */
$$('.card').forEach(card => {
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    card.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
});

/* ── scroll-linked loop ── */
const bar = $('#progress');
const glow = $('#glow');
const line1 = $('#line1'), line2 = $('#line2');
const heroPhoto = $('#heroPhoto'), heroMeta = $('#heroMeta');
const marquee = $('#marquee');
const contactTitle = $('#contactTitle');

// once the intro fade finishes, release it so scroll can drive opacity
let metaReleased = false;
if (heroMeta) heroMeta.addEventListener('animationend', () => { heroMeta.style.animation = 'none'; heroMeta.style.opacity = '1'; metaReleased = true; }, { once: true });

let lastY = window.scrollY, velocity = 0, marqueeX = 0, litCount = -1;

function frame() {
  const y = window.scrollY;
  const vh = window.innerHeight;
  const dy = y - lastY; lastY = y;
  velocity += (dy - velocity) * 0.12;

  const max = document.documentElement.scrollHeight - vh;
  bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  nav.classList.toggle('scrolled', y > 30);

  if (!reduce) {
    // hero: name lines drift apart, photo lifts and tilts, meta fades
    if (y < vh * 1.3) {
      const p = clamp(y / vh);
      line1.style.transform = `translate3d(${-p * 14}vw,0,0)`;
      line2.style.transform = `translate3d(${p * 14}vw,0,0)`;
      heroPhoto.style.transform = `translate3d(0,${-p * 80}px,0) rotate(${-p * 5}deg) scale(${1 - p * 0.08})`;
      if (metaReleased) heroMeta.style.opacity = String(clamp(1 - p * 1.6));
    }

    // marquee: constant drift, pushed by scroll speed and direction
    if (marquee) {
      marqueeX += 0.6 + velocity * 0.45;
      const w = marquee.scrollWidth / 2;
      const x = ((marqueeX % w) + w) % w;
      marquee.style.transform = `translate3d(${-x}px,0,0)`;
    }

    // statement: words light up as it scrolls through the viewport
    if (statement && words.length) {
      const r = statement.getBoundingClientRect();
      const p = clamp((vh * 0.8 - r.top) / (r.height + vh * 0.25));
      const n = Math.round(p * words.length);
      if (n !== litCount) {
        words.forEach((w, i) => w.classList.toggle('lit', i < n));
        litCount = n;
      }
    }

    // contact headline scales up into place
    if (contactTitle) {
      const r = contactTitle.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        const p = clamp((vh - r.top) / (vh * 0.7));
        contactTitle.style.transform = `translate3d(0,${(1 - p) * 60}px,0) scale(${0.8 + p * 0.2})`;
        contactTitle.style.opacity = String(0.25 + p * 0.75);
      }
    }

    // ambient glow drifts with the page
    glow.style.transform = `translate3d(${Math.sin(y / 700) * 22}vw, ${Math.cos(y / 1100) * 14}vh, 0)`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
