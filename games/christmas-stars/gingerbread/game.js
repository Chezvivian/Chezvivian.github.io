// 姜饼屋小厨房：揉面团 → 压模具 → 进烤箱 → 拼小屋 → 挤糖霜撒糖果
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, X = window.XM, D = NY.draw;
  var CUTTERS = ["ginger", "star", "tree", "heart"];
  var SPOTS = [[180, 590], [300, 628], [700, 628], [820, 590]]; // 饼干在小屋两旁的位置
  var PARTS = { roof: [500, 330], door: [500, 575], win: [[420, 480], [580, 480]], chimney: [588, 290] };
  var TOOLS = [
    ["ice_white", 82, 190, "#ffffff", "白糖霜"], ["ice_red", 82, 315, "#e0524b", "红糖霜"], ["ice_green", 82, 440, "#3fb37f", "绿糖霜"],
    ["candy_red", 918, 190, "#e0524b", "红糖豆"], ["candy_green", 918, 315, "#3fb37f", "绿糖豆"], ["candy_gold", 918, 440, "#ffd23f", "黄糖豆"]
  ];
  var phase, phaseT, knead, cookies, built, strokes, candies, keep = null, last = {}, doneBtn, crunch = 0;

  function reset() { phase = "knead"; phaseT = 0; knead = 0; cookies = []; built = { roof: false, door: false, win: [false, false], chimney: false }; strokes = []; candies = []; last = {}; carrier.reset(); }

  function sources() {
    if (phase === "cut") return CUTTERS.map(function (k, i) { return { id: k, x: 230 + i * 180, y: 150, r: 66, make: function () { return { kind: k, size: 120 }; } }; });
    if (phase === "build") {
      var list = [];
      function part(id, x, y, kind) { list.push({ id: id, x: x, y: y, r: 80, make: function () { return { kind: kind, icon: " " }; } }); }
      if (!built.roof) part("roof", 140, 220, "roof");
      if (!built.door) part("door", 860, 220, "door");
      if (!built.win[0] || !built.win[1]) part("win", 140, 440, "win");
      if (!built.chimney) part("chimney", 860, 440, "chimney");
      return list;
    }
    if (phase === "decorate") return TOOLS.map(function (t) { return { id: t[0], x: t[1], y: t[2], r: 56, make: function () { return { kind: t[0], icon: " ", paint: t[0].indexOf("ice") === 0, color: t[3], label: t[4], sticky: true }; } }; });
    return [];
  }
  function onSweet(x, y) {
    var house = x > 310 && x < 690 && y > 240 && y < 650;
    return house || cookies.some(function (k) { return Math.hypot(x - k.x, y - k.y) < 62; });
  }
  function target(kind, x, y) {
    if (kind === "win") {
      for (var i = 0; i < 2; i++) if (!built.win[i] && Math.hypot(x - PARTS.win[i][0], y - PARTS.win[i][1]) < 85) return i;
      return -1;
    }
    var p = PARTS[kind];
    return Math.hypot(x - p[0], y - p[1]) < (kind === "roof" ? 130 : 95) ? 0 : -1;
  }
  function canDrop(item, x, y) {
    if (phase === "cut") return x > 210 && x < 790 && y > 290 && y < 640 && cookies.every(function (k) { return Math.hypot(x - k.x, y - k.y) > 115; });
    if (phase === "build") return target(item.kind, x, y) >= 0;
    return onSweet(x, y);
  }
  function fx(x, y, col, n) { var b = X.box(NY.api); NY.api.burst(b.x + x * b.s, b.y + y * b.s, col, n, 0.7); }
  function drop(item, x, y) {
    if (phase === "cut") {
      cookies.push({ kind: item.kind, x: x, y: y }); NY.audio.snip(); NY.audio.place(); fx(x, y, "#f4dcae", 18);
      if (cookies.length === 4) { phase = "bake"; phaseT = 0; carrier.reset(); NY.api.toast("进烤箱啦"); }
    } else if (phase === "build") {
      var i = target(item.kind, x, y);
      if (i < 0) return;
      if (item.kind === "win") built.win[i] = true; else built[item.kind] = true;
      NY.audio.place(); fx(x, y, "#ffe9a3", 22);
      if (built.roof && built.door && built.chimney && built.win[0] && built.win[1]) { phase = "decorate"; carrier.reset(); NY.audio.success(); NY.api.toast("小屋盖好啦，来装饰"); }
    } else if (phase === "decorate") {
      candies.push({ x: x, y: y, c: item.color }); if (candies.length > 150) candies.shift();
      NY.audio.pick(); fx(x, y, item.color, 8);
    }
  }
  function paint(item, a, z) {
    if (phase !== "decorate" || !onSweet(z.x, z.y)) return;
    var d = Math.hypot(z.x - a.x, z.y - a.y);
    if (d < 1 || d > 140) return;
    var s = strokes[strokes.length - 1];
    if (!s || s.c !== item.color || Math.hypot(s.pts[s.pts.length - 1][0] - a.x, s.pts[s.pts.length - 1][1] - a.y) > 4) { s = { c: item.color, pts: [[a.x, a.y]] }; strokes.push(s); }
    s.pts.push([z.x, z.y]);
    if (strokes.length > 300) strokes.shift();
    if (crunch <= 0) { NY.audio.crunch(); crunch = 0.18; }
  }
  var carrier = X.carrier({ sources: sources, canDrop: canDrop, drop: drop, paint: paint, picked: function (it) { NY.audio.pick(); if (it.label) NY.api.toast(it.label); } });
  NY.kitchenState = function () { return { phase: phase, knead: knead, cookies: cookies.length, built: built, strokes: strokes.length, candies: candies.length, box: X.box(NY.api) }; };

  function finishHouse() {
    if (NY.api.state !== "playing" || phase !== "decorate") return;
    phase = "done"; carrier.reset(); NY.audio.success(); NY.audio.gong();
    keep.add("姜饼屋", function (c) { X.room(c, 1); picture(c, 1, false); X.sign(c, "我们的姜饼屋"); });
    NY.api.confetti(NY.api.W / 2, NY.api.H * 0.35, 90);
    NY.api.finish("姜饼屋做好啦", strokes.length + candies.length > 8 ? "香喷喷、甜蜜蜜！图片可以下载保存。" : "简单又可爱！图片可以下载保存。");
  }

  function update(dt, api) {
    crunch -= dt;
    doneBtn.hidden = !(api.state === "playing" && phase === "decorate");
    if (api.state !== "playing") return;
    phaseT += dt;
    if (phase === "knead") {
      var seen = {};
      api.hands.forEach(function (h) {
        seen[h.key] = true;
        var p = X.toStage(api, h), o = last[h.key];
        if (o && Math.hypot(p.x - 500, p.y - 460) < 230 && (h.side !== "P" || h.down)) {
          var d = Math.min(60, Math.hypot(p.x - o.x, p.y - o.y));
          if (d > 2.5) { knead = Math.min(1, knead + d / 4200); if (crunch <= 0) { NY.audio.drum(0.25); crunch = 0.3; } }
        }
        last[h.key] = p;
      });
      api.hud("揉面团 " + Math.round(knead * 100) + "%");
      if (knead >= 1) { phase = "cut"; phaseT = 0; NY.audio.success(); api.toast("面擀好啦，压饼干"); }
      return;
    }
    if (phase === "bake") {
      api.hud("烤饼干中…");
      if (phaseT > 3.8) {
        phase = "build"; phaseT = 0; carrier.reset(); NY.audio.gong(); api.toast("叮！来盖小屋");
        cookies.forEach(function (k, i) { k.x = SPOTS[i][0]; k.y = SPOTS[i][1]; });
      }
      return;
    }
    if (phase === "done") return;
    carrier.update(dt, api);
    api.hud(phase === "cut" ? "压饼干 " + cookies.length + " / 4" : phase === "build" ? "盖小屋 " + (built.roof + built.door + built.chimney + built.win[0] + built.win[1]) + " / 5" : "装饰小屋");
  }

  // ---------- 绘制 ----------
  var BAKED = "#c07f45", DOUGH = "#efd3a2";
  function cookie(c, kind, x, y, col, s) {
    var r = (s || 110) / 2;
    c.save(); c.translate(x, y); c.lineJoin = "round"; c.lineCap = "round";
    c.fillStyle = col; c.strokeStyle = col === BAKED ? "#8a5328" : "#c9a770"; c.lineWidth = 4;
    if (kind === "star") { c.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.52 : r; c[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
    else if (kind === "heart") { c.beginPath(); c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.35, -r * 0.1, -r * 0.6, -r * 1.05, 0, -r * 0.4); c.bezierCurveTo(r * 0.6, -r * 1.05, r * 1.35, -r * 0.1, 0, r * 0.85); c.fill(); c.stroke(); }
    else if (kind === "tree") { c.beginPath(); [[0, -1], [0.55, -0.3], [0.3, -0.3], [0.85, 0.5], [0.2, 0.5], [0.2, 0.9], [-0.2, 0.9], [-0.2, 0.5], [-0.85, 0.5], [-0.3, -0.3], [-0.55, -0.3]].forEach(function (p, n) { c[n ? "lineTo" : "moveTo"](p[0] * r, p[1] * r); }); c.closePath(); c.fill(); c.stroke(); }
    else { // 姜饼人
      [["stroke", col === BAKED ? "#8a5328" : "#c9a770", 8], ["fill", col, 0]].forEach(function (m) {
        c.strokeStyle = m[1];
        c.lineWidth = r * 0.42 + m[2]; c.beginPath(); c.moveTo(-r * 0.75, -r * 0.08); c.lineTo(r * 0.75, -r * 0.08); c.moveTo(-r * 0.42, r * 0.8); c.lineTo(0, r * 0.15); c.lineTo(r * 0.42, r * 0.8); c.stroke();
        c.fillStyle = m[1]; c.beginPath(); c.arc(0, -r * 0.55, r * 0.4 + m[2] / 2, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, r * 0.08, r * 0.38 + m[2] / 2, r * 0.46 + m[2] / 2, 0, 0, TAU); c.fill();
      });
    }
    if (col === BAKED && kind === "ginger") { X.circle(c, -r * 0.14, -r * 0.6, 4, "#4a2c18"); X.circle(c, r * 0.14, -r * 0.6, 4, "#4a2c18"); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(0, -r * 0.52, r * 0.18, 0.3, Math.PI - 0.3); c.stroke(); }
    c.restore();
  }
  function partShape(c, kind, x, y) {
    c.save(); c.translate(x, y); c.lineJoin = "round";
    if (kind === "roof") {
      c.fillStyle = "#8f4f2a"; c.strokeStyle = "#6b371a"; c.lineWidth = 5; c.beginPath(); c.moveTo(-190, 62); c.lineTo(0, -92); c.lineTo(190, 62); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "#fff"; c.lineWidth = 13; c.lineCap = "round"; c.beginPath(); c.moveTo(-176, 58); for (var i = 1; i <= 8; i++) c.quadraticCurveTo(-176 + i * 44 - 22, 90, -176 + i * 44, 58); c.stroke();
    } else if (kind === "door") {
      c.fillStyle = "#7a3f22"; c.beginPath(); c.moveTo(-42, 65); c.lineTo(-42, -25); c.arc(0, -25, 42, Math.PI, 0); c.lineTo(42, 65); c.closePath(); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 6; c.stroke(); X.circle(c, 20, 20, 7, "#ffd23f");
    } else if (kind === "win") {
      c.fillStyle = "#ffdf86"; D.roundRect(c, -38, -38, 76, 76, 14); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 7; c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(0, -38); c.lineTo(0, 38); c.moveTo(-38, 0); c.lineTo(38, 0); c.stroke();
    } else {
      c.fillStyle = "#a9552f"; c.fillRect(-26, -48, 52, 82); c.strokeStyle = "#6b371a"; c.lineWidth = 4; c.strokeRect(-26, -48, 52, 82); c.fillStyle = "#fff"; D.roundRect(c, -34, -60, 68, 22, 11); c.fill();
    }
    c.restore();
  }
  function house(c, t, ghost) {
    c.fillStyle = BAKED; c.strokeStyle = "#8a5328"; c.lineWidth = 5; D.roundRect(c, 340, 385, 320, 260, 12); c.fill(); c.stroke();
    var list = [["chimney", PARTS.chimney, built.chimney], ["roof", PARTS.roof, built.roof], ["door", PARTS.door, built.door], ["win", PARTS.win[0], built.win[0]], ["win", PARTS.win[1], built.win[1]]];
    list.forEach(function (q) {
      if (q[2]) partShape(c, q[0], q[1][0], q[1][1]);
      else if (ghost) { c.globalAlpha = 0.28 + 0.1 * Math.sin(t * 4); partShape(c, q[0], q[1][0], q[1][1]); c.globalAlpha = 1; }
    });
    if (built.chimney) for (var i = 0; i < 3; i++) X.circle(c, 588 + Math.sin(t * 2 + i) * 10, 215 - i * 34 - (t * 12 % 10), 13 + i * 5, "rgba(255,255,255,.55)");
  }
  function decorations(c) {
    c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = 11;
    strokes.forEach(function (s) { c.strokeStyle = s.c; c.beginPath(); s.pts.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0], p[1]); }); c.stroke(); });
    candies.forEach(function (k) { X.circle(c, k.x, k.y, 14, k.c); X.circle(c, k.x - 4, k.y - 4, 4.5, "rgba(255,255,255,.8)"); });
  }
  function picture(c, t, ghost) {
    // 雪地
    c.fillStyle = "#f4f8fd"; c.beginPath(); c.moveTo(60, 690); c.quadraticCurveTo(300, 590, 520, 640); c.quadraticCurveTo(760, 590, 940, 690); c.closePath(); c.fill();
    X.orn(c, "snowman", 262, 560, 90);
    house(c, t, ghost);
    cookies.forEach(function (k) { cookie(c, k.kind, k.x, k.y, BAKED); });
    decorations(c);
  }

  function draw(c, api) {
    var t = api.clock; X.enter(c, api);
    if (api.mode === "pointer" || api.state === "start" || api.state === "loading" || api.state === "done") X.room(c, t, 1200);
    if (phase === "knead" || phase === "cut") {
      c.fillStyle = "#c99a68"; D.roundRect(c, 150, 270, 700, 420, 36); c.fill(); c.strokeStyle = "#9a6c3f"; c.lineWidth = 6; c.stroke(); // 案板
      if (phase === "knead") {
        var rx = 170 + knead * 130, ry = 140 - knead * 30, wob = Math.sin(t * 9) * 6 * (1 - knead);
        c.fillStyle = DOUGH; c.beginPath();
        for (var i = 0; i <= 48; i++) { var a = i / 48 * TAU, lump = 1 + Math.sin(a * 5 + 1) * 0.11 * (1 - knead); c[i ? "lineTo" : "moveTo"](500 + Math.cos(a) * (rx + wob) * lump, 470 + Math.sin(a) * (ry - wob) * lump); }
        c.closePath(); c.fill(); c.strokeStyle = "#c9a770"; c.lineWidth = 5; c.stroke();
        X.circle(c, 455, 445, 8, "#5a3a22"); X.circle(c, 545, 445, 8, "#5a3a22"); c.strokeStyle = "#5a3a22"; c.lineWidth = 5; c.beginPath(); c.arc(500, 462, 24, 0.3, Math.PI - 0.3); c.stroke();
        X.text(c, "用手在面团上揉一揉", 500, 200, 40, "#fff", "#1c2b4d");
      } else {
        c.fillStyle = DOUGH; D.roundRect(c, 195, 300, 610, 355, 70); c.fill();
        cookies.forEach(function (k) { cookie(c, k.kind, k.x, k.y, "#e2bd82"); });
        CUTTERS.forEach(function (k, i) { var x = 230 + i * 180; X.circle(c, x, 150, 66, "rgba(255,250,241,.94)"); c.setLineDash([9, 7]); cookie(c, k, x, 150, "rgba(150,170,190,.45)", 92); c.setLineDash([]); });
        X.text(c, "拿模具到面皮上停一下", 500, 260, 30, "#fff", "#1c2b4d");
      }
    } else if (phase === "bake") {
      c.fillStyle = "#b8413c"; D.roundRect(c, 250, 200, 500, 440, 36); c.fill(); c.fillStyle = "#2b2130"; D.roundRect(c, 295, 280, 410, 300, 24); c.fill();
      var glow = c.createRadialGradient(500, 540, 20, 500, 480, 260); glow.addColorStop(0, "rgba(255,150,50," + (0.75 + 0.15 * Math.sin(t * 9)) + ")"); glow.addColorStop(1, "rgba(255,150,50,0)"); c.fillStyle = glow; c.fillRect(295, 280, 410, 300);
      var k2 = Math.min(1, phaseT / 3);
      cookies.forEach(function (k, i) { cookie(c, k.kind, 400 + (i % 2) * 200, 370 + Math.floor(i / 2) * 130, k2 < 0.5 ? "#e2bd82" : k2 < 0.8 ? "#d3a064" : BAKED); });
      [350, 500, 650].forEach(function (x) { X.circle(c, x, 240, 18, "#fff4df"); });
      X.text(c, "香味飘出来啦…", 500, 170, 36, "#fff", "#1c2b4d");
    } else {
      picture(c, t, phase === "build");
      sources().forEach(function (s) {
        c.fillStyle = "rgba(255,250,241,.94)"; c.beginPath(); c.arc(s.x, s.y, phase === "build" ? 80 : 52, 0, TAU); c.fill(); c.strokeStyle = "#2f6e52"; c.lineWidth = 4; c.stroke();
        if (phase === "build") { c.save(); c.translate(s.x, s.y); var sc = s.id === "roof" ? 0.36 : s.id === "door" ? 0.85 : 1; c.scale(sc, sc); partShape(c, s.id, 0, 0); c.restore(); }
        else tool(c, s.x, s.y, s.make());
      });
    }
    carrier.draw(c);
    // 手上拿着的零件和工具
    carried(c);
    X.snowfall(c, t, 1000, 750, 14);
    c.restore();
  }
  function tool(c, x, y, it) {
    if (it.paint) {
      c.fillStyle = it.color; c.strokeStyle = "#8a6a46"; c.lineWidth = 3; c.lineJoin = "round"; c.beginPath(); c.moveTo(x, y + 30); c.lineTo(x - 24, y - 24); c.quadraticCurveTo(x, y - 40, x + 24, y - 24); c.closePath(); c.fill(); c.stroke(); X.circle(c, x, y + 32, 6, it.color);
    } else [[-14, -8], [15, -10], [1, 15]].forEach(function (p) { X.circle(c, x + p[0], y + p[1], 14, it.color); X.circle(c, x + p[0] - 4, y + p[1] - 4, 4.5, "rgba(255,255,255,.8)"); });
  }
  function carried(c) {
    carrier.each(function (it, x, y) {
      if (phase === "build") { c.globalAlpha = 0.92; partShape(c, it.kind, x, y); c.globalAlpha = 1; }
      else if (phase === "decorate") tool(c, x, it.paint ? y - 32 : y, it);
      else if (phase === "cut") cookie(c, it.kind, x, y, "rgba(120,160,200,.55)", 118);
    });
  }

  NY.run({
    title: "姜饼屋小厨房",
    intro: "一起做姜饼屋：<b>揉面团</b>、用模具<b>压饼干</b>、进烤箱、<b>拼小屋</b>，最后<b>挤糖霜、撒糖豆</b>。手停在工具上拿起来；触屏上按住拖过去，或者先点工具、再点要放的地方。",
    againLabel: "再做一个",
    init: function (api) {
      keep = X.keepsake(api, "姜饼屋");
      doneBtn = document.createElement("button"); doneBtn.type = "button"; doneBtn.className = "btn main"; doneBtn.textContent = "做好啦"; doneBtn.hidden = true;
      doneBtn.setAttribute("data-dwell", ""); doneBtn.style.cssText = "position:absolute;right:14px;bottom:14px;z-index:2";
      doneBtn.addEventListener("click", finishHouse); api.stage.appendChild(doneBtn);
      reset();
    },
    prepare: reset,
    start: function (api) { reset(); api.toast("先揉面团"); },
    drawHand: X.cursor,
    update: update,
    draw: draw
  });
})();
