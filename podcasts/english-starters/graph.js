// 知识图谱 SVG 视图。
// ES.renderGraph(el, data, abil, levelDone)
//   abil(id) -> {heard, understood, repeated, said}；传 null 表示只看结构（游客）
//   levelDone(levelNo) -> boolean
(function (ES) {
  var FILL = ["#f1f3f4", "#fff3c4", "#e3f3c4", "#b8e6a8", "#7fd48d"];
  var NAMES = { heard: "听过", understood: "听懂", repeated: "跟说", said: "自己说" };

  ES.renderGraph = function (el, data, abil, levelDone) {
    var colW = 230, left = 10, wordY0 = 125, step = 56;
    var maxWords = 0, pos = {};
    data.topics.forEach(function (t, i) {
      var cx = left + colW / 2 + i * colW;
      pos[t.id] = { x: cx, y: 50, w: 150, h: 48, kind: "topic", item: t };
      var ws = data.words.filter(function (w) { return w.topic === t.id; });
      maxWords = Math.max(maxWords, ws.length);
      ws.forEach(function (w, k) { pos[w.id] = { x: cx, y: wordY0 + k * step, w: 130, h: 44, kind: "word", item: w }; });
    });
    var patY = wordY0 + maxWords * step + 20;
    data.patterns.forEach(function (p) {
      var cx = pos[p.topic].x;
      pos[p.id] = { x: cx, y: patY, w: 200, h: 50, kind: "pattern", item: p };
    });
    var totalW = left * 2 + colW * data.topics.length, totalH = patY + 50;
    var s = '<svg viewBox="0 -34 ' + totalW + " " + (totalH + 34) + '" xmlns="http://www.w3.org/2000/svg" class="kg-svg" role="img" aria-label="知识图谱">' +
      '<defs><marker id="kg-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ef6c00"/></marker></defs>';

    // 连线
    var trunkL = {}, trunkR = {};
    data.edges.forEach(function (e) {
      var a = pos[e.from], b = pos[e.to];
      if (!a || !b) return;
      if (e.type === "belongs") {
        if (a.kind === "word" || a.kind === "pattern") {
          var tx = b.x - 90;
          s += '<path d="M' + (b.x - b.w / 2) + " " + b.y + "H" + tx + "V" + (a.kind === "pattern" ? a.y - a.h / 2 : a.y) + (a.kind === "word" ? "H" + (a.x - a.w / 2) : "") + '" fill="none" stroke="#9aa7b5" stroke-width="2"/>';
        }
      } else if (e.type === "before") {
        var rx = a.x + 90;
        s += '<path d="M' + (a.x + a.w / 2) + " " + a.y + "H" + rx + "V" + (b.y - b.h / 2 - 1) + '" fill="none" stroke="#ef6c00" stroke-width="2" ' + (a.y === pos[data.words.filter(function (w) { return w.topic === a.item.topic; }).slice(-1)[0].id].y ? 'marker-end="url(#kg-arr)"' : "") + "/>";
      } else if (e.type === "combine") {
        s += '<path d="M' + a.x + " " + (a.y - a.h / 2) + " C" + a.x + " -40 " + b.x + " -40 " + b.x + " " + (b.y - b.h / 2) + '" fill="none" stroke="#8e24aa" stroke-width="2.5" stroke-dasharray="7 6"/>' +
          '<text x="' + (a.x + b.x) / 2 + '" y="-12" text-anchor="middle" font-size="14" fill="#6a1b9a" font-weight="700">可组合：' + ES.esc(e.example || "") + "</text>";
      }
    });

    // 节点
    Object.keys(pos).forEach(function (id) {
      var n = pos[id], it = n.item, label, sub = "", fill = "#fff", stroke = "#b0bec5", dots = "", tip = "";
      var x = n.x - n.w / 2, y = n.y - n.h / 2;
      if (n.kind === "topic") {
        label = "第" + it.level + "关 " + it.name; sub = it.en;
        var done = levelDone && levelDone(it.level);
        fill = done ? "#ffe082" : "#e1f0ff"; stroke = done ? "#f9a825" : "#64b5f6";
        tip = it.name + (done ? "（已点亮）" : "");
      } else {
        label = it.text;
        if (abil) {
          var a = abil(id) || {}, cnt = 0;
          ["heard", "understood", "repeated", "said"].forEach(function (k, i) {
            if (a[k]) cnt++;
            dots += '<circle cx="' + (n.x - 27 + i * 18) + '" cy="' + (y + n.h - 8) + '" r="5" fill="' + (a[k] ? "#2e7d32" : "#fff") + '" stroke="#78909c"><title>' + NAMES[k] + "</title></circle>";
          });
          fill = FILL[cnt];
          tip = it.text + "：" + ["heard", "understood", "repeated", "said"].map(function (k) { return NAMES[k] + (a[k] ? "✔" : "—"); }).join(" ");
        } else tip = it.text;
        if (n.kind === "pattern") stroke = "#ef6c00";
      }
      s += '<g><title>' + ES.esc(tip) + '</title><rect x="' + x + '" y="' + y + '" width="' + n.w + '" height="' + n.h + '" rx="12" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/>';
      var ty = dots || n.kind === "topic" ? y + n.h / 2 - (n.kind === "topic" ? 4 : 5) : y + n.h / 2 + 5;
      s += '<text x="' + n.x + '" y="' + ty + '" text-anchor="middle" font-size="' + (n.kind === "pattern" ? 13 : 15) + '" font-weight="700" fill="#263238">' + ES.esc(label) + "</text>";
      if (sub) s += '<text x="' + n.x + '" y="' + (y + n.h - 9) + '" text-anchor="middle" font-size="11" fill="#546e7a">' + ES.esc(sub) + "</text>";
      s += dots + "</g>";
    });
    s += "</svg>";
    el.innerHTML = s +
      '<div class="kg-legend"><span><i style="background:#9aa7b5"></i>属于</span>' +
      '<span><i style="background:#ef6c00"></i>先学后学（词 → 句型）</span>' +
      '<span><i class="dash"></i>组合（预留）</span>' +
      (abil ? "<span>节点下 4 个点：听过 · 听懂 · 跟说 · 自己说</span>" : "<span>登录牛牛后，节点会显示四项能力</span>") + "</div>";
  };
})(window.ES);
