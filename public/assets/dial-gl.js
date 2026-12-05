/* De wijzerplaat in WebGL: twaalf tegels in 3D waar je aan kunt draaien.
   Lukt WebGL niet, of wil de bezoeker minder beweging, dan blijft de gewone wijzerplaat staan. */
(function () {
  'use strict';
  var TM = window.TM;
  var ring = document.getElementById('dial');
  if (!TM || !ring) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var box = ring.parentNode;
  var hand = document.getElementById('hand');
  var nu = document.getElementById('nu');
  var cap = box.querySelector('.dial__cap');
  var capTekst = cap ? cap.textContent : '';
  var DAG = TM.dag, N = DAG.length;
  var EXT = 1.75, CAM = 5, TEGEL = 0.47, PI = Math.PI;

  var inHero = !!(box.closest && box.closest('.hero'));
  var cv = document.createElement('canvas');
  cv.className = 'dial__gl';
  var gl = null;
  try { gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); } catch (e) {}
  if (!gl) return;

  /* ---------- shaders ---------- */
  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  function programma(vs, fs) {
    var a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    var p = gl.createProgram();
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var inf = gl.getActiveUniform(p, i); u[inf.name] = gl.getUniformLocation(p, inf.name); }
    return { p: p, u: u };
  }
  var PROJ = 'vec4 proj(vec4 w){float pw=(' + CAM.toFixed(1) + '-w.z)/' + CAM.toFixed(1) + ';return vec4(w.xy/' + EXT.toFixed(2) + ',-w.z*.15*pw,pw);}';

  var pTegel = programma(
    'attribute vec3 aP;attribute vec3 aN;attribute float aF;uniform mat4 uM;uniform mat4 uR;uniform float uPhi;' +
    'varying vec3 vN;varying vec2 vU;varying float vF;' + PROJ +
    'void main(){vN=(uR*vec4(aN,0.)).xyz;float c=cos(uPhi),s=sin(uPhi);vU=vec2(c*aP.x-s*aP.y,s*aP.x+c*aP.y);vF=aF;gl_Position=proj(uM*vec4(aP,1.));}',
    'precision mediump float;varying vec3 vN;varying vec2 vU;varying float vF;' +
    'uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uInk;uniform vec3 uLight;uniform sampler2D uTex;uniform vec4 uCell;' +
    'uniform float uTime;uniform float uAlpha;uniform float uSeed;uniform float uGlow;' +
    'void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;' +
    'float t=dot(vU,vec2(.342,-.94))+.5;' +
    't+=.11*sin(vU.x*3.1+uTime*.7+uSeed)+.08*sin(vU.y*4.3-uTime*.5+uSeed*1.7)+.05*sin((vU.x+vU.y)*7.+uTime*.9);' +
    'vec3 col=mix(uC1,uC2,clamp(t,0.,1.));' +
    'float ndl=max(dot(n,uLight),0.);vec3 h=normalize(uLight+vec3(0.,0.,1.));' +
    'float sp=pow(max(dot(n,h),0.),48.);float fr=pow(1.-max(n.z,0.),2.);' +
    'col*=.84+.22*ndl;col=mix(col,col*.72,(1.-vF)*.55);col+=sp*(.42-.36*vF)+fr*.14+uGlow*.05;' +
    'float a=texture2D(uTex,uCell.xy+clamp(vU*1.14+.5,0.,1.)*uCell.zw).r*step(.5,vF);col=mix(col,uInk,a);' +
    'gl_FragColor=vec4(col*uAlpha,uAlpha);}'
  );
  var pSchaduw = programma(
    'attribute vec2 aQ;uniform mat4 uM;varying vec2 vQ;' + PROJ + 'void main(){vQ=aQ;gl_Position=proj(uM*vec4(aQ,0.,1.));}',
    'precision mediump float;varying vec2 vQ;uniform float uS;' +
    'void main(){vec2 q=abs(vQ);float d=pow(pow(q.x,4.)+pow(q.y,4.),.25);float a=uS*smoothstep(.98,.28,d);gl_FragColor=vec4(0.,0.,0.,a);}'
  );
  var pGloed = programma(
    'attribute vec2 aQ;varying vec2 vQ;void main(){vQ=aQ*' + EXT.toFixed(2) + ';gl_Position=vec4(aQ,0.,1.);}',
    'precision mediump float;varying vec2 vQ;uniform vec3 uC1;uniform vec3 uC2;uniform vec2 uCtr;uniform float uS;uniform float uTime;' +
    'void main(){vec2 q=vQ-uCtr;float r=length(q);float w=.5+.5*sin(atan(q.y,q.x)*2.+uTime*.35+r*1.4);' +
    'vec3 c=mix(uC1,uC2,w);float a=uS*exp(-r*r*.85)*smoothstep(' + EXT.toFixed(2) + ',1.15,length(vQ));gl_FragColor=vec4(c*a,a);}'
  );
  if (!pTegel || !pSchaduw || !pGloed) return;

  /* ---------- vorm van een tegel: afgeronde plak met een zachte rand ---------- */
  var SEG = 72, H = 0.055, B = 0.04, IN = 0.92, EXP = 4.6;
  var v = [], ix = [];
  function punt(x, y, z, nx, ny, nz, f) { v.push(x, y, z, nx, ny, nz, f); return v.length / 7 - 1; }
  var rand = [];
  for (var s = 0; s < SEG; s++) {
    var th = s / SEG * 2 * PI, c = Math.cos(th), sn = Math.sin(th);
    var x = (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / EXP) * 0.5;
    var y = (sn < 0 ? -1 : 1) * Math.pow(Math.abs(sn), 2 / EXP) * 0.5;
    var nx = (x < 0 ? -1 : 1) * Math.pow(Math.abs(x * 2), EXP - 1), ny = (y < 0 ? -1 : 1) * Math.pow(Math.abs(y * 2), EXP - 1);
    var l = Math.sqrt(nx * nx + ny * ny) || 1;
    rand.push([x, y, nx / l, ny / l]);
  }
  var mid = punt(0, 0, H, 0, 0, 1, 1), achter = punt(0, 0, -H, 0, 0, -1, 0);
  var a1 = [], a2 = [], a3 = [], a4 = [], a5 = [], a6 = [];
  rand.forEach(function (r) {
    a1.push(punt(r[0] * IN, r[1] * IN, H, 0, 0, 1, 1));                 /* voorvlak */
    a2.push(punt(r[0] * IN, r[1] * IN, H, r[2] * .25, r[3] * .25, .97, 1)); /* begin van de rand */
    a3.push(punt(r[0], r[1], H - B, r[2], r[3], .25, 0));               /* einde van de rand */
    a4.push(punt(r[0], r[1], H - B, r[2], r[3], 0, 0));                 /* zijkant boven */
    a5.push(punt(r[0], r[1], -H, r[2], r[3], 0, 0));                    /* zijkant onder */
    a6.push(punt(r[0], r[1], -H, 0, 0, -1, 0));                         /* achtervlak */
  });
  for (var k = 0; k < SEG; k++) {
    var j = (k + 1) % SEG;
    ix.push(mid, a1[k], a1[j]);
    ix.push(a2[k], a3[k], a3[j], a2[k], a3[j], a2[j]);
    ix.push(a4[k], a5[k], a5[j], a4[k], a5[j], a4[j]);
    ix.push(achter, a6[j], a6[k]);
  }
  var bufV = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufV); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  var bufI = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  var bufQ = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufQ); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var locP = gl.getAttribLocation(pTegel.p, 'aP'), locN = gl.getAttribLocation(pTegel.p, 'aN'), locF = gl.getAttribLocation(pTegel.p, 'aF');
  var locQs = gl.getAttribLocation(pSchaduw.p, 'aQ'), locQg = gl.getAttribLocation(pGloed.p, 'aQ');

  /* ---------- kleuren en teksten ---------- */
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  var KL = DAG.map(function (d) { var m = d[2].match(/#[0-9a-f]{6}/gi); return [hex(m[0]), hex(m[1]), hex(d[3].length === 4 ? '#' + d[3][1] + d[3][1] + d[3][2] + d[3][2] + d[3][3] + d[3][3] : d[3])]; });

  var tex = gl.createTexture(), CEL = 512, KOL = 4;
  var smal = window.matchMedia('(max-width:860px)');
  function atlas() {
    var c = document.createElement('canvas'); c.width = c.height = CEL * KOL;
    var x = c.getContext('2d'); if (!x) return;
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff';
    var pad = CEL * 0.14, klein = smal.matches;
    DAG.forEach(function (d, i) {
      var ox = (i % KOL) * CEL, oy = Math.floor(i / KOL) * CEL;
      var fs = CEL * (klein ? 0.26 : 0.2);
      x.font = '500 ' + fs + 'px "Inter Tight",system-ui,sans-serif';
      try { x.letterSpacing = (-fs * 0.04) + 'px'; } catch (e) {}
      x.globalAlpha = 1;
      if (klein) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d[0], ox + CEL / 2, oy + CEL / 2); return; }
      x.textAlign = 'left'; x.textBaseline = 'top';
      x.fillText(d[0], ox + pad, oy + pad);
      var ts = CEL * 0.092, breed = CEL - pad * 2, regels = [], regel = '';
      x.font = '500 ' + ts + 'px "Inter Tight",system-ui,sans-serif';
      try { x.letterSpacing = '0px'; } catch (e) {}
      d[1].split(' ').forEach(function (w) {
        var p = regel ? regel + ' ' + w : w;
        if (regel && x.measureText(p).width > breed * 0.62) { regels.push(regel); regel = w; } else regel = p;
      });
      if (regel) regels.push(regel);
      x.globalAlpha = 0.9; x.textBaseline = 'alphabetic';
      regels.forEach(function (r, n) { x.fillText(r, ox + pad, oy + CEL - pad - (regels.length - 1 - n) * ts * 1.15 - ts * 0.15); });
    });
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  atlas();
  if (document.fonts && document.fonts.load) document.fonts.load('500 40px "Inter Tight"').then(atlas, function () {});
  if (smal.addEventListener) smal.addEventListener('change', atlas);

  /* ---------- matrices (kolomsgewijs) ---------- */
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function rx(t) { var c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
  function ry(t) { var c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
  function rz(t) { var c = Math.cos(t), s = Math.sin(t); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function tr(x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; }
  function sc(s) { return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]; }

  /* ---------- toestand ---------- */
  var off = 0, snel = 0, doel = null, sleept = false, laatst = -1e9;
  var px = 0, py = 0, tx = 0, ty = 0, muisBinnen = false, laatsteMuis = -1e9;
  var ux = 9, uy = 9, zweef = -1;
  var pop = [], popV = [], flap = [], flapV = [], zw = [], hoeken = [];
  for (var i0 = 0; i0 < N; i0++) { pop.push(0); popV.push(0); flap.push(0); flapV.push(0); zw.push(0); hoeken.push(0); }
  var draai = 0, start = null, vorig = 0, zichtbaar = true, loopt = false, dood = false;
  var toonTijd = '', toonCap = '';

  function nuUren() {
    var t = TM.tijd(), d = new Date();
    return t[0] + t[1] / 60 + d.getSeconds() / 3600;
  }
  function naarEenheid(e) {
    var r = box.getBoundingClientRect(), half = cv.clientWidth / 2 || 1;
    return [(e.clientX - r.left) / half * EXT, -(e.clientY - r.top) / half * EXT];
  }
  function tegelOp(x, y) {
    var beste = -1, afst = 0.3;
    for (var i = 0; i < N; i++) {
      var dx = x - Math.sin(hoeken[i]), dy = y - Math.cos(hoeken[i]), d = Math.sqrt(dx * dx + dy * dy);
      if (d < afst) { afst = d; beste = i; }
    }
    return beste;
  }

  window.addEventListener('pointermove', function (e) {
    var u = naarEenheid(e);
    ux = u[0]; uy = u[1];
    px = Math.max(-1, Math.min(1, ux / 2.6)); py = Math.max(-1, Math.min(1, uy / 2.6));
    muisBinnen = e.pointerType === 'mouse'; laatsteMuis = performance.now();
    if (!sleept) zweef = muisBinnen ? tegelOp(ux, uy) : -1;
  }, { passive: true });

  var dHoek = 0, dX = 0, dY = 0, dT = 0, bewogen = 0;
  cv.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    var u = naarEenheid(e), r = Math.sqrt(u[0] * u[0] + u[1] * u[1]);
    if (r < 0.36 || r > 1.7) return;
    sleept = true; doel = null; bewogen = 0; dX = e.clientX; dY = e.clientY; dT = performance.now();
    dHoek = Math.atan2(u[0], u[1]); snel = 0;
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', function (e) {
    if (!sleept) return;
    var u = naarEenheid(e), h = Math.atan2(u[0], u[1]), d = h - dHoek;
    if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI;
    dHoek = h; off += d / (2 * PI) * 24;
    bewogen = Math.max(bewogen, Math.abs(e.clientX - dX) + Math.abs(e.clientY - dY));
    laatst = performance.now();
  });
  function los(e) {
    if (!sleept) return;
    sleept = false; laatst = performance.now();
    if (e && e.type === 'pointerup' && bewogen < 8 && performance.now() - dT < 500) {
      var u = naarEenheid(e), i = tegelOp(u[0], u[1]);
      if (i >= 0) {
        var T = nuUren() + off, w = i * 2 + 1 - (((T % 24) + 24) % 24);
        if (w > 12) w -= 24; if (w < -12) w += 24;
        doel = off + w; snel = 0;
      }
    }
  }
  cv.addEventListener('pointerup', los);
  cv.addEventListener('pointercancel', los);
  cv.addEventListener('lostpointercapture', function () { sleept = false; });

  /* ---------- tekenen ---------- */
  function maat() {
    var w = cv.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2), b = Math.round(w * dpr);
    if (b && cv.width !== b) { cv.width = cv.height = b; }
    gl.viewport(0, 0, cv.width, cv.height);
  }
  function veer(x, vv, doelw, k, c, dt) { vv += (k * (doelw - x) - c * vv) * dt; return [x + vv * dt, vv]; }

  function beeld(nu0) {
    loopt = false;
    if (dood) return;
    if (start === null) { start = nu0; vorig = nu0; }
    var dt = Math.min(0.05, (nu0 - vorig) / 1000); vorig = nu0;
    var tijd = (nu0 - start) / 1000;
    maat();

    /* de tijd waar je aan draait */
    var voor = off;
    if (!sleept) {
      if (doel !== null) {
        off += (doel - off) * (1 - Math.exp(-5 * dt));
        if (Math.abs(doel - off) < 0.004) { off = doel; if (doel === 0) doel = null; }
      } else {
        off += snel * dt; snel *= Math.exp(-2.6 * dt);
        if (Math.abs(snel) > 0.4) laatst = nu0;
      }
      if (off !== 0 && doel !== 0 && nu0 - laatst > 4500) { off -= 24 * Math.round(off / 24); doel = 0; }
    }
    if (dt > 0) {
      var m = (off - voor) / dt;
      if (sleept) snel += (m - snel) * Math.min(1, dt * 14);
      draai += (Math.max(-0.5, Math.min(0.5, m * 0.012)) - draai) * (1 - Math.exp(-7 * dt));
    }
    var T = (((nuUren() + off) % 24) + 24) % 24, idx = Math.floor(T / 2) % N;
    var uu = Math.floor(T), mm = Math.floor((T - uu) * 60);
    var txt = (uu < 10 ? '0' : '') + uu + ':' + (mm < 10 ? '0' : '') + mm;
    if (txt !== toonTijd && nu) { nu.textContent = txt; toonTijd = txt; }
    var c = Math.abs(off) > 0.03 ? DAG[idx][1] : capTekst;
    if (c !== toonCap && cap) { cap.textContent = c; toonCap = c; }
    if (hand) hand.style.transform = 'rotate(' + (T / 24 * 360).toFixed(2) + 'deg)';

    /* kantelen met de muis, of rustig vanzelf */
    var stil = nu0 - laatsteMuis > 3000 || !muisBinnen;
    var gx = stil ? Math.sin(tijd * 0.5) * 0.35 : px, gy = stil ? Math.cos(tijd * 0.4) * 0.3 : py;
    tx += (gx - tx) * (1 - Math.exp(-4 * dt)); ty += (gy - ty) * (1 - Math.exp(-4 * dt));
    var kantel = mul(rx(ty * 0.34), ry(tx * 0.38));
    var licht = [tx * 0.55, ty * 0.55 + 0.45, 1], ll = Math.sqrt(licht[0] * licht[0] + licht[1] * licht[1] + 1);
    licht = [licht[0] / ll, licht[1] / ll, 1 / ll];

    var nacht = document.documentElement.dataset.theme === 'nacht';
    var rol = (inHero ? (window.scrollY || 0) * 0.06 * PI / 180 : 0) + draai;
    var fl = Math.max(-0.55, Math.min(0.55, snel * 0.022));

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    /* gloed in de kleur van het uur */
    var fr = T / 2 - Math.floor(T / 2), k1 = KL[idx], k2 = KL[(idx + 1) % N];
    function meng(a, b) { return [a[0] + (b[0] - a[0]) * fr, a[1] + (b[1] - a[1]) * fr, a[2] + (b[2] - a[2]) * fr]; }
    var intro0 = Math.min(1, tijd / 1.4);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(pGloed.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufQ);
    gl.enableVertexAttribArray(locQg); gl.vertexAttribPointer(locQg, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(pGloed.u.uC1, meng(k1[0], k2[0])); gl.uniform3fv(pGloed.u.uC2, meng(k1[1], k2[1]));
    gl.uniform2f(pGloed.u.uCtr, tx * 0.25, ty * 0.25);
    gl.uniform1f(pGloed.u.uS, (nacht ? 0.5 : 0.34) * intro0); gl.uniform1f(pGloed.u.uTime, tijd);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    /* per tegel de stand uitrekenen */
    var st = [];
    for (var i = 0; i < N; i++) {
      var e = Math.max(0, Math.min(1, (tijd - 0.15 - i * 0.055) / 0.9)); e = 1 - Math.pow(1 - e, 3);
      var pv = veer(pop[i], popV[i], i === idx ? 1 : 0, 170, 15, dt); pop[i] = pv[0]; popV[i] = pv[1];
      var fv = veer(flap[i], flapV[i], fl, 90 + i * 6, 11, dt); flap[i] = fv[0]; flapV[i] = fv[1];
      zw[i] += ((i === zweef ? 1 : 0) - zw[i]) * (1 - Math.exp(-12 * dt));
      var a = i * PI / 6 + rol - (1 - e) * 0.7, r = 1 - (1 - e) * 0.45;
      hoeken[i] = a;
      var phi = -(a + 14 * PI / 180), rad = PI / 2 - a;
      var s = TEGEL * (0.6 + 0.4 * e) * (1 + 0.16 * pop[i] + 0.06 * zw[i]);
      var z = pop[i] * 0.2 + zw[i] * 0.12 + 0.025 * Math.sin(tijd * 0.9 + i * 1.3);
      var X = r * Math.sin(a), Y = r * Math.cos(a);
      var R = mul(mul(mul(rz(rad), rx(flap[i] + zw[i] * 0.18)), rz(-rad)), rz(phi));
      st.push({ e: e, phi: phi, s: s, x: X, y: Y, z: z, R: R });
    }

    /* schaduwen */
    if (!nacht) {
      gl.useProgram(pSchaduw.p);
      gl.enableVertexAttribArray(locQs); gl.vertexAttribPointer(locQs, 2, gl.FLOAT, false, 0, 0);
      for (i = 0; i < N; i++) {
        var q = st[i];
        var Ms = mul(kantel, mul(tr(q.x + 0.015, q.y - 0.05 - 0.07 * pop[i], -0.08), mul(rz(q.phi), sc(q.s * (1.02 + 0.1 * pop[i])))));
        gl.uniformMatrix4fv(pSchaduw.u.uM, false, Ms);
        gl.uniform1f(pSchaduw.u.uS, q.e * (0.12 + 0.13 * pop[i] + 0.06 * zw[i]));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disableVertexAttribArray(locQs);
    }

    /* tegels */
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(pTegel.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufV); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufI);
    gl.enableVertexAttribArray(locP); gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(locN); gl.vertexAttribPointer(locN, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(locF); gl.vertexAttribPointer(locF, 1, gl.FLOAT, false, 28, 24);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pTegel.u.uTex, 0);
    gl.uniform3fv(pTegel.u.uLight, licht); gl.uniform1f(pTegel.u.uTime, tijd);
    for (i = 0; i < N; i++) {
      q = st[i];
      if (q.e <= 0) continue;
      gl.uniformMatrix4fv(pTegel.u.uM, false, mul(kantel, mul(tr(q.x, q.y, q.z), mul(q.R, sc(q.s)))));
      gl.uniformMatrix4fv(pTegel.u.uR, false, mul(kantel, q.R));
      gl.uniform1f(pTegel.u.uPhi, q.phi);
      gl.uniform3fv(pTegel.u.uC1, KL[i][0]); gl.uniform3fv(pTegel.u.uC2, KL[i][1]); gl.uniform3fv(pTegel.u.uInk, KL[i][2]);
      gl.uniform4f(pTegel.u.uCell, (i % KOL) / KOL, 1 - (Math.floor(i / KOL) + 1) / KOL, 1 / KOL, 1 / KOL);
      gl.uniform1f(pTegel.u.uSeed, i * 1.9); gl.uniform1f(pTegel.u.uAlpha, q.e); gl.uniform1f(pTegel.u.uGlow, pop[i] + zw[i]);
      gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.disableVertexAttribArray(locP); gl.disableVertexAttribArray(locN); gl.disableVertexAttribArray(locF);

    if (!sleept) cv.style.cursor = zweef >= 0 ? 'pointer' : 'grab';
    vraag();
  }
  function vraag() { if (!loopt && zichtbaar && !dood && !document.hidden) { loopt = true; requestAnimationFrame(beeld); } }

  /* ---------- aanzetten ---------- */
  box.insertBefore(cv, box.firstChild);
  box.classList.add('has-gl');
  TM.gl = true;
  var noot = document.querySelector('.hero__note');
  if (noot) noot.textContent = 'Sleep aan de klok. Zo ziet een dag eruit als het systeem het handwerk doet.';

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { zichtbaar = es[0].isIntersecting; if (zichtbaar) { vorig = performance.now(); vraag(); } }).observe(cv);
  }
  document.addEventListener('visibilitychange', function () { vorig = performance.now(); vraag(); });
  cv.addEventListener('webglcontextlost', function (e) {
    e.preventDefault(); dood = true; TM.gl = false;
    box.classList.remove('has-gl'); if (cv.parentNode) cv.parentNode.removeChild(cv);
    if (hand) hand.style.transform = ''; if (cap) cap.textContent = capTekst;
    if (TM.sync) TM.sync();
  });
  vraag();
})();
