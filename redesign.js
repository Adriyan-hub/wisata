/* ==========================================================================
   Wisata Kendal — lapisan animasi & interaksi (redesign)
   Vanilla JS saja. Tidak menyentuh logika booking / admin / cloud yang ada;
   hanya menambah: efek mengetik hero, reveal scroll, counter, parallax,
   navbar scroll, filter transition, feedback saat mengetik, total-pop,
   dan tombol kembali ke atas. Semua aman bila elemen tidak ditemukan.
   ========================================================================== */
(function () {
  'use strict';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- 1. Efek mengetik di headline hero ---------- */
  var typedEl = $('#hero-typed');
  var words = ['Curug Sewu', 'Pantai Cahaya', 'Kebun Teh Medini', 'Hutan Pinus Nglimut', 'Pulau Tiban'];
  if (typedEl && !reduceMotion) {
    var wi = 0, ci = words[0].length, deleting = true, started = false;
    function tick() {
      var word = words[wi];
      if (deleting) {
        ci -= 1;
        typedEl.textContent = word.slice(0, Math.max(ci, 0));
        if (ci <= 0) { deleting = false; wi = (wi + 1) % words.length; setTimeout(tick, 420); return; }
        setTimeout(tick, 34);
      } else {
        ci += 1;
        typedEl.textContent = words[wi].slice(0, ci);
        if (ci >= words[wi].length) { deleting = true; setTimeout(tick, 2100); return; }
        setTimeout(tick, 68);
      }
    }
    // mulai setelah jeda singkat agar headline awal sempat terbaca
    setTimeout(function () { if (!started) { started = true; tick(); } }, 2400);
  }

  /* ---------- 2. Reveal saat scroll (IntersectionObserver + stagger) ---------- */
  var revealTargets = $$('.reveal');
  // beri reveal juga pada kartu statis utama di tiap section
  $$('#pengertian .grid > div, #etika .grid > div, #ulasan form, #ulasan #reviews-list-container, #pemesanan .max-w-5xl > div').forEach(function (el, i) {
    if (!el.classList.contains('reveal')) { el.classList.add('reveal'); el.style.setProperty('--reveal-delay', (i % 3) * 90 + 'ms'); revealTargets.push(el); }
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- 3. Counter angka hero ---------- */
  var counters = $$('[data-count]');
  function animateCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var div = parseInt(el.getAttribute('data-div') || '1', 10);
    var dur = 1400, t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = Math.round(target * eased);
      el.textContent = div > 1 ? (val / div).toFixed(1).replace('.', ',') : val.toLocaleString('id-ID');
      if (p < 1) requestAnimationFrame(step);
    }
    if (reduceMotion) { el.textContent = div > 1 ? (target / div).toFixed(1).replace('.', ',') : target.toLocaleString('id-ID'); return; }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { animateCount(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { cio.observe(el); });
  } else { counters.forEach(animateCount); }

  /* ---------- 4. Parallax ringan hero (mouse + scroll) ---------- */
  var stack = $('#hero-photo-stack');
  var mainImg = $('.hero-img-main');
  if (stack && !reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    var raf = null;
    stack.addEventListener('mousemove', function (ev) {
      var r = stack.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width - 0.5;
      var y = (ev.clientY - r.top) / r.height - 0.5;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        stack.style.transform = 'perspective(900px) rotateY(' + (x * 3) + 'deg) rotateX(' + (-y * 3) + 'deg)';
        if (mainImg) mainImg.style.transform = 'scale(1.06) translate(' + (x * -8) + 'px,' + (y * -6) + 'px)';
      });
    });
    stack.addEventListener('mouseleave', function () {
      stack.style.transform = ''; if (mainImg) mainImg.style.transform = '';
    });
  }

  /* ---------- 5. Navbar berubah saat scroll + link aktif ---------- */
  var header = $('#site-header');
  var backTop = document.createElement('button');
  backTop.id = 'back-to-top'; backTop.type = 'button'; backTop.setAttribute('aria-label', 'Kembali ke atas');
  backTop.innerHTML = '&uarr;';
  backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
  document.body.appendChild(backTop);

  var navLinks = $$('#site-header nav a[href^="#"]');
  var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);
  function onScroll() {
    var y = window.scrollY || 0;
    if (header) header.classList.toggle('scrolled', y > 24);
    backTop.classList.toggle('show', y > 700);
    var current = null;
    sections.forEach(function (sec) { if (sec.getBoundingClientRect().top <= 120) current = '#' + sec.id; });
    navLinks.forEach(function (a) { a.classList.toggle('active-link', a.getAttribute('href') === current); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 6. Feedback saat mengetik (search / nama / chat AI) ---------- */
  $$('[data-typing-field]').forEach(function (input) {
    var wrap = input.closest('div');
    input.addEventListener('input', function () {
      if (wrap) { wrap.classList.add('field-typing'); clearTimeout(input._typingTimer); input._typingTimer = setTimeout(function () { wrap.classList.remove('field-typing'); }, 900); }
      if (input.id === 'dest-search-input') {
        var grid = $('#destinations-grid');
        if (grid) { grid.classList.add('switching'); setTimeout(function () { grid.classList.remove('switching'); }, 260); }
      }
    });
    input.addEventListener('blur', function () { if (wrap) wrap.classList.remove('field-typing'); });
  });

  /* ---------- 7. Transisi halus saat filter / grid berubah ---------- */
  var grid = $('#destinations-grid');
  if (grid && 'MutationObserver' in window) {
    var mo = new MutationObserver(function () {
      $$('.dest-card', grid).forEach(function (card, i) {
        if (!card.style.animationDelay) card.style.animationDelay = (i * 70) + 'ms';
      });
    });
    mo.observe(grid, { childList: true });
  }

  /* ---------- 8. Total bayar berdenyut saat berubah ---------- */
  var totalEl = $('#sum-total-bayar');
  if (totalEl && 'MutationObserver' in window && !reduceMotion) {
    var tmo = new MutationObserver(function () {
      totalEl.classList.remove('total-pop'); void totalEl.offsetWidth; totalEl.classList.add('total-pop');
    });
    tmo.observe(totalEl, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- 9. Chip kuota hero mengikuti tanggal booking ---------- */
  var liveText = $('#hero-live-text');
  var dateInput = $('#book-tanggal');
  function refreshLiveChip() {
    if (!liveText) return;
    var d = dateInput && dateInput.value ? new Date(dateInput.value + 'T00:00:00') : null;
    if (d && !isNaN(d)) {
      var label = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
      liveText.textContent = 'Kuota ' + label + ' masih tersedia';
    }
  }
  if (dateInput) dateInput.addEventListener('change', refreshLiveChip);
  setTimeout(refreshLiveChip, 800);
})();
