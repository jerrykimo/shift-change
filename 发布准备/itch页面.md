# itch.io 页面文字（宣发部，2026-11-29 v2）

> 用法：灰框里的英文原样贴进 itch.io；每块下面的「中文意思」是给他看的，不贴。
> 按 8 关写（`docs/玩法方案-v0.3-2026-11-28.md`）。「用了哪些 AI」照 `美术资产清单.md` 和各部门实际分工写。
> 游戏名 `Shift Change`、仓库 `https://github.com/jerrykimo/shift-change`、署名 `jerrykimo`、许可 `MIT` 均已拍板。

---

## 一、比赛规矩核对（2026-11-28 发布部看过）

看了比赛主页 https://itch.io/jam/game-off-2026 和主办方置顶的 FAQ（Community 里第一条 *Frequently Asked Questions*，主办方 Lee Reilly 发的）：

- **AI 可以用**：写代码、出图、出音乐都允许，用了 AI 不扣分、不取消资格；**提交的时候会问你用了哪些 AI，要如实填**。
- **必须有公开的 GitHub 仓库**，提交时要填仓库地址。开源许可随便选，代码和美术可以分开定许可。
- **截止**：12 月 1 日 13:37 太平洋时间 = 21:37 UTC（比赛页按看的人的时区显示，看到 4:37 PM 是东部时间，同一个时刻）。推代码到 GitHub 不算提交，必须在 itch.io 比赛页点提交。
- **交了以后**：截止前随便改；投票开始后（12-01 截止后）只修严重的 bug，修了要写一句说明。
- **建议免费**：主办方建议免费玩，方便大家打分。
- 游戏得「在 11 月里做的大部分」——我们 11-03 才开始，没问题。
- **itch.io 自己的规矩**（跟比赛无关，全站都有）：作品页的编辑页里有一栏「AI generation disclosure」（用没用生成式 AI），选「用了」还要勾是哪几类：Graphics（图）、Sound（声音）、Text & Dialog（文字）、Code（代码）。没如实填的作品会被 itch.io 从浏览页里拿掉。

---

## 二、作品页填表（Create new project 那一页，从上往下）

| 栏 | 填什么 | 中文意思 |
|---|---|---|
| Title | `Shift Change` | 游戏名 |
| Project URL | `shift-change` | 网址最后一段，整个网址是 `<他的 itch 用户名>.itch.io/shift-change` |
| Short description or tagline | 见下面第三节 | 一句话简介，浏览页上显示 |
| Classification | `Games` | 游戏 |
| Kind of project | `HTML` | 网页游戏 |
| Release status | `Released` | 已发布 |
| Pricing | `No payments` | 免费，不收钱也不弄打赏（比赛建议免费） |
| Uploads | 上传 `shift-change-web.zip`，勾 **This file will be played in the browser** | 传 zip，勾「在浏览器里玩」 |
| Embed options → Viewport dimensions | `960` × `600` | 网页里游戏框的大小；程序部专门测过这个尺寸 |
| Embed options → Frame options | 勾 **Fullscreen button**；**Mobile friendly** 不勾；**Automatically start on page load** 不勾 | 给全屏按钮；不标手机能玩（没做触屏按钮）；不自动开始，让玩家点一下「Run game」再开始，这样键盘和声音才好使 |
| Description | 见下面第四节 | 正文 |
| Genre | `Puzzle` | 解谜 |
| Tags | `sokoban`, `automation`, `turn-based`, `logic`, `robots`, `cozy`, `short`, `singleplayer`, `time-loop`, `programming`（12-04 已上线：保留最带量的 `sokoban` 和 `automation`，用 `time-loop`、`programming` 替换原泛词 `2d`、`minimalist`） | 标签，共 10 个 |
| AI generation disclosure | 选 **Yes**，勾 **Graphics**、**Text & Dialog**、**Code**；**Sound 不勾** | 用了 AI：封面图是 AI 出的；文字和代码是 Claude 写的；音效是用 Lumina SFX 从 CC0 开源录音离线渲染的（代码合成作兜底），背景音乐是 pmiller 放弃版权（CC0）的曲子 Calm Track，都不是生成式 AI 做的，所以 Sound 不勾。 |
| App store links | 不填 | |
| Custom noun | 不填 | |
| Community | `Comments` | 开评论区，方便收反馈 |
| Visibility & access | 提交比赛前改成 **Public** | 公开 |
| Cover image | **当前线上封面（动态 GIF）**：`美术/itch封面/itch封面-630x500-gif-v1-2026-12-03.gif`（448 KB，3 秒循环演示换班踩门推箱，12-04 已上线）；**备选静态放大版**：`美术/itch封面/itch封面-1260x1000-v2-2026-12-03.png` | 封面，美术部 12-03 新出 |
| Screenshots | `发布准备/截图/` 里的 5 张，按文件名顺序传：`01-level3-clock-out.png`、`02-shift-change-card.png`、`03-level4-night-crew.png`、`04-level-select.png`、`05-title.png` | 截图（1280×720）：第 3 关玩到一半、换班的打卡牌、第 4 关三个机器人、选关页、标题页。没挑第 7、8 关的图，免得剧透解法。程序部后面改了画面的话，上传前重截 |
| 侧栏 More information → Inputs | `Keyboard`、`Mouse` | 用键盘和鼠标玩 |
| Languages | `English` | 英文 |
| Average session | `About a half-hour` | 一局大概半小时（8 关，每关几分钟，他试玩后可以改） |

