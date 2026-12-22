# 小步舞曲跟练：修改说明

## 修改谱面
只改 `chart.json`：
- `notes`：每个音符 `{"time": 秒, "side": "left|right|both", "action": "动作名", "cue": "口诀"}`。
- `beat_sec`：每拍秒数（0.5 = 120 拍/分）；3/4 拍时每小节 3 拍，第 n 小节第 b 拍（从 0 数）的时间 = (n*3+b)*beat_sec。
- `duration`：一局时长（秒）；`leadin`：开始前的倒数秒数；`hit_window`：判定宽容度（秒）。
- 直接双击打开 index.html 时浏览器读不了 json，会改用 `chart.fallback.js`（内容相同）。改完 chart.json 后，请把整个 JSON 同步到 `chart.fallback.js` 里 `window.CHART_FALLBACK=` 之后。发布到网站后只读 chart.json。

## 换音乐
把音频放进本目录，然后在 `chart.json` 里改：
`"audio": {"mode": "file", "src": "minuet.mp3", "offset": 0}`
`offset` 用来微调音频起点（秒）。换音乐后记得让 `beat_sec` 和音乐速度一致，并重排音符时间。改回 `"mode": "generated"` 即用内置合成的小步舞曲（`music.js`）。

## 玩法
L / R 键或点按钮；金色音符是双脚（左右都要按）。「演示模式」不需要按键，适合录屏。

## 手柄
PS5 / 盖世小鸡等标准手柄：L1 = 左脚，R1 = 右脚（L2/R2 也可）。开始或结束界面按 L1/R1 即可开始。浏览器需先按一下手柄按钮才会识别；建议用 Chrome / Edge。若手柄是 Switch 或 XInput 模式不同，可在 game.js 的 pollPads 里改按钮编号。
