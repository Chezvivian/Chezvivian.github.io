// 所有游戏共用的外壳：开始页、摄像头、鼠标/触摸备用、顶栏、特效、主循环
(function () {
  "use strict";
  var NY = window.NY = window.NY || {};
  var TAU = Math.PI * 2;
  NY.TAU = TAU;
  NY.PLAYERS = [
    { name: "红圈", color: "#b4412f" },
    { name: "青圈", color: "#23727c" },
    { name: "金圈", color: "#b98712" }
  ];
  NY.BRUSH = '"NYBrush","STKaiti","Kaiti SC","KaiTi",serif';

  // ---------- 画图小工具 ----------
  NY.draw = {
    // 金元宝，s 为总宽度
    yuanbao: function (c, x, y, s, rot) {
      var w = s / 2;
      c.save(); c.translate(x, y); c.rotate(rot || 0);
      var g = c.createLinearGradient(0, -w * 0.7, 0, w * 0.7);
      g.addColorStop(0, "#ffe9a3"); g.addColorStop(0.45, "#e8b83d"); g.addColorStop(1, "#a9731a");
      c.fillStyle = g; c.strokeStyle = "#7d5311"; c.lineWidth = Math.max(1.5, s * 0.025); c.lineJoin = "round";
      c.beginPath();
      c.moveTo(-w, -w * 0.36);
      c.bezierCurveTo(-w * 0.92, w * 0.3, -w * 0.62, w * 0.62, 0, w * 0.62);
      c.bezierCurveTo(w * 0.62, w * 0.62, w * 0.92, w * 0.3, w, -w * 0.36);
      c.bezierCurveTo(w * 0.62, -w * 0.02, w * 0.4, -w * 0.06, w * 0.36, -w * 0.08);
      c.bezierCurveTo(w * 0.2, w * 0.12, -w * 0.2, w * 0.12, -w * 0.36, -w * 0.08);
      c.bezierCurveTo(-w * 0.4, -w * 0.06, -w * 0.62, -w * 0.02, -w, -w * 0.36);
      c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(0, -w * 0.12, w * 0.36, w * 0.3, 0, Math.PI, TAU); c.quadraticCurveTo(0, w * 0.14, -w * 0.36, -w * 0.12);
      c.fillStyle = "#f7d566"; c.fill(); c.stroke();
      c.strokeStyle = "rgba(255,250,220,.9)"; c.lineWidth = Math.max(2, s * 0.035); c.lineCap = "round";
      c.beginPath(); c.moveTo(-w * 0.62, w * 0.18); c.quadraticCurveTo(-w * 0.45, w * 0.4, -w * 0.2, w * 0.44); c.stroke();
      c.restore();
    },
    // 菱形红纸字（福/春）
    fu: function (c, x, y, s, ch) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillStyle = "#a9402e"; c.fillRect(-s / 2, -s / 2, s, s);
      c.strokeStyle = "#e8c56a"; c.lineWidth = Math.max(1, s * 0.04); c.strokeRect(-s * 0.41, -s * 0.41, s * 0.82, s * 0.82);
      c.rotate(-Math.PI / 4);
      c.fillStyle = "#fbe7ae"; c.font = (s * 0.78) + "px " + NY.BRUSH; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(ch || "福", 0, s * 0.04);
      c.restore();
    },
    lantern: function (c, x, y, s, sway) {
      c.save(); c.translate(x, 0); c.rotate(sway || 0);
      c.strokeStyle = "#6f4a2f"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y - s * 0.5); c.stroke();
      c.translate(0, y);
      var g = c.createRadialGradient(-s * 0.15, -s * 0.12, s * 0.05, 0, 0, s * 0.62);
      g.addColorStop(0, "#f1b169"); g.addColorStop(1, "#a63d2b");
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, s * 0.58, s * 0.45, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(232,197,106,.8)"; c.lineWidth = 1.5;
      [0.18, 0.4].forEach(function (k) { c.beginPath(); c.ellipse(0, 0, s * k, s * 0.45, 0, 0, TAU); c.stroke(); });
      c.fillStyle = "#b58a35";
      c.fillRect(-s * 0.24, -s * 0.52, s * 0.48, s * 0.11); c.fillRect(-s * 0.24, s * 0.41, s * 0.48, s * 0.11);
      c.strokeStyle = "#b58a35";
      for (var i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * s * 0.04, s * 0.52); c.lineTo(i * s * 0.05, s * 0.86); c.stroke(); }
      c.restore();
    },
    roundRect: function (c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }
  };

  var SCENERY = '<svg id="scenery" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<path fill="#8d9a8c" opacity=".22" d="M0 290C90 260 150 150 230 170S330 280 420 250 540 90 630 130 730 280 850 240 990 120 1070 160 1160 250 1200 230V400H0Z"/>' +
    '<path fill="#55665f" opacity=".2" d="M0 340C120 330 170 250 270 275S420 360 540 320 700 240 800 290 960 360 1060 310 1160 300 1200 315V400H0Z"/>' +
    '<g stroke="#4a2f1d" opacity=".55" fill="none" stroke-linecap="round"><path stroke-width="7" d="M1200 360C1140 330 1110 300 1090 250"/><path stroke-width="3" d="M1110 290C1080 285 1060 265 1050 240M1125 312C1140 290 1150 270 1148 245"/></g>' +
    '<g fill="#b4513f" opacity=".75"><circle cx="1090" cy="248" r="9"/><circle cx="1050" cy="238" r="7"/><circle cx="1148" cy="244" r="8"/><circle cx="1066" cy="262" r="5"/><circle cx="1122" cy="292" r="6"/></g></svg>';

  var SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 9h4l5-4v14l-5-4H4z"/><path class="wave" d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12"/><path class="cross" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>';

  NY.run = function (game) {
    var cfg = NY.config || {}, back = cfg.backLabel || "返回新年小游戏";
    document.body.className = "play";
    var stage = document.createElement("div");
    stage.id = "stage";
    stage.innerHTML = (cfg.scenery !== undefined ? cfg.scenery : SCENERY) +
      '<video id="video" playsinline muted></video><div id="wash"></div><canvas id="canvas"></canvas>' +
      '<div id="top"><a class="chip" id="back" href="../">← ' + back + '</a><div class="chip" id="hud" hidden></div>' +
      '<button class="chip" id="muteBtn" type="button" aria-label="声音开关" style="margin-left:auto">' + SPEAKER + '</button></div>' +
      '<div id="banner" hidden></div><div id="toast" role="status"></div>' +
      '<button class="chip" id="skip" type="button" hidden>摄像头不方便？用鼠标或手指玩</button>' +
      '<section class="panel" id="startPanel"><h1>' + game.title + "</h1><p>" + game.intro + "</p>" +
      '<div class="row"><button class="btn main" id="startBtn" type="button">开始</button>' +
      '<button class="btn" id="mouseBtn" type="button">用鼠标或手指玩</button></div>' +
      '<p class="small">最多 3 个人一起玩，请退后一点、别互相挡住。一个人也能玩。<br>画面只在本机处理，不会上传。</p></section>' +
      '<section class="panel" id="msgPanel" hidden><h2 id="msgTitle"></h2><p id="msgText"></p><div class="row">' +
      '<button class="btn main" id="altBtn" type="button">用鼠标或手指玩</button>' +
      '<button class="btn" id="retryBtn" type="button">再试一次摄像头</button></div></section>' +
      '<section class="panel sheet' + (game.endTop ? " top" : "") + '" id="endPanel" hidden><h2 id="endTitle"></h2><p id="endText"></p><div id="endFortune"></div><div class="row">' +
      '<button class="btn main" id="againBtn" type="button" data-dwell>' + (game.againLabel || "再玩一次") + "</button>" +
      '<a class="btn" href="../">' + back + '</a></div></section>';
    document.body.appendChild(stage);

    var $ = function (id) { return document.getElementById(id); };
    var canvas = $("canvas"), ctx = canvas.getContext("2d"), video = $("video");
    var state = "start", mode = "camera", stream = null, session = 0;
    var readyTime = 0, countdown = 0, lastCount = 0, finishedAt = 0;
    var tracked = {}, pointers = {}, taps = [], particles = [], floaters = [], dwell = new Map();

    var api = {
      W: 0, H: 0, U: 0, ctx: ctx, time: 0, clock: 0,
      hands: [], heads: [], taps: [], people: 0, playerIds: [],
      get mode() { return mode; },
      get state() { return state; },
      stage: stage,
      playerActive: function (id) { return api.playerIds.indexOf(id) >= 0; },
      color: function (id) { return NY.PLAYERS[id % 3].color; },
      hud: function (text) { var h = $("hud"); if (h.textContent !== text) h.textContent = text; h.hidden = !text; },
      toast: function (text) { var t = $("toast"); t.textContent = text; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show"); },
      // bonus：0~5，表现好多给一点福气
      finish: function (title, text, bonus) {
        if (state !== "playing") return;
        state = "done"; finishedAt = api.clock;
        $("endTitle").textContent = title; $("endText").textContent = text;
        var gained = 10 + Math.max(0, Math.min(5, Math.round(bonus || 0)));
        if (cfg.fortune !== false) { NY.fortune.add(gained); $("endFortune").innerHTML = NY.fortune.meter(gained); }
        showPanel("endPanel");
        api.hud("");
        NY.audio.music(false);
      },
      burst: function (x, y, color, n, power) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, v = (0.08 + Math.random() * 0.34) * api.U * (power || 1);
          particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: api.U * 0.35, t: 0, max: 0.5 + Math.random() * 0.5, s: 3 + Math.random() * 5, color: color, paper: false });
        }
      },
      // 彩带与小纸花
      confetti: function (x, y, n) {
        var cs = ["#b4412f", "#d9a62e", "#2f7f86", "#d98b84", "#6d8c5a"];
        for (var i = 0; i < n && particles.length < 500; i++) {
          particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * api.U * 0.8, vy: -(0.15 + Math.random() * 0.6) * api.U, g: api.U * 0.5, t: 0, max: 1.6 + Math.random(), s: 6 + Math.random() * 9, color: cs[i % cs.length], paper: true, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, ribbon: Math.random() < 0.3 });
        }
      },
      floatText: function (x, y, text, color) { floaters.push({ x: x, y: y, text: text, color: color, t: 0 }); }
    };
    NY.api = api;

    function showPanel(id) {
      ["startPanel", "msgPanel", "endPanel"].forEach(function (p) { $(p).hidden = p !== id; });
      dwell.clear();
    }
    function banner(text) { var b = $("banner"); b.hidden = !text; if (text && b.textContent !== text) b.textContent = text; }

    function resize() {
      var ow = api.W, oh = api.H, dpr = Math.min(window.devicePixelRatio || 1, 2);
      api.W = window.innerWidth; api.H = window.innerHeight; api.U = Math.min(api.W, api.H);
      canvas.width = Math.round(api.W * dpr); canvas.height = Math.round(api.H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (game.resize) game.resize(api, ow, oh);
    }

    // ---------- 摄像头 ----------
    function stopCamera() {
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null; video.srcObject = null; video.classList.remove("on");
    }
    function showError(title, text) {
      stopCamera(); state = "start"; banner(""); $("skip").hidden = true; NY.audio.music(false);
      $("msgTitle").textContent = title; $("msgText").textContent = text;
      showPanel("msgPanel");
    }
    async function startCamera() {
      NY.audio.unlock();
      var my = ++session;
      mode = "camera"; state = "loading"; showPanel(null); banner("正在打开摄像头…"); $("skip").hidden = false;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return showError("这里用不了摄像头", "请用 https 开头的网址打开。现在可以先用鼠标或手指玩。");
      }
      var got;
      try {
        got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 540 } }, audio: false });
      } catch (e) {
        if (my !== session) return;
        var denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
        return showError(denied ? "摄像头没有被允许" : "摄像头打不开",
          denied ? "请在浏览器地址栏里允许使用摄像头，再点“再试一次”。也可以先用鼠标或手指玩。"
                 : "请检查摄像头是否连好、有没有被别的程序占用。也可以用鼠标或手指玩。");
      }
      if (my !== session) { got.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = got; video.srcObject = stream;
      try { await video.play(); } catch (e) { /* 静音视频一般可自动播放 */ }
      if (my !== session) return;
      video.classList.add("on");
      banner("正在准备识别，第一次要稍等一下…");
      try {
        await Promise.race([NY.pose.load(), new Promise(function (_, no) { setTimeout(function () { no(new Error("timeout")); }, 45000); })]);
      } catch (e) {
        console.error(e);
        if (my !== session) return;
        return showError("识别模型没加载出来", "可能是网络不太好。可以先用鼠标或手指玩，或者稍后再试。");
      }
      if (my !== session) return;
      NY.pose.reset(); tracked = {};
      state = "waiting"; readyTime = 0;
    }

    function startPointer() {
      NY.audio.unlock();
      session++; stopCamera();
      mode = "pointer"; tracked = {}; pointers = {};
      $("skip").hidden = true;
      begin();
    }

    function begin() {
      particles = []; floaters = []; api.time = 0;
      showPanel(null); banner(""); $("skip").hidden = true;
      state = "playing";
      NY.audio.music(game.music !== false);
      if (game.start) game.start(api);
    }
    function ready() { state = "waiting"; readyTime = 0; showPanel(null); api.hud(""); if (game.prepare) game.prepare(api); }

    // ---------- 输入 ----------
    function mapVideo(p) {
      var vw = video.videoWidth || 960, vh = video.videoHeight || 540, s = Math.max(api.W / vw, api.H / vh);
      return { x: (1 - p.x) * vw * s - (vw * s - api.W) / 2, y: p.y * vh * s - (vh * s - api.H) / 2 };
    }
    function follow(key, x, y, dt, snap) {
      var h = tracked[key];
      if (!h) h = tracked[key] = { key: key, x: x, y: y, px: x, py: y, vx: 0, vy: 0, speed: 0 };
      var k = snap ? 1 : 1 - Math.exp(-dt * 22);
      h.px = h.x; h.py = h.y;
      h.x += (x - h.x) * k; h.y += (y - h.y) * k;
      var s = 1 - Math.exp(-dt * 14);
      h.vx += ((h.x - h.px) / Math.max(dt, 0.001) - h.vx) * s;
      h.vy += ((h.y - h.py) / Math.max(dt, 0.001) - h.vy) * s;
      h.speed = Math.hypot(h.vx, h.vy);
      h.live = true;
      return h;
    }
    function readInput(dt) {
      var hands = [], heads = [], ids = [], r = api.U * 0.05;
      Object.keys(tracked).forEach(function (k) { tracked[k].live = false; });
      if (mode === "camera") {
        if (state !== "start" && state !== "loading") {
          NY.pose.detect(video).forEach(function (p) {
            ids.push(p.id);
            var sw = p.sw * (video.videoWidth || 960) * Math.max(api.W / (video.videoWidth || 960), api.H / (video.videoHeight || 540));
            ["L", "R", "head"].forEach(function (k) {
              if (!p.parts[k]) return;
              var m = mapVideo(p.parts[k]), h = follow(p.id + k, m.x, m.y, dt);
              h.player = p.id; h.color = api.color(p.id); h.side = k; h.sw = sw;
              if (k === "head") { h.r = Math.max(r * 1.2, Math.min(sw * 0.38, api.U * 0.11)); heads.push(h); }
              else { h.r = r; hands.push(h); }
            });
          });
        }
      } else ids.push(0);
      // 鼠标和手指（摄像头模式下用手指点屏幕也算数）
      Object.keys(pointers).forEach(function (id) {
        var p = pointers[id], down = !!(p.down || p.pressed), h = follow("p" + id, p.x, p.y, dt, true);
        p.pressed = false;
        h.player = 0; h.color = api.color(0); h.side = "P"; h.r = r; h.sw = api.U * 0.2; h.down = down;
        hands.push(h);
        if (p.gone && !down) delete pointers[id];
      });
      Object.keys(tracked).forEach(function (k) { if (!tracked[k].live) delete tracked[k]; });
      api.hands = hands; api.heads = heads; api.playerIds = ids; api.people = ids.length;
    }

    function setPointer(e, down) {
      if (mode !== "pointer" && e.pointerType === "mouse") return;
      var box = canvas.getBoundingClientRect(), p = pointers[e.pointerId] || (pointers[e.pointerId] = {});
      p.x = e.clientX - box.left; p.y = e.clientY - box.top;
      if (down !== undefined) p.down = down;
      return p;
    }
    canvas.addEventListener("pointerdown", function (e) {
      var p = setPointer(e, true);
      if (!p) return;
      p.pressed = true; p.gone = false;
      // 摄像头还在找人时，手指一点就直接开玩
      if (mode === "camera" && (state === "waiting" || state === "countdown")) begin();
      taps.push({ x: p.x, y: p.y });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    canvas.addEventListener("pointermove", function (e) { setPointer(e); });
    // 手指抬起后先保留一帧，让游戏看到“松开了”
    function lift(e) {
      var p = pointers[e.pointerId];
      if (!p) return;
      if (e.type === "pointerup") setPointer(e);
      p.down = false;
      if (e.pointerType !== "mouse") p.gone = true;
    }
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse" && pointers[e.pointerId] && !pointers[e.pointerId].down) delete pointers[e.pointerId];
    });

    // 体感按钮：手停在上面一会儿就按下（先要离开过一次，避免误触）
    function updateDwell(dt) {
      var buttons = stage.querySelectorAll("[data-dwell]");
      buttons.forEach(function (b) {
        var rect = b.getBoundingClientRect(), d = dwell.get(b) || { t: 0, armed: false };
        var shown = rect.width > 0 && !b.hidden;
        var over = shown && mode === "camera" && api.hands.some(function (h) {
          return h.side !== "P" && h.x > rect.left && h.x < rect.right && h.y > rect.top && h.y < rect.bottom;
        });
        if (!shown) { d.t = 0; d.armed = false; }
        else if (!over) { d.armed = true; d.t = Math.max(0, d.t - dt * 2); }
        else if (d.armed) d.t += dt;
        b.style.setProperty("--p", Math.min(1, d.t / 1.4).toFixed(3));
        dwell.set(b, d);
        if (d.t >= 1.4) { d.t = 0; d.armed = false; b.style.setProperty("--p", 0); b.click(); }
      });
    }

    // ---------- 特效与手的标记 ----------
    function updateFx(dt) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var q = particles[i];
        q.t += dt;
        if (q.t > q.max) { particles.splice(i, 1); continue; }
        q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.paper) { q.vx *= Math.exp(-dt * 1.6); q.vy *= Math.exp(-dt * 1.6); q.rot += q.vr * dt; }
      }
      for (i = floaters.length - 1; i >= 0; i--) { floaters[i].t += dt; if (floaters[i].t > 1) floaters.splice(i, 1); }
    }
    function drawFx() {
      particles.forEach(function (q) {
        ctx.save(); ctx.globalAlpha = Math.min(1, (q.max - q.t) * 2.5); ctx.fillStyle = q.color; ctx.translate(q.x, q.y);
        if (q.paper) {
          ctx.rotate(q.rot);
          if (q.ribbon) {
            ctx.strokeStyle = q.color; ctx.lineWidth = q.s * 0.35; ctx.beginPath(); ctx.moveTo(-q.s * 1.4, 0);
            ctx.bezierCurveTo(-q.s * 0.5, -q.s, q.s * 0.5, q.s, q.s * 1.4, 0); ctx.stroke();
          } else ctx.fillRect(-q.s / 2, -q.s * 0.3, q.s, q.s * 0.6 * Math.abs(Math.cos(q.rot * 2)) + 2);
        } else { ctx.beginPath(); ctx.arc(0, 0, q.s * (1 - q.t / q.max), 0, TAU); ctx.fill(); }
        ctx.restore();
      });
      floaters.forEach(function (f) {
        ctx.save(); ctx.globalAlpha = 1 - f.t * f.t; ctx.textAlign = "center";
        ctx.font = Math.max(24, api.U * 0.06) + "px " + NY.BRUSH;
        ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.strokeStyle = "#fbf8ef"; ctx.strokeText(f.text, f.x, f.y - f.t * api.U * 0.1);
        ctx.fillStyle = f.color || "#a23a2a"; ctx.fillText(f.text, f.x, f.y - f.t * api.U * 0.1);
        ctx.restore();
      });
    }
    NY.drawCursor = function (h) { drawCursor(h); };
    function drawCursor(h, isHead) {
      ctx.save();
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU);
      if (isHead) { ctx.setLineDash([10, 9]); ctx.lineWidth = 4; ctx.strokeStyle = "rgba(251,248,239,.95)"; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = h.color; ctx.stroke(); }
      else {
        ctx.fillStyle = "rgba(251,248,239,.35)"; ctx.fill();
        ctx.lineWidth = 9; ctx.strokeStyle = "#fbf8ef"; ctx.stroke();
        ctx.lineWidth = 5; ctx.strokeStyle = h.color; ctx.stroke();
        ctx.fillStyle = h.color; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * 0.18, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // ---------- 主循环 ----------
    var last = performance.now();
    function frame(nowMs) {
      var dt = Math.max(0.001, Math.min(0.05, (nowMs - last) / 1000)); last = nowMs; api.clock += dt;
      readInput(dt);
      api.taps = taps.splice(0);
      if (cfg.fortune !== false && mode === "camera" && api.hands.length) NY.fortune.follow(api.hands[0].x, api.hands[0].y);
      if (state === "waiting") {
        if (api.hands.length) readyTime += dt; else readyTime = Math.max(0, readyTime - dt * 2);
        if (readyTime > 0.7) { state = "countdown"; countdown = 3; lastCount = 4; }
        else banner(navigator.maxTouchPoints > 0 ? "站到摄像头前伸出手，或直接用手指点屏幕" : "请站到摄像头前，让手出现在画面里");
      } else if (state === "countdown") {
        countdown -= dt;
        var n = Math.ceil(countdown);
        if (n !== lastCount && n > 0) { lastCount = n; NY.audio.pick(); }
        banner("认出 " + api.people + " 个人，还可以加入… " + Math.max(1, n));
        if (countdown <= 0) begin();
      }
      if (state === "playing") api.time += dt;
      if (state === "playing" || state === "done") game.update(dt, api);
      if (!(state === "done" && api.clock - finishedAt < 0.8)) updateDwell(dt);
      updateFx(dt);
      ctx.clearRect(0, 0, api.W, api.H);
      game.draw(ctx, api);
      drawFx();
      if (state !== "start" && state !== "loading") {
        api.heads.forEach(function (h) { if (game.showHeads) drawCursor(h, true); });
        api.hands.forEach(function (h) { if (game.drawHand && state === "playing") game.drawHand(ctx, h, api); else drawCursor(h); });
      }
      requestAnimationFrame(frame);
    }

    $("startBtn").addEventListener("click", startCamera);
    $("retryBtn").addEventListener("click", startCamera);
    $("mouseBtn").addEventListener("click", startPointer);
    $("altBtn").addEventListener("click", startPointer);
    $("skip").addEventListener("click", startPointer);
    $("againBtn").addEventListener("click", function () {
      NY.audio.unlock(); particles = []; floaters = [];
      if (mode === "camera") ready(); else begin();
    });
    $("muteBtn").addEventListener("click", function () {
      var m = !NY.audio.isMuted(); NY.audio.setMuted(m); this.classList.toggle("off", m);
    });
    window.addEventListener("resize", resize);
    window.addEventListener("pagehide", function () { session++; stopCamera(); NY.audio.music(false); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });

    if (cfg.fortune !== false) NY.fortune.start($("top"));
    if (game.init) game.init(api);
    resize();
    if (game.prepare) game.prepare(api);
    requestAnimationFrame(frame);
  };
})();
