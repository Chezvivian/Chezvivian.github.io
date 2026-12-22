// 降临节日历：12 月 1 日到 24 日，一天一个小惊喜。手停在小门上打开
(function () {
  "use strict";
  var NY = window.NY, TAU = NY.TAU, X = window.XM, D = NY.draw;
  var KEY = "xmas-advent-v1";
  var DAYS = [
    ["bell", "铃声响起，好事来敲门"], ["sock", "袜子挂好，愿望装满"], ["gift", "你就是最好的礼物"], ["snowman", "雪人向你问好啦"], ["cane", "今天也要甜甜的"], ["candle", "一盏小灯，温暖全家"],
    ["ginger", "刚出炉的姜饼，分你一半"], ["deer", "小鹿带来好消息"], ["mitten", "戴上手套，手心暖暖"], ["cocoa", "一杯热可可，慢慢喝"], ["snowflake", "每一片雪花都不一样，你也是"], ["penguin", "抱一抱，就不冷啦"],
    ["holly", "冬青常绿，平安常在"], ["bear", "小熊说：早点睡哦"], ["drum", "咚咚咚，快乐来啦"], ["heart", "记得说一声：我爱你"], ["moon", "月亮守着你做个好梦"], ["bow", "给今天系个蝴蝶结"],
    ["angel", "小天使悄悄陪着你"], ["house", "有家人的地方最暖"], ["star", "抬头看，星星在眨眼"], ["tree", "圣诞树等你来装扮"], ["santa", "圣诞老人出发啦"], ["apple", "平平安安，圣诞快乐"]
  ];
  var opened = [], hover = {}, pop = null, popT = 0, openedNow = 0, keep = null, wrapBtn;

  function load() { try { var o = JSON.parse(localStorage.getItem(KEY)); return o && o.days || []; } catch (e) { return []; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ year: new Date().getFullYear(), days: opened, ornaments: opened.map(function (d) { return DAYS[d - 1][0]; }) })); } catch (e) { /* 忽略 */ }
  }
  // 12 月里只能开到今天；过了节或平时拿出来玩，全部能开
  function maxDay() { var d = new Date(); return d.getMonth() === 11 ? Math.min(24, d.getDate()) : 24; }
  function cell(n) { var i = n - 1; return { x: 56 + (i % 6) * 148, y: 106 + Math.floor(i / 6) * 144, w: 140, h: 136 }; }
  // 打乱日期在墙上的位置，像真的日历
  var ORDER = [6, 17, 2, 23, 11, 8, 14, 1, 20, 4, 24, 13, 9, 22, 3, 16, 7, 19, 12, 5, 18, 10, 21, 15];
  function doorAt(day) { return cell(ORDER.indexOf(day) + 1); }

  function reset() { opened = load(); hover = {}; pop = null; openedNow = 0; }
  NY.calendarState = function () { return { opened: opened.slice(), max: maxDay(), popup: !!pop, doors: ORDER.map(function (d) { var r = doorAt(d), b = X.box(NY.api); return { day: d, x: b.x + (r.x + r.w / 2) * b.s, y: b.y + (r.y + r.h / 2) * b.s }; }) }; };

  function open(day) {
    var api = NY.api, r = doorAt(day), b = X.box(api);
    if (day > maxDay()) { api.toast("12 月 " + day + " 日再来开吧"); hover = {}; return; }
    if (opened.indexOf(day) < 0) { opened.push(day); openedNow++; save(); NY.audio.success(); api.confetti(b.x + (r.x + 70) * b.s, b.y + (r.y + 70) * b.s, 50); }
    else NY.audio.pick();
    pop = day; popT = 0; hover = {};
  }
  function wrapUp() {
    if (NY.api.state !== "playing") return;
    pop = null;
    keep.add("圣诞日历", function (c) { X.room(c, 1); wall(c, 0, false); X.sign(c, "开了 " + opened.length + " 个惊喜"); });
    NY.api.finish("今天的惊喜收好啦", "一共打开了 " + opened.length + " 个。开过的小礼物，可以到“装扮圣诞树”里挂起来。");
  }

  function update(dt, api) {
    wrapBtn.hidden = !(api.state === "playing" && opened.length > 0 && !pop);
    if (api.state !== "playing") return;
    api.hud("已经打开 " + opened.length + " / 24");
    if (pop) {
      popT += dt;
      var tapped = api.taps.length > 0 && popT > 0.4;
      if (popT > 4.2 || tapped) {
        pop = null; hover = {};
        var all = true; for (var d = 1; d <= maxDay(); d++) if (opened.indexOf(d) < 0) all = false;
        if (all && openedNow > 0) wrapUp();
      }
      return;
    }
    var seen = {};
    api.hands.forEach(function (h) {
      var p = X.toStage(api, h), hit = 0, d;
      for (d = 1; d <= 24; d++) { var r = doorAt(d); if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) hit = d; }
      seen[h.key] = true;
      var st = hover[h.key] || (hover[h.key] = { day: 0, t: 0 });
      if (st.day !== hit) { st.day = hit; st.t = 0; }
      else if (hit && opened.indexOf(hit) < 0 && api.mode === "camera") st.t += dt;
      if (st.t >= 0.8 && !pop) open(hit);
    });
    Object.keys(hover).forEach(function (k) { if (!seen[k]) delete hover[k]; });
    // 鼠标 / 手指：点一下就开
    api.taps.forEach(function (q) {
      var p = X.toStage(api, q);
      for (var d = 1; d <= 24; d++) { var r = doorAt(d); if (!pop && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) open(d); }
    });
  }

  function wall(c, t, live) {
    X.text(c, "圣 诞 倒 数 日 历", 500, 74, 38, "#fff6e4", "#8a2c29");
    for (var d = 1; d <= 24; d++) {
      var r = doorAt(d), isOpen = opened.indexOf(d) >= 0, locked = d > maxDay();
      var colors = ["#b8413c", "#2f6e52", "#c98a2c", "#3b6fa0"], col = colors[(d * 3) % 4];
      c.save(); c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = 8; c.shadowOffsetY = 4;
      c.fillStyle = isOpen ? "#fff4df" : locked ? "#66718c" : col; D.roundRect(c, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 20); c.fill(); c.restore();
      c.strokeStyle = isOpen ? col : "#ffe7a8"; c.lineWidth = 4; D.roundRect(c, r.x + 12, r.y + 12, r.w - 24, r.h - 24, 14); c.stroke();
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (isOpen) { X.orn(c, DAYS[d - 1][0], cx, cy + 6, 82 + (live ? Math.sin(t * 2 + d) * 3 : 0)); X.text(c, String(d), r.x + 30, r.y + 30, 22, col); }
      else {
        X.text(c, String(d), cx, cy - 6, 52, "#fff8ea");
        if (locked) X.text(c, "等一等", cx, cy + 40, 22, "#e6ebf5");
        else { X.circle(c, r.x + r.w - 30, cy + 26, 7, "#ffe7a8"); if (d === maxDay() && live) { c.strokeStyle = "rgba(255,231,168," + (0.6 + 0.4 * Math.sin(t * 5)) + ")"; c.lineWidth = 7; D.roundRect(c, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 22); c.stroke(); } }
      }
    }
  }

  function draw(c, api) {
    var t = api.clock; X.enter(c, api);
    if (api.mode === "pointer" || api.state === "start" || api.state === "loading" || api.state === "done") X.room(c, t, 1200);
    wall(c, t, true);
    if (api.state === "playing" && !pop) Object.keys(hover).forEach(function (k) {
      var st = hover[k]; if (st.t > 0.05) { var r = doorAt(st.day); X.ring(c, r.x + r.w / 2, r.y + r.h / 2, 58, st.t / 0.8, "#ffd23f"); }
    });
    if (pop) {
      var e = Math.min(1, popT / 0.45), s = 1 - Math.pow(1 - e, 4);
      c.fillStyle = "rgba(10,16,36," + 0.6 * s + ")"; c.fillRect(-1200, -1200, 3400, 3150);
      c.save(); c.translate(500, 400); c.scale(0.4 + 0.6 * s, 0.4 + 0.6 * s);
      c.fillStyle = "#fffaf1"; D.roundRect(c, -290, -260, 580, 520, 46); c.fill(); c.strokeStyle = "#d9a441"; c.lineWidth = 7; D.roundRect(c, -270, -240, 540, 480, 34); c.stroke();
      X.text(c, "12 月 " + pop + " 日", 0, -190, 36, "#2f6e52");
      for (var i = 0; i < 10; i++) { var a = i / 10 * TAU + t * 0.3; X.star(c, Math.cos(a) * 165, -25 + Math.sin(a) * 135, 11 + Math.sin(t * 4 + i) * 3, "#ffd77a"); }
      X.orn(c, DAYS[pop - 1][0], 0, -25, 210 + Math.sin(t * 3) * 8);
      var msg = DAYS[pop - 1][1];
      X.text(c, msg, 0, 160, Math.min(42, 520 / msg.length), "#8a2c29");
      X.text(c, "收到一个" + X.NAMES[DAYS[pop - 1][0]], 0, 213, 26, "#5d5b6e");
      c.restore();
    }
    X.snowfall(c, t, 1000, 750, 24);
    c.restore();
  }

  NY.run({
    title: "降临节日历",
    intro: "墙上有 24 扇小门，<b>一天开一个惊喜</b>。手停在小门上就打开，用鼠标时点一下。开到的小礼物，还能挂到圣诞树上。",
    againLabel: "再看看日历",
    init: function (api) {
      keep = X.keepsake(api, "圣诞日历");
      wrapBtn = document.createElement("button"); wrapBtn.type = "button"; wrapBtn.className = "btn main"; wrapBtn.textContent = "收好惊喜"; wrapBtn.hidden = true;
      wrapBtn.setAttribute("data-dwell", ""); wrapBtn.style.cssText = "position:absolute;right:14px;bottom:14px;z-index:2";
      wrapBtn.addEventListener("click", wrapUp); api.stage.appendChild(wrapBtn);
      reset();
    },
    prepare: reset,
    start: reset,
    drawHand: X.cursor,
    update: update,
    draw: draw
  });
})();
