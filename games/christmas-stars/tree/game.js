// 装扮圣诞树：拿装饰挂上树、拿彩灯绕一绕，最后把星星放到树顶
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, X = window.XM, D = NY.draw;
  var LEFT = ["ball_red", "ball_gold", "ball_blue", "ball_pink", "bell"], RIGHT = ["cane", "ginger", "sock", "bow", "lights"];
  var LIGHT = ["#ff6f61", "#ffd23f", "#5fb8ff", "#7ddc8a", "#ffa6d1"];
  var TOP = { x: 500, y: 128 };
  var hung = [], lights = [], star = false, lit = 0, keep = null, rewards = [], nag = 0, litT = 0;

  // 降临节日历里打开过的小礼物，也能拿来挂
  function fromCalendar() {
    try { var o = JSON.parse(localStorage.getItem("xmas-advent-v1")); return (o.ornaments || []).slice(-6); } catch (e) { return []; }
  }
  function sources() {
    var list = [];
    function add(kind, x, y, size) { list.push({ id: kind, x: x, y: y, r: 56, kind: kind, size: size || 80, make: function () { return { kind: kind, paint: kind === "lights", size: size || (kind === "topstar" ? 110 : 80) }; } }); }
    LEFT.forEach(function (k, i) { add(k, 78, 175 + i * 112); });
    RIGHT.forEach(function (k, i) { add(k, 922, 175 + i * 112); });
    add("topstar", 790, 130, 110);
    rewards.forEach(function (k, i) { add(k, 215 + (i < 3 ? i : i + 2.3) * 108, 700, 80); });
    return list;
  }
  function inTree(x, y) { return y > 120 && y < 615 && Math.abs(x - 500) < (y - 90) * 0.47 + 14; }
  function canDrop(item, x, y) { return item.kind === "topstar" ? Math.hypot(x - TOP.x, y - TOP.y) < 80 : inTree(x, y); }
  function drop(item, x, y) {
    var api = NY.api, b = X.box(api), sx = b.x + x * b.s, sy = b.y + y * b.s;
    if (item.kind === "topstar") {
      if (hung.length + lights.length / 6 < 3) { if (nag <= 0) { api.toast("先多挂几样，再放星星"); nag = 2.5; } return; }
      star = true; NY.audio.success(); NY.audio.gong(); api.toast("亮灯啦！"); api.confetti(b.x + TOP.x * b.s, b.y + TOP.y * b.s, 80);
      return;
    }
    hung.push({ kind: item.kind, x: x, y: y, ph: Math.random() * TAU });
    if (hung.length > 80) hung.shift();
    NY.audio.place(); api.burst(sx, sy, "#ffe9a3", 14, 0.7);
  }
  // 彩灯：拿着在树上划过，每走一段留下一颗
  function paint(item, a, z) {
    if (!inTree(z.x, z.y)) return;
    var last = lights[lights.length - 1];
    if (!last || Math.hypot(z.x - last.x, z.y - last.y) > 34) {
      lights.push({ x: z.x, y: z.y, c: LIGHT[lights.length % LIGHT.length] });
      if (lights.length > 220) lights.shift();
      if (lights.length % 3 === 0) NY.audio.catchIt();
    }
  }
  var carrier = X.carrier({ sources: sources, canDrop: canDrop, drop: drop, paint: paint, picked: function (it) { NY.audio.pick(); NY.api.toast(X.NAMES[it.kind]); } });

  function tree(c, t) {
    c.fillStyle = "#8a5a33"; D.roundRect(c, 470, 590, 60, 70, 8); c.fill();
    c.fillStyle = "#b8413c"; c.beginPath(); c.moveTo(420, 640); c.lineTo(580, 640); c.lineTo(560, 690); c.lineTo(440, 690); c.closePath(); c.fill();
    c.fillStyle = "#e8c56a"; c.fillRect(416, 636, 168, 14);
    [[320, 620, 250], [225, 480, 195], [125, 340, 140]].forEach(function (L) {
      var top = L[0], base = L[1], half = L[2];
      var g = c.createLinearGradient(500 - half, top, 500 + half, base);
      g.addColorStop(0, "#3fa878"); g.addColorStop(1, "#1f6a4a");
      c.fillStyle = g; c.strokeStyle = "#17533b"; c.lineWidth = 5; c.lineJoin = "round";
      c.beginPath(); c.moveTo(500, top); c.lineTo(500 + half, base);
      for (var i = 1; i <= 6; i++) { var x = 500 + half - i * half / 3; c.quadraticCurveTo(x + half / 6, base - 32, x, base); }
      c.closePath(); c.fill(); c.stroke();
    });
  }
  function scene(c, t, bright, pad) {
    if (bright > 0) { c.fillStyle = "rgba(6,10,30," + 0.55 * bright + ")"; c.fillRect(-pad, -pad, 1000 + pad * 2, 750 + pad * 2); }
    if (bright > 0) { var halo = c.createRadialGradient(500, 380, 40, 500, 380, 420); halo.addColorStop(0, "rgba(255,214,130," + 0.45 * bright + ")"); halo.addColorStop(1, "rgba(255,214,130,0)"); c.fillStyle = halo; c.fillRect(0, 0, 1000, 750); }
    tree(c, t);
    lights.forEach(function (l, i) {
      var on = bright > 0 ? 0.6 + 0.4 * Math.sin(t * 5 + i * 1.7) : 0.45;
      c.globalAlpha = on * 0.45; X.circle(c, l.x, l.y, bright > 0 ? 22 : 15, l.c); c.globalAlpha = 1;
      X.circle(c, l.x, l.y, 7, l.c); X.circle(c, l.x - 2, l.y - 2, 2.5, "#fff");
    });
    hung.forEach(function (h) {
      c.save(); c.translate(h.x, h.y); c.rotate(Math.sin(t * 1.6 + h.ph) * 0.07); X.orn(c, h.kind, 0, 0, 62); c.restore();
    });
    if (star) {
      var gl = c.createRadialGradient(TOP.x, TOP.y, 10, TOP.x, TOP.y, 150); gl.addColorStop(0, "rgba(255,232,140,.9)"); gl.addColorStop(1, "rgba(255,232,140,0)");
      c.fillStyle = gl; c.fillRect(TOP.x - 150, TOP.y - 150, 300, 300);
      X.orn(c, "topstar", TOP.x, TOP.y, 112 + Math.sin(t * 3) * 6);
    }
    X.orn(c, "gift", 370, 650, 90); X.orn(c, "gift", 640, 658, 74);
  }
  function reset() { hung = []; lights = []; star = false; lit = 0; litT = 0; rewards = fromCalendar(); carrier.reset(); }

  function update(dt, api) {
    nag -= dt;
    lit += ((star ? 1 : 0) - lit) * Math.min(1, dt * 2);
    if (api.state !== "playing") return;
    if (!star) { carrier.update(dt, api); api.hud("挂了 " + hung.length + " 个 · 彩灯 " + lights.length + " 颗"); return; }
    carrier.reset(); api.hud("");
    if ((litT += dt) > 3.5) {
      lit = 1;
      keep.add("我们的圣诞树", function (c) { X.room(c, 1.2); scene(c, 1.2, 1, 0); X.sign(c, "我们的圣诞树"); });
      api.finish("圣诞树亮啦", "挂了 " + hung.length + " 个装饰、" + lights.length + " 颗彩灯。图片可以下载保存。");
    }
  }

  function draw(c, api) {
    var t = api.clock, b = X.enter(c, api), pad = 1200;
    if (api.mode === "pointer" || api.state === "start" || api.state === "loading" || api.state === "done") X.room(c, t, pad);
    scene(c, t, lit, pad);
    if (!star) {
      sources().forEach(function (s) {
        c.fillStyle = "rgba(255,250,241,.92)"; c.beginPath(); c.arc(s.x, s.y, 50, 0, TAU); c.fill();
        c.strokeStyle = s.kind === "topstar" ? "#d9a441" : "#2f6e52"; c.lineWidth = 4; c.stroke();
        X.orn(c, s.kind, s.x, s.y, s.kind === "topstar" ? 82 : 66);
      });
      if (api.state === "playing" && hung.length >= 3) { c.setLineDash([10, 8]); c.lineWidth = 4; c.strokeStyle = "#ffd23f"; c.beginPath(); c.arc(TOP.x, TOP.y, 46, 0, TAU); c.stroke(); c.setLineDash([]); X.text(c, "星星放这里", TOP.x, TOP.y - 66, 24, "#fff", "#1c2b4d"); }
    }
    carrier.draw(c);
    X.snowfall(c, t, 1000, 750, 26);
    c.restore();
  }

  NY.run({
    title: "装扮圣诞树",
    intro: "手<b>停在装饰上</b>拿起来，带到树上<b>停一下</b>就挂好了。拿起<b>彩灯</b>在树上划一划。最后把<b>星星</b>放到树顶，全树亮灯。触屏上按住拖过去，或者先点装饰、再点树上。",
    againLabel: "再装扮一棵",
    init: function (api) { keep = X.keepsake(api, "圣诞树"); reset(); },
    prepare: reset,
    start: function (api) { reset(); api.toast("装扮圣诞树啦"); },
    drawHand: X.cursor,
    update: update,
    draw: draw
  });
})();
