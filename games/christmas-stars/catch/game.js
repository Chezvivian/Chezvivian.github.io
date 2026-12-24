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
  var rewarded = {}, topTier = -1, lastGift = -1;
  var hung = [], floaters = [], stage = 0, muted = false, shake = 0;
  var giftImgs = CFG.gifts.map(function (g) { var im = new Image(); im.src = g.img; return im; });
  // 圣诞树上挂礼物的位置（树的 100×100 坐标系）
  var SLOTS = [[47, 27], [57, 46], [36, 57], [64, 57], [43, 44], [54, 34], [30, 72], [70, 72], [50, 58], [26, 78], [74, 78], [40, 66], [60, 66]];

  var COLORS = { left: "#4de1ff", right: "#ff6bd6", pointer: "#7dff8a" };
  var parts = {
    left:  { label: "左手", color: COLORS.left,  x: 0, y: 0, seen: -99, flash: 0, has: false, idx: 15 },
    right: { label: "右手", color: COLORS.right, x: 0, y: 0, seen: -99, flash: 0, has: false, idx: 16 }
  };
  var pointerPart = { label: "光点", color: COLORS.pointer, x: 0, y: 0, seen: 0, flash: 0, has: true };
  var visibleBits = { left: false, right: false };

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
      [parts.left, parts.right, pointerPart].forEach(function (p) { p.x *= sx; p.y *= sy; });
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
  function playOops() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime;
    tone(220, t, 0.25, "sawtooth", 0.12); tone(150, t + 0.08, 0.3, "square", 0.08);
  }
  function playBig() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime;
    [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, t + i * 0.05, 0.3, "triangle", 0.2); });
  }

  // ---------- 背景音乐：合成《铃儿响叮当》 ----------
  var N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, C2: 65.41, F2: 87.31, G2: 98 };
  var E = "E4", G = "G4", C = "C4", D = "D4", F = "F4";
  // [音名, 拍数]
  var TUNE = [
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [E,1],[D,1],[D,1],[E,1], [D,2],[G,2],
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [G,1],[G,1],[F,1],[D,1], [C,4]
  ];
  var BASS = ["C2","C2","C2","C2","F2","C2","G2","G2","C2","C2","C2","C2","F2","C2","G2","C2"]; // 每小节一个根音
  var noiseBuf = null, musicGain = null, musicTimer = null, musicNext = 0, musicIdx = 0, musicBeat = 0;

  function bell(freq, t0, dur) {
    var o = audioCtx.createOscillator(), o2 = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "triangle"; o2.type = "sine"; o.frequency.value = freq * 2; o2.frequency.value = freq * 4;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); o2.connect(g); g.connect(musicGain);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
  }
  function bass(freq, t0, dur) {
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "triangle"; o.frequency.value = freq * 2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.45, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(musicGain); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function jingle(t0) { // 一小串"叮铃铃"
    if (!noiseBuf) {
      noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.2, audioCtx.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = 7000; f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    s.connect(f); f.connect(g); g.connect(musicGain); s.start(t0); s.stop(t0 + 0.15);
  }
  function musicTick() {
    if (!audioCtx || !musicGain) return;
    var spb = 60 / CFG.music.bpm;
    while (musicNext < audioCtx.currentTime + 0.35) {
      var n = TUNE[musicIdx], bar = Math.floor(musicBeat / 4) % BASS.length;
      bell(N[n[0]], musicNext, Math.min(1.2, n[1] * spb * 1.1));
      // 伴奏和铃铛：按拍数推进
      var b0 = musicBeat, b1 = musicBeat + n[1];
      for (var b = Math.ceil(b0); b < b1; b++) {
        var tb = musicNext + (b - b0) * spb;
        if (b % 2 === 0) bass(N[BASS[Math.floor(b / 4) % BASS.length]], tb, spb * 1.6);
        jingle(tb); jingle(tb + spb / 2);
      }
      musicNext += n[1] * spb; musicBeat += n[1];
      musicIdx = (musicIdx + 1) % TUNE.length;
      if (musicIdx === 0) musicBeat = 0;
    }
  }
  function startMusic() {
    if (!CFG.music.enabled || !audioCtx || musicTimer) return;
    musicGain = audioCtx.createGain();
    musicGain.gain.value = muted ? 0 : CFG.music.volume * 0.35;
    musicGain.connect(audioCtx.destination);
    musicIdx = 0; musicBeat = 0; musicNext = audioCtx.currentTime + 0.1;
    musicTimer = setInterval(musicTick, 100);
  }
  function stopMusic() {
    clearInterval(musicTimer); musicTimer = null;
    if (musicGain) { try { musicGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2); } catch (e) {} musicGain = null; }
  }
  function playReady() {
    if (!audioCtx) return;
    var t = audioCtx.currentTime;
    tone(660, t, 0.15, "sine", 0.2); tone(990, t + 0.12, 0.25, "sine", 0.2);
  }

  // ---------- UI ----------
  var panels = ["startPanel", "msgPanel", "endPanel"];
  function showPanel(id) { panels.forEach(function (p) { $(p).hidden = p !== id; }); }
  function banner(text) { var b = $("banner"); if (text) { b.textContent = text; b.hidden = false; } else b.hidden = true; }
  function showMsg(title, text) {
    state = "start"; stopMusic();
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

  var camSession = 0;
  async function startCamera() {
    var my = ++camSession;
    var cancelled = function () { return my !== camSession; };
    mode = "camera"; state = "loading";
    showPanel(null); banner("正在打开摄像头…");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return showMsg("这里用不了摄像头", "请用线上的 HTTPS 网址或本地服务器（localhost）打开，不要直接双击打开文件。你可以先用鼠标或手指玩。");
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      if (cancelled()) return;
      var denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      var none = e && (e.name === "NotFoundError" || e.name === "OverconstrainedError");
      return showMsg(denied ? "没有拿到摄像头权限" : none ? "没有找到摄像头" : "摄像头打不开",
        (denied ? "请在浏览器地址栏允许使用摄像头后重试。" : none ? "请连接摄像头后重试。" : "可能被其他程序占用了。") + "也可以先用鼠标或手指玩。");
    }
    if (cancelled()) { stopCamera(); return; }
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* 忽略 */ }
    if (cancelled()) { stopCamera(); return; }
    video.classList.add("on");

    banner("正在加载识别模型…");
    try {
      if (!landmarker) landmarker = await loadModel();
    } catch (e) {
      console.error(e);
      if (cancelled()) return;
      stopCamera();
      return showMsg("识别模型没加载出来", "可能是网络问题。你可以先用鼠标或手指玩，或者稍后再试。");
    }
    if (cancelled()) { stopCamera(); return; }
    state = "waiting"; readyFrames = 0;
    resetParts();
    banner("请站到摄像头前，让两只手都出现在画面里");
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
    [parts.left, parts.right].forEach(function (p) { p.has = false; p.seen = -99; });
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
    visibleBits.left = visibleBits.right = false;
    if (!lm) return;
    ["left", "right"].forEach(function (k) {
      var p = parts[k], pt = lm[p.idx];
      if (!pt || (pt.visibility !== undefined && pt.visibility < 0.4)) return;
      var tx = pt.x, ty = pt.y;
      // 手：取手腕和食指的中间，更接近手掌
      var f = lm[k === "left" ? 19 : 20];
      if (f && (f.visibility === undefined || f.visibility > 0.4)) { tx = (pt.x + f.x) / 2; ty = (pt.y + f.y) / 2; }
      var m = mapPoint(tx, ty);
      p.tx = m.x; p.ty = m.y; p.seen = t;
      if (!p.has) { p.x = m.x; p.y = m.y; p.has = true; }
      visibleBits[k] = m.x > 0 && m.x < W && m.y > 0 && m.y < H;
    });
  }

  function updateParts(dt) {
    var k = 1 - Math.exp(-dt * 28);
    [parts.left, parts.right].forEach(function (p) {
      if (p.has && p.tx !== undefined) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
      p.flash = Math.max(0, p.flash - dt * 3);
    });
    pointerPart.flash = Math.max(0, pointerPart.flash - dt * 3);
  }
  function partAlpha(p) {
    if (mode === "pointer" || p === pointerPart) return 1;
    if (!p.has) return 0;
    var lost = now() - p.seen;
    if (lost <= CFG.holdSeconds) return 1;
    return Math.max(0, 1 - (lost - CFG.holdSeconds) / 0.7);
  }
  function activeParts() {
    if (mode === "pointer") return [pointerPart];
    return touching ? [parts.left, parts.right, pointerPart] : [parts.left, parts.right];
  }
  function ringR() { return CFG.ring.radiusRatio * U; }

  // ---------- 流程 ----------
  function begin() {
    score = 0; jarCount = 0; gameTime = 0; spawnTimer = 0.5; stage = 0;
    stars = []; particles = []; flyers = []; hung = []; floaters = []; rewarded = {}; topTier = -1;
    $("scoreNum").textContent = "0"; $("giftNum").textContent = "0";
    $("hud").hidden = false; banner(""); showPanel(null);
    updateTimeText();
    state = "playing";
    toast("第 1 档：" + CFG.speedStages[0].name);
    stopMusic(); startMusic();
  }
  // 不挡操作的小提示，自己淡出
  function toast(text) {
    var t = $("toast");
    t.textContent = text; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
  }
  function stageLen() { return CFG.durationSeconds > 0 ? CFG.durationSeconds / CFG.speedStages.length : 20; }
  function updateTimeText() {
    var d = CFG.durationSeconds;
    $("timeLeft").textContent = d > 0 ? "⏱ " + Math.max(0, Math.ceil(d - gameTime)) : "";
  }
  function endGame() {
    state = "end";
    stopMusic();
    $("hud").hidden = true; banner("");
    $("finalScore").textContent = score;
    $("finalTier").textContent = topTier >= 0
      ? "🎁 圣诞树上挂了 " + hung.length + " 个礼物（最高第 " + (topTier + 1) + " 档：" + CFG.rewardTiers[topTier].title + "）"
      : "再得 " + Math.max(1, CFG.rewardTiers[0].score - score) + " 分就能拿到第一份礼物，加油！";
    showPanel("endPanel");
    keepCard(score, hung.slice());
  }

  // ---------- 纪念图：圣诞树、挂上的礼物和这一局的成绩 ----------
  var works = [];
  function keepCard(points, gifts) {
    var svg = $("tree").cloneNode(true);
    svg.setAttribute("width", "1000"); svg.setAttribute("height", "1000"); svg.removeAttribute("id");
    var url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    works.push({ name: "圣诞接星星", blob: new Promise(function (done) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement("canvas"); cv.width = 1200; cv.height = 1500;
        var c = cv.getContext("2d"), bg = c.createLinearGradient(0, 0, 0, 1500);
        bg.addColorStop(0, "#14224a"); bg.addColorStop(1, "#3c5a92"); c.fillStyle = bg; c.fillRect(0, 0, 1200, 1500);
        c.fillStyle = "rgba(255,255,255,.75)";
        for (var i = 0; i < 90; i++) { c.beginPath(); c.arc((i * 347) % 1200, (i * 211) % 1300, 2 + i % 4, 0, 6.283); c.fill(); }
        var left = 100, top = 260, u = 10;
        c.fillStyle = "#fff"; c.beginPath(); c.ellipse(600, top + 96 * u, 720, 7 * u, 0, 0, 6.283); c.fill();
        c.drawImage(img, left, top, 100 * u, 100 * u);
        gifts.forEach(function (h) { if (h.img.complete && h.img.naturalWidth) c.drawImage(h.img, left + h.sx * u - 55, top + h.sy * u - 65, 110, 110); });
        c.textAlign = "center"; c.fillStyle = "#ffe9a8"; c.font = "bold 90px 'YouYuan','PingFang SC','Microsoft YaHei',sans-serif";
        c.fillText("圣诞快乐", 600, 150);
        c.fillStyle = "#fff"; c.font = "46px 'YouYuan','PingFang SC','Microsoft YaHei',sans-serif";
        c.fillText("接到 " + points + " 颗星星 · 挂上 " + gifts.length + " 个礼物", 600, 1362);
        c.fillText(new Date().getFullYear() + " 年圣诞节", 600, 1432);
        cv.toBlob(done, "image/png");
      };
      img.src = url;
    }) });
    $("saveBtn").textContent = works.length > 1 ? "下载全部 " + works.length + " 张纪念图" : "下载纪念图";
  }

  function checkReward() {
    var tiers = CFG.rewardTiers;
    for (var i = 0; i < tiers.length; i++) {
      if (score >= tiers[i].score && !rewarded[i]) {
        rewarded[i] = true; topTier = Math.max(topTier, i);
        hangGift(); return;
      }
    }
  }
  // 礼物不打断游戏：从上方飞到圣诞树上挂起来，提示文字自己淡出
  function hangGift() {
    var g = CFG.gifts, n;
    if (g.length > 1) { do { n = Math.floor(Math.random() * g.length); } while (n === lastGift); } else n = 0;
    lastGift = n;
    var slot = SLOTS[hung.length % SLOTS.length], extra = Math.floor(hung.length / SLOTS.length);
    hung.push({ img: giftImgs[n], name: g[n].name, sx: slot[0] + extra * 3, sy: slot[1] + extra * 3, t: 0, ph: Math.random() * 6 });
    $("giftNum").textContent = hung.length;
    toast("🎁 获得「" + g[n].name + "」，挂上圣诞树啦！");
    playReward();
  }

  // ---------- 游戏逻辑 ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function spawnStar() {
    var st = CFG.speedStages[stage], r = Math.random(), kind = "star";
    if (r < st.snowChance) kind = "snow"; else if (r < st.snowChance + CFG.stars.bigChance) kind = "big";
    var base = (kind === "snow" ? CFG.snowflake.sizeRatio : CFG.stars.sizeRatio) * U * (0.9 + Math.random() * 0.3);
    var size = kind === "big" ? base * CFG.stars.bigScale : base;
    stars.push({
      kind: kind, value: kind === "big" ? CFG.stars.bigValue : 1,
      x: size + Math.random() * (W - size * 2), y: -size, size: size,
      vy: st.speed * H * (0.9 + Math.random() * 0.2) * (kind === "big" ? CFG.stars.bigSpeedFactor : 1),
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * (kind === "snow" ? 1.2 : 2)
    });
  }

  function floatText(x, y, text, color) { floaters.push({ x: x, y: y, text: text, color: color, t: 0 }); }

  function hitSnow(s, p) {
    p.flash = 0.6;
    var lose = Math.min(score, CFG.snowflake.penalty);
    score -= lose; jarCount = Math.max(0, jarCount - lose);
    $("scoreNum").textContent = score;
    burst(s.x, s.y, "#9fd8ff", 22, 1.2);
    floatText(s.x, s.y, "-" + lose + " 哎呀！", "#ff7b7b");
    shake = 0.3; playOops();
  }

  function catchStar(s, p) {
    s.t = 0; s.fx = s.x; s.fy = s.y; s.color = p.color;
    p.flash = 1;
    score += s.value; $("scoreNum").textContent = score;
    var big = s.kind === "big";
    burst(s.x, s.y, p.color, big ? 40 : 18, big ? 1.5 : 1);
    if (big) { burst(s.x, s.y, "#ffd23f", 20, 1.3); floatText(s.x, s.y, "+" + s.value + " 大金星！", "#ffd23f"); playBig(); }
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
      if (f.t >= 1) { flyers.splice(i, 1); jarCount += f.value; burst(tx, ty, "#fff6b0", 6, 0.5); }
    }
    // 飘字、挂在树上的礼物、屏幕抖动
    for (i = floaters.length - 1; i >= 0; i--) { floaters[i].t += dt; if (floaters[i].t > 1) floaters.splice(i, 1); }
    hung.forEach(function (h) { if (h.t < 1) { h.t = Math.min(1, h.t + dt / 1.1); if (h.t >= 1) { var q = treePt(h.sx, h.sy); burst(q.x, q.y, "#ffd23f", 20, 0.8); } } });
    shake = Math.max(0, shake - dt);
    if (state !== "playing") return;

    gameTime += dt; updateTimeText();
    if (CFG.durationSeconds > 0 && gameTime >= CFG.durationSeconds) { endGame(); return; }

    var ns = Math.min(CFG.speedStages.length - 1, Math.floor(gameTime / stageLen()));
    if (ns !== stage) { stage = ns; toast("⚡ 第 " + (stage + 1) + " 档：" + CFG.speedStages[stage].name); }

    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnStar(); spawnTimer = CFG.speedStages[stage].interval; }

    var act = activeParts();
    for (i = stars.length - 1; i >= 0; i--) {
      var s = stars[i];
      s.y += s.vy * dt; s.rot += s.vr * dt;
      if (s.y - s.size > H) { stars.splice(i, 1); continue; }
      for (var j = 0; j < act.length; j++) {
        var p = act[j];
        if (partAlpha(p) < 0.3) continue;
        var isSnow = s.kind === "snow";
        var dx = s.x - p.x, dy = s.y - p.y, r = ringR(p) * CFG.ring.hitScale * (isSnow ? 0.85 : 1) + s.size * (isSnow ? 0.35 : 0.5);
        if (dx * dx + dy * dy < r * r) { stars.splice(i, 1); if (isSnow) hitSnow(s, p); else catchStar(s, p); break; }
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
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake * 3, (Math.random() - 0.5) * 10 * shake * 3);
    // 背景雪（装饰，碰了没事，比较小）
    ctx.fillStyle = "rgba(255,255,255,.8)";
    snow.forEach(function (s) { ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); });
    drawHung();
    drawJar();
    stars.forEach(function (s) {
      if (s.kind === "snow") drawSnowflake(s.x, s.y, s.size * 0.5, s.rot);
      else if (s.kind === "big") drawBigStar(s.x, s.y, s.size * 0.5, s.rot);
      else drawStar(s.x, s.y, s.size * 0.5, s.rot, 1, 0.5);
    });
    flyers.forEach(function (f) {
      var sc = 1 + Math.sin(Math.min(1, f.t) * Math.PI) * 0.5;
      drawStar(f.x, f.y, f.size * 0.5, f.rot + f.t * 6, sc * (1 - f.t * 0.5), 0.9);
    });
    floaters.forEach(function (f) {
      ctx.globalAlpha = 1 - f.t; ctx.font = "800 " + Math.max(16, U * 0.045) + "px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(f.text, f.x, f.y - f.t * U * 0.1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - f.t * U * 0.1);
    });
    ctx.globalAlpha = 1;
    particles.forEach(function (q) {
      ctx.globalAlpha = 1 - q.life / q.max; ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (state === "playing" || state === "waiting" || state === "ready" || state === "end") {
      activeParts().forEach(drawPart);
    }
    ctx.restore();
  }

  // 树的 100×100 坐标 -> 屏幕坐标（与 SVG 的 xMidYMax meet 一致）
  function treePt(x, y) { var s = U / 100; return { x: (W - 100 * s) / 2 + x * s, y: H - 100 * s + y * s }; }

  function drawHung() {
    var s = U / 100, size = 10 * s, tm = now();
    hung.forEach(function (h) {
      var end = treePt(h.sx, h.sy), x, y, sc = 1, rot = 0;
      if (h.t < 1) {
        var e = h.t * h.t * (3 - 2 * h.t), st = { x: W / 2, y: H * 0.22 };
        x = lerp(st.x, end.x, e); y = lerp(st.y, end.y, e) - Math.sin(h.t * Math.PI) * U * 0.1; sc = lerp(3, 1, e); rot = (1 - e) * 0.6;
      } else { x = end.x; y = end.y; rot = Math.sin(tm * 1.5 + h.ph) * 0.08; }
      var a = Math.min(1, h.t * 4);
      ctx.save(); ctx.globalAlpha = a;
      if (h.t >= 1) { // 挂绳
        ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - size * 0.9); ctx.lineTo(x, y - size * 0.5); ctx.stroke();
      }
      ctx.translate(x, y - size * 0.1); ctx.rotate(rot); ctx.scale(sc, sc);
      var g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.9);
      g.addColorStop(0, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size * 0.9, 0, 6.283); ctx.fill();
      if (h.img.complete && h.img.naturalWidth) ctx.drawImage(h.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    });
  }

  function drawBigStar(x, y, r, rot) {
    var tm = now();
    var g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 3);
    g.addColorStop(0, "rgba(255,190,60,.85)"); g.addColorStop(1, "rgba(255,150,40,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(tm * 1.5);
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = "round";
    for (var i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r * 1.3, 0); ctx.lineTo(r * 1.9 + Math.sin(tm * 6 + i) * r * 0.15, 0); ctx.stroke(); }
    ctx.restore();
    starPath(x, y, r, rot);
    var fg = ctx.createLinearGradient(x, y - r, x, y + r); fg.addColorStop(0, "#fff7a8"); fg.addColorStop(1, "#ffb300");
    ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.14); ctx.strokeStyle = "#ff7a00"; ctx.lineJoin = "round"; ctx.stroke();
  }

  function drawSnowflake(x, y, r, rot) {
    var g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.8);
    g.addColorStop(0, "rgba(140,210,255,.55)"); g.addColorStop(1, "rgba(140,210,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.lineCap = "round";
    [["rgba(20,60,110,.8)", r * 0.28], ["#e6f6ff", r * 0.16]].forEach(function (st) { // 深色描边 + 浅色冰晶，背景亮暗都看得见
      ctx.strokeStyle = st[0]; ctx.lineWidth = st[1];
      for (var i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r, 0);
        ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.8, r * 0.28); ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.8, -r * 0.28);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // ---------- 主循环 ----------
  var lastT = now();
  function frame() {
    var t = now(), dt = Math.min(0.05, t - lastT); lastT = t;
    if (mode === "camera" && landmarker && (state === "waiting" || state === "ready" || state === "playing")) {
      detect();
    }
    updateParts(dt);
    if (state === "waiting") {
      if (visibleBits.left && visibleBits.right) readyFrames++; else readyFrames = Math.max(0, readyFrames - 2);
      if (readyFrames > 8) { state = "ready"; readyTimer = 1.4; banner("准备好了，开始接星星！"); playReady(); }
    } else if (state === "ready") {
      readyTimer -= dt; if (readyTimer <= 0) begin();
    }
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- 备用玩法：鼠标/手指 ----------
  var touching = false;
  function movePointer(e) {
    if (e.pointerType !== "mouse") touching = e.type !== "pointerup" && e.type !== "pointercancel";
    if (mode !== "pointer" && !touching) return;
    if (mode === "camera" && e.type === "pointerdown" && (state === "waiting" || state === "ready")) begin();
    pointerPart.x = e.clientX; pointerPart.y = e.clientY;
  }
  canvas.addEventListener("pointermove", movePointer);
  canvas.addEventListener("pointerdown", movePointer);
  canvas.addEventListener("pointerup", movePointer);
  canvas.addEventListener("pointercancel", movePointer);

  function startPointerMode() {
    unlockAudio();
    camSession++; // 作废还在加载中的摄像头流程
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
    if (mode === "camera") { state = "waiting"; readyFrames = 0; showPanel(null); banner("请让两只手都出现在画面里"); }
    else begin();
  });
  $("saveBtn").addEventListener("click", function () { NY.downloadWorks(works, "圣诞接星星"); });
  $("endBtn").addEventListener("click", endGame);
  $("muteBtn").addEventListener("click", function () {
    muted = !muted; $("muteBtn").textContent = muted ? "🔇" : "🔊";
    if (musicGain) musicGain.gain.value = muted ? 0 : CFG.music.volume * 0.35;
  });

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
