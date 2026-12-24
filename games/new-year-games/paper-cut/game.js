// 剪窗花：纸已经折好，手当剪刀自己剪。停一下落剪，划出线条，停下收剪。
// 划得歪一点没关系：每一刀都会修成顺滑的月牙、柳叶、锯齿纹或小梅花。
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
    { name: "福到门庭", folds: 8, outline: "circle", color: "cinnabar", emblem: "福" },
    { name: "三阳开泰", folds: 6, outline: "flower", color: "gold", emblem: "goat" },
    { name: "年年有鱼", folds: 4, outline: "circle", color: "indigo", emblem: "fish" },
    { name: "腊梅迎春", folds: 8, outline: "octagon", color: "pink", emblem: "blossom" },
    { name: "红灯高照", folds: 4, outline: "square", color: "cinnabar", emblem: "lantern" },
    { name: "招财进宝", folds: 8, outline: "square", color: "gold", emblem: "coin" },
    { name: "春满人间", folds: 8, outline: "flower", color: "rainbow", emblem: "春" },
    { name: "瑞雪丰年", folds: 6, outline: "hexagon", color: "pine", emblem: "snow" },
    { name: "喜气盈门", folds: 6, outline: "circle", color: "rainbow", emblem: "喜" }
  ];
  // 虚线花样：每折里的参考线 [起点, 中点, 终点]，点为 [离中心远近, 折内角度比例]。划得差不多就自动对齐
  var GUIDES = {
    narrow: [
      [[0.4, 0.5], [0.53, 0.5], [0.66, 0.5]],
      [[0.48, 0.15], [0.63, 0.17], [0.75, 0.3]],
      [[0.48, 0.85], [0.63, 0.83], [0.75, 0.7]],
      [[0.83, 0.25], [0.89, 0.5], [0.83, 0.75]]
    ],
    wide: [
      [[0.4, 0.5], [0.53, 0.5], [0.66, 0.5]],
      [[0.45, 0.2], [0.6, 0.15], [0.74, 0.23]],
      [[0.45, 0.8], [0.6, 0.85], [0.74, 0.77]],
      [[0.83, 0.13], [0.9, 0.27], [0.83, 0.41]],
      [[0.83, 0.59], [0.9, 0.73], [0.83, 0.87]]
    ]
  };
  var MAX_CUTS = 12, INNER = 0.32; // 中心留给“福”等图案，剪不进去
  var FOLD_NAME = { 4: "二折", 6: "三折", 8: "四折" };

  var pat = null, last = -1, bag = [], cuts = [], guides = [], paper = document.createElement("canvas"), view = document.createElement("canvas");
  var phase = "cut", phaseT = 0, hands = {}, made = [], buttons = {};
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

  var rev = 0, viewKey = "", flat = document.createElement("canvas");
  function render(withEmblem) {
    rev++;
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
      cuts.forEach(function (cut) { pc.strokeStyle = "#000"; drawCut(pc, cut); });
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

  // ---------- 把手划出的线修成好看的剪口 ----------
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function keepOut(q) {
    var r = Math.hypot(q.x, q.y), min = R * INNER;
    return r >= min ? q : { x: q.x * min / (r || 1) || min, y: q.y * min / (r || 1) };
  }

  // pts：纸上坐标（以纸心为原点，在第一折里）
  function buildCut(pts) {
    var len = 0, i, at = [0];
    for (i = 1; i < pts.length; i++) { len += dist(pts[i - 1], pts[i]); at.push(len); }
    if (len < R * 0.06) return null;
    var p0 = pts[0], p1 = pts[pts.length - 1], chord = dist(p0, p1);
    // 画了个圈：剪成一朵小梅花
    if (chord < len * 0.3 && len > R * 0.14) {
      var mx = 0, my = 0, rad = 0;
      pts.forEach(function (q) { mx += q.x / pts.length; my += q.y / pts.length; });
      pts.forEach(function (q) { rad += Math.hypot(q.x - mx, q.y - my) / pts.length; });
      rad = clamp(rad, R * 0.045, R * 0.085);
      var d = Math.hypot(mx, my) || 1, far = Math.max(d, R * INNER + rad);
      return { flower: true, x: mx * far / d, y: my * far / d, r: rad };
    }
    var mid = p1;
    for (i = 1; i < pts.length; i++) if (at[i] >= len / 2) {
      var k = (len / 2 - at[i - 1]) / ((at[i] - at[i - 1]) || 1);
      mid = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
      break;
    }
    // 横跨整折会把纸剪断，两头往中间收一点
    var w = wedge(), a0 = Math.atan2(p0.y, p0.x), a1 = Math.atan2(p1.y, p1.x), span = Math.abs(a1 - a0);
    if (span > w * 0.72) {
      var c0 = (a0 + a1) / 2, f = w * 0.72 / span, r0 = Math.hypot(p0.x, p0.y), r1 = Math.hypot(p1.x, p1.y);
      a0 = c0 + (a0 - c0) * f; a1 = c0 + (a1 - c0) * f;
      p0 = { x: Math.cos(a0) * r0, y: Math.sin(a0) * r0 }; p1 = { x: Math.cos(a1) * r1, y: Math.sin(a1) * r1 };
      chord = dist(p0, p1);
    }
    // 弧度太夸张时收一收
    var cx = (p0.x + p1.x) / 2, cy = (p0.y + p1.y) / 2, bx = mid.x - cx, by = mid.y - cy, bl = Math.hypot(bx, by), maxB = chord * 0.42;
    if (bl > maxB) { bx *= maxB / bl; by *= maxB / bl; }
    var ctrl = { x: cx + bx * 2, y: cy + by * 2 };
    var width = clamp(len * 0.14, R * 0.028, R * 0.06), teeth = chord > R * 0.22;
    var n = teeth ? Math.max(10, Math.round(len / (R * 0.028)) * 2) : 24, sideA = [], sideB = [];
    for (i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      var x = u * u * p0.x + 2 * u * t * ctrl.x + t * t * p1.x, y = u * u * p0.y + 2 * u * t * ctrl.y + t * t * p1.y;
      var tx = u * (ctrl.x - p0.x) + t * (p1.x - ctrl.x), ty = u * (ctrl.y - p0.y) + t * (p1.y - ctrl.y), tl = Math.hypot(tx, ty) || 1;
      var nx = -ty / tl, ny = tx / tl, hw = width * Math.pow(Math.sin(Math.PI * t), 0.7);
      var lower = teeth ? (i % 2 ? 1.5 : 0.1) : 0.5; // 长线条一边带锯齿纹
      sideA.push(keepOut({ x: x + nx * hw, y: y + ny * hw }));
      sideB.push(keepOut({ x: x - nx * hw * lower, y: y - ny * hw * lower }));
    }
    return { poly: sideA.concat(sideB.reverse()) };
  }

  function drawCut(c, cut) {
    if (cut.flower) {
      c.save(); c.translate(cut.x, cut.y); c.rotate(Math.atan2(cut.y, cut.x)); shape(c, "blossom", cut.r); c.restore();
      return;
    }
    c.beginPath();
    cut.poly.forEach(function (q, i) { c[i ? "lineTo" : "moveTo"](q.x, q.y); });
    c.closePath(); c.fill();
  }

  function guidePoints(g) {
    var w = wedge();
    return g.map(function (s) { var a = s[1] * w, r = s[0] * Math.min(1, edge(a) / 0.95) * R; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
  }
  // 这一刀和某条虚线差不多，就按虚线剪
  function matchGuide(pts) {
    var cut = buildCut(pts);
    if (!cut || cut.flower) return null;
    var p0 = pts[0], p1 = pts[pts.length - 1], mid = pts[Math.floor(pts.length / 2)], tol = R * 0.14, best = null, bestD = Infinity;
    guides.forEach(function (g) {
      if (g.done) return;
      var q = g.pts, ends = Math.min(Math.max(dist(p0, q[0]), dist(p1, q[2])), Math.max(dist(p0, q[2]), dist(p1, q[0])));
      var near = Math.min.apply(null, pts.map(function (z) { return dist(z, q[1]); }));
      if (ends < tol && near < R * 0.13 && ends + near < bestD) { best = g; bestD = ends + near; }
    });
    return best;
  }

  function newSheet() {
    nextPattern();
    cuts = []; phase = "cut"; phaseT = 0; hands = {};
    guides = GUIDES[pat.folds === 4 ? "wide" : "narrow"].map(function (g) { return { pts: guidePoints(g), done: false }; });
    render(false);
  }

  // 剪纸阶段的布局：扇形尖朝下
  function geom(api) {
    var w = wedge(), narrow = api.W < 560;
    var rs = Math.min(api.H * (narrow ? 0.55 : 0.66), api.W * (narrow ? 0.92 : 0.6) / (2 * Math.sin(w / 2)));
    return { rs: rs, x: api.W / 2, y: api.H * (narrow ? 0.48 : 0.52) + rs / 2, rot: -Math.PI / 2 - w / 2, k: rs / R };
  }
  function toPaper(api, q) {
    var g = geom(api), dx = q.x - g.x, dy = q.y - g.y, c = Math.cos(-g.rot), s = Math.sin(-g.rot);
    return { x: (dx * c - dy * s) / g.k, y: (dx * s + dy * c) / g.k };
  }
  function toScreen(api, q) {
    var g = geom(api), c = Math.cos(g.rot), s = Math.sin(g.rot);
    return { x: g.x + (q.x * c - q.y * s) * g.k, y: g.y + (q.x * s + q.y * c) * g.k };
  }
  // grow：纸外放宽多少
  function onPaper(api, q, grow) {
    var z = toPaper(api, q), a = Math.atan2(z.y, z.x), w = wedge(), r = Math.hypot(z.x, z.y);
    return a > -grow && a < w + grow && r < edge(clamp(a, 0, w)) * R * (1 + grow * 0.6) && r > R * 0.12;
  }
  NY.paperCutState = function () {
    return { cuts: cuts.length, phase: phase, guides: guides.map(function (g) { return { done: g.done, pts: g.pts.map(function (q) { return toScreen(NY.api, q); }) }; }) };
  };

  function finishStroke(api, st) {
    var pts = st.pts.map(function (q) { return toPaper(api, q); });
    st.pts = [];
    var g = matchGuide(pts), cut = g ? buildCut(g.pts) : buildCut(pts);
    if (!cut) { api.floatText(st.anchor.x, st.anchor.y - api.U * 0.05, "划长一点哦", "#7a5a2a"); return; }
    if (g) { g.done = true; cut.guide = g; }
    cuts.push(cut); render(false);
    var at = st.anchor;
    NY.audio.snip(); setTimeout(NY.audio.snip, 110);
    if (g) NY.audio.place();
    var col = typeof COLORS[pat.color] === "string" ? COLORS[pat.color] : "#c9772b";
    api.burst(at.x, at.y, col, 16, 0.8);
    api.floatText(at.x, at.y - api.U * 0.05, g ? "好剪法！" : cut.flower ? "梅花开啦" : "咔嚓", "#4a2f1d");
    if (cuts.length === MAX_CUTS) api.toast("剪得够多啦，展开看看吧");
  }

  function track(dt, api, h) {
    var st = hands[h.key] || (hands[h.key] = { x: h.x, y: h.y, mode: "idle", anchor: { x: h.x, y: h.y }, t: 0, pts: [], down: false });
    // 手抖先滤掉
    var f = h.side === "P" ? 1 : 1 - Math.exp(-dt * 9);
    st.x += (h.x - st.x) * f; st.y += (h.y - st.y) * f;
    var q = { x: st.x, y: st.y }, r0 = Math.max(18, geom(api).rs * 0.055), room = cuts.length < MAX_CUTS;

    if (h.side === "P") { // 手指 / 鼠标：按住划，松开就剪好。从纸外划进来也算
      var inside = room && onPaper(api, q, 0.12);
      if (inside && (h.down || st.mode === "cutting")) {
        if (st.mode !== "cutting") { st.mode = "cutting"; st.pts = [q]; }
        else if (dist(q, st.pts[st.pts.length - 1]) > 3) st.pts.push(q);
        st.anchor = q;
      }
      if (!h.down && st.mode === "cutting") { st.mode = "idle"; finishStroke(api, st); }
      return;
    }

    var moved = dist(q, st.anchor);
    if (st.mode === "idle") { // 在纸上停一下 = 落剪。手有点晃不清零，只退一点进度
      if (!room || !onPaper(api, q, 0.12)) { st.anchor = q; st.t = 0; }
      else if (moved > r0) { st.anchor = q; st.t = Math.max(0, st.t - 0.25); }
      else if ((st.t += dt) >= 0.4) { st.mode = "armed"; NY.audio.pick(); }
    } else if (st.mode === "armed") {
      if (moved > r0 * 1.2) { st.mode = "cutting"; st.pts = [st.anchor, q]; st.anchor = q; st.t = 0; }
    } else if (st.mode === "cutting") {
      if (dist(q, st.pts[st.pts.length - 1]) > 4) st.pts.push(q);
      if (!onPaper(api, q, 0.45)) { st.mode = "idle"; st.pts = []; st.t = 0; api.floatText(q.x, q.y, "出纸啦，这刀不算", "#7a5a2a"); }
      else if (moved > r0) { st.anchor = q; st.t = 0; }
      else if ((st.t += dt) >= 0.4) { st.mode = "rest"; finishStroke(api, st); } // 停下 = 收剪
    } else if (moved > r0 * 2) { st.mode = "idle"; st.anchor = q; st.t = 0; } // 挪开一点，才能下一刀
  }

  function undo() {
    if (NY.api.state !== "playing" || phase !== "cut" || !cuts.length) return;
    var c = cuts.pop(); if (c.guide) c.guide.done = false;
    render(false); NY.audio.pick(); hands = {};
  }
  function unfold() {
    if (NY.api.state !== "playing" || phase !== "cut" || !cuts.length) return;
    phase = "unfold"; phaseT = -0.3; hands = {}; NY.audio.success(); NY.api.toast("展开啦！");
  }

  // 剪好的一张：留一个小图挂在画面上，另存一份大图（透明底 PNG）给下载用
  function keep() {
    var thumb = document.createElement("canvas");
    thumb.width = thumb.height = 240; thumb.getContext("2d").drawImage(paper, 0, 0, 240, 240);
    var big = document.createElement("canvas");
    paper.width = paper.height = R * 4; pc.scale(2, 2); render(true);
    big.width = big.height = R * 4; big.getContext("2d").drawImage(paper, 0, 0);
    paper.width = paper.height = R * 2; render(true);
    made.push({ thumb: thumb, name: pat.name, blob: new Promise(function (done) { big.toBlob(done, "image/png"); }) });
    var label = made.length > 1 ? "下载全部 " + made.length + " 张" : "下载这张窗花";
    buttons.save.textContent = buttons.chip.textContent = label;
    buttons.chip.hidden = false;
  }
  function download() {
    NY.downloadWorks(made).then(function () { NY.api.toast("已经存到电脑啦"); }, function (e) { console.error(e); NY.api.toast("没存成功，再点一次"); });
  }

  function update(dt, api) {
    var cutting = api.state === "playing" && phase === "cut";
    buttons.fresh.hidden = !cutting;
    buttons.undo.hidden = buttons.open.hidden = !(cutting && cuts.length);
    if (phase === "unfold") {
      var before = phaseT;
      phaseT += dt;
      if (before < 1.6 && phaseT >= 1.6) { render(true); NY.audio.place(); }
      api.hud("");
      if (phaseT > 2.6 && api.state === "playing") {
        keep();
        api.confetti(api.W / 2, api.H * 0.3, 90);
        api.finish("好漂亮的窗花", "「" + pat.name + "」，你亲手剪了 " + cuts.length + " 刀。", cuts.length >= 5 ? 5 : cuts.length >= 3 ? 3 : 1);
      }
      return;
    }
    if (api.state !== "playing") return;
    api.hud(pat.name + " · " + FOLD_NAME[pat.folds] + " · 剪了 " + cuts.length + " 刀");
    var seen = {};
    api.hands.forEach(function (h) { if (h.side !== "P" && api.time <= 0.5) return; seen[h.key] = true; track(dt, api, h); });
    Object.keys(hands).forEach(function (k) { if (!seen[k]) delete hands[k]; });
  }

  function drawHand(c, h) {
    var st = hands[h.key];
    if (phase !== "cut" || !st) { NY.drawCursor(h); return; }
    var s = h.r, open = st.mode === "cutting" ? 0.08 + 0.3 * Math.abs(Math.sin(performance.now() / 110)) : st.mode === "armed" ? 0.42 : 0.22;
    c.save(); c.translate(st.x, st.y); c.rotate(-Math.PI * 0.72); c.lineCap = "round";
    [-1, 1].forEach(function (d) {
      c.save(); c.rotate(d * open);
      [["#fbf8ef", 11], [h.color, 6]].forEach(function (line) {
        c.strokeStyle = line[0]; c.lineWidth = line[1];
        c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 1.35, 0); c.stroke();
        c.beginPath(); c.arc(-s * 1.75, d * s * 0.22, s * 0.4, 0, TAU); c.stroke();
      });
      c.restore();
    });
    c.fillStyle = "#4a2f1d"; c.beginPath(); c.arc(-s * 0.55, 0, 4, 0, TAU); c.fill();
    c.restore();
    // 落剪进度
    if (st.mode === "idle" && st.t > 0.08) { c.lineWidth = 6; c.lineCap = "round"; c.strokeStyle = "#e3ab34"; c.beginPath(); c.arc(st.x, st.y, s * 0.7, -Math.PI / 2, -Math.PI / 2 + TAU * st.t / 0.4); c.stroke(); }
    if (st.mode === "armed") { c.lineWidth = 6; c.strokeStyle = "#e3ab34"; c.beginPath(); c.arc(st.x, st.y, s * 0.7, 0, TAU); c.stroke(); }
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

  // 带阴影的折纸只在纸变了或尺寸变了时重画一次（iPad 上每帧重画会很卡）
  function paperWithShadow(c, g, w) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), pad = 24, size = Math.ceil(g.rs * 2) + pad * 2;
    var key = rev + ":" + size + ":" + g.rot;
    if (key !== viewKey) {
      viewKey = key;
      flat.width = flat.height = view.width = view.height = Math.ceil(size * dpr);
      var f = flat.getContext("2d"); f.scale(dpr, dpr); sheet(f, size / 2, size / 2, g.rs, g.rot, w);
      var v = view.getContext("2d"); v.shadowColor = "rgba(60,30,15,.35)"; v.shadowBlur = 14 * dpr; v.shadowOffsetY = 6 * dpr; v.drawImage(flat, 0, 0);
    }
    c.drawImage(view, g.x - size / 2, g.y - size / 2, view.width / dpr, view.height / dpr);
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
      var fw = 2 * g.rs * Math.sin(w / 2);
      windowFrame(c, g.x, g.y - g.rs / 2, Math.max(g.rs * 0.56, fw * 0.54));
      paperWithShadow(c, g, w);
      c.save(); c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeStyle = "#4a2f1d";
      [0, w].forEach(function (a) { var r = edge(a) * g.rs; c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x + Math.cos(a + g.rot) * r, g.y + Math.sin(a + g.rot) * r); c.stroke(); });
      c.restore();
      // 虚线花样：可以照着划，也可以自己发挥
      c.save(); c.setLineDash([3, 10]); c.lineCap = "round"; c.lineWidth = 5; c.strokeStyle = "rgba(255,238,196,.9)";
      guides.forEach(function (gd) {
        if (gd.done) return;
        var a = toScreen(api, gd.pts[0]), m = toScreen(api, gd.pts[1]), b = toScreen(api, gd.pts[2]);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(2 * m.x - (a.x + b.x) / 2, 2 * m.y - (a.y + b.y) / 2, b.x, b.y); c.stroke();
        c.fillStyle = "#ffeec4"; [a, b].forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, 5, 0, TAU); c.fill(); });
      });
      c.restore();
      // 正在划的这一刀：先看到剪出来的样子
      var line = "";
      Object.keys(hands).forEach(function (key) {
        var st = hands[key];
        if (st.mode === "cutting" && st.pts.length > 1) {
          var cut = buildCut(st.pts.map(function (q) { return toPaper(api, q); }));
          if (cut) {
            c.save(); c.translate(g.x, g.y); c.rotate(g.rot); c.scale(g.k, g.k);
            c.fillStyle = "rgba(251,248,239,.82)"; c.strokeStyle = "rgba(251,248,239,.82)"; drawCut(c, cut); c.restore();
          }
        }
        line = line || (st.mode === "cutting" ? "停下来，这一刀就剪好了" : st.mode === "armed" ? "落剪啦，划出你想要的线条" : "");
      });
      if (api.state === "playing") {
        if (!line) line = api.mode === "pointer" ? "按住划一道，松开就剪好" : navigator.maxTouchPoints > 0 ? "手指直接划，或举手停一下再划" : "剪刀在红纸上停一下，再划";
        var fs = Math.max(18, Math.min(30, api.W * 0.028));
        c.font = fs + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
        var tw = c.measureText(line).width + 32, ty = api.W < 560 ? 128 : Math.min(api.H - fs, g.y + fs * 1.5);
        D.roundRect(c, api.W / 2 - tw / 2, ty - fs * 0.75, tw, fs * 1.5, fs * 0.7); c.fillStyle = "rgba(251,248,239,.95)"; c.fill(); c.strokeStyle = "#b58a35"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#4a2f1d"; c.fillText(line, api.W / 2, ty + 1);
      }
    }
    // 剪好的窗花留在画面下方
    var s2 = Math.max(22, Math.min(api.U * 0.052, api.W / 15));
    var shown = made.slice(-6);
    if (api.state !== "playing" || phase !== "cut") shown.forEach(function (m, i) {
      var x = api.W / 2 + (i - (shown.length - 1) / 2) * s2 * 2.25, y = api.W < 560 ? 132 + s2 : api.H - s2 * 1.1 - 5;
      c.fillStyle = "rgba(251,248,239,.95)"; c.strokeStyle = "#6f4a2f"; c.lineWidth = 3;
      c.fillRect(x - s2 * 1.05, y - s2 * 1.05, s2 * 2.1, s2 * 2.1); c.strokeRect(x - s2 * 1.05, y - s2 * 1.05, s2 * 2.1, s2 * 2.1);
      c.drawImage(m.thumb, x - s2, y - s2, s2 * 2, s2 * 2);
    });
    if (phase === "cut" && api.state !== "playing") {
      var ls = Math.max(34, api.U * 0.075);
      if (api.W > 800) { D.lantern(c, ls * 0.9, api.U * 0.2, ls, Math.sin(api.clock) * 0.02); D.lantern(c, api.W - ls * 0.9, api.U * 0.2, ls, -Math.sin(api.clock) * 0.02); }
    }
  }

  function button(api, key, cls, label, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn side " + cls; b.textContent = label; b.hidden = true;
    b.setAttribute("data-dwell", "");
    b.addEventListener("click", fn);
    api.stage.appendChild(b); buttons[key] = b;
  }

  NY.run({
    title: "剪窗花",
    intro: "自己动手剪！剪刀在红纸上<b>停一下</b>落剪，<b>划出线条</b>，再<b>停下</b>就剪好了。触屏上<b>手指直接划</b>，抬手就剪好。划歪一点也没关系，会修得漂漂亮亮。画个小圈能剪出梅花。",
    againLabel: "再剪一张",
    init: function (api) {
      button(api, "undo", "left up", "撤销一刀", undo);
      button(api, "fresh", "left down", "换张纸", function () { if (api.state === "playing" && phase === "cut") { newSheet(); NY.audio.pick(); api.toast(pat.name); } });
      button(api, "open", "right main", "展开看看", unfold);
      // 下载按钮要用鼠标或手指点（浏览器不让“手停一下”触发下载）
      [["save", "btn", api.stage.querySelector("#endPanel .row")], ["chip", "chip", api.stage.querySelector("#top")]].forEach(function (d) {
        var b = document.createElement("button");
        b.type = "button"; b.className = d[1]; b.textContent = "下载这张窗花"; b.hidden = d[0] === "chip";
        b.addEventListener("click", download);
        d[2].appendChild(b); buttons[d[0]] = b;
      });
      newSheet();
      if (document.fonts) document.fonts.load("40px NYBrush");
    },
    prepare: newSheet,
    start: function (api) { if (phase !== "cut" || cuts.length) newSheet(); hands = {}; api.toast(pat.name); },
    drawHand: drawHand,
    update: update,
    draw: draw
  });
})();
