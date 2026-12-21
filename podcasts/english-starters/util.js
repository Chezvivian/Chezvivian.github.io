// 通用小工具 + 图片渲染（图片统一用 visual 描述：emoji / color / count / img）
window.ES = window.ES || {};
(function (ES) {
  ES.$ = function (s, r) { return (r || document).querySelector(s); };
  ES.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  ES.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  ES.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // DOM 版图片。visual: {emoji} | {color} | {count} | {img}（img 为相对路径，可替换成自己的插画）
  ES.visualHTML = function (v) {
    if (!v) return "";
    if (v.img) return '<img class="vis-img" src="' + ES.esc(v.img) + '" alt="">';
    if (v.color) return '<span class="vis-color" style="--c:' + ES.esc(v.color) + '"></span>';
    if (v.count) {
      var s = "";
      for (var i = 0; i < v.count; i++) s += "<i></i>";
      return '<span class="vis-count">' + s + "</span>";
    }
    return '<span class="vis-emoji">' + ES.esc(v.emoji || "❓") + "</span>";
  };
})(window.ES);
