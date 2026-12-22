// 舞狮：大家动起来，狮子跟着动；跟着鼓点动，彩带更多
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var DURATION = 60, BEAT = 0.625;
  var meter = 0, beatT = 0, beats = 0, pulse = 0, finale = -1, people = {}, wasUp = {};
  var lion = { x: 0, lift: 0, tilt: 0, mouth: 0, hop: 0, blink: 0 };

  function reset() { meter = 0; beatT = 0; beats = 0; finale = -1; people = {}; wasUp = {}; }

  function update(dt, api) {
    var playing = api.state === "playing";
    beatT += dt; pulse = Math.max(0, pulse - dt * 4); lion.hop = Math.max(0, lion.hop - dt * 3);
    lion.blink -= dt; if (lion.blink < -3.2) lion.blink = 0.14;
    if (beatT >= BEAT) {
      beatT -= BEAT; beats++; pulse = 1;
      if (playing) { NY.audio.drum(beats % 4 === 1 ? 0.55 : 0.32); if (beats % 8 === 0) NY.audio.cymbal(); }
    }
    // 把大家的动作汇总给狮子
    var parts = api.hands.concat(api.heads), head = {}, sumX = 0, n = 0, raised = 0, lean = 0;
    api.heads.forEach(function (h) { head[h.player] = h; sumX += h.x; n++; });
    api.hands.forEach(function (h) {
      var face = head[h.player];
      var up = face ? h.y < face.y + face.r : h.y < api.H * 0.38;
      if (up) raised++;
      lean += (h.y - api.H * 0.5) / api.H * (h.x < api.W / 2 ? -1 : 1);
      if (!n) sumX += h.x;
    });
    var targetX = n ? sumX / n : api.hands.length ? sumX / api.hands.length : api.W / 2;
    var up = api.hands.length ? raised / api.hands.length : 0;
    lion.x += (((targetX - api.W / 2) * 0.45) - lion.x) * Math.min(1, dt * 5);
    lion.lift += (up - lion.lift) * Math.min(1, dt * 7);
    lion.tilt += (Math.max(-0.28, Math.min(0.28, lean * 0.45 + lion.x / api.W * 0.6)) - lion.tilt) * Math.min(1, dt * 5);
    lion.mouth += (Math.max(up, lion.hop) - lion.mouth) * Math.min(1, dt * 10);

    if (!playing) return;
    if (finale >= 0) {
      finale += dt; lion.hop = 0.5 + Math.abs(Math.sin(finale * 7)) * 0.5;
      if (Math.random() < dt * 9) api.confetti(api.W * (0.15 + Math.random() * 0.7), api.H * (0.25 + Math.random() * 0.3), 22);
      if (finale > 3.2) api.finish("醒狮贺岁，大吉大利", "热闹值满啦，一共用了 " + Math.round(api.time - finale) + " 秒。");
      return;
    }

    // 每个人单独计：明显挥手、点头抬头、举手，都算一次动作
    var near = Math.min(beatT, BEAT - beatT) < 0.18;
    parts.forEach(function (h) {
      var st = people[h.player] || (people[h.player] = { wait: 0 });
      var isHead = h.side === "head";
      var fast = h.speed > api.H * (isHead ? 0.2 : 0.5);
      var up = false;
      if (!isHead) {
        var face = head[h.player];
        var isUp = face ? h.y < face.y : h.y < api.H * 0.32;
        up = isUp && !wasUp[h.key]; wasUp[h.key] = isUp;
      }
      if ((fast || up) && st.wait <= 0) {
        st.wait = 0.42;
        // 人多时每一下少算一点，一局不至于几秒就结束
        meter = Math.min(100, meter + (near ? 2.4 : 1.5) / Math.sqrt(Math.max(1, api.people)));
        lion.hop = 1;
        api.confetti(h.x, h.y, near ? 16 : 7);
        if (near) { api.floatText(h.x, h.y - h.r, "好！", h.color); NY.audio.catchIt(); }
      }
    });
    Object.keys(people).forEach(function (k) { people[k].wait -= dt; });

    api.hud("热闹 " + Math.floor(meter) + "% · " + Math.max(0, Math.ceil(DURATION - api.time)) + " 秒");
    if (meter >= 100) { finale = 0; NY.audio.gong(); NY.audio.success(); api.toast("狮王贺岁！"); }
    else if (api.time >= DURATION) {
      NY.audio.gong(); api.confetti(api.W / 2, api.H * 0.35, 100);
      api.finish("舞狮结束，新年好", "热闹值 " + Math.floor(meter) + "%。动作大一点，狮子更精神！");
    }
  }

  function scales(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = "#e8c56a"; c.lineWidth = 2;
    [1, 0.6].forEach(function (k) { c.beginPath(); c.arc(x, y - r * 0.15, r * k, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); });
  }
  function fluff(c, x, y, r) { c.fillStyle = "#fbf6ea"; c.strokeStyle = "rgba(111,74,47,.35)"; c.lineWidth = r < 1 ? r * 0.07 : 1.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); } // r<1 表示在缩放过的狮头坐标里

  function drawLion(c, api) {
    var S = Math.min(api.W * 0.66, api.H * 0.52), t = api.clock;
    var x = api.W / 2 + lion.x;
    var y = api.H * 0.53 - lion.lift * S * 0.2 - lion.hop * S * 0.06 + Math.sin(t * 2.4) * S * 0.012;
    var floor = Math.min(api.H * 0.93, api.H * 0.53 + S * 0.72);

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

  function draw(c, api) {
    var s = Math.max(38, api.U * 0.09), sway = Math.sin(api.clock * 1.1) * 0.03;
    D.lantern(c, s * 0.9, api.U * 0.2, s, sway);
    D.lantern(c, api.W - s * 0.9, api.U * 0.2, s, -sway);
    drawLion(c, api);
    if (api.state !== "playing") return;
    // 热闹条
    var w = Math.min(api.W * 0.7, 520), h = Math.max(20, api.U * 0.032), x = (api.W - w) / 2, y = api.H - h - 16;
    D.roundRect(c, x, y, w, h, h / 2); c.fillStyle = "rgba(251,248,239,.95)"; c.fill();
    if (meter > 0) { D.roundRect(c, x, y, Math.max(h, w * meter / 100), h, h / 2); c.fillStyle = "#c9962f"; c.fill(); }
    D.roundRect(c, x, y, w, h, h / 2); c.strokeStyle = "#6f4a2f"; c.lineWidth = 3; c.stroke();
    // 鼓：跟着它动
    var r = Math.max(30, api.U * 0.07) * (1 + pulse * 0.16), dx = Math.max(r + 14, x - r - 6), dy = y - (dx + r > x ? r + 8 : r * 0.5);
    c.fillStyle = "#8a3426"; c.beginPath(); c.arc(dx, dy, r, 0, TAU); c.fill();
    c.fillStyle = "#f3e3bd"; c.beginPath(); c.arc(dx, dy, r * 0.74, 0, TAU); c.fill();
    c.strokeStyle = "#b58a35"; c.lineWidth = 4; c.beginPath(); c.arc(dx, dy, r * 0.87, 0, TAU); c.stroke();
    c.fillStyle = "#4a2f1d"; c.font = (r * 0.9) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("咚", dx, dy + 2);
  }

  NY.run({
    title: "舞狮",
    intro: "站起来，<b>举手、抬头、挥挥手臂</b>，醒狮就跟着你们动。听着鼓点动，撒的彩带更多。不用很准，动起来就热闹！",
    music: true,
    prepare: reset,
    start: function (api) { reset(); api.toast("锣鼓响起来！"); NY.audio.gong(); },
    update: function (dt, api) { update(dt, api); },
    // 开始页上狮子也会呼吸眨眼
    draw: draw
  });
})();
