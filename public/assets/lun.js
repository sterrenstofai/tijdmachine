/* Lun: buiten waait het, binnen is het rustig.
   Wind stroomt om een beschutte kern. Wat het bedrijf weet, waait naar binnen en blijft daar.
   Eén canvas per [data-lun]. Zonder beweging (voorkeur van de bezoeker) één stilstaand beeld. */
(function () {
  'use strict';
  var doeken = [].slice.call(document.querySelectorAll('canvas[data-lun]'));
  if (!doeken.length || !doeken[0].getContext) return;
  var rustig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NAMEN = ['Offerte', 'Mail', 'Uren', 'Factuur', 'Agenda', 'Handboek', 'Asana', 'Moneybird', 'Prijslijst', 'Notulen', 'Planning', 'Verlof', 'Briefing', 'Contract'];

  function scene(cv) {
    var c = cv.getContext('2d'), W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0;
    var wind = [], kern = [], kaartjes = [], storm = 0, gloed = 0, actief = false, raf = 0, t0 = 0, volgende = 0, beurt = 0;
    var mx = -9999, my = -9999;
    var namen = cv.dataset.namen ? cv.dataset.namen.split(',') : NAMEN;

    function maat() {
      var q = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, q.width); H = Math.max(1, q.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      var smal = W < 720;
      cx = W * (smal ? .5 : parseFloat(cv.dataset.x || '.72'));
      cy = smal ? Math.min(H * .3, 190) : H * .5;
      R = smal ? Math.min(W * .3, 130) : Math.min(H * .34, W * .17);
      var n = Math.round(Math.min(520, W * H / 2600));
      wind = []; for (var i = 0; i < n; i++) wind.push(nieuw({}, true));
      kern = []; var m = smal ? 240 : 380;
      for (i = 0; i < m; i++) {
        var u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.pow(Math.random(), .62), s = Math.sqrt(1 - u * u);
        kern.push({ x: s * Math.cos(a) * r, y: u * r, z: s * Math.sin(a) * r, g: .5 + Math.random() * 1.3, w: Math.random() < .3 });
      }
      c.fillStyle = '#0a0c11'; c.fillRect(0, 0, W, H);
    }
    function nieuw(p, overal) {
      p.x = overal ? Math.random() * W : -20; p.y = Math.random() * H;
      p.v = .6 + Math.random() * 1.5; p.a = .1 + Math.random() * .3; p.px = p.x; p.py = p.y;
      return p;
    }
    function kaartje() {
      var naam = namen[beurt++ % namen.length], boven = Math.random() < .5;
      kaartjes.push({ naam: naam, x: -90, y: cy + (boven ? -1 : 1) * (R * .5 + Math.random() * Math.min(H * .34, R * 1.5)), v: .55 + Math.random() * .35, a: 0, s: 1 });
    }
    function rond(x, y, w, h, r) {
      c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    function teken(t) {
      var dt = Math.min(2.2, (t - t0) / 16.7 || 1); t0 = t;
      storm += (0 - storm) * .02 * dt; gloed += (0 - gloed) * .03 * dt;
      // spoor laten uitdoven
      c.fillStyle = 'rgba(10,12,17,.2)'; c.fillRect(0, 0, W, H);
      // warme gloed in de kern
      var g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5);
      g.addColorStop(0, 'rgba(232,138,60,' + (.16 + gloed * .14) + ')'); g.addColorStop(.6, 'rgba(232,138,60,.035)'); g.addColorStop(1, 'rgba(232,138,60,0)');
      c.fillStyle = g; c.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);

      // wind: stroming om een cilinder, zodat het binnen windstil blijft
      var U = 1 + storm * 3.2, Rw = R * 1.12, R2 = Rw * Rw;
      c.lineCap = 'round'; c.lineWidth = 1;
      for (var i = 0; i < wind.length; i++) {
        var p = wind[i], dx = p.x - cx, dy = p.y - cy, r2 = dx * dx + dy * dy, r4 = r2 * r2 || 1;
        var vx = 1 - R2 * (dx * dx - dy * dy) / r4, vy = -2 * R2 * dx * dy / r4;
        if (r2 < R2) { nieuw(p, false); continue; }
        // de muis maakt storm: een werveling om de aanwijzer
        var ex = p.x - mx, ey = p.y - my, e2 = ex * ex + ey * ey;
        if (e2 < 26000) { var k = (1 - e2 / 26000) * storm * 2.4; vx += -ey / 160 * k; vy += ex / 160 * k; }
        p.px = p.x; p.py = p.y;
        p.x += vx * p.v * U * 2.3 * dt; p.y += vy * p.v * U * 2.3 * dt;
        c.strokeStyle = 'rgba(186,204,232,' + Math.min(.75, p.a * (1 + storm)) + ')';
        c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x + (p.x - p.px) * 2.5, p.y + (p.y - p.py) * 2.5); c.stroke();
        if (p.x > W + 30 || p.y < -30 || p.y > H + 30) nieuw(p, false);
      }

      // de kern: een bol van stipjes die langzaam draait
      var hoek = t * .00012, co = Math.cos(hoek), si = Math.sin(hoek), puls = 1 + gloed * .06;
      for (i = 0; i < kern.length; i++) {
        var q = kern[i], x = q.x * co - q.z * si, z = q.x * si + q.z * co, d = .72 + z * .28;
        c.fillStyle = q.w ? 'rgba(244,236,224,' + (.25 + d * .5) + ')' : 'rgba(236,142,66,' + (.3 + d * .6) + ')';
        c.beginPath(); c.arc(cx + x * R * .9 * puls, cy + q.y * R * .9 * puls, q.g * d * (W < 720 ? .9 : 1.15), 0, 6.283); c.fill();
      }

      // kaartjes: wat het bedrijf weet waait naar binnen
      if (!rustig && t > volgende && kaartjes.length < (W < 720 ? 3 : 6)) { kaartje(); volgende = t + 900 + Math.random() * 900; }
      c.font = '500 12px "Inter Tight",Helvetica,Arial,sans-serif'; c.textBaseline = 'middle';
      for (i = kaartjes.length - 1; i >= 0; i--) {
        var kq = kaartjes[i], ax = cx - kq.x, ay = cy - kq.y, af = Math.sqrt(ax * ax + ay * ay);
        var trek = Math.max(0, 1 - af / (R * 4.2));           // dichtbij trekt de kern
        kq.x += (1 - trek + ax / af * trek * 1.6) * kq.v * 1.5 * dt; kq.y += ay / af * trek * 1.6 * kq.v * 1.5 * dt;
        if (af < R * .55) { kq.s -= .06 * dt; if (kq.s <= 0) { kaartjes.splice(i, 1); gloed = 1; continue; } }
        else kq.a = Math.min(1, kq.a + .03 * dt);
        var b = c.measureText(kq.naam).width + 22, h = 24, al = kq.a * Math.max(0, kq.s);
        if (W >= 720) al *= Math.max(0, Math.min(1, (kq.x - W * .4) / (W * .1)));   // links staat tekst: daar blijven de kaartjes onzichtbaar
        c.save(); c.translate(kq.x, kq.y); c.scale(Math.max(.2, kq.s), Math.max(.2, kq.s));
        rond(-b / 2, -h / 2, b, h, 12);
        c.fillStyle = 'rgba(18,21,29,' + al * .9 + ')'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,' + al * .22 + ')'; c.stroke();
        c.fillStyle = 'rgba(240,240,244,' + al * .85 + ')'; c.fillText(kq.naam, -b / 2 + 11, 1);
        c.restore();
      }
      if (actief) raf = requestAnimationFrame(teken);
    }

    function start() { if (actief) return; actief = true; t0 = performance.now(); raf = requestAnimationFrame(teken); }
    function stop() { actief = false; cancelAnimationFrame(raf); }

    var blok = cv.parentNode;
    blok.addEventListener('pointermove', function (e) {
      var q = cv.getBoundingClientRect(), nx = e.clientX - q.left, ny = e.clientY - q.top;
      if (mx > -9000) storm = Math.min(1, storm + Math.sqrt((nx - mx) * (nx - mx) + (ny - my) * (ny - my)) / 500);
      mx = nx; my = ny;
    });
    blok.addEventListener('pointerleave', function () { mx = my = -9999; });

    maat();
    if (rustig) {
      // stilstaand beeld: de wind als korte streepjes, de kern erbij
      for (var k = 1; k <= 14; k++) teken(k * 16.7);
      return;
    }
    var tm = 0;
    window.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(maat, 150); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }).observe(cv);
    else start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (cv.getBoundingClientRect().bottom > 0 && cv.getBoundingClientRect().top < innerHeight) start(); });
  }
  doeken.forEach(scene);
})();
