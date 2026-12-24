// 贴春联：刷浆糊 → 定点 → 贴上 → 抚平，两幅都贴好，门打开见年画
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  // words: [上联（贴右边）, 下联（贴左边）, 横批]
  var SETS = [
    { id: "yu", words: ["春风送暖千家乐", "瑞雪迎年万户欢", "年年有余"] },
    { id: "yang", words: ["三阳开泰春光好", "五福临门喜事多", "三阳开泰"] },
    { id: "gu", words: ["春种一田千粒谷", "秋收万担五粮丰", "五谷丰登"] },
    { id: "mei", words: ["红梅点点迎春到", "喜鹊声声报福来", "喜上眉梢"] },
    { id: "shou", words: ["天增岁月人增寿", "春满乾坤福满门", "福寿双全"] },
    { id: "zhu", words: ["爆竹声中辞旧岁", "梅花香里报新春", "竹报平安"] }
  ];
  var NEXT_TEXT = { glue: "拿手当刷子，来回刷浆糊", dots: "碰一碰亮着的定位点", stick: "拿起春联贴到门边", smooth: "从上到下抹平", done: "贴好啦" };
  var BANDS = 10, RUBS = 8;
  var set = SETS[0], scrolls = [], open = 0, openT = 0, placedAll = false, snd = 0, albumBox = null;

  function album() { try { return JSON.parse(localStorage.getItem("ny-album-v1")) || []; } catch (e) { return []; } }
  function collect(id) { var a = album(); if (a.indexOf(id) < 0) { a.push(id); try { localStorage.setItem("ny-album-v1", JSON.stringify(a)); } catch (e) { /* 忽略 */ } } }
  // 优先开出还没收集到的年画
  function choose() {
    var got = album(), pool = SETS.filter(function (x) { return got.indexOf(x.id) < 0; });
    if (!pool.length) pool = SETS.filter(function (x) { return x !== set; });
    set = pool[Math.floor(Math.random() * pool.length)];
  }

  function layout(api) {
    var W = api.W, H = api.H;
    var dh = Math.min(H * 0.64, W * 1.0), dw = Math.min(dh * 0.62, W * 0.55);
    var top = Math.max(H * 0.2, W < 560 ? 180 : 120);
    if (top + dh > H - 66) dh = H - 66 - top;
    var cw = dw * 0.18, ch = dh * 0.8;
    return { cx: W / 2, top: top, dw: dw, dh: dh, cw: cw, ch: ch, ty: top + dh * 0.56, side: dw / 2 + cw * 0.78 };
  }
  function target(L, s) { return { x: L.cx + s.dir * L.side, y: L.ty }; }
  function home(L, s) { return { x: L.cx + s.dir * L.cw * 0.9, y: L.ty }; }
  function dot(L, s, n) { var t = target(L, s); return { x: t.x, y: t.y + (n ? 1 : -1) * L.ch / 2 }; }

  function setup(api) {
    var L = layout(api);
    open = 0; openT = 0; placedAll = false;
    scrolls = [
      { dir: 1, name: "上联", text: set.words[0] },
      { dir: -1, name: "下联", text: set.words[1] }
    ];
    scrolls.forEach(function (s) {
      var h = home(L, s);
      s.x = h.x; s.y = h.y; s.stage = "glue"; s.glue = []; s.dots = 0; s.hover = 0; s.key = null; s.lost = 0; s.dy = 0; s.rub = 0;
    });
  }
  NY.coupletState = function () { var L = layout(NY.api); return scrolls.map(function (s) { return { stage: s.stage, x: s.x, y: s.y, tx: target(L, s).x, ty: L.ty, ch: L.ch, dots: s.dots }; }); };

  function over(L, h, x, y, wide) { return Math.abs(h.x - x) < L.cw * wide + h.r * 0.4 && Math.abs(h.y - y) < L.ch / 2 + h.r * 0.5; }

  function step(api, L, s, dt, holding) {
    var t = target(L, s);
    if (s.stage === "glue") {
      var hm = home(L, s);
      s.x = hm.x; s.y = hm.y;
      api.hands.forEach(function (h) {
        if (holding[h.key] || !over(L, h, s.x, s.y, 0.6)) return;
        var b = Math.floor((h.y - (s.y - L.ch / 2)) / L.ch * BANDS);
        [b - 1, b, b + 1].forEach(function (n) {
          if (n >= 0 && n < BANDS && !s.glue[n] && (n === b || h.speed > api.U * 0.08)) {
            s.glue[n] = 1;
            if (snd <= 0) { NY.audio.crunch(); snd = 0.14; }
          }
        });
      });
      if (s.glue.filter(Boolean).length >= 7) { s.stage = "dots"; NY.audio.place(); api.floatText(s.x, s.y - L.ch * 0.3, "浆糊刷好啦", "#7a5a2a"); }
    } else if (s.stage === "dots") {
      var p = dot(L, s, s.dots);
      var on = null;
      api.hands.forEach(function (h) { if (!holding[h.key] && Math.hypot(h.x - p.x, h.y - p.y) < L.cw * 0.7 + h.r) on = h; });
      s.hover = on ? s.hover + dt : 0;
      if (on && (s.hover > 0.3 || (on.side === "P" && on.down))) { // 手指点一下就算
        s.hover = 0; s.dots++; NY.audio.pick(); api.burst(p.x, p.y, "#e8c56a", 14, 0.6);
        if (s.dots === 2) { s.stage = "stick"; api.floatText(t.x, t.y - L.ch * 0.3, "位置定好啦", "#7a5a2a"); }
      }
    } else if (s.stage === "stick") {
      if (s.key) {
        var h = null;
        api.hands.forEach(function (x) { if (x.key === s.key) h = x; });
        if (h) { s.lost = 0; s.x = h.x; s.y = h.y + s.dy; }
        else if ((s.lost += dt) > 0.9) { s.key = null; s.hover = 0; }
        // 判定放宽：靠近门边就算贴上
        if (Math.abs(s.x - t.x) < L.cw * 1.3 && Math.abs(s.y - t.y) < L.ch * 0.3) {
          s.stage = "smooth"; s.key = null; NY.audio.place(); api.burst(t.x, s.y, "#e8c56a", 30, 1);
        } else if (s.byPress && h && !h.down) { s.key = null; s.hover = 0; api.floatText(h.x, h.y - api.U * 0.08, "按住拖到门边", "#7a5a2a"); }
      } else {
        var home2 = home(L, s);
        s.x += (home2.x - s.x) * Math.min(1, dt * 6); s.y += (home2.y - s.y) * Math.min(1, dt * 6);
        var pick = null;
        api.hands.forEach(function (x) { if (!holding[x.key] && over(L, x, s.x, s.y, 0.5)) pick = x; });
        s.hover = pick ? s.hover + dt : 0;
        if (pick && (s.hover > 0.3 || (pick.side === "P" && pick.down))) {
          s.byPress = pick.side === "P" && pick.down;
          s.key = pick.key; holding[pick.key] = true; s.lost = 0; s.hover = 0;
          s.dy = Math.max(-L.ch * 0.25, Math.min(L.ch * 0.25, s.y - pick.y));
          NY.audio.pick();
        }
      }
    } else {
      s.x += (t.x - s.x) * Math.min(1, dt * 10); s.y += (t.y - s.y) * Math.min(1, dt * 10);
      if (s.stage !== "smooth") return;
      api.hands.forEach(function (h) {
        if (holding[h.key] || Math.abs(h.x - t.x) > L.cw * 0.9 + h.r * 0.5) return;
        var f = (h.y - (t.y - L.ch / 2)) / L.ch * RUBS;
        if (f < -0.8 || f > RUBS + 0.8) return;
        var b = Math.max(0, Math.min(RUBS - 1, Math.floor(f)));
        // 要从上往下依次抹过去（跳过一小段也算；划得快时看上一帧的位置）
        var from = Math.floor((h.py - (t.y - L.ch / 2)) / L.ch * RUBS);
        if (b >= s.rub && Math.min(from, b) <= s.rub + 2) {
          s.rub = b + 1; api.burst(t.x, h.y, "#fff3c4", 4, 0.4);
          if (snd <= 0) { NY.audio.crunch(); snd = 0.14; }
        }
      });
      if (s.rub >= RUBS - 1) { s.stage = "done"; NY.audio.success(); api.floatText(t.x, t.y - L.ch * 0.3, s.name + "贴好啦", "#a23a2a"); }
    }
  }

  function progressOf(s) { return ["glue", "dots", "stick", "smooth", "done"].indexOf(s.stage); }

  function update(dt, api) {
    var L = layout(api), holding = {};
    snd -= dt;
    scrolls.forEach(function (s) { if (s.key) holding[s.key] = true; });
    if (placedAll) {
      openT += dt;
      var k = Math.min(1, Math.max(0, (openT - 0.6) / 1.8));
      open = 1 - Math.pow(1 - k, 4);
    }
    if (api.state !== "playing") return;
    scrolls.forEach(function (s) { step(api, L, s, dt, holding); });
    api.hud("工序 " + scrolls.reduce(function (a, s) { return a + progressOf(s); }, 0) + " / 8");
    if (!placedAll && scrolls.every(function (s) { return s.stage === "done"; })) {
      placedAll = true; openT = 0; collect(set.id); NY.audio.gong(); api.toast("开门迎春！"); api.confetti(L.cx, L.top + L.dh * 0.3, 90);
    }
    if (placedAll && openT > 3.6) {
      api.finish("开门见喜", "年画「" + set.words[2] + "」收进年画册啦（" + album().length + " / " + SETS.length + "）。", api.time < 60 ? 5 : api.time < 110 ? 3 : 1);
    }
  }

  function verticalText(c, text, x, top, h, size, color) {
    c.fillStyle = color; c.font = size + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
    var step = h / text.length;
    for (var i = 0; i < text.length; i++) c.fillText(text[i], x, top + step * (i + 0.5));
  }

  function couplet(c, L, s) {
    var x = s.x - L.cw / 2, y = s.y - L.ch / 2, lifted = !!s.key, i;
    var back = s.stage === "glue" || s.stage === "dots"; // 刷浆糊时看到的是背面
    c.save();
    c.shadowColor = "rgba(50,30,15,.4)"; c.shadowBlur = lifted ? 24 : 8; c.shadowOffsetY = lifted ? 16 : 4;
    c.fillStyle = back ? "#dba193" : "#a9402e"; c.fillRect(x, y, L.cw, L.ch);
    c.shadowColor = "transparent";
    if (back) {
      c.fillStyle = "rgba(255,250,225,.85)";
      for (i = 0; i < BANDS; i++) if (s.glue[i]) { D.roundRect(c, x + L.cw * 0.08, y + L.ch * i / BANDS + 1, L.cw * 0.84, L.ch / BANDS - 2, 6); c.fill(); }
      verticalText(c, s.name + "背面", s.x, y + L.ch * 0.25, L.ch * 0.5, Math.min(L.cw * 0.6, L.ch / 10), "#7a2f22");
    } else {
      c.strokeStyle = "#e8c56a"; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, L.cw - 8, L.ch - 8);
      verticalText(c, s.text, s.x, y + L.ch * 0.03, L.ch * 0.94, Math.min(L.cw * 0.74, L.ch / 8), "#fbe7ae");
      if (s.stage === "smooth") {
        // 还没抹平的地方有褶皱
        var from = y + L.ch * s.rub / RUBS;
        c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 2;
        for (var yy = from + 14; yy < y + L.ch - 8; yy += 26) { c.beginPath(); c.moveTo(x + 4, yy); c.quadraticCurveTo(s.x - L.cw * 0.2, yy - 12, s.x, yy); c.quadraticCurveTo(s.x + L.cw * 0.2, yy + 12, x + L.cw - 4, yy - 3); c.stroke(); }
        c.fillStyle = "#e3ab34"; c.beginPath(); c.moveTo(s.x - L.cw * 0.45, from); c.lineTo(s.x + L.cw * 0.45, from); c.lineTo(s.x, from + L.cw * 0.4); c.fill();
      }
    }
    c.restore();
  }

  // ---------- 原创年画 ----------
  function circle(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function leaf(c, x, y, len, wid, ang, fill) {
    c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = fill; c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, -wid, len, 0); c.quadraticCurveTo(len * 0.5, wid, 0, 0); c.fill(); c.restore();
  }
  function blossom(c, x, y, r, fill) { for (var i = 0; i < 5; i++) circle(c, x + Math.cos(i / 5 * TAU) * r * 0.6, y + Math.sin(i / 5 * TAU) * r * 0.6, r * 0.5, fill); circle(c, x, y, r * 0.28, "#f4cd58"); }
  function goat(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
    c.strokeStyle = "#6f4a2f"; c.lineWidth = 2.4; c.beginPath(); [-7, -2, 5, 10].forEach(function (lx) { c.moveTo(lx, 6); c.lineTo(lx, 18); }); c.stroke();
    [[-7, 0, 8], [0, -4, 9], [8, 0, 8], [0, 3, 9]].forEach(function (p) { circle(c, p[0], p[1], p[2], "#fffaf0"); });
    circle(c, 13, -8, 7, "#f6e2c6");
    c.strokeStyle = "#c28f35"; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.arc(8, -13, 5, -0.2, Math.PI * 1.5, true); c.stroke();
    circle(c, 15, -9, 1.3, "#2a2b28"); c.restore();
  }
  function magpie(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
    c.fillStyle = "#26313a"; c.beginPath(); c.moveTo(-8, -2); c.lineTo(-30, -14); c.lineTo(-26, -4); c.fill();
    c.beginPath(); c.ellipse(0, 0, 13, 9, -0.25, 0, TAU); c.fill(); circle(c, 11, -8, 7, "#26313a");
    c.fillStyle = "#fbf8ef"; c.beginPath(); c.ellipse(1, 4, 8, 4.5, -0.25, 0, TAU); c.fill();
    c.fillStyle = "#e0a32c"; c.beginPath(); c.moveTo(17, -10); c.lineTo(25, -7); c.lineTo(17, -5); c.fill();
    circle(c, 13, -9, 1.6, "#fff"); c.restore();
  }

  var ART = {
    yu: function (c, x, y, w, h, t, u) {
    var cx = x + w / 2, cy = y + h * 0.5;
    c.fillStyle = "#d9772b"; c.globalAlpha = 0.85; c.beginPath(); c.arc(x + w * 0.74, y + h * 0.17, u * 11, 0, TAU); c.fill(); c.globalAlpha = 1;
    // 水波
    c.strokeStyle = "#2f7f86"; c.lineWidth = u * 1.1;
    for (var row = 0; row < 5; row++) for (var col = -1; col < 8; col++) {
      var wx = x + col * u * 17 + (row % 2) * u * 8.5 + Math.sin(t + row) * u * 2, wy = y + h - (4 - row) * u * 7;
      c.fillStyle = "#cfe0da"; c.beginPath(); c.arc(wx, wy, u * 10, Math.PI, TAU); c.fill();
      [10, 6.5, 3].forEach(function (r) { c.beginPath(); c.arc(wx, wy, u * r, Math.PI, TAU); c.stroke(); });
    }
    // 锦鲤
    c.save(); c.translate(cx, cy + Math.sin(t * 2) * u * 2); c.rotate(-0.75);
    c.fillStyle = "#d9772b"; c.beginPath(); c.moveTo(-u * 24, 0);
    c.bezierCurveTo(-u * 44, -u * 8, -u * 46, -u * 20, -u * 40, -u * 24); c.quadraticCurveTo(-u * 36, -u * 8, -u * 28, -u * 5);
    c.bezierCurveTo(-u * 36, u * 3, -u * 38, u * 14, -u * 34, u * 19); c.quadraticCurveTo(-u * 28, u * 8, -u * 18, u * 5); c.fill();
    var fish = function () { c.beginPath(); c.moveTo(u * 34, 0); c.bezierCurveTo(u * 24, -u * 22, -u * 8, -u * 18, -u * 28, -u * 3); c.bezierCurveTo(-u * 8, u * 17, u * 22, u * 18, u * 34, 0); };
    fish(); c.fillStyle = "#e89a3c"; c.fill();
    c.save(); fish(); c.clip();
    c.fillStyle = "#c0492f"; c.beginPath(); c.arc(u * 2, -u * 14, u * 13, 0, TAU); c.arc(-u * 17, u * 6, u * 8, 0, TAU); c.fill();
    c.strokeStyle = "#f7d566"; c.lineWidth = u * 0.7;
    for (var i = 0; i < 6; i++) for (var j = -3; j <= 3; j++) { c.beginPath(); c.arc(u * 14 - i * u * 6.5, j * u * 5.5 + (i % 2) * u * 2.7, u * 3.6, Math.PI * 0.55, Math.PI * 1.45); c.stroke(); }
    c.restore();
    fish(); c.strokeStyle = "#7a371c"; c.lineWidth = u * 1; c.stroke();
    c.beginPath(); c.arc(u * 17, 0, u * 13, Math.PI * 0.65, Math.PI * 1.35); c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(u * 23, -u * 5, u * 4, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#2a2b28"; c.beginPath(); c.arc(u * 24, -u * 5, u * 2, 0, TAU); c.fill();
    c.restore();
    // 莲叶与莲花
    [[14, 0.84, 17], [84, 0.88, 19]].forEach(function (p) {
      c.fillStyle = "#4f7a5b"; c.beginPath(); c.ellipse(x + p[0] * u, y + h * p[1], u * p[2], u * p[2] * 0.45, 0, 0.25, TAU - 0.25); c.lineTo(x + p[0] * u, y + h * p[1]); c.fill();
    });
    [[18, 0.74, 1], [82, 0.77, 0.8]].forEach(function (p) {
      var px = x + p[0] * u, py = y + h * p[1], s = u * 11 * p[2];
      [-1.1, 1.1, -0.55, 0.55, 0].forEach(function (a) {
        c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = "#e7a29a"; c.strokeStyle = "#a9554d"; c.lineWidth = u * 0.6;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-s * 0.55, -s * 0.8, 0, -s * 1.45); c.quadraticCurveTo(s * 0.55, -s * 0.8, 0, 0); c.fill(); c.stroke(); c.restore();
      });
    });
    },
    yang: function (c, x, y, w, h, t, u) {
      circle(c, x + w * 0.66, y + h * 0.24, u * 16, "#d9772b");
      c.fillStyle = "#9db79a"; c.beginPath(); c.moveTo(x, y + h * 0.66); c.quadraticCurveTo(x + w * 0.35, y + h * 0.5, x + w, y + h * 0.68); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill();
      c.fillStyle = "#6d8c5a"; c.beginPath(); c.moveTo(x, y + h * 0.82); c.quadraticCurveTo(x + w * 0.6, y + h * 0.7, x + w, y + h * 0.84); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill();
      var bob = Math.sin(t * 2) * u;
      goat(c, x + w * 0.66, y + h * 0.6 + bob, u * 0.95, true); goat(c, x + w * 0.3, y + h * 0.72 - bob, u * 1.05, false); goat(c, x + w * 0.66, y + h * 0.84 + bob, u * 1.15, true);
      for (var i = 0; i < 6; i++) blossom(c, x + u * (12 + i * 15), y + h * (0.93 + (i % 2) * 0.03), u * 2.4, "#e7a29a");
    },
    gu: function (c, x, y, w, h, t, u) {
      circle(c, x + w * 0.7, y + h * 0.18, u * 11, "#d9772b");
      // 麦穗
      [-3, -2, -1, 0, 1, 2, 3].forEach(function (n) {
        var bx = x + w * 0.56 + n * u * 3, sway = Math.sin(t * 1.5 + n) * u, ex = bx + n * u * 8 + sway, ey = y + h * 0.34 + Math.abs(n) * u * 5;
        c.strokeStyle = "#b58a35"; c.lineWidth = u * 1.2; c.beginPath(); c.moveTo(bx, y + h * 0.72); c.quadraticCurveTo(bx, y + h * 0.5, ex, ey); c.stroke();
        for (var k = 0; k < 4; k++) [-1, 1].forEach(function (d) { leaf(c, ex, ey + k * u * 4, u * 6, u * 2.4, -Math.PI / 2 + d * 0.6, "#e0ad3c"); });
      });
      // 竹篮和谷堆
      c.fillStyle = "#e8c56a"; c.beginPath(); c.ellipse(x + w / 2, y + h * 0.73, u * 30, u * 13, 0, Math.PI, TAU); c.fill();
      for (var i = 0; i < 26; i++) circle(c, x + w / 2 + Math.sin(i * 7.1) * u * 25, y + h * 0.73 - Math.abs(Math.cos(i * 3.3)) * u * 9, u * 1.3, "#c99a2e");
      c.fillStyle = "#8a5c37"; c.beginPath(); c.moveTo(x + w * 0.18, y + h * 0.73); c.lineTo(x + w * 0.82, y + h * 0.73); c.quadraticCurveTo(x + w * 0.76, y + h * 0.9, x + w * 0.64, y + h * 0.9); c.lineTo(x + w * 0.36, y + h * 0.9); c.quadraticCurveTo(x + w * 0.24, y + h * 0.9, x + w * 0.18, y + h * 0.73); c.fill();
      c.strokeStyle = "#d4ab6a"; c.lineWidth = u * 0.8; for (var j = 0; j < 9; j++) { c.beginPath(); c.moveTo(x + u * (22 + j * 7), y + h * 0.74); c.lineTo(x + u * (30 + j * 5), y + h * 0.89); c.stroke(); }
      [[20, -0.5], [80, 0.5]].forEach(function (p) {
        c.save(); c.translate(x + p[0] * u, y + h * 0.9); c.rotate(p[1]);
        c.fillStyle = "#e3ab34"; c.beginPath(); c.ellipse(0, 0, u * 5, u * 13, 0, 0, TAU); c.fill();
        for (var a = -2; a <= 2; a++) for (var b = -1; b <= 1; b++) circle(c, b * u * 2.6, a * u * 4, u * 1.1, "#f4cd58");
        leaf(c, 0, u * 13, u * 24, u * 6, -Math.PI * 0.68, "#6d8c5a"); leaf(c, 0, u * 13, u * 24, u * 6, -Math.PI * 0.32, "#4f7a5b"); c.restore();
      });
    },
    mei: function (c, x, y, w, h, t, u) {
      c.strokeStyle = "#4a2f1d"; c.lineCap = "round"; c.lineWidth = u * 4.5;
      c.beginPath(); c.moveTo(x + w, y + h * 0.86); c.quadraticCurveTo(x + w * 0.55, y + h * 0.7, x + w * 0.2, y + h * 0.74); c.stroke();
      c.lineWidth = u * 2.4; c.beginPath(); c.moveTo(x + w * 0.66, y + h * 0.75); c.quadraticCurveTo(x + w * 0.6, y + h * 0.52, x + w * 0.78, y + h * 0.36); c.moveTo(x + w * 0.42, y + h * 0.72); c.lineTo(x + w * 0.3, y + h * 0.9); c.stroke();
      [[24, 0.74], [33, 0.68], [52, 0.72], [66, 0.61], [72, 0.45], [80, 0.34], [70, 0.33], [86, 0.8], [30, 0.91], [46, 0.62]].forEach(function (p, i) { blossom(c, x + p[0] * u, y + h * p[1], u * (4 + i % 3), i % 2 ? "#d8655a" : "#c2432f"); });
      magpie(c, x + w * 0.38, y + h * 0.655 + Math.sin(t * 2.2) * u, u * 0.95, false);
      magpie(c, x + w * 0.72, y + h * 0.27 - Math.sin(t * 2.2) * u, u * 0.85, true);
    },
    shou: function (c, x, y, w, h, t, u) {
      var cx = x + w * 0.54, cy = y + h * 0.62;
      leaf(c, cx - u * 4, cy + u * 30, u * 40, u * 14, Math.PI * 1.12, "#4f7a5b"); leaf(c, cx + u * 4, cy + u * 30, u * 40, u * 14, -Math.PI * 0.12, "#6d8c5a");
      var g = c.createLinearGradient(0, cy - u * 30, 0, cy + u * 30);
      g.addColorStop(0, "#d9584a"); g.addColorStop(0.55, "#f2a48d"); g.addColorStop(1, "#fbe0bd");
      c.fillStyle = g; c.beginPath(); c.moveTo(cx, cy - u * 33); c.bezierCurveTo(cx + u * 12, cy - u * 24, cx + u * 36, cy - u * 14, cx + u * 30, cy + u * 14); c.bezierCurveTo(cx + u * 24, cy + u * 38, cx - u * 24, cy + u * 38, cx - u * 30, cy + u * 14); c.bezierCurveTo(cx - u * 36, cy - u * 14, cx - u * 12, cy - u * 24, cx, cy - u * 33); c.fill();
      c.strokeStyle = "rgba(160,60,45,.6)"; c.lineWidth = u; c.beginPath(); c.moveTo(cx, cy - u * 30); c.quadraticCurveTo(cx - u * 12, cy, cx - u * 2, cy + u * 30); c.stroke();
      D.fu(c, cx + u * 2, cy + u * 4, u * 17, "寿");
      // 蝙蝠（福）
      [[0.68, 0.2, 1], [0.42, 0.36, 0.6]].forEach(function (p) {
        c.save(); c.translate(x + w * p[0], y + h * p[1] + Math.sin(t * 3) * u); c.scale(u * p[2], u * p[2]); c.fillStyle = "#b23c2b";
        c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(10, -16, 24, -6); c.quadraticCurveTo(18, -5, 17, 1); c.quadraticCurveTo(11, -2, 9, 4); c.quadraticCurveTo(4, 2, 0, 8);
        c.quadraticCurveTo(-4, 2, -9, 4); c.quadraticCurveTo(-11, -2, -17, 1); c.quadraticCurveTo(-18, -5, -24, -6); c.quadraticCurveTo(-10, -16, 0, -3); c.fill(); c.restore();
      });
    },
    zhu: function (c, x, y, w, h, t, u) {
      [[60, 0.2, 5], [74, 0.3, 4], [86, 0.16, 3.4]].forEach(function (p) {
        var bx = x + p[0] * u;
        c.strokeStyle = "#4f8a5b"; c.lineWidth = u * p[2]; c.beginPath(); c.moveTo(bx - u * 3, y + h); c.lineTo(bx, y + h * p[1]); c.stroke();
        c.strokeStyle = "#2f5f3f"; c.lineWidth = u;
        for (var k = 0; k < 6; k++) { var yy = y + h * (p[1] + 0.08 + k * 0.13); c.beginPath(); c.moveTo(bx - u * p[2], yy); c.lineTo(bx + u * p[2], yy); c.stroke(); }
        for (var j = 0; j < 4; j++) { var ly = y + h * (p[1] + j * 0.13), sw = Math.sin(t * 1.4 + j + p[0]) * 0.08; leaf(c, bx, ly, u * 17, u * 4, (j % 2 ? 0.45 : Math.PI - 0.45) + sw, "#3f7a52"); leaf(c, bx, ly, u * 13, u * 3, (j % 2 ? -0.25 : Math.PI + 0.25) + sw, "#5c9566"); }
      });
      // 一挂爆竹
      var sx = x + w * 0.34, sway = Math.sin(t * 1.8) * u * 2;
      c.strokeStyle = "#8a6a2c"; c.lineWidth = u; c.beginPath(); c.moveTo(sx, y + h * 0.3); c.lineTo(sx + sway, y + h * 0.86); c.stroke();
      for (var i = 0; i < 8; i++) {
        var d = i % 2 ? 1 : -1;
        c.save(); c.translate(sx + sway * i / 8 + d * u * 5, y + h * (0.38 + i * 0.062)); c.rotate(-d * 0.65);
        c.fillStyle = "#b9402f"; c.fillRect(-u * 3, -u * 7, u * 6, u * 14); c.fillStyle = "#f0cc6a"; c.fillRect(-u * 3, -u * 5, u * 6, u * 1.6); c.fillRect(-u * 3, u * 3.4, u * 6, u * 1.6); c.restore();
      }
      for (var k = 0; k < 7; k++) blossom(c, x + u * (10 + (k * 23) % 80), y + h * (0.9 + (k % 3) * 0.025), u * 2.6, "#e7a29a");
    }
  };

  function painting(c, item, x, y, w, h, t) {
    var u = w / 100;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    var bg = c.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, "#f8ecc9"); bg.addColorStop(1, "#dfe8dc");
    c.fillStyle = bg; c.fillRect(x, y, w, h);
    ART[item.id](c, x, y, w, h, t, u);
    verticalText(c, item.words[2], x + u * 14, y + u * 8, u * 56, u * 13, "#2a2b28");
    c.fillStyle = "#a9402e"; c.fillRect(x + u * 10, y + u * 67, u * 8, u * 8);
    verticalText(c, "福", x + u * 14, y + u * 67, u * 8, u * 6.5, "#fbe7ae");
    c.strokeStyle = "#b58a35"; c.lineWidth = u * 2; c.strokeRect(x + u * 3, y + u * 3, w - u * 6, h - u * 6);
    c.restore();
  }

  function showAlbum() {
    if (albumBox) { albumBox.remove(); albumBox = null; return; }
    var got = album();
    albumBox = document.createElement("div");
    albumBox.className = "album";
    albumBox.innerHTML = "<h2>年画册（" + got.length + " / " + SETS.length + "）</h2><div class=\"album-grid\"></div><button type=\"button\" class=\"btn\">合上</button>";
    var grid = albumBox.querySelector(".album-grid");
    SETS.forEach(function (item) {
      var cv = document.createElement("canvas"); cv.width = 200; cv.height = 300;
      var c = cv.getContext("2d"), have = got.indexOf(item.id) >= 0;
      if (have) painting(c, item, 0, 0, 200, 300, 0);
      else { c.fillStyle = "#e6dcc4"; c.fillRect(0, 0, 200, 300); c.fillStyle = "#8a7a66"; c.font = "90px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("？", 100, 150); }
      cv.setAttribute("aria-label", have ? item.words[2] : "还没收集到");
      grid.appendChild(cv);
    });
    albumBox.querySelector("button").addEventListener("click", showAlbum);
    NY.api.stage.appendChild(albumBox);
  }

  function draw(c, api) {
    var L = layout(api), x = L.cx - L.dw / 2, y = L.top, dw = L.dw, dh = L.dh;
    // 檐角与门框
    var fw = dw * 0.07;
    c.fillStyle = "#4f5a57";
    c.beginPath(); c.moveTo(x - L.cw * 2, y - dh * 0.055); c.quadraticCurveTo(x - L.cw, y - dh * 0.06, x - L.cw * 0.7, y - dh * 0.13);
    c.lineTo(x + dw + L.cw * 0.7, y - dh * 0.13); c.quadraticCurveTo(x + dw + L.cw, y - dh * 0.06, x + dw + L.cw * 2, y - dh * 0.055);
    c.lineTo(x + dw + L.cw * 1.6, y - dh * 0.025); c.lineTo(x - L.cw * 1.6, y - dh * 0.025); c.fill();
    c.fillStyle = "#6f4a2f"; c.fillRect(x - fw, y - fw * 1.5, dw + fw * 2, dh + fw * 1.5);
    // 门后的年画
    painting(c, set, x, y, dw, dh, api.clock);
    // 两扇门向两边收起
    var leaf = dw / 2 * (1 - open * 0.9);
    [-1, 1].forEach(function (d) {
      var lx = d < 0 ? x : x + dw - leaf;
      var g = c.createLinearGradient(lx, 0, lx + leaf, 0);
      g.addColorStop(0, d < 0 ? "#5f3b24" : "#86583a"); g.addColorStop(1, d < 0 ? "#86583a" : "#5f3b24");
      c.fillStyle = g; c.fillRect(lx, y, leaf, dh);
      c.strokeStyle = "rgba(30,16,8,.45)"; c.lineWidth = 2;
      for (var i = 1; i < 4; i++) { c.beginPath(); c.moveTo(lx + leaf * i / 4, y); c.lineTo(lx + leaf * i / 4, y + dh); c.stroke(); }
      c.strokeRect(lx, y, leaf, dh);
      // 门钉与门环
      c.fillStyle = "#c9a04a";
      for (var r = 0; r < 4; r++) for (var k = 0; k < 2; k++) { c.beginPath(); c.arc(lx + leaf * (0.28 + k * 0.44), y + dh * (0.1 + r * 0.09), dw * 0.014 * (1 - open * 0.5), 0, TAU); c.fill(); }
      var ringX = d < 0 ? lx + leaf - dw * 0.07 * (1 - open) : lx + dw * 0.07 * (1 - open);
      if (open < 0.5) {
        c.beginPath(); c.arc(ringX, y + dh * 0.6, dw * 0.03, 0, TAU); c.fill();
        c.strokeStyle = "#c9a04a"; c.lineWidth = dw * 0.012; c.beginPath(); c.arc(ringX, y + dh * 0.6 + dw * 0.055, dw * 0.04, 0, TAU); c.stroke();
      }
    });
    // 门槛
    c.fillStyle = "#8f9490"; c.fillRect(x - fw * 1.6, y + dh, dw + fw * 3.2, Math.max(10, dh * 0.03));
    // 横批
    var bw = dw * 0.72, bh = Math.max(34, dh * 0.085), by = y - bh * 0.95;
    c.fillStyle = "#a9402e"; c.fillRect(L.cx - bw / 2, by, bw, bh);
    c.strokeStyle = "#e8c56a"; c.lineWidth = 2; c.strokeRect(L.cx - bw / 2 + 4, by + 4, bw - 8, bh - 8);
    c.fillStyle = "#fbe7ae"; c.font = (bh * 0.7) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
    set.words[2].split("").forEach(function (ch, i) { c.fillText(ch, L.cx - bw * 0.33 + bw * 0.22 * i, by + bh * 0.54); });
    var ls = Math.max(30, L.cw * 1.1);
    if (api.W / 2 - L.side - L.cw > ls * 1.2) {
      var sway = Math.sin(api.clock) * 0.025;
      D.lantern(c, L.cx - L.side - L.cw * 1.9, y + ls * 0.4, ls, sway);
      D.lantern(c, L.cx + L.side + L.cw * 1.9, y + ls * 0.4, ls, -sway);
    }
    // 目标位置、定位点
    scrolls.forEach(function (s) {
      var t = target(L, s);
      if (s.stage === "smooth" || s.stage === "done") return;
      c.save();
      c.fillStyle = "rgba(251,248,239,.7)"; c.fillRect(t.x - L.cw / 2, t.y - L.ch / 2, L.cw, L.ch);
      c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = "#a9402e"; c.strokeRect(t.x - L.cw / 2, t.y - L.ch / 2, L.cw, L.ch);
      verticalText(c, s.name + "贴这里", t.x, t.y - L.ch * 0.25, L.ch * 0.5, Math.min(L.cw * 0.66, L.ch / 11), "#a23a2a");
      c.restore();
      [0, 1].forEach(function (n) {
        if (s.stage === "glue") return;
        var p = dot(L, s, n), lit = n < s.dots, next = n === s.dots && s.stage === "dots";
        var r = Math.max(14, L.cw * 0.32) * (next ? 1 + Math.sin(api.clock * 6) * 0.18 : 1);
        if (next) { circle(c, p.x, p.y, r * 1.9, "rgba(255,210,90,.45)"); }
        circle(c, p.x, p.y, r, lit ? "#e3ab34" : next ? "#f7d566" : "#d9d0bb");
        c.strokeStyle = "#6f4a2f"; c.lineWidth = 3; c.stroke();
        c.fillStyle = "#4a2f1d"; c.font = r + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n ? "下" : "上", p.x, p.y + 1);
      });
    });
    scrolls.forEach(function (s) { if (!s.key) couplet(c, L, s); });
    scrolls.forEach(function (s) { if (s.key) couplet(c, L, s); });
    // 现在该做什么
    if (api.state === "playing" && !placedAll) {
      var lines = [scrolls[1], scrolls[0]].map(function (s) { return s.name + "：" + NEXT_TEXT[s.stage]; });
      var same = scrolls[0].stage === scrolls[1].stage;
      var text = same ? NEXT_TEXT[scrolls[0].stage] : lines.join("　");
      var fs = Math.max(17, Math.min(30, api.W * 0.028));
      c.font = fs + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
      var rows = !same && c.measureText(text).width > api.W - 40 ? lines : [text];
      rows.forEach(function (row, i) {
        var tw = c.measureText(row).width + 30, ty = api.H - fs - 8 - (rows.length - 1 - i) * fs * 1.7;
        D.roundRect(c, api.W / 2 - tw / 2, ty - fs * 0.75, tw, fs * 1.5, fs * 0.7); c.fillStyle = "rgba(251,248,239,.96)"; c.fill(); c.strokeStyle = "#b58a35"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#4a2f1d"; c.fillText(row, api.W / 2, ty + 1);
      });
    }
  }

  // 在春联上刷浆糊时，手变成刷子
  function drawHand(c, h, api) {
    var L = layout(api);
    var brushing = scrolls.some(function (s) { return s.stage === "glue" && over(L, h, s.x, s.y, 0.6); });
    if (!brushing) { NY.drawCursor(h); return; }
    var r = h.r;
    c.save(); c.translate(h.x, h.y); c.rotate(-0.5);
    c.fillStyle = "#f4ecd4"; c.strokeStyle = "#8a6a2c"; c.lineWidth = 2;
    D.roundRect(c, -r * 0.85, -r * 0.1, r * 1.7, r * 0.75, 5); c.fill(); c.stroke();
    for (var i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * r * 0.2, r * 0.1); c.lineTo(i * r * 0.22, r * 0.62); c.stroke(); }
    c.fillStyle = h.color; D.roundRect(c, -r * 0.95, -r * 0.45, r * 1.9, r * 0.38, 4); c.fill();
    c.fillStyle = "#8a5c37"; D.roundRect(c, -r * 0.2, -r * 1.7, r * 0.4, r * 1.3, 6); c.fill();
    c.restore();
  }

  NY.run({
    title: "贴春联",
    intro: "照着老手艺来：<b>刷浆糊、定位置、贴上去、抹平整</b>。把手放到哪里，哪里就动起来。<b>上联贴右边，下联贴左边</b>。开门的年画可以收集。",
    againLabel: "换一副再贴",
    init: function (api) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = "年画册"; b.addEventListener("click", showAlbum);
      api.stage.querySelector("#top").appendChild(b);
      choose(); setup(api);
      if (document.fonts) document.fonts.load("40px NYBrush");
    },
    prepare: function (api) { if (placedAll) choose(); setup(api); },
    start: function (api) { if (placedAll) choose(); setup(api); api.toast("先刷浆糊"); },
    resize: function (api, ow, oh) {
      if (!ow || !oh) return;
      scrolls.forEach(function (s) { s.x *= api.W / ow; s.y *= api.H / oh; });
    },
    drawHand: drawHand,
    update: update,
    draw: draw
  });
})();
