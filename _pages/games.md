---
layout: archive
permalink: /games/
title: "Games"
author_profile: true
---

<!--
  加一个新游戏，不用改这个页面：
  1. 游戏本体放到 games/游戏名/index.html
  2. 抠图形状的按钮图放到 images/games/游戏名.svg（透明背景）
  3. 在 _games/ 新建 日期-游戏名.md，写好 title、order、icon、blurb、play
-->

<p>动起来玩一玩。点一个图形，游戏会在新标签页打开。</p>

<style>
  .game-shapes { display: flex; flex-wrap: wrap; justify-content: center; gap: 2em 3em; max-width: 620px; list-style: none; margin: 1.5em auto 2em; padding: 0; }
  .game-shapes li { flex: 0 1 260px; margin: 0; }
  .game-shape, .game-shape:visited { display: block; text-align: center; text-decoration: none; color: #2f3337; }
  a.game-shape, a.game-shape:hover, a.game-shape:focus { text-decoration: none !important; }
  .game-shape:hover { text-decoration: none; color: #0a4a8a; }
  /* 投影沿着抠图的轮廓走，而不是一个方框 */
  .game-shape img {
    display: block; width: 100%; aspect-ratio: 1; margin: 0 auto;
    filter: drop-shadow(0 6px 7px rgba(40, 45, 60, .22));
    transition: transform .25s cubic-bezier(.16, 1, .3, 1), filter .25s;
  }
  .game-shape:hover img, .game-shape:focus-visible img { transform: translateY(-8px) rotate(-2deg) scale(1.04); filter: drop-shadow(0 16px 12px rgba(40, 45, 60, .25)); }
  .game-shape:active img { transform: translateY(-1px) scale(.98); }
  .game-shape:focus-visible { outline: 3px solid #0a4a8a; outline-offset: 4px; border-radius: 12px; }
  .game-shape strong { display: block; margin-top: .4em; font-size: 1.25em; line-height: 1.3; }
  .game-shape span { display: block; font-size: .85em; color: #60666c; }
  @media (prefers-reduced-motion: reduce) { .game-shape img { transition: none; } }
</style>

{% assign games = site.games | sort: "order" %}
<ul class="game-shapes">
{% for game in games %}
  <li>
    <a class="game-shape" href="{{ game.play | relative_url }}" target="_blank" rel="noopener">
      <img src="{{ game.icon | relative_url }}" alt="">
      <strong>{{ game.title }}</strong>
      <span>{{ game.blurb }}</span>
    </a>
  </li>
{% endfor %}
</ul>
