// 福气值与羊宝宝：只存在本机浏览器里，不联网、不登录
(function () {
  "use strict";
  var NY = window.NY = window.NY || {};
  var KEY = "ny-fortune-v1", STEP = 66;
  var memory = { total: 0, hidden: false };

  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY));
      if (o && typeof o.total === "number") memory = o;
    } catch (e) { /* 隐私模式等情况下只记在内存里 */ }
    return memory;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* 忽略 */ } }

  // 原创羊宝宝
  var LAMB = '<svg viewBox="0 0 200 200" aria-hidden="true">' +
    '<g stroke="#8a6a46" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M70 170v16M92 176v14M112 176v14M134 170v16" stroke="#5a4030" stroke-width="12" fill="none"/>' +
    '<path fill="#fffaf0" d="M50 150q-22-10-8-30q-12-22 12-30q2-22 28-18q14-18 34-4q26-10 34 14q26 4 16 30q18 18-6 34q0 24-28 18q-14 16-34 6q-24 12-34-8q-20 4-14-12z"/>' +
    '<path fill="none" stroke="#dcae58" stroke-width="13" d="M74 62C44 34 24 60 38 82q10 14 24 0M126 62c30-28 50-2 36 20q-10 14-24 0"/>' +
    '<path fill="#fbe6cf" d="M62 86q-28-2-32 18q20 10 38-4M138 86q28-2 32 18q-20 10-38-4"/>' +
    '<path fill="#fbe6cf" d="M62 92c0-28 16-40 38-40s38 12 38 40c0 30-18 50-38 50S62 122 62 92z"/>' +
    '<path fill="#fffaf0" d="M70 68q4-22 22-16q10-14 22-2q18-4 18 18q-12 6-20-2q-10 10-20 0q-10 10-22 2z"/>' +
    '</g>' +
    '<g fill="none" stroke="#3a2a1e" stroke-width="5" stroke-linecap="round"><path d="M76 96q8-10 16 0M108 96q8-10 16 0"/><path d="M90 122q5 7 10 0q5 7 10 0"/></g>' +
    '<ellipse cx="100" cy="112" rx="7" ry="5" fill="#a9604f"/>' +
    '<g fill="#ef9a8b" opacity=".65"><ellipse cx="76" cy="112" rx="9" ry="6"/><ellipse cx="124" cy="112" rx="9" ry="6"/></g>' +
    '<path fill="#b9402f" stroke="#7f251a" stroke-width="3" d="M68 134q32 22 64 0l4 14q-36 26-72 0z"/>' +
    '<g transform="translate(100 164) rotate(45)"><rect x="-15" y="-15" width="30" height="30" rx="3" fill="#b9402f" stroke="#e8c56a" stroke-width="3"/></g>' +
    '<text x="100" y="172" text-anchor="middle" font-size="22" font-family="NYBrush,STKaiti,KaiTi,serif" fill="#ffe7a6">福</text></svg>';

  var pets = [], target = null, chip = null, started = false;

  function sheepCount() { return Math.floor(memory.total / STEP); }

  function syncPets() {
    var want = memory.hidden ? 0 : Math.min(3, sheepCount());
    while (pets.length < want) {
      var d = document.createElement("div");
      d.className = "lamb-pet"; d.innerHTML = LAMB;
      document.body.appendChild(d);
      pets.push({ el: d, x: window.innerWidth - 80 - pets.length * 60, y: window.innerHeight - 90 });
    }
    while (pets.length > want) pets.pop().el.remove();
    if (chip) {
      chip.hidden = sheepCount() < 1;
      chip.textContent = memory.hidden ? "放出羊宝宝" : "收起羊宝宝";
    }
  }

  var last = 0;
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    pets.forEach(function (p, i) {
      var lead = i === 0 ? target : pets[i - 1];
      if (lead) {
        var k = 1 - Math.exp(-dt * (i === 0 ? 7 : 5));
        p.x += (lead.x + (i === 0 ? 46 : 52) - p.x) * k;
        p.y += (lead.y + (i === 0 ? 40 : 6) - p.y) * k;
      }
      var x = Math.max(36, Math.min(window.innerWidth - 36, p.x)), y = Math.max(36, Math.min(window.innerHeight - 36, p.y));
      p.el.style.transform = "translate(" + (x - 36) + "px," + (y - 36 + Math.sin(now / 260 + i * 2) * 4) + "px)";
    });
    requestAnimationFrame(tick);
  }

  // 满 66：大羊宝宝弹出来，过一会儿（或点一下）缩小去跟着手
  function celebrate() {
    var box = document.createElement("div");
    box.className = "lamb-pop"; box.setAttribute("role", "status");
    box.innerHTML = '<div class="lamb-big">' + LAMB + "</div><p>福气满满！羊宝宝来啦</p>";
    document.body.appendChild(box);
    if (NY.audio) NY.audio.success();
    var done = false;
    function close() { if (done) return; done = true; box.classList.add("out"); setTimeout(function () { box.remove(); syncPets(); }, 450); }
    box.addEventListener("click", close);
    setTimeout(close, 4200);
  }

  NY.fortune = {
    step: STEP,
    total: function () { return load().total; },
    sheep: function () { load(); return sheepCount(); },
    progress: function () { load(); return memory.total % STEP; },
    // 返回本次是否攒出了一只新的羊宝宝
    add: function (points) {
      load();
      var before = sheepCount();
      memory.total += points;
      var fresh = sheepCount() > before;
      if (fresh) memory.hidden = false;
      save();
      if (fresh) celebrate(); else syncPets();
      return fresh;
    },
    // 结束面板和总入口用的进度条
    meter: function (gained) {
      var p = NY.fortune.progress(), n = NY.fortune.sheep();
      return '<div class="fortune">' + (gained ? "<b>福气 +" + gained + "</b>" : "<b>福气值</b>") +
        '<span class="bar"><i style="width:' + (p / STEP * 100) + '%"></i></span><span>' + p + " / " + STEP +
        (n ? " · 羊宝宝 " + n + " 只" : "") + "</span></div>";
    },
    follow: function (x, y) { target = { x: x, y: y }; },
    // mount：放“收起羊宝宝”按钮的容器
    start: function (mount) {
      load();
      if (mount) {
        chip = document.createElement("button");
        chip.type = "button"; chip.className = "chip lamb-toggle";
        chip.addEventListener("click", function () { load(); memory.hidden = !memory.hidden; save(); syncPets(); });
        mount.appendChild(chip);
      }
      syncPets();
      if (started) return;
      started = true;
      var point = function (e) { NY.fortune.follow(e.clientX, e.clientY); };
      window.addEventListener("pointermove", point, { passive: true });
      window.addEventListener("pointerdown", point, { passive: true });
      requestAnimationFrame(tick);
    }
  };
})();
