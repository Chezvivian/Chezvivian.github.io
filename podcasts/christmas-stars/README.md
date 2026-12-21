# 圣诞接星星

用摄像头识别头和两只手，接从天上落下的星星。纯静态页面，没有后端。

## 怎么打开

摄像头只能在 **HTTPS** 或 **localhost** 下使用。直接双击 `index.html`（`file://`）时浏览器通常会拦住摄像头。

- 线上：https://chezvivian.github.io/podcasts/christmas-stars/
- 本地：在本目录运行 `python -m http.server 8000`，再打开 http://localhost:8000/

嵌在播客页的 iframe 里时，iframe 必须带 `allow="camera"`。摄像头被拦时，请用「在新窗口打开游戏」。

姿态模型（MediaPipe Pose Landmarker）的脚本和模型文件从 CDN 下载，之后在浏览器本地推理，不上传画面。首次需要联网。若加载失败，会提示并提供鼠标/手指的备用玩法。

## 修改

所有设置都在 `config.js`：

- 一局时长：`durationSeconds`（默认 45；`0` = 不限时，点右上角「结束」）
- 三档速度：`speedStages`，整局时间平均分成三段，每档有下落速度、出星星间隔、雪花概率
- 大金星：`stars.bigChance / bigScale / bigValue`；雪花扣分：`snowflake.penalty`
- 光圈大小与判定范围：`ring`
- 奖励档位：`rewardTiers`，如 `{ score: 8, title: "小星星" }`，增删改都行。达到档位时，随机一个礼物自动挂到圣诞树上，不会暂停或要求点击
- 礼物列表：`gifts`
- 背景音乐：`music`（开关、音量、速度）。音乐由浏览器合成的《铃儿响叮当》，不需要音频文件；游戏中右上角可静音

## 换背景和礼物图

- 礼物图：替换 `assets/gifts/` 下对应的 SVG/PNG，或在 `config.js` 的 `gifts` 里改 `img` 路径（相对本目录）。
- 背景圣诞树：`index.html` 里 `<svg id="tree">`，可改形状和颜色；天空渐变在 `style.css` 的 `#stage`。想用图片，可把 `<svg>` 换成 `<img src="assets/tree.png">` 并沿用 `#tree` 样式。
