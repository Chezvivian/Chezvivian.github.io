(function () {
  "use strict";
  var CFG = window.GAME_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("canvas"), ctx = canvas.getContext("2d");
  var video = $("video");
  var W = 0, H = 0, U = 0, dpr = 1;

  // ---------- 状态 ----------
  var state = "start"; // start | loading | waiting | ready | playing | reward | end
  var mode = "camera"; // camera | pointer
  var stream = null, landmarker = null, lastVideoTime = -1;
  var audioCtx = null;
  var score = 0, jarCount = 0, gameTime = 0, spawnTimer = 0, readyFrames = 0, readyTimer = 0;
  var stars = [], particles = [], flyers = [], snow = [];
  var rewarded = {}, topTier = -1, lastGift = -1, rewardTimer = null;

  var COLORS = { head: "#ffd23f", left: "#4de1ff", right: "#ff6bd6", pointer: "#7dff8a" };
  var parts = {
    head:  { label: "头",   color: COLORS.head,  x: 0, y: 0, seen: -99, flash: 0, has: false, idx: 0 },
    left:  { label: "左手", color: COLORS.left,  x: 0, y: 0, seen: -99, flash: 0, has: false, idx: 15 },
    right: { label: "右手", color: COLORS.right, x: 0, y: 0, seen: -99, flash: 0, has: false, idx: 16 }
  };
  var pointerPart = { label: "光点", color: COLORS.pointer, x: 0, y: 0, seen: 0, flash: 0, has: true };
  var visibleBits = { head: false, left: false, right: false };

  function now() { return performance.now() / 1000; }

  // ---------- 尺寸 ----------
  function resize() {
    var ow = W, oh = H;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight; U = Math.min(W, H);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ow && oh) {
      var sx = W / ow, sy = H / oh;
      stars.forEach(function (s) { s.x *= sx; s.y *= sy; });
      [parts.head, parts.left, parts.right, pointerPart].forEach(function (p) { p.x *= sx; p.y *= sy; });
    } else {
      pointerPart.x = W / 2; pointerPart.y = H * 0.55;
    }
    if (!snow.length) for (var i = 0; i < 40; i++) snow.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.5, v: 0.02 + Math.random() * 0.05, p: Math.random() * 6 });
  }
  window.addEventListener("resize", resize);

  function jarGeom() {
    var w = Math.min(W * 0.34, H * 0.3, 260), h = w * 1.1;
    return { x: (W - w) / 2, y: H - h - H * 0.02, w: w, h: h };
  }

  // ---------- 声音 ----------
  function unlockAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (e) { audioCtx = null; }
  }
  function tone(freq, t0, dur, type, vol) {
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
  function playCatch() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime, f = SCALE[Math.floor(Math.random() * SCALE.length)];
    tone(f, t, 0.25, "triangle", 0.25);
    tone(f * 2, t + 0.04, 0.3, "sine", 0.12);
    tone(f * 3, t + 0.02, 0.12, "sine", 0.05);
  }
  function playReward() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, t + i * 0.1, 0.4, "triangle", 0.22); });
  }
  function playReady() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime;
    tone(660, t, 0.15, "sine", 0.2); tone(990, t + 0.12, 0.25, "sine", 0.2);
  }

  // ---------- UI ----------
  var panels = ["startPanel", "msgPanel", "giftPanel", "endPanel"];
  function showPanel(id) { panels.forEach(function (p) { $(p).hidden = p !== id; }); }
  function banner(text) { var b = $("banner"); if (text) { b.textContent = text; b.hidden = false; } else b.hidden = true; }
  function showMsg(title, text) {
    state = "start";
    $("msgTitle").textContent = title; $("msgText").textContent = text;
    $("retryBtn").hidden = mode === "pointer";
    banner(""); $("hud").hidden = true;
    showPanel("msgPanel");
  }

  // ---------- 摄像头与模型 ----------
  function stopCamera() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; video.classList.remove("on");
  }

  async function startCamera() {
    mode = "camera"; state = "loading";
    showPanel(null); banner("正在打开摄像头…");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return showMsg("这里用不了摄像头", "请用线上的 HTTPS 网址或本地服务器（localhost）打开，不要直接双击打开文件。你可以先用鼠标或手指玩。");
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      var denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      var none = e && (e.name === "NotFoundError" || e.name === "OverconstrainedError");
      return showMsg(denied ? "没有拿到摄像头权限" : none ? "没有找到摄像头" : "摄像头打不开",
        (denied ? "请在浏览器地址栏允许使用摄像头后重试；如果是嵌在播客页里，可以点页面上的「在新窗口打开游戏」。" : none ? "请连接摄像头后重试。" : "可能被其他程序占用了。") + "也可以先用鼠标或手指玩。");
    }
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* 忽略 */ }
    video.classList.add("on");

    banner("正在加载识别模型…");
    try {
      if (!landmarker) landmarker = await loadModel();
    } catch (e) {
      console.error(e);
      stopCamera();
      return showMsg("识别模型没加载出来", "可能是网络问题。你可以先用鼠标或手指玩，或者稍后再试。");
    }
    if (state !== "loading") return;
    state = "waiting"; readyFrames = 0;
    resetParts();
    banner("请站到摄像头前，让头和两只手都出现在画面里");
  }

  async function loadModel() {
    var M = CFG.mediapipe;
    var mod = await import(M.module);
    var fileset = await mod.FilesetResolver.forVisionTasks(M.wasm);
    var opts = function (delegate) {
      return { baseOptions: { modelAssetPath: M.model, delegate: delegate }, runningMode: "VIDEO", numPoses: 1 };
    };
    try { return await mod.PoseLandmarker.createFromOptions(fileset, opts("GPU")); }
    catch (e) { return await mod.PoseLandmarker.createFromOptions(fileset, opts("CPU")); }
  }

  function resetParts() {
    [parts.head, parts.left, parts.right].forEach(function (p) { p.has = false; p.seen = -99; });
  }

  // 视频(object-fit: cover，左右镜像) 的归一化坐标 -> 屏幕坐标
  function mapPoint(lx, ly) {
    var vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    var s = Math.max(W / vw, H / vh);
    return { x: (1 - lx) * vw * s - (vw * s - W) / 2, y: ly * vh * s - (vh * s - H) / 2 };
  }

  function detect() {
    if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    var res;
    try { res = landmarker.detectForVideo(video, performance.now()); } catch (e) { return; }
    var lm = res && res.landmarks && res.landmarks[0];
    var t = now();
    visibleBits.head = visibleBits.left = visibleBits.right = false;
    if (!lm) return;
    ["head", "left", "right"].forEach(function (k) {
      var p = parts[k], pt = lm[p.idx];
      if (!pt || (pt.visibility !== undefined && pt.visibility < 0.4)) return;
      var tx = pt.x, ty = pt.y;
      if (k !== "head") { // 手：取手腕和食指的中间，更接近手掌
        var f = lm[k === "left" ? 19 : 20];
        if (f && (f.visibility === undefined || f.visibility > 0.4)) { tx = (pt.x + f.x) / 2; ty = (pt.y + f.y) / 2; }
      }
      var m = mapPoint(tx, ty);
      p.tx = m.x; p.ty = m.y; p.seen = t;
      if (!p.has) { p.x = m.x; p.y = m.y; p.has = true; }
      visibleBits[k] = m.x > 0 && m.x < W && m.y > 0 && m.y < H;
    });
  }

  function updateParts(dt) {
    var k = 1 - Math.exp(-dt * 28);
    [parts.head, parts.left, parts.right].forEach(function (p) {
      if (p.has && p.tx !== undefined) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
      p.flash = Math.max(0, p.flash - dt * 3);
    });
    pointerPart.flash = Math.max(0, pointerPart.flash - dt * 3);
  }
  function partAlpha(p) {
    if (mode === "pointer") return 1;
    if (!p.has) return 0;
    var lost = now() - p.seen;
    if (lost <= CFG.holdSeconds) return 1;
    return Math.max(0, 1 - (lost - CFG.holdSeconds) / 0.7);
  }
  function activeParts() {
    if (mode === "pointer") return [pointerPart];
    return [parts.head, parts.left, parts.right];
  }
  function ringR(p) { return CFG.ring.radiusRatio * U * (p === parts.head ? 1.2 : 1); }

  // ---------- 流程 ----------
  function begin() {
    score = 0; jarCount = 0; gameTime = 0; spawnTimer = 0.5;
    stars = []; particles = []; flyers = []; rewarded = {}; topTier = -1;
    $("scoreNum").textContent = "0";
    $("hud").hidden = false; banner(""); showPanel(null);
    updateTimeText();
    state = "playing";
  }
  function updateTimeText() {
    var d = CFG.durationSeconds;
    $("timeLeft").textContent = d > 0 ? "⏱ " + Math.max(0, Math.ceil(d - gameTime)) : "";
  }
  function endGame() {
    state = "end";
    $("hud").hidden = true; banner("");
    $("finalScore").textContent = score;
    $("finalTier").textContent = topTier >= 0
      ? "🎁 达到了第 " + (topTier + 1) + " 档奖励：" + CFG.rewardTiers[topTier].title + "！"
      : "再接 " + (CFG.rewardTiers[0].score - score) + " 颗就能拿到第一份礼物，加油！";
    showPanel("endPanel");
  }

  function checkReward() {
    var tiers = CFG.rewardTiers;
    for (var i = 0; i < tiers.length; i++) {
      if (score >= tiers[i].score && !rewarded[i]) {
        rewarded[i] = true; topTier = Math.max(topTier, i);
        showGift(i); return;
      }
    }
  }
  function showGift() {
    var g = CFG.gifts, n;
    if (g.length > 1) { do { n = Math.floor(Math.random() * g.length); } while (n === lastGift); } else n = 0;
    lastGift = n;
    var box = $("giftBox"); box.textContent = "";
    var im = new Image(); im.alt = g[n].name; im.src = g[n].img; box.appendChild(im);
    $("giftName").textContent = g[n].name;
    state = "reward"; showPanel("giftPanel"); playReward();
    burst(W / 2, H / 2, "#ffd23f", 40, 1.6);
    clearTimeout(rewardTimer);
    rewardTimer = setTimeout(closeGift, CFG.rewardAutoCloseSeconds * 1000);
  }
  function closeGift() {
    if (state !== "reward") return;
    clearTimeout(rewardTimer);
    showPanel(null);
    state = "playing";
    checkReward(); // 若一次跨过多档
  }

  // ---------- 游戏逻辑 ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function progress() { return Math.min(1, gameTime / (CFG.durationSeconds > 0 ? CFG.durationSeconds : 60)); }

  function spawnStar() {
    var size = CFG.stars.sizeRatio * U * (0.9 + Math.random() * 0.3);
    stars.push({
      x: size + Math.random() * (W - size * 2), y: -size,
      size: size, vy: lerp(CFG.stars.speedStart, CFG.stars.speedEnd, progress()) * H * (0.9 + Math.random() * 0.2),
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2, caught: false
    });
  }

  function catchStar(s, p) {
    s.caught = true; s.t = 0; s.fx = s.x; s.fy = s.y; s.color = p.color;
    p.flash = 1;
    score++; $("scoreNum").textContent = score;
    burst(s.x, s.y, p.color, 18, 1);
    playCatch();
    flyers.push(s);
  }

  function burst(x, y, color, n, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = (60 + Math.random() * 200) * power * (U / 500);
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.5 + Math.random() * 0.5, r: 2 + Math.random() * 4, color: color });
    }
  }

  function update(dt) {
    var i;
    // 雪花
    snow.forEach(function (s) { s.p += dt; s.y += s.v * dt * 3; s.x += Math.sin(s.p) * dt * 0.02; if (s.y > 1) { s.y = -0.02; s.x = Math.random(); } });
    // 粒子
    for (i = particles.length - 1; i >= 0; i--) {
      var q = particles[i]; q.life += dt;
      if (q.life > q.max) { particles.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt * (U / 500); q.vx *= 0.98;
    }
    // 飞向罐子的星星
    var jar = jarGeom(), tx = jar.x + jar.w / 2, ty = jar.y + jar.h * 0.15;
    for (i = flyers.length - 1; i >= 0; i--) {
      var f = flyers[i]; f.t += dt / 0.6;
      var e = f.t * f.t * (3 - 2 * f.t);
      f.x = lerp(f.fx, tx, e); f.y = lerp(f.fy, ty, e) - Math.sin(Math.min(1, f.t) * Math.PI) * U * 0.12;
      if (f.t >= 1) { flyers.splice(i, 1); jarCount++; burst(tx, ty, "#fff6b0", 6, 0.5); }
    }
    if (state !== "playing") return;

    gameTime += dt; updateTimeText();
    if (CFG.durationSeconds > 0 && gameTime >= CFG.durationSeconds) { endGame(); return; }

    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnStar(); spawnTimer = lerp(CFG.stars.intervalStart, CFG.stars.intervalEnd, progress()); }

    var act = activeParts();
    for (i = stars.length - 1; i >= 0; i--) {
      var s = stars[i];
      s.y += s.vy * dt; s.rot += s.vr * dt;
      if (s.y - s.size > H) { stars.splice(i, 1); continue; }
      for (var j = 0; j < act.length; j++) {
        var p = act[j];
        if (partAlpha(p) < 0.3) continue;
        var dx = s.x - p.x, dy = s.y - p.y, r = ringR(p) * CFG.ring.hitScale + s.size * 0.5;
        if (dx * dx + dy * dy < r * r) { stars.splice(i, 1); catchStar(s, p); break; }
      }
    }
    checkReward();
  }

  // ---------- 绘制 ----------
  function starPath(x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawStar(x, y, r, rot, scale, glow) {
    r *= scale;
    var g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2);
    g.addColorStop(0, "rgba(255,240,140," + glow + ")"); g.addColorStop(1, "rgba(255,240,140,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 6.283); ctx.fill();
    starPath(x, y, r, rot);
    ctx.fillStyle = "#ffd93a"; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.12); ctx.strokeStyle = "#ff9f1a"; ctx.lineJoin = "round"; ctx.stroke();
  }

  function drawJar() {
    var j = jarGeom(), neckW = j.w * 0.62, nx = j.x + (j.w - neckW) / 2;
    // 里面的星星
    var s = j.w * 0.13, innerW = j.w * 0.74, cols = Math.max(2, Math.floor(innerW / (s * 0.95)));
    var rows = Math.floor(j.h * 0.7 / (s * 0.8)), cap = cols * rows, n = Math.min(jarCount, cap);
    var left = j.x + (j.w - innerW) / 2 + s * 0.5, bottom = j.y + j.h - j.h * 0.06 - s * 0.5;
    for (var i = 0; i < n; i++) {
      var c = i % cols, r = Math.floor(i / cols), h1 = Math.sin(i * 12.9898) * 0.5, h2 = Math.cos(i * 78.233) * 0.5;
      drawStar(left + (c + 0.5) * ((innerW - s) / cols) + h1 * s * 0.2, bottom - r * s * 0.8 + h2 * s * 0.1, s * 0.5, i * 0.7, 1, 0.35);
    }
    // 玻璃
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(nx, j.y + j.h * 0.08);
    ctx.lineTo(nx, j.y + j.h * 0.22);
    ctx.quadraticCurveTo(j.x, j.y + j.h * 0.3, j.x, j.y + j.h * 0.5);
    ctx.lineTo(j.x, j.y + j.h * 0.88);
    ctx.quadraticCurveTo(j.x, j.y + j.h, j.x + j.w * 0.12, j.y + j.h);
    ctx.lineTo(j.x + j.w * 0.88, j.y + j.h);
    ctx.quadraticCurveTo(j.x + j.w, j.y + j.h, j.x + j.w, j.y + j.h * 0.88);
    ctx.lineTo(j.x + j.w, j.y + j.h * 0.5);
    ctx.quadraticCurveTo(j.x + j.w, j.y + j.h * 0.3, nx + neckW, j.y + j.h * 0.22);
    ctx.lineTo(nx + neckW, j.y + j.h * 0.08);
    ctx.fillStyle = "rgba(200,235,255,0.22)"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(j.x + j.w * 0.14, j.y + j.h * 0.5); ctx.lineTo(j.x + j.w * 0.14, j.y + j.h * 0.78); ctx.stroke();
    // 盖子
    ctx.fillStyle = "#c0392b"; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(nx - 4, j.y, neckW + 8, j.h * 0.09, 6) : ctx.rect(nx - 4, j.y, neckW + 8, j.h * 0.09);
    ctx.fill();
  }

  function drawPart(p) {
    var a = partAlpha(p); if (a <= 0) return;
    var r = ringR(p), f = p.flash;
    ctx.save(); ctx.globalAlpha = a;
    var g = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * (1.8 + f * 1.5));
    g.addColorStop(0, p.color + (f > 0 ? "cc" : "55")); g.addColorStop(1, p.color + "00");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * (1.8 + f * 1.5), 0, 6.283); ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.16) * (1 + f * 0.6); ctx.strokeStyle = p.color;
    ctx.shadowColor = p.color; ctx.shadowBlur = 14 + f * 30;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + f * 0.25), 0, 6.283); ctx.stroke();
    ctx.shadowBlur = 0;
    if (f > 0) { ctx.fillStyle = "rgba(255,255,255," + (f * 0.6) + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill(); }
    var fs = Math.max(13, r * 0.42);
    ctx.font = "800 " + fs + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.strokeText(p.label, p.x, p.y - r - 6);
    ctx.fillStyle = "#fff"; ctx.fillText(p.label, p.x, p.y - r - 6);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // 雪
    ctx.fillStyle = "rgba(255,255,255,.8)";
    snow.forEach(function (s) { ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); });
    drawJar();
    stars.forEach(function (s) { drawStar(s.x, s.y, s.size * 0.5, s.rot, 1, 0.5); });
    flyers.forEach(function (f) {
      var sc = 1 + Math.sin(Math.min(1, f.t) * Math.PI) * 0.5;
      drawStar(f.x, f.y, f.size * 0.5, f.rot + f.t * 6, sc * (1 - f.t * 0.5), 0.9);
    });
    particles.forEach(function (q) {
      ctx.globalAlpha = 1 - q.life / q.max; ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (state === "playing" || state === "waiting" || state === "ready" || state === "reward" || state === "end") {
      if (mode === "pointer" && (state === "start")) return;
      activeParts().forEach(drawPart);
    }
  }

  // ---------- 主循环 ----------
  var lastT = now();
  function frame() {
    var t = now(), dt = Math.min(0.05, t - lastT); lastT = t;
    if (mode === "camera" && landmarker && (state === "waiting" || state === "ready" || state === "playing" || state === "reward")) {
      detect();
    }
    updateParts(dt);
    if (state === "waiting") {
      if (visibleBits.head && visibleBits.left && visibleBits.right) readyFrames++; else readyFrames = Math.max(0, readyFrames - 2);
      if (readyFrames > 8) { state = "ready"; readyTimer = 1.4; banner("准备好了，开始接星星！"); playReady(); }
    } else if (state === "ready") {
      readyTimer -= dt; if (readyTimer <= 0) begin();
    }
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- 备用玩法：鼠标/手指 ----------
  function movePointer(e) {
    if (mode !== "pointer") return;
    pointerPart.x = e.clientX; pointerPart.y = e.clientY;
  }
  canvas.addEventListener("pointermove", movePointer);
  canvas.addEventListener("pointerdown", movePointer);

  function startPointerMode() {
    unlockAudio();
    stopCamera();
    mode = "pointer"; resetParts();
    showPanel(null);
    begin();
  }

  // ---------- 事件 ----------
  $("startBtn").addEventListener("click", function () { unlockAudio(); startCamera(); });
  $("retryBtn").addEventListener("click", function () { unlockAudio(); startCamera(); });
  $("altBtn").addEventListener("click", startPointerMode);
  $("againBtn").addEventListener("click", function () {
    unlockAudio();
    if (mode === "camera") { state = "waiting"; readyFrames = 0; showPanel(null); banner("请让头和两只手都出现在画面里"); }
    else begin();
  });
  $("endBtn").addEventListener("click", endGame);
  $("giftPanel").addEventListener("click", closeGift);

  // 摄像头模式下也给一个"用鼠标玩"的入口（等待识别时）
  var skip = document.createElement("button");
  skip.className = "ghost"; skip.textContent = "摄像头不方便？用鼠标或手指玩";
  skip.style.cssText = "position:absolute;left:50%;top:calc(22% + 90px);transform:translateX(-50%);";
  skip.hidden = true; $("stage").appendChild(skip);
  skip.addEventListener("click", function () { skip.hidden = true; startPointerMode(); });
  setInterval(function () { skip.hidden = !(state === "waiting" || state === "loading"); }, 300);

  resize();
  requestAnimationFrame(frame);
})();
