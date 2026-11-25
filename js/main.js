/* РусПромТех — поведение лендинга и каталога */
(function () {
  'use strict';

  /* ---------- Настройки ----------
     Заявки уходят на send.php (лежит рядом с index.html).
     Если скрипт недоступен (нет PHP, локальный просмотр), форма
     открывает почтовый клиент с готовым письмом (mailto). */
  var CONFIG = {
    email: 'rpt78@yandex.ru',
    formEndpoint: 'send.php'
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var fmt = function (n) { return Number(n).toLocaleString('ru-RU').replace(/ /g, ' '); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; if (a > 10 && a < 20) return f[2]; if (b > 1 && b < 5) return f[1]; if (b === 1) return f[0]; return f[2]; }

  /* =====================================================
     Шапка, прогресс, параллакс
     ===================================================== */
  var header = $('#header'), progress = $('#progress');
  var heroBg = $('#heroBg'), hero = $('#hero');
  var roadBox = $('#roadImg') && $('#roadImg').parentElement;
  var customBg = $('#customBg'), custom = $('#custom');
  var ticking = false;

  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    progress.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0) + ')';
    header.classList.toggle('is-stuck', y > 24);
    if (reduceMotion) return;

    if (y < vh * 1.3) heroBg.style.setProperty('--py', Math.min(y * 0.22, hero.offsetHeight * 0.07) + 'px');
    if (roadBox) {
      var r = roadBox.getBoundingClientRect();
      if (r.bottom > -50 && r.top < vh + 50) {
        var t = clamp((vh - r.top) / (vh + r.height), 0, 1);
        roadBox.firstElementChild.style.setProperty('--py', (-t * 0.15 * r.height) + 'px');
      }
    }
    var c = custom.getBoundingClientRect();
    if (c.bottom > -50 && c.top < vh + 50) {
      var t2 = clamp((vh - c.top) / (vh + c.height), 0, 1);
      customBg.style.setProperty('--py', ((t2 - 0.5) * 0.14 * c.height) + 'px');
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* Мобильное меню */
  var burger = $('#burger');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
  $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* =====================================================
     Появление блоков при прокрутке
     ===================================================== */
  var revealEls = $$('.reveal');
  revealEls.forEach(function (el) {
    var sibs = $$(':scope > .reveal', el.parentElement);
    el.style.setProperty('--d', Math.min(sibs.indexOf(el), 5) * 0.08 + 's');
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else { revealEls.forEach(function (el) { el.classList.add('in'); }); }

  /* =====================================================
     Одометр в первом экране
     ===================================================== */
  (function () {
    var el = $('#odoValue'); if (!el) return;
    var to = +el.dataset.to;
    if (reduceMotion) { el.textContent = fmt(to); return; }
    var t0 = null, delay = 1000, dur = 2600;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = clamp((ts - t0 - delay) / dur, 0, 1);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  })();

  /* =====================================================
     Ресурс: полосы + калькулятор
     ===================================================== */
  (function () {
    var road = $('#road'); if (!road) return;
    $$('.road__row', road).forEach(function (row) {
      var km = +row.dataset.km, min = +row.dataset.min;
      var pct = km / 10000 * 100;
      row.style.setProperty('--w', pct + '%');
      row.style.setProperty('--s', (min / km * 100) + '%');
      if (pct > 55) row.classList.add('is-inside');
    });
    if ('IntersectionObserver' in window) {
      var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { road.classList.add('in'); o.disconnect(); } }); }, { threshold: 0.3 });
      o.observe(road);
    } else road.classList.add('in');

    var types = [
      { n: 'Сталь 65Г', max: 200 },
      { n: 'Сталь 500HB (Хардокс)', max: 500 },
      { n: 'Твердосплавный, вставка 5 мм', max: 3000, hot: true },
      { n: 'Твердосплавный, вставка 9,3 мм', max: 10000, hot: true }
    ];
    var range = $('#kmRange'), out = $('#kmOut'), res = $('#calcRes');
    function calc() {
      var km = +range.value;
      out.textContent = fmt(km);
      range.style.setProperty('--p', ((km - range.min) / (range.max - range.min) * 100) + '%');
      var sets = types.map(function (t) { return Math.max(1, Math.ceil(km / t.max)); });
      res.innerHTML = types.map(function (t, i) {
        return '<div class="cres' + (t.hot ? ' cres--hot' : '') + '"><small>' + t.n + '</small><b>' + fmt(sets[i]) + '</b><span>' + plural(sets[i], ['комплект', 'комплекта', 'комплектов']) + '</span></div>';
      }).join('') +
        '<p class="calc__sum">Там, где сталь 65Г потребует <b>' + fmt(sets[0]) + ' ' + plural(sets[0], ['комплект', 'комплекта', 'комплектов']) + '</b>, нож со вставкой 9,3&nbsp;мм обойдётся <b>' + fmt(sets[3]) + '</b>.</p>';
    }
    range.addEventListener('input', calc); calc();
  })();

  /* =====================================================
     Вкладки твердосплавных ножей
     ===================================================== */
  (function () {
    var tabs = $$('#tabs [role=tab]'); if (!tabs.length) return;
    function select(t, focus) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', on);
        x.tabIndex = on ? 0 : -1;
        $('#' + x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowRight' || k === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
        if (k === 'ArrowLeft' || k === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
  })();

  /* =====================================================
     Каталог
     ===================================================== */
  var DATA = window.CATALOG, CATS = window.CATEGORIES, EDGE = window.EDGE_LABELS;
  var byId = {}; DATA.forEach(function (p) { byId[p.id] = p; });

  var state = { cat: 'all', brand: 'all', q: '', sort: 'order', view: store.get('rpt-view') === 'list' ? 'list' : 'grid' };
  var cart = {};
  try { cart = JSON.parse(store.get('rpt-cart') || '{}') || {}; } catch (e) { cart = {}; }
  Object.keys(cart).forEach(function (k) { if (!byId[k]) delete cart[k]; });

  var grid = $('#grid'), found = $('#found'), empty = $('#empty');

  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е').replace(/[х×*]/g, 'x').replace(/\s+/g, ' ').trim(); }
  DATA.forEach(function (p) {
    p._hay = norm([p.full, p.title, p.art || '', p.brand, p.steel, CATS[p.cat].label, p.L, p.W, p.T, p.L + 'x' + p.W + 'x' + p.T, EDGE[p.edge]].join(' '));
  });

  function tagOf(p) {
    if (p.cat === 'carbide') return { t: p.edge === 'teeth' ? 'ТС · зубовой' : (p.edge === 'carbide5' ? 'ТС · 5 мм' : 'ТС · 9,3 мм'), hot: true };
    return { t: CATS[p.cat].short === 'Ковш' ? 'Ковш' : CATS[p.cat].short, hot: false };
  }

  /* ---- Схема ножа (SVG), рисуется по данным позиции ---- */
  var HOLES_BY_LEN = { 792: 3, 915: 3, 1064: 7, 1215: 8, 1220: 4, 1525: 5, 1820: 9 };
  function blueprint(p, sfx) {
    var VW = 1000, VH = 320, len = Math.round(Math.max(300, p.L / 3050 * 760));
    var h = Math.round(76 + (p.W - 120) / 240 * 46);
    var x0 = Math.round((VW - len) / 2 - 20), y0 = Math.round(160 - h / 2 + 18);
    var ink = '#1d2733', acc = '#ff6a13', dim = '#8a94a0';
    var pid = 'h' + p.id + (sfx || '');
    var s = '<svg class="bp" viewBox="0 0 ' + VW + ' ' + VH + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема ножа ' + p.L + '×' + p.W + '×' + p.T + ' мм">';
    s += '<defs><pattern id="' + pid + '" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="' + acc + '"/><line x1="0" y1="0" x2="0" y2="12" stroke="#ffc9a3" stroke-width="4"/></pattern></defs>';

    // корпус
    var body = '#dde2e8';
    s += '<rect x="' + x0 + '" y="' + y0 + '" width="' + len + '" height="' + h + '" rx="5" fill="' + body + '" stroke="' + ink + '" stroke-width="4"/>';
    var e = p.edge;
    if (e === 'bevel') {
      s += '<rect x="' + x0 + '" y="' + (y0 + h - 16) + '" width="' + len + '" height="16" fill="#c3cad2"/><line x1="' + x0 + '" y1="' + (y0 + h - 16) + '" x2="' + (x0 + len) + '" y2="' + (y0 + h - 16) + '" stroke="' + ink + '" stroke-width="3"/>';
    } else if (e === 'profile') {
      s += '<line x1="' + (x0 + 4) + '" y1="' + (y0 + h - 14) + '" x2="' + (x0 + len - 4) + '" y2="' + (y0 + h - 14) + '" stroke="' + ink + '" stroke-width="3"/><rect x="' + x0 + '" y="' + (y0 + h - 14) + '" width="' + len + '" height="14" fill="#c3cad2" opacity=".7"/>';
    } else if (e === 'carbide5' || e === 'carbide93') {
      var ih = e === 'carbide5' ? 14 : 22;
      s += '<rect x="' + x0 + '" y="' + (y0 + h - ih) + '" width="' + len + '" height="' + ih + '" fill="url(#' + pid + ')" stroke="' + ink + '" stroke-width="3"/>';
    } else if (e === 'teeth') {
      var tn = Math.max(6, Math.round(len / 30)), tw = len / tn, tp = '';
      for (var i = 0; i < tn; i++) {
        var tx = x0 + i * tw;
        tp += '<path d="M' + (tx + 3) + ' ' + (y0 + h) + 'l' + (tw / 2 - 3) + ' 24 l' + (tw / 2 - 3) + ' -24z" fill="' + acc + '" stroke="' + ink + '" stroke-width="2.5" stroke-linejoin="round"/>';
      }
      s += '<rect x="' + x0 + '" y="' + (y0 + h - 14) + '" width="' + len + '" height="14" fill="' + acc + '" opacity=".35"/>' + tp;
    } else if (e === 'perf') {
      var rows = 3, cols = Math.round(len / 26), dots = '';
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var dx = x0 + 18 + c * ((len - 36) / (cols - 1)) + (r % 2 ? 13 : 0);
        if (dx > x0 + len - 14) continue;
        dots += '<circle cx="' + dx.toFixed(1) + '" cy="' + (y0 + h * (0.22 + r * 0.28)) + '" r="5" fill="#fff" stroke="' + ink + '" stroke-width="2"/>';
      }
      s += dots;
    }

    // отверстия
    if (e !== 'perf') {
      var n = p.holes || HOLES_BY_LEN[p.L] || Math.max(3, Math.round(p.L / 230));
      var sq = p.hole && p.hole.charAt(0) === '□', rowsN = p.rows === 2 ? 2 : 1, m = 30;
      for (var rr = 0; rr < rowsN; rr++) {
        var cy = rowsN === 2 ? y0 + h * (rr ? 0.64 : 0.3) : y0 + h * (e === 'plain' || e === 'bevel' ? 0.42 : 0.36);
        for (var k = 0; k < n; k++) {
          var cx = x0 + m + (n > 1 ? k * (len - 2 * m) / (n - 1) : (len - 2 * m) / 2) + (rr ? 0 : 0);
          s += sq ? '<rect x="' + (cx - 10) + '" y="' + (cy - 10) + '" width="20" height="20" fill="#fff" stroke="' + ink + '" stroke-width="3"/>'
                  : '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="11" fill="#fff" stroke="' + ink + '" stroke-width="3"/>';
        }
      }
    }

    // размеры
    var ly = y0 - 34;
    s += '<g stroke="' + dim + '" stroke-width="3" fill="none"><path d="M' + x0 + ' ' + (ly - 12) + 'v24M' + (x0 + len) + ' ' + (ly - 12) + 'v24M' + x0 + ' ' + ly + 'H' + (x0 + len) + '"/></g>';
    s += '<text x="' + (x0 + len / 2) + '" y="' + (ly - 18) + '" text-anchor="middle" font-family="Onest,Arial,sans-serif" font-size="44" font-weight="700" fill="#46505b">' + p.L + '</text>';
    var rx = x0 + len + 28;
    s += '<g stroke="' + dim + '" stroke-width="3" fill="none"><path d="M' + (rx - 12) + ' ' + y0 + 'h24M' + (rx - 12) + ' ' + (y0 + h) + 'h24M' + rx + ' ' + y0 + 'V' + (y0 + h) + '"/></g>';
    s += '<text x="' + (rx + 20) + '" y="' + (y0 + h / 2 + 15) + '" font-family="Onest,Arial,sans-serif" font-size="44" font-weight="700" fill="#46505b">' + p.W + '</text>';
    s += '<text x="' + (x0 + len / 2) + '" y="' + (y0 + h + (e === 'teeth' ? 80 : 56)) + '" text-anchor="middle" font-family="Onest,Arial,sans-serif" font-size="34" font-weight="600" fill="' + dim + '">толщина ' + p.T + ' мм</text>';
    return s + '</svg>';
  }

  var ICON_CAM = '<svg viewBox="0 0 24 24"><rect x="3" y="6.5" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 6.5 10 4h4l1.5 2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var ICON_EYE = '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

  function mediaOf(p, sfx) {
    if (p.photos.length) return '<img src="' + p.photos[0] + '" alt="' + p.title + ' ' + p.L + '×' + p.W + '×' + p.T + '" loading="lazy">';
    if (p.render) return '<img class="is-render" src="' + p.render + '" alt="' + p.title + ' — 3D-модель" loading="lazy">';
    return blueprint(p, sfx);
  }
  function holeSize(p) {
    var d = (p.hole || '').slice(1);
    return p.hole && p.hole.charAt(0) === '□' ? d + '×' + d : 'Ø' + d;
  }
  function holesText(p) {            // коротко — для чипов
    return p.holes ? p.holes + ' отв. ' + holeSize(p) : '';
  }
  function holesFull(p) {            // подробно — для карточки позиции
    if (!p.holes) return '';
    var sq = p.hole.charAt(0) === '□';
    return p.holes + (p.rows === 2 ? ' × 2 ряда' : '') + ' · ' + (sq ? 'квадратные ' : 'круглые ') + holeSize(p) + ' мм' + (p.countersunk ? ', потай' : '') + (p.bolt ? ', под болт ' + p.bolt : '');
  }

  function cardHTML(p, i) {
    var tg = tagOf(p), inCart = !!cart[p.id];
    var chips = '<span class="steel">' + p.steel + '</span>';
    if (p.holes) chips += '<span>' + holesText(p) + (p.rows === 2 ? ' · 2 ряда' : '') + '</span>';
    if (p.cat === 'bucket' && p.brand !== 'Ковш') chips += '<span>' + p.brand + '</span>';
    if (p.note) chips += '<span>' + p.note + '</span>';
    return '<article class="pcard" style="--n:' + Math.min(i, 14) + '" data-id="' + p.id + '" tabindex="0" role="button" aria-label="Подробнее: ' + p.full.replace(/"/g, '&quot;') + '">' +
      '<div class="pcard__media">' + mediaOf(p, 'c') +
        '<span class="pcard__tag' + (tg.hot ? ' pcard__tag--hot' : '') + '">' + tg.t + '</span>' +
        (p.photos.length ? '<span class="pcard__photos">' + ICON_CAM + p.photos.length + ' ' + plural(p.photos.length, ['фото', 'фото', 'фото']) + '</span>' : '') +
      '</div>' +
      '<div class="pcard__body">' +
        '<h3 class="pcard__title">' + p.title + '</h3>' +
        '<p class="pcard__size">' + p.L + ' × ' + p.W + ' × ' + p.T + '<small>мм</small></p>' +
        '<div class="pcard__chips">' + chips + '</div>' +
        '<div class="pcard__foot">' +
          '<button class="pbtn pbtn--add' + (inCart ? ' is-in' : '') + '" type="button" data-add="' + p.id + '">' + (inCart ? 'В заявке ✓' : 'Запросить цену') + '</button>' +
          '<button class="pbtn pbtn--icon" type="button" data-open="' + p.id + '" aria-label="Подробнее">' + ICON_EYE + '</button>' +
        '</div>' +
      '</div></article>';
  }
  function rowHTML(p, i) {
    var inCart = !!cart[p.id];
    return '<div class="prow" style="--n:' + Math.min(i, 20) + '" data-id="' + p.id + '" tabindex="0" role="button">' +
      '<div class="prow__img">' + mediaOf(p, 'r') + '</div>' +
      '<div class="prow__t"><b>' + p.title + '</b><span>' + (p.art ? 'арт. ' + p.art + ' · ' : '') + p.full.slice(0, 70) + (p.full.length > 70 ? '…' : '') + '</span></div>' +
      '<div class="prow__sz">' + p.L + ' × ' + p.W + ' × ' + p.T + '</div>' +
      '<div class="prow__m">' + p.steel + '</div>' +
      '<div class="prow__m">' + (holesText(p) || '—') + '</div>' +
      '<button class="pbtn pbtn--add' + (inCart ? ' is-in' : '') + '" type="button" data-add="' + p.id + '">' + (inCart ? 'В заявке ✓' : 'Запросить цену') + '</button>' +
    '</div>';
  }

  function filtered() {
    var tokens = norm(state.q).split(' ').filter(Boolean);
    var list = DATA.filter(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.brand !== 'all' && p.brand !== state.brand) return false;
      return tokens.every(function (t) { return p._hay.indexOf(t) !== -1; });
    });
    var s = state.sort;
    if (s !== 'order') list.sort(function (a, b) {
      return s === 'lenAsc' ? a.L - b.L : s === 'lenDesc' ? b.L - a.L : s === 'widAsc' ? a.W - b.W : b.W - a.W;
    });
    return list;
  }

  function renderChips() {
    var counts = { all: DATA.length };
    DATA.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    var h = '<button type="button" class="chip' + (state.cat === 'all' ? ' is-on' : '') + '" data-cat="all">Все <i>' + counts.all + '</i></button>';
    Object.keys(CATS).forEach(function (k) {
      h += '<button type="button" class="chip' + (state.cat === k ? ' is-on' : '') + '" data-cat="' + k + '">' + CATS[k].label + ' <i>' + (counts[k] || 0) + '</i></button>';
    });
    $('#catChips').innerHTML = h;

    var bc = $('#brandChips');
    if (state.cat === 'bucket') {
      var brands = []; DATA.forEach(function (p) { if (p.cat === 'bucket' && brands.indexOf(p.brand) < 0) brands.push(p.brand); });
      bc.hidden = false;
      bc.innerHTML = ['all'].concat(brands).map(function (b) {
        return '<button type="button" class="chip' + (state.brand === b ? ' is-on' : '') + '" data-brand="' + b + '">' + (b === 'all' ? 'Вся техника' : b) + '</button>';
      }).join('');
    } else { bc.hidden = true; bc.innerHTML = ''; }
  }

  function render() {
    renderChips();
    var list = filtered();
    grid.classList.toggle('is-list', state.view === 'list');
    grid.innerHTML = list.map(function (p, i) { return state.view === 'list' ? rowHTML(p, i) : cardHTML(p, i); }).join('');
    empty.hidden = list.length > 0;
    grid.hidden = list.length === 0;
    found.innerHTML = 'Найдено: <b>' + list.length + '</b> из ' + DATA.length + ' ' + plural(DATA.length, ['позиции', 'позиций', 'позиций']).replace('позиции', 'позиций');
    $('#viewGrid').classList.toggle('is-on', state.view === 'grid'); $('#viewGrid').setAttribute('aria-pressed', state.view === 'grid');
    $('#viewList').classList.toggle('is-on', state.view === 'list'); $('#viewList').setAttribute('aria-pressed', state.view === 'list');
  }

  function setCat(c) { state.cat = c; state.brand = 'all'; render(); }

  $('#catChips').addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (b) setCat(b.dataset.cat); });
  $('#brandChips').addEventListener('click', function (e) { var b = e.target.closest('[data-brand]'); if (b) { state.brand = b.dataset.brand; render(); } });
  var qTimer;
  $('#q').addEventListener('input', function (e) { clearTimeout(qTimer); var v = e.target.value; qTimer = setTimeout(function () { state.q = v; render(); }, 120); });
  $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('#viewGrid').addEventListener('click', function () { state.view = 'grid'; store.set('rpt-view', 'grid'); render(); });
  $('#viewList').addEventListener('click', function () { state.view = 'list'; store.set('rpt-view', 'list'); render(); });
  $('#resetFilters').addEventListener('click', function () { state.cat = 'all'; state.brand = 'all'; state.q = ''; state.sort = 'order'; $('#q').value = ''; $('#sort').value = 'order'; render(); });

  /* ссылки вида data-filter="carbide" из других блоков */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-filter]');
    if (a) setCat(a.dataset.filter);
  });

  /* =====================================================
     Заявка (корзина)
     ===================================================== */
  var drawer = $('#drawer'), scrim = $('#scrim'), cartBtn = $('#cartBtn'), toastEl = $('#toast'), toastT;
  drawer.inert = true;

  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }
  function saveCart() { store.set('rpt-cart', JSON.stringify(cart)); }
  function cartLines() { return Object.keys(cart).map(function (id) { return { p: byId[id], q: cart[id] }; }); }

  function renderCart() {
    var lines = cartLines();
    $('#cartCount').textContent = lines.length;
    cartBtn.classList.toggle('has-items', lines.length > 0);
    drawer.classList.toggle('has-items', lines.length > 0);
    $('#dList').innerHTML = lines.map(function (l) {
      return '<div class="ditem"><div class="ditem__img">' + mediaOf(l.p, 'd') + '</div>' +
        '<div><b>' + l.p.title + '</b><small>' + l.p.L + ' × ' + l.p.W + ' × ' + l.p.T + ' · ' + l.p.steel + '</small></div>' +
        '<div class="qty" data-id="' + l.p.id + '"><button type="button" data-q="-1" aria-label="Меньше">−</button><span>' + l.q + '</span><button type="button" data-q="1" aria-label="Больше">+</button></div></div>';
    }).join('');
    // синхронизировать кнопки в каталоге и модальном окне
    $$('[data-add]').forEach(function (b) {
      var on = !!cart[b.dataset.add];
      b.classList.toggle('is-in', on);
      b.textContent = on ? 'В заявке ✓' : 'Запросить цену';
    });
    if (modalId) updateModalBtn();
  }
  function addToCart(id) {
    if (cart[id]) { openDrawer(); return; }
    cart[id] = 1; saveCart(); renderCart();
    cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump');
    toast('Добавлено в заявку: ' + byId[id].L + '×' + byId[id].W + '×' + byId[id].T);
  }
  function openDrawer() {
    scrim.hidden = false; drawer.inert = false; drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () { drawer.classList.add('is-open'); });
    document.body.style.overflow = 'hidden';
    $('#dClose').focus();
  }
  function closeDrawer() {
    drawer.classList.remove('is-open'); drawer.inert = true; drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true;
    if (!modal.open) document.body.style.overflow = '';
  }
  cartBtn.addEventListener('click', openDrawer);
  $('#dClose').addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  $('#dList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]'); if (!b) return;
    var id = b.parentElement.dataset.id; cart[id] = (cart[id] || 1) + (+b.dataset.q);
    if (cart[id] <= 0) delete cart[id];
    saveCart(); renderCart();
  });
  $('#dClear').addEventListener('click', function () { cart = {}; saveCart(); renderCart(); });

  function cartMessage() {
    return 'Здравствуйте! Прошу сообщить цену и сроки на:\n' + cartLines().map(function (l, i) {
      return (i + 1) + '. ' + l.p.full + ' — ' + l.q + ' шт.';
    }).join('\n');
  }
  $('#dSend').addEventListener('click', function () {
    closeDrawer();
    var f = $('#form');
    f.subject.value = 'Запрос цены: ' + cartLines().length + ' ' + plural(cartLines().length, ['позиция', 'позиции', 'позиций']);
    f.message.value = cartMessage();
    $('#contacts').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(function () { f.name.focus({ preventScroll: true }); }, 700);
    toast('Заявка перенесена в форму — укажите контакты');
  });

  /* делегирование в каталоге */
  grid.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]');
    if (add) { e.stopPropagation(); addToCart(add.dataset.add); return; }
    var card = e.target.closest('[data-id]');
    if (card) openModal(card.dataset.id);
  });
  grid.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id]')) { e.preventDefault(); openModal(e.target.dataset.id); }
  });

  /* =====================================================
     Карточка позиции (модальное окно)
     ===================================================== */
  var modal = $('#modal'), modalId = null;
  function specRow(k, v, cls) { return v ? '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }

  function openModal(id) {
    var p = byId[id]; modalId = id;
    var cat = CATS[p.cat];
    $('#mCat').textContent = cat.label + (p.brand && p.cat === 'bucket' && p.brand !== 'Ковш' ? ' · ' + p.brand : '');
    $('#mTitle').textContent = p.title + ' ' + p.L + '×' + p.W + '×' + p.T;
    $('#mFull').textContent = p.full;
    var resource = p.cat === 'carbide' ? (p.edge === 'carbide5' ? '2000–3000 км' : 'до 10 000 км') : cat.resource;
    $('#mSpecs').innerHTML =
      specRow('Длина', p.L + ' мм') + specRow('Ширина', p.W + ' мм') + specRow('Толщина', p.T + ' мм') +
      specRow(p.cat === 'carbide' ? 'Вставка' : 'Сталь', p.steel, 'half') +
      specRow('Кромка', EDGE[p.edge] + (p.note ? ' · ' + p.note : ''), 'half') +
      specRow('Отверстия', holesFull(p), 'wide') +
      specRow('Артикул / модель', p.art, 'half') +
      specRow('Ресурс', resource, p.art ? 'half' : 'wide');
    $('#mText').textContent = cat.text;

    var slides = p.photos.map(function (src, i) { return { t: 'img', src: src, label: 'Фото ' + (i + 1) }; });
    if (p.render) slides.push({ t: 'render', src: p.render, label: '3D' });
    slides.push({ t: 'bp', label: 'Схема' });
    var main = $('#mMain'), th = $('#mThumbs');
    function show(i) {
      var s = slides[i];
      main.innerHTML = s.t === 'bp' ? blueprint(p, 'm') : '<img class="' + (s.t === 'render' ? 'is-render' : '') + '" src="' + s.src + '" alt="' + p.title + '">';
      $$('button', th).forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
    }
    th.innerHTML = slides.map(function (s, i) {
      return '<button type="button" data-i="' + i + '" aria-label="' + s.label + '">' + (s.t === 'bp' ? '<span class="t-bp" style="display:grid;height:100%">Схема</span>' : '<img src="' + s.src + '" alt="" loading="lazy">') + '</button>';
    }).join('');
    th.onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i); };
    show(0);
    updateModalBtn();
    if (!modal.open) modal.showModal();
    document.body.style.overflow = 'hidden';
    modal.querySelector('.modal__in').scrollTop = 0;
  }
  function updateModalBtn() {
    if (!modalId) return;
    $('#mAdd').textContent = cart[modalId] ? 'В заявке ✓ Открыть заявку' : 'Запросить цену';
  }
  $('#mAdd').addEventListener('click', function () {
    if (cart[modalId]) { modal.close(); openDrawer(); return; }
    addToCart(modalId);
  });
  $('#mClose').addEventListener('click', function () { modal.close(); });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });
  modal.addEventListener('close', function () { modalId = null; if (drawer.inert) document.body.style.overflow = ''; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!drawer.inert) closeDrawer(); setMenu(false); }
  });

  /* =====================================================
     Форма
     ===================================================== */
  var form = $('#form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true;
    ['name', 'contact'].forEach(function (n) {
      var el = form[n], bad = !el.value.trim();
      el.closest('.field').classList.toggle('err', bad);
      if (bad) ok = false;
    });
    if (!ok) { toast('Укажите имя и телефон или e-mail'); return; }

    var payload = { name: form.name.value.trim(), contact: form.contact.value.trim(), subject: form.subject.value.trim() || 'Заявка с сайта', message: form.message.value.trim(), website: form.website.value };
    var btn = form.querySelector('button[type=submit]'), okText = $('#formOk p');
    function viaMail() {
      var body = payload.message + '\n\n— ' + payload.name + '\nКонтакт: ' + payload.contact;
      window.location.href = 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent(payload.subject) + '&body=' + encodeURIComponent(body);
      okText.innerHTML = 'Открылось письмо для ' + CONFIG.email + ' — отправьте его. Если не открылось, позвоните: <a href="tel:+79112869993">+7 (911) 286-99-93</a>.';
      $('#formOk').hidden = false;
    }

    if (!CONFIG.formEndpoint) { viaMail(); return; }
    btn.disabled = true; btn.textContent = 'Отправляем…';
    fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.r.ok && x.j.ok) {
          okText.innerHTML = 'Заявка отправлена. Мы свяжемся с вами в рабочее время. Срочно? Позвоните: <a href="tel:+79112869993">+7 (911) 286-99-93</a>.';
          $('#formOk').hidden = false; form.reset();
        } else if (x.r.status === 429) toast('Заявка уже отправлена — подождите несколько секунд');
        else throw new Error('server');
      })
      .catch(viaMail)                       /* сервер недоступен — запасной путь через почтовую программу */
      .then(function () { btn.disabled = false; btn.textContent = 'Отправить'; });
  });
  $$('input,textarea', form).forEach(function (el) { el.addEventListener('input', function () { el.closest('.field').classList.remove('err'); }); });
  $('#formOk').addEventListener('click', function () { this.hidden = true; });

  /* Режим работы: подсветить сегодняшний день (по Москве) */
  (function () {
    var map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }, d;
    try { d = map[new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Europe/Moscow' })]; } catch (e) { d = new Date().getDay(); }
    $$('#hours tr').forEach(function (tr) { if (tr.dataset.d.split(',').indexOf(String(d)) !== -1) tr.classList.add('today'); });
  })();

  $('#year').textContent = new Date().getFullYear();

  render();
  renderCart();
})();
