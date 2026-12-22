// 姿态识别（MediaPipe Pose Landmarker，本地推理，不上传画面）与多人稳定编号
(function () {
  "use strict";
  var NY = window.NY = window.NY || {};

  var CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  var MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  var MAX = 3;
  var HOLD = 0.6;   // 丢失部位后保留多久（秒）
  var KEEP = 2.0;   // 一个人离开画面多久后，让出他的编号

  var landmarker = null, loading = null, lastVideoTime = -1;
  var slots = [null, null, null];

  async function create() {
    var mod = await import(CDN + "/vision_bundle.mjs");
    var files = await mod.FilesetResolver.forVisionTasks(CDN + "/wasm");
    var opts = function (delegate) {
      return { baseOptions: { modelAssetPath: MODEL, delegate: delegate }, runningMode: "VIDEO", numPoses: MAX };
    };
    try { return await mod.PoseLandmarker.createFromOptions(files, opts("GPU")); }
    catch (e) { return await mod.PoseLandmarker.createFromOptions(files, opts("CPU")); }
  }

  function seen(p) { return p && (p.visibility === undefined || p.visibility > 0.45); }

  function parse(lm) {
    var ls = lm[11], rs = lm[12], nose = lm[0];
    if (!ls || !rs || !nose) return null;
    var person = {
      cx: (ls.x + rs.x) / 2, cy: (ls.y + rs.y) / 2,
      sw: Math.max(0.04, Math.hypot(ls.x - rs.x, ls.y - rs.y)),
      parts: {}
    };
    if (seen(nose)) person.parts.head = { x: nose.x, y: nose.y };
    [["L", 15, 19], ["R", 16, 20]].forEach(function (k) {
      var w = lm[k[1]], f = lm[k[2]];
      if (!seen(w) || w.x < -0.05 || w.x > 1.05 || w.y < -0.05 || w.y > 1.05) return;
      person.parts[k[0]] = seen(f) ? { x: (w.x + f.x) / 2, y: (w.y + f.y) / 2 } : { x: w.x, y: w.y };
    });
    return person;
  }

  // 同一个人偶尔会被识别成两份，去掉重复的
  function dedupe(list) {
    var kept = [];
    list.forEach(function (p) {
      var dup = kept.some(function (q) { return Math.hypot(p.cx - q.cx, p.cy - q.cy) < Math.max(p.sw, q.sw) * 0.55; });
      if (!dup) kept.push(p);
    });
    return kept;
  }

  // 按肩部中心的连续性匹配编号：穷举分配，总距离最小者胜
  function assign(people, t) {
    var i;
    for (i = 0; i < MAX; i++) if (slots[i] && t - slots[i].seen > KEEP) slots[i] = null;
    var best = null, bestCost = Infinity;
    (function walk(n, used, map, cost) {
      if (cost >= bestCost) return;
      if (n === people.length) { best = map.slice(); bestCost = cost; return; }
      var p = people[n];
      for (var s = 0; s < MAX; s++) {
        if (used[s]) continue;
        var c, old = slots[s];
        if (old) {
          var d = Math.hypot(p.cx - old.cx, p.cy - old.cy);
          c = d < 0.3 ? d : 2 + d; // 跳得太远视为不是同一个人
        } else c = 0.6 + s * 0.01;
        used[s] = true; map[n] = s;
        walk(n + 1, used, map, cost + c);
        used[s] = false;
      }
    })(0, [false, false, false], [], 0);
    if (!best) return;
    people.forEach(function (p, n) {
      var s = best[n], rec = slots[s];
      if (!rec) rec = slots[s] = { parts: {} };
      rec.cx = p.cx; rec.cy = p.cy; rec.sw = p.sw; rec.seen = t;
      Object.keys(p.parts).forEach(function (k) { rec.parts[k] = { x: p.parts[k].x, y: p.parts[k].y, seen: t }; });
    });
  }

  function snapshot(t) {
    var res = [];
    slots.forEach(function (rec, id) {
      if (!rec || t - rec.seen > HOLD) return;
      var parts = {};
      Object.keys(rec.parts).forEach(function (k) { if (t - rec.parts[k].seen <= HOLD) parts[k] = rec.parts[k]; });
      res.push({ id: id, cx: rec.cx, cy: rec.cy, sw: rec.sw, parts: parts });
    });
    return res;
  }

  NY.pose = {
    load: function () {
      if (landmarker) return Promise.resolve();
      if (!loading) loading = create().then(function (l) { landmarker = l; }, function (e) { loading = null; throw e; });
      return loading;
    },
    reset: function () { slots = [null, null, null]; lastVideoTime = -1; },
    // 返回当前画面里的人（坐标为原视频归一化坐标，未镜像）
    detect: function (video) {
      var t = performance.now() / 1000;
      if (landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        try {
          var res = landmarker.detectForVideo(video, performance.now());
          assign(dedupe((res.landmarks || []).map(parse).filter(Boolean)), t);
        } catch (e) { console.warn(e); }
      }
      return snapshot(t);
    }
  };
})();