---

## 三、一句话简介（Short description or tagline）

```
Team up with your past shifts to load the midnight truck.
```

中文意思：和自己上过的班组队，一起把午夜货车装满。

（旧版备查：`Robots work the night shift. Every new shift replays all the shifts before it.`）

---

## 四、正文（Description）

下面整块贴进 Description。itch.io 的正文框是所见即所得的编辑器，不认 Markdown 的星号，所以这里写成纯文字；几个小标题（How to play、Controls 这些）想加粗，贴完在编辑器里选中点 B。贴完看一眼预览。

```
The night shift at the parcel depot is run by robots. Each robot works one short shift — then the next one clocks in, while the earlier robots repeat their shift exactly as they did it.

Plan across shifts, hold doors open for the robot who comes after you, and get every crate onto a truck.

How to play

- Each level gives you a few robots and a few steps per shift.
- You control one robot per shift. When the shift ends, the next robot clocks in — and every earlier robot replays what it did, step by step.
- Push crates onto the loading bays next to the trucks. When every bay has a crate, the trucks drive off and the level is done.
- A button opens its door while a robot or a crate sits on it. A door can't close while something is standing in it.
- The small arrow above each earlier robot shows its next move. Earlier robots move first; you move last.
- Done early? Press Shift to clock out and skip to the end of the shift.

8 levels. Your progress is saved in your browser.

Controls

- Arrow keys / WASD — move
- Space — wait one step
- Shift — clock out (end your shift early)
- Z — undo a step
- R — restart the shift
- Esc — menu

You can also click the Undo, Restart and Clock out buttons on screen. Needs a keyboard — there are no touch controls. If the keys don't respond, click the game once.

About the theme

SHIFT: work shifts, a shift change at the depot — and the Shift key is how you clock out.

Credits

Made by jerrykimo for GitHub Game Off 2026.
Code, level design and text written with Claude (Anthropic). Cover art made with OpenAI GPT Image.
All in-game graphics are drawn in code. Sound effects rendered offline with Lumina SFX from CC0 Freesound sources (with synthesized fallback).
Music: "Calm Track" by pmiller (CC0, OpenGameArt).

How AI was used

- Claude (Anthropic), through Claude Code, wrote the game code (plain JavaScript, no engine), designed the levels and checked each one with a small simulator, and wrote the in-game and page text. jerrykimo picked the idea, approved the design and made the calls.
- OpenAI GPT Image, through Codex, made a mood/color reference image (not in the game) and the cover art for this page.
- There are no AI-generated images or audio in the game: everything you see is drawn by code, the sound effects are rendered offline with Lumina SFX from CC0 Freesound recordings (with synthesized fallback), and the music is a public-domain (CC0) track by pmiller.

Source code

https://github.com/jerrykimo/shift-change (MIT License)
```

