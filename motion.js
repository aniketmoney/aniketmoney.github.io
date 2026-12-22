/* =========================================================
   motion.js — shared animation engine (vanilla, no dependencies)
   Used by index.html and weekends.html.
   Everything is progressive enhancement: if this file fails,
   the <head> failsafe removes the `js` class and the page is
   fully visible.
========================================================= */
(function () {
  'use strict';
  try {
    var root = document.documentElement;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var $ = function (s, c) { return (c || document).querySelector(s); };
    var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

    window.__motion = { reduce: function () { return reduce.matches; } };

    /* ---------- 1. Split text into masked words ---------- */
    function splitWords(el) {
      if (el.dataset.splitDone) return;
      el.dataset.splitDone = '1';
      var label = el.textContent.replace(/\s+/g, ' ').trim();
      el.setAttribute('aria-label', label);
      var n = 0;
      (function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 3) {
            var frag = document.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              var w = document.createElement('span');
              w.className = 'split-word'; w.setAttribute('aria-hidden', 'true');
              w.style.setProperty('--w', n++);
              var inner = document.createElement('span'); inner.textContent = part;
              w.appendChild(inner); frag.appendChild(w);
            });
            node.replaceChild(frag, child);
          } else if (child.nodeType === 1 && child.tagName !== 'BR') { walk(child); }
        });
      })(el);
    }
    $$('[data-split]').forEach(splitWords);

    /* ---------- 2. Stagger delays for siblings that reveal together ---------- */
    var groups = new Map();
    $$('.reveal, [data-split]').forEach(function (el) {
      var key = el.parentElement;
      var i = groups.get(key) || 0;
      groups.set(key, i + 1);
      if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', Math.min(i, 5) * 90 + 'ms');
    });
    $$('.cert-grid .reveal, .hobbies-layout .reveal, .skills-layout .reveal').forEach(function (el, i) {
      el.style.setProperty('--d', (i % 4) * 90 + 'ms');
    });
    $$('.mobile-menu li').forEach(function (li, i) { li.style.setProperty('--i', i); });

    /* ---------- 3. Reveal on scroll ----------
       Elements that are clipped/collapsed until revealed (gallery tiles, divider
       lines) cannot be observed themselves, so their *container* is observed and
       the children are revealed together (staggered through --i / --d). */
    var proxy = new Map();   // watched element -> elements to reveal
    function watch(el, reveal) { var l = proxy.get(el) || []; l.push(reveal); proxy.set(el, l); }
    $$('.reveal, [data-split], .s-eyebrow').forEach(function (t) { watch(t, t); });
    $$('.media-grid').forEach(function (g) { $$('.reveal-mask', g).forEach(function (m) { watch(g, m); }); });
    $$('.trip-line').forEach(function (l) { watch(l.parentElement, l); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          (proxy.get(e.target) || []).forEach(function (t) { t.classList.add('visible'); });
          io.unobserve(e.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      proxy.forEach(function (_, el) { io.observe(el); });
    } else { proxy.forEach(function (list) { list.forEach(function (t) { t.classList.add('visible'); }); }); }

    /* ---------- 4. Hero intro (index only) ---------- */
    function startIntro() { root.classList.add('is-loaded'); }
    if (document.fonts && document.fonts.ready) {
      Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]).then(startIntro);
    } else { startIntro(); }

    /* ---------- 5. Scroll progress + rAF scroll loop ---------- */
    var bar = document.createElement('div');
    bar.className = 'scroll-progress'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var hint = $('.hero-scroll-hint');
    var parallaxEls = $$('[data-parallax]');
    var ticking = false;

    function frame() {
      ticking = false;
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
      if (hint) hint.classList.toggle('is-hidden', y > 120);
      if (!reduce.matches) {
        var vh = window.innerHeight;
        parallaxEls.forEach(function (el) {
          var r = el.parentElement.getBoundingClientRect();
          if (r.bottom < -100 || r.top > vh + 100) return;
          var p = (r.top + r.height / 2 - vh / 2) / vh;        // -1..1 around centre
          var amt = parseFloat(el.dataset.parallax) || 6;       // percent travel
          el.style.setProperty('--py', (p * -amt).toFixed(2) + '%');
        });
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    frame();

    /* ---------- 6. Pointer parallax on the hero (fine pointers only) ---------- */
    var hero = $('.hero');
    if (hero && finePointer.matches) {
      var photo = $('.photo-frame', hero), blobs = $$('.blob');
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      hero.addEventListener('pointermove', function (e) {
        if (reduce.matches) return;
        var r = hero.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5;
        if (!raf) raf = requestAnimationFrame(loop);
      });
      function loop() {
        cx += (tx - cx) * .08; cy += (ty - cy) * .08;
        if (photo) { photo.style.setProperty('--tx', (cx * 14).toFixed(2) + 'px'); photo.style.setProperty('--ty', (cy * 14).toFixed(2) + 'px'); }
        blobs.forEach(function (b, i) {
          var k = (i + 1) * 22;
          b.style.setProperty('--bx', (cx * -k).toFixed(1) + 'px'); b.style.setProperty('--by', (cy * -k).toFixed(1) + 'px');
        });
        raf = (Math.abs(tx - cx) > .001 || Math.abs(ty - cy) > .001) ? requestAnimationFrame(loop) : 0;
      }
    }

    /* ---------- 7. Magnetic buttons (very subtle) ---------- */
    if (finePointer.matches) {
      $$('.btn-main, .btn-soft, .resume-btn, .cc-btn').forEach(function (b) {
        b.addEventListener('pointermove', function (e) {
          if (reduce.matches) return;
          var r = b.getBoundingClientRect();
          b.style.translate = ((e.clientX - r.left - r.width / 2) * .12).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * .22).toFixed(1) + 'px';
        });
        b.addEventListener('pointerleave', function () { b.style.translate = ''; });
      });
    }

    /* ---------- 8. Navbar: sliding indicator + active section (index) ---------- */
    var navUl = $('.nav-links');
    if (navUl) {
      var links = $$('a', navUl);
      var ind = document.createElement('span'); ind.className = 'nav-indicator'; ind.setAttribute('aria-hidden', 'true');
      navUl.appendChild(ind);
      var activeLink = null;
      function place(a) {
        if (!a) { ind.classList.remove('on'); return; }
        var ur = navUl.getBoundingClientRect(), ar = a.getBoundingClientRect();
        ind.style.width = ar.width + 'px';
        ind.style.setProperty('--nx', (ar.left - ur.left) + 'px');
        ind.style.setProperty('--nw', 1);
        ind.classList.add('on');
      }
      function setActive(id) {
        activeLink = links.filter(function (a) { return a.getAttribute('href') === '#' + id; })[0] || null;
        links.forEach(function (a) {
          var on = a === activeLink;
          a.classList.toggle('active', on);
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
        place(activeLink);
      }
      links.forEach(function (a) {
        a.addEventListener('mouseenter', function () { place(a); });
        a.addEventListener('focus', function () { place(a); });
        a.addEventListener('mouseleave', function () { place(activeLink); });
        a.addEventListener('blur', function () { place(activeLink); });
      });
      window.addEventListener('resize', function () { place(activeLink); });
      var secs = $$('section[id]').filter(function (s) { return links.some(function (a) { return a.getAttribute('href') === '#' + s.id; }); });
      if ('IntersectionObserver' in window) {
        var so = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) setActive(e.target.id); });
        }, { rootMargin: '-45% 0px -50% 0px' });
        secs.forEach(function (s) { so.observe(s); });
      }
      window.addEventListener('scroll', function () { if (window.scrollY < 200) setActive(''); }, { passive: true });
    }

    /* ---------- 9. Page transition curtain ---------- */
    var curtain = document.createElement('div');
    curtain.className = 'page-curtain'; curtain.setAttribute('aria-hidden', 'true');
    curtain.dataset.label = document.body.dataset.curtain || '';
    document.body.appendChild(curtain);
    if (root.classList.contains('pt-in')) setTimeout(function () { root.classList.remove('pt-in'); }, 1100);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-transition]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || reduce.matches) return;
      e.preventDefault();
      curtain.dataset.label = a.dataset.transition || '';
      root.classList.add('is-leaving');
      try { sessionStorage.setItem('pt', '1'); } catch (_) {}
      setTimeout(function () { window.location.href = a.href; }, 520);
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) root.classList.remove('is-leaving'); });

    window.__motionReady = true;
  } catch (err) {
    document.documentElement.classList.remove('js');
    if (window.console) console.warn('motion.js disabled:', err);
  }
})();
