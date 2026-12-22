/* weekends.js — My Weekends travel journal behaviour
   (theme sync, animated horizontal timeline, lightbox wiring, video handling,
   automatic pick-up of uploaded photos for the placeholder destinations). */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var behavior = function () { return reduce.matches ? 'auto' : 'smooth'; };

  /* ---------- Theme (shared with the portfolio) ---------- */
  var body = document.body;
  var saved = 'light';
  try { saved = localStorage.getItem('theme') || 'light'; } catch (e) {}
  body.classList.remove('light-mode', 'dark-mode');
  body.classList.add(saved + '-mode');
  $('#themeToggle').addEventListener('click', function () {
    var isDark = body.classList.contains('dark-mode');
    body.classList.toggle('dark-mode', !isDark);
    body.classList.toggle('light-mode', isDark);
    try { localStorage.setItem('theme', isDark ? 'light' : 'dark'); } catch (e) {}
  });

  /* ---------- Header / back-to-top ---------- */
  var hdr = $('#siteHeader'), backTop = $('#backTop');
  window.addEventListener('scroll', function () {
    hdr.classList.toggle('scrolled', window.scrollY > 40);
    backTop.classList.toggle('show', window.scrollY > 300);
  }, { passive: true });
  backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: behavior() }); });

  /* ---------- Hero counters ---------- */
  $$('.ths-val[data-target]').forEach(function (el) {
    var target = parseInt(el.dataset.target, 10), t0 = null;
    if (reduce.matches) { el.textContent = target; return; }
    setTimeout(function () {
      requestAnimationFrame(function step(now) {
        if (t0 === null) t0 = now;
        var p = Math.min((now - t0) / 1300, 1);
        el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target);
        if (p < 1) requestAnimationFrame(step);
      });
    }, 700);
  });

  /* ---------- Timeline ---------- */
  var nav = $('#timelineNav'), scroller = $('#tnScroll'), inner = $('#tnInner');
  var items = $$('.tn-item', inner);
  var sections = items.map(function (a) { return document.getElementById(a.dataset.target); });
  var marker = $('.tn-marker', inner), rail = $('.tn-rail', inner);
  var current = -1;

  function dotX(i) { return items[i].offsetLeft + items[i].offsetWidth / 2; }
  function layout() {
    document.documentElement.style.setProperty('--tl-h', nav.offsetHeight + 'px');
    var l = dotX(0), w = dotX(items.length - 1) - l;
    rail.style.setProperty('--rail-l', l + 'px'); rail.style.setProperty('--rail-w', w + 'px');
    if (current >= 0) paint(current, false);
  }
  function paint(i, center) {
    var l = dotX(0), w = (dotX(items.length - 1) - l) || 1;
    marker.style.setProperty('--mx', dotX(i) + 'px'); marker.classList.add('on');
    inner.style.setProperty('--prog', ((dotX(i) - l) / w).toFixed(4));
    rail.style.setProperty('--prog', ((dotX(i) - l) / w).toFixed(4));
    if (center) {
      var left = dotX(i) - scroller.clientWidth / 2;
      scroller.scrollTo({ left: left, behavior: behavior() });
    }
    updateArrows();
  }
  function setActive(i) {
    if (i === current || i < 0) return;
    current = i;
    items.forEach(function (a, k) {
      a.classList.toggle('active', k === i);
      a.classList.toggle('is-past', k < i);
      if (k === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    paint(i, true);
    queueAmbient(i);
  }

  /* Click-to-scroll (works as plain #hash links without JS, too) */
  function goTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: behavior(), block: 'start' });
    try { history.replaceState(null, '', '#' + id); } catch (e) {}
  }
  var dragMoved = false;
  items.forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (dragMoved) return;
      goTo(a.dataset.target);
    });
  });
  $$('[data-goto]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); goTo(a.dataset.goto); });
  });
  // Left/Right arrow keys move between timeline stops
  inner.addEventListener('keydown', function (e) {
    var k = items.indexOf(document.activeElement);
    if (k < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    e.preventDefault();
    var n = Math.max(0, Math.min(items.length - 1, k + (e.key === 'ArrowRight' ? 1 : -1)));
    items[n].focus();
    items[n].scrollIntoView({ behavior: behavior(), inline: 'center', block: 'nearest' });
  });

  /* Arrow buttons + drag-to-scroll (mouse only; touch scrolls natively) */
  var prev = $('.tn-prev'), next = $('.tn-next');
  function updateArrows() {
    var max = scroller.scrollWidth - scroller.clientWidth;
    prev.disabled = scroller.scrollLeft < 4; next.disabled = scroller.scrollLeft > max - 4;
  }
  prev.addEventListener('click', function () { scroller.scrollBy({ left: -scroller.clientWidth * .7, behavior: behavior() }); });
  next.addEventListener('click', function () { scroller.scrollBy({ left: scroller.clientWidth * .7, behavior: behavior() }); });
  scroller.addEventListener('scroll', updateArrows, { passive: true });
  var down = false, startX = 0, startL = 0;
  scroller.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse') return;
    down = true; dragMoved = false; startX = e.clientX; startL = scroller.scrollLeft;
  });
  window.addEventListener('pointermove', function (e) {
    if (!down) return;
    var dx = e.clientX - startX;
    if (Math.abs(dx) > 5) { dragMoved = true; scroller.classList.add('dragging'); }
    if (dragMoved) scroller.scrollLeft = startL - dx;
  });
  window.addEventListener('pointerup', function () {
    if (!down) return; down = false; scroller.classList.remove('dragging');
    setTimeout(function () { dragMoved = false; }, 0);
  });

  /* Which trip is on screen? A thin band just under the sticky timeline. */
  var spy;
  function observe() {
    if (spy) spy.disconnect();
    var top = 64 + nav.offsetHeight + 24, vh = window.innerHeight;
    spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(sections.indexOf(e.target)); });
    }, { rootMargin: '-' + top + 'px 0px -' + Math.max(vh - top - 90, 0) + 'px 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }
  window.addEventListener('scroll', function () {
    if (window.scrollY < 120) setActive(0);
    else if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) setActive(sections.length - 1);
  }, { passive: true });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { layout(); observe(); }, 120); });

  /* ---------- Cinematic ambient backdrop ---------- */
  var ambient = document.createElement('div');
  ambient.className = 'ambient'; ambient.setAttribute('aria-hidden', 'true');
  var layers = [document.createElement('div'), document.createElement('div')];
  layers.forEach(function (l) { l.className = 'ambient-layer'; ambient.appendChild(l); });
  body.insertBefore(ambient, body.firstChild);
  var layerIdx = 0, ambientTimer;
  function queueAmbient(i) {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(function () {
      var cover = sections[i] && sections[i].dataset.cover;
      var cur = layers[layerIdx], nxt = layers[1 - layerIdx];
      if (!cover) { cur.classList.remove('on'); return; }
      var im = new Image();
      im.onload = function () {
        nxt.style.backgroundImage = 'url("' + cover + '")';
        nxt.classList.add('on'); cur.classList.remove('on'); layerIdx = 1 - layerIdx;
      };
      im.src = cover;
    }, 250);
  }

  /* ---------- Lightbox wiring ---------- */
  function lbItems(section) {
    return $$('.media-item[data-lb]', section).map(function (f) {
      var im = $('img', f), c = $('.media-caption', f);
      return { el: f, src: im.currentSrc || im.src, alt: im.alt, caption: c ? c.textContent.trim() : '' };
    });
  }
  function openFrom(fig) {
    var section = fig.closest('.trip-section'), list = lbItems(section);
    var i = list.map(function (x) { return x.el; }).indexOf(fig);
    if (window.Lightbox && i > -1) Lightbox.open(list, i, fig);
  }
  document.addEventListener('click', function (e) {
    var fig = e.target.closest && e.target.closest('.media-item[data-lb]');
    if (fig) openFrom(fig);
  });
  document.addEventListener('keydown', function (e) {
    var fig = e.target.closest && e.target.closest('.media-item[data-lb]');
    if (fig && (e.key === 'Enter' || e.key === ' ') && e.target === fig) { e.preventDefault(); openFrom(fig); }
  });

  /* ---------- Videos: one at a time, pause when off-screen ---------- */
  function wireVideo(v) {
    v.addEventListener('play', function () {
      $$('video').forEach(function (o) { if (o !== v) o.pause(); });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { en.forEach(function (x) { if (!x.isIntersecting && !v.paused) v.pause(); }); }, { threshold: 0 }).observe(v);
    }
  }
  $$('video').forEach(wireVideo);

  /* ---------- Upload-ready placeholders (trips-extra.json) ----------
     The five new destinations ship as placeholders. Fill in trips-extra.json
     (date, duration, text, photo / video file names) and they update here.
     Nothing is requested for files that are not listed, so there are no 404s. */
  function mkCaption(text) { var c = document.createElement('figcaption'); c.className = 'media-caption'; c.textContent = text; return c; }
  function fillPhoto(fig, file, caption, place) {
    var im = new Image(), cap = caption || '';
    im.alt = cap || 'Photo from ' + place; im.loading = 'lazy'; im.decoding = 'async'; im.src = file;
    im.setAttribute('data-parallax', '5');
    fig.className = fig.className.replace('is-placeholder', '').trim();
    fig.setAttribute('data-lb', ''); fig.setAttribute('tabindex', '0'); fig.setAttribute('role', 'button');
    fig.setAttribute('aria-label', 'Open photo: ' + (cap || place));
    fig.removeAttribute('data-placeholder'); fig.innerHTML = '';
    fig.appendChild(im); if (cap) fig.appendChild(mkCaption(cap));
  }
  function fillVideo(fig, v) {
    var el = document.createElement('video');
    el.src = v.file; el.controls = true; el.preload = 'none'; el.setAttribute('playsinline', '');
    if (v.poster) el.poster = v.poster;
    el.setAttribute('aria-label', v.caption || 'Trip video');
    fig.className = fig.className.replace('is-placeholder', '').trim();
    fig.removeAttribute('data-placeholder'); fig.innerHTML = ''; fig.appendChild(el);
    if (v.caption) fig.appendChild(mkCaption(v.caption)); wireVideo(el);
  }
  function applyExtra(data) {
    $$('.media-grid[data-slug]').forEach(function (grid) {
      var d = data[grid.dataset.slug]; if (!d) return;
      var section = grid.closest('.trip-section'), place = $('.trip-title', section).textContent.trim();
      var chips = $$('.tm-chip', section.querySelector('.trip-meta'));
      var navItem = items[sections.indexOf(section)];
      if (d.date) {
        $('.trip-month', section).textContent = d.date;
        chips.forEach(function (c) { if (c.querySelector('.fa-calendar-alt')) { c.classList.remove('is-tbd'); c.lastChild.textContent = ' ' + d.date; } });
        if (navItem) { navItem.classList.remove('is-tbd'); $('.tn-month', navItem).textContent = d.date; }
      }
      if (d.duration) chips.forEach(function (c) { if (c.querySelector('.fa-clock')) { c.classList.remove('is-tbd'); c.lastChild.textContent = ' ' + d.duration; } });
      if (d.description) { var p = $('.trip-desc', section); p.textContent = d.description; p.classList.remove('is-placeholder'); }
      var photos = (d.photos || []).filter(function (x) { return x && x.file; });
      var slots = $$('[data-placeholder="photo"]', grid);
      photos.forEach(function (ph, i) {
        var fig = slots[i];
        if (!fig) { fig = document.createElement('figure'); fig.className = 'media-item reveal-mask visible'; grid.insertBefore(fig, $('[data-placeholder="video"]', grid) || null); }
        fillPhoto(fig, ph.file, ph.caption, place);
      });
      if (d.video && d.video.file) { var vs = $('[data-placeholder="video"]', grid); if (vs) fillVideo(vs, d.video); }
      layout();
    });
  }
  if (window.fetch) {
    fetch('trips-extra.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(applyExtra).catch(function () {});
  }

  /* ---------- Init ---------- */
  layout();
  observe();
  var hash = location.hash && document.getElementById(location.hash.slice(1));
  if (hash && sections.indexOf(hash) > -1) { setActive(sections.indexOf(hash)); setTimeout(function () { hash.scrollIntoView({ block: 'start' }); }, 60); }
  else setActive(0);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.addEventListener('load', layout);
})();
