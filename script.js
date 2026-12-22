const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Dark mode toggle
const themeToggle = document.getElementById('themeToggle');
const body = document.body;
const saved = (function () { try { return localStorage.getItem('theme') || 'light'; } catch (e) { return 'light'; } })();
body.classList.remove('light-mode','dark-mode');
body.classList.add(saved + '-mode');

themeToggle.addEventListener('click', () => {
  const isDark = body.classList.contains('dark-mode');
  body.classList.toggle('dark-mode', !isDark);
  body.classList.toggle('light-mode', isDark);
  try { localStorage.setItem('theme', isDark ? 'light' : 'dark'); } catch (e) {}
});

// Navbar scroll
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// Mobile menu (animation lives in motion.css)
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
function setMenu(open) {
  mobileMenu.classList.toggle('open', open);
  hamburger.classList.toggle('is-open', open);
  hamburger.setAttribute('aria-expanded', String(open));
  body.classList.toggle('menu-open', open);
  mobileMenu.setAttribute('aria-hidden', String(!open));
}
hamburger.setAttribute('aria-expanded', 'false');
hamburger.setAttribute('aria-controls', 'mobileMenu');
setMenu(false);
hamburger.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('open')));
function closeMobile() { setMenu(false); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMobile(); });
window.addEventListener('resize', () => { if (window.innerWidth > 640) closeMobile(); });

// Typing animation (static first phrase when reduced motion is on)
const phrases = [
  'AI & Data Science Enthusiast',
  'Problem Solver in C++',
  'Full Stack Developer',
  'Data-Driven Thinker',
  'B.Tech CSE @ LPU'
];
let pi = 0, ci = 0, del = false;
const el = document.getElementById('typingText');
function type() {
  const cur = phrases[pi];
  el.textContent = del ? cur.slice(0, ci - 1) : cur.slice(0, ci + 1);
  del ? ci-- : ci++;
  let speed = del ? 36 : 62;
  if (!del && ci === cur.length) { speed = 2200; del = true; }
  else if (del && ci === 0) { del = false; pi = (pi + 1) % phrases.length; speed = 500; }
  setTimeout(type, speed);
}
if (prefersReduced) { el.textContent = phrases[0]; } else { type(); }

// Hero number counters (eased, rAF-driven)
function counter(el, target) {
  if (prefersReduced) { el.textContent = target + '+'; return; }
  const dur = 1400, t0 = performance.now();
  (function step(now) {
    const p = Math.min((now - t0) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(eased * target) + '+';
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}
const numbersObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.hn-val').forEach(el => {
        counter(el, parseInt(el.dataset.target));
      });
      numbersObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.6 });
const nums = document.querySelector('.hero-numbers');
if (nums) numbersObserver.observe(nums);

// Skill bar fill
const so = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.style.width = e.target.dataset.w + '%';
      so.unobserve(e.target);
    }
  });
}, { threshold: 0.3 });
document.querySelectorAll('.sr-fill').forEach(el => so.observe(el));

// Smooth scroll for in-page anchors ("#" alone is ignored)
document.querySelectorAll('a[href^="#"]').forEach(a => {
  const id = a.getAttribute('href');
  if (id.length < 2) return;
  a.addEventListener('click', e => {
    const t = document.querySelector(id);
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' }); }
  });
});

// Certificates: "View" opens the certificate in the lightbox
const certTiles = Array.from(document.querySelectorAll('.cert-tile'));
const certItems = certTiles.map(t => {
  const im = t.querySelector('.cert-preview img');
  return im ? { src: im.getAttribute('src'), alt: im.alt, caption: (t.querySelector('.cert-title-t') || {}).textContent } : null;
});
certTiles.forEach((tile, i) => {
  const link = tile.querySelector('.cert-lens a');
  if (!link || !certItems[i]) return;
  link.setAttribute('href', certItems[i].src);
  link.setAttribute('aria-label', 'View certificate: ' + (certItems[i].caption || ''));
  link.addEventListener('click', e => {
    e.preventDefault();
    if (window.Lightbox) Lightbox.open(certItems.filter(Boolean), certItems.filter(Boolean).indexOf(certItems[i]), link);
  });
});
