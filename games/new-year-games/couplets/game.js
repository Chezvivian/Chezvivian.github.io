// 贴春联：把上下联贴到门两侧，门打开见年画
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  // [上联（贴右边）, 下联（贴左边）, 横批]
  var SETS = [
    ["春风送暖千家乐", "瑞雪迎年万户欢", "喜迎新春"],
    ["天增岁月人增寿", "春满乾坤福满门", "四季长安"],
    ["一堂和气迎新岁", "满院春光庆团圆", "阖家欢乐"]
  ];
  var round = -1, scrolls = [], words = SETS[0], open = 0, openT = 0, placedAll = false;

  function layout(api) {
    var W = api.W, H = api.H;
    var dh = Math.min(H * 0.68, W * 1.0), dw = Math.min(dh * 0.62, W * 0.55);
    var top = Math.max(H * 0.2, 120);
    if (top + dh > H - 16) dh = H - 16 - top;
    var cw = dw * 0.18, ch = dh * 0.8;
    return { cx: W / 2, top: top, dw: dw, dh: dh, cw: cw, ch: ch, ty: top + dh * 0.56, side: dw / 2 + cw * 0.78 };
  }
  function target(L, s) { return { x: L.cx + s.dir * L.side, y: L.ty }; }
  function home(L, s) { return { x: L.cx + s.dir * L.cw * 0.9, y: L.ty }; }

  function prepare(api) {
    var L = layout(api);
    words = SETS[Math.max(0, round) % SETS.length];
    open = 0; openT = 0; placedAll = false;
    scrolls = [
      { dir: 1, name: "上联", text: words[0], key: null, hover: 0, placed: false, lost: 0, dy: 0 },
      { dir: -1, name: "下联", text: words[1], key: null, hover: 0, placed: false, lost: 0, dy: 0 }
    ];
    scrolls.forEach(function (s) { var h = home(L, s); s.x = h.x; s.y = h.y; });
  }

  function update(dt, api) {
    var L = layout(api), holding = {};
    scrolls.forEach(function (s) { if (s.key) holding[s.key] = true; });
    if (placedAll) {
      openT += dt;
      var k = Math.min(1, Math.max(0, (openT - 0.6) / 1.8));
      open = 1 - Math.pow(1 - k, 4);
    }
    scrolls.forEach(function (s) {
      var t = target(L, s);
      if (s.placed) { s.x += (t.x - s.x) * Math.min(1, dt * 10); s.y += (t.y - s.y) * Math.min(1, dt * 10); return; }
      if (api.state !== "playing") return;
      if (s.key) {
        var h = null;
        api.hands.forEach(function (x) { if (x.key === s.key) h = x; });
        if (h) { s.lost = 0; s.x = h.x; s.y = h.y + s.dy; }
        else if ((s.lost += dt) > 0.9) { s.key = null; s.hover = 0; }
        // 判定放宽：靠近门边就算贴上
        if (Math.abs(s.x - t.x) < L.cw * 1.3 && Math.abs(s.y - t.y) < L.ch * 0.3) {
          s.placed = true; s.key = null;
          NY.audio.place(); api.burst(t.x, s.y, "#e8c56a", 30, 1);
          api.floatText(t.x, t.y - L.ch * 0.3, s.name + "贴好啦", "#a23a2a");
        }
      } else {
        var hm = home(L, s);
        s.x += (hm.x - s.x) * Math.min(1, dt * 6); s.y += (hm.y - s.y) * Math.min(1, dt * 6);
        var over = null;
        api.hands.forEach(function (x) {
          if (!holding[x.key] && Math.abs(x.x - s.x) < L.cw * 0.5 + x.r * 0.4 && Math.abs(x.y - s.y) < L.ch / 2) over = x;
        });
        s.hover = over ? s.hover + dt : 0;
        if (s.hover > 0.3) {
          s.key = over.key; holding[over.key] = true; s.lost = 0;
          s.dy = Math.max(-L.ch * 0.25, Math.min(L.ch * 0.25, s.y - over.y));
          NY.audio.pick();
        }
      }
    });
    if (api.state !== "playing") return;
    var n = scrolls.filter(function (s) { return s.placed; }).length;
    api.hud("贴好 " + n + " / 2");
    if (n === 2 && !placedAll) { placedAll = true; openT = 0; NY.audio.success(); api.toast("开门迎春！"); api.confetti(L.cx, L.top + L.dh * 0.3, 90); }
    if (placedAll && openT > 3.4) api.finish("开门见喜", "横批：" + words[2] + "。年年有余！");
  }

  function verticalText(c, text, x, top, h, size, color) {
    c.fillStyle = color; c.font = size + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
    var step = h / text.length;
    for (var i = 0; i < text.length; i++) c.fillText(text[i], x, top + step * (i + 0.5));
  }

  function couplet(c, L, s) {
    var x = s.x - L.cw / 2, y = s.y - L.ch / 2, lifted = !!s.key;
    c.save();
    c.shadowColor = "rgba(50,30,15,.4)"; c.shadowBlur = lifted ? 24 : 8; c.shadowOffsetY = lifted ? 16 : 4;
    c.fillStyle = "#a9402e"; c.fillRect(x, y, L.cw, L.ch);
    c.shadowColor = "transparent";
    c.strokeStyle = "#e8c56a"; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, L.cw - 8, L.ch - 8);
    verticalText(c, s.text, s.x, y + L.ch * 0.03, L.ch * 0.94, Math.min(L.cw * 0.74, L.ch / 8), "#fbe7ae");
    c.restore();
  }

  // 原创年画：鲤跃莲开
  function painting(c, x, y, w, h, t) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    var bg = c.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, "#f8ecc9"); bg.addColorStop(1, "#dfe8dc");
    c.fillStyle = bg; c.fillRect(x, y, w, h);
    var u = w / 100, cx = x + w / 2, cy = y + h * 0.5;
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
    verticalText(c, "年年有余", x + u * 14, y + u * 8, u * 56, u * 13, "#2a2b28");
    c.fillStyle = "#a9402e"; c.fillRect(x + u * 10, y + u * 67, u * 8, u * 8);
    verticalText(c, "福", x + u * 14, y + u * 67, u * 8, u * 6.5, "#fbe7ae");
    c.strokeStyle = "#b58a35"; c.lineWidth = u * 2; c.strokeRect(x + u * 3, y + u * 3, w - u * 6, h - u * 6);
    c.restore();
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
    painting(c, x, y, dw, dh, api.clock);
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
    words[2].split("").forEach(function (ch, i) { c.fillText(ch, L.cx - bw * 0.33 + bw * 0.22 * i, by + bh * 0.54); });
    var ls = Math.max(30, L.cw * 1.1);
    if (api.W / 2 - L.side - L.cw > ls * 1.2) {
      var sway = Math.sin(api.clock) * 0.025;
      D.lantern(c, L.cx - L.side - L.cw * 1.9, y + ls * 0.4, ls, sway);
      D.lantern(c, L.cx + L.side + L.cw * 1.9, y + ls * 0.4, ls, -sway);
    }
    // 目标位置
    scrolls.forEach(function (s) {
      if (s.placed) return;
      var t = target(L, s);
      c.save();
      c.fillStyle = "rgba(251,248,239,.75)"; c.fillRect(t.x - L.cw / 2, t.y - L.ch / 2, L.cw, L.ch);
      c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = "#a9402e"; c.strokeRect(t.x - L.cw / 2, t.y - L.ch / 2, L.cw, L.ch);
      verticalText(c, s.name + "贴这里", t.x, t.y - L.ch * 0.25, L.ch * 0.5, Math.min(L.cw * 0.66, L.ch / 11), "#a23a2a");
      c.restore();
    });
    scrolls.forEach(function (s) { if (!s.key) couplet(c, L, s); });
    scrolls.forEach(function (s) { if (s.key) couplet(c, L, s); });
  }

  NY.run({
    title: "贴春联",
    intro: "把手<b>放在春联上停一下</b>，春联就跟着手走。<b>上联贴右边，下联贴左边</b>，两幅都贴好，大门就打开啦。",
    againLabel: "换一副再贴",
    init: function (api) { prepare(api); },
    prepare: prepare,
    start: function (api) { round++; prepare(api); api.toast("贴春联啦！"); },
    resize: function (api, ow, oh) {
      if (!ow || !oh) return;
      scrolls.forEach(function (s) { s.x *= api.W / ow; s.y *= api.H / oh; });
    },
    update: update,
    draw: draw
  });
})();
