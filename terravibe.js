/* ==========================================================================
   TerraVibe — logika utama (vanilla JS, tanpa build step)
   - Data destinasi dipertahankan dari portal lama; Firebase dipertahankan
     sebagai sinkronisasi opsional dengan fallback data lokal.
   - State komunitas & dashboard tersimpan di localStorage perangkat.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- util ---------- */
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function formatRupiah(n) { return 'Rp ' + (Math.round(n) || 0).toLocaleString('id-ID'); }
  function isWeekendDate(ds) { if (!ds) return false; var d = new Date(ds + 'T00:00:00'); var day = d.getDay(); return day === 0 || day === 6; }
  function todayISO() { return new Date().toISOString().split('T')[0]; }
  function tomorrowISO() { var t = new Date(); t.setDate(t.getDate() + 1); return t.toISOString().split('T')[0]; }
  function refreshIcons() { if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e) {} } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function readStore(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }

  /* ---------- konstanta & state ---------- */
  var DEFAULT_PUBLIC_FIREBASE_URL = 'https://adriyan-hub-default-rtdb.firebaseio.com';
  var OFFICIAL_WA_DISPLAY = '0895411366802';
  var OFFICIAL_WA_INTL = '62895411366802';
  var DATA = (window.TERRAVIBE_DATA || {});
  var defaultDestinationsData = DATA.destinations || {};
  var destinationsData = {};
  var globalBookings = [];
  var globalReviews = [];
  var myLocalBookingCodes = [];
  var currentActiveFilter = 'semua';
  var isAdminLoggedIn = false;
  var appliedPromoType = '', appliedPromoValue = 0, appliedPromoName = '';
  var currentGeneratedTicket = null;
  var heroSearchState = { loc: 'semua', cat: 'semua', price: 'semua', date: '' };
  var forumCat = 'Semua';
  var dashTab = 'overview';
  var arModelId = 'waterfall';
  var arAutoRotate = true;
  var mapSelectedId = null;

  /* ---------- toast & modal ---------- */
  var toastTimer = null;
  function showToast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 3400);
  }
  window.showToast = showToast;
  function openModal(id) { var m = document.getElementById(id); if (!m) return; m.classList.remove('hidden'); m.classList.add('flex'); document.body.style.overflow = 'hidden'; refreshIcons(); }
  function closeModal(id) { var m = document.getElementById(id); if (!m) return; m.classList.add('hidden'); m.classList.remove('flex'); document.body.style.overflow = ''; }
  window.closeModal = closeModal;
  $$('.fixed.inset-0').forEach(function (m) { m.addEventListener('click', function (e) { if (e.target === m) closeModal(m.id); }); });

  /* ---------- cuaca simulasi (label jelas, bukan live API) ---------- */
  function simWeather(dest) {
    if (!dest) return { temp: 26, cond: 'Cerah Berawan' };
    var base = dest.weatherBase || { temp: 26, cond: 'Cerah Berawan' };
    var day = new Date().getDate();
    var seed = 0; for (var i = 0; i < dest.name.length; i++) seed += dest.name.charCodeAt(i);
    var off = ((seed + day) % 5) - 2;
    var conds = [base.cond, base.cond, 'Cerah', 'Berawan', 'Hujan Ringan'];
    return { temp: base.temp + off, cond: conds[(seed + day) % conds.length] };
  }

  /* ---------- Firebase (opsional, timeout 4 dtk, fallback lokal) ---------- */
  function fetchWithTimeout(url, opts, ms) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, ms || 4000);
    var o = opts || {}; o.signal = ctrl.signal;
    return fetch(url, o).finally(function () { clearTimeout(t); });
  }
  function getCloudConfig() {
    try {
      var fbUrl = localStorage.getItem('kendal_fb_db_url') || DEFAULT_PUBLIC_FIREBASE_URL;
      if (fbUrl && fbUrl.endsWith('/')) fbUrl = fbUrl.slice(0, -1);
      return { fbUrl: fbUrl, owner: localStorage.getItem('kendal_gh_owner') || 'Adriyan-hub', repo: localStorage.getItem('kendal_gh_repo') || 'wisata', token: localStorage.getItem('kendal_gh_token') || '' };
    } catch (e) { return { fbUrl: DEFAULT_PUBLIC_FIREBASE_URL, owner: 'Adriyan-hub', repo: 'wisata', token: '' }; }
  }
  function updateCloudStatusBadge() {
    var el = $('#cloud-sync-indicator'); if (!el) return;
    el.textContent = 'Kuota Publik Aktif — TerraVibe Kendal';
  }
  function saveLocalDestinations() { store('kendal_wisata_destinations_v19', destinationsData); }
  function saveLocalBookingsCache() {
    store('kendal_wisata_bookings_v1', globalBookings);
    store('kendal_my_booking_codes_v1', myLocalBookingCodes);
  }
  async function loadDestinationsData() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('kendal_wisata_destinations_v19') || 'null'); } catch (e) {}
    destinationsData = Object.assign({}, defaultDestinationsData, saved || {});
    var cfg = getCloudConfig();
    if (cfg.fbUrl) {
      try {
        var res = await fetchWithTimeout(cfg.fbUrl + '/destinations.json?t=' + Date.now(), {}, 4000);
        if (res.ok) { var cloud = await res.json(); if (cloud && typeof cloud === 'object') { destinationsData = Object.assign({}, destinationsData, cloud); saveLocalDestinations(); } }
      } catch (e) { /* offline / diblokir proxy: pakai data lokal */ }
    }
  }
  async function syncGlobalBookingsFromCloud(showNotif) {
    var cfg = getCloudConfig();
    var localBookings = readStore('kendal_wisata_bookings_v1', []);
    var localReviews = readStore('kendal_wisata_reviews_v1', []);
    myLocalBookingCodes = readStore('kendal_my_booking_codes_v1', []);
    globalBookings = localBookings.slice();
    globalReviews = localReviews.slice();
    if (globalReviews.length === 0) globalReviews = (DATA.defaultReviews || []).slice();
    if (cfg.fbUrl) {
      try {
        var rb = await fetchWithTimeout(cfg.fbUrl + '/bookings.json?t=' + Date.now(), {}, 4000);
        if (rb.ok) { var cb = await rb.json(); if (Array.isArray(cb) && cb.length) globalBookings = cb; }
        var rr = await fetchWithTimeout(cfg.fbUrl + '/reviews.json?t=' + Date.now(), {}, 4000);
        if (rr.ok) { var cr = await rr.json(); if (Array.isArray(cr) && cr.length) globalReviews = cr; }
      } catch (e) {}
    }
    saveLocalBookingsCache();
    if (showNotif) showToast('Data kuota & tiket publik diperbarui.');
  }
  async function pushNewBookingToPublicCloud(rec) {
    var cfg = getCloudConfig(); if (!cfg.fbUrl) return;
    try { await fetchWithTimeout(cfg.fbUrl + '/bookings.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(globalBookings) }, 4000); } catch (e) {}
  }
  async function publishAllPublicData() {
    var cfg = getCloudConfig(); var ok = false;
    if (cfg.fbUrl) {
      try { var r = await fetchWithTimeout(cfg.fbUrl + '/destinations.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(destinationsData) }, 5000); if (r.ok) ok = true; } catch (e) {}
    }
    showToast(ok ? 'Berhasil dipublikasikan ke Cloud untuk seluruh pengunjung.' : 'Tidak bisa terhubung ke Cloud — perubahan tersimpan lokal dulu.');
  }
  window.publishAllPublicData = publishAllPublicData;

  /* ---------- kuota ---------- */
  function getSoldTicketsForDate(destId, dateStr) {
    if (!dateStr) return 0;
    return globalBookings.reduce(function (n, b) { return (b.destId === destId && b.tanggal === dateStr) ? n + (b.totalVisitors || 0) : n; }, 0);
  }
  function getRemainingQuota(destId, dateStr) {
    var d = destinationsData[destId]; if (!d) return { total: 0, booked: 0, remaining: 0 };
    var total = d.dailyQuota || 0;
    var booked = getSoldTicketsForDate(destId, dateStr);
    return { total: total, booked: booked, remaining: Math.max(0, total - booked) };
  }
  function photoOf(d, id) {
    var saved = readStore('kendal_wisata_photos_v19', {});
    return saved[id] || d.customPhoto || 'curug-sewu.jpg';
  }
  function quotaFor(dateStr) {
    var el = document.getElementById('book-destinasi'); var id = el ? el.value : 'curugsewu';
    return getRemainingQuota(id, dateStr || ($('#book-tanggal') ? $('#book-tanggal').value : ''));
  }

  /* ---------- Eco points & profil ---------- */
  function getPoints() { return readStore('terravibe_points_v1', 0); }
  function addPoints(n, why) { var p = getPoints() + n; store('terravibe_points_v1', p); if (why) showToast('+' + n + ' Poin Eco — ' + why); renderDashboard(); return p; }
  function getProfile() { return readStore('terravibe_settings_v1', { name: '', notifPromo: true, notifTrip: true, notifForum: false }); }
  function myPostIds() { return readStore('terravibe_my_posts_v1', []); }
  function markMyPost(id) { var l = myPostIds(); if (l.indexOf(id) < 0) { l.push(id); store('terravibe_my_posts_v1', l); } }
  function getSaved() { return readStore('terravibe_saved_v1', []); }
  function getArAssets() { return readStore('terravibe_ar_v1', []); }
  function toggleSave(id) {
    var s = getSaved(); var i = s.indexOf(id);
    if (i >= 0) { s.splice(i, 1); showToast('Dihapus dari wishlist.'); } else { s.push(id); showToast('Disimpan ke wishlist.'); }
    store('terravibe_saved_v1', s); renderDestinationsGrid(); renderDashboard();
  }
  window.toggleSave = toggleSave;

  /* ---------- render destinasi + filter ---------- */
  function filteredDestIds() {
    var q = ($('#dest-search-input') ? $('#dest-search-input').value : '').trim().toLowerCase();
    var sortMode = $('#dest-sort-select') ? $('#dest-sort-select').value : 'default';
    var dateStr = heroSearchState.date || ($('#book-tanggal') ? $('#book-tanggal').value : '');
    var ids = Object.keys(destinationsData).filter(function (id) {
      var d = destinationsData[id];
      if (currentActiveFilter !== 'semua' && d.filterCat !== currentActiveFilter) return false;
      if (heroSearchState.cat !== 'semua' && d.filterCat !== heroSearchState.cat) return false;
      if (heroSearchState.loc !== 'semua' && (d.shortLoc || '').indexOf(heroSearchState.loc) < 0 && (d.location || '').indexOf(heroSearchState.loc) < 0) return false;
      if (heroSearchState.price === 'murah' && d.priceWeekday >= 10000) return false;
      if (heroSearchState.price === 'sedang' && (d.priceWeekday < 10000 || d.priceWeekday > 15000)) return false;
      if (heroSearchState.price === 'premium' && d.priceWeekday <= 15000) return false;
      if (q && d.name.toLowerCase().indexOf(q) < 0 && (d.category || '').toLowerCase().indexOf(q) < 0 && (d.shortLoc || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    if (sortMode === 'termurah') ids.sort(function (a, b) { return destinationsData[a].priceWeekday - destinationsData[b].priceWeekday; });
    else if (sortMode === 'termahal') ids.sort(function (a, b) { return destinationsData[b].priceWeekday - destinationsData[a].priceWeekday; });
    else if (sortMode === 'kuota') ids.sort(function (a, b) { return getRemainingQuota(b, dateStr).remaining - getRemainingQuota(a, dateStr).remaining; });
    else if (sortMode === 'nama') ids.sort(function (a, b) { return destinationsData[a].name.localeCompare(destinationsData[b].name); });
    return ids;
  }
  function renderDestinationsGrid() {
    var grid = $('#destinations-grid'); if (!grid) return;
    var ids = filteredDestIds();
    var dateStr = heroSearchState.date || ($('#book-tanggal') ? $('#book-tanggal').value : '');
    var saved = getSaved();
    grid.innerHTML = ids.map(function (id, i) {
      var d = destinationsData[id];
      var q = getRemainingQuota(id, dateStr);
      var isSaved = saved.indexOf(id) >= 0;
      var w = simWeather(d);
      return '' +
      '<article class="dest-card" style="--d:' + (i % 3) * 90 + 'ms">' +
        '<div class="relative h-52 overflow-hidden">' +
          '<img src="' + esc(photoOf(d, id)) + '" alt="' + esc(d.name) + '" loading="lazy" class="dest-img w-full h-full object-cover" onerror="handleImageError(this)">' +
          '<div class="absolute inset-0 bg-gradient-to-t from-forest/70 via-transparent to-transparent"></div>' +
          '<span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-emerald-600/90 backdrop-blur text-white text-[11px] font-bold">' + esc(d.badgeLabel || d.category) + '</span>' +
          '<button type="button" onclick="toggleSave(\'' + id + '\')" aria-label="Simpan ke wishlist" class="wishlist-btn ' + (isSaved ? 'saved' : '') + ' absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur flex items-center justify-center text-forest shadow">' + (isSaved ? '♥' : '♡') + '</button>' +
          (isAdminLoggedIn ? '<button type="button" onclick="openEditDestination(\'' + id + '\')" class="absolute top-14 right-3 px-3 py-1.5 rounded-full bg-amber-400 text-forest text-[11px] font-extrabold shadow">Edit Data</button>' : '') +
          '<div class="absolute bottom-3 left-4 right-4 text-white">' +
            '<p class="text-[11px] font-bold text-emerald-200 flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i>' + esc(d.shortLoc) + '</p>' +
            '<h3 class="font-extrabold text-lg leading-tight mt-0.5">' + esc(d.name) + '</h3>' +
          '</div>' +
        '</div>' +
        '<div class="p-5">' +
          '<div class="flex items-center justify-between text-xs font-bold"><span class="px-2.5 py-1 rounded-full ' + (q.remaining === 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800') + '">Sisa ' + q.remaining + ' / ' + q.total + ' Tiket</span><span class="text-slate-500 flex items-center gap-1"><i data-lucide="cloud-sun" class="w-3.5 h-3.5"></i>' + w.temp + '°C • ' + esc(w.cond) + '</span></div>' +
          '<p class="text-sm text-slate-600 leading-relaxed mt-3" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">' + esc(d.desc) + '</p>' +
          '<div class="flex items-end justify-between mt-4 text-sm"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Jam Operasional</p><p class="font-bold text-forest">' + esc(d.shortHours) + '</p></div><div class="text-right"><p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Tiket Masuk Mulai</p><p class="font-extrabold text-emerald-700">' + formatRupiah(d.priceWeekday) + ' <span class="text-slate-400 font-semibold text-xs">/ ' + formatRupiah(d.priceWeekend) + ' weekend</span></p></div></div>' +
          '<div class="flex gap-2 mt-5">' +
            '<button type="button" onclick="openDetail(\'' + id + '\')" class="dest-cta flex-1 py-3 rounded-2xl bg-sand border border-[#E3DDCE] text-forest text-xs font-extrabold tracking-wide">DETAIL &amp; MAPS</button>' +
            '<button type="button" onclick="bookDestination(\'' + id + '\')" class="dest-cta flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold tracking-wide shadow-lg shadow-emerald-600/25">PESAN TIKET</button>' +
          '</div>' +
          (isAdminLoggedIn ? '<button type="button" onclick="openPhotoModal(\'' + id + '\')" class="w-full mt-2 py-2.5 rounded-2xl bg-white border border-[#E3DDCE] text-forest text-xs font-bold">Ganti Foto</button>' : '') +
        '</div>' +
      '</article>';
    }).join('');
    var label = $('#dest-count-label');
    if (label) label.textContent = ids.length + ' destinasi ditemukan' + (heroSearchState.date ? ' • tanggal ' + heroSearchState.date : '');
    var empty = $('#dest-empty'); if (empty) empty.classList.toggle('hidden', ids.length > 0);
    refreshIcons();
  }
  window.renderDestinationsGrid = renderDestinationsGrid;
  function setFilter(f) {
    currentActiveFilter = f;
    $$('#dest-filter-chips .chip').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-filter') === f); });
    renderDestinationsGrid();
  }
  window.setFilter = setFilter;
  function applyHeroSearch(e) {
    if (e) e.preventDefault();
    heroSearchState.loc = $('#hero-loc').value;
    heroSearchState.cat = $('#hero-cat').value;
    heroSearchState.price = $('#hero-price').value;
    heroSearchState.date = $('#hero-date').value;
    if (heroSearchState.date) { var bd = $('#book-tanggal'); if (bd) { bd.value = heroSearchState.date; updateBookingSummary(); } }
    renderDestinationsGrid();
    var ids = filteredDestIds();
    var msg = $('#hero-search-result');
    if (msg) { msg.classList.remove('hidden'); msg.textContent = ids.length + ' destinasi cocok dengan filtermu — gulir ke bawah untuk melihat hasilnya.'; }
    document.getElementById('destinasi').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  window.applyHeroSearch = applyHeroSearch;
  function populateSelects() {
    var bookSel = $('#book-destinasi'), revSel = $('#rev-destinasi'), storySel = $('#story-dest');
    var opts = Object.keys(destinationsData).map(function (id) {
      var d = destinationsData[id];
      return '<option value="' + id + '">' + esc(d.name) + ' — ' + formatRupiah(d.priceWeekday) + ' [Sisa ' + getRemainingQuota(id, $('#book-tanggal') ? $('#book-tanggal').value : '').remaining + '/' + (d.dailyQuota || 0) + ']</option>';
    }).join('');
    if (bookSel) bookSel.innerHTML = opts;
    if (revSel) revSel.innerHTML = Object.keys(destinationsData).map(function (id) { return '<option value="' + id + '">' + esc(destinationsData[id].name) + '</option>'; }).join('');
    if (storySel) storySel.innerHTML = Object.keys(destinationsData).map(function (id) { return '<option value="' + id + '">' + esc(destinationsData[id].name) + '</option>'; }).join('');
    var marquee = $('#marquee-track');
    if (marquee) {
      var names = Object.keys(destinationsData).map(function (id) { return '<span>' + esc(destinationsData[id].name) + '</span><span class="text-glow">✦</span>'; }).join('');
      marquee.innerHTML = names + names;
    }
    var pinList = $('#map-pin-list');
    if (pinList) {
      pinList.innerHTML = Object.keys(destinationsData).map(function (id) {
        var d = destinationsData[id]; var w = simWeather(d);
        return '<button type="button" onclick="selectMapDest(\'' + id + '\')" data-pin="' + id + '" class="map-pin-btn w-full text-left bg-white border border-[#E3DDCE] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-[#16211C]">' +
          '<span><b class="block text-sm">' + esc(d.name) + '</b><span class="text-[11px] text-slate-500 font-semibold">' + esc(d.shortLoc) + ' • ' + d.elevation + ' mdpl</span></span>' +
          '<span class="text-[11px] font-extrabold text-emerald-700 whitespace-nowrap">' + w.temp + '°C</span></button>';
      }).join('');
    }
    var sum = $('#map-weather-summary');
    if (sum) {
      sum.textContent = Object.keys(destinationsData).slice(0, 3).map(function (id) { var d = destinationsData[id]; var w = simWeather(d); return d.name.split(' ').slice(-1)[0] + ' ' + w.temp + '°C'; }).join(' • ') + ' — cuaca simulasi per destinasi.';
    }
  }

  /* ---------- booking ---------- */
  function adjustQty(type, delta) {
    var destId = $('#book-destinasi') ? $('#book-destinasi').value : null;
    var dateStr = $('#book-tanggal') ? $('#book-tanggal').value : '';
    var quotaInfo = getRemainingQuota(destId, dateStr);
    var dewasaEl = $('#book-qty-dewasa'), anakEl = $('#book-qty-anak');
    if (!dewasaEl || !anakEl) return;
    var curD = parseInt(dewasaEl.value) || 0, curA = parseInt(anakEl.value) || 0;
    if (delta > 0 && (curD + curA) >= quotaInfo.remaining) { showToast('Maksimal sisa kuota tersedia hanya ' + quotaInfo.remaining + ' tiket.'); return; }
    if (type === 'dewasa') dewasaEl.value = Math.max(0, curD + delta); else anakEl.value = Math.max(0, curA + delta);
    updateBookingSummary();
  }
  window.adjustQty = adjustQty;
  function applyPromoCode() {
    var input = ($('#book-promo-input').value || '').trim().toUpperCase();
    var fb = $('#promo-feedback'); fb.classList.remove('hidden');
    if (input === 'KENDAL10') { appliedPromoType = 'percent'; appliedPromoValue = 10; appliedPromoName = 'KENDAL10 (10%)'; fb.textContent = 'Kupon KENDAL10 berhasil! Diskon 10%.'; fb.className = 'text-xs text-emerald-600 font-bold mt-1.5'; }
    else if (input === 'LIBURAN10K') { appliedPromoType = 'fixed'; appliedPromoValue = 10000; appliedPromoName = 'LIBURAN10K (Rp 10rb)'; fb.textContent = 'Kupon LIBURAN10K berhasil! Potongan Rp 10.000.'; fb.className = 'text-xs text-emerald-600 font-bold mt-1.5'; }
    else { appliedPromoType = ''; appliedPromoValue = 0; appliedPromoName = ''; fb.textContent = 'Kode promo tidak valid.'; fb.className = 'text-xs text-rose-600 font-bold mt-1.5'; }
    updateBookingSummary();
  }
  window.applyPromoCode = applyPromoCode;
  function usePromo(code) { var i = $('#book-promo-input'); if (i) i.value = code; applyPromoCode(); switchLoketTab('pesan'); document.getElementById('pemesanan').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }
  window.usePromo = usePromo;
  function calcBooking() {
    var destId = $('#book-destinasi').value; var d = destinationsData[destId];
    var dateStr = $('#book-tanggal').value;
    var qtyD = Math.max(0, parseInt($('#book-qty-dewasa').value) || 0);
    var qtyA = Math.max(0, parseInt($('#book-qty-anak').value) || 0);
    var totalVisitors = qtyD + qtyA;
    var weekend = isWeekendDate(dateStr);
    var base = weekend ? (d.priceWeekend || d.priceWeekday) : d.priceWeekday;
    var priceD = base, priceA = Math.round(base * 0.5);
    var subD = qtyD * priceD, subA = qtyA * priceA, totalTiket = subD + subA;
    var parkingFee = parseInt($('#book-parkir').value) || 0;
    var addonsFee = 0, addonsText = [];
    if ($('#addon-gazebo').checked) { addonsFee += 25000; addonsText.push('Sewa Gazebo'); }
    if ($('#addon-guide').checked) { addonsFee += 40000; addonsText.push('Tour Guide'); }
    if ($('#addon-dok').checked) { addonsFee += 30000; addonsText.push('Dokumentasi'); }
    if ($('#addon-asuransi').checked && totalVisitors > 0) { addonsFee += totalVisitors * 5000; addonsText.push('Asuransi'); }
    var gross = totalTiket + addonsFee + parkingFee;
    var rombDisc = totalVisitors >= 10 ? Math.round(totalTiket * 0.10) : 0;
    var promoDisc = 0;
    if (appliedPromoType === 'percent') promoDisc = Math.round(gross * appliedPromoValue / 100);
    else if (appliedPromoType === 'fixed') promoDisc = appliedPromoValue;
    var finalTotal = Math.max(0, gross - rombDisc - promoDisc);
    return { d: d, destId: destId, dateStr: dateStr, qtyD: qtyD, qtyA: qtyA, totalVisitors: totalVisitors, weekend: weekend, base: base, priceD: priceD, priceA: priceA, subD: subD, subA: subA, parkingFee: parkingFee, addonsFee: addonsFee, addonsText: addonsText, gross: gross, rombDisc: rombDisc, promoDisc: promoDisc, finalTotal: finalTotal };
  }
  function updateBookingSummary() {
    var c = null; try { c = calcBooking(); } catch (e) { return; }
    var quotaInfo = getRemainingQuota(c.destId, c.dateStr);
    var pct = quotaInfo.total > 0 ? Math.round(quotaInfo.remaining / quotaInfo.total * 100) : 0;
    var bar = $('#kuota-progress-bar');
    if (bar) { bar.style.width = pct + '%'; bar.className = 'h-full transition-all duration-500 rounded-full ' + (quotaInfo.remaining === 0 ? 'bg-rose-500' : pct <= 25 ? 'bg-amber-500' : 'bg-emerald-500'); }
    var qd = $('#kuota-text-detail'); if (qd) qd.textContent = quotaInfo.remaining === 0 ? 'HABIS (0 dari ' + quotaInfo.total + ' tiket tersisa)' : 'Tersisa ' + quotaInfo.remaining + ' dari ' + quotaInfo.total + ' tiket (' + quotaInfo.booked + ' terjual)';
    var qb = $('#kuota-harian-badge');
    if (qb) { qb.textContent = quotaInfo.remaining === 0 ? 'TIKET HABIS (SOLD OUT)' : 'Sisa: ' + quotaInfo.remaining + ' / ' + quotaInfo.total + ' Tiket'; qb.className = 'px-3 py-1.5 rounded-full text-xs font-bold ' + (quotaInfo.remaining === 0 ? 'bg-rose-100 text-rose-800' : pct <= 25 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'); }
    var btn = $('#book-submit-btn');
    if (btn) { btn.disabled = quotaInfo.remaining === 0; btn.style.opacity = quotaInfo.remaining === 0 ? '.55' : '1'; }
    $('#label-harga-dewasa').textContent = formatRupiah(c.priceD) + ' /org';
    $('#label-harga-anak').textContent = formatRupiah(c.priceA) + ' (Diskon 50%)';
    $('#sum-dest-name').textContent = c.d.name;
    var badge = $('#sum-day-badge'); badge.textContent = c.weekend ? 'Weekend / Libur' : 'Weekday';
    var sesi = $('#book-sesi') ? $('#book-sesi').value : 'Sesi Pagi';
    $('#sum-tanggal').textContent = (c.dateStr || '-') + ' (' + sesi.split(' ')[0] + ')';
    $('#sum-qty-dewasa').textContent = c.qtyD; $('#sum-sub-dewasa').textContent = formatRupiah(c.subD);
    $('#sum-qty-anak').textContent = c.qtyA; $('#sum-sub-anak').textContent = formatRupiah(c.subA);
    $('#sum-sub-addon').textContent = formatRupiah(c.addonsFee);
    $('#sum-sub-parkir').textContent = formatRupiah(c.parkingFee);
    var rr = $('#sum-rombongan-row'); if (c.rombDisc > 0) { rr.classList.remove('hidden'); $('#sum-rombongan-val').textContent = '- ' + formatRupiah(c.rombDisc); } else rr.classList.add('hidden');
    var pr = $('#sum-promo-row'); if (c.promoDisc > 0) { pr.classList.remove('hidden'); $('#sum-promo-val').textContent = '- ' + formatRupiah(c.promoDisc) + ' (' + appliedPromoName + ')'; } else pr.classList.add('hidden');
    var totalEl = $('#sum-total-bayar'); totalEl.textContent = formatRupiah(c.finalTotal);
    if (!reduceMotion) { totalEl.classList.remove('total-pop'); void totalEl.offsetWidth; totalEl.classList.add('total-pop'); }
    var w = simWeather(c.d); var sw = $('#sum-weather'); if (sw) sw.textContent = w.cond + ' (' + w.temp + '°C)';
    var live = $('#hero-live-text');
    if (live) { var dt = c.dateStr ? new Date(c.dateStr + 'T00:00:00') : null; live.textContent = dt && !isNaN(dt) ? 'Kuota ' + dt.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + ' masih tersedia' : 'Kuota hari ini masih tersedia'; }
  }
  window.updateBookingSummary = updateBookingSummary;
  function refreshGlobalDataAndSummary() { syncGlobalBookingsFromCloud(false).then(function () { populateSelects(); renderDestinationsGrid(); updateBookingSummary(); }); }
  window.refreshGlobalDataAndSummary = refreshGlobalDataAndSummary;
  function bookDestination(id) {
    var sel = $('#book-destinasi'); if (sel) { sel.value = id; }
    updateBookingSummary();
    document.getElementById('pemesanan').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    showToast('Memilih tiket untuk ' + (destinationsData[id] ? destinationsData[id].name : 'destinasi'));
  }
  window.bookDestination = bookDestination;
  async function submitTicketBooking(event) {
    event.preventDefault();
    var c = calcBooking();
    var nama = $('#book-nama').value.trim(), hp = $('#book-hp').value.trim();
    var tanggal = $('#book-tanggal').value, sesi = $('#book-sesi').value, metode = $('#book-metode').value;
    if (c.totalVisitors <= 0) { showToast('Minimal pilih 1 pengunjung.'); return; }
    await syncGlobalBookingsFromCloud(false);
    var quotaInfo = getRemainingQuota(c.destId, tanggal);
    if (quotaInfo.remaining <= 0) { showToast('Maaf, kuota tiket untuk tanggal ini baru saja habis.'); return; }
    if (c.totalVisitors > quotaInfo.remaining) { showToast('Sisa kuota publik hanya ' + quotaInfo.remaining + ' tiket. Kurangi jumlah pengunjung.'); return; }
    var bookingCode = 'KDL-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    var qtyText = [];
    if (c.qtyD > 0) qtyText.push(c.qtyD + ' Dewasa');
    if (c.qtyA > 0) qtyText.push(c.qtyA + ' Anak');
    var rec = { code: bookingCode, destId: c.destId, destName: c.d.name, nama: nama, hp: hp, tanggal: tanggal, sesi: sesi, totalVisitors: c.totalVisitors, qtyText: qtyText.join(', '), addonsText: c.addonsText.join(', ') || 'Tanpa Add-on', metode: metode, total: c.finalTotal, timestamp: Date.now(), createdAt: new Date().toLocaleString('id-ID') };
    globalBookings.unshift(rec);
    myLocalBookingCodes.unshift(bookingCode);
    saveLocalBookingsCache();
    addPoints(50, 'pemesanan tiket');
    renderDestinationsGrid(); updateBookingSummary(); renderDashboard(); updateTicketBadge();
    currentGeneratedTicket = rec;
    showEticketModal(rec);
    await pushNewBookingToPublicCloud(rec);
    showToast('E-Tiket terbit! Kirim konfirmasi ke WA 0895411366802.');
  }
  window.submitTicketBooking = submitTicketBooking;

  /* ---------- QR (asli via library, fallback pola) ---------- */
  function drawPseudoQR(canvas, codeStr) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d'); var size = canvas.width, modules = 21, cell = size / modules;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#0F2C24';
    function finder(r, c0) { ctx.fillRect(c0 * cell, r * cell, 7 * cell, 7 * cell); ctx.fillStyle = '#fff'; ctx.fillRect((c0 + 1) * cell, (r + 1) * cell, 5 * cell, 5 * cell); ctx.fillStyle = '#0F2C24'; ctx.fillRect((c0 + 2) * cell, (r + 2) * cell, 3 * cell, 3 * cell); }
    finder(0, 0); finder(0, modules - 7); finder(modules - 7, 0);
    var seed = 0; for (var i = 0; i < codeStr.length; i++) { seed = ((seed << 5) - seed) + codeStr.charCodeAt(i); seed |= 0; }
    for (var r = 0; r < modules; r++) for (var c0 = 0; c0 < modules; c0++) {
      if ((r < 8 && c0 < 8) || (r < 8 && c0 >= modules - 8) || (r >= modules - 8 && c0 < 8)) continue;
      if (Math.floor(Math.abs(Math.sin(seed + r * 31 + c0 * 17) * 10000)) % 2 === 0) ctx.fillRect(c0 * cell, r * cell, cell, cell);
    }
  }
  function drawQrInto(el, text, size) {
    if (!el) return false;
    el.innerHTML = '';
    if (window.QRCode) {
      try { new QRCode(el, { text: text, width: size || 150, height: size || 150, correctLevel: QRCode.CorrectLevel.M }); return true; } catch (e) {}
    }
    /* Fallback bila library QR tidak termuat: pola QR semu (tidak bisa dipindai). */
    var cv = document.createElement('canvas');
    cv.width = size || 150; cv.height = size || 150;
    el.appendChild(cv); drawPseudoQR(cv, text);
    return false;
  }
  function showEticketModal(ticket) {
    currentGeneratedTicket = ticket;
    $('#eticket-dest').textContent = ticket.destName;
    $('#eticket-code').textContent = ticket.code;
    $('#eticket-name').textContent = ticket.nama;
    $('#eticket-hp').textContent = ticket.hp;
    $('#eticket-date').textContent = ticket.tanggal;
    $('#eticket-sesi').textContent = ticket.sesi;
    $('#eticket-qty').textContent = ticket.qtyText;
    var ar = $('#eticket-addons-row');
    if (ticket.addonsText && ticket.addonsText !== 'Tanpa Add-on') { ar.classList.remove('hidden'); $('#eticket-addons-text').textContent = ticket.addonsText; } else ar.classList.add('hidden');
    $('#eticket-method').textContent = ticket.metode;
    $('#eticket-total').textContent = formatRupiah(ticket.total);
    $('#qr-code-text').textContent = ticket.code;
    var qrBox = $('#eticket-qr'), canvas = $('#eticket-qr-canvas');
    var ok = drawQrInto(qrBox, 'TERRAVIBE|' + ticket.code + '|' + ticket.destName + '|' + ticket.tanggal + '|' + ticket.total);
    if (ok) { qrBox.classList.remove('hidden'); canvas.classList.add('hidden'); }
    else { qrBox.classList.add('hidden'); canvas.classList.remove('hidden'); drawPseudoQR(canvas, ticket.code); }
    openModal('eticket-modal');
  }
  window.showEticketModal = showEticketModal;
  function updateTicketBadge() {
    var n = myLocalBookingCodes.length;
    var b = $('#ticket-badge-count'); if (b) b.textContent = n;
    var bm = $('#ticket-badge-count-m'); if (bm) bm.textContent = n;
  }
  function openMyTickets() {
    var list = $('#mytickets-list');
    var mine = globalBookings.filter(function (b) { return myLocalBookingCodes.indexOf(b.code) >= 0; });
    if (!mine.length) { list.innerHTML = '<p class="text-sm text-slate-500 font-semibold text-center py-6">Belum ada tiket di perangkat ini. Pesan tiket dulu lewat formulir pemesanan.</p>'; }
    else {
      list.innerHTML = mine.map(function (b) {
        return '<div class="bg-sand border border-[#E3DDCE] rounded-2xl p-4 flex items-center justify-between gap-3">' +
          '<div><p class="font-extrabold text-forest text-sm">' + esc(b.destName) + '</p><p class="text-xs text-slate-500 font-semibold mt-0.5">' + esc(b.code) + ' • ' + esc(b.tanggal) + ' • ' + esc(b.qtyText) + '</p><p class="text-xs font-extrabold text-emerald-700 mt-1">' + formatRupiah(b.total) + '</p></div>' +
          '<button type="button" onclick="showEticketByCode(\'' + esc(b.code) + '\')" class="btn shrink-0 px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-bold">Lihat E-Tiket</button></div>';
      }).join('');
    }
    openModal('mytickets-modal');
  }
  window.openMyTickets = openMyTickets;
  function showEticketByCode(code) {
    var t = globalBookings.find(function (b) { return b.code === code; });
    if (t) { closeModal('mytickets-modal'); showEticketModal(t); }
  }
  window.showEticketByCode = showEticketByCode;
  function checkTicket() {
    var v = ($('#check-input-val').value || '').trim();
    var box = $('#check-result-box'); box.classList.remove('hidden');
    if (!v) { box.innerHTML = '<p class="text-sm font-bold text-rose-600">Masukkan kode booking atau nomor HP dulu.</p>'; return; }
    var found = globalBookings.filter(function (b) { return b.code.toLowerCase() === v.toLowerCase() || (b.hp && b.hp.replace(/\D/g, '') === v.replace(/\D/g, '')); });
    if (!found.length) { box.innerHTML = '<div class="bg-rose-50 border border-rose-200 rounded-2xl p-4"><p class="font-extrabold text-rose-700 text-sm">Tiket tidak ditemukan.</p><p class="text-xs text-rose-600 mt-1">Periksa kembali kode booking (KDL-2026-xxxx) atau nomor HP pemesan.</p></div>'; return; }
    box.innerHTML = found.map(function (b) {
      var status = new Date(b.tanggal + 'T00:00:00') >= new Date(todayISO() + 'T00:00:00') ? 'AKTIF — Berlaku' : 'SELESAI — Sudah Lewat';
      return '<div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-4"><p class="font-extrabold text-emerald-800 text-sm">' + esc(b.code) + ' — ' + status + '</p><p class="text-xs text-slate-600 mt-1">' + esc(b.destName) + ' • ' + esc(b.tanggal) + ' • ' + esc(b.qtyText) + ' • ' + esc(b.nama) + '</p><p class="text-sm font-extrabold text-forest mt-2">Total: ' + formatRupiah(b.total) + '</p></div>';
    }).join('');
  }
  window.checkTicket = checkTicket;
  function switchLoketTab(tab) {
    ['pesan', 'cek', 'promo'].forEach(function (t) {
      var c = document.getElementById('loket-tab-content-' + t); if (c) c.classList.toggle('hidden', t !== tab);
      var b = document.getElementById('loket-tab-btn-' + t);
      if (b) { var active = t === tab; b.classList.toggle('active', active); b.classList.toggle('bg-forest', active); b.classList.toggle('text-white', active); b.classList.toggle('bg-white', !active); b.classList.toggle('text-slate-700', !active); }
    });
  }
  window.switchLoketTab = switchLoketTab;

  /* ---------- detail modal ---------- */
  function openDetail(id) {
    var d = destinationsData[id]; if (!d) return;
    var dateStr = $('#book-tanggal') ? $('#book-tanggal').value : '';
    var q = getRemainingQuota(id, dateStr);
    $('#modal-img').src = photoOf(d, id);
    $('#modal-badge').textContent = d.category || d.badgeLabel;
    $('#modal-title').textContent = d.name;
    $('#modal-location').textContent = d.location;
    $('#modal-hours').textContent = d.hours;
    $('#modal-quota-badge').textContent = q.remaining + ' / ' + q.total + ' Tiket';
    $('#modal-desc').textContent = d.desc;
    var mapsUrl = 'https://maps.google.com/maps?q=' + encodeURIComponent(d.mapQuery || d.name) + '&output=embed';
    $('#modal-maps-iframe').src = mapsUrl;
    $('#modal-maps-link').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.mapQuery || d.name);
    $('#modal-ticket').textContent = d.ticket;
    $('#modal-parking').textContent = d.parking;
    $('#modal-facilities').innerHTML = (d.facilities || []).map(function (f) { return '<span class="px-3 py-1.5 rounded-full bg-sand border border-[#E3DDCE] text-xs font-bold text-forest">' + esc(f) + '</span>'; }).join('');
    $('#modal-tips').textContent = d.tips;
    $('#modal-book-btn').onclick = function () { closeModal('detail-modal'); bookDestination(id); };
    $('#modal-ar-btn').onclick = function () { closeModal('detail-modal'); selectArModel(d.arModel || 'waterfall'); document.getElementById('ar').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); };
    openModal('detail-modal');
  }
  window.openDetail = openDetail;

  /* ---------- komunitas: stories ---------- */
  function getStories() {
    var local = readStore('terravibe_stories_v1', null);
    return local || (DATA.defaultStories || []).slice();
  }
  function renderStories() {
    var grid = $('#stories-grid'); if (!grid) return;
    var liked = readStore('terravibe_likes_v1', {});
    grid.innerHTML = getStories().map(function (s, i) {
      var d = destinationsData[s.destId] || {};
      var isLiked = !!liked[s.id];
      return '<article class="story-card reveal in bg-white border border-[#E3DDCE] rounded-[1.75rem] overflow-hidden shadow-sm">' +
        '<div class="h-52 overflow-hidden relative"><img src="' + esc(s.photo) + '" alt="' + esc(d.name || 'Destinasi') + '" loading="lazy" class="w-full h-full object-cover" onerror="handleImageError(this)">' +
        '<span class="absolute bottom-3 left-3 glass-dark text-white text-[11px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3"></i>' + esc(d.name || '') + '</span></div>' +
        '<div class="p-5"><div class="flex items-center gap-2.5"><span class="w-9 h-9 rounded-full bg-forest text-white flex items-center justify-center font-extrabold text-sm">' + esc((s.author || '?')[0].toUpperCase()) + '</span><div><p class="font-extrabold text-sm text-forest">' + esc(s.author) + '</p><p class="text-[11px] text-slate-400 font-semibold">' + esc(s.date || '') + ' • ' + esc(d.shortLoc || '') + '</p></div></div>' +
        '<p class="text-sm text-slate-600 leading-relaxed mt-3">“' + esc(s.caption) + '”</p>' +
        '<div class="flex items-center gap-2 mt-4">' +
          '<button type="button" onclick="toggleLike(\'' + s.id + '\')" class="like-btn ' + (isLiked ? 'liked' : '') + ' flex items-center gap-1.5 px-3 py-2 rounded-full bg-sand border border-[#E3DDCE] text-xs font-bold"><span>' + (isLiked ? '♥' : '♡') + '</span><span>' + (s.likes + (isLiked ? 1 : 0)) + ' Suka</span></button>' +
          '<button type="button" onclick="focusStoryComment(\'' + s.id + '\')" class="flex items-center gap-1.5 px-3 py-2 rounded-full bg-sand border border-[#E3DDCE] text-xs font-bold"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i>' + (s.comments ? s.comments.length : 0) + ' Komentar</button>' +
          '<button type="button" onclick="openDetail(\'' + s.destId + '\')" class="ml-auto text-xs font-extrabold text-emerald-700">Lihat Destinasi →</button>' +
        '</div>' +
        '<div class="mt-3 space-y-1.5">' + (s.comments || []).map(function (c) { return '<p class="text-xs bg-sand rounded-xl px-3 py-2"><b>' + esc(c.author) + ':</b> ' + esc(c.text) + '</p>'; }).join('') + '</div>' +
        '<div id="comment-box-' + s.id + '" class="hidden mt-3 flex gap-2"><input id="comment-input-' + s.id + '" placeholder="Tulis komentar…" class="tv-input flex-1 border border-[#E3DDCE] rounded-xl px-3 py-2 text-xs"><button type="button" onclick="addStoryComment(\'' + s.id + '\')" class="btn px-3.5 rounded-xl bg-forest text-white text-xs font-bold">Kirim</button></div>' +
        '</div></article>';
    }).join('');
    refreshIcons();
  }
  function toggleLike(id) {
    var liked = readStore('terravibe_likes_v1', {});
    liked[id] = !liked[id]; store('terravibe_likes_v1', liked); renderStories();
  }
  window.toggleLike = toggleLike;
  function focusStoryComment(id) { var b = document.getElementById('comment-box-' + id); if (b) { b.classList.remove('hidden'); b.classList.add('flex'); var inp = document.getElementById('comment-input-' + id); if (inp) inp.focus(); } }
  window.focusStoryComment = focusStoryComment;
  function addStoryComment(id) {
    var inp = document.getElementById('comment-input-' + id); if (!inp || !inp.value.trim()) return;
    var stories = getStories(); var s = stories.find(function (x) { return x.id === id; }); if (!s) return;
    s.comments = s.comments || []; s.comments.push({ author: getProfile().name || 'Traveler', text: inp.value.trim() });
    store('terravibe_stories_v1', stories); renderStories(); renderDashboard();
  }
  window.addStoryComment = addStoryComment;
  function submitStory(e) {
    e.preventDefault();
    var name = $('#story-nama').value.trim(), destId = $('#story-dest').value, text = $('#story-text').value.trim();
    if (!name || !text) return;
    var d = destinationsData[destId];
    var stories = getStories();
    var rec = { id: 'st-' + Date.now(), author: name, destId: destId, photo: d ? photoOf(d, destId) : 'curug-sewu.jpg', caption: text, likes: 0, comments: [], date: 'Baru saja' };
    stories.unshift(rec); store('terravibe_stories_v1', stories); markMyPost(rec.id);
    addPoints(25, 'Travel Story'); renderStories(); renderDashboard();
    e.target.reset(); showToast('Story kamu dipublikasikan. Terima kasih sudah berbagi!');
  }
  window.submitStory = submitStory;

  /* ---------- forum ---------- */
  function getThreads() { var l = readStore('terravibe_forum_v1', null); return l || (DATA.defaultThreads || []).slice(); }
  function renderForum() {
    var chips = $('#forum-cat-chips'); if (chips) {
      chips.innerHTML = (DATA.forumCategories || []).map(function (c) {
        return '<button type="button" onclick="setForumCat(\'' + esc(c) + '\')" class="chip ' + (forumCat === c ? 'active' : '') + ' px-4 py-2 rounded-full bg-white border border-[#E3DDCE] text-xs font-bold text-slate-700">' + esc(c) + '</button>';
      }).join('');
    }
    var list = $('#forum-list'); if (!list) return;
    var upvoted = readStore('terravibe_upvotes_v1', {});
    var threads = getThreads().filter(function (t) { return forumCat === 'Semua' || t.category === forumCat; });
    list.innerHTML = threads.length ? threads.map(function (t) {
      var up = !!upvoted[t.id];
      return '<article class="thread-card bg-white border border-[#E3DDCE] rounded-[1.5rem] p-5 shadow-sm flex gap-4">' +
        '<button type="button" onclick="toggleUpvote(\'' + t.id + '\')" class="upvote-btn ' + (up ? 'upvoted' : '') + ' shrink-0 w-12 h-fit py-2 rounded-2xl bg-sand border border-[#E3DDCE] text-center" aria-label="Upvote"><span class="block text-lg leading-none">▲</span><span class="block text-xs font-extrabold mt-1">' + (t.upvotes + (up ? 1 : 0)) + '</span></button>' +
        '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2 text-[11px] font-bold"><span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">' + esc(t.category) + '</span><span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1"><i data-lucide="leaf" class="w-3 h-3"></i>' + esc(t.badge || 'Traveler') + '</span><span class="text-slate-400">' + esc(t.date || '') + '</span></div>' +
        '<h3 class="font-extrabold text-forest mt-2 leading-snug">' + esc(t.title) + '</h3><p class="text-sm text-slate-600 leading-relaxed mt-1">' + esc(t.body || '') + '</p>' +
        '<p class="text-xs text-slate-500 font-semibold mt-3 flex items-center gap-3"><span class="flex items-center gap-1"><i data-lucide="user" class="w-3.5 h-3.5"></i>' + esc(t.author) + '</span><span class="flex items-center gap-1"><i data-lucide="messages-square" class="w-3.5 h-3.5"></i>' + t.replies + ' balasan</span></p></div></article>';
    }).join('') : '<p class="text-sm text-slate-500 font-semibold text-center py-8">Belum ada thread di kategori ini. Jadilah yang pertama!</p>';
    refreshIcons();
  }
  function setForumCat(c) { forumCat = c; renderForum(); }
  window.setForumCat = setForumCat;
  function toggleUpvote(id) { var u = readStore('terravibe_upvotes_v1', {}); u[id] = !u[id]; store('terravibe_upvotes_v1', u); renderForum(); }
  window.toggleUpvote = toggleUpvote;
  function submitThread(e) {
    e.preventDefault();
    var name = $('#thread-nama').value.trim(), cat = $('#thread-cat').value, title = $('#thread-title').value.trim(), body = $('#thread-body').value.trim();
    if (!name || !title || !body) return;
    var threads = getThreads();
    var rec = { id: 'th-' + Date.now(), category: cat, title: title, author: name, badge: 'Traveler', replies: 0, upvotes: 0, date: 'Baru saja', body: body };
    threads.unshift(rec); store('terravibe_forum_v1', threads); markMyPost(rec.id);
    addPoints(15, 'thread forum'); renderForum(); renderDashboard();
    e.target.reset(); showToast('Thread forum kamu dipublikasikan.');
  }
  window.submitThread = submitThread;

  /* ---------- ulasan ---------- */
  function renderReviews() {
    var box = $('#reviews-list-container'); if (!box) return;
    box.innerHTML = globalReviews.map(function (r) {
      var stars = '★'.repeat(r.rating || 5) + '☆'.repeat(5 - (r.rating || 5));
      return '<article class="bg-white border border-[#E3DDCE] rounded-[1.5rem] p-5 shadow-sm hover:-translate-y-1 hover:shadow-md transition-all duration-300">' +
        '<div class="flex items-start justify-between gap-2"><span class="text-amber-500 font-bold tracking-widest text-sm">' + stars + '</span><span class="text-[11px] text-slate-400 font-semibold">' + esc(r.date || '') + '</span></div>' +
        '<p class="text-sm text-slate-700 leading-relaxed mt-2 italic">“' + esc(r.komentar) + '”</p>' +
        '<p class="font-extrabold text-forest text-sm mt-3">' + esc(r.nama) + '</p>' +
        '<p class="text-xs text-emerald-700 font-bold flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3"></i>' + esc(r.destName) + '</p></article>';
    }).join('');
    refreshIcons();
  }
  function submitReview(e) {
    e.preventDefault();
    var nama = $('#rev-nama').value.trim(), destId = $('#rev-destinasi').value, rating = parseInt($('#rev-rating').value) || 5, komentar = $('#rev-komentar').value.trim();
    if (!nama || !komentar) return;
    var d = destinationsData[destId];
    var rec = { id: 'rev-' + Date.now(), nama: nama, destName: d ? d.name : 'Wisata Kendal', rating: rating, komentar: komentar, date: 'Baru saja' };
    globalReviews.unshift(rec); store('kendal_wisata_reviews_v1', globalReviews); markMyPost(rec.id);
    addPoints(10, 'ulasan'); renderReviews(); renderDashboard();
    e.target.reset(); showToast('Terima kasih! Ulasanmu berhasil dipublikasikan.');
  }
  window.submitReview = submitReview;

  /* ---------- PETA 3D ---------- */
  var map3d = { renderer: null, scene: null, camera: null, controls: null, pins: [], raf: null, inView: true };
  function webglAvailable() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function latLngToXZ(lat, lng) { return { x: (lng - 110.20) * 300, z: (lat + 7.01) * 260 }; }
  function terrainHeight(x, z) {
    var h = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 2.2 + Math.sin(x * 0.03 + z * 0.05) * 3.4 + Math.cos(z * 0.11) * 1.4;
    if (z < -8) h += (-z - 8) * 0.55; /* pegunungan di utara */
    if (z > 14) h -= (z - 14) * 0.45; /* laut di selatan */
    return h;
  }
  function initMap3D() {
    var holder = $('#map3d'); if (!holder) return;
    var status = $('#map-status');
    if (!window.THREE || !webglAvailable()) { initMap2DFallback(); return; }
    try {
      var THREE = window.THREE;
      var w = holder.clientWidth || 800, h = holder.clientHeight || 480;
      var renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      holder.appendChild(renderer.domElement);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b211b);
      scene.fog = new THREE.Fog(0x0b211b, 70, 140);
      var camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 300);
      camera.position.set(0, 34, 46);
      scene.add(new THREE.AmbientLight(0xffffff, 0.75));
      var sun = new THREE.DirectionalLight(0xfff2d9, 1.1); sun.position.set(30, 50, 20); scene.add(sun);
      /* terrain */
      var geo = new THREE.PlaneGeometry(64, 64, 90, 90);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      var colors = [];
      var cLow = new THREE.Color(0x2f6b4f), cMid = new THREE.Color(0x87a96b), cHigh = new THREE.Color(0x8a7a5b), cSnow = new THREE.Color(0xf4f1ea), cSea = new THREE.Color(0x1e6f7a);
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), z = pos.getZ(i);
        var y = terrainHeight(x, z);
        pos.setY(i, y);
        var c = new THREE.Color();
        if (y < -0.6) c.copy(cSea);
        else if (y < 2) c.copy(cLow).lerp(cMid, (y + 0.6) / 2.6);
        else if (y < 6) c.copy(cMid).lerp(cHigh, (y - 2) / 4);
        else c.copy(cHigh).lerp(cSnow, Math.min(1, (y - 6) / 5));
        colors.push(c.r, c.g, c.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      var terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
      scene.add(terrain);
      /* laut */
      var sea = new THREE.Mesh(new THREE.PlaneGeometry(64, 22), new THREE.MeshStandardMaterial({ color: 0x2a7f8f, transparent: true, opacity: 0.85, roughness: 0.3 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.7, 21); scene.add(sea);
      /* pin */
      var pins = [];
      Object.keys(destinationsData).forEach(function (id) {
        var d = destinationsData[id]; var p = latLngToXZ(d.lat, d.lng);
        var y = terrainHeight(p.x, p.z);
        var g = new THREE.Group();
        var cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 12), new THREE.MeshStandardMaterial({ color: d.filterCat === 'pantai' ? 0x38bdf8 : 0x34d399, emissive: d.filterCat === 'pantai' ? 0x0c4a6e : 0x064e3b, roughness: 0.4 }));
        cone.rotation.x = Math.PI; cone.position.y = y + 2.2;
        var ball = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x10b981, emissiveIntensity: 0.35 }));
        ball.position.y = y + 4.4;
        g.add(cone); g.add(ball); g.userData.destId = id;
        scene.add(g); pins.push(g);
      });
      var controls = null;
      /* Kontrol orbit buatan sendiri (drag putar + scroll zoom) — tanpa OrbitControls eksternal. */
      var orbit = { theta: 0, phi: 1.05, radius: 58, target: new THREE.Vector3(0, 2, 0) };
      function applyOrbit() {
        var sp = Math.sin(orbit.phi), cp = Math.cos(orbit.phi);
        camera.position.set(
          orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
          orbit.target.y + orbit.radius * cp,
          orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta));
        camera.lookAt(orbit.target);
      }
      applyOrbit();
      var dragging = false, lx = 0, ly = 0;
      renderer.domElement.addEventListener('pointerdown', function (e) { dragging = true; lx = e.clientX; ly = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); });
      renderer.domElement.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        orbit.theta -= (e.clientX - lx) * 0.005;
        orbit.phi = Math.max(0.35, Math.min(1.45, orbit.phi - (e.clientY - ly) * 0.004));
        lx = e.clientX; ly = e.clientY; applyOrbit();
      });
      renderer.domElement.addEventListener('pointerup', function () { dragging = false; });
      renderer.domElement.addEventListener('wheel', function (e) { e.preventDefault(); orbit.radius = Math.max(20, Math.min(95, orbit.radius + e.deltaY * 0.05)); applyOrbit(); }, { passive: false });
      map3d.orbit = orbit; map3d.applyOrbit = applyOrbit;
      map3d = { renderer: renderer, scene: scene, camera: camera, controls: controls, pins: pins, raf: null, inView: true };
      if (status) status.textContent = 'Relief 3D aktif — klik pin untuk detail';
      var ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
      renderer.domElement.addEventListener('click', function (ev) {
        var r = renderer.domElement.getBoundingClientRect();
        mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
        mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
        ray.setFromCamera(mouse, camera);
        var hits = ray.intersectObjects(pins, true);
        if (hits.length) { var g2 = hits[0].object; while (g2 && !g2.userData.destId) g2 = g2.parent; if (g2) selectMapDest(g2.userData.destId); }
      });
      var io = new IntersectionObserver(function (en) { map3d.inView = en[0].isIntersecting; }, { threshold: 0.05 });
      io.observe(holder);
      var clock = new THREE.Clock();
      (function animate() {
        map3d.raf = requestAnimationFrame(animate);
        if (!map3d.inView) return;
        var t = clock.getElapsedTime();
        pins.forEach(function (g, i) { g.children[1].position.y += Math.sin(t * 2 + i) * 0.003; });
        if (controls) controls.update();
        renderer.render(scene, camera);
      })();
      window.addEventListener('resize', function () {
        var holder2 = $('#map3d'); if (!holder2 || !map3d.renderer) return;
        var w2 = holder2.clientWidth, h2 = holder2.clientHeight;
        map3d.camera.aspect = w2 / h2; map3d.camera.updateProjectionMatrix(); map3d.renderer.setSize(w2, h2);
      });
    } catch (e) { initMap2DFallback(); }
  }
  function initMap2DFallback() {
    var holder = $('#map3d'); if (!holder) return;
    var fb = $('#map-fallback'); if (fb) fb.classList.remove('hidden');
    var status = $('#map-status'); if (status) status.textContent = 'Mode peta 2D (Three.js tidak termuat) — pin tetap bisa diklik';
    var cv = $('#map2d'); if (!cv) return;
    var ctx = cv.getContext('2d');
    function draw() {
      var w = cv.clientWidth || 800, h = cv.clientHeight || 480;
      cv.width = w; cv.height = h;
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2f6b4f'); grad.addColorStop(0.55, '#87a96b'); grad.addColorStop(0.8, '#3a7d6b'); grad.addColorStop(1, '#1e6f7a');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      for (var i = 0; i < 8; i++) { ctx.beginPath(); ctx.ellipse(w * (0.1 + i * 0.12), h * 0.3, 90, 22, 0, 0, Math.PI * 2); ctx.fill(); }
      window.__map2dPins = Object.keys(destinationsData).map(function (id) {
        var d = destinationsData[id]; var p = latLngToXZ(d.lat, d.lng);
        var x = (p.x + 32) / 64 * w, y = (p.z + 32) / 64 * h;
        ctx.fillStyle = d.filterCat === 'pantai' ? '#38bdf8' : '#34d399';
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.fillText(d.name.split(' ').slice(-1)[0], x + 13, y + 4);
        return { id: id, x: x, y: y };
      });
    }
    draw();
    cv.onclick = function (ev) {
      var r = cv.getBoundingClientRect(); var x = ev.clientX - r.left, y = ev.clientY - r.top;
      var hit = (window.__map2dPins || []).find(function (p) { return Math.hypot(p.x - x, p.y - y) < 18; });
      if (hit) selectMapDest(hit.id);
    };
    window.addEventListener('resize', draw);
  }
  function selectMapDest(id) {
    mapSelectedId = id;
    var d = destinationsData[id]; if (!d) return;
    $$('#map-pin-list .map-pin-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-pin') === id); });
    var w = simWeather(d);
    $('#map-pop-cat').textContent = d.category || d.badgeLabel;
    $('#map-pop-name').textContent = d.name;
    $('#map-pop-weather').textContent = w.temp + '°C';
    $('#map-pop-cond').textContent = w.cond;
    $('#map-pop-elev').textContent = d.elevation + ' mdpl';
    var diffDots = '●'.repeat(d.difficultyLevel || 1) + '○'.repeat(3 - (d.difficultyLevel || 1));
    $('#map-pop-diff').textContent = d.difficulty + ' ' + diffDots;
    $('#map-pop-desc').textContent = d.highlight || d.desc;
    $('#map-pop-book').onclick = function () { bookDestination(id); };
    $('#map-pop-detail').onclick = function () { openDetail(id); };
    $('#map-popup').classList.remove('hidden');
  }
  window.selectMapDest = selectMapDest;
  function closeMapPopup() { var p = $('#map-popup'); if (p) p.classList.add('hidden'); }
  window.closeMapPopup = closeMapPopup;
  function mapZoom(f) { if (map3d.camera && map3d.orbit) { map3d.orbit.radius = Math.max(20, Math.min(95, map3d.orbit.radius / f)); if (map3d.applyOrbit) map3d.applyOrbit(); } }
  window.mapZoom = mapZoom;
  function mapReset() { if (map3d.camera && map3d.orbit) { map3d.orbit.theta = 0; map3d.orbit.phi = 1.05; map3d.orbit.radius = 58; if (map3d.applyOrbit) map3d.applyOrbit(); } closeMapPopup(); }
  window.mapReset = mapReset;

  /* ---------- AR VIEWER ---------- */
  var ar3d = { renderer: null, scene: null, camera: null, group: null, raf: null, inView: true };
  function buildArModel(kind) {
    if (!window.THREE || !ar3d.scene) return;
    var THREE = window.THREE;
    if (ar3d.group) { ar3d.scene.remove(ar3d.group); }
    var g = new THREE.Group();
    var ground = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshStandardMaterial({ color: 0x1b4a3a, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -1.4; g.add(ground);
    if (kind === 'waterfall') {
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), new THREE.MeshStandardMaterial({ color: 0x6b7c6e, roughness: 1, flatShading: true }));
      rock.position.set(0, 0.4, -0.6); rock.scale.set(1.4, 1.8, 0.8); g.add(rock);
      var water = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75, roughness: 0.15 }));
      water.position.set(0, 0.2, 0.35); g.add(water);
      var pool = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(0, -1.35, 0.9); g.add(pool);
      var pts = [];
      for (var i = 0; i < 60; i++) pts.push((Math.random() - 0.5) * 0.7, Math.random() * 2.4 - 1.2, 0.35 + (Math.random() - 0.5) * 0.3);
      var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      var particles = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.09 }));
      particles.name = 'ar-particles'; g.add(particles);
    } else if (kind === 'mountain') {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 24), new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.9, flatShading: true }));
      cone.position.y = 0.3; g.add(cone);
      var snow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.2, 24), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6, flatShading: true }));
      snow.position.y = 1.45; g.add(snow);
      for (var j = 0; j < 5; j++) {
        var tree = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 }));
        var a = j * 1.25; tree.position.set(Math.cos(a) * 1.9, -0.9, Math.sin(a) * 1.9); g.add(tree);
      }
    } else {
      var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 0.7, 20), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }));
      pot.position.y = -1.05; g.add(pot);
      for (var k = 0; k < 5; k++) {
        var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x166534 }));
        var ang = k * 1.26; stem.position.set(Math.cos(ang) * 0.25, 0, Math.sin(ang) * 0.25); stem.rotation.z = Math.cos(ang) * 0.35; stem.rotation.x = -Math.sin(ang) * 0.35; g.add(stem);
        var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }));
        leaf.scale.set(1, 0.35, 0.6); leaf.position.set(Math.cos(ang) * 0.65, 0.75, Math.sin(ang) * 0.65); leaf.rotation.y = ang; g.add(leaf);
      }
      var flower = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 }));
      flower.position.y = 1.05; g.add(flower);
    }
    ar3d.group = g; ar3d.scene.add(g);
  }
  function initArViewer() {
    var holder = $('#ar-view'); if (!holder) return;
    renderArPicker();
    if (!window.THREE || !webglAvailable()) { holder.innerHTML = '<div class="h-full flex items-center justify-center text-white/70 text-sm font-semibold p-8 text-center">Pratinjau 3D membutuhkan WebGL &amp; Three.js. Perangkat/browser ini tidak menyediakan WebGL — coba di browser HP atau desktop modern.<br><br>QR di samping tetap bisa dipindai untuk membuka TerraVibe di HP.</div>'; return; }
    try {
      var THREE = window.THREE;
      var w = holder.clientWidth || 800, h = holder.clientHeight || 440;
      var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      holder.appendChild(renderer.domElement);
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      camera.position.set(0, 1.2, 7.5);
      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      var dl = new THREE.DirectionalLight(0xfff2d9, 1.2); dl.position.set(4, 6, 4); scene.add(dl);
      ar3d = { renderer: renderer, scene: scene, camera: camera, group: null, raf: null, inView: true };
      buildArModel(arModelId);
      var dragging = false, px = 0, py = 0, rotY = 0.4, rotX = 0.1;
      renderer.domElement.addEventListener('pointerdown', function (e) { dragging = true; px = e.clientX; py = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); });
      renderer.domElement.addEventListener('pointermove', function (e) { if (!dragging || !ar3d.group) return; rotY += (e.clientX - px) * 0.008; rotX += (e.clientY - py) * 0.005; rotX = Math.max(-0.6, Math.min(0.6, rotX)); px = e.clientX; py = e.clientY; });
      renderer.domElement.addEventListener('pointerup', function () { dragging = false; });
      renderer.domElement.addEventListener('wheel', function (e) { e.preventDefault(); camera.position.z = Math.max(4.5, Math.min(11, camera.position.z + e.deltaY * 0.01)); }, { passive: false });
      var io = new IntersectionObserver(function (en) { ar3d.inView = en[0].isIntersecting; }, { threshold: 0.05 });
      io.observe(holder);
      (function animate() {
        ar3d.raf = requestAnimationFrame(animate);
        if (!ar3d.inView || !ar3d.group) return;
        if (arAutoRotate && !dragging) rotY += 0.008;
        ar3d.group.rotation.y = rotY; ar3d.group.rotation.x = rotX;
        var parts = ar3d.group.getObjectByName('ar-particles');
        if (parts) { var pos = parts.geometry.attributes.position; for (var i = 0; i < pos.count; i++) { var y = pos.getY(i) - 0.03; if (y < -1.2) y = 1.2; pos.setY(i, y); } pos.needsUpdate = true; }
        renderer.render(scene, camera);
      })();
      window.addEventListener('resize', function () { var hh = $('#ar-view'); if (!hh || !ar3d.renderer) return; var w2 = hh.clientWidth, h2 = hh.clientHeight; ar3d.camera.aspect = w2 / h2; ar3d.camera.updateProjectionMatrix(); ar3d.renderer.setSize(w2, h2); });
    } catch (e) { holder.innerHTML = '<div class="h-full flex items-center justify-center text-white/70 text-sm font-semibold p-8 text-center">Pratinjau 3D gagal dimuat di perangkat ini. QR di samping tetap bisa dipindai.</div>'; }
  }
  function renderArPicker() {
    var box = $('#ar-model-picker'); if (!box) return;
    box.innerHTML = (DATA.arModels || []).map(function (m) {
      return '<button type="button" onclick="selectArModel(\'' + m.id + '\')" data-armodel="' + m.id + '" class="ar-model-btn ' + (arModelId === m.id ? 'active' : '') + ' px-4 py-3 rounded-2xl bg-white border border-[#E3DDCE] text-sm font-bold text-forest flex items-center gap-2"><i data-lucide="' + m.icon + '" class="w-4 h-4"></i>' + esc(m.name) + '</button>';
    }).join('');
    refreshIcons();
  }
  function selectArModel(id) {
    arModelId = id;
    var m = (DATA.arModels || []).find(function (x) { return x.id === id; });
    if (m) { var n = $('#ar-model-name'); if (n) n.textContent = m.name; var d = $('#ar-model-desc'); if (d) d.textContent = m.desc; }
    $$('#ar-model-picker .ar-model-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-armodel') === id); });
    buildArModel(id);
    updateArQr();
  }
  window.selectArModel = selectArModel;
  function toggleArRotate() {
    arAutoRotate = !arAutoRotate;
    var b = $('#ar-rotate-btn'); if (b) b.innerHTML = '<i data-lucide="rotate-3d" class="w-4 h-4"></i>Putar Otomatis: ' + (arAutoRotate ? 'Aktif' : 'Mati');
    refreshIcons();
  }
  window.toggleArRotate = toggleArRotate;
  function updateArQr() {
    var url = location.href.split('#')[0] + '#ar-' + arModelId;
    var cap = $('#ar-qr-caption'); if (cap) cap.textContent = url;
    drawQrInto($('#ar-qr'), url, 140);
  }
  function saveArAsset() {
    var m = (DATA.arModels || []).find(function (x) { return x.id === arModelId; });
    var assets = getArAssets();
    if (assets.indexOf(arModelId) < 0) { assets.push(arModelId); store('terravibe_ar_v1', assets); }
    showToast('Aset AR "' + (m ? m.name : arModelId) + '" disimpan — lihat di Dashboard > Saved & AR.');
    renderDashboard();
  }
  window.saveArAsset = saveArAsset;

  /* ---------- DASHBOARD ---------- */
  function openDashboard() { document.getElementById('dashboard').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }
  window.openDashboard = openDashboard;
  function switchDashTab(tab) {
    dashTab = tab;
    $$('#dash-tabs .dash-tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-dash') === tab); });
    ['overview', 'bookings', 'saved', 'posts', 'settings'].forEach(function (t) {
      var p = document.getElementById('dash-panel-' + t); if (p) p.classList.toggle('hidden', t !== tab);
    });
    renderDashboard();
  }
  window.switchDashTab = switchDashTab;
  function renderDashboard() {
    var prof = getProfile();
    var name = prof.name || (myLocalBookingCodes.length ? (globalBookings.find(function (b) { return myLocalBookingCodes.indexOf(b.code) >= 0; }) || {}).nama : '') || 'Traveler';
    var dn = $('#dash-user-name'); if (dn) dn.textContent = name;
    var av = $('#dash-avatar'); if (av) av.textContent = (name[0] || 'T').toUpperCase();
    var points = getPoints();
    var ptsTop = $('#dash-points-top'); if (ptsTop) ptsTop.textContent = points;
    var saved = getSaved();
    var myBookings = globalBookings.filter(function (b) { return myLocalBookingCodes.indexOf(b.code) >= 0; });
    var stories = getStories().filter(function (s) { return myPostIds().indexOf(s.id) >= 0; });
    var threads = getThreads().filter(function (t) { return myPostIds().indexOf(t.id) >= 0; });
    var reviews = globalReviews.filter(function (r) { return myPostIds().indexOf(r.id) >= 0; });
    var stats = { bookings: myBookings.length, saved: saved.length, points: points, stories: stories.length + threads.length + reviews.length };
    var badge = points >= 100 ? 'Eco-Explorer' : points >= 50 ? 'Penjelajah Aktif' : 'Traveler';
    var db = $('#dash-user-badge'); if (db) db.textContent = badge;
    var ov = $('#dash-panel-overview');
    if (ov) {
      var upcoming = myBookings.filter(function (b) { return b.tanggal >= todayISO(); }).length;
      ov.innerHTML =
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">' +
        [['Perjalanan', myBookings.length, 'ticket', 'Total booking di perangkat ini'], ['Wishlist', saved.length, 'bookmark', 'Destinasi yang kamu simpan'], ['Eco-Rewards', points + ' poin', 'leaf', 'Tukar dengan hadiah di loket'], ['Aktivitas Komunitas', stats.stories, 'messages-square', 'Story, thread & ulasanmu']].map(function (s) {
          return '<div class="stat-card glass rounded-[1.5rem] p-5 text-[#16211C]"><span class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center"><i data-lucide="' + s[2] + '" class="w-5 h-5"></i></span><p class="font-extrabold text-2xl text-forest mt-3">' + s[1] + '</p><p class="text-xs font-extrabold uppercase tracking-wider text-slate-500">' + s[0] + '</p><p class="text-[11px] text-slate-400 font-semibold mt-1">' + s[3] + '</p></div>';
        }).join('') + '</div>' +
        '<div class="grid lg:grid-cols-2 gap-4 mt-4">' +
        '<div class="glass rounded-[1.5rem] p-5 text-[#16211C]"><h3 class="font-extrabold text-forest">Perjalanan Berikutnya</h3>' + (myBookings.length ? '<p class="text-sm text-slate-600 mt-2">' + esc(myBookings[0].destName) + ' — ' + esc(myBookings[0].tanggal) + ' • ' + esc(myBookings[0].qtyText) + ' • <b>' + esc(myBookings[0].code) + '</b></p><button type="button" onclick="openMyTickets()" class="btn mt-3 px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-bold">Lihat Tiket</button>' : '<p class="text-sm text-slate-500 mt-2">Belum ada perjalanan. Pesan tiket pertamamu dan raih 50 Poin Eco.</p><button type="button" onclick="document.getElementById(\'pemesanan\').scrollIntoView({behavior:\'smooth\'})" class="btn mt-3 px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-bold">Pesan Tiket Sekarang</button>') + '<p class="text-xs text-slate-400 font-semibold mt-3">' + upcoming + ' perjalanan upcoming • ' + (myBookings.length - upcoming) + ' selesai</p></div>' +
        '<div class="glass rounded-[1.5rem] p-5 text-[#16211C]"><h3 class="font-extrabold text-forest">Lencana Pencapaian</h3><div class="grid grid-cols-2 gap-2.5 mt-3">' + (DATA.achievements || []).map(function (a) { var got = a.test(stats); return '<div class="rounded-2xl border p-3 ' + (got ? 'bg-emerald-50 border-emerald-200' : 'bg-sand border-[#E3DDCE] opacity-60') + '"><p class="font-extrabold text-xs flex items-center gap-1.5"><i data-lucide="' + a.icon + '" class="w-4 h-4"></i>' + esc(a.name) + (got ? ' ✓' : '') + '</p><p class="text-[11px] text-slate-500 mt-1">' + esc(a.desc) + '</p></div>'; }).join('') + '</div></div>' +
        '</div>';
    }
    var bk = $('#dash-panel-bookings');
    if (bk) {
      bk.innerHTML = myBookings.length ? myBookings.map(function (b) {
        var done = b.tanggal < todayISO();
        return '<div class="glass rounded-[1.5rem] p-5 text-[#16211C] flex flex-wrap items-center justify-between gap-3 mb-3"><div><p class="font-extrabold text-forest">' + esc(b.destName) + '</p><p class="text-xs text-slate-500 font-semibold mt-0.5">' + esc(b.code) + ' • ' + esc(b.tanggal) + ' • ' + esc(b.qtyText) + ' • ' + esc(b.metode) + '</p></div><div class="flex items-center gap-2"><span class="px-3 py-1.5 rounded-full text-xs font-extrabold ' + (done ? 'bg-sand text-slate-600' : 'bg-emerald-100 text-emerald-800') + '">' + (done ? 'Completed' : 'Upcoming') + '</span><span class="font-extrabold text-forest">' + formatRupiah(b.total) + '</span><button type="button" onclick="showEticketByCode(\'' + esc(b.code) + '\')" class="btn px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-bold">E-Tiket QR</button></div></div>';
      }).join('') : '<div class="glass rounded-[1.5rem] p-6 text-[#16211C] text-sm font-semibold text-slate-500">Belum ada booking di perangkat ini. Booking baru dari formulir akan otomatis muncul di sini.</div>';
    }
    var sv = $('#dash-panel-saved');
    if (sv) {
      var assets = getArAssets();
      sv.innerHTML = '<div class="grid md:grid-cols-2 gap-4">' +
        '<div class="glass rounded-[1.5rem] p-5 text-[#16211C]"><h3 class="font-extrabold text-forest">Saved Destinations</h3>' + (saved.length ? '<div class="space-y-2 mt-3">' + saved.map(function (id) { var d = destinationsData[id]; if (!d) return ''; return '<div class="flex items-center justify-between gap-2 bg-sand rounded-2xl px-4 py-3"><span class="text-sm font-bold">' + esc(d.name) + '</span><button type="button" onclick="bookDestination(\'' + id + '\')" class="btn px-3 py-2 rounded-xl bg-forest text-white text-xs font-bold">Pesan</button></div>'; }).join('') + '</div>' : '<p class="text-sm text-slate-500 mt-2">Belum ada yang disimpan. Ketuk ikon hati di kartu destinasi.</p>') + '</div>' +
        '<div class="glass rounded-[1.5rem] p-5 text-[#16211C]"><h3 class="font-extrabold text-forest">Koleksi Aset AR</h3>' + (assets.length ? '<div class="space-y-2 mt-3">' + assets.map(function (id) { var m = (DATA.arModels || []).find(function (x) { return x.id === id; }); return '<div class="flex items-center justify-between gap-2 bg-sand rounded-2xl px-4 py-3"><span class="text-sm font-bold">' + esc(m ? m.name : id) + '</span><button type="button" onclick="selectArModel(\'' + id + '\');document.getElementById(\'ar\').scrollIntoView({behavior:\'smooth\'})" class="btn px-3 py-2 rounded-xl bg-forest text-white text-xs font-bold">Buka di AR</button></div>'; }).join('') + '</div>' : '<p class="text-sm text-slate-500 mt-2">Belum ada aset AR. Simpan dari section "Try in AR".</p>') + '</div>' +
        '</div>';
    }
    var ps = $('#dash-panel-posts');
    if (ps) {
      var items = [];
      stories.forEach(function (s) { items.push({ kind: 'Travel Story', title: s.caption, meta: s.date || '' }); });
      threads.forEach(function (t) { items.push({ kind: 'Thread Forum', title: t.title, meta: t.category + ' • ' + t.replies + ' balasan' }); });
      reviews.forEach(function (r) { items.push({ kind: 'Ulasan', title: r.komentar, meta: r.destName + ' • ' + '★'.repeat(r.rating || 5) }); });
      ps.innerHTML = items.length ? items.map(function (it) { return '<div class="glass rounded-[1.5rem] p-5 text-[#16211C] mb-3"><span class="text-[10px] font-extrabold tracking-widest uppercase text-emerald-700">' + esc(it.kind) + '</span><p class="font-bold text-forest text-sm mt-1.5 leading-relaxed">' + esc(it.title) + '</p><p class="text-xs text-slate-400 font-semibold mt-1">' + esc(it.meta) + '</p></div>'; }).join('') : '<div class="glass rounded-[1.5rem] p-6 text-[#16211C] text-sm font-semibold text-slate-500">Belum ada postingan dari sesi ini. Bagikan story, buat thread, atau tulis ulasan — semuanya tercatat di sini.</div>';
    }
    var st = $('#dash-panel-settings');
    if (st) {
      st.innerHTML = '<div class="glass rounded-[1.5rem] p-6 text-[#16211C] grid md:grid-cols-2 gap-6">' +
        '<div><h3 class="font-extrabold text-forest">Profil &amp; Preferensi</h3>' +
        '<label class="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mt-4">Nama Tampilan</label><input id="set-name" value="' + esc(prof.name || '') + '" placeholder="Namamu" class="tv-input w-full mt-1.5 border border-[#E3DDCE] rounded-xl px-3.5 py-2.5 text-sm">' +
        '<div class="space-y-2.5 mt-4 text-sm font-semibold">' +
        '<label class="flex items-center gap-2.5"><input type="checkbox" id="set-notif-promo" ' + (prof.notifPromo ? 'checked' : '') + ' class="w-4 h-4">Notifikasi promo &amp; kode voucher</label>' +
        '<label class="flex items-center gap-2.5"><input type="checkbox" id="set-notif-trip" ' + (prof.notifTrip ? 'checked' : '') + ' class="w-4 h-4">Pengingat perjalanan &amp; kuota</label>' +
        '<label class="flex items-center gap-2.5"><input type="checkbox" id="set-notif-forum" ' + (prof.notifForum ? 'checked' : '') + ' class="w-4 h-4">Balasan forum &amp; komentar</label></div>' +
        '<button type="button" onclick="saveSettings()" class="btn btn-shine mt-5 px-5 py-3 rounded-2xl bg-forest text-white font-bold text-sm">Simpan Pengaturan</button></div>' +
        '<div><h3 class="font-extrabold text-forest">Data &amp; Admin</h3><p class="text-sm text-slate-500 leading-relaxed mt-2">Booking, wishlist, poin, dan postingan tersimpan lokal di perangkat ini. Sinkronisasi cloud (Firebase) bersifat opsional dan diatur dari Dashboard Admin.</p>' +
        '<div class="flex flex-wrap gap-2 mt-4"><button type="button" onclick="openAdminLogin()" class="btn px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-bold">Masuk Admin</button><button type="button" onclick="if(confirm(\'Hapus semua data lokal TerraVibe di perangkat ini?\')){localStorage.clear();location.reload();}" class="btn px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Hapus Data Lokal</button></div>' +
        '<p class="text-xs text-slate-400 mt-4">Eco-Rewards saat ini: <b class="text-forest">' + points + ' poin</b> • Lencana: <b class="text-forest">' + badge + '</b></p></div>' +
        '</div>';
    }
    refreshIcons();
  }
  window.renderDashboard = renderDashboard;
  function saveSettings() {
    var prof = getProfile();
    prof.name = ($('#set-name') ? $('#set-name').value.trim() : prof.name);
    prof.notifPromo = !!($('#set-notif-promo') && $('#set-notif-promo').checked);
    prof.notifTrip = !!($('#set-notif-trip') && $('#set-notif-trip').checked);
    prof.notifForum = !!($('#set-notif-forum') && $('#set-notif-forum').checked);
    store('terravibe_settings_v1', prof);
    showToast('Pengaturan tersimpan.');
    renderDashboard();
  }
  window.saveSettings = saveSettings;

  /* ---------- ADMIN ---------- */
  function openAdminLogin() { openModal('admin-login-modal'); }
  window.openAdminLogin = openAdminLogin;
  function submitAdminLogin(e) {
    e.preventDefault();
    var u = $('#admin-username').value.trim(), p = $('#admin-password').value;
    if (u === 'admin' && p === 'kendal2026') {
      isAdminLoggedIn = true;
      try { localStorage.setItem('kendal_admin_logged', 'true'); } catch (err) {}
      $('#admin-login-error').classList.add('hidden');
      closeModal('admin-login-modal'); checkAdminSession();
      openAdminDashboard(); showToast('Selamat datang, Admin.');
    } else { $('#admin-login-error').classList.remove('hidden'); }
  }
  window.submitAdminLogin = submitAdminLogin;
  function checkAdminSession() {
    try { if (localStorage.getItem('kendal_admin_logged') === 'true') isAdminLoggedIn = true; } catch (e) {}
    var bar = $('#admin-status-bar'); if (bar) bar.classList.toggle('hidden', !isAdminLoggedIn);
    if (isAdminLoggedIn) renderDestinationsGrid();
  }
  function logoutAdmin() { isAdminLoggedIn = false; try { localStorage.removeItem('kendal_admin_logged'); } catch (e) {} checkAdminSession(); renderDestinationsGrid(); showToast('Admin keluar.'); }
  window.logoutAdmin = logoutAdmin;
  function openAdminDashboard() { if (!isAdminLoggedIn) { openAdminLogin(); return; } renderAdminLists(); openModal('admin-dashboard-modal'); }
  window.openAdminDashboard = openAdminDashboard;
  function switchAdminTab(tab) {
    ['destinasi', 'tambah', 'github', 'pesanan'].forEach(function (t) {
      var c = document.getElementById('admin-tab-' + t); if (c) c.classList.toggle('hidden', t !== tab);
      var b = document.getElementById('tab-btn-' + t);
      if (b) { b.classList.toggle('bg-forest', t === tab); b.classList.toggle('text-white', t === tab); b.classList.toggle('bg-sand', t !== tab); b.classList.toggle('text-slate-600', t !== tab); }
    });
    if (tab === 'github') { var cfg = getCloudConfig(); var f = $('#fb-db-url'); if (f) f.value = cfg.fbUrl; var o = $('#gh-owner'); if (o) o.value = cfg.owner; var r = $('#gh-repo'); if (r) r.value = cfg.repo; }
  }
  window.switchAdminTab = switchAdminTab;
  function renderAdminLists() {
    var list = $('#admin-dest-list'); if (!list) return;
    list.innerHTML = Object.keys(destinationsData).map(function (id) {
      var d = destinationsData[id];
      return '<div class="flex flex-wrap items-center justify-between gap-2 bg-sand border border-[#E3DDCE] rounded-2xl px-4 py-3"><div><p class="font-extrabold text-sm text-forest">' + esc(d.name) + '</p><p class="text-[11px] text-slate-500 font-semibold">Kuota ' + (d.dailyQuota || 0) + '/hari • ' + formatRupiah(d.priceWeekday) + ' / ' + formatRupiah(d.priceWeekend) + '</p></div><div class="flex gap-2"><button type="button" onclick="openEditDestination(\'' + id + '\')" class="btn px-3.5 py-2 rounded-xl bg-forest text-white text-xs font-bold">Edit</button><button type="button" onclick="openPhotoModal(\'' + id + '\')" class="btn px-3.5 py-2 rounded-xl bg-white border border-[#E3DDCE] text-xs font-bold">Ganti Foto</button></div></div>';
    }).join('');
    var badge = $('#admin-bookings-badge'); if (badge) badge.textContent = globalBookings.length;
    var bl = $('#admin-bookings-list');
    if (bl) bl.innerHTML = globalBookings.length ? globalBookings.slice(0, 20).map(function (b) { return '<div class="bg-sand border border-[#E3DDCE] rounded-2xl px-4 py-3 text-sm"><p class="font-extrabold text-forest">' + esc(b.code) + ' — ' + esc(b.destName) + '</p><p class="text-xs text-slate-500 font-semibold mt-0.5">' + esc(b.nama) + ' • ' + esc(b.tanggal) + ' • ' + esc(b.qtyText) + ' • ' + formatRupiah(b.total) + '</p></div>'; }).join('') : '<p class="text-sm text-slate-500 font-semibold">Belum ada pesanan.</p>';
  }
  function openEditDestination(id) {
    var d = destinationsData[id]; if (!d) return;
    $('#edit-dest-id').value = id; $('#edit-dest-name').value = d.name;
    $('#edit-dest-quota').value = d.dailyQuota || 0; $('#edit-dest-weekday').value = d.priceWeekday || 0;
    $('#edit-dest-weekend').value = d.priceWeekend || 0; $('#edit-dest-photo').value = d.customPhoto || '';
    $('#admin-edit-box').classList.remove('hidden');
    if (!$('#admin-dashboard-modal').classList.contains('hidden')) { /* sudah di modal */ }
    else openAdminDashboard();
    document.getElementById('admin-edit-box').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }
  window.openEditDestination = openEditDestination;
  function saveEditedDestination() {
    var id = $('#edit-dest-id').value; var d = destinationsData[id]; if (!d) return;
    d.name = $('#edit-dest-name').value.trim() || d.name;
    d.dailyQuota = Math.max(0, parseInt($('#edit-dest-quota').value) || 0);
    d.priceWeekday = Math.max(0, parseInt($('#edit-dest-weekday').value) || 0);
    d.priceWeekend = Math.max(0, parseInt($('#edit-dest-weekend').value) || 0);
    d.customPhoto = $('#edit-dest-photo').value.trim() || d.customPhoto;
    d.ticket = formatRupiah(d.priceWeekday) + ' (Weekday) / ' + formatRupiah(d.priceWeekend) + ' (Weekend)';
    saveLocalDestinations(); populateSelects(); renderDestinationsGrid(); renderAdminLists(); updateBookingSummary();
    $('#admin-edit-box').classList.add('hidden');
    showToast('Destinasi diperbarui (tersimpan lokal). Publikasikan via tab Cloud agar tampil untuk semua orang.');
  }
  window.saveEditedDestination = saveEditedDestination;
  function createDestination() {
    var name = $('#new-dest-name').value.trim(); if (!name) { showToast('Isi nama destinasi dulu.'); return; }
    var id = 'dest-' + Date.now();
    destinationsData[id] = {
      name: name, filterCat: $('#new-dest-filter').value, badgeLabel: 'Destinasi Baru', shortLoc: $('#new-dest-shortloc').value.trim() || 'Kendal',
      shortHours: $('#new-dest-hours').value.trim() || '08:00 - 17:00 WIB', category: 'Wisata Baru', location: $('#new-dest-shortloc').value.trim() || 'Kabupaten Kendal',
      mapQuery: name + ' Kendal', hours: ($('#new-dest-hours').value.trim() || '08:00 - 17:00 WIB') + ' (Setiap Hari)',
      ticket: formatRupiah(parseInt($('#new-dest-weekday').value) || 10000) + ' (Weekday) / ' + formatRupiah(parseInt($('#new-dest-weekend').value) || 12000) + ' (Weekend)',
      parking: 'Motor Rp 3.000 | Mobil Rp 5.000', desc: $('#new-dest-desc').value.trim() || 'Destinasi baru di Kabupaten Kendal.',
      facilities: ($('#new-dest-facilities').value || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      tips: 'Periksa cuaca sebelum berangkat.', priceWeekday: parseInt($('#new-dest-weekday').value) || 10000,
      priceWeekend: parseInt($('#new-dest-weekend').value) || 12000, dailyQuota: Math.max(1, parseInt($('#new-dest-quota').value) || 100),
      customPhoto: $('#new-dest-photo').value.trim() || 'curug-sewu.jpg', lat: -7.05, lng: 110.20, elevation: 100, difficulty: 'Mudah', difficultyLevel: 1,
      weatherBase: { temp: 27, cond: 'Cerah Berawan' }, arModel: 'flora', highlight: 'Destinasi baru TerraVibe Kendal.'
    };
    saveLocalDestinations(); populateSelects(); renderDestinationsGrid(); renderAdminLists(); initMapPinsRefresh();
    showToast('Destinasi baru ditambahkan.');
  }
  window.createDestination = createDestination;
  function initMapPinsRefresh() { populateSelects(); }
  function saveCloudSettings() {
    try {
      localStorage.setItem('kendal_fb_db_url', $('#fb-db-url').value.trim());
      localStorage.setItem('kendal_gh_owner', $('#gh-owner').value.trim() || 'Adriyan-hub');
      localStorage.setItem('kendal_gh_repo', $('#gh-repo').value.trim() || 'wisata');
      localStorage.setItem('kendal_gh_token', $('#gh-token').value.trim());
    } catch (e) {}
    showToast('Pengaturan Cloud & GitHub Publik tersimpan.');
  }
  window.saveCloudSettings = saveCloudSettings;
  function openPhotoModal(id) {
    $('#photo-dest-id').value = id;
    var d = destinationsData[id];
    $('#photo-modal-title').textContent = 'Ganti Foto — ' + (d ? d.name : '');
    $('#photo-url-input').value = d ? (d.customPhoto || '') : '';
    openModal('photo-modal');
  }
  window.openPhotoModal = openPhotoModal;
  function savePhotoUrl() {
    var id = $('#photo-dest-id').value; var url = $('#photo-url-input').value.trim(); if (!id || !url) return;
    var saved = readStore('kendal_wisata_photos_v19', {}); saved[id] = url; store('kendal_wisata_photos_v19', saved);
    if (destinationsData[id]) destinationsData[id].customPhoto = url;
    saveLocalDestinations(); renderDestinationsGrid(); closeModal('photo-modal'); showToast('Foto diperbarui (tersimpan lokal).');
  }
  window.savePhotoUrl = savePhotoUrl;
  function handlePhotoUpload(ev) {
    var file = ev.target.files && ev.target.files[0]; if (!file) return;
    var st = $('#photo-upload-status'); if (st) st.classList.remove('hidden');
    var reader = new FileReader();
    reader.onload = function () {
      var id = $('#photo-dest-id').value;
      var saved = readStore('kendal_wisata_photos_v19', {}); saved[id] = reader.result; store('kendal_wisata_photos_v19', saved);
      if (destinationsData[id]) destinationsData[id].customPhoto = reader.result;
      saveLocalDestinations(); renderDestinationsGrid();
      if (st) st.classList.add('hidden');
      closeModal('photo-modal'); showToast('Foto berhasil diganti (tersimpan lokal di perangkat ini).');
    };
    reader.readAsDataURL(file);
  }
  window.handlePhotoUpload = handlePhotoUpload;

  /* ---------- AI GUIDE (lokal) ---------- */
  function toggleAiChat(force) {
    var p = $('#ai-chat-panel');
    var show = typeof force === 'boolean' ? force : p.classList.contains('hidden');
    p.classList.toggle('hidden', !show);
    if (show && !p.dataset.greeted) {
      p.dataset.greeted = '1';
      aiSay('Halo! Saya Pemandu AI TerraVibe. Tanya soal destinasi, harga tiket, kuota hari ini, atau promo KENDAL10 — saya jawab dari katalog & kuota yang sedang tampil.');
    }
    refreshIcons();
  }
  window.toggleAiChat = toggleAiChat;
  function aiSay(text) {
    var log = $('#ai-chat-log'); if (!log) return;
    var div = document.createElement('div');
    div.className = 'bg-sand rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-slate-700 leading-relaxed';
    div.textContent = text; log.appendChild(div); log.scrollTop = log.scrollHeight;
  }
  function askAiGuide(e) {
    e.preventDefault();
    var inp = $('#ai-chat-input'); var q = (inp.value || '').trim(); if (!q) return;
    var log = $('#ai-chat-log');
    var me = document.createElement('div');
    me.className = 'bg-forest text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 ml-8 leading-relaxed'; me.textContent = q;
    log.appendChild(me); inp.value = '';
    var lower = q.toLowerCase();
    var answer;
    if (/promo|kupon|diskon|voucher/.test(lower)) answer = 'Kode promo aktif: KENDAL10 (diskon 10%) dan LIBURAN10K (potongan Rp 10.000). Rombongan 10 tiket atau lebih otomatis diskon 10% lagi. Anak 4–12 tahun diskon 50%.';
    else if (/kuota|sisa|habis|tersedia/.test(lower)) { var ids = Object.keys(destinationsData); var parts = ids.slice(0, 4).map(function (id) { var d = destinationsData[id]; var r = getRemainingQuota(id, todayISO()); return d.name + ': sisa ' + r.remaining + '/' + r.total; }); answer = 'Sisa kuota hari ini (berdasarkan booking di perangkat ini): ' + parts.join(' • ') + '. Kuota bisa berubah bila ada booking baru dari pengunjung lain (Firebase).'; }
    else if (/harga|tiket|bayar|berapa/.test(lower)) answer = 'Harga weekday mulai Rp 5.000 (Curug Lawe Sicepit, Hutan Pinus Nglimut, Pantai Ngebum) sampai Rp 20.000 (Pantai Cahaya). Weekend sedikit lebih mahal. Parkir motor Rp 3.000, mobil Rp 5.000.';
    else if (/pulau|tiban/.test(lower)) answer = 'Pulau Tiban Patebon: satu-satunya pulau pasir di Kendal. Tiket perahu PP Rp 13.000 (weekday) / Rp 15.000 (weekend), buka 06:00–17:00. Cek pasang surut sebelum menyeberang.';
    else if (/teh|medini/.test(lower)) answer = 'Kebun Teh Medini di 2.050 mdpl, 386 hektar, peninggalan kolonial Belanda. Datang pagi untuk melihat pemetik teh dan kabut — bawa jaket tebal. Tiket Rp 10.000/Rp 12.000.';
    else if (/curug|air terjun/.test(lower)) answer = 'Curug Sewu (80 m, tertinggi di Jawa Tengah, Rp 12.000/Rp 15.000) dan Curug Lawe Sicepit (Rp 5.000/Rp 7.000, jalur trekking, pakai alas kaki anti selip).';
    else if (/pantai/.test(lower)) answer = 'Pantai Cahaya (Dolphin Show & Mini Zoo, Rp 20.000/Rp 25.000) dan Pantai Ngebum (sunrise & ikan bakar, Rp 5.000/Rp 10.000).';
    else if (/cara|menuju|tol|stasiun|bandara/.test(lower)) answer = 'Ke Kendal: Tol Trans Jawa keluar Kaliwungu atau Weleri; kereta turun di Stasiun Weleri/Kaliwungu; dari Bandara Ahmad Yani Semarang sekitar 35–45 menit.';
    else if (/darurat|kontak|wa|telepon/.test(lower)) answer = 'WhatsApp Loket: 0895411366802. Darurat nasional: 110/112. RSUD Dr. H. Soewondo: (0294) 381433. Pemadam & SAR Kendal: (0294) 381113.';
    else {
      var hit = Object.keys(destinationsData).find(function (id) { return lower.indexOf(destinationsData[id].name.toLowerCase().split(' ').slice(-1)[0]) >= 0 || destinationsData[id].name.toLowerCase().indexOf(lower.split(' ').pop()) >= 0; });
      answer = hit ? destinationsData[hit].name + ': ' + destinationsData[hit].desc + ' Tiket ' + destinationsData[hit].ticket + '. Jam ' + destinationsData[hit].hours + '.' : 'Saya bisa bantu soal destinasi Kendal, harga tiket, kuota, promo, dan cara menuju. Coba tanya misalnya: "berapa harga Curug Sewu?" atau "kode promo apa saja?"';
    }
    setTimeout(function () { aiSay(answer); }, 350);
  }
  window.askAiGuide = askAiGuide;

  /* ---------- animasi: typing, counter, reveal, parallax, nav ---------- */
  function initTyping() {
    var el = $('#hero-typed'); if (!el) return;
    var words = ['Curug Sewu', 'Pantai Cahaya', 'Kebun Teh Medini', 'Hutan Pinus Nglimut', 'Pulau Tiban'];
    if (reduceMotion) { el.textContent = words[0]; return; }
    var wi = 0, ci = words[0].length, deleting = true;
    function tick() {
      var word = words[wi];
      if (deleting) { ci -= 1; el.textContent = word.slice(0, Math.max(ci, 0)); if (ci <= 0) { deleting = false; wi = (wi + 1) % words.length; setTimeout(tick, 420); return; } setTimeout(tick, 34); }
      else { ci += 1; el.textContent = words[wi].slice(0, ci); if (ci >= words[wi].length) { deleting = true; setTimeout(tick, 2100); return; } setTimeout(tick, 68); }
    }
    setTimeout(tick, 2400);
  }
  function initReveal() {
    var targets = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { targets.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
    targets.forEach(function (el) { io.observe(el); });
  }
  function initCounters() {
    var counters = $$('[data-count]');
    function animate(el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (reduceMotion) { el.textContent = target.toLocaleString('id-ID'); return; }
      var t0 = null, dur = 1400;
      function step(ts) { if (!t0) t0 = ts; var p = Math.min((ts - t0) / dur, 1); var eased = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(target * eased).toLocaleString('id-ID'); if (p < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    }
    if (!('IntersectionObserver' in window)) { counters.forEach(animate); return; }
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { animate(e.target); io.unobserve(e.target); } }); }, { threshold: 0.4 });
    counters.forEach(function (el) { io.observe(el); });
  }
  function initNavScroll() {
    var header = $('#site-header'), backTop = $('#back-to-top');
    var navLinks = $$('#site-header nav a[href^="#"]');
    function onScroll() {
      var y = window.scrollY || 0;
      if (header) header.classList.toggle('scrolled', y > 24);
      if (backTop) backTop.classList.toggle('show', y > 700);
      var fab = document.getElementById('ai-fab');
      if (fab) fab.classList.toggle('show', y > 500);
      var current = null;
      ['beranda', 'peta3d', 'ar', 'destinasi', 'komunitas', 'pemesanan', 'dashboard', 'panduan'].forEach(function (id) {
        var sec = document.getElementById(id); if (sec && sec.getBoundingClientRect().top <= 140) current = '#' + id;
      });
      navLinks.forEach(function (a) { a.classList.toggle('active-link', a.getAttribute('href') === current); });
      var stack = $('#hero-photo-stack');
      if (stack && !reduceMotion && y < 800) { stack.style.transform = 'translateY(' + (y * 0.04) + 'px)'; }
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  function initClock() {
    var el = $('#realtime-clock'); if (!el) return;
    function tick() { el.textContent = new Date().toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB'; }
    tick(); setInterval(tick, 1000);
  }
  function initTypingFields() {
    $$('[data-typing-field]').forEach(function (input) {
      var wrap = input.closest('div');
      input.addEventListener('input', function () {
        if (wrap) { wrap.classList.add('field-typing'); clearTimeout(input._t); input._t = setTimeout(function () { wrap.classList.remove('field-typing'); }, 900); }
        var grid = $('#destinations-grid');
        if (grid && input.id === 'dest-search-input') { grid.style.opacity = '0.4'; setTimeout(function () { grid.style.opacity = '1'; }, 200); }
      });
      input.addEventListener('blur', function () { if (wrap) wrap.classList.remove('field-typing'); });
    });
  }
  function toggleMobileMenu() { var m = $('#mobile-menu'); if (m) m.classList.toggle('hidden'); }
  window.toggleMobileMenu = toggleMobileMenu;
  $$('#mobile-menu a').forEach(function (a) { a.addEventListener('click', function () { var m = $('#mobile-menu'); if (m) m.classList.add('hidden'); }); });

  /* ---------- init ---------- */
  async function init() {
    var dateInput = $('#book-tanggal');
    if (dateInput) { dateInput.value = tomorrowISO(); dateInput.min = todayISO(); }
    var heroDate = $('#hero-date'); if (heroDate) { heroDate.min = todayISO(); }
    checkAdminSession();
    updateCloudStatusBadge();
    await loadDestinationsData();
    await syncGlobalBookingsFromCloud(false);
    populateSelects();
    renderDestinationsGrid();
    renderStories();
    renderForum();
    renderReviews();
    renderDashboard();
    updateTicketBadge();
    updateBookingSummary();
    updateArQr();
    initTyping(); initReveal(); initCounters(); initNavScroll(); initClock(); initTypingFields();
    refreshIcons();
    /* 3D & AR: beri waktu CDN termuat, lalu fallback otomatis bila gagal */
    setTimeout(initMap3D, 400);
    setTimeout(initArViewer, 600);
    setInterval(function () { syncGlobalBookingsFromCloud(false).then(function () { renderDestinationsGrid(); updateBookingSummary(); }); }, 20000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
