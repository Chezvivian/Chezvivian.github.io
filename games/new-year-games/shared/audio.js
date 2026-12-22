// 原创合成音效与背景小调（Web Audio，不使用任何外部音频文件）
(function () {
  "use strict";
  var NY = window.NY = window.NY || {};
  var ac = null, out = null, noise = null, timer = null, nextT = 0, step = 0, muted = false, custom = null;
  // 宫商角徵羽（C 大调五声）
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  // 原创八小节小调，0 表示休止；数字是 PENTA 下标 + 1
  var TUNE = [3, 0, 4, 5, 6, 0, 5, 0, 4, 3, 2, 0, 3, 0, 0, 0, 2, 0, 3, 4, 5, 0, 6, 7, 6, 5, 4, 2, 1, 0, 0, 0];

  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain();
        out.gain.value = muted ? 0 : 1;
        out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        var d = noise.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { ac = null; }
  }

  function tone(freq, at, dur, type, vol, slideTo) {
    if (!ac) return;
    var t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function hiss(at, dur, freq, q, vol) {
    if (!ac) return;
    var t = ac.currentTime + (at || 0);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  function pluck(freq, at, vol) {
    tone(freq, at, 0.5, "triangle", vol || 0.16);
    tone(freq * 2, at, 0.18, "sine", (vol || 0.16) * 0.4);
  }

  NY.audio = {
    unlock: unlock,
    catchIt: function () {
      var f = PENTA[2 + Math.floor(Math.random() * 6)];
      pluck(f, 0, 0.22); pluck(f * 1.5, 0.07, 0.14);
    },
    pick: function () { pluck(659.25, 0, 0.18); },
    place: function () { pluck(783.99, 0, 0.22); pluck(1046.5, 0.1, 0.22); },
    success: function () {
      [0, 2, 3, 5, 7].forEach(function (n, i) { pluck(PENTA[n], i * 0.11, 0.22); });
      tone(PENTA[5], 0.55, 1.2, "sine", 0.12);
    },
    crunch: function () { hiss(0, 0.09, 1800 + Math.random() * 900, 1.2, 0.12); },
    snip: function () { hiss(0, 0.045, 5200, 4, 0.28); hiss(0.05, 0.03, 3600, 5, 0.18); },
    drum: function (power) {
      var v = power || 0.5;
      tone(150, 0, 0.28, "sine", v * 0.7, 62);
      hiss(0, 0.06, 900, 0.8, v * 0.25);
    },
    gong: function () {
      [196, 293, 415, 587, 830].forEach(function (f, i) { tone(f, 0, 1.6 - i * 0.2, "sine", 0.14 / (i * 0.5 + 1), f * 0.985); });
      hiss(0, 0.5, 2600, 0.7, 0.1);
    },
    cymbal: function () { hiss(0, 0.18, 6500, 0.9, 0.12); },
    music: function (on) {
      if (timer) { clearInterval(timer); timer = null; }
      if (!on || !ac) return;
      step = 0; nextT = ac.currentTime + 0.15;
      if (custom) {
        timer = setInterval(function () {
          if (ac.currentTime > nextT + 1) nextT = ac.currentTime + 0.05;
          while (nextT < ac.currentTime + 0.3) {
            var note = custom.notes[step % custom.notes.length], at = nextT - ac.currentTime;
            if (note[0]) { tone(note[0], at, note[1] * custom.beat * 1.3, "triangle", 0.07); tone(note[0] * 2, at, 0.25, "sine", 0.03); }
            nextT += note[1] * custom.beat; step++;
          }
        }, 80);
        return;
      }
      var beat = 60 / 112 / 2;
      timer = setInterval(function () {
        if (ac.currentTime > nextT + 1) nextT = ac.currentTime + 0.05;
        while (nextT < ac.currentTime + 0.3) {
          var n = TUNE[step % TUNE.length], at = nextT - ac.currentTime;
          if (n) pluck(PENTA[n - 1], at, 0.07);
          if (step % 4 === 0) tone([130.8, 196, 146.8, 196][(step / 4) % 4], at, 0.7, "sine", 0.09);
          nextT += beat; step++;
        }
      }, 80);
    },
    // notes: [[频率, 拍数]]，换成别的曲子
    setTune: function (notes, bpm) { custom = { notes: notes, beat: 60 / bpm }; },
    setMuted: function (m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    isMuted: function () { return muted; }
  };
})();
