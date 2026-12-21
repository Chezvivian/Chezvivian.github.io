// 圣诞接星星 —— 配置文件（改完刷新页面即可生效）
window.GAME_CONFIG = {
  // 一局时长（秒）。设为 0 表示不限时，由玩家点右上角「结束」（不限时时每 20 秒升一档速度）。
  durationSeconds: 45,

  // 星星大小；速度用「每秒走过屏幕高度的几分之几」表示
  stars: {
    sizeRatio: 0.07,
    bigChance: 0.12,        // 出现「大金星」的概率
    bigScale: 1.6,          // 大金星的大小倍数
    bigValue: 3,            // 大金星值几分
    bigSpeedFactor: 0.85    // 大金星下落稍慢，更容易接
  },

  // 三档速度：整局时间平均分成三段，依次进入第 1、2、3 档
  speedStages: [
    { name: "慢慢来", speed: 0.15, interval: 1.0,  snowChance: 0.10 },
    { name: "加快啦", speed: 0.22, interval: 0.75, snowChance: 0.18 },
    { name: "最快！", speed: 0.30, interval: 0.55, snowChance: 0.25 }
  ],

  // 干扰项：雪花。碰到会扣分，要躲开
  snowflake: {
    penalty: 2,
    sizeRatio: 0.075
  },

  // 判定：头/手光圈半径 × hitScale + 星星半径，碰到就算接到（比光圈稍大）
  ring: {
    radiusRatio: 0.075,
    hitScale: 1.4
  },

  // 识别丢失某个部位时，保留最后位置多久（秒），之后光圈逐渐淡出
  holdSeconds: 0.9,

  // 奖励档位：第一次达到该分数时，随机一件礼物挂到圣诞树上（不暂停游戏），每档只奖励一次
  rewardTiers: [
    { score: 8,  title: "小星星" },
    { score: 16, title: "亮星星" },
    { score: 24, title: "大星星" },
    { score: 32, title: "闪亮星" },
    { score: 40, title: "超级星" },
    { score: 50, title: "圣诞之星" }
  ],

  // 礼物列表：img 是相对于本目录的图片路径，想换图直接替换对应文件
  gifts: [
    { name: "圣诞袜",   img: "assets/gifts/sock.svg" },
    { name: "铃铛",     img: "assets/gifts/bell.svg" },
    { name: "糖果杖",   img: "assets/gifts/candy-cane.svg" },
    { name: "雪人",     img: "assets/gifts/snowman.svg" },
    { name: "姜饼人",   img: "assets/gifts/gingerbread.svg" },
    { name: "小鹿",     img: "assets/gifts/reindeer.svg" }
  ],

  // 背景音乐（浏览器合成的《铃儿响叮当》，无需音频文件）
  music: {
    enabled: true,
    volume: 0.5,            // 0 ~ 1
    bpm: 132
  },

  // 姿态模型（浏览器本地推理，不上传画面）。需要联网下载一次脚本和模型文件。
  mediapipe: {
    module: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs",
    wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
  }
};
