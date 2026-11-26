/* Neuro-Visual: DNA-Helix (Hero) und Gedanken-Universum (Gedankenraum).
   Reines Canvas 2D, keine externen Abhängigkeiten. Pausiert außerhalb des Sichtfelds
   und zeigt bei "Bewegung reduzieren" ein ruhendes Einzelbild. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MINT = [155, 251, 211], SAGE = [176, 222, 195], AMBER = [232, 186, 112];

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function Scene(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = canvas.getAttribute('data-mode') || 'helix';
    this.t = 0; this.last = 0; this.running = false; this.visible = false;
    this.px = 0; this.py = 0; this.tx = 0; this.ty = 0; // Zeiger (normiert -1..1)
    this.pointerIn = false;
    this.resize();
    this.build();
    var self = this;
    window.addEventListener('resize', function () { self.resize(); self.build(); if (!self.running) self.frame(0); });
    var host = canvas.parentElement;
    host.addEventListener('pointermove', function (ev) {
      var r = canvas.getBoundingClientRect();
      self.tx = ((ev.clientX - r.left) / r.width) * 2 - 1;
      self.ty = ((ev.clientY - r.top) / r.height) * 2 - 1;
      self.mx = ev.clientX - r.left; self.my = ev.clientY - r.top;
      self.pointerIn = true;
    });
    host.addEventListener('pointerleave', function () { self.tx = 0; self.ty = 0; self.pointerIn = false; });
  }

  Scene.prototype.resize = function () {
    var r = this.c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.small = this.w < 700;
  };

  Scene.prototype.build = function () {
    var i, n;
    this.stars = [];
    var starCount = this.small ? 70 : 150;
    for (i = 0; i < starCount; i++) {
      // Teilchen in einer Kugel um das Zentrum
      var u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = Math.cbrt(Math.random());
      var s = Math.sqrt(1 - u * u);
      this.stars.push({ x: s * Math.cos(th) * rr * 1.5, y: u * rr * 1.3, z: s * Math.sin(th) * rr * 1.5,
        tw: Math.random() * Math.PI * 2, sz: rand(0.4, 1.4), v: rand(0.02, 0.07) });
    }
    if (this.mode === 'helix') {
      this.strand = [];
      n = this.small ? 54 : 78;
      this.n = n;
      for (i = 0; i < n; i++) {
        var f = i / (n - 1);
        this.strand.push({ f: f, a: f * Math.PI * 2 * 2.1 });
      }
      this.pulses = [{ s: 0, p: 0, v: 0.12 }, { s: 1, p: 0.45, v: 0.09 }, { s: 0, p: 0.8, v: 0.07 }];
    } else {
      // Fibonacci-Kugel + innere Knoten = Gedanken-Universum
      this.nodes = [];
      n = this.small ? 90 : 150;
      var g = Math.PI * (3 - Math.sqrt(5));
      for (i = 0; i < n; i++) {
        var y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), phi = i * g;
        var k = 0.92 + Math.random() * 0.16;
        this.nodes.push({ x: Math.cos(phi) * rad * k, y: y * k, z: Math.sin(phi) * rad * k });
      }
      var inner = this.small ? 18 : 30;
      for (i = 0; i < inner; i++) {
        var uu = Math.random() * 2 - 1, tt = Math.random() * Math.PI * 2, r2 = rand(0.15, 0.6), s2 = Math.sqrt(1 - uu * uu);
        this.nodes.push({ x: s2 * Math.cos(tt) * r2, y: uu * r2, z: s2 * Math.sin(tt) * r2, inner: true });
      }
      // je Knoten die 3 nächsten Nachbarn verbinden
      this.edges = [];
      var seen = {};
      for (i = 0; i < this.nodes.length; i++) {
        var a = this.nodes[i], best = [];
        for (var j = 0; j < this.nodes.length; j++) {
          if (i === j) continue;
          var b = this.nodes[j], d = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z);
          best.push([d, j]);
        }
        best.sort(function (p, q) { return p[0] - q[0]; });
        for (var m = 0; m < (a.inner ? 4 : 3); m++) {
          var jj = best[m][1], key = i < jj ? i + '-' + jj : jj + '-' + i;
          if (!seen[key]) { seen[key] = 1; this.edges.push([i, jj]); }
        }
      }
      this.signals = [];
      for (i = 0; i < (this.small ? 7 : 12); i++) this.signals.push(this.newSignal());
    }
  };

  Scene.prototype.newSignal = function () {
    return { e: Math.floor(Math.random() * this.edges.length), p: 0, v: rand(0.5, 1.2), warm: Math.random() < 0.3 };
  };

  // 3D -> 2D mit Rotation um Y und X
  Scene.prototype.project = function (x, y, z, ry, rx, cx, cy, scale) {
    var cs = Math.cos(ry), sn = Math.sin(ry);
    var x1 = x * cs - z * sn, z1 = x * sn + z * cs;
    var cx2 = Math.cos(rx), sx2 = Math.sin(rx);
    var y1 = y * cx2 - z1 * sx2, z2 = y * sx2 + z1 * cx2;
    var persp = 3.2 / (3.2 + z2);
    return { x: cx + x1 * scale * persp, y: cy + y1 * scale * persp, z: z2, k: persp };
  };

  Scene.prototype.frame = function (now) {
    var dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0.016;
    this.last = now;
    if (!reduce) this.t += dt;
    this.px += (this.tx - this.px) * 0.05; this.py += (this.ty - this.py) * 0.05;
    var ctx = this.ctx, w = this.w, h = this.h;
    ctx.clearRect(0, 0, w, h);
    if (this.mode === 'helix') this.drawHelix(ctx, w, h, dt);
    else if (this.mode === 'stars') this.drawStars(ctx, this.t * 0.05 + this.px * 0.3, 0.2 + this.py * 0.1, w * 0.68, h * 0.5, Math.max(w, h) * 0.55, null);
    else this.drawCosmos(ctx, w, h, dt);
  };

  Scene.prototype.drawStars = function (ctx, ry, rx, cx, cy, scale, list) {
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      if (!reduce) { s.y -= s.v * 0.016; if (s.y < -1.3) s.y = 1.3; }
      var p = this.project(s.x, s.y, s.z, ry * 0.6, rx, cx, cy, scale);
      var tw = 0.45 + 0.55 * Math.sin(this.t * 1.7 + s.tw);
      ctx.fillStyle = rgba(SAGE, 0.18 + 0.4 * tw * p.k * 0.8);
      ctx.beginPath(); ctx.arc(p.x, p.y, s.sz * p.k, 0, 6.283); ctx.fill();
      if (list) list.push(p);
    }
  };

  Scene.prototype.drawHelix = function (ctx, w, h, dt) {
    var cx = this.small ? w * 0.56 : w * 0.66, cy = this.small ? h * 0.27 : h * 0.52;
    var scale = this.small ? Math.min(h * 0.22, w * 0.42) : Math.min(h * 0.40, w * 0.32);
    var ry = this.t * 0.35 + this.px * 0.6, rx = 0.22 + this.py * 0.18, tilt = -0.30;
    var R = 0.44, H = 1.95, ct = Math.cos(tilt), st = Math.sin(tilt);
    var self = this;
    function pos(f, a, strandIdx) {
      var ang = a + strandIdx * Math.PI;
      var x = Math.cos(ang) * R, z = Math.sin(ang) * R, y = (f - 0.5) * H;
      // schräg stellen (Neigung in der Bildebene)
      var x2 = x * ct - y * st, y2 = x * st + y * ct;
      return self.project(x2, y2, z, ry, rx, cx, cy, scale);
    }
    var starsP = [];
    this.drawStars(ctx, ry, rx, cx, cy, scale * 1.15, starsP);

    var A = [], B = [], i;
    for (i = 0; i < this.strand.length; i++) {
      var s = this.strand[i];
      A.push(pos(s.f, s.a, 0)); B.push(pos(s.f, s.a, 1));
    }
    // Sprossen (Basenpaare)
    for (i = 0; i < A.length; i += 2) {
      var a = A[i], b = B[i], depth = (a.k + b.k) / 2;
      var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      var warm = (i / 2) % 5 === 0;
      g.addColorStop(0, rgba(MINT, 0.10 + 0.35 * (depth - 0.7)));
      g.addColorStop(0.5, rgba(warm ? AMBER : SAGE, 0.25 + 0.5 * (depth - 0.7)));
      g.addColorStop(1, rgba(MINT, 0.10 + 0.35 * (depth - 0.7)));
      ctx.strokeStyle = g; ctx.lineWidth = 1.1 * depth;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Stränge
    [A, B].forEach(function (S, si) {
      for (var k = 1; k < S.length; k++) {
        var p = S[k - 1], q = S[k], d = (p.k + q.k) / 2;
        ctx.strokeStyle = rgba(si ? AMBER : MINT, Math.max(0.08, (si ? 0.75 : 0.95) * (d - 0.62)));
        ctx.lineWidth = (si ? 1.4 : 1.8) * d;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
    });
    // Knoten
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [A, B].forEach(function (S, si) {
      for (var k = 0; k < S.length; k += 2) {
        var p = S[k];
        ctx.fillStyle = rgba(si ? AMBER : MINT, 0.12 + 0.6 * (p.k - 0.7));
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 * p.k, 0, 6.283); ctx.fill();
      }
    });
    // Synapsen: Teilchen nahe der Helix verbinden
    var maxD = this.small ? 60 : 85;
    for (i = 0; i < starsP.length; i++) {
      var sp = starsP[i];
      for (var k2 = 0; k2 < A.length; k2 += 6) {
        var hp = (k2 / 6) % 2 ? B[k2] : A[k2];
        var dx = sp.x - hp.x, dy = sp.y - hp.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < maxD) {
          ctx.strokeStyle = rgba(SAGE, 0.22 * (1 - dd / maxD));
          ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(hp.x, hp.y); ctx.stroke();
        }
      }
    }
    // Signale laufen die Stränge entlang
    for (i = 0; i < this.pulses.length; i++) {
      var pu = this.pulses[i];
      if (!reduce) { pu.p += pu.v * dt; if (pu.p > 1) { pu.p = 0; pu.s = Math.random() < 0.5 ? 0 : 1; } }
      var S2 = pu.s ? B : A, idx = pu.p * (S2.length - 1), i0 = Math.floor(idx), fr = idx - i0;
      var p0 = S2[i0], p1 = S2[Math.min(i0 + 1, S2.length - 1)];
      var x = p0.x + (p1.x - p0.x) * fr, y = p0.y + (p1.y - p0.y) * fr;
      var rg = ctx.createRadialGradient(x, y, 0, x, y, 16);
      rg.addColorStop(0, rgba(i === 1 ? AMBER : MINT, 0.9)); rg.addColorStop(1, rgba(MINT, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, 16, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    this.helixCenter = { x: cx, y: cy };
    this.drawReticle(ctx, w, h);
  };

  // Zielkreuz im HUD-Stil: folgt dem Zeiger, rastet sonst auf der Helix ein
  Scene.prototype.drawReticle = function (ctx, w, h) {
    if (this.small) return;
    var target = this.pointerIn && this.mx > w * 0.42 ? { x: this.mx, y: this.my } : this.helixCenter;
    if (!this.rx) { this.rx = target.x; this.ry2 = target.y; }
    this.rx += (target.x - this.rx) * 0.08; this.ry2 += (target.y - this.ry2) * 0.08;
    var x = this.rx, y = this.ry2, r = 46, rot = this.t * 0.6;
    ctx.save();
    ctx.strokeStyle = rgba(AMBER, 0.55); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, rot, rot + 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r, rot + Math.PI, rot + Math.PI + 1.1); ctx.stroke();
    ctx.strokeStyle = rgba(MINT, 0.35);
    ctx.beginPath(); ctx.arc(x, y, r + 9, -rot * 0.7, -rot * 0.7 + 0.5); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 16, y); ctx.lineTo(x - r + 6, y);
    ctx.moveTo(x + r - 6, y); ctx.lineTo(x + r + 16, y);
    ctx.moveTo(x, y - r - 16); ctx.lineTo(x, y - r + 6);
    ctx.moveTo(x, y + r - 6); ctx.lineTo(x, y + r + 16);
    ctx.stroke();
    ctx.fillStyle = rgba(AMBER, 0.8);
    ctx.font = '600 10px "Courier New", monospace';
    ctx.fillText('ANALYSE', x + r + 14, y - r + 4);
    ctx.fillStyle = rgba(MINT, 0.55);
    ctx.fillText((x / w).toFixed(3) + ' / ' + (y / h).toFixed(3), x + r + 14, y - r + 18);
    ctx.restore();
  };

  Scene.prototype.drawCosmos = function (ctx, w, h, dt) {
    var cx = w * 0.5, cy = h * 0.5, scale = Math.min(w, h) * 0.36;
    var ry = this.t * 0.18 + this.px * 0.7, rx = -0.25 + this.py * 0.35;
    this.drawStars(ctx, ry * 0.5, rx, cx, cy, scale * 1.9, null);
    var P = [], i;
    for (i = 0; i < this.nodes.length; i++) {
      var n = this.nodes[i];
      P.push(this.project(n.x, n.y, n.z, ry, rx, cx, cy, scale));
    }
    // Kuppel-Ring (Sinnbild "aus der Kuppel treten")
    ctx.strokeStyle = rgba(SAGE, 0.16); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy + scale * 0.05, scale * 1.32, scale * 0.34, -0.12, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = rgba(AMBER, 0.22);
    ctx.beginPath(); ctx.ellipse(cx, cy + scale * 0.05, scale * 1.32, scale * 0.34, -0.12, this.t * 0.4, this.t * 0.4 + 0.9); ctx.stroke();
    // Kanten
    for (i = 0; i < this.edges.length; i++) {
      var a = P[this.edges[i][0]], b = P[this.edges[i][1]], d = (a.k + b.k) / 2;
      ctx.strokeStyle = rgba(MINT, Math.max(0.04, 0.55 * (d - 0.72)));
      ctx.lineWidth = 0.8 * d;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < P.length; i++) {
      var p = P[i], inner = this.nodes[i].inner;
      ctx.fillStyle = rgba(inner ? AMBER : MINT, (inner ? 0.35 : 0.15) + 0.6 * (p.k - 0.72));
      ctx.beginPath(); ctx.arc(p.x, p.y, (inner ? 2.6 : 1.9) * p.k, 0, 6.283); ctx.fill();
    }
    // Impulse entlang der Verbindungen
    for (i = 0; i < this.signals.length; i++) {
      var sg = this.signals[i];
      if (!reduce) { sg.p += sg.v * dt; if (sg.p >= 1) { this.signals[i] = this.newSignal(); continue; } }
      var e = this.edges[sg.e], p0 = P[e[0]], p1 = P[e[1]];
      var x = p0.x + (p1.x - p0.x) * sg.p, y = p0.y + (p1.y - p0.y) * sg.p;
      var rg = ctx.createRadialGradient(x, y, 0, x, y, 10);
      rg.addColorStop(0, rgba(sg.warm ? AMBER : MINT, 0.95)); rg.addColorStop(1, rgba(MINT, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill();
    }
    // Kern
    var core = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.55);
    core.addColorStop(0, rgba(MINT, 0.10)); core.addColorStop(1, rgba(MINT, 0));
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, scale * 0.55, 0, 6.283); ctx.fill();
    ctx.restore();
  };

  Scene.prototype.loop = function () {
    var self = this;
    if (this.running) return;
    this.running = true;
    (function tick(now) {
      if (!self.visible || document.hidden) { self.running = false; self.last = 0; return; }
      self.frame(now);
      requestAnimationFrame(tick);
    })(performance.now());
  };

  // Baum: Ast hervorheben, wenn die Beschriftung angesteuert wird
  function initTree() {
    var tree = document.querySelector('.tree');
    if (!tree) return;
    if (reduce && tree.pauseAnimations) tree.pauseAnimations();
    var wrap = tree.parentElement;
    function set(id, on) {
      var g = tree.querySelector('.branch-g[data-b="' + id + '"]');
      if (g) g.classList.toggle('hot', on);
      wrap.classList.toggle('has-hot', on);
    }
    Array.prototype.forEach.call(wrap.querySelectorAll('.tl[data-b], .tl [data-b]'), function (el) {
      var id = el.getAttribute('data-b');
      el.addEventListener('mouseenter', function () { set(id, true); });
      el.addEventListener('mouseleave', function () { set(id, false); });
      el.addEventListener('focusin', function () { set(id, true); });
      el.addEventListener('focusout', function () { set(id, false); });
    });
    Array.prototype.forEach.call(tree.querySelectorAll('.branch-g'), function (g) {
      var id = g.getAttribute('data-b');
      var label = wrap.querySelector('.tl[data-b="' + id + '"]');
      g.addEventListener('mouseenter', function () { set(id, true); if (label) label.classList.add('hot'); });
      g.addEventListener('mouseleave', function () { set(id, false); if (label) label.classList.remove('hot'); });
      g.addEventListener('click', function () {
        var a = label && (label.tagName === 'A' ? label : label.querySelector('a'));
        if (a) window.location.href = a.getAttribute('href');
      });
    });
  }

  function init() {
    initTree();
    var canvases = document.querySelectorAll('canvas[data-mode]');
    Array.prototype.forEach.call(canvases, function (c) {
      var sc = new Scene(c);
      sc.t = 4; // schöner Startwinkel
      sc.frame(0);
      if (reduce) return;
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          sc.visible = entries[0].isIntersecting;
          if (sc.visible) sc.loop();
        }, { threshold: 0.02 }).observe(c);
      } else { sc.visible = true; sc.loop(); }
      document.addEventListener('visibilitychange', function () { if (!document.hidden && sc.visible) sc.loop(); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
