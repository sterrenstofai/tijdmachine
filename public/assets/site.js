(function () {
  'use strict';
  var doc = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };

  /* De dag in twaalf tegels: elke twee uur een klus die het systeem doet. */
  var DAG = [
    ['00:00', 'Back-up gedraaid',     'linear-gradient(160deg,#141033,#2a2470)', '#fff'],
    ['02:00', 'Voorraad bijgewerkt',  'linear-gradient(160deg,#1c1850,#3d55ff)', '#fff'],
    ['04:00', 'Rapportage klaargezet','linear-gradient(160deg,#3d55ff,#8f7fe0)', '#fff'],
    ['06:00', 'Planning gemaakt',     'linear-gradient(160deg,#9db7ee,#f6c7a6)', '#020108'],
    ['08:00', 'Orders ingelezen',     'linear-gradient(160deg,#a9cdee,#f7d9bd)', '#020108'],
    ['10:00', 'Offerte verstuurd',    'linear-gradient(160deg,#6db4ea,#cfe8f7)', '#020108'],
    ['12:00', 'Vraag beantwoord',     'linear-gradient(160deg,#2f86d9,#8cc8f0)', '#fff'],
    ['14:00', 'Factuur geboekt',      'linear-gradient(160deg,#3c93dc,#a8d2ee)', '#fff'],
    ['16:00', 'Levering ingepland',   'linear-gradient(160deg,#4aa3d8,#c9b08a)', '#fff'],
    ['18:00', 'Dag samengevat',       'linear-gradient(160deg,#6f9bb0,#e48a2c)', '#fff'],
    ['20:00', 'Mail gesorteerd',      'linear-gradient(160deg,#e07a3a,#7a4fb0)', '#fff'],
    ['22:00', 'Bestelling geplaatst', 'linear-gradient(160deg,#5a3fa8,#1f1a55)', '#fff']
  ];

  var dial = $('#dial');
  if (dial) {
    DAG.forEach(function (d, i) {
      var t = document.createElement('div');
      t.className = 'tile';
      t.style.setProperty('--i', i);
      t.style.setProperty('--g', d[2]);
      t.style.setProperty('--c', d[3]);
      t.innerHTML = '<div class="tile__in"><span class="tile__h">' + d[0] + '</span><span class="tile__t">' + d[1] + '</span></div>';
      dial.appendChild(t);
    });
  }

  function nlTijd() {
    try {
      var p = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var h = 0, m = 0;
      p.forEach(function (x) { if (x.type === 'hour') h = +x.value % 24; if (x.type === 'minute') m = +x.value; });
      return [h, m];
    } catch (e) { var d = new Date(); return [d.getHours(), d.getMinutes()]; }
  }
  function twee(n) { return (n < 10 ? '0' : '') + n; }

  /* Gedeeld met de WebGL-wijzerplaat (dial-gl.js) */
  var TM = window.TM = { dag: DAG, tijd: nlTijd, gl: false, sync: function () { vorige = ''; klok(); } };

  var vorige = '';
  function klok() {
    var t = nlTijd(), txt = twee(t[0]) + ':' + twee(t[1]);
    if (txt === vorige) return;
    vorige = txt;
    var uren = t[0] + t[1] / 60;
    var hand = $('#hand'); if (hand) hand.style.setProperty('--hand', (uren / 24 * 360) + 'deg');
    if (!TM.gl) { var nu = $('#nu'); if (nu) nu.textContent = txt; }
    var idx = Math.floor(t[0] / 2);
    if (dial) [].forEach.call(dial.children, function (el, i) { el.classList.toggle('is-nu', i === idx); });
    stippen(txt);
  }

  /* Stippenklok in de voet */
  var FONT = {
    '0': ['01110','10001','10011','10101','11001','10001','01110'],
    '1': ['00100','01100','00100','00100','00100','00100','01110'],
    '2': ['01110','10001','00001','00010','00100','01000','11111'],
    '3': ['11110','00001','00001','01110','00001','00001','11110'],
    '4': ['00010','00110','01010','10010','11111','00010','00010'],
    '5': ['11111','10000','11110','00001','00001','10001','01110'],
    '6': ['00110','01000','10000','11110','10001','10001','01110'],
    '7': ['11111','00001','00010','00100','01000','01000','01000'],
    '8': ['01110','10001','10001','01110','10001','10001','01110'],
    '9': ['01110','10001','10001','01111','00001','00010','01100'],
    ':': ['0','0','1','0','1','0','0']
  };
  var laatste = '--:--';
  function stippen(txt) {
    if (txt) laatste = txt;
    var c = $('#dots'); if (!c || !c.getContext) return;
    var w = c.clientWidth || c.parentNode.clientWidth; if (!w) return;
    var stap = w < 600 ? 14 : 27, rijen = 11;
    var kol = Math.floor(w / stap), h = rijen * stap;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    var x = c.getContext('2d'); x.scale(dpr, dpr);
    var aan = {}, breed = 0, tekens = laatste.split('');
    tekens.forEach(function (ch) { breed += (FONT[ch] ? FONT[ch][0].length : 0) + 1; }); breed -= 1;
    var start = Math.max(0, Math.floor((kol - breed) / 2)), kx = start;
    tekens.forEach(function (ch) {
      var g = FONT[ch]; if (!g) return;
      for (var r = 0; r < 7; r++) for (var k = 0; k < g[r].length; k++) if (g[r][k] === '1') aan[(kx + k) + ',' + (r + 2)] = 1;
      kx += g[0].length + 1;
    });
    var cs = getComputedStyle(doc), ink = cs.getPropertyValue('--ink').trim() || '#000';
    var off = (w - (kol - 1) * stap) / 2, rad = stap * 0.27;
    for (var r2 = 0; r2 < rijen; r2++) for (var k2 = 0; k2 < kol; k2++) {
      x.beginPath();
      x.arc(off + k2 * stap, stap / 2 + r2 * stap, rad, 0, 6.2832);
      x.globalAlpha = aan[k2 + ',' + r2] ? 1 : 0.14;
      x.fillStyle = ink; x.fill();
    }
  }

  klok();
  setInterval(klok, 1000);
  var rs; window.addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(function () { stippen(); }, 150); });

  /* Scrollpercentage en draaiende wijzerplaat */
  var pct = $('#pct'), tik = false;
  var zeg = [].slice.call(document.querySelectorAll('.say__list li'));
  function scrol() {
    tik = false;
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.scrollY || 0;
    doc.classList.toggle('is-scrolled', y > 80);
    if (pct) pct.textContent = max > 0 ? Math.round(Math.min(1, Math.max(0, y / max)) * 100) : 0;
    if (dial && !TM.gl && y < window.innerHeight * 1.2) {
      dial.style.setProperty('--rot', (y * 0.06).toFixed(1) + 'deg');
    }
    if (zeg.length) {
      var mid = window.innerHeight * 0.5, beste = -1, afstand = 1e9;
      zeg.forEach(function (li, i) { var b = li.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < afstand) { afstand = d; beste = i; } });
      zeg.forEach(function (li, i) { li.classList.toggle('is-on', i === beste); });
    }
  }
  window.addEventListener('scroll', function () { if (!tik) { tik = true; requestAnimationFrame(scrol); } }, { passive: true });
  scrol();

  /* Dag en nacht */
  var knop = $('.pill__theme');
  if (knop) knop.addEventListener('click', function () {
    var nacht = doc.dataset.theme === 'nacht';
    if (nacht) delete doc.dataset.theme; else doc.dataset.theme = 'nacht';
    try { if (nacht) localStorage.removeItem('tm-thema'); else localStorage.setItem('tm-thema', 'nacht'); } catch (e) {}
    stippen();
  });

  /* Uitklapmenu: zweven of klikken op desktop, de menuknop op mobiel */
  var mega = $('.mega'), pill = $('.pill'), knoppen = [].slice.call(document.querySelectorAll('[data-mega], .pill__menu')), dicht;
  function menu(open) {
    clearTimeout(dicht);
    doc.classList.toggle('menu-open', open);
    knoppen.forEach(function (k) { k.setAttribute('aria-expanded', open ? 'true' : 'false'); });
  }
  if (mega && pill) {
    var zweeft = window.matchMedia && window.matchMedia('(hover:hover) and (min-width:861px)').matches;
    knoppen.forEach(function (k) {
      k.addEventListener('click', function () { menu(zweeft && k.hasAttribute('data-mega') ? true : !doc.classList.contains('menu-open')); });
      if (zweeft && k.hasAttribute('data-mega')) k.addEventListener('mouseenter', function () { menu(true); });
    });
    if (zweeft) [pill, mega].forEach(function (el) {
      el.addEventListener('mouseenter', function () { clearTimeout(dicht); });
      el.addEventListener('mouseleave', function () { dicht = setTimeout(function () { menu(false); }, 220); });
    });
    mega.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) menu(false); });
    document.addEventListener('click', function (e) { if (doc.classList.contains('menu-open') && e.target.closest && !e.target.closest('.pill, .mega')) menu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
  }

  /* Verschijnen bij scrollen */
  var rv = [].slice.call(document.querySelectorAll('.rv'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('is-in'); });
})();
