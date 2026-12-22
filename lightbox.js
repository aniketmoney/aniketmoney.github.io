/* lightbox.js — accessible image viewer shared by both pages.
   Usage: Lightbox.open([{src, alt, caption}], startIndex, triggerElement) */
(function () {
  'use strict';
  var el, img, cap, count, btnPrev, btnNext, btnClose, items = [], idx = 0, trigger = null, sx = 0;

  function build() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'lb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Image viewer');
    el.innerHTML =
      '<div class="lb-count" aria-live="polite"></div>' +
      '<button class="lb-btn lb-close" aria-label="Close viewer"><i class="fas fa-times"></i></button>' +
      '<button class="lb-btn lb-prev" aria-label="Previous photo"><i class="fas fa-chevron-left"></i></button>' +
      '<div class="lb-stage"><img class="lb-img" alt=""/></div>' +
      '<button class="lb-btn lb-next" aria-label="Next photo"><i class="fas fa-chevron-right"></i></button>' +
      '<div class="lb-cap"></div>';
    document.body.appendChild(el);
    img = el.querySelector('.lb-img'); cap = el.querySelector('.lb-cap'); count = el.querySelector('.lb-count');
    btnPrev = el.querySelector('.lb-prev'); btnNext = el.querySelector('.lb-next'); btnClose = el.querySelector('.lb-close');
    btnClose.addEventListener('click', close);
    btnPrev.addEventListener('click', function () { go(-1); });
    btnNext.addEventListener('click', function () { go(1); });
    el.addEventListener('click', function (e) { if (e.target === el || e.target.classList.contains('lb-stage')) close(); });
    el.addEventListener('touchstart', function (e) { sx = e.changedTouches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    document.addEventListener('keydown', onKey);
  }

  function show(dir) {
    var it = items[idx];
    img.classList.remove('in', 'swap-next', 'swap-prev');
    void img.offsetWidth;                       // restart the animation
    img.src = it.src; img.alt = it.alt || '';
    img.classList.add(dir > 0 ? 'swap-next' : dir < 0 ? 'swap-prev' : 'in');
    cap.textContent = it.caption || '';
    count.textContent = (idx + 1) + ' / ' + items.length;
    el.dataset.single = items.length < 2 ? 'true' : 'false';
    // warm the neighbours
    [1, -1].forEach(function (d) { var n = items[(idx + d + items.length) % items.length]; if (n) { var p = new Image(); p.src = n.src; } });
  }
  function go(d) { if (items.length < 2) return; idx = (idx + d + items.length) % items.length; show(d); }
  function open(list, start, from) {
    build(); items = list; idx = start || 0; trigger = from || document.activeElement;
    document.body.classList.add('lb-open'); el.classList.add('open'); show(0); btnClose.focus();
  }
  function close() {
    if (!el || !el.classList.contains('open')) return;
    el.classList.remove('open'); document.body.classList.remove('lb-open');
    if (trigger && trigger.focus) trigger.focus();
  }
  function onKey(e) {
    if (!el || !el.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') {                 // keep focus inside the dialog
      var f = [btnClose, btnPrev, btnNext].filter(function (b) { return b.offsetParent !== null; });
      var i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }
  window.Lightbox = { open: open, close: close };
})();
