(function () {
  var $ = function (id) { return document.getElementById(id); };
  var FALL = 2.0, JUDGE_Y = 0.84, NOTE_H = 30;
  var chart, notes = [], mode = "play", running = false;
  var runId = 0, silentEl, playTimer, ctx, audioEl, t0perf, ctxStart, lead, hits, misses, curPose = "flat", poseUntil = 0;
  var notesEl = { left: $("notesL"), right: $("notesR") };

  function loadChart() {
    return fetch("chart.json").then(function (r) { return r.json(); })
      .catch(function () { return window.CHART_FALLBACK; }); // 本地 file:// 打开时 fetch 会失败
  }
  loadChart().then(function (c) { chart = c; $("progress").textContent = "0 / " + c.notes.length; });

  function now() { // 游戏时间（秒），开始前为负的 lead-in
    if (chart.audio.mode === "generated") return ctx.currentTime - ctxStart;
    return (performance.now() - t0perf) / 1000 - lead;
  }
  function mmss(s) { s = Math.max(0, Math.min(chart.duration, Math.floor(s))); return "0" + Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }

  function start(m) {
    if (!chart) return;
    mode = m; poseUntil = -1; hits = 0; misses = 0; lead = chart.leadin;
    notesEl.left.innerHTML = notesEl.right.innerHTML = "";
    notes = chart.notes.map(function (n) {
      var o = { t: n.time, side: n.side, action: n.action, cue: n.cue, done: false, got: {}, els: [] };
      (n.side === "both" ? ["left", "right"] : [n.side]).forEach(function (s) {
        var e = document.createElement("div");
        e.className = "note " + (n.side === "both" ? "B" : s === "left" ? "L" : "R");
        e.textContent = n.side === "both" ? "双脚" : (s === "left" ? "L" : "R");
        notesEl[s].appendChild(e); o.els.push(e);
      });
      return o;
    });
    $("overlay").classList.add("hidden");
    setPose("flat"); $("hint").textContent = "";
    var AC = window.AudioContext || window.webkitAudioContext;
    var a = chart.audio;
    unlockAudio();
    var id = ++runId;
    if (a.mode === "generated") {
      ctx = new AC();
      var c = ctx;
      // 手机浏览器的 AudioContext 起初是挂起状态，必须等 resume 成功后再排音乐、起时钟
      c.resume().then(function () {
        if (id !== runId) return;
        ctxStart = c.currentTime + 0.15 + lead;
        window.scheduleMinuet(c, ctxStart + (a.offset || 0), chart.beat_sec);
        running = true; requestAnimationFrame(frame);
      });
      return;
    }
    t0perf = performance.now();
    audioEl = new Audio(a.src);
    audioEl.play().then(function () { audioEl.pause(); }).catch(function () {}); // 在点击手势内先解锁
    playTimer = setTimeout(function () { audioEl.currentTime = 0; audioEl.play(); }, (lead + (a.offset || 0)) * 1000);
    running = true; requestAnimationFrame(frame);
  }

  // 手机：让网页声音走“媒体音量”通道，静音拨键/铃声模式下也能出声
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    if (!silentEl) {
      silentEl = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=");
      silentEl.loop = true;
    }
    silentEl.play().catch(function () {});
  }

  function setPose(p) {
    curPose = p; $("kid").setAttribute("class", "pose-" + p);
    $("hint").textContent = p === "left" ? "左脚勾起来！" : p === "right" ? "右脚勾起来！" : p === "both" ? "两只脚一起勾起！" : "";
  }
  function say(txt, cls) {
    var f = $("feedback"), y = $("lanes").clientHeight * JUDGE_Y - 50;
    f.style.top = y + "px"; f.textContent = txt; f.className = "show " + cls;
    void f.offsetWidth; setTimeout(function () { f.className = cls; }, 30);
  }
  var BOTH_GAP = 0.7;
  function partialT(n) { var a = n.got.left, b = n.got.right; if (a !== undefined && b === undefined) return a; if (b !== undefined && a === undefined) return b; return null; }
  function resolve(n, ok) {
    n.done = true;
    if (ok) hits++; else misses++;
    n.els.forEach(function (e) { e.classList.add(ok ? "hit" : "miss"); });
    say(ok ? "好" : "再来", ok ? "good" : "bad");
  }

  function press(side) {
    var lane = side === "left" ? $("laneL") : $("laneR");
    lane.classList.add("flash"); setTimeout(function () { lane.classList.remove("flash"); }, 90);
    (side === "left" ? $("btnL") : $("btnR")).classList.add("down");
    setTimeout(function () { (side === "left" ? $("btnL") : $("btnR")).classList.remove("down"); }, 90);
    if (!running || mode !== "play") return;
    var t = now(), w = chart.hit_window, best = null;
    // 双脚音符：第一只脚按下后，另一只脚在 0.7 秒内补上都算命中
    for (var k = 0; k < notes.length; k++) {
      var p = notes[k];
      if (!p.done && p.side === "both" && partialT(p) !== null && t - partialT(p) <= BOTH_GAP && p.got[side] === undefined) {
        p.got[side] = t; resolve(p, true); return;
      }
    }
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (n.done) continue;
      if (n.t - t > w) break;
      if (Math.abs(n.t - t) <= w) { best = n; break; }
    }
    if (!best) return;
    if (best.side === "both") {
      best.got[side] = t;
      if (best.got.left !== undefined && best.got.right !== undefined) resolve(best, true);
      else say("再按另一只脚", "mid");
    } else if (best.side === side) resolve(best, true);
    else say("再来", "bad"); // 按错边不扣分，还可以在判定窗口内改按另一只脚
  }

  function frame() {
    if (!running) return;
    var t = now(), H = $("lanes").clientHeight, jy = H * JUDGE_Y;
    $("judge").style.top = (jy - 3) + "px";
    var next = null, cueBeat = Math.floor(t / chart.beat_sec);
    notes.forEach(function (n) {
      var y = jy - NOTE_H / 2 - (n.t - t) / FALL * jy;
      var vis = y > -NOTE_H && y < H;
      n.els.forEach(function (e) {
        if (!n.done || !e.classList.contains("hit")) e.style.transform = "translateY(" + y + "px)";
        e.style.display = vis || n.done ? "" : "none";
      });
      if (!n.done) {
        if (mode === "demo" && t >= n.t) resolve(n, true);
        else if (t > n.t + chart.hit_window && !(partialT(n) !== null && t - partialT(n) <= BOTH_GAP)) resolve(n, false);
      }
      if (!next && n.t >= t - 0.3) next = n;
      if (t >= n.t && t < n.t + 0.4 && !(poseUntil === n.t)) { poseUntil = n.t; setPose(n.side); }
    });
    if (curPose !== "flat" && t >= poseUntil + 0.4) setPose("flat");
    if (next) $("action").textContent = next.action;
    $("cues").children.length && Array.prototype.forEach.call($("cues").children, function (s, i) {
      s.classList.toggle("on", t >= 0 && cueBeat % 3 === i && (t % chart.beat_sec) < chart.beat_sec * 0.6);
    });
    var passed = notes.filter(function (n) { return n.t <= t; }).length;
    $("progress").textContent = passed + " / " + notes.length;
    $("clock").textContent = mmss(t) + " / " + mmss(chart.duration);
    $("barfill").style.width = Math.max(0, Math.min(1, t / chart.duration)) * 100 + "%";
    if (t >= chart.duration + 0.3) return finish();
    requestAnimationFrame(frame);
  }

  function stopAll() {
    running = false; runId++; clearTimeout(playTimer);
    if (ctx) { ctx.close(); ctx = null; }
    if (audioEl) { audioEl.pause(); audioEl = null; }
  }
  function quit() {
    stopAll();
    $("action").textContent = "准备好了吗？"; $("clock").textContent = "00:00 / 01:00"; $("barfill").style.width = "0";
    $("progress").textContent = "0 / " + chart.notes.length; $("hint").textContent = ""; setPose("flat");
    $("endCard").classList.add("hidden"); $("startCard").classList.remove("hidden"); $("overlay").classList.remove("hidden");
  }
  // ---- 排行榜：保存在本机浏览器（localStorage），名字随机生成，不收集任何个人信息 ----
  var ADJ = ["圆圆的","软软的","胖胖的","闪闪的","甜甜的","笑眯眯的","蹦蹦跳的","暖暖的","毛茸茸的","小小的","亮晶晶的","乖乖的"];
  var ANI = ["小熊猫","小兔子","小企鹅","小海豚","小刺猬","小柴犬","小松鼠","小鸭子","小考拉","小奶牛","小狐狸","小仓鼠"];
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function newName() { return ADJ[Math.floor(Math.random() * ADJ.length)] + ANI[Math.floor(Math.random() * ANI.length)]; }
  function myName() { var n = store("minuet_name"); if (!n) { n = newName(); store("minuet_name", n); } return n; }
  function loadBoard() { try { return JSON.parse(store("minuet_board") || "[]"); } catch (e) { return []; } }
  function renderBoard(mine) {
    var list = loadBoard(), ol = $("board"); ol.innerHTML = "";
    if (!list.length) { ol.innerHTML = "<li class=\"empty\">还没有成绩</li>"; return; }
    list.slice(0, 5).forEach(function (r, i) {
      var li = document.createElement("li"); if (r.id === mine) li.className = "me";
      li.innerHTML = "<span>" + (i + 1) + ". " + r.name + "</span><span>" + r.hits + " 分</span>"; ol.appendChild(li);
    });
  }
  function showLeaderboard(record) {
    var name = myName();
    var list = loadBoard(), rec = null;
    if (record) {
      rec = { id: Date.now(), name: name, hits: hits, misses: misses };
      list.push(rec);
      list.sort(function (a, b) { return b.hits - a.hits || a.misses - b.misses || a.id - b.id; });
      store("minuet_board", JSON.stringify(list.slice(0, 20)));
    }
    $("me").innerHTML = "你是：" + name + " <button type=\"button\" id=\"rename\">换个名字</button>";
    $("rename").onclick = function () { store("minuet_name", newName()); showLeaderboard(false); };
    renderBoard(rec && rec.id);
    $("board").parentNode.querySelector("#me").style.display = "";
  }
  function finish() {
    stopAll();
    $("action").textContent = "完成啦！";
    $("startCard").classList.add("hidden"); $("endCard").classList.remove("hidden");
    $("overlay").classList.remove("hidden");
    showLeaderboard(mode === "play");
    $("board").style.display = $("me").style.display = mode === "play" ? "" : "none";
    if (mode === "demo") { $("endTitle").textContent = "演示完成"; $("endStats").textContent = "一共 " + notes.length + " 个动作，已经全部跟练啦！"; }
    else {
      $("endTitle").textContent = hits >= misses * 2 ? "太棒了！" : "完成啦！";
      $("endStats").innerHTML = "命中 <b style='color:#1fa35a'>" + hits + "</b>　错过 <b style='color:#e0443e'>" + misses + "</b>";
    }
  }

  $("startPlay").onclick = $("again").onclick = function () { start("play"); };
  $("startDemo").onclick = $("againDemo").onclick = function () { start("demo"); };
  function bind(id, side) {
    var b = $(id);
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); press(side); });
  }
  act("btnQuit", function () {
    stopAll();
    try { if (window.top !== window) { window.top.location.href = "/podcasts/"; return; } } catch (e) {}
    window.location.href = "../"; // 单独打开游戏页时：上一级就是 /podcasts/
  });
  function act(id, fn) { var b = $(id), last = 0; function h(e) { e.preventDefault(); var n = Date.now(); if (n - last < 400) return; last = n; fn(); } b.addEventListener("pointerup", h); b.addEventListener("click", h); }
  act("btnRestart", function () { stopAll(); start(mode); });
  ["laneL", "laneR"].forEach(function (id) {
    $(id).addEventListener("pointerdown", function (e) { e.preventDefault(); press(id === "laneL" ? "left" : "right"); });
  });
  bind("btnL", "left"); bind("btnR", "right");
  // 手柄（PS5 / 盖世小鸡等标准映射）：L1=按钮4 对应左脚，R1=按钮5 对应右脚；L2/R2(6,7)也可用
  var padPrev = {};
  function pollPads() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var cur = { left: false, right: false };
    for (var i = 0; i < pads.length; i++) {
      var g = pads[i]; if (!g) continue;
      var b = g.buttons;
      if (b[4] && b[4].pressed || b[6] && b[6].pressed) cur.left = true;
      if (b[5] && b[5].pressed || b[7] && b[7].pressed) cur.right = true;
    }
    ["left", "right"].forEach(function (s) {
      if (cur[s] && !padPrev[s]) {
        if (!running && !$("overlay").classList.contains("hidden")) start("play"); // 开始/结束界面按肩键即开始
        else press(s);
      }
      padPrev[s] = cur[s];
    });
    requestAnimationFrame(pollPads);
  }
  window.addEventListener("gamepadconnected", function () { $("pad-status").textContent = "🎮 手柄已连接：按 L1 / R1 开始"; });
  window.addEventListener("gamepaddisconnected", function () { $("pad-status").textContent = ""; });
  requestAnimationFrame(pollPads);

  document.addEventListener("keydown", function (e) {
    if (e.repeat) return;
    var k = e.key.toLowerCase();
    if (k === "l") press("left"); else if (k === "r") press("right");
  });
})();