游戏名 `Shift Change`、署名 `jerrykimo`、仓库 `https://github.com/jerrykimo/shift-change` 均已定。背景音乐 Calm Track 与 15 个写实音效已接进游戏，通关页制作名单与这里一致。

中文意思（逐段）：

- 包裹分拣站的夜班全是机器人。每个机器人只上一小班，下班后下一个机器人上班，前面的机器人会把自己那一班原样再做一遍。
- 跨班做计划，给后面上班的机器人扶着门，把每个箱子都送上货车。
- **怎么玩**
  - 每关给你几个机器人，每班能走几步。
  - 每班你控制一个机器人。这班结束后下一个机器人上班，之前的机器人一步一步重做它们干过的事。
  - 把箱子推到货车旁边的装货位上。每个装货位上都有箱子，货车开走，过关。
  - 按钮上站着机器人或压着箱子，它管的门就开着。门里站着东西时门关不上。
  - 之前的机器人头上的小箭头告诉你它下一步往哪走。之前的机器人先动，你最后动。
  - 提前干完了？按 Shift 下班，直接跳到这班结束。
- 一共 8 关，进度存在你的浏览器里。
- **操作**：方向键 / WASD 走；空格原地等一步；Shift 下班（提前结束这一班）；Z 撤销一步；R 重来这一班；Esc 菜单。屏幕上的 Undo、Restart、Clock out 按钮也能用鼠标点。要用键盘玩，没有触屏按钮。按键没反应就先在游戏上点一下。
- **跟主题的关系**：SHIFT 是「班次」，是分拣站的「换班」，Shift 键又正好是「下班」键。
- **制作名单**：jerrykimo 为 GitHub Game Off 2026 做的。代码、关卡设计和文字是 Claude（Anthropic 的 AI）写的。封面是 OpenAI GPT Image 出的。游戏里的画面全是代码画的，音效是用 Lumina SFX 从 CC0 Freesound 录音离线渲染的（代码合成作兜底）。背景音乐是 pmiller 的「Calm Track」（CC0，来自 OpenGameArt）。
- **AI 是怎么用的**
  - Claude（通过 Claude Code）写了游戏代码（纯 JavaScript，没用引擎），设计了关卡并用一个小模拟程序逐关验过，写了游戏里和这个页面上的文字。jerrykimo 挑的点子、拍板的方案、做的决定。
  - OpenAI GPT Image（通过 Codex）出了一张定氛围和配色的参考图（不在游戏里）和这个页面的封面图。
  - 游戏里没有 AI 做的图片和声音：看到的都是代码画的，音效是用 Lumina SFX 从 CC0 Freesound 录音离线渲染的（代码合成作兜底），音乐是 pmiller 放弃版权（CC0）的曲子。
- **源代码**：GitHub 仓库地址（MIT 许可）。

---

## 五、在比赛页提交时要填的

在 https://itch.io/jam/game-off-2026 点 **Submit your project**，选上面建好的作品，然后：

| 问题 | 填什么 |
|---|---|
| GitHub repository URL | `https://github.com/jerrykimo/shift-change` |
| 用了哪些 AI（表上具体怎么问，到时候以表为准） | 贴下面这段 |

```
Yes. Claude (Anthropic), through Claude Code, wrote the code, designed and verified the levels, and wrote the text, with jerrykimo choosing the idea and making the decisions. OpenAI GPT Image, through Codex, made the cover art and a color reference image. All in-game graphics are drawn in code and the sound effects are rendered offline with Lumina SFX from CC0 Freesound sources (with synthesized fallback); the music is "Calm Track" by pmiller (CC0). There are no AI-generated images or audio in the game.
```

中文意思：用了。Claude（通过 Claude Code）写了代码、设计并验证了关卡、写了文字，点子和决定是 jerrykimo 拿的。OpenAI GPT Image（通过 Codex）出了封面和一张配色参考图。游戏里的画面全是代码画的，音效是用 Lumina SFX 从 CC0 Freesound 录音离线渲染的（代码合成作兜底），音乐是 pmiller 的 CC0 曲子「Calm Track」。游戏里没有 AI 做的图片和声音。
