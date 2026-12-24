// 堆雪人：滚大三团雪球 → 推到中间 → 雪人立起来 → 戴帽子、围围巾
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, D = NY.draw;
  var SIZE = [0.14, 0.105, 0.078];                 // 身子、肚子、脑袋（相对屏幕短边）
  var START = [[0.17, 0.66], [0.5, 0.48], [0.83, 0.66]];
  var NAMES = ["身子", "肚子", "脑袋"];
  var balls = [], items = [], phase = "roll", phaseT = 0, crunch = 0, flakes = [], pushing = {};
  var i;
  for (i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 3, v: 0.02 + Math.random() * 0.04, p: Math.random() * TAU });

  function reset(api) {
    phase = "roll"; phaseT = 0;
    balls = SIZE.map(function (_, n) {
      return { n: n, x: api.W * START[n][0], y: api.H * START[n][1], vx: 0, vy: 0, p: 0, spin: 0, home: false, told: false };
    });
    items = [
      { kind: "hat", name: "帽子", x: 0, y: 0, hx: 0.17, hy: 0.42, on: false, by: null, hover: 0, key: null, lost: 0 },
      { kind: "scarf", name: "围巾", x: 0, y: 0, hx: 0.83, hy: 0.42, on: false, by: null, hover: 0, key: null, lost: 0 }
    ];
    items.forEach(function (it) { it.x = api.W * it.hx; it.y = api.H * it.hy; });
  }

  function radius(api, b) { return api.U * SIZE[b.n] * (0.48 + 0.52 * b.p); }
  function zone(api) { return { x: api.W / 2, y: api.H * 0.7, r: api.U * 0.19 }; }
  // 雪人立好后三团雪的中心
  function stack(api) {
    var R = SIZE.map(function (s) { return api.U * s; });
    var x = api.W / 2, y0 = api.H * 0.86 - R[0], y1 = y0 - (R[0] + R[1]) * 0.8, y2 = y1 - (R[1] + R[2]) * 0.82;
    return [{ x: x, y: y0, r: R[0] }, { x: x, y: y1, r: R[1] }, { x: x, y: y2, r: R[2] }];
  }
  function itemTarget(api, it) {
    var s = stack(api);
    return it.kind === "hat" ? { x: s[2].x, y: s[2].y - s[2].r * 1.05 } : { x: s[1].x, y: s[1].y - s[1].r * 0.82 };
  }

  function roll(dt, api) {
    var z = zone(api);
    crunch -= dt;
    balls.forEach(function (b) {
      var r = radius(api, b), moved = 0;
      if (b.home) {
        var tx = z.x + [0, -0.11, 0.11][b.n] * api.U, ty = z.y + [-0.02, 0.05, 0.05][b.n] * api.U;
        b.x += (tx - b.x) * Math.min(1, dt * 5); b.y += (ty - b.y) * Math.min(1, dt * 5);
        return;
      }
      var owned = api.playerActive(b.n);
      api.hands.forEach(function (h) {
        if (owned && h.side !== "P" && h.player !== b.n) return;
        var dx = b.x - h.x, dy = b.y - h.y, d = Math.hypot(dx, dy) || 1, reach = r + h.r * 0.8;
        if (d > reach) return;
        var push = (reach - d) * Math.min(1, dt * 7);
        pushing[h.key] = { ang: Math.atan2(dy, dx), t: 0.2 };
        b.x += dx / d * push; b.y += dy / d * push;
        b.vx += h.vx * dt * 2.2; b.vy += h.vy * dt * 2.2;
        // 在雪球上搓、推都会让它长大
        moved += Math.min(h.speed, api.U * 1.6) * dt + push * 0.6;
      });
      b.vx *= Math.exp(-dt * 3.2); b.vy *= Math.exp(-dt * 3.2);
      b.x += b.vx * dt; b.y += b.vy * dt;
      var travel = Math.hypot(b.vx, b.vy) * dt;
      b.spin += (b.vx * dt) / r;
      var minX = r + 4, maxX = api.W - r - 4, minY = api.H * 0.36, maxY = api.H * 0.93 - r * 0.6;
      if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y < minY) { b.y = minY; b.vy = Math.abs(b.vy) * 0.5; }
      if (b.y > maxY) { b.y = maxY; b.vy = -Math.abs(b.vy) * 0.5; }
      if (b.p < 1 && moved > 0) {
        b.p = Math.min(1, b.p + (moved + travel * 0.6) / (api.U * 1.8));
        if (crunch <= 0) { NY.audio.crunch(); crunch = 0.16; api.burst(b.x, b.y + r * 0.7, "#ffffff", 3, 0.4); }
      }
      if (b.p >= 1) {
        if (!b.told) { b.told = true; NY.audio.place(); api.floatText(b.x, b.y - r, "够大啦，推到中间！", "#23727c"); }
        var zx = z.x - b.x, zy = z.y - b.y, zd = Math.hypot(zx, zy);
        if (zd < z.r * 1.7) { b.x += zx * Math.min(1, dt * 1.6); b.y += zy * Math.min(1, dt * 1.6); }
        if (zd < z.r * 0.75) { b.home = true; NY.audio.place(); api.burst(b.x, b.y, "#ffe9a3", 24, 1); }
      }
    });
    var done = balls.filter(function (b) { return b.home; }).length;
    api.hud("雪球到中间 " + done + " / 3");
    if (done === 3) { phase = "stand"; phaseT = 0; balls.forEach(function (b) { b.fx = b.x; b.fy = b.y; }); NY.audio.success(); api.toast("雪人立起来啦！"); }
  }

  function stand(dt, api) {
    var s = stack(api), k = Math.min(1, phaseT / 1.4), e = 1 - Math.pow(1 - k, 4);
    balls.forEach(function (b) {
      b.x = b.fx + (s[b.n].x - b.fx) * e; b.y = b.fy + (s[b.n].y - b.fy) * e - Math.sin(k * Math.PI) * api.U * 0.08 * b.n;
      b.spin *= 1 - k;
    });
    if (k >= 1 && phaseT > 2) { phase = "dress"; api.toast("给它戴帽子、围围巾"); }
  }

  function dress(dt, api) {
    var holding = {};
    items.forEach(function (it) { if (it.key) holding[it.key] = true; });
    items.forEach(function (it) {
      if (it.on) return;
      var size = api.U * 0.13;
      if (it.key) {
        var h = null;
        api.hands.forEach(function (x) { if (x.key === it.key) h = x; });
        if (h) { it.lost = 0; it.x = h.x; it.y = h.y; }
        else if ((it.lost += dt) > 0.9) { it.key = null; it.hover = 0; }
        var t = itemTarget(api, it);
        if (Math.hypot(it.x - t.x, it.y - t.y) < api.U * 0.11) {
          it.on = true; it.key = null; it.x = t.x; it.y = t.y;
          NY.audio.place(); api.confetti(t.x, t.y, 30);
        } else if (it.byPress && h && !h.down) { it.key = null; it.hover = 0; api.floatText(h.x, h.y - api.U * 0.08, "按住拖到雪人身上", "#23727c"); }
      } else {
        var hx = api.W * it.hx, hy = api.H * it.hy;
        it.x += (hx - it.x) * Math.min(1, dt * 6); it.y += (hy - it.y) * Math.min(1, dt * 6);
        var over = null;
        api.hands.forEach(function (x) { if (!holding[x.key] && Math.hypot(x.x - it.x, x.y - it.y) < size * 0.7 + x.r * 0.5) over = x; });
        it.hover = over ? it.hover + dt : 0;
        if (over && (it.hover > 0.25 || (over.side === "P" && over.down))) { it.byPress = over.side === "P" && over.down; it.key = over.key; holding[over.key] = true; it.lost = 0; NY.audio.pick(); }
      }
    });
    var on = items.filter(function (it) { return it.on; }).length;
    api.hud("打扮雪人 " + on + " / 2");
    if (on === 2) { phase = "cheer"; phaseT = 0; NY.audio.success(); api.confetti(api.W / 2, api.H * 0.3, 110); api.toast("瑞雪兆丰年！"); }
  }

  function update(dt, api) {
    phaseT += dt;
    Object.keys(pushing).forEach(function (k) { if ((pushing[k].t -= dt) <= 0) delete pushing[k]; });
    if (api.state !== "playing") return;
    if (phase === "roll") roll(dt, api);
    else if (phase === "stand") stand(dt, api);
    else if (phase === "dress") dress(dt, api);
    else if (phaseT > 2.5) api.finish("雪人堆好啦", "一共用了 " + Math.round(api.time) + " 秒，瑞雪兆丰年！", api.time < 60 ? 5 : api.time < 100 ? 3 : 1);
  }

  // ---------- 绘制 ----------
  function snowball(c, x, y, r, spin) {
    c.fillStyle = "rgba(60,80,100,.18)"; c.beginPath(); c.ellipse(x, y + r * 0.9, r * 0.9, r * 0.2, 0, 0, TAU); c.fill();
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#eef3f4"); g.addColorStop(1, "#c3d3da");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = "rgba(90,120,140,.55)"; c.lineWidth = 2; c.stroke();
    c.strokeStyle = "rgba(130,165,185,.6)"; c.lineWidth = Math.max(2, r * 0.05); c.lineCap = "round";
    for (var k = 0; k < 3; k++) { var a = spin + k * 2.1; c.beginPath(); c.arc(x, y, r * (0.45 + k * 0.14), a, a + 0.7); c.stroke(); }
  }

  function drawHat(c, x, y, r) { // r = 脑袋半径；(x,y) 为帽檐中心
    c.save(); c.translate(x, y); c.lineJoin = "round";
    c.fillStyle = "#31535b"; c.strokeStyle = "#1f373d"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-r * 0.85, 0); c.bezierCurveTo(-r * 0.8, -r * 1.15, r * 0.8, -r * 1.15, r * 0.85, 0); c.closePath(); c.fill(); c.stroke();
    D.roundRect(c, -r * 1.02, -r * 0.14, r * 2.04, r * 0.34, r * 0.16); c.fillStyle = "#c9a04a"; c.fill(); c.stroke();
    c.fillStyle = "#a9402e"; c.beginPath(); c.arc(0, -r * 0.92, r * 0.2, 0, TAU); c.fill();
    c.restore();
  }
  function drawScarf(c, x, y, r) { // r = 肚子半径
    c.save(); c.translate(x, y); c.lineJoin = "round";
    c.fillStyle = "#a9402e"; c.strokeStyle = "#7a271c"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-r * 0.72, -r * 0.16); c.quadraticCurveTo(0, r * 0.14, r * 0.72, -r * 0.16);
    c.lineTo(r * 0.74, r * 0.14); c.quadraticCurveTo(0, r * 0.5, -r * 0.74, r * 0.14); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(r * 0.22, r * 0.2); c.lineTo(r * 0.56, r * 0.14); c.lineTo(r * 0.68, r * 0.95); c.lineTo(r * 0.3, r * 1.0); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#e8c56a"; c.lineWidth = Math.max(2, r * 0.05);
    [0.66, 0.82].forEach(function (k) { c.beginPath(); c.moveTo(r * 0.29, r * k); c.lineTo(r * 0.65, r * (k - 0.05)); c.stroke(); });
    c.restore();
  }

  function drawFace(c, s) {
    var head = s[2], mid = s[1], r = head.r;
    c.strokeStyle = "#6f4a2f"; c.lineWidth = Math.max(4, r * 0.11); c.lineCap = "round";
    [-1, 1].forEach(function (d) {
      var x = mid.x + d * mid.r * 0.85, y = mid.y;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * mid.r * 0.95, y - mid.r * 0.5);
      c.moveTo(x + d * mid.r * 0.6, y - mid.r * 0.32); c.lineTo(x + d * mid.r * 0.7, y - mid.r * 0.7); c.stroke();
    });
    c.fillStyle = "#2a2b28";
    [-0.32, 0.32].forEach(function (k) { c.beginPath(); c.arc(head.x + k * r, head.y - r * 0.18, r * 0.1, 0, TAU); c.fill(); });
    for (var k = -2; k <= 2; k++) { c.beginPath(); c.arc(head.x + k * r * 0.18, head.y + r * (0.5 - k * k * 0.04), r * 0.055, 0, TAU); c.fill(); }
    c.fillStyle = "#d9772b"; c.beginPath(); c.moveTo(head.x - r * 0.05, head.y - r * 0.04); c.lineTo(head.x + r * 0.62, head.y + r * 0.16); c.lineTo(head.x - r * 0.05, head.y + r * 0.24); c.closePath(); c.fill();
    c.fillStyle = "#2a2b28";
    [0.05, 0.35].forEach(function (k) { c.beginPath(); c.arc(mid.x, mid.y + k * mid.r, mid.r * 0.08, 0, TAU); c.fill(); });
  }

  function draw(c, api) {
    var W = api.W, H = api.H;
    // 雪地
    c.fillStyle = "rgba(246,249,248,.82)";
    c.beginPath(); c.moveTo(0, H * 0.8); c.bezierCurveTo(W * 0.3, H * 0.74, W * 0.62, H * 0.86, W, H * 0.77); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = "rgba(255,255,255,.9)"; c.strokeStyle = "rgba(90,120,140,.35)"; c.lineWidth = 1;
    flakes.forEach(function (f) {
      f.y += f.v * 0.016; f.p += 0.02; if (f.y > 1) f.y = -0.02;
      c.beginPath(); c.arc((f.x + Math.sin(f.p) * 0.012) * W, f.y * H, f.r, 0, TAU); c.fill(); c.stroke();
    });
    var z = zone(api), s = stack(api);
    if (phase === "roll") {
      c.save(); c.setLineDash([12, 10]); c.lineWidth = 4; c.strokeStyle = "#a9402e";
      c.beginPath(); c.ellipse(z.x, z.y + api.U * 0.06, z.r, z.r * 0.55, 0, 0, TAU); c.stroke(); c.restore();
      c.font = Math.max(22, api.U * 0.045) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#a23a2a";
      c.fillText("推到这里", z.x, z.y + api.U * 0.06 + z.r * 0.55 + api.U * 0.035);
    }
    balls.forEach(function (b) {
      var r = phase === "roll" ? radius(api, b) : s[b.n].r;
      snowball(c, b.x, b.y, r, b.spin);
      if (phase === "roll" && !b.home) {
        var owner = api.playerActive(b.n), col = api.color(b.n);
        c.lineWidth = 7; c.lineCap = "round"; c.strokeStyle = "rgba(90,120,140,.25)"; c.beginPath(); c.arc(b.x, b.y, r + 10, 0, TAU); c.stroke();
        c.strokeStyle = owner ? col : "#8a7a66"; c.beginPath(); c.arc(b.x, b.y, r + 10, -Math.PI / 2, -Math.PI / 2 + TAU * b.p); c.stroke();
        var label = NAMES[b.n] + (api.people > 1 && owner ? "·" + NY.PLAYERS[b.n].name.replace("圈", "手套") : "");
        c.font = Math.max(22, api.U * 0.042) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
        c.lineWidth = 5; c.strokeStyle = "#fbf8ef"; c.strokeText(label, b.x, b.y); c.fillStyle = owner ? col : "#4a2f1d"; c.fillText(label, b.x, b.y);
      }
    });
    if (phase === "dress" || phase === "cheer") {
      drawFace(c, s);
      items.forEach(function (it) {
        var head = s[2].r, mid = s[1].r;
        if (!it.on && !it.key) {
          c.fillStyle = "rgba(251,248,239,.92)"; c.strokeStyle = "#b58a35"; c.lineWidth = 3;
          c.beginPath(); c.arc(api.W * it.hx, api.H * it.hy, api.U * 0.11, 0, TAU); c.fill(); c.stroke();
          c.fillStyle = "#2a2b28"; c.font = Math.max(24, api.U * 0.045) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
          c.fillText(it.name, api.W * it.hx, api.H * it.hy + api.U * 0.145);
        }
        if (!it.on && it.key) {
          var t = itemTarget(api, it);
          c.save(); c.setLineDash([8, 8]); c.lineWidth = 4; c.strokeStyle = "#a9402e"; c.beginPath(); c.arc(t.x, t.y, api.U * 0.09, 0, TAU); c.stroke(); c.restore();
        }
        if (it.kind === "hat") drawHat(c, it.x, it.y + (it.on ? head * 0.12 : head * 0.4), head);
        else drawScarf(c, it.x, it.y - (it.on ? 0 : mid * 0.3), mid);
      });
    }
  }

  // 左右手套：照镜子看，左手的大拇指在右边。推雪球时张开成推掌，并标出推的方向
  function drawHand(c, h) {
    var r = h.r * 1.15, side = h.side === "L" ? "L" : "R", thumb = side === "L" ? 1 : -1, push = pushing[h.key];
    c.save(); c.translate(h.x, h.y); c.lineJoin = "round"; c.lineCap = "round";
    function parts(stroke) {
      var list = [];
      if (push) { // 张开的手掌：四指加拇指
        [-0.62, -0.21, 0.21, 0.62].forEach(function (dx, i) { list.push([dx * r, -r * 0.2, dx * r * 1.25, -r * (i === 0 || i === 3 ? 1.12 : 1.38), r * 0.34]); });
        list.push([thumb * r * 0.6, r * 0.35, thumb * r * 1.35, -r * 0.25, r * 0.38]);
      } else { // 连指手套
        list.push([0, -r * 0.1, 0, -r * 0.6, r * 1.5]);
        list.push([thumb * r * 0.55, r * 0.35, thumb * r * 1.05, -r * 0.15, r * 0.5]);
      }
      list.forEach(function (f) { c.strokeStyle = stroke ? "#fbf8ef" : h.color; c.lineWidth = f[4] + (stroke ? 8 : 0); c.beginPath(); c.moveTo(f[0], f[1]); c.lineTo(f[2], f[3]); c.stroke(); });
      c.beginPath(); c.arc(0, r * 0.2, r * 0.78 + (stroke ? 4 : 0), 0, TAU); c.fillStyle = stroke ? "#fbf8ef" : h.color; c.fill();
    }
    parts(true); parts(false);
    c.fillStyle = "#fbf8ef"; NY.draw.roundRect(c, -r * 0.7, r * 0.85, r * 1.4, r * 0.4, r * 0.15); c.fill(); c.strokeStyle = h.color; c.lineWidth = 3; c.stroke();
    if (h.side !== "P") { c.fillStyle = "#fbf8ef"; c.font = r * 0.95 + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(side === "L" ? "左" : "右", 0, r * 0.2); }
    if (push) {
      c.rotate(push.ang); c.fillStyle = "#e3ab34"; c.strokeStyle = "#fbf8ef"; c.lineWidth = 4;
      c.beginPath(); c.moveTo(r * 2.7, 0); c.lineTo(r * 1.95, -r * 0.55); c.lineTo(r * 1.95, -r * 0.22); c.lineTo(r * 1.35, -r * 0.22);
      c.lineTo(r * 1.35, r * 0.22); c.lineTo(r * 1.95, r * 0.22); c.lineTo(r * 1.95, r * 0.55); c.closePath(); c.stroke(); c.fill();
    }
    c.restore();
  }

  NY.run({
    title: "堆雪人",
    intro: "用手在雪球上<b>推一推、搓一搓</b>，让三团雪球滚大，再推到中间。雪人立起来以后，用手把<b>帽子</b>和<b>围巾</b>给它戴上。手套上写着左右手。多人时，每人负责和自己手套同色的那一团。",
    init: reset,
    prepare: reset,
    start: function (api) { reset(api); api.toast("滚雪球啦！"); },
    resize: function (api, ow, oh) {
      if (!ow || !oh) return;
      balls.forEach(function (b) { b.x *= api.W / ow; b.y *= api.H / oh; if (b.fx !== undefined) { b.fx *= api.W / ow; b.fy *= api.H / oh; } });
      items.forEach(function (it) { if (it.on) { var t = itemTarget(api, it); it.x = t.x; it.y = t.y; } });
      if (phase === "dress" || phase === "cheer") { var s = stack(api); balls.forEach(function (b) { b.x = s[b.n].x; b.y = s[b.n].y; }); }
    },
    drawHand: drawHand,
    update: update,
    draw: draw
  });
})();
