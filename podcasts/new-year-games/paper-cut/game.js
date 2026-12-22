// 剪窗花：纸对折，手在纸上划过就剪开；展开后左右对称
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var R = 480;                                  // 纸的半径（内部像素）
  var half = document.createElement("canvas");  // 对折的半张纸：折痕在左边
  half.width = R; half.height = R * 2;
  var hc = half.getContext("2d");
  var unfolded = false, unfoldT = 0, cut = 0, prev = {}, snipWait = 0, made = [];
  var cutBtns = [];

  function hole(path) { hc.save(); hc.globalCompositeOperation = "destination-out"; path(); hc.fill(); hc.restore(); }
  function petal(x, y, len, wid, ang) {
    hole(function () {
      hc.translate(x, y); hc.rotate(ang); hc.beginPath(); hc.moveTo(0, 0);
      hc.quadraticCurveTo(len * 0.5, -wid, len, 0); hc.quadraticCurveTo(len * 0.5, wid, 0, 0);
    });
  }

  function freshPaper() {
    hc.globalCompositeOperation = "source-over";
    hc.clearRect(0, 0, R, R * 2);
    hc.fillStyle = "#b23c2b";
    hc.beginPath(); hc.arc(0, R, R * 0.93, -Math.PI / 2, Math.PI / 2); hc.fill();
    // 花边
    for (var i = 0; i <= 10; i++) {
      var a = -Math.PI / 2 + i / 10 * Math.PI;
      hc.beginPath(); hc.arc(Math.cos(a) * R * 0.9, R + Math.sin(a) * R * 0.9, R * 0.09, 0, TAU); hc.fill();
    }
    // 预先剪好的一点纹样，剪得少也好看
    for (i = 0; i < 9; i++) {
      var b = -Math.PI / 2 + (i + 0.5) / 9 * Math.PI;
      petal(Math.cos(b) * R * 0.78, R + Math.sin(b) * R * 0.78, R * 0.13, R * 0.05, b);
    }
    [-1.35, -0.55, 0.55, 1.35].forEach(function (a2) { petal(Math.cos(a2) * R * 0.05, R + Math.sin(a2) * R * 0.05, R * 0.16, R * 0.055, a2); });
    cut = 0; prev = {};
  }

  function geom(api) {
    var rad = Math.min(api.H * 0.33, api.W * (api.W < 560 ? 0.8 : 0.52), 460);
    var cy = Math.max(api.H * 0.5, rad + 80);
    if (api.W < 560) cy = api.H * 0.47;
    return { rad: rad, cx: api.W / 2, cy: cy, fold: api.W / 2 - rad / 2, k: rad / R };
  }

  // 整幅窗花（左右镜像），amount 0~1 表示展开程度
  function flower(c, src, cx, cy, rad, amount) {
    var w = rad, h = rad * 2;
    c.drawImage(src, cx, cy - rad, w, h);
    c.save(); c.translate(cx, 0); c.scale(-amount, 1); c.drawImage(src, 0, cy - rad, w, h); c.restore();
  }

  function showButtons(api) {
    var playing = api.state === "playing" && !unfolded;
    cutBtns.forEach(function (b) { if (b.hidden === playing) b.hidden = !playing; });
  }

  function doUnfold() {
    var api = NY.api;
    if (unfolded || api.state !== "playing") return;
    unfolded = true; unfoldT = 0; api.hud(""); NY.audio.success();
  }
  function doRecut() {
    if (NY.api.state !== "playing") return;
    freshPaper(); NY.audio.pick(); NY.api.toast("换了一张新纸");
  }

  function update(dt, api) {
    showButtons(api);
    snipWait -= dt;
    var g = geom(api);
    if (unfolded) {
      unfoldT += dt;
      if (unfoldT > 1.8 && api.state === "playing") {
        var copy = document.createElement("canvas");
        copy.width = R; copy.height = R * 2; copy.getContext("2d").drawImage(half, 0, 0);
        made.push(copy); if (made.length > 6) made.shift();
        api.confetti(api.W / 2, api.H * 0.3, 90);
        api.finish("好漂亮的窗花", "这张已经贴在上面了，再剪一张不一样的吧。");
      }
      return;
    }
    if (api.state !== "playing") return;
    api.hud("手在红纸上划一划就能剪");
    var seen = {};
    api.hands.forEach(function (h) {
      seen[h.key] = true;
      var px = (h.x - g.fold) / g.k, py = (h.y - g.cy) / g.k + R;
      var p = prev[h.key];
      var cutting = api.time > 0.6 && (api.mode === "camera" || h.down);
      if (!p || !cutting) { prev[h.key] = { x: px, y: py }; return; }
      var d = Math.hypot(px - p.x, py - p.y);
      if (d < 7) return;                        // 手抖不算
      var inside = px > -30 && Math.hypot(Math.max(0, px), py - R) < R * 1.02;
      if (inside && d < R * 0.6 && cut < R * 9) {
        hc.save(); hc.globalCompositeOperation = "destination-out";
        hc.lineCap = "round"; hc.lineJoin = "round"; hc.lineWidth = 34;
        hc.beginPath(); hc.moveTo(p.x, p.y); hc.lineTo(px, py); hc.stroke(); hc.restore();
        cut += d;
        if (snipWait <= 0) { NY.audio.snip(); snipWait = 0.13; api.burst(h.x, h.y, "#b23c2b", 4, 0.5); }
        if (cut >= R * 9) api.toast("剪得够多啦，展开看看吧");
      }
      p.x = px; p.y = py;
    });
    Object.keys(prev).forEach(function (k) { if (!seen[k]) delete prev[k]; });
  }

  function drawScissors(c, h) {
    var s = h.r, a = Math.atan2(h.vy, h.vx), snap = h.speed > 40 ? Math.abs(Math.sin(performance.now() / 70)) * 0.3 : 0.28;
    if (h.speed < 40) a = -Math.PI / 2;
    c.save(); c.translate(h.x, h.y); c.rotate(a); c.lineCap = "round";
    [-1, 1].forEach(function (d) {
      c.save(); c.rotate(d * snap);
      [["#fbf8ef", 11], [h.color, 6]].forEach(function (st) {
        c.strokeStyle = st[0]; c.lineWidth = st[1];
        c.beginPath(); c.moveTo(s * 0.9, 0); c.lineTo(-s * 0.55, 0); c.stroke();
        c.beginPath(); c.arc(-s * 1.0, d * s * 0.22, s * 0.38, 0, TAU); c.stroke();
      });
      c.restore();
    });
    c.fillStyle = "#4a2f1d"; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
    c.restore();
  }

  function windowFrame(c, x, y, s) {
    c.fillStyle = "rgba(251,248,239,.93)"; c.fillRect(x - s, y - s, s * 2, s * 2);
    c.strokeStyle = "rgba(111,74,47,.28)"; c.lineWidth = 4;
    for (var i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(x + i * s / 2, y - s); c.lineTo(x + i * s / 2, y + s); c.stroke();
      c.beginPath(); c.moveTo(x - s, y + i * s / 2); c.lineTo(x + s, y + i * s / 2); c.stroke();
    }
    c.strokeStyle = "#6f4a2f"; c.lineWidth = Math.max(5, s * 0.05); c.strokeRect(x - s, y - s, s * 2, s * 2);
  }

  function draw(c, api) {
    var g = geom(api);
    if (unfolded) {
      var e = Math.min(1, unfoldT / 1.3); e = 1 - Math.pow(1 - e, 4);
      var rad = g.rad * (1 - 0.12 * e), cy = g.cy - api.H * 0.09 * e, cx = g.fold + (api.W / 2 - g.fold) * e;
      windowFrame(c, api.W / 2, cy, rad * 1.04);
      flower(c, half, cx, cy, rad, e);
    } else {
      windowFrame(c, g.cx, g.cy, g.rad * 1.04);
      c.save(); c.shadowColor = "rgba(60,30,15,.35)"; c.shadowBlur = 14; c.shadowOffsetY = 6;
      c.drawImage(half, g.fold, g.cy - g.rad, g.rad, g.rad * 2); c.restore();
      c.save(); c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeStyle = "#4a2f1d";
      c.beginPath(); c.moveTo(g.fold, g.cy - g.rad); c.lineTo(g.fold, g.cy + g.rad); c.stroke(); c.restore();
      c.fillStyle = "#4a2f1d"; c.font = Math.max(20, g.rad * 0.09) + "px " + NY.BRUSH; c.textAlign = "right"; c.textBaseline = "middle";
      "对折处".split("").forEach(function (ch, i) { c.fillText(ch, g.fold - 10, g.cy + (i - 1) * Math.max(22, g.rad * 0.1)); });
    }
    // 剪好的窗花留在画面下方
    var s = Math.max(22, Math.min(api.U * 0.052, api.W / 15));
    made.forEach(function (m, i) {
      // 窄屏底部有按钮和结果卡，改放在顶部
      var x = api.W / 2 + (i - (made.length - 1) / 2) * s * 2.25, y = api.W < 560 ? 132 + s : api.H - s * 1.1 - 5;
      c.fillStyle = "rgba(251,248,239,.95)"; c.strokeStyle = "#6f4a2f"; c.lineWidth = 3;
      c.fillRect(x - s * 1.05, y - s * 1.05, s * 2.1, s * 2.1); c.strokeRect(x - s * 1.05, y - s * 1.05, s * 2.1, s * 2.1);
      flower(c, m, x, y, s, 1);
    });
    if (!unfolded) {
      var ls = Math.max(34, api.U * 0.075);
      if (g.cx - g.rad * 1.1 > ls * 2.6) {
        D.lantern(c, ls * 0.9, api.U * 0.2, ls, Math.sin(api.clock) * 0.02);
        D.lantern(c, api.W - ls * 0.9, api.U * 0.2, ls, -Math.sin(api.clock) * 0.02);
      }
    }
  }

  function button(api, cls, label, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn side " + cls; b.textContent = label; b.hidden = true;
    b.setAttribute("data-dwell", "");
    b.addEventListener("click", fn);
    api.stage.appendChild(b); cutBtns.push(b);
  }

  function reset() { unfolded = false; unfoldT = 0; freshPaper(); }

  NY.run({
    title: "剪窗花",
    intro: "红纸已经对折好了。<b>手在纸上划过，就会剪开</b>，两边一模一样。剪好后把手停在“展开看看”上。用鼠标时，按住再划。",
    againLabel: "再剪一张",
    init: function (api) {
      button(api, "left", "重新剪", doRecut);
      button(api, "right main", "展开看看", doUnfold);
      reset();
    },
    prepare: function (api) { reset(); showButtons(api); },
    start: function (api) { reset(); api.toast("开始剪啦！"); },
    drawHand: function (c, h) { if (unfolded) { c.save(); c.strokeStyle = h.color; c.lineWidth = 5; c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.stroke(); c.restore(); } else drawScissors(c, h); },
    update: update,
    draw: draw
  });
})();
