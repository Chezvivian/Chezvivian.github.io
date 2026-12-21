// 每一关的体感 / 吹气小游戏。
// ES.runGame(host, level, wordsById) 返回 Promise：{ results:[{wordId, ok}], okCount, total, passed }，被取消时返回 null。
// 摄像头 / 姿态模型不可用时自动切换成点屏幕玩；每个游戏都有点击或触摸的备用操作。
(function (ES) {
  var M = ES.media, $ = ES.$;
  var W = 960, H = 720;

  var imgCache = {};
  function getImg(src) {
    if (!imgCache[src]) { var i = new Image(); i.src = src; imgCache[src] = i; }
    return imgCache[src];
  }
  var EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  function drawBalloon(ctx, color, x, y, s, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = "rgba(60,60,60,.55)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.5); ctx.bezierCurveTo(x - 14, y + s * 0.7, x + 14, y + s * 0.85, x, y + s * 1.05); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x, y, s * 0.42, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.48); ctx.lineTo(x - 9, y + s * 0.58); ctx.lineTo(x + 9, y + s * 0.58); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.45)";
    ctx.beginPath(); ctx.ellipse(x - s * 0.15, y - s * 0.18, s * 0.08, s * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawVisual(ctx, v, x, y, s, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    if (v.img) {
      var im = getImg(v.img);
      if (im.complete && im.naturalWidth) ctx.drawImage(im, x - s / 2, y - s / 2, s, s);
    } else if (v.color) {
      ctx.fillStyle = v.color; ctx.beginPath(); ctx.arc(x, y, s * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (v.count) {
      ctx.fillStyle = "#ff8a65";
      for (var i = 0; i < v.count; i++) { ctx.beginPath(); ctx.arc(x + (i - (v.count - 1) / 2) * s * 0.22, y, s * 0.09, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.font = Math.round(s * 0.8) + "px " + EMOJI_FONT;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(v.emoji || "❓", x, y + s * 0.04);
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function bigText(ctx, text, x, y, size, color) {
    ctx.save();
    ctx.font = "800 " + size + "px system-ui,'Microsoft YaHei',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 8; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.strokeText(text, x, y);
    ctx.fillStyle = color || "#37474f"; ctx.fillText(text, x, y);
    ctx.restore();
  }

  /* ================= 游戏运行器 ================= */
  ES.runGame = function (host, level, wordsById) {
    var g = level.game;
    var wordList = level.words.map(function (id) { return wordsById[id]; });
    return new Promise(function (resolve) {
      host.innerHTML =
        '<div class="gstage touch" id="gstage">' +
        '<video id="gvideo" playsinline muted></video>' +
        '<canvas id="gcanvas" width="' + W + '" height="' + H + '"></canvas>' +
        '<div class="gtop"><div class="gtext" id="gtext"></div><div class="ghint">' + ES.esc(g.hint) + '</div></div>' +
        '<div class="gstatus" id="gstatus"></div>' +
        '<div class="gextra" id="gextra"></div>' +
        '<div class="gtools"><button class="btn small" id="gagain">🔊 再听一次</button>' +
        '<button class="btn small" id="gmode"></button>' +
        '<button class="btn small ghost" id="gskip">跳过这题</button></div></div>';
      var stage = $("#gstage", host), video = $("#gvideo", host), canvas = $("#gcanvas", host), ctx = canvas.getContext("2d");
      var elText = $("#gtext", host), elStatus = $("#gstatus", host), elExtra = $("#gextra", host), btnMode = $("#gmode", host);

      var cancelled = false, raf = 0, last = performance.now(), statusTimer = 0, userTouch = false, settingUp = false;
      var results = [], idx = 0, rounds = (g.rounds ? g.rounds.slice() : ES.shuffle(level.words));
      var particles = [];

      var R = {
        W: W, H: H, g: g, mode: "touch", lm: null, hands: [], scale: 240, time: 0, round: null, wordList: wordList,
        status: setStatus, drawVisual: drawVisual, drawBalloon: drawBalloon, roundRect: roundRect, bigText: bigText, dist: dist,
        lmPx: function (i) {
          var p = R.lm && R.lm[i];
          if (!p || (p.visibility !== undefined && p.visibility < 0.3)) return null;
          return { x: (1 - p.x) * W, y: p.y * H, nx: p.x, ny: p.y };
        },
        burst: function (x, y, color) {
          for (var i = 0; i < 16; i++) {
            var a = Math.random() * 6.283, sp = 120 + Math.random() * 260;
            particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0.8, c: color || ["#ffca28", "#ef5350", "#66bb6a", "#42a5f5"][i % 4] });
          }
        },
        finishRound: function (ok) {
          var r = R.round;
          if (!r || r.done) return;
          r.done = true;
          results.push({ wordId: r.word.id, ok: ok });
          if (ok) { M.ding(); elText.textContent = "✔ " + r.word.text + "  " + r.word.zh; }
          else { M.oops(); elText.textContent = "没关系，是 " + r.word.text + "（" + r.word.zh + "）"; M.speak(r.word.text, r.word.audio); }
          setTimeout(function () { idx++; startRound(); }, ok ? 1400 : 2200);
        }
      };
      var game = TYPES[g.type](R);

      function setStatus(msg, ms) {
        elStatus.textContent = msg || "";
        elStatus.style.display = msg ? "block" : "none";
        clearTimeout(statusTimer);
        if (msg && ms) statusTimer = setTimeout(function () { elStatus.style.display = "none"; }, ms);
      }
      function setMode(m) {
        R.mode = m;
        stage.classList.toggle("cam", m === "camera");
        stage.classList.toggle("touch", m !== "camera");
        btnMode.textContent = m === "camera" ? "👆 改用点屏幕" : "📷 用摄像头玩";
        if (game.onMode) game.onMode(m);
      }
      async function setupCamera() {
        if (settingUp) return;
        settingUp = true; userTouch = false;
        setStatus("正在打开摄像头…");
        var ok = false;
        try {
          await M.startCamera(video);
          setStatus("正在准备姿态小助手…（第一次要等一会儿，需要联网）");
          await M.loadPose();
          ok = true;
        } catch (e) {
          M.stopCamera(video);
          setStatus("摄像头或小助手不可用，改用点屏幕玩 👆", 4000);
        }
        settingUp = false;
        if (cancelled) { M.stopCamera(video); return; }
        if (ok && !userTouch) { M.resetDetect(); setMode("camera"); setStatus(""); }
        else { M.stopCamera(video); setMode("touch"); if (ok) setStatus(""); }
      }

      function promptText(w) {
        if (g.prompt) return g.prompt.replace("{text}", w.text);
        return w.text.charAt(0).toUpperCase() + w.text.slice(1) + "!";
      }
      function playPrompt() { var r = R.round; if (r) M.speak(promptText(r.word), g.prompt ? null : r.word.audio); }

      function startRound() {
        if (cancelled) return;
        if (idx >= rounds.length) return finish();
        var w = wordsById[rounds[idx]];
        R.round = { idx: idx, word: w, t: 0, done: false, missed: false, replayed: false };
        elText.textContent = "第 " + (idx + 1) + " / " + rounds.length + " 题 · 听一听 👂";
        game.startRound(R.round);
        playPrompt();
      }
      function finish() {
        var okCount = results.filter(function (r) { return r.ok; }).length;
        cleanup();
        resolve({ results: results, okCount: okCount, total: results.length, passed: okCount >= g.passMin });
      }
      function cleanup() {
        cancelled = true;
        cancelAnimationFrame(raf);
        clearTimeout(statusTimer);
        M.stopCamera(video);
        M.releaseMic();
        M.stopSpeak();
        ES._cancelGame = null;
      }
      ES._cancelGame = function () { if (!cancelled) { cleanup(); resolve(null); } };

      function updatePose() {
        R.lm = M.detect(video);
        var hs = [];
        [[20, 16], [19, 15]].forEach(function (pr) {
          var p = R.lmPx(pr[0]) || R.lmPx(pr[1]);
          if (p) hs.push(p);
        });
        R.hands = hs;
        var a = R.lmPx(11), b = R.lmPx(12), e1 = R.lmPx(7), e2 = R.lmPx(8), s = 240;
        if (a && b) s = dist(a, b); else if (e1 && e2) s = dist(e1, e2) * 2.4;
        R.scale = Math.max(120, Math.min(450, s));
      }

      function tick(now) {
        if (cancelled) return;
        raf = requestAnimationFrame(tick);
        var dt = Math.min(0.05, (now - last) / 1000); last = now;
        R.time += dt;
        if (R.mode === "camera") updatePose(); else { R.hands = []; R.lm = null; }
        var r = R.round;
        if (r && !r.done) {
          r.t += dt;
          if (r.t > 9 && !r.replayed) { r.replayed = true; playPrompt(); }
          if (r.t > (g.timeout || 25)) R.finishRound(false);
        }
        ctx.clearRect(0, 0, W, H);
        game.update(dt);
        game.draw(ctx);
        // 粒子
        particles = particles.filter(function (p) { return p.life > 0; });
        particles.forEach(function (p) {
          p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
          ctx.globalAlpha = Math.max(0, p.life / 0.8); ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        });
        // 手的光圈
        if (R.mode === "camera") {
          R.hands.forEach(function (h) {
            ctx.strokeStyle = "rgba(255,193,7,.95)"; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(h.x, h.y, 26, 0, 6.283); ctx.stroke();
          });
        }
      }

      canvas.addEventListener("pointerdown", function (e) {
        var rc = canvas.getBoundingClientRect();
        var x = (e.clientX - rc.left) * W / rc.width, y = (e.clientY - rc.top) * H / rc.height;
        M.unlockAudio();
        if (game.onPointer && R.round && !R.round.done) game.onPointer(x, y);
      });
      $("#gagain", host).onclick = function () { playPrompt(); };
      $("#gskip", host).onclick = function () { if (R.round && !R.round.done) R.finishRound(false); };
      btnMode.onclick = function () {
        if (R.mode === "camera") { userTouch = true; M.stopCamera(video); setMode("touch"); }
        else setupCamera();
      };

      // 启动
      if (game.setup) game.setup(elExtra);
      setMode("touch");
      raf = requestAnimationFrame(tick);
      (async function () {
        await setupCamera();
        if (cancelled) return;
        setStatus("准备好啦！", 1200);
        await ES.sleep(900);
        startRound();
      })();
    });
  };

  /* ================= 1 问候：挥手 ================= */
  function waveGame(R) {
    var hist = [[], []], btn;
    function waving(arr, a) {
      var dir = 0, ext = arr[0].x, rev = 0;
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i].x;
        if (dir >= 0 && x < ext - a) { if (dir === 1) rev++; dir = -1; ext = x; }
        else if (dir <= 0 && x > ext + a) { if (dir === -1) rev++; dir = 1; ext = x; }
        else if (dir === 1 && x > ext) ext = x;
        else if (dir === -1 && x < ext) ext = x;
      }
      return rev;
    }
    return {
      setup: function (el) {
        el.innerHTML = '<button class="btn big" id="gwave">👋 挥挥手</button>';
        btn = el.firstChild;
        btn.onclick = function () { if (R.round && !R.round.done) R.finishRound(true); };
      },
      onMode: function (m) { if (btn) btn.style.display = m === "camera" ? "none" : "inline-block"; },
      startRound: function () { hist = [[], []]; },
      update: function () {
        if (R.mode !== "camera" || !R.round || R.round.done) return;
        var now = R.time, pairs = [[15, 13], [16, 14]];
        pairs.forEach(function (pr, k) {
          var wr = R.lmPx(pr[0]), el = R.lmPx(pr[1]);
          var arr = hist[k];
          if (!wr || !el) { hist[k] = []; return; }
          arr.push({ t: now, x: wr.nx, up: wr.y < el.y });
          while (arr.length && now - arr[0].t > 1.8) arr.shift();
          if (arr.length > 6 && arr[arr.length - 1].up && waving(arr, 0.025) >= 3) R.finishRound(true);
        });
      },
      draw: function (ctx) {
        var cam = R.mode === "camera", t = R.time;
        var x = cam ? W - 120 : W / 2, y = cam ? 130 : H / 2 - 20, s = cam ? 150 : 320;
        R.drawVisual(ctx, { emoji: "🐻" }, x, y + Math.sin(t * 3) * 6, s);
        if (R.round && R.round.done) {
          var txt = R.round.word.text.charAt(0).toUpperCase() + R.round.word.text.slice(1) + "!";
          R.bigText(ctx, txt, x - (cam ? 40 : 0), y + s * 0.65, cam ? 44 : 64, "#ef6c00");
        }
      }
    };
  }

  /* ================= 2 颜色气球 / 4 动物：伸手碰 ================= */
  function touchGame(R) {
    var items = [], isBalloon = R.g.style === "balloon";
    function pos(it) {
      return { x: it.x + (isBalloon ? Math.sin(R.time * 1.6 + it.ph) * 16 : 0), y: it.y + (isBalloon ? Math.sin(R.time * 2 + it.ph) * 18 : Math.sin(R.time * 2 + it.ph) * 4) };
    }
    function choose(it) {
      if (it.state !== 0 || !R.round || R.round.done) return;
      var p = pos(it);
      if (it.word === R.round.word) {
        it.state = 1; R.burst(p.x, p.y, it.word.visual.color);
        R.finishRound(!R.round.missed);
      } else { it.state = 2; R.round.missed = true; M.oops(); }
    }
    return {
      startRound: function (r) {
        var pool;
        if (isBalloon) pool = [r.word].concat(ES.shuffle(R.wordList.filter(function (w) { return w !== r.word; })).slice(0, (R.g.choices || 4) - 1));
        else pool = R.wordList.slice();
        pool = ES.shuffle(pool);
        var n = pool.length;
        items = pool.map(function (w, i) {
          var x, y;
          if (isBalloon) { x = W * (0.14 + 0.72 * i / Math.max(1, n - 1)); y = H * (0.45 + (i % 2 ? 0.1 : -0.06)); }
          else { x = W * (0.2 + 0.3 * (i % 3)); y = H * (i < 3 ? 0.3 : 0.72); }
          return { word: w, x: x, y: y, size: isBalloon ? 170 : 200, state: 0, dwell: 0, ph: Math.random() * 6 };
        });
      },
      update: function (dt) {
        if (!R.round || R.round.done) return;
        items.forEach(function (it) {
          if (it.state !== 0) return;
          var p = pos(it), hit = R.hands.some(function (h) { return dist(h, p) < it.size * 0.5; });
          it.dwell = hit ? it.dwell + dt : Math.max(0, it.dwell - dt * 2);
          if (it.dwell >= 0.3) choose(it);
        });
      },
      draw: function (ctx) {
        items.forEach(function (it) {
          var p = pos(it);
          if (it.state === 1 && !R.round.done) return;
          var a = it.state === 2 ? 0.3 : 1;
          if (isBalloon) {
            if (it.state === 1) return;
            R.drawBalloon(ctx, it.word.visual.color, p.x, p.y, it.size, a);
          } else {
            ctx.save(); ctx.globalAlpha = a;
            ctx.fillStyle = "rgba(255,255,255,.82)";
            R.roundRect(ctx, p.x - it.size / 2, p.y - it.size / 2, it.size, it.size, 36); ctx.fill();
            ctx.restore();
            R.drawVisual(ctx, it.word.visual, p.x, p.y, it.size * 0.8, a);
          }
          if (it.dwell > 0 && it.state === 0) {
            ctx.strokeStyle = "#ffb300"; ctx.lineWidth = 10;
            ctx.beginPath(); ctx.arc(p.x, p.y, it.size * 0.56, -1.57, -1.57 + 6.283 * Math.min(1, it.dwell / 0.3)); ctx.stroke();
          }
        });
      },
      onPointer: function (x, y) {
        for (var i = items.length - 1; i >= 0; i--) {
          var p = pos(items[i]);
          if (dist({ x: x, y: y }, p) < items[i].size * 0.55) { choose(items[i]); return; }
        }
      }
    };
  }

  /* ================= 3 数字泡泡：拍手 / 吹气 / 点一点 ================= */
  function countGame(R) {
    var mode = "tap", userChose = false, elExtra, noise = 0.01, blowing = false, blowT = 0, apart = true, lastEvt = -9, level = 0;
    function setMode(m, byUser) {
      if (m === "clap" && R.mode !== "camera") { R.status("拍手需要摄像头，试试吹气或点一点", 2500); return; }
      if (m === "blow") {
        M.getMic().then(function () { mode = "blow"; userChose = userChose || byUser; render(); })
          .catch(function () { R.status("麦克风不可用，试试拍手或点一点", 2500); });
        return;
      }
      mode = m; userChose = userChose || byUser; render();
    }
    function render() {
      if (!elExtra) return;
      elExtra.innerHTML =
        '<div class="modes">' +
        [["clap", "👏 拍手"], ["blow", "🌬️ 吹气"], ["tap", "👆 点一点"]].map(function (m) {
          return '<button class="btn small' + (mode === m[0] ? " on" : "") + '" data-m="' + m[0] + '">' + m[1] + "</button>";
        }).join("") + "</div>" +
        (mode === "tap" ? '<button class="btn big" id="gtap">👏 点一下</button>' : "");
      Array.prototype.forEach.call(elExtra.querySelectorAll("[data-m]"), function (b) { b.onclick = function () { setMode(b.dataset.m, true); }; });
      var tap = elExtra.querySelector("#gtap");
      if (tap) tap.onclick = function () { event(); };
    }
    function event() {
      var r = R.round;
      if (!r || r.done || r.over) return;
      r.count++;
      r.bubbles.push(R.time);
      M.beep(400 + r.count * 90, 0.12, "triangle", 0.2);
      lastEvt = R.time;
      if (r.count > r.n) { r.over = true; r.overT = 1.6; r.missed = true; M.oops(); }
      else if (r.count === r.n) r.confirm = 1.3;
      else r.confirm = 0;
    }
    return {
      setup: function (el) { elExtra = el; render(); },
      onMode: function (m) {
        if (m === "camera" && !userChose && mode === "tap") { mode = "clap"; render(); }
        if (m !== "camera" && mode === "clap") { mode = "tap"; render(); }
      },
      startRound: function (r) { r.n = r.word.value; r.count = 0; r.bubbles = []; r.confirm = 0; r.over = false; r.overT = 0; apart = true; },
      update: function (dt) {
        var r = R.round;
        if (mode === "blow") level = M.micLevel(); else level = 0;
        if (!r || r.done) return;
        if (r.over) { r.overT -= dt; if (r.overT <= 0) { r.over = false; r.count = 0; r.bubbles = []; r.confirm = 0; } return; }
        if (mode === "clap" && R.mode === "camera") {
          var a = R.lmPx(15), b = R.lmPx(16);
          if (a && b) {
            var d = dist(a, b);
            if (d < 0.38 * R.scale) { if (apart && R.time - lastEvt > 0.25) { apart = false; event(); } }
            else if (d > 0.7 * R.scale) apart = true;
          }
        } else if (mode === "blow") {
          var thr = Math.max(0.05, noise * 4);
          if (level < thr) noise = noise * 0.98 + level * 0.02;
          if (!blowing && level > thr) { blowT += dt; if (blowT > 0.06) { blowing = true; if (R.time - lastEvt > 0.35) event(); } }
          else if (level < thr * 0.6) { blowing = false; blowT = 0; }
          else if (!blowing && level <= thr) blowT = 0;
        }
        if (r.confirm > 0 && r.count === r.n) { r.confirm -= dt; if (r.confirm <= 0) R.finishRound(!r.missed); }
      },
      draw: function (ctx) {
        var r = R.round; if (!r) return;
        var n = Math.max(r.count, 0);
        for (var i = 0; i < r.bubbles.length; i++) {
          var age = R.time - r.bubbles[i], sc = Math.min(1, age * 5);
          var x = W / 2 + (i - (r.bubbles.length - 1) / 2) * 130, y = H * 0.36 - Math.min(age, 1) * 8;
          ctx.save(); ctx.globalAlpha = 0.9;
          var gr = ctx.createRadialGradient(x - 15, y - 15, 5, x, y, 60 * sc);
          gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#4fc3f7");
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 58 * sc, 0, 6.283); ctx.fill();
          ctx.restore();
          if (sc >= 1) R.bigText(ctx, String(i + 1), x, y, 44, "#0277bd");
        }
        if (r.over) R.bigText(ctx, "😮 太多啦，再来一次", W / 2, H * 0.58, 52, "#e65100");
        else if (r.done) R.bigText(ctx, r.word.text + "!", W / 2, H * 0.58, 64, "#2e7d32");
        else if (!n) R.bigText(ctx, mode === "clap" ? "👏" : mode === "blow" ? "🌬️" : "👆", W / 2, H * 0.36, 110, "#555");
        if (mode === "blow") {
          ctx.fillStyle = "rgba(255,255,255,.8)"; R.roundRect(ctx, W / 2 - 200, H - 70, 400, 26, 13); ctx.fill();
          ctx.fillStyle = "#29b6f6"; R.roundRect(ctx, W / 2 - 200, H - 70, Math.max(8, Math.min(1, level * 6) * 400), 26, 13); ctx.fill();
        }
      }
    };
  }

  /* ================= 5 身体指令：摸对应部位 ================= */
  var FIG = {
    eye: [{ x: 425, y: 245, r: 42 }, { x: 535, y: 245, r: 42 }],
    nose: [{ x: 480, y: 298, r: 36 }],
    mouth: [{ x: 480, y: 358, r: 50 }],
    ear: [{ x: 330, y: 285, r: 46 }, { x: 630, y: 285, r: 46 }],
    hand: [{ x: 300, y: 540, r: 62 }, { x: 660, y: 540, r: 62 }],
    head: [{ x: 480, y: 270, r: 155 }]
  };
  var FIG_ORDER = ["eye", "nose", "mouth", "ear", "hand", "head"];

  function bodyGame(R) {
    function targets(part) {
      var P = R.lmPx, s = R.scale, out = [];
      function add(p, k, dy) { if (p) out.push({ x: p.x, y: p.y + (dy || 0) * s, r: k * s }); }
      if (part === "nose") add(P(0), 0.32);
      else if (part === "eye") { add(P(2), 0.3); add(P(5), 0.3); }
      else if (part === "ear") { add(P(7), 0.36); add(P(8), 0.36); }
      else if (part === "mouth") { var a = P(9), b = P(10); if (a && b) out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 0.32 * s }); else add(P(0), 0.32, 0.18); }
      else if (part === "head") add(P(0), 0.55, -0.35);
      return out;
    }
    function handsOk(part) {
      var P = R.lmPx;
      if (part === "hand") {
        var a = P(15), b = P(16);
        return !!(a && b && dist(a, b) < 0.5 * R.scale);
      }
      var tg = targets(part);
      var pts = [P(19), P(20), P(15), P(16)].filter(Boolean);
      return pts.some(function (p) { return tg.some(function (t) { return dist(p, t) < t.r; }); });
    }
    function drawFigure(ctx, hint) {
      ctx.save();
      ctx.fillStyle = "#81d4fa"; R.roundRect(ctx, 350, 430, 260, 290, 40); ctx.fill();
      ctx.strokeStyle = "#ffd9b3"; ctx.lineWidth = 36; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(360, 470); ctx.lineTo(300, 540); ctx.moveTo(600, 470); ctx.lineTo(660, 540); ctx.stroke();
      ctx.fillStyle = "#ffd9b3";
      [[300, 540], [660, 540], [330, 285], [630, 285]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], c[1] > 500 ? 50 : 34, 0, 6.283); ctx.fill(); });
      ctx.beginPath(); ctx.arc(480, 270, 150, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#5d4037"; ctx.beginPath(); ctx.arc(480, 270, 150, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
      ctx.fillStyle = "#ffd9b3"; ctx.beginPath(); ctx.ellipse(480, 215, 140, 32, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#fff"; [425, 535].forEach(function (x) { ctx.beginPath(); ctx.ellipse(x, 245, 30, 24, 0, 0, 6.283); ctx.fill(); });
      ctx.fillStyle = "#263238"; [425, 535].forEach(function (x) { ctx.beginPath(); ctx.arc(x, 247, 13, 0, 6.283); ctx.fill(); });
      ctx.fillStyle = "#f4a97a"; ctx.beginPath(); ctx.ellipse(480, 298, 18, 22, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = "#d84315"; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(480, 340, 40, 0.2, Math.PI - 0.2); ctx.stroke();
      if (hint) {
        var pulse = 6 + Math.sin(R.time * 8) * 4;
        ctx.strokeStyle = "#ffb300"; ctx.lineWidth = 8;
        FIG[hint].forEach(function (c) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r + pulse, 0, 6.283); ctx.stroke(); });
      }
      ctx.restore();
    }
    return {
      startRound: function (r) { r.hold = 0; },
      update: function (dt) {
        var r = R.round;
        if (!r || r.done || R.mode !== "camera") return;
        if (handsOk(r.word.bodyPart)) r.hold += dt; else r.hold = Math.max(0, r.hold - dt);
        if (r.hold >= 0.35) { var p = R.hands[0]; if (p) R.burst(p.x, p.y); R.finishRound(!r.missed); }
      },
      draw: function (ctx) {
        var r = R.round; if (!r) return;
        var part = r.word.bodyPart, hint = !r.done && r.t > 6;
        if (R.mode === "camera") {
          if (hint && part !== "hand") {
            var pulse = 6 + Math.sin(R.time * 8) * 4;
            ctx.strokeStyle = "#ffb300"; ctx.lineWidth = 8;
            targets(part).forEach(function (t) { ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.6 + pulse, 0, 6.283); ctx.stroke(); });
          }
        } else {
          drawFigure(ctx, hint || r.done ? part : null);
        }
        if (r.done) R.bigText(ctx, "Touch your " + r.word.text + "!", W / 2, H - 60, 48, "#2e7d32");
      },
      onPointer: function (x, y) {
        if (R.mode === "camera") return;
        var r = R.round, hit = null;
        FIG_ORDER.some(function (part) {
          return FIG[part].some(function (c) { if (dist({ x: x, y: y }, c) < c.r) { hit = part; return true; } });
        });
        if (!hit) return;
        if (hit === r.word.bodyPart) { R.burst(x, y); R.finishRound(!r.missed); }
        else { r.missed = true; M.oops(); }
      }
    };
  }

  var TYPES = { wave: waveGame, touch: touchGame, count: countGame, body: bodyGame };
})(window.ES);
