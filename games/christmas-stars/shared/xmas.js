// 圣诞小游戏共用：舞台坐标、房间背景、装饰图案、拿起放下、作品下载
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var X = window.XM = {};
  var W = 1000, H = 750; // 舞台坐标
  X.W = W; X.H = H;

  NY.BRUSH = '"XmasCute","YouYuan","PingFang SC","Microsoft YaHei",sans-serif';
  NY.config = { backLabel: "返回圣诞小游戏", fortune: false, scenery: "" };
  NY.PLAYERS = [{ name: "红圈", color: "#d9534a" }, { name: "绿圈", color: "#2f9a6a" }, { name: "金圈", color: "#d99a1f" }];

  // 《We Wish You a Merry Christmas》（公版旋律），浏览器合成
  var N = { D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25 };
  var song = "D4 G4 G4:.5 A4:.5 G4:.5 Fs4:.5 E4 E4 E4 A4 A4:.5 B4:.5 A4:.5 G4:.5 Fs4 D4 D4 B4 B4:.5 C5:.5 B4:.5 A4:.5 G4 E4 D4:.5 D4:.5 E4 A4 Fs4 G4:2 -:1";
  NY.audio.setTune(song.split(" ").map(function (s) { var p = s.split(":"); return [N[p[0]] || 0, p[1] ? +p[1] : 1]; }), 138);
  if (document.fonts) document.fonts.load("40px XmasCute");

  // ---------- 舞台：固定 1000×750，缩放后放在屏幕中间 ----------
  X.box = function (api) {
    var right = api.state === "done" && api.W >= 1000 && api.W / api.H >= 1.5 ? Math.min(api.W * 0.27, 380) + 24 : 0;
    var top = api.W < 560 ? 124 : 66, s = Math.min((api.W - right - 8) / W, (api.H - top - 8) / H);
    var y = api.state === "done" && api.H > api.W ? top : top + (api.H - top - 8 - H * s) / 2;
    return { s: s, x: (api.W - right - W * s) / 2, y: y };
  };
  X.enter = function (c, api) { var b = X.box(api); c.save(); c.translate(b.x, b.y); c.scale(b.s, b.s); return b; };
  X.toStage = function (api, q) { var b = X.box(api); return { x: (q.x - b.x) / b.s, y: (q.y - b.y) / b.s }; };

  // ---------- 小工具 ----------
  function circle(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  X.circle = circle;
  X.text = function (c, t, x, y, size, color, outline) {
    c.font = size + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
    if (outline) { c.lineWidth = size * 0.18; c.lineJoin = "round"; c.strokeStyle = outline; c.strokeText(t, x, y); }
    c.fillStyle = color; c.fillText(t, x, y);
  };
  X.star = function (c, x, y, r, fill, rot) {
    c.beginPath();
    for (var i = 0; i < 10; i++) { var a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.46 : r; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = r * 0.12; c.lineJoin = "round"; c.strokeStyle = "#c98a12"; c.stroke();
  };

  // ---------- 房间背景（舞台坐标；pad 为向外多铺的范围） ----------
  X.room = function (c, t, pad) {
    pad = pad || 0;
    var g = c.createLinearGradient(0, -pad, 0, 620);
    g.addColorStop(0, "#1c2b4d"); g.addColorStop(1, "#3c5a86");
    c.fillStyle = g; c.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
    // 墙纸小雪点
    for (var i = 0; i < 46; i++) circle(c, (i * 137) % (W + 200) - 100, (i * 89) % 560 + 30, 2.2, "rgba(255,255,255,.16)");
    var f = c.createLinearGradient(0, 640, 0, H);
    f.addColorStop(0, "#8a5a3c"); f.addColorStop(1, "#5f3b28");
    c.fillStyle = f; c.fillRect(-pad, 640, W + pad * 2, H - 640 + pad);
    c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 2;
    for (var y = 668; y < H + pad; y += 30) { c.beginPath(); c.moveTo(-pad, y); c.lineTo(W + pad, y); c.stroke(); }
    // 花环彩旗
    c.strokeStyle = "#2f6e52"; c.lineWidth = 12; c.beginPath();
    for (var k = 0; k < 5; k++) c.moveTo(k * 250 - 125, 6), c.quadraticCurveTo(k * 250, 74, k * 250 + 125, 6);
    c.stroke();
    for (k = 0; k < 17; k++) {
      var bx = k * 62.5, u = ((bx + 125) % 250) / 250, by = 6 + 4 * u * (1 - u) * 34;
      circle(c, bx, by + 6, 8 + Math.sin(t * 3 + k) * 1.2, ["#ffd77a", "#ff8f7a", "#9fd8ff"][k % 3]);
    }
  };
  X.snowfall = function (c, t, w, h, n) {
    for (var i = 0; i < (n || 40); i++) {
      var x = ((i * 191) % 1000) / 1000 * w + Math.sin(t * 0.8 + i) * 14, y = (((i * 73) % 700) / 700 * h + t * (22 + i % 5 * 8)) % h;
      circle(c, x, y, 1.6 + (i % 3), "rgba(255,255,255,.8)");
    }
  };

  // ---------- 装饰图案（以 (x,y) 为中心，s 约为直径） ----------
  var BALL = { ball_red: ["#ff8a75", "#b8362f"], ball_gold: ["#ffe59a", "#c8901c"], ball_blue: ["#9fd4ff", "#2f6fa8"], ball_pink: ["#ffc2d4", "#c4567a"] };
  X.NAMES = { ball_red: "红球", ball_gold: "金球", ball_blue: "蓝球", ball_pink: "粉球", bell: "铃铛", cane: "糖果棒", ginger: "姜饼人", sock: "圣诞袜", bow: "蝴蝶结", lights: "彩灯", topstar: "树顶星",
    snowflake: "雪花", snowman: "雪人", gift: "礼物", candle: "蜡烛", holly: "冬青", mitten: "手套", deer: "小鹿", cocoa: "热可可", angel: "小天使", heart: "爱心", star: "星星", tree: "小树", house: "小屋", penguin: "企鹅", moon: "月亮", drum: "小鼓", santa: "圣诞老人", bear: "小熊", apple: "平安果" };
  X.orn = function (c, type, x, y, s) {
    var r = s / 2, i;
    c.save(); c.translate(x, y); c.lineJoin = "round"; c.lineCap = "round";
    function path(pts, fill, stroke) { c.beginPath(); pts.forEach(function (p, n) { c[n ? "lineTo" : "moveTo"](p[0] * r, p[1] * r); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = r * 0.1; c.stroke(); } }
    function oval(ox, oy, rx, ry, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(ox * r, oy * r, rx * r, ry * r, 0, 0, TAU); c.fill(); }
    function line(pts, w, col) { c.strokeStyle = col; c.lineWidth = w * r; c.beginPath(); pts.forEach(function (p, n) { c[n ? "lineTo" : "moveTo"](p[0] * r, p[1] * r); }); c.stroke(); }
    function eyes(ox, oy, d) { oval(ox - d, oy, 0.07, 0.07, "#3a2a22"); oval(ox + d, oy, 0.07, 0.07, "#3a2a22"); }
    if (BALL[type]) {
      var g = c.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, r * 0.1, r);
      g.addColorStop(0, BALL[type][0]); g.addColorStop(1, BALL[type][1]);
      c.fillStyle = g; c.beginPath(); c.arc(0, r * 0.12, r * 0.82, 0, TAU); c.fill();
      c.fillStyle = "#e8c56a"; c.fillRect(-r * 0.2, -r * 0.88, r * 0.4, r * 0.22); line([[0, -0.9], [0, -1.05]], 0.08, "#e8c56a");
      c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, r * 0.12, r * 0.55, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
    } else if (type === "bell") {
      c.fillStyle = "#ffcf3f"; c.beginPath(); c.moveTo(-r * 0.85, r * 0.45); c.bezierCurveTo(-r * 0.5, r * 0.2, -r * 0.65, -r * 0.8, 0, -r * 0.8); c.bezierCurveTo(r * 0.65, -r * 0.8, r * 0.5, r * 0.2, r * 0.85, r * 0.45); c.closePath(); c.fill(); c.strokeStyle = "#c8901c"; c.lineWidth = r * 0.09; c.stroke();
      oval(0, 0.62, 0.18, 0.18, "#c8901c"); path([[0, -0.78], [-0.45, -1], [-0.42, -0.62]], "#c0443c"); path([[0, -0.78], [0.45, -1], [0.42, -0.62]], "#c0443c");
    } else if (type === "cane") {
      c.strokeStyle = "#fff"; c.lineWidth = r * 0.36; c.beginPath(); c.moveTo(r * 0.3, r * 0.95); c.lineTo(r * 0.3, -r * 0.4); c.arc(-r * 0.1, -r * 0.4, r * 0.4, 0, Math.PI, true); c.stroke();
      c.strokeStyle = "#d9443c"; c.setLineDash([r * 0.22, r * 0.22]); c.stroke(); c.setLineDash([]);
    } else if (type === "ginger") {
      line([[-0.75, -0.1], [0.75, -0.1]], 0.42, "#c07f45"); line([[-0.4, 0.8], [0, 0.15], [0.4, 0.8]], 0.44, "#c07f45"); oval(0, -0.55, 0.42, 0.42, "#c07f45"); oval(0, 0.1, 0.38, 0.45, "#c07f45");
      eyes(0, -0.6, 0.16); c.strokeStyle = "#fff"; c.lineWidth = r * 0.08; c.beginPath(); c.arc(0, -r * 0.52, r * 0.2, 0.3, Math.PI - 0.3); c.stroke(); oval(0, -0.05, 0.08, 0.08, "#d9443c"); oval(0, 0.24, 0.08, 0.08, "#2f9a6a");
    } else if (type === "sock") {
      c.fillStyle = "#c9443d"; c.beginPath(); c.moveTo(-r * 0.3, -r * 0.6); c.lineTo(r * 0.4, -r * 0.6); c.lineTo(r * 0.4, r * 0.3); c.quadraticCurveTo(r * 0.4, r * 0.9, -r * 0.2, r * 0.9); c.quadraticCurveTo(-r * 0.85, r * 0.85, -r * 0.7, r * 0.4); c.lineTo(-r * 0.3, r * 0.15); c.closePath(); c.fill();
      c.fillStyle = "#fff8ee"; D.roundRect(c, -r * 0.42, -r * 0.92, r * 0.94, r * 0.38, r * 0.1); c.fill(); X.star(c, r * 0.06, r * 0.05, r * 0.2, "#ffd77a");
    } else if (type === "bow") {
      path([[0, 0], [-0.95, -0.55], [-0.95, 0.45]], "#d9443c", "#8a2c29"); path([[0, 0], [0.95, -0.55], [0.95, 0.45]], "#d9443c", "#8a2c29"); line([[-0.1, 0.1], [-0.4, 0.9]], 0.22, "#d9443c"); line([[0.1, 0.1], [0.4, 0.9]], 0.22, "#d9443c"); oval(0, 0, 0.24, 0.24, "#ffcf3f");
    } else if (type === "lights") {
      line([[-0.95, -0.3], [-0.45, 0.15], [0.1, -0.05], [0.55, 0.3], [0.95, -0.1]], 0.09, "#2f6e52");
      [[-0.7, 0.2, "#ff6f61"], [-0.2, 0.42, "#ffd23f"], [0.32, 0.45, "#5fb8ff"], [0.82, 0.35, "#7ddc8a"]].forEach(function (p) { oval(p[0], p[1], 0.18, 0.28, p[2]); });
    } else if (type === "topstar" || type === "star") {
      X.star(c, 0, 0, r, "#ffd23f"); if (type === "topstar") { eyes(0, 0.02, 0.18); oval(-0.32, 0.18, 0.1, 0.06, "rgba(230,90,80,.6)"); oval(0.32, 0.18, 0.1, 0.06, "rgba(230,90,80,.6)"); }
    } else if (type === "snowflake") {
      for (i = 0; i < 6; i++) { c.rotate(TAU / 6); line([[0, 0], [0.9, 0]], 0.14, "#cfeaff"); line([[0.75, -0.25], [0.5, 0], [0.75, 0.25]], 0.1, "#cfeaff"); }
    } else if (type === "snowman") {
      oval(0, 0.45, 0.55, 0.5, "#fff"); oval(0, -0.25, 0.4, 0.38, "#fff"); eyes(0, -0.32, 0.14); path([[0, -0.24], [0.34, -0.16], [0, -0.1]], "#e8842c"); line([[-0.36, 0.04], [0.36, 0.04]], 0.18, "#d9443c"); c.fillStyle = "#33465c"; c.fillRect(-r * 0.3, -r * 0.95, r * 0.6, r * 0.38); line([[-0.45, -0.57], [0.45, -0.57]], 0.12, "#33465c");
    } else if (type === "gift") {
      c.fillStyle = "#2f9a6a"; c.fillRect(-r * 0.75, -r * 0.3, r * 1.5, r * 1.15); c.fillStyle = "#3fb37f"; c.fillRect(-r * 0.85, -r * 0.45, r * 1.7, r * 0.32); c.fillStyle = "#ffd23f"; c.fillRect(-r * 0.12, -r * 0.45, r * 0.24, r * 1.3); oval(-0.25, -0.65, 0.25, 0.18, "#ffd23f"); oval(0.25, -0.65, 0.25, 0.18, "#ffd23f");
    } else if (type === "candle") {
      c.fillStyle = "#d9443c"; c.fillRect(-r * 0.28, -r * 0.25, r * 0.56, r * 1.1); oval(0, -0.55, 0.22, 0.36, "#ffb03a"); oval(0, -0.48, 0.1, 0.18, "#fff2a8"); oval(0, 0.88, 0.7, 0.14, "#e8c56a");
    } else if (type === "holly") {
      [[-1, 0], [1, 0]].forEach(function (d) { path([[0, 0], [d[0] * 0.35, -0.5], [d[0] * 0.6, -0.25], [d[0] * 0.98, -0.3], [d[0] * 0.72, 0.1], [d[0] * 0.85, 0.45], [d[0] * 0.4, 0.3]], "#2f8a5c", "#1f5c3d"); });
      oval(-0.14, 0.14, 0.18, 0.18, "#d9443c"); oval(0.18, 0.1, 0.18, 0.18, "#d9443c"); oval(0.02, 0.4, 0.18, 0.18, "#d9443c");
    } else if (type === "mitten") {
      c.fillStyle = "#3b7fb5"; c.beginPath(); c.moveTo(-r * 0.45, r * 0.5); c.bezierCurveTo(-r * 0.7, -r * 1.2, r * 0.65, -r * 1.2, r * 0.45, -r * 0.1); c.quadraticCurveTo(r * 1, -r * 0.3, r * 0.85, r * 0.1); c.lineTo(r * 0.45, r * 0.5); c.closePath(); c.fill(); c.fillStyle = "#fff8ee"; D.roundRect(c, -r * 0.55, r * 0.45, r * 1.1, r * 0.4, r * 0.12); c.fill();
    } else if (type === "deer") {
      line([[-0.25, -0.45], [-0.55, -0.95], [-0.8, -0.85]], 0.1, "#7a4f30"); line([[-0.55, -0.95], [-0.45, -1.05]], 0.1, "#7a4f30"); line([[0.25, -0.45], [0.55, -0.95], [0.8, -0.85]], 0.1, "#7a4f30"); line([[0.55, -0.95], [0.45, -1.05]], 0.1, "#7a4f30");
      oval(-0.6, -0.25, 0.28, 0.16, "#b47a4c"); oval(0.6, -0.25, 0.28, 0.16, "#b47a4c"); oval(0, 0.12, 0.55, 0.68, "#c68a58"); oval(0, 0.45, 0.34, 0.3, "#f2d9bd"); eyes(0, -0.05, 0.22); oval(0, 0.35, 0.16, 0.13, "#d9443c");
    } else if (type === "cocoa") {
      c.strokeStyle = "#d9443c"; c.lineWidth = r * 0.18; c.beginPath(); c.arc(r * 0.55, r * 0.25, r * 0.3, -1.4, 1.4); c.stroke(); c.fillStyle = "#d9443c"; D.roundRect(c, -r * 0.65, -r * 0.2, r * 1.2, r * 1.05, r * 0.2); c.fill(); oval(-0.05, -0.2, 0.55, 0.16, "#6b4030"); oval(-0.2, -0.24, 0.16, 0.12, "#fff"); oval(0.14, -0.2, 0.14, 0.1, "#fff"); line([[-0.2, -0.5], [-0.05, -0.7], [-0.2, -0.95]], 0.08, "rgba(255,255,255,.8)"); line([[0.2, -0.5], [0.35, -0.7], [0.2, -0.95]], 0.08, "rgba(255,255,255,.8)");
    } else if (type === "angel") {
      oval(-0.55, 0.05, 0.4, 0.28, "#fff"); oval(0.55, 0.05, 0.4, 0.28, "#fff"); path([[0, -0.2], [0.55, 0.85], [-0.55, 0.85]], "#ffc2d4"); oval(0, -0.4, 0.33, 0.33, "#ffe0c2"); eyes(0, -0.42, 0.12); c.strokeStyle = "#ffd23f"; c.lineWidth = r * 0.1; c.beginPath(); c.ellipse(0, -r * 0.85, r * 0.3, r * 0.1, 0, 0, TAU); c.stroke();
    } else if (type === "heart") {
      c.fillStyle = "#e0524b"; c.beginPath(); c.moveTo(0, r * 0.8); c.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.6, -r * 1.05, 0, -r * 0.4); c.bezierCurveTo(r * 0.6, -r * 1.05, r * 1.3, -r * 0.1, 0, r * 0.8); c.fill();
    } else if (type === "tree") {
      c.fillStyle = "#8a5a33"; c.fillRect(-r * 0.15, r * 0.6, r * 0.3, r * 0.35); path([[0, -0.9], [0.55, -0.1], [-0.55, -0.1]], "#2f9a6a"); path([[0, -0.5], [0.75, 0.65], [-0.75, 0.65]], "#2f8a5c"); X.star(c, 0, -r * 0.88, r * 0.22, "#ffd23f"); oval(-0.2, 0.3, 0.09, 0.09, "#ff8a75"); oval(0.25, 0.45, 0.09, 0.09, "#ffd77a");
    } else if (type === "house") {
      c.fillStyle = "#c07f45"; c.fillRect(-r * 0.6, -r * 0.1, r * 1.2, r * 0.95); path([[-0.85, -0.05], [0, -0.85], [0.85, -0.05]], "#fff8ee"); c.fillStyle = "#ffd77a"; c.fillRect(-r * 0.42, r * 0.12, r * 0.3, r * 0.3); c.fillStyle = "#7a4f30"; c.fillRect(r * 0.08, r * 0.3, r * 0.34, r * 0.55);
    } else if (type === "penguin") {
      oval(0, 0.1, 0.6, 0.8, "#2b3a52"); oval(0, 0.25, 0.4, 0.58, "#fff"); eyes(0, -0.3, 0.18); path([[-0.14, -0.14], [0.14, -0.14], [0, 0.06]], "#f0a032"); oval(-0.25, 0.9, 0.24, 0.1, "#f0a032"); oval(0.25, 0.9, 0.24, 0.1, "#f0a032"); line([[-0.42, 0.14], [0.42, 0.14]], 0.16, "#d9443c");
    } else if (type === "moon") {
      c.fillStyle = "#ffe59a"; c.beginPath(); c.arc(0, 0, r * 0.85, 0.5, Math.PI * 2 - 1.2); c.quadraticCurveTo(-r * 0.2, -r * 0.1, r * 0.75, r * 0.42); c.fill(); eyes(-0.45, 0, 0.1); X.star(c, r * 0.55, -r * 0.45, r * 0.25, "#fff2a8");
    } else if (type === "drum") {
      c.fillStyle = "#d9443c"; c.fillRect(-r * 0.75, -r * 0.2, r * 1.5, r * 0.85); oval(0, 0.65, 0.75, 0.22, "#d9443c"); oval(0, -0.2, 0.75, 0.24, "#f7ecd2"); line([[-0.75, -0.1], [-0.4, 0.75], [0, -0.02], [0.4, 0.75], [0.75, -0.1]], 0.07, "#ffd23f"); line([[-0.5, -0.9], [0, -0.3]], 0.1, "#c07f45"); line([[0.5, -0.9], [0, -0.3]], 0.1, "#c07f45");
    } else if (type === "santa") {
      oval(0, 0.05, 0.52, 0.52, "#ffe0c2"); path([[-0.6, -0.3], [0.1, -0.98], [0.62, -0.3]], "#d9443c"); oval(0.66, -0.24, 0.17, 0.17, "#fff"); line([[-0.56, -0.32], [0.56, -0.32]], 0.2, "#fff"); oval(0, 0.55, 0.55, 0.4, "#fff"); oval(-0.28, 0.34, 0.28, 0.2, "#fff"); oval(0.28, 0.34, 0.28, 0.2, "#fff"); eyes(0, -0.04, 0.2); oval(0, 0.17, 0.13, 0.11, "#e88a7a");
    } else if (type === "bear") {
      oval(-0.55, -0.55, 0.28, 0.28, "#b47a4c"); oval(0.55, -0.55, 0.28, 0.28, "#b47a4c"); oval(0, 0.05, 0.75, 0.7, "#c68a58"); oval(0, 0.3, 0.34, 0.26, "#f2d9bd"); eyes(0, -0.1, 0.28); oval(0, 0.2, 0.11, 0.08, "#3a2a22"); line([[-0.5, 0.78], [0.5, 0.78]], 0.2, "#d9443c");
    } else if (type === "apple") {
      oval(-0.22, 0.15, 0.55, 0.65, "#d9443c"); oval(0.22, 0.15, 0.55, 0.65, "#d9443c"); line([[0, -0.4], [0.08, -0.82]], 0.1, "#7a4f30"); oval(0.34, -0.7, 0.28, 0.13, "#2f9a6a"); oval(-0.3, -0.05, 0.1, 0.18, "rgba(255,255,255,.6)");
    }
    c.restore();
  };

  // ---------- 拿起 / 放下 ----------
  // 摄像头：手停在东西上拿起，带过去停一下放下。鼠标手指：按住拖，松开放下。
  // cfg: sources() -> [{id,x,y,r,make()}]、canDrop(item,x,y)、drop(item,x,y)、paint(item,from,to)、picked(item)
  X.carrier = function (cfg) {
    var hands = {}, picked = null; // picked：手指点选中的东西
    // 手指 / 鼠标：小屏幕上把可点范围放大到至少约 28 像素半径
    function under(p, minR) {
      var hit = null, best = Infinity;
      cfg.sources().forEach(function (s) { var d = Math.hypot(p.x - s.x, p.y - s.y); if (d < Math.max(s.r, minR || 0) && d < best) { best = d; hit = s; } });
      return hit;
    }
    function find(id) { var hit = null; cfg.sources().forEach(function (s) { if (s.id === id) hit = s; }); return hit; }
    function take(st, src, quiet) { st.item = src.make(); st.src = src.id; st.hover = 0; st.still = 0; st.left = false; st.anchor = null; st.last = null; if (cfg.picked && !quiet) cfg.picked(st.item); }
    function pointer(st, h, p, src) {
      if (h.down && !st.down) {
        if (src) { take(st, src); picked = null; st.from = src.id; }
        else if (picked && find(picked)) { take(st, find(picked), true); st.from = null; }
      }
      if (!st.item) return;
      if (st.item.paint) {
        if (st.last) cfg.paint(st.item, st.last, p);
        if (!h.down) { picked = st.src; st.item = null; } // 画笔一直选着，可以接着画
      } else if (!h.down) {
        if (src && src.id === st.from) { picked = st.src; NY.api.toast("选好了，点要放的地方"); } // 只点了一下
        else if (cfg.canDrop(st.item, p.x, p.y)) { cfg.drop(st.item, p.x, p.y); if (!st.item.sticky) picked = null; }
        st.item = null;
      }
    }
    return {
      reset: function () { hands = {}; picked = null; },
      update: function (dt, api) {
        var seen = {}, minR = 28 / X.box(api).s;
        api.hands.forEach(function (h) {
          seen[h.key] = true;
          var p = X.toStage(api, h), st = hands[h.key] || (hands[h.key] = { hover: 0, still: 0, cool: 0, down: false });
          st.x = p.x; st.y = p.y; st.lost = 0; st.cool -= dt;
          if (h.side === "P") pointer(st, h, p, under(p, minR));
          else {
            var src = under(p);
            if (!src) st.left = true;
            if (src && st.cool <= 0 && (!st.item || src.id !== st.src)) { if ((st.hover += dt) >= 0.5) take(st, src); }
            else if (src && st.item && src.id === st.src && st.left) { if ((st.hover += dt) >= 0.8) { st.item = null; st.cool = 0.8; st.hover = 0; } }
            else st.hover = Math.max(0, st.hover - dt * 2);
            if (st.item && !src) {
              if (st.item.paint) { if (st.last) cfg.paint(st.item, st.last, p); }
              else {
                if (!st.anchor || Math.hypot(p.x - st.anchor.x, p.y - st.anchor.y) > 26) { st.anchor = p; st.still = 0; }
                else if (cfg.canDrop(st.item, p.x, p.y)) st.still += dt;
                if (st.still >= 0.6) { cfg.drop(st.item, p.x, p.y); st.item = null; st.still = 0; st.cool = 0.5; }
              }
            }
          }
          st.last = { x: p.x, y: p.y }; st.down = h.down;
        });
        Object.keys(hands).forEach(function (k) { if (!seen[k] && (hands[k].lost = (hands[k].lost || 0) + dt) > 1) delete hands[k]; });
      },
      each: function (fn) { Object.keys(hands).forEach(function (k) { var st = hands[k]; if (st.item) fn(st.item, st.x, st.y); }); },
      // 在舞台坐标里画：点选的记号、拿在手上的东西和进度圈
      draw: function (c, size) {
        var mark = picked && find(picked);
        if (mark) { c.lineWidth = 9; c.strokeStyle = "#ffd23f"; c.beginPath(); c.arc(mark.x, mark.y, Math.max(mark.r, 60), 0, TAU); c.stroke(); }
        Object.keys(hands).forEach(function (k) {
          var st = hands[k];
          if (st.item) {
            X.orn(c, st.item.icon || st.item.kind, st.x, st.y, st.item.size || size || 80);
            if (st.still > 0.05) ring(c, st.x, st.y, 52, st.still / 0.6, "#ffd23f");
          }
          if (st.hover > 0.05) ring(c, st.x, st.y, 40, st.hover / (st.item && under(st) && under(st).id === st.src ? 0.8 : 0.5), "#fff");
        });
      }
    };
  };
  function ring(c, x, y, r, p, col) { c.lineCap = "round"; c.lineWidth = 8; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p)); c.stroke(); }
  X.ring = ring;

  // ---------- 作品下载 ----------
  X.keepsake = function (api, label) {
    var works = [], endBtn, chip;
    function download() {
      NY.downloadWorks(works, label).then(function () { api.toast("已经存到电脑啦"); }, function (e) { console.error(e); api.toast("没存成功，再点一次"); });
    }
    endBtn = document.createElement("button"); endBtn.type = "button"; endBtn.className = "btn"; endBtn.textContent = "下载作品图片";
    endBtn.addEventListener("click", download); api.stage.querySelector("#endPanel .row").appendChild(endBtn);
    chip = document.createElement("button"); chip.type = "button"; chip.className = "chip"; chip.hidden = true;
    chip.addEventListener("click", download); api.stage.querySelector("#top").appendChild(chip);
    return {
      works: works,
      // paint(c) 在 1000×750 的舞台上画出成品
      add: function (name, paint) {
        var cv = document.createElement("canvas"); cv.width = 1600; cv.height = 1200;
        var c = cv.getContext("2d"); c.scale(1.6, 1.6); paint(c);
        works.push({ name: name, blob: new Promise(function (done) { cv.toBlob(done, "image/png"); }) });
        endBtn.textContent = chip.textContent = works.length > 1 ? "下载全部 " + works.length + " 张" : "下载作品图片";
        chip.hidden = false;
      }
    };
  };
  // 成品右下角的落款
  X.sign = function (c, title) {
    c.fillStyle = "rgba(255,250,241,.94)"; D.roundRect(c, 250, 690, 500, 50, 25); c.fill();
    X.text(c, title + " · " + new Date().getFullYear() + " 圣诞快乐", 500, 716, 27, "#8a2c29");
  };
  X.cursor = function (c, h) { c.save(); c.lineWidth = 7; c.strokeStyle = "#fff"; c.beginPath(); c.arc(h.x, h.y, h.r * 0.55, 0, TAU); c.stroke(); c.lineWidth = 4; c.strokeStyle = h.color; c.stroke(); c.restore(); };
})();
