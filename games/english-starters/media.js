// 声音、麦克风、录音、语音识别、摄像头、姿态识别。所有处理都在浏览器本地，不上传录音和画面。
(function (ES) {
  var M = ES.media = {};
  var MP = {
    module: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs",
    wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
  };
  M.settings = { recognition: true };

  /* ---------- 英语朗读 ---------- */
  var voice = null, audioEl = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices();
    voice = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); })[0] ||
            vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); })[0] ||
            vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  if (window.speechSynthesis) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
  M.canSpeak = function () { return !!window.speechSynthesis || !!window.Audio; };

  // speak(text, audioPath)：有录音文件路径就播文件，否则用浏览器朗读。返回 Promise，播完（或超时）后结束。
  M.speak = function (text, audioPath, opt) {
    M.stopSpeak();
    opt = opt || {};
    return new Promise(function (resolve) {
      var done = false;
      function fin() { if (!done) { done = true; clearTimeout(timer); resolve(); } }
      var timer = setTimeout(fin, 1800 + text.length * 260);
      if (audioPath) {
        try {
          audioEl = new Audio(audioPath);
          audioEl.onended = fin; audioEl.onerror = fin;
          var pr = audioEl.play();
          if (pr && pr.catch) pr.catch(fin);
          return;
        } catch (e) { /* 退回朗读 */ }
      }
      if (!window.speechSynthesis) return fin();
      try {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = voice ? voice.lang : "en-US";
        if (voice) u.voice = voice;
        u.rate = opt.rate || 0.78;
        u.pitch = 1.1;
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
      } catch (e) { fin(); }
    });
  };
  M.stopSpeak = function () {
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    if (audioEl) { try { audioEl.pause(); } catch (e) {} audioEl = null; }
  };

  /* ---------- 音效（浏览器合成） ---------- */
  var actx = null;
  M.unlockAudio = function () {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!actx && AC) actx = new AC();
      if (actx && actx.state === "suspended") actx.resume();
    } catch (e) {}
  };
  M.beep = function (freq, dur, type, vol) {
    if (!actx) return;
    try {
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.15));
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + (dur || 0.15) + 0.02);
    } catch (e) {}
  };
  M.ding = function () { M.beep(660, 0.12); setTimeout(function () { M.beep(880, 0.2); }, 110); };
  M.pop = function () { M.beep(520, 0.1, "triangle", 0.2); };
  M.oops = function () { M.beep(220, 0.2, "sawtooth", 0.08); };

  /* ---------- 麦克风 ---------- */
  var micStream = null, analyser = null, micBuf = null, micSrc = null;
  M.hasMic = function () { return !!(micStream && micStream.active); };
  M.getMic = async function () {
    if (M.hasMic()) return micStream;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no-mediadevices");
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    M.unlockAudio();
    if (actx) {
      micSrc = actx.createMediaStreamSource(micStream);
      analyser = actx.createAnalyser();
      analyser.fftSize = 1024;
      micBuf = new Float32Array(analyser.fftSize);
      micSrc.connect(analyser);
    }
    return micStream;
  };
  M.releaseMic = function () {
    if (micStream) micStream.getTracks().forEach(function (t) { t.stop(); });
    micStream = null; analyser = null; micSrc = null;
  };
  // 当前麦克风音量（0~1，均方根）
  M.micLevel = function () {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(micBuf);
    var s = 0;
    for (var i = 0; i < micBuf.length; i++) s += micBuf[i] * micBuf[i];
    return Math.sqrt(s / micBuf.length);
  };

  /* ---------- 录音（只在本页内存里回放，不上传） ---------- */
  var lastUrl = null;
  M.startRecording = async function () {
    if (!window.MediaRecorder) return null;
    var stream = await M.getMic();
    var chunks = [], rec = new MediaRecorder(stream);
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (res) {
      rec.onstop = function () {
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" })) : null;
        res(lastUrl);
      };
    });
    rec.start();
    return { stop: function () { try { if (rec.state !== "inactive") rec.stop(); } catch (e) {} return stopped; } };
  };

  /* ---------- 语音识别（浏览器自带；不稳定，只作参考） ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  M.canRecognize = function () { return !!SR && M.settings.recognition; };
  // 返回 { stop(), done: Promise<{ transcripts:[], error:string|null }> }
  M.recognize = function (maxMs) {
    var rec = new SR(), transcripts = [], err = null, finished;
    rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
    var done = new Promise(function (res) { finished = res; });
    var timer = setTimeout(function () { try { rec.stop(); } catch (e) {} }, maxMs || 5000);
    rec.onresult = function (e) {
      for (var i = e.resultIndex; i < e.results.length; i++)
        for (var j = 0; j < e.results[i].length; j++) transcripts.push(e.results[i][j].transcript);
    };
    rec.onerror = function (e) { err = e.error || "error"; };
    rec.onend = function () { clearTimeout(timer); finished({ transcripts: transcripts, error: err }); };
    try { rec.start(); } catch (e) { clearTimeout(timer); finished({ transcripts: [], error: "start-failed" }); }
    return { stop: function () { try { rec.stop(); } catch (e) {} }, done: done };
  };
  // 宽松判断：转写里出现目标词（或常见误识别）就算
  M.matches = function (transcripts, keys) {
    var text = " " + transcripts.join(" ").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ") + " ";
    return keys.some(function (k) {
      k = String(k).toLowerCase();
      return text.indexOf(" " + k + " ") >= 0 || (k.length > 3 && text.indexOf(k) >= 0);
    });
  };

  /* ---------- 摄像头 ---------- */
  var camStream = null;
  M.startCamera = async function (video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no-mediadevices");
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = camStream;
    await video.play();
  };
  M.stopCamera = function (video) {
    if (camStream) camStream.getTracks().forEach(function (t) { t.stop(); });
    camStream = null;
    if (video) video.srcObject = null;
  };
  M.hasCamera = function () { return !!(camStream && camStream.active); };

  // 授权预热：在点「开始」时问一次权限，然后立刻释放（需要时再打开）
  M.prime = async function () {
    M.unlockAudio();
    var res = { cam: false, mic: false };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return res;
    try {
      var s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      s.getTracks().forEach(function (t) { t.stop(); });
      return { cam: true, mic: true };
    } catch (e) {}
    try { var v = await navigator.mediaDevices.getUserMedia({ video: true }); v.getTracks().forEach(function (t) { t.stop(); }); res.cam = true; } catch (e) {}
    try { var a = await navigator.mediaDevices.getUserMedia({ audio: true }); a.getTracks().forEach(function (t) { t.stop(); }); res.mic = true; } catch (e) {}
    return res;
  };

  /* ---------- 姿态识别（MediaPipe Pose Landmarker，本地推理） ---------- */
  var landmarker = null, loading = null, lastVideoTime = -1, lastLm = null;
  M.poseReady = function () { return !!landmarker; };
  M.loadPose = function () {
    if (landmarker) return Promise.resolve(landmarker);
    if (loading) return loading;
    loading = (async function () {
      var mod = await import(MP.module);
      var fileset = await mod.FilesetResolver.forVisionTasks(MP.wasm);
      function opts(d) { return { baseOptions: { modelAssetPath: MP.model, delegate: d }, runningMode: "VIDEO", numPoses: 1 }; }
      try { landmarker = await mod.PoseLandmarker.createFromOptions(fileset, opts("GPU")); }
      catch (e) { landmarker = await mod.PoseLandmarker.createFromOptions(fileset, opts("CPU")); }
      return landmarker;
    })();
    loading.catch(function () { loading = null; });
    return loading;
  };
  // 返回最新一帧的 33 个关键点（归一化坐标，未镜像），没人则返回 null
  M.detect = function (video) {
    if (!landmarker || video.readyState < 2) return lastLm;
    if (video.currentTime === lastVideoTime) return lastLm;
    lastVideoTime = video.currentTime;
    try {
      var res = landmarker.detectForVideo(video, performance.now());
      lastLm = (res && res.landmarks && res.landmarks[0]) || null;
    } catch (e) { /* 保留上一帧 */ }
    return lastLm;
  };
  M.resetDetect = function () { lastVideoTime = -1; lastLm = null; };
})(window.ES);
