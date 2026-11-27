/* ============================================================
   수채화 편지 카드 — app
   · 서버 없음, fetch 없음, 모듈 없음 (file:// 더블클릭 대응)
   · 편지 내용은 URL 해시(#d=감정.인코딩)에만 담깁니다.
   ============================================================ */
(function () {
  'use strict';

  var SPECIAL = '봉투를 열면 감정에 맞는 이펙트가 터지는 수채화 메시지 카드';
  var MAX_LEN = 120;

  var CATS = {
    thanks:   { label: '감사', line: '고마운 마음을 담아' },
    love:     { label: '사랑', line: '좋아하는 마음을 담아' },
    apology:  { label: '사과', line: '미안한 마음을 담아' },
    congrats: { label: '축하', line: '축하하는 마음을 담아' },
    cheer:    { label: '응원', line: '응원하는 마음을 담아' }
  };

  var GLYPHS = {
    thanks:   '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.4" r="2.4"/><circle cx="17.2" cy="10.2" r="2.4"/><circle cx="15.2" cy="16.2" r="2.4"/><circle cx="8.8" cy="16.2" r="2.4"/><circle cx="6.8" cy="10.2" r="2.4"/></svg>',
    love:     '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4S4.4 15.7 4.4 10.5A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.6 3.1c0 5.2-7.6 9.9-7.6 9.9z"/></svg>',
    apology:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4c3.5 4.5 5.3 7.1 5.3 9.6a5.3 5.3 0 0 1-10.6 0c0-2.5 1.8-5.1 5.3-9.6z"/></svg>',
    congrats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l1.9 6.8 6.9 1.9-6.9 1.9L12 19.9l-1.9-6.9L3.2 11.1l6.9-1.9z"/></svg>',
    cheer:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/></svg>'
  };

  /* ---------- 상태 ---------- */
  var S = { mode: 'write', cat: 'thanks', open: false, busy: false, msg: '' };
  var el = {};

  function $(id) { return document.getElementById(id); }

  /* ---------- URL 해시 ---------- */
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    var pad = s.length % 4;
    if (pad === 1) throw new Error('bad payload');
    if (pad === 2) s += '==';
    else if (pad === 3) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeCard(cat, msg) { return '#d=' + cat + '.' + b64urlEncode(msg); }

  function decodeHash() {
    var h = location.hash || '';
    if (h.indexOf('#d=') !== 0) return null;
    var raw = h.slice(3);
    var dot = raw.indexOf('.');
    if (dot < 1) return null;
    var cat = raw.slice(0, dot);
    var payload = raw.slice(dot + 1);
    if (!CATS[cat] || !payload) return null;
    try {
      var msg = b64urlDecode(payload).slice(0, MAX_LEN);
      return msg ? { cat: cat, msg: msg } : null;
    } catch (e) { return null; }
  }

  function buildLink(cat, msg) {
    return location.href.split('#')[0] + encodeCard(cat, msg);
  }

  /* ============================================================
     캔버스 이펙트
     ============================================================ */
  var FX = (function () {
    var cv = null, cx = null, W = 0, H = 0, dpr = 1;
    var parts = [], pending = [], raf = 0, running = false, lastT = 0;
    var reduced = false;

    var PAL = {
      thanks:   { a: ['#e6b45c', '#f3d495', '#cf9540', '#f9e7bd'], b: ['#f7e7cd', '#f2d6ae', '#fbf1de'] },
      love:     { a: ['#eb9aae', '#f6bdc9', '#d97b93', '#fbd7de'], b: ['#f6bdc9'] },
      apology:  { a: ['#c9d5ee', '#dfe6f6', '#b7c7e6', '#e5dff0'], b: ['#dfe6f6'] },
      congrats: { a: ['#f0a05c', '#e86a52', '#ecc94b', '#74bfa3', '#dd85a2', '#8ba7e2'], b: ['#ecc94b'] },
      cheer:    { a: ['#f2d15c', '#faea9e', '#9fd4aa', '#7cc4b4', '#ffe9a0'], b: ['#faea9e'] }
    };

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function mk(o) {
      return {
        x: o.x || 0, y: o.y || 0, vx: o.vx || 0, vy: o.vy || 0,
        g: o.g || 0, rot: o.rot || 0, vr: o.vr || 0,
        s: o.s || 6, c: o.c || '#fff', kind: o.kind || 'dot',
        ttl: o.ttl || 1200, sway: o.sway || 0, drag: o.drag || 1,
        glow: !!o.glow, life: 0, phase: Math.random() * 6.283
      };
    }

    function init(node) {
      cv = node;
      cx = cv.getContext('2d');
      reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', function () { setTimeout(resize, 240); });
    }

    function resize() {
      if (!cv) return;
      var r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn(o) {
      if (parts.length > 420) parts.shift();
      parts.push(mk(o));
    }

    function soon(delay, fn) { pending.push({ at: (performance.now() + delay), fn: fn }); }

    function kick() {
      if (running) return;
      running = true;
      lastT = 0;
      raf = requestAnimationFrame(step);
    }

    function step(t) {
      var dtMs = lastT ? Math.min(52, t - lastT) : 16;
      lastT = t;
      var dt = dtMs / 16.667;

      for (var i = pending.length - 1; i >= 0; i--) {
        if (t >= pending[i].at) { pending[i].fn(); pending.splice(i, 1); }
      }

      cx.clearRect(0, 0, W, H);

      for (var j = parts.length - 1; j >= 0; j--) {
        var p = parts[j];
        p.life += dtMs;
        if (p.life >= p.ttl) { parts.splice(j, 1); continue; }
        p.vy += p.g * dt;
        if (p.drag !== 1) { var d = Math.pow(p.drag, dt); p.vx *= d; p.vy *= d; }
        p.x += p.vx * dt + (p.sway ? Math.sin(p.life / 240 + p.phase) * p.sway * dt : 0);
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        var k = p.life / p.ttl;
        var a = k < 0.12 ? k / 0.12 : (k > 0.7 ? (1 - k) / 0.3 : 1);
        draw(p, Math.max(0, Math.min(1, a)));
      }

      if (parts.length || pending.length) {
        raf = requestAnimationFrame(step);
      } else {
        running = false;
        lastT = 0;
        cx.clearRect(0, 0, W, H);
      }
    }

    function draw(p, a) {
      cx.save();
      cx.globalAlpha = a;
      cx.translate(p.x, p.y);
      cx.rotate(p.rot);
      cx.fillStyle = p.c;
      if (p.glow) { cx.shadowColor = p.c; cx.shadowBlur = 12; }
      var s = p.s;
      if (p.kind === 'spark') {
        cx.beginPath();
        cx.moveTo(0, -s);
        cx.quadraticCurveTo(s * 0.17, -s * 0.17, s, 0);
        cx.quadraticCurveTo(s * 0.17, s * 0.17, 0, s);
        cx.quadraticCurveTo(-s * 0.17, s * 0.17, -s, 0);
        cx.quadraticCurveTo(-s * 0.17, -s * 0.17, 0, -s);
        cx.fill();
      } else if (p.kind === 'heart') {
        cx.beginPath();
        cx.moveTo(0, s * 0.85);
        cx.bezierCurveTo(-s * 1.3, -s * 0.18, -s * 0.78, -s * 1.08, 0, -s * 0.4);
        cx.bezierCurveTo(s * 0.78, -s * 1.08, s * 1.3, -s * 0.18, 0, s * 0.85);
        cx.fill();
      } else if (p.kind === 'petal') {
        cx.beginPath();
        cx.ellipse(0, 0, s * 0.6, s, 0, 0, 6.2832);
        cx.fill();
      } else if (p.kind === 'drop') {
        cx.beginPath();
        cx.arc(0, 0, s, 0, 6.2832);
        cx.fill();
        cx.globalAlpha = a * 0.6;
        cx.fillStyle = '#ffffff';
        cx.beginPath();
        cx.arc(-s * 0.3, -s * 0.34, s * 0.33, 0, 6.2832);
        cx.fill();
      } else if (p.kind === 'confetti') {
        cx.beginPath();
        cx.rect(-s / 2, -s * 0.28, s, s * 0.56);
        cx.fill();
      } else if (p.kind === 'star') {
        cx.beginPath();
        for (var i = 0; i < 10; i++) {
          var r = i % 2 ? s * 0.46 : s;
          var ang = -Math.PI / 2 + i * Math.PI / 5;
          var x = Math.cos(ang) * r, y = Math.sin(ang) * r;
          if (i) cx.lineTo(x, y); else cx.moveTo(x, y);
        }
        cx.closePath();
        cx.fill();
      } else {
        cx.beginPath();
        cx.arc(0, 0, s, 0, 6.2832);
        cx.fill();
      }
      cx.restore();
    }

    /* ---- 감정별 연출 ---- */
    function fxThanks(x, y) {
      var n = reduced ? 10 : 32;
      for (var i = 0; i < n; i++) {
        var a = rnd(0, 6.283), sp = rnd(0.6, 3.4);
        spawn({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5,
          g: 0.05, s: rnd(2.4, 5.2), c: pick(PAL.thanks.a), kind: 'spark',
          ttl: rnd(1000, 1800), rot: rnd(0, 6.283), vr: rnd(-0.06, 0.06),
          glow: true, drag: 0.985
        });
      }
      for (var k = 0; k < (reduced ? 6 : 18); k++) {
        (function (d) {
          soon(d, function () {
            spawn({
              x: rnd(6, W - 6), y: -18, vx: rnd(-0.25, 0.25), vy: rnd(0.5, 1.15),
              g: 0.006, s: rnd(3, 5.2), c: pick(PAL.thanks.b), kind: 'petal',
              ttl: rnd(3600, 5200), rot: rnd(0, 6.283), vr: rnd(-0.03, 0.03),
              sway: 0.55, drag: 0.9995
            });
            kick();
          });
        })(k * 80);
      }
      kick();
    }

    function fxLove(x, y) {
      var n = reduced ? 8 : 22;
      for (var i = 0; i < n; i++) {
        (function (d) {
          soon(d, function () {
            spawn({
              x: x + rnd(-90, 90), y: y + rnd(-10, 40),
              vx: rnd(-0.35, 0.35), vy: rnd(-2.3, -1.2),
              g: -0.006, s: rnd(4, 9), c: pick(PAL.love.a), kind: 'heart',
              ttl: rnd(2600, 3800), rot: rnd(-0.3, 0.3), vr: rnd(-0.012, 0.012),
              sway: 0.45, drag: 0.997
            });
            kick();
          });
        })(i * 90);
      }
      kick();
    }

    function fxApology(x, y) {
      var n = reduced ? 10 : 26;
      for (var i = 0; i < n; i++) {
        (function (d) {
          soon(d, function () {
            spawn({
              x: rnd(8, W - 8), y: rnd(-60, H * 0.2),
              vx: rnd(-0.12, 0.12), vy: rnd(0.9, 1.7), g: 0.012,
              s: rnd(2.6, 5.4), c: pick(PAL.apology.a), kind: 'drop',
              ttl: rnd(2800, 4200), sway: 0.25, drag: 0.9995
            });
            kick();
          });
        })(i * 85);
      }
      for (var j = 0; j < (reduced ? 5 : 12); j++) {
        spawn({
          x: x + rnd(-42, 42), y: y + rnd(-10, 20),
          vx: rnd(-0.5, 0.5), vy: rnd(-0.6, 0.4), g: 0.03,
          s: rnd(2, 3.6), c: pick(PAL.apology.a), kind: 'dot',
          ttl: rnd(900, 1500), drag: 0.97
        });
      }
      kick();
    }

    function fxCongrats(x, y) {
      var n = reduced ? 12 : 26;
      for (var i = 0; i < n; i++) {
        var a = rnd(0, 6.283), sp = rnd(1, 4);
        spawn({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
          g: 0.1, s: rnd(4, 7), c: pick(PAL.congrats.a), kind: 'confetti',
          ttl: rnd(1600, 2600), rot: rnd(0, 6.283), vr: rnd(-0.12, 0.12), drag: 0.985
        });
      }
      [-1, 1].forEach(function (dir) {
        for (var k = 0; k < (reduced ? 6 : 16); k++) {
          spawn({
            x: x + dir * rnd(0, 24), y: y + rnd(-8, 8),
            vx: dir * rnd(1, 4.6), vy: rnd(-7, -3.4), g: 0.17,
            s: rnd(4, 7.5), c: pick(PAL.congrats.a), kind: 'confetti',
            ttl: rnd(1800, 2900), rot: rnd(0, 6.283), vr: rnd(-0.16, 0.16), drag: 0.99
          });
        }
      });
      kick();
    }

    function fxCheer(x, y) {
      var n = reduced ? 7 : 18;
      for (var i = 0; i < n; i++) {
        (function (d) {
          soon(d, function () {
            spawn({
              x: x + rnd(-70, 70), y: y + rnd(0, 26),
              vx: rnd(-0.5, 0.5), vy: rnd(-3.8, -1.8), g: 0.02,
              s: rnd(3.4, 6.6), c: pick(PAL.cheer.a), kind: 'star',
              ttl: rnd(1500, 2400), rot: rnd(0, 6.283), vr: rnd(-0.06, 0.06),
              glow: true, drag: 0.995
            });
            kick();
          });
        })(i * 85);
      }
      for (var j = 0; j < (reduced ? 6 : 16); j++) {
        spawn({
          x: x + rnd(-50, 50), y: y + rnd(-10, 20),
          vx: rnd(-1.7, 1.7), vy: rnd(-4.4, -1.6), g: 0.09,
          s: rnd(1.4, 3), c: '#fff6cf', kind: 'dot',
          ttl: rnd(700, 1300), glow: true, drag: 0.98
        });
      }
      kick();
    }

    function play(cat, pt) {
      if (!cx) return;
      var x = pt && pt.x ? pt.x : W / 2;
      var y = pt && pt.y ? pt.y : H * 0.58;
      if (cat === 'thanks') fxThanks(x, y);
      else if (cat === 'love') fxLove(x, y);
      else if (cat === 'apology') fxApology(x, y);
      else if (cat === 'congrats') fxCongrats(x, y);
      else if (cat === 'cheer') fxCheer(x, y);
    }

    function clear() {
      parts.length = 0;
      pending.length = 0;
      if (cx) cx.clearRect(0, 0, W, H);
    }

    return { init: init, play: play, clear: clear, resize: resize };
  })();

  /* ============================================================
     화면 상태
     ============================================================ */
  function setCategory(key) {
    S.cat = CATS[key] ? key : 'thanks';
    el.app.setAttribute('data-cat', S.cat);
    el.cardCat.textContent = CATS[S.cat].label;
    el.coverWord.textContent = CATS[S.cat].label;
    el.coverLine.textContent = S.mode === 'view' ? '도착한 편지예요' : CATS[S.cat].line;
    el.coverAura.style.backgroundImage = 'url("./assets/card-' + S.cat + '.jpg")';
    el.cardArt.style.backgroundImage = 'url("./assets/card-' + S.cat + '.jpg")';
    el.sealGlyph.innerHTML = GLYPHS[S.cat];
    for (var i = 0; i < el.pills.length; i++) {
      var p = el.pills[i];
      var on = p.getAttribute('data-cat') === S.cat;
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function updateCounter() {
    el.counter.textContent = String(el.input.value.length);
    el.doneBtn.disabled = !(S.mode === 'write' && S.open && el.input.value.trim().length > 0);
  }

  function resetStage() {
    el.letter.setAttribute('data-state', 'closed');
    el.stage.classList.remove('is-open');
    el.openBtn.hidden = false;
    S.open = false;
    S.busy = false;
    FX.clear();
  }

  function enterWrite(cat) {
    S.mode = 'write';
    S.msg = '';
    el.app.setAttribute('data-mode', 'write');
    el.heroTitle.textContent = SPECIAL;
    el.heroSub.textContent = '마음을 고르고 짧은 한마디를 적으면, 편지가 봉투에 봉인되어 링크 하나가 돼요.';
    el.heroTag.hidden = true;

    el.picker.hidden = false;
    el.input.hidden = false;
    el.input.value = '';
    el.view.hidden = true;
    el.view.textContent = '';
    el.result.hidden = true;
    el.writeActions.hidden = false;
    el.writeActions.classList.remove('is-busy');
    el.viewActions.hidden = true;

    el.stageHint.hidden = false;
    el.stageHint.textContent = '봉투를 눌러 열어보세요';

    el.linkInput.value = '';
    el.copyHint.textContent = '';
    el.openBtn.textContent = '봉투 열어보기';

    resetStage();
    setCategory(cat || 'thanks');
    el.doneBtn.disabled = true;
    updateCounter();
  }

  function enterView(data) {
    S.mode = 'view';
    S.msg = data.msg;
    el.app.setAttribute('data-mode', 'view');
    el.heroTitle.textContent = '도착한 편지가 있어요';
    el.heroSub.textContent = '봉투를 눌러 편지를 열어보세요.';
    el.heroTag.hidden = false;

    el.picker.hidden = true;
    el.input.hidden = true;
    el.input.value = '';
    el.view.hidden = false;
    el.view.textContent = data.msg;
    el.view.scrollTop = 0;
    el.result.hidden = true;
    el.writeActions.hidden = true;
    el.viewActions.hidden = true;

    el.stageHint.hidden = false;
    el.stageHint.textContent = '도착한 편지가 있어요 · 눌러서 열어보기';
    el.openBtn.textContent = '도착한 편지 열어보기';

    resetStage();
    setCategory(data.cat);
  }

  function route() {
    var data = decodeHash();
    if (data) enterView(data);
    else enterWrite(S.cat);
  }

  function scrollToStage() {
    if (window.innerWidth >= 960) return;
    var r = el.stage.getBoundingClientRect();
    if (r.top > 12) {
      var target = window.pageYOffset + r.top;
      try {
        window.scrollTo({ top: target, behavior: 'smooth' });
      } catch (e) {
        window.scrollTo(0, target);
      }
    }
  }

  function openLetter() {
    if (S.open || S.busy) return;
    S.open = true;
    el.letter.setAttribute('data-state', 'open');
    el.stage.classList.add('is-open');
    el.openBtn.hidden = true;
    el.stageHint.hidden = true;
    scrollToStage();

    window.setTimeout(function () {
      if (S.mode === 'write') {
        el.stageHint.hidden = false;
        el.stageHint.textContent = '카드를 눌러 한마디 적어 주세요';
        if (window.innerWidth >= 960) {
          try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
          var len = el.input.value.length;
          try { el.input.setSelectionRange(len, len); } catch (e) {}
        }
      } else {
        el.viewActions.hidden = false;
        FX.play(S.cat, pointOf(el.card));
      }
    }, 940);
  }

  function pointOf(node) {
    var a = el.fx.getBoundingClientRect();
    var b = node.getBoundingClientRect();
    return {
      x: b.left - a.left + b.width / 2,
      y: b.top - a.top + b.height / 2
    };
  }

  function finish() {
    if (S.busy) return;
    var msg = el.input.value.replace(/^\s+|\s+$/g, '');
    if (!msg) {
      toast('한마디를 적어 주세요');
      try { el.input.focus({ preventScroll: true }); } catch (e) {}
      return;
    }
    S.busy = true;
    S.msg = msg;

    el.input.blur();
    el.doneBtn.disabled = true;
    el.writeActions.classList.add('is-busy');
    el.letter.setAttribute('data-state', 'closing');

    window.setTimeout(function () {
      el.letter.setAttribute('data-state', 'sealed');
      window.setTimeout(function () {
        FX.play(S.cat, pointOf(el.seal));
      }, 230);
      window.setTimeout(showResult, 640);
    }, 720);
  }

  function showResult() {
    el.linkInput.value = buildLink(S.cat, S.msg);
    el.result.hidden = false;
    el.writeActions.hidden = true;
    el.picker.hidden = true;
    el.stageHint.hidden = true;
    el.copyHint.textContent = '';
    S.busy = false;
    el.stage.classList.remove('is-open');

    if (location.protocol === 'file:') {
      el.copyHint.textContent = '지금은 내 컴퓨터에서 연 파일이라, 링크를 웹에 올리면 그대로 보낼 수 있어요.';
    }

    window.setTimeout(function () {
      try { el.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }, 80);
  }

  /* ---------- 복사 ---------- */
  function selectLink() {
    try {
      el.linkInput.focus();
      el.linkInput.select();
      el.linkInput.setSelectionRange(0, el.linkInput.value.length);
    } catch (e) {}
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.width = '1px';
    ta.style.height = '1px';
    ta.style.padding = '0';
    ta.style.border = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyLink() {
    var text = el.linkInput.value;
    if (!text) return;

    function done(ok) {
      if (ok) {
        el.copyHint.textContent = '링크가 복사됐어요. 붙여넣어 보내 주세요.';
      } else {
        el.copyHint.textContent = '자동 복사가 안 됐어요. 위 링크를 길게 눌러 직접 복사해 주세요.';
        selectLink();
        toast('링크를 길게 눌러 복사해 주세요');
      }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.toast.classList.remove('is-on');
    }, 2400);
  }

  /* ---------- 이벤트 ---------- */
  function bind() {
    for (var i = 0; i < el.pills.length; i++) {
      el.pills[i].addEventListener('click', function () {
        if (S.mode !== 'write') return;
        setCategory(this.getAttribute('data-cat'));
      });
    }

    el.openBtn.addEventListener('click', openLetter);

    el.input.addEventListener('input', updateCounter);
    el.input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') el.input.blur();
    });

    el.doneBtn.addEventListener('click', finish);
    el.copyBtn.addEventListener('click', copyLink);

    el.linkInput.addEventListener('focus', selectLink);
    el.linkInput.addEventListener('click', selectLink);

    el.previewBtn.addEventListener('click', function () {
      var target = encodeCard(S.cat, S.msg);
      if (location.hash === target) route();
      else location.hash = target;
    });

    el.resetBtn.addEventListener('click', function () {
      if (location.hash === '#write') enterWrite(S.cat);
      else location.hash = '#write';
    });

    el.replyBtn.addEventListener('click', function () {
      if (location.hash === '#write') enterWrite(S.cat);
      else location.hash = '#write';
    });

    window.addEventListener('hashchange', function () {
      route();
      window.scrollTo(0, 0);
    });

    window.addEventListener('resize', function () {
      FX.resize();
    });
  }

  function preload() {
    var keys = Object.keys(CATS);
    for (var i = 0; i < keys.length; i++) {
      var img = new Image();
      img.src = './assets/card-' + keys[i] + '.jpg';
    }
  }

  function init() {
    el.app = $('app');
    el.heroTitle = $('heroTitle');
    el.heroSub = $('heroSub');
    el.heroTag = $('heroTag');
    el.picker = $('picker');
    el.pills = Array.prototype.slice.call(document.querySelectorAll('.pill'));
    el.stage = $('stage');
    el.letter = $('letter');
    el.card = $('card');
    el.cardArt = $('cardArt');
    el.cardCat = $('cardCat');
    el.input = $('cardInput');
    el.view = $('cardView');
    el.counter = $('counter');
    el.doneBtn = $('doneBtn');
    el.writeActions = $('writeActions');
    el.result = $('result');
    el.linkInput = $('linkInput');
    el.copyBtn = $('copyBtn');
    el.copyHint = $('copyHint');
    el.previewBtn = $('previewBtn');
    el.resetBtn = $('resetBtn');
    el.viewActions = $('viewActions');
    el.replyBtn = $('replyBtn');
    el.openBtn = $('openBtn');
    el.stageHint = $('stageHint');
    el.coverWord = $('coverWord');
    el.coverLine = $('coverLine');
    el.coverAura = $('coverAura');
    el.toast = $('toast');
    el.sealGlyph = $('sealGlyph');
    el.seal = $('seal');
    el.fx = $('fx');
    el.stage.appendChild(el.fx);

    FX.init(el.fx);
    preload();
    bind();
    route();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
