// 接元宝：用手或头接住落下的元宝，装进贴红符的镂空花篮
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var DURATION = 45;
  var items = [], flying = [], count = 0, spawn = 0, bump = 0;
  var BIG_AT = [9, 21, 33], big = null, bigNext = 0, bigCaught = 0, warned = -1, nag = 0;

  function basket(api) {
    var w = Math.min(api.W * 0.6, api.H * 0.38, 380), h = w * 0.46;
    return { cx: api.W / 2, w: w, h: h, top: api.H - h - api.H * 0.035 };
  }

  function drawBasket(c, api) {
    var b = basket(api), x = b.cx - b.w / 2, y = b.top + Math.sin(bump * 20) * bump * 8, w = b.w, h = b.h;
    var inset = w * 0.13;
    function body() {
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + w * 0.01, y + h * 0.6, x + inset * 0.5, y + h, x + inset, y + h);
      c.lineTo(x + w - inset, y + h); c.bezierCurveTo(x + w - inset * 0.5, y + h, x + w * 0.99, y + h * 0.6, x + w, y); c.closePath();
    }
    // 提手
    c.save(); c.lineCap = "round";
    c.strokeStyle = "#6f4a2f"; c.lineWidth = w * 0.035;
    c.beginPath(); c.moveTo(x + w * 0.04, y); c.bezierCurveTo(x + w * 0.08, y - h * 1.05, x + w * 0.92, y - h * 1.05, x + w * 0.96, y); c.stroke();
    c.strokeStyle = "#c59a5b"; c.lineWidth = w * 0.01; c.setLineDash([w * 0.03, w * 0.025]); c.stroke(); c.setLineDash([]);
    // 里面攒下的元宝，从镂空处看得见
    var s = w * 0.17, rows = [5, 6, 7, 6], n = 0, total = Math.min(count, 24);
    body(); c.fillStyle = "rgba(251,248,239,.45)"; c.fill();
    for (var r = 0; r < rows.length && n < total; r++) {
      var per = [4, 5, 6, 9][r];
      for (var i = 0; i < per && n < total; i++, n++) {
        var span = w * [0.56, 0.66, 0.74, 0.8][r];
        D.yuanbao(c, b.cx - span / 2 + (i + 0.5) * span / per + Math.sin(n * 7.3) * s * 0.08,
          y + h * (0.78 - r * 0.24) + Math.cos(n * 3.1) * s * 0.05, s, Math.sin(n * 5.7) * 0.25);
      }
    }
    // 竹编：斜向细篾条，留大孔
    c.save(); body(); c.clip();
    c.strokeStyle = "rgba(111,74,47,.92)"; c.lineWidth = Math.max(2.5, w * 0.012);
    var gap = w * 0.13;
    for (var k = -6; k <= 14; k++) {
      c.beginPath(); c.moveTo(x + k * gap, y); c.lineTo(x + k * gap + h * 0.8, y + h); c.stroke();
      c.beginPath(); c.moveTo(x + k * gap, y); c.lineTo(x + k * gap - h * 0.8, y + h); c.stroke();
    }
    c.restore();
    body(); c.strokeStyle = "#4a2f1d"; c.lineWidth = w * 0.022; c.stroke();
    // 篮口与篮底
    c.lineWidth = w * 0.05; c.strokeStyle = "#8a5c37"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke();
    c.lineWidth = w * 0.012; c.strokeStyle = "#d4ab6a"; c.setLineDash([w * 0.025, w * 0.02]); c.stroke(); c.setLineDash([]);
    c.lineWidth = w * 0.04; c.strokeStyle = "#8a5c37"; c.beginPath(); c.moveTo(x + inset, y + h); c.lineTo(x + w - inset, y + h); c.stroke();
    c.restore();
    D.fu(c, b.cx, y + h * 0.52, h * 0.42, "福");
  }

  function update(dt, api) {
    bump = Math.max(0, bump - dt * 2.5);
    var b = basket(api), i;
    for (i = flying.length - 1; i >= 0; i--) {
      var f = flying[i]; f.t += dt / 0.55;
      var e = f.t * f.t * (3 - 2 * f.t);
      f.x = f.fx + (b.cx - f.fx) * e; f.y = f.fy + (b.top - f.fy) * e - Math.sin(Math.min(1, f.t) * Math.PI) * api.U * 0.12;
      if (f.t >= 1) { flying.splice(i, 1); count += f.value || 1; bump = f.value ? 1 : 0.5; api.burst(b.cx, b.top, "#e8c56a", f.value ? 40 : 10, f.value ? 1.2 : 0.6); }
    }
    if (api.state !== "playing") return;

    var total = flying.reduce(function (a, f) { return a + (f.value || 1); }, count);
    var left = Math.max(0, Math.ceil(DURATION - api.time));
    api.hud("元宝 " + total + " 个 · 还剩 " + left + " 秒");
    if (api.time >= DURATION) {
      count = total; flying = []; items = []; big = null;
      NY.audio.success(); api.confetti(api.W / 2, api.H * 0.45, 90);
      api.finish("接到 " + count + " 个元宝", (bigCaught ? "还抱回了 " + bigCaught + " 个大元宝！" : count >= 15 ? "财源滚滚，新年大吉！" : "元宝进篮，福气进门！"), bigCaught * 2 + (count >= 30 ? 1 : 0));
      return;
    }

    updateBig(dt, api);

    spawn -= dt;
    if (spawn <= 0 && api.time < DURATION - 1.5) {
      var size = Math.max(64, api.U * 0.13);
      items.push({ x: size + Math.random() * (api.W - size * 2), y: -size, s: size, v: api.H * (0.16 + 0.08 * api.time / DURATION) * (0.85 + Math.random() * 0.3), rot: (Math.random() - 0.5) * 0.6, ph: Math.random() * TAU });
      spawn = 0.85 / (1 + 0.35 * Math.max(0, api.people - 1));
    }

    var catchers = api.hands.concat(api.heads);
    for (i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      it.y += it.v * dt; it.ph += dt * 2;
      if (it.y > api.H + it.s) { items.splice(i, 1); continue; }
      for (var j = 0; j < catchers.length; j++) {
        var p = catchers[j];
        if (Math.hypot(it.x - p.x, it.y - p.y) < p.r + it.s * 0.48) {
          items.splice(i, 1);
          it.fx = it.x; it.fy = it.y; it.t = 0; flying.push(it);
          api.burst(it.x, it.y, "#ffd76a", 22, 1);
          api.floatText(it.x, it.y - it.s * 0.4, "+1", p.color);
          NY.audio.catchIt();
          break;
        }
      }
    }
  }

  // 大元宝：要两只手从左右两边一起托住
  function updateBig(dt, api) {
    nag -= dt;
    if (bigNext < BIG_AT.length && api.time >= BIG_AT[bigNext] - 1.8 && warned < bigNext) {
      warned = bigNext; api.toast("大元宝来啦，两个人一起托！"); NY.audio.gong();
    }
    if (bigNext < BIG_AT.length && api.time >= BIG_AT[bigNext]) {
      var s = Math.max(150, api.U * 0.32);
      big = { x: api.W * (0.34 + Math.random() * 0.32), y: -s * 0.4, s: s, hold: 0, taps: 0, big: true };
      bigNext++;
    }
    if (!big) return;
    var lefts = [], rights = [], touching = 0;
    api.hands.forEach(function (h) {
      if (Math.hypot(h.x - big.x, h.y - big.y) > big.s * 0.6 + h.r) return;
      touching++;
      if (h.x < big.x - big.s * 0.08) lefts.push(h); else if (h.x > big.x + big.s * 0.08) rights.push(h);
    });
    var both = api.mode === "camera" || api.hands.length > 1 ? lefts.length && rights.length : false;
    if (both) {
      big.hold += dt;
      if (Math.random() < dt * 14) api.burst(big.x + (Math.random() - 0.5) * big.s, big.y, "#ffd76a", 6, 0.7);
    } else {
      big.hold = Math.max(0, big.hold - dt * 1.5);
      big.y += api.H * 0.09 * dt;
      if (api.mode === "camera" && touching && nag <= 0) {
        nag = 1.4; big.y -= api.H * 0.04; NY.audio.pick();
        api.floatText(big.x, big.y - big.s * 0.4, "两边一起托！", "#a23a2a");
      }
    }
    var tapped = api.taps.some(function (q) { return Math.hypot(q.x - big.x, q.y - big.y) < big.s * 0.6; });
    if (tapped) { big.taps++; big.y -= api.H * 0.03; NY.audio.pick(); if (big.taps < 3) api.floatText(big.x, big.y - big.s * 0.4, "再点 " + (3 - big.taps) + " 下", "#a23a2a"); }
    if (big.hold >= 1 || big.taps >= 3) {
      var coop = big.hold >= 1 && lefts.some(function (a) { return rights.some(function (b) { return a.player !== b.player; }); });
      big.value = coop ? 10 : 5; big.fx = big.x; big.fy = big.y; big.t = 0; big.rot = 0;
      flying.push(big); bigCaught++;
      api.toast(coop ? "合作成功 +10" : "大元宝到手 +5"); NY.audio.success(); if (coop) NY.audio.gong();
      api.confetti(big.x, big.y, coop ? 90 : 45); api.burst(big.x, big.y, "#ffd76a", 50, 1.6);
      big = null;
    } else if (big.y > api.H + big.s) big = null;
  }

  function drawBig(c, api) {
    if (!big) return;
    var wob = Math.sin(api.clock * 3) * 0.06;
    glowIngot(c, big.x, big.y, big.s, wob);
    D.fu(c, big.x, big.y + big.s * 0.12, big.s * 0.17, "福");
    // 左右两个托手的位置
    [-1, 1].forEach(function (d) {
      var x = big.x + d * big.s * 0.52;
      c.save(); c.setLineDash([8, 7]); c.lineWidth = 4; c.strokeStyle = "#fbf8ef"; c.beginPath(); c.arc(x, big.y + big.s * 0.12, big.s * 0.16, 0, TAU); c.stroke();
      c.setLineDash([]); c.fillStyle = "#4a2f1d"; c.font = big.s * 0.15 + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineWidth = 5; c.strokeStyle = "#fbf8ef"; c.strokeText("托", x, big.y + big.s * 0.12); c.fillText("托", x, big.y + big.s * 0.12); c.restore();
    });
    if (big.hold > 0) {
      c.lineWidth = 12; c.lineCap = "round"; c.strokeStyle = "#c9502f"; c.beginPath();
      c.arc(big.x, big.y, big.s * 0.66, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, big.hold)); c.stroke();
    }
  }

  function glowIngot(c, x, y, s, rot) {
    var g = c.createRadialGradient(x, y, s * 0.1, x, y, s * 0.85);
    g.addColorStop(0, "rgba(255,221,120,.7)"); g.addColorStop(1, "rgba(255,221,120,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.85, 0, TAU); c.fill();
    D.yuanbao(c, x, y, s, rot);
  }

  function reset() { items = []; flying = []; count = 0; big = null; bigNext = 0; bigCaught = 0; warned = -1; }
  NY.bigIngot = function () { return big; };

  NY.run({
    title: "接元宝",
    intro: "用<b>手</b>或<b>头</b>去接金元宝。<b>大元宝</b>要两只手从左右一起托住，两个人合作托住算 10 个！触屏或鼠标连点三下。",
    showHeads: true,
    endTop: true,
    prepare: reset,
    start: function (api) { reset(); spawn = 0.3; api.toast("元宝来啦！"); },
    update: update,
    draw: function (c, api) {
      var s = Math.max(38, api.U * 0.09), sway = Math.sin(api.clock * 0.9) * 0.02;
      D.lantern(c, s * 0.9, api.U * 0.2, s, sway);
      D.lantern(c, api.W - s * 0.9, api.U * 0.2, s, -sway);
      drawBasket(c, api);
      items.forEach(function (it) { glowIngot(c, it.x, it.y, it.s, it.rot + Math.sin(it.ph) * 0.12); });
      drawBig(c, api);
      flying.forEach(function (f) { glowIngot(c, f.x, f.y, f.s * (1 - f.t * (f.big ? 0.7 : 0.4)), f.rot + f.t * 3); });
    }
  });
})();
