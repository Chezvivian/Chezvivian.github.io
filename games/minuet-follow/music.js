/* 生成版小步舞曲（G 大调，3/4）。仅在 chart.json 的 audio.mode 为 "generated" 时使用。
   旋律为公有领域的巴洛克小步舞曲风格，由 Web Audio 实时合成，不含任何外部音频。
   格式：[MIDI 音高, 拍数]，0 表示休止。每小节 3 拍。 */
(function () {
  var G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5s = 78, G5 = 79, A5 = 81, F4s = 66;
  var A = [
    [[D5,1],[G4,.5],[A4,.5],[B4,.5],[C5,.5]], [[D5,1],[G4,1],[G4,1]],
    [[E5,1],[C5,.5],[D5,.5],[E5,.5],[F5s,.5]], [[G5,1],[G4,1],[G4,1]],
    [[C5,1],[D5,.5],[C5,.5],[B4,.5],[A4,.5]], [[B4,1],[C5,.5],[B4,.5],[A4,.5],[G4,.5]],
    [[A4,1],[B4,.5],[A4,.5],[G4,.5],[F4s,.5]], [[G4,3]],
    [[D5,1],[G4,.5],[A4,.5],[B4,.5],[C5,.5]], [[D5,1],[G4,1],[G4,1]],
    [[E5,1],[C5,.5],[D5,.5],[E5,.5],[F5s,.5]], [[G5,1],[G4,1],[G4,1]],
    [[C5,1],[D5,.5],[C5,.5],[B4,.5],[A4,.5]], [[B4,1],[C5,.5],[B4,.5],[A4,.5],[G4,.5]],
    [[A4,1],[B4,.5],[A4,.5],[G4,.5],[F4s,.5]], [[G4,3]]
  ];
  var B = [
    [[B4,1],[D5,1],[G5,1]], [[F5s,1],[E5,1],[D5,1]],
    [[E5,1],[C5,1],[A4,1]], [[D5,3]],
    [[B4,1],[D5,1],[G5,1]], [[A5,1],[F5s,1],[D5,1]],
    [[G5,1],[D5,1],[B4,1]], [[D5,3]]
  ];
  var chA = ["G","G","C","G","C","G","D","D","G","G","C","G","C","G","D","G"];
  var chB = ["G","D","C","D","G","D","G","D"];
  var ROOT = { G: 43, C: 48, D: 50 };                 // 低音
  var TRI = { G: [67, 71, 74], C: [64, 67, 72], D: [66, 69, 74] }; // 和弦音
  var measures = A.concat(B, A), chords = chA.concat(chB, chA);

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function tone(ctx, dest, type, m, t, dur, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.12, dur));
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.1);
  }
  // 在 ctx 上从绝对时间 t0 开始排好全部声音
  window.scheduleMinuet = function (ctx, t0, beat) {
    var master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
    measures.forEach(function (ms, i) {
      var base = t0 + i * 3 * beat, c = chords[i], b = 0;
      ms.forEach(function (n) {
        if (n[0]) tone(ctx, master, "triangle", n[0], base + b * beat, n[1] * beat * 1.1, 0.35);
        b += n[1];
      });
      tone(ctx, master, "sine", ROOT[c], base, beat * 1.4, 0.35);
      TRI[c].forEach(function (m) {
        tone(ctx, master, "sine", m - 12, base + beat, beat * 0.8, 0.07);
        tone(ctx, master, "sine", m - 12, base + 2 * beat, beat * 0.8, 0.07);
      });
    });
    return measures.length * 3 * beat;
  };
})();
