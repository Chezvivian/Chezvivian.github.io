// 把剪好的窗花存到电脑：一张直接存 PNG，多张打成一个 zip（全部在本机完成）
(function () {
  "use strict";
  var NY = window.NY = window.NY || {};

  var TABLE = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    TABLE[n] = c >>> 0;
  }
  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // PNG 本身已经压缩过，zip 里只做打包（不再压缩）
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, centralSize = 0;
    var d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function header(size, fields) {
      var buf = new Uint8Array(size), view = new DataView(buf.buffer), at = 0;
      fields.forEach(function (f) { if (f[0] === 2) view.setUint16(at, f[1], true); else view.setUint32(at, f[1], true); at += f[0]; });
      return buf;
    }
    files.forEach(function (file) {
      var name = enc.encode(file.name), crc = crc32(file.data), len = file.data.length;
      // 0x0800：文件名用 UTF-8
      var common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, len], [4, len], [2, name.length], [2, 0]];
      var local = header(30, [[4, 0x04034b50]].concat(common));
      var entry = header(46, [[4, 0x02014b50], [2, 20]].concat(common, [[2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]));
      parts.push(local, name, file.data);
      central.push(entry, name);
      offset += local.length + name.length + len;
      centralSize += entry.length + name.length;
    });
    var end = header(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, centralSize], [4, offset], [2, 0]]);
    return new Blob(parts.concat(central, [end]), { type: "application/zip" });
  }

  function save(blob, filename) {
    var a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  // works: [{ name, blob: Promise<Blob> }]；label：文件名开头
  NY.downloadWorks = async function (works, label) {
    label = label || "窗花";
    if (!works.length) return;
    var files = await Promise.all(works.map(async function (w, i) {
      return { name: label + "-" + String(i + 1).padStart(2, "0") + "-" + w.name + ".png", blob: await w.blob };
    }));
    if (files.length === 1) return save(files[0].blob, files[0].name);
    for (var i = 0; i < files.length; i++) files[i].data = new Uint8Array(await files[i].blob.arrayBuffer());
    save(zip(files), (label === "窗花" ? "新年窗花" : label) + "-" + files.length + "张.zip");
  };
})();
