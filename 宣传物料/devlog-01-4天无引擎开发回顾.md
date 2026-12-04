# Devlog #1 草稿：4 天无引擎纯 JS 开发回顾（宣发部，2026-12-04）

> 状态：**已发布（2026-12-04）**：https://jerrykimo.itch.io/shift-change/devlog/1831550/how-we-built-shift-change-in-4-days-with-plain-javascript-no-engine-8-verified-levels （投票期内未动游戏 zip 包）。
> 建议分类（Classification）：`Postmortem` 或 `Devlog`
> 配图：正文开头插入 `美术/itch封面/itch封面-630x500-gif-v1-2026-12-03.gif`（第 2 关换班踩门推箱 3 秒动图）。

---

## 英文标题（贴进 itch.io Devlog Title）

```
How we built Shift Change in 4 days with plain JavaScript (no engine, 8 verified levels)
```

中文意思：我们怎么用 4 天、不靠引擎、纯 JavaScript 做出《Shift Change》（含 8 个自动验证过的关卡）

---

## 英文正文（贴进 itch.io Devlog 正文框，开头插入新 GIF 动图）

```
[在此插入图片：美术/itch封面/itch封面-630x500-gif-v1-2026-12-03.gif]

Thanks to everyone who has played, rated, and left such thoughtful comments on Shift Change during the first couple of days of Game Off 2026 voting!

Since a few players asked how the game was put together, here's a quick look behind the scenes of our 4-day sprint.

1. Starting late — and going engine-free
We joined Game Off in early November, then didn't touch the project until November 27 — leaving 4 days before the deadline. Instead of fighting a full game engine, we went with plain JavaScript and a single HTML5 <canvas>: zero dependencies, zero build step, and every sprite and light glow drawn in code. You can literally double-click game/index.html to play offline.

2. Making sure every level actually needs every robot
Time-loop / shift-replay puzzles break easily if a level can be cheesed with one robot or if a subtle step-order bug sneaks in. Before writing level data into the game, we built a small Python simulator (docs/关卡验证/sim.py) to verify all 8 levels:
- The reference solution must load every crate onto a truck.
- Removing any robot must make the level unsolvable.
Then we ran an automated check comparing the JS rules against the Python simulator turn by turn across 300 random replays per level, plus a headless Chrome test that plays all 8 levels with real key presses.

3. Sound without breaking offline play
For the cozy night-depot mood, we paired pmiller's CC0 "Calm Track" with 15 crisp depot sound effects rendered offline with Lumina SFX (from CC0 Freesound recordings), keeping Web Audio synthesized effects as an automatic fallback if audio files ever fail to load.

4. What's next (after voting!)
We're keeping the build frozen during the voting period (per jam rules), so no gameplay changes right now. We've already noted your great feedback — especially the difficulty jump between Level 2 ("Hold the Door") and Level 3 ("Clock Out") — and would love to add smoother bridging levels and new depot mechanics after voting wraps up.

The full source code (MIT License) is up on GitHub if you're curious:
https://github.com/jerrykimo/shift-change

If you're also in Game Off 2026, drop your game in the comments — happy to play and rate!
```

---

## 中文大意（给王三审稿用，不贴）

1. **开场**：放上新的 3 秒动图，感谢投票期前两天来玩、打分和留言的玩家。
2. **4 天冲刺、不用引擎**：11 月 27 日才动手只剩 4 天，干脆放弃重引擎，纯 JS + 单画布零依赖、画面全代码画，双击 `index.html` 就能离线玩。
3. **8 关全部自动验证**：换班解谜最怕出现逃课解或顺序 bug，先用 Python 模拟器逐关验证（有解 + 少一个机器人必过不去），再让 JS 规则和 Python 模拟器每关跑 300 组随机录像逐回合比对，外加无头 Chrome 真按键通关 8 关。
4. **音效和音乐**：配了 CC0 曲子 *Calm Track* 和 15 个离线渲染的写实音效，加载失败自动退回代码合成兜底。
5. **赛后计划与互评邀请**：遵守规矩投票期不改包；记下了大家反馈的第 2 关到第 3 关难度跨度，赛后计划补过渡关和新机关；附 MIT 开源地址，邀请同赛开发者在评论区留链接互评。
