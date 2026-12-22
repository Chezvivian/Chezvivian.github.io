// 剪窗花：纸已经折好，把剪刀移到虚线图样上停一下就剪掉一处，剪完自动展开
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var R = 480; // 纸的半径（内部像素）

  var COLORS = {
    cinnabar: "#b23c2b", gold: "#b8861f", pink: "#c0516a", pine: "#2f6e58", indigo: "#2c4f7c",
    rainbow: ["#b23c2b", "#c9772b", "#b8861f", "#2f6e58", "#2c4f7c"]
  };
  // folds = 展开后的份数（二折 4、三折 6、四折 8）
  var PATTERNS = [
    { name: "福到门庭", folds: 8, outline: "circle", color: "cinnabar", emblem: "福", holes: ["drop", "leaf", "leaf", "diamond"] },
    { name: "三阳开泰", folds: 6, outline: "flower", color: "gold", emblem: "goat", holes: ["drop", "horn", "horn", "blossom"] },
    { name: "年年有鱼", folds: 4, outline: "circle", color: "indigo", emblem: "fish", holes: ["drop", "drop", "fish", "fish", "fish"] },
    { name: "腊梅迎春", folds: 8, outline: "octagon", color: "pink", emblem: "blossom", holes: ["blossom", "leaf", "leaf", "blossom"] },
    { name: "红灯高照", folds: 4, outline: "square", color: "cinnabar", emblem: "lantern", holes: ["diamond", "diamond", "leaf", "lantern", "leaf"] },
    { name: "招财进宝", folds: 8, outline: "square", color: "gold", emblem: "coin", holes: ["coin", "drop", "drop", "ingot"] },
    { name: "春满人间", folds: 8, outline: "flower", color: "rainbow", emblem: "春", holes: ["heart", "leaf", "leaf", "blossom"] },
    { name: "瑞雪丰年", folds: 6, outline: "hexagon", color: "pine", emblem: "snow", holes: ["diamond", "triangle", "triangle", "snow"] },
    { name: "喜气盈门", folds: 6, outline: "circle", color: "rainbow", emblem: "喜", holes: ["heart", "drop", "drop", "heart"] }
  ];
  // 每种折法的剪口位置 [离中心的远近, 在这一折里的角度比例, 大小]
  var SPOTS = {
    8: [[0.42, 0.5, 0.075], [0.63, 0.18, 0.07], [0.63, 0.82, 0.07], [0.8, 0.5, 0.095]],
    6: [[0.42, 0.5, 0.08], [0.63, 0.2, 0.08], [0.63, 0.8, 0.08], [0.79, 0.5, 0.1]],
    4: [[0.43, 0.27, 0.085], [0.43, 0.73, 0.085], [0.7, 0.14, 0.09], [0.72, 0.5, 0.11], [0.7, 0.86, 0.09]]
  };
  var FOLD_NAME = { 4: "二折", 6: "三折", 8: "四折" };

  var pat = null, last = -1, bag = [], cuts = [], paper = document.createElement("canvas"), view = document.createElement("canvas");
  var phase = "cut", phaseT = 0, sm = {}, snipT = {}, made = [], nextBtn = null;
  paper.width = paper.height = R * 2;
  var pc = paper.getContext("2d");

  function wedge() { return TAU / pat.folds; }
  // a：0~一折的角度
  function edge(a) {
    var w = wedge();
    switch (pat.outline) {
      case "square": return 0.72 / Math.max(Math.cos(a), pat.folds === 4 ? Math.sin(a) : 0);
      case "octagon": return 0.93 / Math.cos(a - Math.PI / 8);
      case "hexagon": return 0.88 / Math.cos(a - Math.PI / 6);
      case "flower": return 0.84 + 0.14 * Math.sin(Math.PI * a / w);
      default: return 0.95;
    }
  }

  // ---------- 剪口形状（大小 1，朝外是 +x） ----------
  function shape(c, type, s) {
    var i, a;
    c.beginPath();
    switch (type) {
      case "leaf": c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.85, s, 0); c.quadraticCurveTo(0, s * 0.85, -s, 0); break;
      case "drop": c.moveTo(-s, 0); c.bezierCurveTo(-s * 0.2, -s * 0.2, s * 0.2, -s * 0.85, s * 0.65, -s * 0.5); c.bezierCurveTo(s * 1.15, 0, s * 0.8, s * 0.7, s * 0.2, s * 0.6); c.bezierCurveTo(-s * 0.2, s * 0.5, -s * 0.4, s * 0.15, -s, 0); break;
      case "diamond": c.moveTo(-s, 0); c.lineTo(0, -s * 0.65); c.lineTo(s, 0); c.lineTo(0, s * 0.65); break;
      case "triangle": c.moveTo(s, 0); c.lineTo(-s * 0.7, -s * 0.8); c.lineTo(-s * 0.7, s * 0.8); break;
      case "fish":
        c.moveTo(s, 0); c.bezierCurveTo(s * 0.5, -s * 0.85, -s * 0.3, -s * 0.6, -s * 0.5, -s * 0.1); c.lineTo(-s * 1.1, -s * 0.6); c.lineTo(-s * 0.9, 0);
        c.lineTo(-s * 1.1, s * 0.6); c.lineTo(-s * 0.5, s * 0.1); c.bezierCurveTo(-s * 0.3, s * 0.6, s * 0.5, s * 0.85, s, 0); c.closePath();
        c.moveTo(s * 0.62, -s * 0.12); c.arc(s * 0.5, -s * 0.12, s * 0.12, 0, TAU); break;
      case "blossom":
        for (i = 0; i < 5; i++) { a = i / 5 * TAU; c.moveTo(Math.cos(a) * s, Math.sin(a) * s); c.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.45, a, a + TAU); }
        break;
      case "lantern":
        c.ellipse(0, 0, s * 0.72, s * 0.9, 0, 0, TAU);
        c.rect(-s * 1.05, -s * 0.34, s * 0.22, s * 0.68); c.rect(s * 0.83, -s * 0.34, s * 0.22, s * 0.68); break;
      case "coin": c.arc(0, 0, s * 0.9, 0, TAU); c.rect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); c.fill("evenodd"); c.beginPath(); break;
      case "ingot":
        c.moveTo(-s * 0.3, -s); c.bezierCurveTo(s * 0.7, -s * 0.9, s * 0.7, s * 0.9, -s * 0.3, s); c.quadraticCurveTo(0, s * 0.5, -s * 0.15, s * 0.4);
        c.bezierCurveTo(-s * 1.1, s * 0.3, -s * 1.1, -s * 0.3, -s * 0.15, -s * 0.4); c.quadraticCurveTo(0, -s * 0.5, -s * 0.3, -s); break;
      case "heart": c.moveTo(-s, 0); c.bezierCurveTo(-s * 0.2, -s * 0.3, s * 0.2, -s * 1.2, s * 0.8, -s * 0.6); c.quadraticCurveTo(s * 1.05, -s * 0.2, s * 0.55, 0); c.quadraticCurveTo(s * 1.05, s * 0.2, s * 0.8, s * 0.6); c.bezierCurveTo(s * 0.2, s * 1.2, -s * 0.2, s * 0.3, -s, 0); break;
      case "horn":
        c.lineWidth = s * 0.42; c.lineCap = "round"; c.arc(0, 0, s * 0.72, -Math.PI * 0.2, Math.PI * 1.35); c.stroke();
        c.beginPath(); c.arc(s * 0.1, -s * 0.05, s * 0.2, 0, TAU); break;
      case "snow":
        c.lineWidth = s * 0.24; c.lineCap = "round";
        for (i = 0; i < 6; i++) { a = i / 6 * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); }
        c.stroke(); c.beginPath(); c.arc(0, 0, s * 0.3, 0, TAU); break;
      default: c.arc(0, 0, s * 0.7, 0, TAU);
    }
    c.fill();
  }

  function fillStyle() {
    var col = COLORS[pat.color];
    if (typeof col === "string") return col;
    var g = pc.createRadialGradient(R, R, R * 0.15, R, R, R);
    col.forEach(function (v, i) { g.addColorStop(i / (col.length - 1), v); });
    return g;
  }

  // 在第 k 折的坐标里画（奇数折左右翻转）
  function inWedge(k, fn) {
    var w = wedge();
    pc.save(); pc.translate(R, R);
    if (k % 2) { pc.rotate((k + 1) * w); pc.scale(1, -1); } else pc.rotate(k * w);
    fn(); pc.restore();
  }
  function atSpot(spot, fn) {
    var a = spot[1] * wedge(), r = spot[0] * R * Math.min(1, edge(a) / 0.95);
    pc.save(); pc.translate(Math.cos(a) * r, Math.sin(a) * r); pc.rotate(a); fn(); pc.restore();
  }

  function emblem() {
    var s = R * 0.15, e = pat.emblem, i;
    pc.save(); pc.globalCompositeOperation = "destination-out"; pc.translate(R, R);
    // 内圈一段段剪开，中心仍然连着
    pc.lineWidth = R * 0.028; pc.lineCap = "round";
    for (i = 0; i < 8; i++) { pc.beginPath(); pc.arc(0, 0, R * 0.255, i / 8 * TAU + 0.14, (i + 1) / 8 * TAU - 0.14); pc.stroke(); }
    if (e === "goat") {
      pc.beginPath(); pc.ellipse(0, s * 0.18, s * 0.46, s * 0.68, 0, 0, TAU); pc.fill();
      pc.lineWidth = s * 0.24;
      [-1, 1].forEach(function (d) { pc.beginPath(); pc.arc(d * s * 0.6, -s * 0.32, s * 0.4, d < 0 ? 0 : Math.PI, d < 0 ? Math.PI * 1.6 : Math.PI * 2.6, false); pc.stroke(); });
      pc.globalCompositeOperation = "source-over"; pc.fillStyle = fillStyle();
      pc.translate(-R, -R);
      [-0.2, 0.2].forEach(function (x) { pc.beginPath(); pc.arc(R + x * s, R, s * 0.09, 0, TAU); pc.fill(); });
    } else if (e === "fish") { pc.rotate(-Math.PI / 2); shape(pc, "fish", s); }
    else if (e === "lantern") { pc.rotate(Math.PI / 2); shape(pc, "lantern", s); }
    else if (e === "blossom") { pc.rotate(-Math.PI / 2); shape(pc, "blossom", s); pc.globalCompositeOperation = "source-over"; pc.fillStyle = COLORS[pat.color]; pc.beginPath(); pc.arc(0, 0, s * 0.2, 0, TAU); pc.fill(); }
    else if (e === "coin" || e === "snow") shape(pc, e, s);
    else { pc.font = R * 0.34 + "px " + NY.BRUSH; pc.textAlign = "center"; pc.textBaseline = "middle"; pc.fillText(e, 0, R * 0.012); }
    pc.restore();
  }

  function render(withEmblem) {
    var w = wedge(), k, i;
    pc.globalCompositeOperation = "source-over";
    pc.clearRect(0, 0, R * 2, R * 2);
    pc.beginPath();
    for (i = 0; i <= 360; i++) {
      var th = i / 360 * TAU, local = th % (2 * w);
      if (local > w) local = 2 * w - local;
      var r = edge(local) * R;
      pc[i ? "lineTo" : "moveTo"](R + Math.cos(th) * r, R + Math.sin(th) * r);
    }
    pc.closePath(); pc.fillStyle = fillStyle(); pc.fill();
    for (k = 0; k < pat.folds; k++) inWedge(k, function () {
      pc.globalCompositeOperation = "destination-out";
      // 边上的锯齿花边是预先剪好的
      for (var j = 0; j < 4; j++) {
        var a = (j + 0.5) / 4 * w, rr = edge(a) * R;
        pc.save(); pc.translate(Math.cos(a) * rr * 0.94, Math.sin(a) * rr * 0.94); pc.rotate(a); shape(pc, "triangle", R * 0.026); pc.restore();
      }
      SPOTS[pat.folds].forEach(function (spot, n) {
        if (cuts[n]) atSpot(spot, function () { pc.strokeStyle = "#000"; shape(pc, pat.holes[n], spot[2] * R); });
      });
    });
    pc.globalCompositeOperation = "source-over";
    if (withEmblem) emblem();
  }

  function nextPattern() {
    if (!bag.length) bag = PATTERNS.map(function (_, i) { return i; });
    var n;
    do { n = Math.floor(Math.random() * bag.length); } while (bag[n] === last && bag.length > 1);
    last = bag.splice(n, 1)[0];
    pat = PATTERNS[last];
  }

  function newSheet() {
    nextPattern();
    cuts = SPOTS[pat.folds].map(function () { return 0; });
    cuts.progress = cuts.slice();
    phase = "cut"; phaseT = 0; sm = {}; snipT = {};
    render(false);
  }

  // 剪纸阶段的布局：扇形尖朝下
  function geom(api) {
    var w = wedge(), narrow = api.W < 560;
    var rs = Math.min(api.H * (narrow ? 0.55 : 0.66), api.W * (narrow ? 0.9 : 0.6) / (2 * Math.sin(w / 2)));
    return { rs: rs, x: api.W / 2, y: api.H * (narrow ? 0.48 : 0.52) + rs / 2, rot: -Math.PI / 2 - w / 2, k: rs / R };
  }
  function spotScreen(api, n) {
    var g = geom(api), s = SPOTS[pat.folds][n], a = s[1] * wedge(), r = s[0] * g.rs * Math.min(1, edge(a) / 0.95);
    return { x: g.x + Math.cos(a + g.rot) * r, y: g.y + Math.sin(a + g.rot) * r, r: Math.max(api.U * 0.055, s[2] * g.rs) };
  }
  NY.paperCutSpots = function () { return cuts.map(function (c, n) { var p = spotScreen(NY.api, n); p.done = !!c; return p; }); };

  function snip(api, n, hand) {
    if (cuts[n]) return;
    cuts[n] = 1; render(false);
    var p = spotScreen(api, n);
    if (hand) snipT[hand.key] = 0.3;
    NY.audio.snip(); api.burst(p.x, p.y, typeof COLORS[pat.color] === "string" ? COLORS[pat.color] : "#c9772b", 18, 0.8);
    api.floatText(p.x, p.y - p.r, "咔嚓", "#4a2f1d");
    if (cuts.every(Boolean)) { phase = "unfold"; phaseT = -0.5; NY.audio.success(); api.toast("展开啦！"); }
  }

  function update(dt, api) {
    var show = !(api.state === "playing" && phase === "cut");
    if (nextBtn.hidden !== show) nextBtn.hidden = show;
    var k;
    for (k in snipT) snipT[k] = Math.max(0, snipT[k] - dt);
    if (phase === "unfold") {
      var before = phaseT;
      phaseT += dt;
      if (before < 1.6 && phaseT >= 1.6) { render(true); NY.audio.place(); }
      api.hud("");
      if (phaseT > 2.6 && api.state === "playing") {
        var copy = document.createElement("canvas");
        copy.width = copy.height = R * 2; copy.getContext("2d").drawImage(paper, 0, 0);
        made.push(copy); if (made.length > 6) made.shift();
        api.confetti(api.W / 2, api.H * 0.3, 90);
        api.finish("好漂亮的窗花", "「" + pat.name + "」剪好了，已经贴在下面。", api.time < 30 ? 5 : api.time < 60 ? 3 : 1);
      }
      return;
    }
    if (api.state !== "playing") return;
    api.hud(pat.name + " · " + FOLD_NAME[pat.folds] + " · 还剩 " + cuts.filter(function (c) { return !c; }).length + " 处");

    // 剪刀位置单独做平滑，手抖不跟着抖
    var seen = {};
    api.hands.forEach(function (h) {
      seen[h.key] = true;
      var p = sm[h.key] || (sm[h.key] = { x: h.x, y: h.y });
      if (Math.hypot(h.x - p.x, h.y - p.y) > 5) { var f = 1 - Math.exp(-dt * 10); p.x += (h.x - p.x) * f; p.y += (h.y - p.y) * f; }
      p.near = -1;
    });
    Object.keys(sm).forEach(function (key) { if (!seen[key]) delete sm[key]; });
    if (api.time < 0.5) return;

    cuts.forEach(function (done, n) {
      if (done) return;
      var t = spotScreen(api, n), who = null;
      api.hands.forEach(function (h) {
        var p = sm[h.key];
        if (p.near < 0 && Math.hypot(p.x - t.x, p.y - t.y) < t.r + h.r * 0.5) { p.near = n; who = h; }
      });
      cuts.progress[n] = who ? cuts.progress[n] + dt : Math.max(0, cuts.progress[n] - dt * 2);
      var tapped = api.taps.some(function (q) { return Math.hypot(q.x - t.x, q.y - t.y) < t.r * 1.2; });
      if (cuts.progress[n] >= 0.55 || tapped) snip(api, n, who);
    });
  }

  function drawHand(c, h) {
    if (phase !== "cut") { NY.drawCursor(h); return; }
    var p = sm[h.key] || h, x = p.x, y = p.y;
    if (p.near >= 0 && !cuts[p.near]) { var t = spotScreen(NY.api, p.near); x += (t.x - x) * 0.7; y += (t.y - y) * 0.7; }
    var s = h.r, snapping = snipT[h.key] || 0, open = snapping > 0 ? 0.3 * Math.abs(Math.cos(snapping / 0.3 * Math.PI)) : 0.3;
    c.save(); c.translate(x, y); c.rotate(-Math.PI * 0.72); c.lineCap = "round";
    [-1, 1].forEach(function (d) {
      c.save(); c.rotate(d * open);
      [["#fbf8ef", 11], [h.color, 6]].forEach(function (st) {
        c.strokeStyle = st[0]; c.lineWidth = st[1];
        c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 1.35, 0); c.stroke();
        c.beginPath(); c.arc(-s * 1.75, d * s * 0.22, s * 0.4, 0, TAU); c.stroke();
      });
      c.restore();
    });
    c.fillStyle = "#4a2f1d"; c.beginPath(); c.arc(-s * 0.55, 0, 4, 0, TAU); c.fill();
    c.restore();
  }

  function windowFrame(c, x, y, s) {
    c.fillStyle = "rgba(251,248,239,.93)"; c.fillRect(x - s, y - s, s * 2, s * 2);
    c.strokeStyle = "rgba(111,74,47,.2)"; c.lineWidth = 4;
    for (var i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(x + i * s / 2, y - s); c.lineTo(x + i * s / 2, y + s); c.stroke();
      c.beginPath(); c.moveTo(x - s, y + i * s / 2); c.lineTo(x + s, y + i * s / 2); c.stroke();
    }
    c.strokeStyle = "#6f4a2f"; c.lineWidth = Math.max(5, s * 0.05); c.strokeRect(x - s, y - s, s * 2, s * 2);
  }

  // 画扇形范围 0~span 的部分
  function sheet(c, x, y, rs, rot, span) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rs * 1.08, 0, span); c.closePath(); c.clip();
    c.drawImage(paper, -rs, -rs, rs * 2, rs * 2);
    c.restore();
  }

  function draw(c, api) {
    var g = geom(api), w = wedge();
    if (phase === "unfold") {
      var e = Math.max(0, Math.min(1, phaseT / 1.5)), k = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
      var rf = Math.min(api.H * 0.33, api.W * 0.42), rs = g.rs + (rf - g.rs) * k;
      var x = api.W / 2, y = g.y + (api.H * 0.49 - g.y) * k;
      windowFrame(c, api.W / 2, api.H * 0.49, rf * 1.07);
      sheet(c, x, y, rs, g.rot * (1 - k), w + (TAU - w) * k);
    } else {
      // 窗纸底
      var fw = 2 * g.rs * Math.sin(w / 2);
      windowFrame(c, g.x, g.y - g.rs / 2, Math.max(g.rs * 0.56, fw * 0.54));
      c.save(); c.shadowColor = "rgba(60,30,15,.35)"; c.shadowBlur = 14; c.shadowOffsetY = 6;
      view.width = view.height = Math.ceil(g.rs * 2);
      sheet(view.getContext("2d"), g.rs, g.rs, g.rs, g.rot, w);
      c.drawImage(view, g.x - g.rs, g.y - g.rs); c.restore();
      // 折痕
      c.save(); c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeStyle = "#4a2f1d";
      [0, w].forEach(function (a) { var r = edge(a) * g.rs; c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x + Math.cos(a + g.rot) * r, g.y + Math.sin(a + g.rot) * r); c.stroke(); });
      c.restore();
      // 要剪的虚线图样
      SPOTS[pat.folds].forEach(function (spot, n) {
        if (cuts[n]) return;
        var p = spotScreen(api, n), a = spot[1] * w + g.rot, prog = cuts.progress[n] / 0.55;
        var pulse = 1 + Math.sin(api.clock * 4 + n) * 0.04;
        c.save(); c.translate(p.x, p.y); c.rotate(a);
        var s = spot[2] * g.rs * pulse;
        c.fillStyle = "rgba(255,247,222,.9)"; c.strokeStyle = "#fbf8ef";
        shape(c, pat.holes[n], s);
        c.restore();
        c.save(); c.setLineDash([7, 7]); c.lineWidth = 3; c.strokeStyle = "#4a2f1d"; c.beginPath(); c.arc(p.x, p.y, p.r * 1.15, 0, TAU); c.stroke(); c.restore();
        if (prog > 0) { c.lineWidth = 7; c.lineCap = "round"; c.strokeStyle = "#e8b83d"; c.beginPath(); c.arc(p.x, p.y, p.r * 1.15, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, prog)); c.stroke(); }
      });
    }
    // 剪好的窗花留在画面下方
    var s2 = Math.max(22, Math.min(api.U * 0.052, api.W / 15));
    made.forEach(function (m, i) {
      var x = api.W / 2 + (i - (made.length - 1) / 2) * s2 * 2.25, y = api.W < 560 ? 132 + s2 : api.H - s2 * 1.1 - 5;
      c.fillStyle = "rgba(251,248,239,.95)"; c.strokeStyle = "#6f4a2f"; c.lineWidth = 3;
      c.fillRect(x - s2 * 1.05, y - s2 * 1.05, s2 * 2.1, s2 * 2.1); c.strokeRect(x - s2 * 1.05, y - s2 * 1.05, s2 * 2.1, s2 * 2.1);
      c.drawImage(m, x - s2, y - s2, s2 * 2, s2 * 2);
    });
    if (phase === "cut") {
      var ls = Math.max(34, api.U * 0.075);
      if (api.W > 800) { D.lantern(c, ls * 0.9, api.U * 0.2, ls, Math.sin(api.clock) * 0.02); D.lantern(c, api.W - ls * 0.9, api.U * 0.2, ls, -Math.sin(api.clock) * 0.02); }
    }
  }

  NY.run({
    title: "剪窗花",
    intro: "红纸已经折好了。把<b>剪刀移到虚线图样上，停一下</b>，就剪掉一处。全部剪完，窗花自动展开，每次花样都不一样。",
    againLabel: "再剪一张",
    init: function (api) {
      nextBtn = document.createElement("button");
      nextBtn.type = "button"; nextBtn.className = "btn side left"; nextBtn.textContent = "换个花样"; nextBtn.hidden = true;
      nextBtn.setAttribute("data-dwell", "");
      nextBtn.addEventListener("click", function () { if (api.state === "playing" && phase === "cut") { newSheet(); NY.audio.pick(); api.toast(pat.name); } });
      api.stage.appendChild(nextBtn);
      newSheet();
      if (document.fonts) document.fonts.load("40px NYBrush");
    },
    prepare: newSheet,
    start: function (api) { if (phase !== "cut" || cuts.some(Boolean)) newSheet(); api.toast(pat.name); },
    drawHand: drawHand,
    update: update,
    draw: draw
  });
})();
