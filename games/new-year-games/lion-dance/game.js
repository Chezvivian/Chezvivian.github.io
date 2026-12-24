// 舞狮：左右走位、上板凳、采青、吐春联，一步一步闯关
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var BEAT = 0.625;
  var STEPS = [
    { name: "向左走", finger: "按住屏幕左边不松手", tip: "大家往左边走，踩亮灯笼" },
    { name: "向右走", finger: "按住屏幕右边不松手", tip: "大家往右边走，踩亮灯笼" },
    { name: "上板凳", finger: "按住屏幕上方，狮子往上爬", tip: "举起手别放下，狮子一层层往上爬" },
    { name: "采青", finger: "按住青菜球", tip: "把手伸向青菜球" },
    { name: "吐春联", tip: "狮子送祝福啦" }
  ];
  var WORDS = ["大吉大利", "龙马精神", "心想事成", "阖家安康", "步步高升", "喜气洋洋"];
  var beatT = 0, beats = 0, pulse = 0, wait = {}, words = WORDS[0];
  var step = 0, stepT = 0, hold = 0, cheer = 0, level = 0, pause = 0;
  var lion = { x: 0, lift: 0, tilt: 0, mouth: 0, hop: 0, blink: 0, level: 0 };

  function reset() {
    step = 0; stepT = 0; hold = 0; cheer = 0; level = 0; pause = 0; wait = {};
    lion.level = 0; lion.x = 0;
    words = WORDS[Math.floor(Math.random() * WORDS.length)];
  }

  function geom(api) {
    var floor = api.H * 0.92, S = Math.min(api.W * 0.44, api.H * 0.3);
    return { floor: floor, S: S, stepH: api.H * 0.095, side: Math.min(api.W * 0.28, api.W / 2 - S * 0.62) };
  }
  function relaxed() { return stepT > 20; }
  function greens(api) {
    var g = geom(api);
    return { x: api.W / 2 + Math.min(api.W * 0.3, g.S * 1.15), y: api.H * 0.27, r: Math.max(34, api.U * 0.065) };
  }
  NY.lionState = function () { return { step: step, level: level, veg: greens(NY.api) }; };

  function complete(api) {
    NY.audio.gong(); NY.audio.success();
    api.confetti(api.W / 2 + lion.x, api.H * 0.45, 70);
    cheer = 1.4; hold = 0;
  }

  // 当前这一步的动作做到了吗
  function doing(api, head) {
    var hands = api.hands;
    if (!hands.length) return false;
    if (step < 2) {
      var list = api.heads.length ? api.heads : hands, mean = 0, far = 0;
      list.forEach(function (h) { mean += h.x / list.length; });
      var dir = step === 0 ? -1 : 1, lim = relaxed() ? 0.05 : 0.14;
      hands.forEach(function (h) { if ((h.x - api.W / 2) * dir > api.W * 0.27) far++; });
      return (mean - api.W / 2) * dir > api.W * lim || far >= Math.ceil(hands.length / 2);
    }
    if (step === 2) {
      var up = hands.filter(function (h) {
        var face = head[h.player];
        return face ? h.y < face.y + (relaxed() ? face.r * 2 : 0) : h.y < api.H * (relaxed() ? 0.55 : 0.4);
      }).length;
      return up >= Math.max(1, Math.floor(hands.length * 0.4));
    }
    if (step === 3) {
      var v = greens(api), reach = v.r * (relaxed() ? 2.2 : 1);
      return hands.some(function (h) { return Math.hypot(h.x - v.x, h.y - v.y) < reach + h.r; });
    }
    return false;
  }

  function update(dt, api) {
    var playing = api.state === "playing", g = geom(api);
    beatT += dt; pulse = Math.max(0, pulse - dt * 4); lion.hop = Math.max(0, lion.hop - dt * 3);
    lion.blink -= dt; if (lion.blink < -3.2) lion.blink = 0.14;
    if (beatT >= BEAT) {
      beatT -= BEAT; beats++; pulse = 1;
      if (playing) { NY.audio.drum(beats % 4 === 1 ? 0.5 : 0.28); if (beats % 8 === 0) NY.audio.cymbal(); }
    }
    var head = {}, sumX = 0, n = 0, raised = 0, lean = 0;
    api.heads.forEach(function (h) { head[h.player] = h; sumX += h.x; n++; });
    api.hands.forEach(function (h) {
      var face = head[h.player];
      if (face ? h.y < face.y + face.r : h.y < api.H * 0.38) raised++;
      lean += (h.y - api.H * 0.5) / api.H * (h.x < api.W / 2 ? -1 : 1);
      if (!n) sumX += h.x / api.hands.length;
    });
    var meanX = n ? sumX / n : api.hands.length ? sumX : api.W / 2;
    var up = api.hands.length ? raised / api.hands.length : 0;
    // 狮子站在当前进度的位置上，身子还会跟着大家轻轻晃
    var baseX = [0, -g.side, 0, 0, 0][step];
    var follow = Math.max(-1, Math.min(1, (meanX - api.W / 2) / (api.W * 0.3))) * (step < 2 ? g.side * 0.7 : api.W * 0.04);
    var goalX = baseX + (cheer > 0 ? 0 : follow);
    if (step === 0 && cheer > 0) goalX = -g.side;
    if (step === 1 && cheer > 0) goalX = g.side;
    if (cheer > 0) lion.hop = 0.4 + Math.abs(Math.sin(cheer * 9)) * 0.6;
    lion.x += (goalX - lion.x) * Math.min(1, dt * 4);
    lion.lift += (up - lion.lift) * Math.min(1, dt * 7);
    lion.tilt += (Math.max(-0.22, Math.min(0.22, lean * 0.4 + (meanX - api.W / 2) / api.W * 0.3)) - lion.tilt) * Math.min(1, dt * 5);
    lion.mouth += (Math.max(up, lion.hop, step === 4 ? 1 : 0) - lion.mouth) * Math.min(1, dt * 10);
    lion.level += Math.max(-dt * 6, Math.min(dt * 1.8, level - lion.level));

    if (!playing) return;

    // 动一动就撒彩带
    api.hands.concat(api.heads).forEach(function (h) {
      if ((wait[h.key] = (wait[h.key] || 0) - dt) <= 0 && h.speed > api.H * (h.side === "head" ? 0.25 : 0.6)) {
        wait[h.key] = 0.5; lion.hop = 1;
        api.confetti(h.x, h.y, Math.min(beatT, BEAT - beatT) < 0.18 ? 10 : 4);
      }
    });

    api.hud("第 " + (step + 1) + " 步 / 5 · " + STEPS[step].name);
    if (cheer > 0) {
      cheer -= dt;
      if (cheer <= 0) { step++; stepT = 0; hold = 0; if (step === 4) NY.audio.gong(); }
      return;
    }
    stepT += dt;
    if (step === 4) {
      if (Math.random() < dt * 6) api.confetti(api.W * (0.15 + Math.random() * 0.7), api.H * 0.3, 16);
      if (stepT > 4.5) api.finish("采青成功，" + words, "五步全部走完，一共用了 " + Math.round(api.time) + " 秒。", api.time < 45 ? 5 : api.time < 75 ? 3 : 1);
      return;
    }
    if (pause > 0) { pause -= dt; return; }
    var need = [0.8, 0.8, 1.2, 0.6][step];
    hold = doing(api, head) ? hold + dt : Math.max(0, hold - dt);
    // 实在做不出来也能走完
    if (hold >= need || stepT > 40) {
      if (step === 2) {
        level++; hold = 0; pause = 0.9; stepT = Math.min(stepT, 20);
        NY.audio.drum(0.8); api.floatText(api.W / 2, api.H * 0.45, "上第 " + level + " 层！", "#a23a2a");
        if (level >= 3) complete(api);
      } else complete(api);
    }
  }

  function scales(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = "#e8c56a"; c.lineWidth = 2;
    [1, 0.6].forEach(function (k) { c.beginPath(); c.arc(x, y - r * 0.15, r * k, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); });
  }
  function fluff(c, x, y, r) { c.fillStyle = "#fbf6ea"; c.strokeStyle = "rgba(111,74,47,.35)"; c.lineWidth = r < 1 ? r * 0.07 : 1.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); } // r<1 表示在缩放过的狮头坐标里

  function drawLion(c, api) {
    var g0 = geom(api), S = g0.S, t = api.clock;
    var x = api.W / 2 + lion.x;
    var climb = Math.sin((lion.level % 1) * Math.PI) * S * 0.18; // 跳上板凳时的弧线
    var floor = g0.floor - lion.level * g0.stepH - climb;
    var y = floor - S * 0.72 - lion.lift * S * 0.1 - lion.hop * S * 0.06 + Math.sin(t * 2.4) * S * 0.012;

    // 身披：向两侧起伏
    for (var i = 9; i >= 0; i--) {
      var k = i / 9, bx = x + S * (0.12 + k * 0.55), by = y + S * 0.12 + Math.sin(t * 4 - i * 0.7) * S * (0.03 + lion.hop * 0.03) + k * S * 0.1;
      scales(c, bx, by, S * (0.24 - k * 0.11), i % 2 ? "#a9402e" : "#c56a2d");
    }
    for (i = 0; i < 6; i++) fluff(c, x + S * 0.68 + Math.cos(i) * S * 0.05, y + S * 0.18 + Math.sin(i * 2 + t * 5) * S * 0.05, S * 0.05);
    // 舞狮人的腿脚
    [-0.26, -0.08, 0.2, 0.42].forEach(function (dx, n) {
      var fx = x + dx * S, step = Math.max(0, Math.sin(t * 5 + n * 1.7)) * S * 0.05 * (0.4 + lion.hop);
      c.strokeStyle = "#2f5f66"; c.lineCap = "round"; c.lineWidth = S * 0.085;
      c.beginPath(); c.moveTo(fx, y + S * 0.3); c.lineTo(fx, floor - step - S * 0.06); c.stroke();
      c.fillStyle = "#c9a04a"; c.beginPath(); c.ellipse(fx, floor - step, S * 0.085, S * 0.05, 0, 0, TAU); c.fill();
      fluff(c, fx, floor - step - S * 0.055, S * 0.04);
    });

    c.save(); c.translate(x, y); c.rotate(lion.tilt); c.scale(S, S);
    var lw = function (px) { return px / S; };
    // 耳朵
    [-1, 1].forEach(function (d) {
      c.save(); c.translate(d * 0.37, -0.26); c.rotate(d * (0.5 + Math.sin(t * 6) * 0.08 + lion.hop * 0.25));
      c.fillStyle = "#2f7f86"; c.beginPath(); c.ellipse(0, 0, 0.09, 0.15, 0, 0, TAU); c.fill();
      c.fillStyle = "#e79a8c"; c.beginPath(); c.ellipse(0, 0.02, 0.045, 0.09, 0, 0, TAU); c.fill(); c.restore();
    });
    // 下巴与胡须（张嘴时下移）
    var open = 0.03 + lion.mouth * 0.14;
    c.fillStyle = "#6e241b"; c.beginPath(); c.ellipse(0, 0.2 + open * 0.4, 0.27, 0.07 + open * 0.7, 0, 0, TAU); c.fill();
    c.fillStyle = "#e79a8c"; c.beginPath(); c.ellipse(0, 0.24 + open, 0.12, 0.05, 0, 0, TAU); c.fill();
    for (var i2 = 0; i2 < 13; i2++) { var a = i2 / 12 * Math.PI; fluff(c, Math.cos(a) * 0.3, 0.23 + open + Math.sin(a) * 0.13 + Math.sin(t * 5 + i2) * 0.006, 0.06); }
    c.fillStyle = "#d9a62e"; c.strokeStyle = "#7d5311"; c.lineWidth = lw(3);
    c.beginPath(); c.moveTo(-0.29, 0.2 + open); c.quadraticCurveTo(0, 0.34 + open * 1.4, 0.29, 0.2 + open); c.quadraticCurveTo(0, 0.45 + open * 1.4, -0.29, 0.2 + open); c.fill(); c.stroke();
    // 头
    var g = c.createRadialGradient(-0.12, -0.18, 0.05, 0, -0.04, 0.5);
    g.addColorStop(0, "#f4cd68"); g.addColorStop(1, "#cf8f27");
    c.fillStyle = g; c.strokeStyle = "#7d5311";
    c.beginPath(); c.moveTo(-0.4, 0.16); c.bezierCurveTo(-0.5, -0.3, -0.3, -0.46, 0, -0.46); c.bezierCurveTo(0.3, -0.46, 0.5, -0.3, 0.4, 0.16);
    c.quadraticCurveTo(0.2, 0.24, 0, 0.17); c.quadraticCurveTo(-0.2, 0.24, -0.4, 0.16); c.fill(); c.stroke();
    // 额头花纹、角、宝镜
    c.fillStyle = "#a9402e"; c.beginPath(); c.moveTo(0, -0.46); c.bezierCurveTo(0.22, -0.4, 0.14, -0.24, 0, -0.14); c.bezierCurveTo(-0.14, -0.24, -0.22, -0.4, 0, -0.46); c.fill();
    c.fillStyle = "#2f7f86"; c.beginPath(); c.moveTo(-0.07, -0.43); c.quadraticCurveTo(-0.02, -0.62, 0.04, -0.66); c.quadraticCurveTo(0.03, -0.55, 0.08, -0.43); c.fill();
    fluff(c, 0.04, -0.66, 0.04);
    c.fillStyle = "#eef5f4"; c.strokeStyle = "#b58a35"; c.lineWidth = lw(5); c.beginPath(); c.arc(0, -0.28, 0.06, 0, TAU); c.fill(); c.stroke();
    // 眼睛
    [-1, 1].forEach(function (d) {
      var ex = d * 0.19, ey = -0.08;
      c.fillStyle = "#2f7f86"; c.beginPath(); c.ellipse(ex, ey, 0.14, 0.13, 0, 0, TAU); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(ex, ey, 0.105, 0, TAU); c.fill();
      if (lion.blink > 0) { c.fillStyle = "#cf8f27"; c.beginPath(); c.arc(ex, ey, 0.11, 0, TAU); c.fill(); c.strokeStyle = "#4a2f1d"; c.lineWidth = lw(4); c.beginPath(); c.moveTo(ex - 0.09, ey + 0.02); c.quadraticCurveTo(ex, ey + 0.07, ex + 0.09, ey + 0.02); c.stroke(); }
      else {
        c.fillStyle = "#2a2b28"; c.beginPath(); c.arc(ex + lion.x / api.W * 0.08, ey + 0.012 - lion.lift * 0.025, 0.063, 0, TAU); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(ex - 0.02, ey - 0.022, 0.02, 0, TAU); c.fill();
      }
      for (var j = 0; j < 7; j++) fluff(c, ex + d * (-0.12 + j * 0.043), ey - 0.14 - Math.sin(j / 6 * Math.PI) * 0.035 - lion.mouth * 0.02, 0.033);
    });
    // 鼻子与上唇
    c.fillStyle = "#a9402e"; c.strokeStyle = "#7a271c"; c.lineWidth = lw(3);
    c.beginPath(); c.ellipse(0, 0.075, 0.13, 0.08, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#4a1a12"; [-0.05, 0.05].forEach(function (nx) { c.beginPath(); c.arc(nx, 0.095, 0.022, 0, TAU); c.fill(); });
    c.fillStyle = "#e8c56a"; c.beginPath(); c.arc(-0.035, 0.045, 0.02, 0, TAU); c.fill();
    c.strokeStyle = "#a9402e"; c.lineWidth = lw(9); c.lineCap = "round";
    c.beginPath(); c.moveTo(-0.34, 0.14); c.quadraticCurveTo(-0.16, 0.23, 0, 0.16); c.quadraticCurveTo(0.16, 0.23, 0.34, 0.14); c.stroke();
    c.fillStyle = "#fff";
    [-0.2, -0.12, 0.12, 0.2].forEach(function (tx) { c.beginPath(); c.moveTo(tx - 0.03, 0.185); c.lineTo(tx, 0.245); c.lineTo(tx + 0.03, 0.188); c.fill(); });
    // 腮边绒球
    [-1, 1].forEach(function (d) { for (var j = 0; j < 4; j++) fluff(c, d * (0.42 - j * 0.012), 0.02 + j * 0.055, 0.045); c.fillStyle = "#a9402e"; c.beginPath(); c.arc(d * 0.34, 0.03, 0.04, 0, TAU); c.fill(); });
    c.restore();
  }

  // ---------- 场景与指引 ----------
  function stool(c, api) {
    var g = geom(api), x = api.W / 2 + g.S * 0.08;
    var show = step >= 2 ? 3 : 0;
    for (var i = 0; i < show; i++) {
      var w = g.S * (1.25 - i * 0.14), top = g.floor - (i + 1) * g.stepH, reached = i < level;
      c.globalAlpha = reached || i < lion.level ? 1 : 0.3;
      c.fillStyle = "#8a5c37"; c.fillRect(x - w / 2, top, w, g.stepH * 0.24);
      c.fillRect(x - w * 0.42, top, w * 0.09, g.stepH); c.fillRect(x + w * 0.33, top, w * 0.09, g.stepH);
      c.fillStyle = "#e8c56a"; c.fillRect(x - w / 2, top + g.stepH * 0.09, w, g.stepH * 0.05);
      c.globalAlpha = 1;
    }
  }

  function stepLantern(c, api, dir, lit) {
    var g = geom(api), x = api.W / 2 + dir * g.side, y = g.floor + api.H * 0.01, r = api.U * 0.075;
    c.save();
    if (lit) { var gl = c.createRadialGradient(x, y, 0, x, y, r * 2.4); gl.addColorStop(0, "rgba(255,210,100,.85)"); gl.addColorStop(1, "rgba(255,210,100,0)"); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 2.4, 0, TAU); c.fill(); }
    c.fillStyle = lit ? "#c9503a" : "rgba(160,80,60,.55)"; c.beginPath(); c.ellipse(x, y, r * 1.3, r * 0.5, 0, 0, TAU); c.fill();
    c.strokeStyle = "#e8c56a"; c.lineWidth = 3; c.stroke(); c.beginPath(); c.ellipse(x, y, r * 0.6, r * 0.5, 0, 0, TAU); c.stroke();
    c.restore();
  }

  function arrow(c, x, y, len, ang, alpha) {
    c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = alpha;
    c.beginPath(); c.moveTo(len / 2, 0); c.lineTo(0, -len * 0.38); c.lineTo(0, -len * 0.15); c.lineTo(-len / 2, -len * 0.15);
    c.lineTo(-len / 2, len * 0.15); c.lineTo(0, len * 0.15); c.lineTo(0, len * 0.38); c.closePath();
    c.fillStyle = "#e3ab34"; c.fill(); c.lineWidth = 4; c.strokeStyle = "#fbf8ef"; c.stroke();
    c.restore();
  }

  function ring(c, x, y, r, p) {
    if (p <= 0) return;
    c.lineCap = "round"; c.lineWidth = 12; c.strokeStyle = "#fbf8ef"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.strokeStyle = "#c9502f"; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p)); c.stroke();
  }

  function guide(c, api) {
    var W = api.W, H = api.H, U = api.U, g = geom(api), bob = Math.sin(api.clock * 5) * U * 0.015;
    var len = Math.max(80, U * 0.17);
    if (cheer <= 0) {
      if (step === 0) arrow(c, W * 0.14 - bob, H * 0.55, len, Math.PI, 0.95);
      if (step === 1) arrow(c, W * 0.86 + bob, H * 0.55, len, 0, 0.95);
      if (step === 2) [0.13, 0.87].forEach(function (fx) { arrow(c, W * fx, H * 0.45 + bob * 2, len, -Math.PI / 2, 0.95); });
      var need = [0.8, 0.8, 1.2, 0.6][step] || 1;
      if (step < 2) ring(c, W / 2 + (step ? 1 : -1) * g.side, g.floor - g.S * 0.7, g.S * 0.62, hold / need);
      if (step === 2) ring(c, W / 2 + lion.x, g.floor - lion.level * g.stepH - g.S * 0.72, g.S * 0.62, hold / need);
    }
    if (step === 3 || (step === 2 && level >= 2)) {
      var v = greens(api), sw = Math.sin(api.clock * 2) * 6;
      c.strokeStyle = "#a9402e"; c.lineWidth = 4; c.beginPath(); c.moveTo(v.x, 0); c.lineTo(v.x + sw, v.y - v.r); c.stroke();
      for (var i = 0; i < 9; i++) {
        var a = i / 9 * TAU + 0.3;
        c.fillStyle = i % 2 ? "#4f8a4b" : "#72a95c"; c.beginPath(); c.ellipse(v.x + sw + Math.cos(a) * v.r * 0.55, v.y + Math.sin(a) * v.r * 0.55, v.r * 0.55, v.r * 0.34, a, 0, TAU); c.fill();
      }
      c.fillStyle = "#cfe6a8"; c.beginPath(); c.arc(v.x + sw, v.y, v.r * 0.42, 0, TAU); c.fill();
      D.fu(c, v.x + sw, v.y + v.r * 1.15, v.r * 0.6, "青");
      if (step === 3 && cheer <= 0) { arrow(c, v.x - v.r * 2.3 + bob, v.y, len * 0.7, 0, 0.95); ring(c, v.x, v.y, v.r * 1.35, hold / 0.6); }
    }
  }

  function route(c, api) {
    var W = api.W, n = STEPS.length, gap = Math.min(W * 0.17, 150), y = Math.max(W < 560 ? 148 : 96, api.H * 0.13);
    var r = Math.max(15, Math.min(24, W * 0.033));
    c.strokeStyle = "rgba(111,74,47,.6)"; c.lineWidth = 6; c.beginPath(); c.moveTo(W / 2 - gap * 2, y); c.lineTo(W / 2 + gap * 2, y); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    STEPS.forEach(function (s, i) {
      var x = W / 2 + (i - 2) * gap, done = i < step || (i === step && cheer > 0), cur = i === step && !done;
      var rr = cur ? r * (1.2 + pulse * 0.12) : r;
      c.fillStyle = done ? "#a9402e" : cur ? "#e3ab34" : "#f7f1e2"; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
      c.strokeStyle = "#6f4a2f"; c.lineWidth = 3; c.stroke();
      c.fillStyle = done ? "#fbe7ae" : "#4a2f1d"; c.font = (rr * 1.15) + "px " + NY.BRUSH; c.fillText(done ? "成" : String(i + 1), x, y + 1);
    });
    // 当前这一步的说明
    var tip = (api.mode === "pointer" && STEPS[step].finger || STEPS[step].tip) + (relaxed() && step < 4 ? "（差不多就行啦）" : "");
    var fs = Math.max(19, Math.min(34, W * 0.033));
    c.font = fs + "px " + NY.BRUSH;
    var tw = c.measureText(tip).width + 36, ty = y + r + fs;
    D.roundRect(c, W / 2 - tw / 2, ty - fs * 0.8, tw, fs * 1.6, fs * 0.7); c.fillStyle = "rgba(251,248,239,.95)"; c.fill(); c.strokeStyle = "#b58a35"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#4a2f1d"; c.fillText(tip, W / 2, ty + 2);
  }

  function scrollOut(c, api) {
    var g = geom(api), k = Math.min(1, stepT / 1.2), e = 1 - Math.pow(1 - k, 4);
    var w = Math.max(70, api.U * 0.14), h = Math.min(api.H * 0.55, w * 4.2) * e, x = api.W / 2 + lion.x - w / 2, y = g.floor - g.S * 0.5 - 3 * g.stepH * 0.4;
    y = Math.min(y, api.H - h - 14);
    c.fillStyle = "#a9402e"; c.fillRect(x, y, w, h);
    c.strokeStyle = "#e8c56a"; c.lineWidth = 3; c.strokeRect(x + 6, y + 6, w - 12, Math.max(0, h - 12));
    c.fillStyle = "#8a5c37"; c.fillRect(x - 10, y - 8, w + 20, 12); c.fillRect(x - 10, y + h - 4, w + 20, 12);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = "#fbe7ae"; c.font = (w * 0.66) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
    var full = Math.min(api.H * 0.55, w * 4.2);
    words.split("").forEach(function (ch, i) { c.fillText(ch, x + w / 2, y + full * (i + 0.5) / 4); });
    c.restore();
  }

  function draw(c, api) {
    var s = Math.max(38, api.U * 0.09), sway = Math.sin(api.clock * 1.1) * 0.03, g = geom(api);
    D.lantern(c, s * 0.9, api.U * 0.2, s, sway);
    D.lantern(c, api.W - s * 0.9, api.U * 0.2, s, -sway);
    var playing = api.state !== "start" && api.state !== "loading";
    if (playing && step < 2) stepLantern(c, api, step ? 1 : -1, hold > 0 || cheer > 0);
    stool(c, api);
    drawLion(c, api);
    if (api.state !== "playing" && api.state !== "done") return;
    guide(c, api);
    if (step === 4) scrollOut(c, api);
    route(c, api);
    if (cheer > 0) {
      var k = Math.min(1, (1.4 - cheer) / 0.25), size = Math.max(100, api.U * 0.24) * (2 - k);
      c.save(); c.globalAlpha = k; D.fu(c, api.W / 2, api.H * 0.5, size, "成"); c.restore();
    }
    // 鼓
    var r = Math.max(28, api.U * 0.06) * (1 + pulse * 0.16), dx = r + 18, dy = api.H - r - 16;
    c.fillStyle = "#8a3426"; c.beginPath(); c.arc(dx, dy, r, 0, TAU); c.fill();
    c.fillStyle = "#f3e3bd"; c.beginPath(); c.arc(dx, dy, r * 0.74, 0, TAU); c.fill();
    c.strokeStyle = "#b58a35"; c.lineWidth = 4; c.beginPath(); c.arc(dx, dy, r * 0.87, 0, TAU); c.stroke();
    c.fillStyle = "#4a2f1d"; c.font = (r * 0.9) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("咚", dx, dy + 2);
  }

  NY.run({
    title: "舞狮",
    intro: "带着醒狮走一趟<b>采青</b>：向左走、向右走、<b>举手</b>上板凳、伸手摘青菜球。每做成一步，锣鼓就响一声。触屏上按住对应的地方。",
    music: true,
    prepare: reset,
    start: function () { reset(); NY.audio.gong(); },
    update: update,
    draw: draw
  });
})();
