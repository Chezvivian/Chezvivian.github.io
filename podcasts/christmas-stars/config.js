// 圣诞接星星 —— 配置文件（改完刷新页面即可生效）
window.GAME_CONFIG = {
  // 一局时长（秒）。设为 0 表示不限时，由玩家点右上角「结束」。
  durationSeconds: 60,

  // 星星下落：速度用「每秒走过屏幕高度的几分之几」表示
  stars: {
    sizeRatio: 0.07,        // 星星大小（占屏幕短边的比例）
    speedStart: 0.17,       // 开局速度
    speedEnd: 0.28,         // 一局结束时的速度（限时模式下按时间线性加快；不限时则 60 秒后到达）
    intervalStart: 1.1,     // 开局每颗星星的间隔（秒）
    intervalEnd: 0.7        // 后期的间隔（秒）
  },

  // 判定：头/手光圈半径 × hitScale + 星星半径，碰到就算接到（比光圈稍大）
  ring: {
    radiusRatio: 0.075,     // 光圈半径（占屏幕短边的比例）
    hitScale: 1.4
  },

  // 识别丢失某个部位时，保留最后位置多久（秒），之后光圈逐渐淡出
  holdSeconds: 0.9,

  // 奖励档位：第一次达到该分数时弹出随机礼物，每档只奖励一次
  rewardTiers: [
    { score: 10, title: "小星星" },
    { score: 20, title: "大星星" },
    { score: 30, title: "圣诞之星" }
  ],
  rewardAutoCloseSeconds: 4, // 礼物画面几秒后自动继续（点一下也可以马上继续）

  // 礼物列表：img 是相对于本目录的图片路径，想换图直接替换对应文件
  gifts: [
    { name: "圣诞袜",   img: "assets/gifts/sock.svg" },
    { name: "铃铛",     img: "assets/gifts/bell.svg" },
    { name: "糖果杖",   img: "assets/gifts/candy-cane.svg" },
    { name: "雪人",     img: "assets/gifts/snowman.svg" },
    { name: "姜饼人",   img: "assets/gifts/gingerbread.svg" },
    { name: "小鹿",     img: "assets/gifts/reindeer.svg" }
  ],

  // 姿态模型（浏览器本地推理，不上传画面）。需要联网下载一次脚本和模型文件。
  mediapipe: {
    module: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs",
    wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
  }
};
