// 英语启蒙闯关：界面和每一关的学习流程。内容全部来自 knowledge-graph.json。
(function (ES) {
  var $ = ES.$, esc = ES.esc, M = ES.media, S = ES.store;
  var D = null, byId = {}, token = 0, ctx = null, currentScreen = "start";
  var STEPS = ["听一听", "点一点", "跟我说", "自己说", "小游戏"];

  /* ---------- 基础 ---------- */
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }
  function levelNo(n) { return D.levels.filter(function (l) { return l.id === n; })[0]; }
  function isDone(n) { var l = S.level(n); return !!(l && l.done); }
  function isUnlocked(n) { return n === 1 || isDone(n - 1); }
  function currentLevelNo() {
    for (var i = 0; i < D.levels.length; i++) if (!isDone(D.levels[i].id)) return D.levels[i].id;
    return null;
  }
  function levelItems(l) { return l.words.map(function (id) { return byId[id]; }).concat([byId[l.pattern]]); }
  function cancelAll() {
    token++;
    if (ES._cancelGame) ES._cancelGame();
    if (ctx && ctx.stopListen) ctx.stopListen();
    M.stopSpeak();
  }

  function show(name) {
    if (name !== "level") cancelAll();
    if (name === "map" || name === "start") M.releaseMic();
    currentScreen = name;
    ["start", "map", "level", "parent"].forEach(function (n) { $("#s-" + n).hidden = n !== name; });
    $("#btnBack").hidden = name === "start" || name === "map";
    $("#ttl").textContent = { start: "", map: "学习地图", level: "", parent: "家长进度" }[name];
    window.scrollTo(0, 0);
    if (name === "map") renderMap();
    if (name === "parent") renderParent();
  }
  function renderWho() {
    $("#whoName").textContent = S.isUser() ? "👧 " + S.userName() : "🙂 游客";
    $("#btnLogin").textContent = S.isUser() ? "退出登录" : "🔑 牛牛登录";
    var g = $("#guestNote");
    if (g) g.hidden = S.isUser();
  }

  /* ---------- 登录 ---------- */
  function openLogin() {
    $("#loginErr").textContent = ""; $("#loginPass").value = "";
    $("#loginModal").hidden = false;
    setTimeout(function () { $("#loginPass").focus(); }, 50);
  }
  function doLogin() {
    if (S.login($("#loginPass").value)) {
      $("#loginModal").hidden = true;
      toast("欢迎回来，" + S.userName() + "！");
      afterAccountChange();
    } else $("#loginErr").textContent = "口令不对，再试一次。";
  }
  function afterAccountChange() {
    renderWho();
    if (currentScreen === "level") show("map");
    else if (currentScreen === "map") renderMap();
    else if (currentScreen === "parent") renderParent();
  }

  /* ---------- 学习地图 ---------- */
  function renderMap() {
    var cur = currentLevelNo();
    $("#islands").innerHTML = D.levels.map(function (l, i) {
      var t = byId[l.topic], done = isDone(l.id), open = isUnlocked(l.id), st = S.level(l.id);
      var cls = done ? "lit" : open ? "open" : "locked";
      var sub = done ? "⭐ 已点亮 · 再玩一次" : !open ? "🔒 先完成第 " + (l.id - 1) + " 关" : st && st.attempts ? "再练一次" : (l.id === cur ? "开始 ▶" : "开始 ▶");
      return '<button class="island ' + cls + (l.id === cur ? " now" : "") + '" data-n="' + l.id + '" style="--dy:' + (i % 2 ? 36 : 0) + 'px">' +
        '<span class="isl-em">' + t.emoji + '</span><span class="isl-no">' + l.id + '</span>' +
        '<b>' + esc(t.name) + '</b><small>' + esc(t.en) + '</small><em>' + sub + "</em></button>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll(".island"), function (b) {
      b.onclick = function () {
        var n = +b.dataset.n;
        if (!isUnlocked(n)) { toast("先完成第 " + (n - 1) + " 关（" + levelNo(n - 1).title + "），这座岛才会亮哦"); return; }
        startLevel(n);
      };
    });
    renderWho();
  }

  /* ---------- 关卡流程 ---------- */
  function startLevel(n) {
    cancelAll();
    var l = levelNo(n);
    ctx = { level: l, tok: token, pointOk: 0, pointTotal: 0, stopListen: null };
    show("level");
    $("#ttl").textContent = "第 " + n + " 关 · " + l.title;
    stageIntro();
  }
  function steps(i) {
    return '<div class="steps">' + STEPS.map(function (s, k) { return '<span class="' + (k === i ? "on" : k < i ? "past" : "") + '">' + s + "</span>"; }).join("") + "</div>";
  }
  function body() { return $("#lvBody"); }
  function alive(tok) { return tok === token; }
  function say(it) { return M.speak(it.text, it.audio); }

  /* 1 听一听 */
  function stageIntro() {
    var tok = token, l = ctx.level, cmds = (l.teachCommands || []).map(function (c) {
      return D.commands.filter(function (x) { return x.text === c; })[0];
    }).filter(Boolean);
    var h = steps(0);
    h += '<p class="lead">点一点图片，听英语 👂</p>';
    if (cmds.length) {
      h += '<div class="cmds"><span class="cmd-lab">今天的指令</span>' + cmds.map(function (c) {
        return '<button class="chip" data-k="' + c.id + '">' + c.emoji + " <b>" + esc(c.text) + "</b> " + esc(c.zh) + "</button>";
      }).join("") + "</div>";
    }
    h += '<div class="cards">' + l.words.map(function (id) {
      var w = byId[id];
      return '<button class="card" data-k="' + id + '">' + ES.visualHTML(w.visual) + "<b>" + esc(w.text) + "</b><small>" + esc(w.zh) + "</small></button>";
    }).join("") + "</div>";
    var p = byId[l.pattern];
    h += '<div class="cards"><button class="card wide" data-k="' + p.id + '">' + ES.visualHTML(p.visual) + "<b>" + esc(p.text) + "</b><small>" + esc(p.zh) + "</small></button></div>";
    h += '<div class="nav"><button class="btn big" id="nextBtn">下一步 ➜</button></div>';
    body().innerHTML = h;

    function elOf(k) { return body().querySelector('[data-k="' + k + '"]'); }
    function play(k) {
      var it = byId[k] || D.commands.filter(function (c) { return c.id === k; })[0];
      var el = elOf(k); if (el) el.classList.add("playing");
      if (byId[k]) S.mark(k, "heard");
      return M.speak(it.text, it.audio).then(function () { if (el) el.classList.remove("playing"); });
    }
    Array.prototype.forEach.call(body().querySelectorAll("[data-k]"), function (b) {
      b.onclick = function () { M.unlockAudio(); play(b.dataset.k); };
    });
    $("#nextBtn").onclick = function () { stagePoint(); };
    (async function () {
      var seq = cmds.map(function (c) { return c.id; }).concat(l.words, [l.pattern]);
      await ES.sleep(500);
      for (var i = 0; i < seq.length; i++) {
        if (!alive(tok)) return;
        await play(seq[i]);
        await ES.sleep(350);
      }
    })();
  }

  /* 2 听音指认 */
  function stagePoint() {
    cancelAll(); ctx.tok = token;
    var tok = token, l = ctx.level, words = l.words.map(function (id) { return byId[id]; });
    var reps = words.length <= 3 ? 2 : 1, qs = [];
    for (var r = 0; r < reps; r++) {
      var round = ES.shuffle(words);
      if (qs.length && round[0] === qs[qs.length - 1]) round.push(round.shift());
      qs = qs.concat(round);
    }
    var i = 0;
    function ask() {
      if (!alive(tok)) return;
      if (i >= qs.length) return stageSpeak("repeat");
      var w = qs[i], others = ES.shuffle(words.filter(function (x) { return x !== w; })).slice(0, 2);
      var opts = ES.shuffle([w].concat(others)), missed = false, locked = false;
      body().innerHTML = steps(1) + '<p class="lead">听一听，点一点对的图 👆 <span class="qn">' + (i + 1) + " / " + qs.length + "</span></p>" +
        '<div class="choices">' + opts.map(function (o) {
          return '<button class="choice" data-k="' + o.id + '">' + ES.visualHTML(o.visual) + "</button>";
        }).join("") + '</div><div class="nav"><button class="btn small" id="again">🔊 再听一次</button></div><div class="fb" id="fb"></div>';
      $("#again").onclick = function () { say(w); };
      Array.prototype.forEach.call(body().querySelectorAll(".choice"), function (b) {
        b.onclick = function () {
          if (locked) return;
          M.unlockAudio();
          if (b.dataset.k === w.id) {
            locked = true; b.classList.add("good"); M.ding();
            $("#fb").textContent = "✔ " + w.text + "  " + w.zh;
            ctx.pointTotal++;
            if (!missed) { ctx.pointOk++; S.mark(w.id, "understood"); }
            setTimeout(function () { i++; ask(); }, 1100);
          } else {
            missed = true; M.oops(); b.classList.add("shake");
            setTimeout(function () { b.classList.remove("shake"); }, 500);
            $("#fb").textContent = "再听听看～";
          }
        };
      });
      setTimeout(function () { if (alive(tok)) say(w); }, 350);
    }
    ask();
  }

  /* 3 跟我说 / 4 自己说 */
  function stageSpeak(mode) {
    cancelAll(); ctx.tok = token;
    var tok = token, l = ctx.level, list = l.words.map(function (id) { return byId[id]; }).concat([byId[l.pattern]]), i = 0;
    var abil = mode === "repeat" ? "repeated" : "said", stepNo = mode === "repeat" ? 2 : 3;

    function next() {
      if (ctx.stopListen) ctx.stopListen();
      i++; item();
    }
    function item() {
      if (!alive(tok)) return;
      if (i >= list.length) return mode === "repeat" ? stageSpeak("say") : stageGameIntro();
      var it = list[i], isP = !!it.keys, h = steps(stepNo);
      h += '<p class="lead">' + (mode === "repeat" ? "听一听，跟着说 🗣️" : "看图，自己说说看 💬") + ' <span class="qn">' + (i + 1) + " / " + list.length + "</span></p>";
      if (mode === "repeat") {
        h += '<div class="bigcard">' + ES.visualHTML(it.visual) + '<div class="bigword">' + esc(it.text) + '</div><div class="zh">' + esc(it.zh) + "</div></div>";
      } else {
        var sv = isP ? it.say.visual : it.visual;
        h += '<div class="bigcard">' + ES.visualHTML(sv) + '<div class="zh">' + esc(isP ? it.say.zh : "看图，用英语说说看") + "</div></div>";
      }
      h += '<div class="nav"><button class="btn small" id="model">' + (mode === "repeat" ? "🔊 听示范" : "💡 听答案") + '</button>' +
        '<button class="btn big" id="mic">🎤 我来说</button><button class="btn small ghost" id="skip">跳过 ➜</button></div>' +
        '<div class="spres" id="spres"></div>';
      body().innerHTML = h;
      $("#model").onclick = function () { say(it); };
      $("#skip").onclick = next;
      $("#mic").onclick = function () { M.unlockAudio(); attempt(it); };
      if (mode === "repeat") setTimeout(function () { if (alive(tok)) say(it); }, 300);
      else if (isP && it.say.question) setTimeout(function () { if (alive(tok)) M.speak(it.say.question); }, 300);
    }

    async function attempt(it) {
      var res = $("#spres"), mic = $("#mic"), keys = it.keys || [it.text].concat(it.alts || []);
      M.stopSpeak();
      mic.disabled = true;
      var rec = null, sr = null, url = null, ok = false, heard = false;
      try { rec = await M.startRecording(); } catch (e) { rec = null; }
      if (!alive(tok)) return;
      if (M.canRecognize()) sr = M.recognize(5500);
      res.innerHTML = '<div class="listening">🎤 我在听…说吧！</div>' + (rec || sr ? '<button class="btn small" id="stopRec">说完了</button>' : "");
      var stopped = false;
      function stopAll() { if (stopped) return; stopped = true; if (sr) sr.stop(); }
      ctx.stopListen = function () { stopAll(); if (rec) rec.stop(); ctx.stopListen = null; };
      var sb = $("#stopRec"); if (sb) sb.onclick = stopAll;
      var out = { transcripts: [], error: null };
      if (sr) out = await sr.done;
      else if (rec) await new Promise(function (r) { var tm = setTimeout(r, 4000); if (sb) sb.onclick = function () { clearTimeout(tm); r(); }; });
      if (!alive(tok)) return;
      if (rec) url = await rec.stop();
      ctx.stopListen = null;
      mic.disabled = false;
      heard = out.transcripts.length > 0;
      ok = sr ? M.matches(out.transcripts, keys) : false;
      var h = "";
      if (ok) {
        S.mark(it.id, abil); M.ding();
        h += '<div class="okmsg">✅ 说得真棒！</div>';
        h += '<div class="nav">' + (url ? '<button class="btn small" id="play">▶ 听听我说的</button>' : "") + '<button class="btn big" id="go">下一个 ➜</button></div>';
      } else {
        h += '<div class="warn">' + (sr ? (heard ? "没听太清楚，没关系。" : "没有听到声音，没关系。") : "这个浏览器不能自动判断发音。") + "</div>" +
          '<div class="parent-confirm"><span>家长确认：</span><button class="btn good" id="yes">✅ 他说出来了</button><button class="btn" id="retry">🔁 再试一次</button></div>' +
          (url ? '<div class="nav"><button class="btn small" id="play">▶ 听听我说的</button></div>' : "");
      }
      res.innerHTML = h;
      if ($("#play")) $("#play").onclick = function () { try { new Audio(url).play(); } catch (e) {} };
      if ($("#go")) $("#go").onclick = next;
      if ($("#yes")) $("#yes").onclick = function () { S.mark(it.id, abil); M.ding(); next(); };
      if ($("#retry")) $("#retry").onclick = function () { res.innerHTML = ""; attempt(it); };
    }
    item();
  }

  /* 5 小游戏 */
  function stageGameIntro() {
    cancelAll(); ctx.tok = token;
    var tok = token, g = ctx.level.game;
    body().innerHTML = steps(4) + '<div class="bigcard"><div class="bigword">' + esc(g.title) + "</div><p class=\"zh\">" + esc(g.hint) + "</p>" +
      '<p class="small-note">会用到摄像头和麦克风（只在本机处理，不上传）。没有也没关系，可以点屏幕玩。</p></div>' +
      '<div class="nav"><button class="btn big" id="goGame">开始游戏 ▶</button></div>';
    $("#goGame").onclick = async function () {
      M.unlockAudio();
      var level = ctx.level, words = {};
      D.words.forEach(function (w) { words[w.id] = w; });
      var res = await ES.runGame(body(), level, words);
      if (!res || !alive(tok)) return;
      finishLevel(res);
    };
  }

  function finishLevel(res) {
    var l = ctx.level, acc = ctx.pointTotal ? ctx.pointOk / ctx.pointTotal : 0;
    res.results.forEach(function (r) { if (r.ok) S.mark(r.wordId, "understood"); });
    var passPoint = acc >= D.passRule.pointAccuracy, passed = passPoint && res.passed;
    var prev = S.level(l.id) || {}, wasDone = !!prev.done;
    if (passed) S.mark(l.pattern, "understood");
    S.setLevel(l.id, { done: wasDone || passed, attempts: (prev.attempts || 0) + 1, bestPoint: Math.max(prev.bestPoint || 0, acc), gameOk: res.okCount, gameTotal: res.total });
    var next = levelNo(l.id + 1);
    var h = '<div class="result ' + (passed ? "win" : "again") + '">';
    if (passed) {
      h += '<div class="trophy">🎉</div><h2>第 ' + l.id + " 关通关！</h2><p>" + esc(byId[l.topic].name) + "岛亮起来啦 ⭐" + (next && !wasDone ? "<br>下一关打开了！" : "") + "</p>";
      M.speak("Great job!");
    } else {
      h += '<div class="trophy">💪</div><h2>再练一次吧</h2><p>没关系，没有惩罚，再来一次就更熟啦。</p>';
      M.speak("Let's try again!");
    }
    h += '<p class="stat">听音指认 ' + ctx.pointOk + " / " + ctx.pointTotal + "　·　小游戏 " + res.okCount + " / " + res.total + "</p>";
    if (!S.isUser()) h += '<p class="small-note">现在是游客，进度只在本次打开期间保留。登录牛牛后才会保存。</p>';
    h += '<div class="nav"><button class="btn" id="rMap">回到地图</button><button class="btn" id="rAgain">再玩一次</button>' +
      (passed && next ? '<button class="btn big" id="rNext">下一关 ▶</button>' : "") + "</div></div>";
    body().innerHTML = h;
    $("#rMap").onclick = function () { show("map"); };
    $("#rAgain").onclick = function () { startLevel(l.id); };
    if ($("#rNext")) $("#rNext").onclick = function () { startLevel(next.id); };
  }

  /* ---------- 家长进度 ---------- */
  function suggestions() {
    var cur = currentLevelNo(), out = [];
    var order = [["heard", "还没听过，先听一听。"], ["understood", "还只是「听过」，需要再练听懂。"], ["repeated", "已经听懂，下一步练跟说。"], ["said", "能跟说了，可以练练看图自己说。"]];
    D.levels.forEach(function (l) {
      if (cur !== null && l.id > cur) return;
      levelItems(l).forEach(function (it) {
        var a = S.item(it.id);
        for (var k = 0; k < order.length; k++) {
          if (!a[order[k][0]]) {
            if (out.length < 8) out.push("第 " + l.id + " 关　「" + it.text + "」" + order[k][1]);
            return;
          }
        }
      });
    });
    return out;
  }
  function renderParent() {
    var el = $("#parentBody"), user = S.isUser();
    var goalHTML = '<div class="panel"><h3>总目标</h3><p>' + esc(D.goal) + "</p>";
    if (!user) {
      el.innerHTML = goalHTML + "</div>" +
        '<div class="panel notice"><b>现在是游客状态。</b><p>游客看不到、也不会修改牛牛的进度。请先登录牛牛，再查看家长进度。</p><button class="btn" id="pLogin">🔑 牛牛登录</button></div>' +
        '<div class="panel"><h3>知识图谱（结构）</h3><div id="kg"></div></div>';
      $("#pLogin").onclick = openLogin;
      ES.renderGraph($("#kg"), D, null, null);
      return;
    }
    var words = D.words, wu = words.filter(function (w) { return S.has(w.id, "understood"); }).length,
      wr = words.filter(function (w) { return S.has(w.id, "repeated"); }).length,
      lit = D.levels.filter(function (l) { return isDone(l.id); }).length, cur = currentLevelNo();
    function bar(n, t) { return '<div class="bar"><i style="width:' + Math.round(100 * n / t) + '%"></i></div>'; }
    var h = goalHTML +
      "<div class=\"meters\"><div>已点亮 " + lit + " / " + D.levels.length + " 座岛" + bar(lit, D.levels.length) + "</div>" +
      "<div>听懂的词 " + wu + " / " + words.length + bar(wu, words.length) + "</div>" +
      "<div>能跟说的词 " + wr + " / " + words.length + bar(wr, words.length) + "</div></div></div>";
    h += '<div class="panel"><h3>当前关卡</h3><p>' + (cur === null ? "🎉 5 关全部点亮，第一版目标达成！" : "第 " + cur + " 关 · " + esc(levelNo(cur).title)) + "</p></div>";
    var sg = suggestions();
    h += '<div class="panel"><h3>下一步建议</h3>' + (sg.length ? "<ul>" + sg.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" : "<p>目前已学内容都不错，继续闯下一关吧！</p>") + "</div>";
    h += '<div class="panel"><h3>每个词和句型的四项能力</h3>';
    D.levels.forEach(function (l) {
      var t = byId[l.topic], st = S.level(l.id);
      h += '<h4>第 ' + l.id + " 关 · " + esc(t.name) + (isDone(l.id) ? " ⭐" : st && st.attempts ? "（再练一次）" : !isUnlocked(l.id) ? "（未解锁）" : "") + "</h4>" +
        '<table class="abil"><thead><tr><th></th>' + D.abilities.map(function (a) { return "<th>" + a.name + "</th>"; }).join("") + "</tr></thead><tbody>";
      levelItems(l).forEach(function (it) {
        var a = S.item(it.id);
        h += "<tr" + (it.keys ? ' class="pat"' : "") + "><td>" + esc(it.text) + " <small>" + esc(it.zh) + "</small></td>" +
          D.abilities.map(function (ab) { return '<td class="' + (a[ab.id] ? "y" : "n") + '">' + (a[ab.id] ? "●" : "○") + "</td>"; }).join("") + "</tr>";
      });
      h += "</tbody></table>";
    });
    h += "</div>";
    h += '<div class="panel"><h3>知识图谱</h3><div id="kg"></div></div>';
    h += '<div class="panel"><h3>备份和恢复</h3><p>进度保存在这台电脑的这个浏览器里。想备份或换设备，请导出文件，再在另一台设备登录牛牛后导入。</p>' +
      '<div class="nav"><button class="btn" id="pExport">⬇ 导出进度</button><button class="btn" id="pImport">⬆ 导入进度</button>' +
      '<input type="file" id="pFile" accept=".json,application/json" hidden></div><div id="pMsg" class="small-note"></div>' +
      (S.storageOk() ? "" : '<p class="warn">这个浏览器不允许保存数据（可能是隐私模式或被 iframe 限制），请用「在新窗口打开游戏」，并记得导出进度。</p>') + "</div>";
    el.innerHTML = h;
    ES.renderGraph($("#kg"), D, function (id) { return S.item(id); }, isDone);
    $("#pExport").onclick = function () {
      var txt = S.exportText(); if (!txt) return;
      var d = new Date(), stamp = d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
      a.download = "niuniu-english-starters-" + stamp + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      $("#pMsg").textContent = "已导出。";
    };
    $("#pImport").onclick = function () { $("#pFile").click(); };
    $("#pFile").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          if (!confirm("导入会覆盖牛牛现在的进度，确定吗？")) return;
          S.importText(String(rd.result));
          toast("导入成功"); renderParent();
        } catch (err) { $("#pMsg").textContent = "导入失败：" + err.message; }
      };
      rd.readAsText(f); e.target.value = "";
    };
  }

  /* ---------- 启动 ---------- */
  function init() {
    try {
      var st = JSON.parse(localStorage.getItem("english-starters:settings") || "{}");
      if (st.recognition === false) M.settings.recognition = false;
    } catch (e) {}
    $("#optRec").checked = M.settings.recognition;
    $("#optRec").onchange = function () {
      M.settings.recognition = this.checked;
      try { localStorage.setItem("english-starters:settings", JSON.stringify({ recognition: this.checked })); } catch (e) {}
    };
    $("#btnStart").onclick = function () {
      M.unlockAudio(); M.speak("Hello!");
      show("map");
      M.prime().then(function (r) {
        if (!r.cam || !r.mic) toast((r.cam ? "" : "摄像头") + (!r.cam && !r.mic ? "和" : "") + (r.mic ? "" : "麦克风") + "没有打开，也可以点屏幕玩。");
      });
    };
    $("#btnBack").onclick = function () { show("map"); };
    $("#btnLogin").onclick = function () {
      if (S.isUser()) { S.logout(); toast("已退出，现在是游客"); afterAccountChange(); }
      else openLogin();
    };
    $("#loginGo").onclick = doLogin;
    $("#loginCancel").onclick = function () { $("#loginModal").hidden = true; };
    $("#loginPass").onkeydown = function (e) { if (e.key === "Enter") doLogin(); };
    $("#parentLink").onclick = function () { show("parent"); };
    renderWho();
    show("start");
  }

  fetch("knowledge-graph.json").then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    d.topics.concat(d.words, d.patterns).forEach(function (x) { byId[x.id] = x; });
    init();
  }).catch(function () {
    $("#loadErr").hidden = false;
    $("#btnStart").disabled = true;
  });
})(window.ES);
