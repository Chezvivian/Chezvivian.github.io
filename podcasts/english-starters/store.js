// 账号与进度。
// 游客：进度只在本次打开期间保留在内存里，不写入任何存储。
// 牛牛：进度按账号保存在当前浏览器的 localStorage，并可导出 / 导入文件。
// 注意：本页面是公开静态页面，口令写在代码里，别人能看到。
//       它只用来区分玩家，不是安全保护，请不要用它保存隐私。
(function (ES) {
  var PROFILES = {
    niuniu: { name: "牛牛", pass: "niuniu" } // 想改口令，改这里
  };
  var ABIL = ["heard", "understood", "repeated", "said"];
  var KEY = function (id) { return "english-starters:v1:profile:" + id; };

  var who = "guest";
  var progress = blank();
  var guestProgress = progress;
  var storageOk = true;
  var listeners = [];

  function blank() { return { app: "english-starters", version: 1, items: {}, levels: {} }; }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  function load(id) {
    try {
      var raw = localStorage.getItem(KEY(id));
      if (raw) return sanitize(JSON.parse(raw));
    } catch (e) { storageOk = false; }
    return blank();
  }
  function save() {
    if (who === "guest") return;
    try {
      localStorage.setItem(KEY(who), JSON.stringify(progress));
    } catch (e) { storageOk = false; }
  }
  // 只保留已知字段，避免导入文件带来奇怪内容
  function sanitize(p) {
    var out = blank();
    if (!p || typeof p !== "object") return out;
    var items = p.items || {}, levels = p.levels || {};
    Object.keys(items).forEach(function (id) {
      if (!/^[a-z]-[a-z0-9-]+$/i.test(id) || typeof items[id] !== "object") return;
      var r = {};
      ABIL.forEach(function (a) { if (items[id][a]) r[a] = true; });
      out.items[id] = r;
    });
    Object.keys(levels).forEach(function (id) {
      if (!/^\d+$/.test(id) || typeof levels[id] !== "object") return;
      var l = levels[id];
      out.levels[id] = {
        done: !!l.done,
        attempts: Math.max(0, parseInt(l.attempts, 10) || 0),
        bestPoint: Math.min(1, Math.max(0, Number(l.bestPoint) || 0)),
        gameOk: Math.max(0, parseInt(l.gameOk, 10) || 0),
        gameTotal: Math.max(0, parseInt(l.gameTotal, 10) || 0)
      };
    });
    return out;
  }

  ES.store = {
    ABIL: ABIL,
    who: function () { return who; },
    isUser: function () { return who !== "guest"; },
    userName: function () { return who === "guest" ? "游客" : PROFILES[who].name; },
    storageOk: function () { return storageOk; },
    onChange: function (f) { listeners.push(f); },
    progress: function () { return progress; },

    login: function (pass) {
      pass = String(pass || "").trim();
      var id = Object.keys(PROFILES).filter(function (k) { return PROFILES[k].pass === pass; })[0];
      if (!id) return false;
      who = id;
      progress = load(id);
      emit();
      return true;
    },
    logout: function () {
      who = "guest";
      progress = guestProgress;
      emit();
    },
    // 游客在退出登录后继续用本次打开期间的游客进度
    item: function (id) { return progress.items[id] || {}; },
    has: function (id, ability) { return !!(progress.items[id] && progress.items[id][ability]); },
    mark: function (id, ability) {
      if (ABIL.indexOf(ability) < 0) return;
      if (!progress.items[id]) progress.items[id] = {};
      if (progress.items[id][ability]) return;
      progress.items[id][ability] = true;
      save(); emit();
    },
    level: function (id) { return progress.levels[id] || null; },
    setLevel: function (id, patch) {
      var cur = progress.levels[id] || { done: false, attempts: 0, bestPoint: 0, gameOk: 0, gameTotal: 0 };
      Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
      progress.levels[id] = cur;
      save(); emit();
    },

    exportText: function () {
      if (who === "guest") return null;
      var o = JSON.parse(JSON.stringify(progress));
      o.profile = who;
      o.exportedAt = new Date().toISOString();
      return JSON.stringify(o, null, 1);
    },
    importText: function (text) {
      if (who === "guest") throw new Error("请先登录牛牛");
      var o;
      try { o = JSON.parse(text); } catch (e) { throw new Error("文件不是有效的进度文件"); }
      if (!o || o.app !== "english-starters" || typeof o.items !== "object" || typeof o.levels !== "object") {
        throw new Error("文件不是「英语启蒙闯关」的进度文件");
      }
      progress = sanitize(o);
      save(); emit();
    }
  };
})(window.ES);
