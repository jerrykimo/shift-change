# Shift Change

A turn-based puzzle game about robots on the night shift, made for [GitHub Game Off 2026](https://itch.io/jam/game-off-2026) (theme: **SHIFT**).

**Play it in your browser:** [jerrykimo.itch.io/shift-change](https://jerrykimo.itch.io/shift-change) · [Game Off 2026 submission page](https://itch.io/jam/game-off-2026/rate/5481486)

![Shift Change cover art](美术/itch封面/itch封面-630x500-v1-2026-11-28.png)

## What it is

The night shift at the parcel depot is run by robots. Each robot works one short shift — then the next one clocks in, while the earlier robots repeat their shift exactly as they did it.

Plan across shifts, hold doors open for the robot who comes after you, and get every crate onto a truck. 8 levels.

![Level 3: the orange robot replays its shift while you play the teal one](发布准备/截图/01-level3-clock-out.png)

## How to play

- Each level gives you a few robots and a few steps per shift.
- You control one robot per shift. When the shift ends, the next robot clocks in — and every earlier robot replays what it did, step by step.
- Push crates onto the loading bays next to the trucks. When every bay has a crate, the trucks drive off and the level is done.
- A button opens its door while a robot or a crate sits on it. A door can't close while something is standing in it.
- The small arrow above each earlier robot shows its next move. Earlier robots move first; you move last.
- Done early? Press **Shift** to clock out and skip to the end of the shift.

| Key | Action |
|---|---|
| Arrow keys / WASD | Move |
| Space | Wait one step |
| Shift | Clock out (end your shift early) |
| Z | Undo a step |
| R | Restart the shift |
| Esc | Menu |

The Undo, Restart and Clock out buttons on screen also work with the mouse. A keyboard is required; there are no touch controls.

## Run it locally

No build step, no server, no dependencies.

1. Download or clone this repository.
2. Open `game/index.html` in a web browser (tested in Google Chrome).

Your progress is saved in that browser's local storage, so a different browser starts from level 1.

## How it's made

Plain JavaScript and one `<canvas>` — no engine and no image files. Every graphic is drawn in code. The 15 sound effects in `game/audio/sfx/` were rendered offline with Lumina SFX from CC0 Freesound recordings (with Web Audio API synthesis as an automatic fallback). The background music is ["Calm Track" by pmiller](https://opengameart.org/content/calm-track) (CC0, public domain), from OpenGameArt.

| Path | What's in it |
|---|---|
| `game/index.html` | The page that loads the game |
| `game/js/text.js` | Every piece of English text the player sees |
| `game/js/levels.js` | The 8 level maps and their reference solutions |
| `game/js/rules.js` | Game rules: movement, crates, buttons, doors, win check |
| `game/js/session.js` | Shifts, replaying earlier robots, undo and restart |
| `game/js/sfx.js` | Sound effects (pre-rendered audio files with synthesized fallback) and music playback |
| `game/audio/` | The background music and 15 sound effects (`sfx/`, ogg and mp3) |
| `game/js/main.js` | Drawing, screens and input |
| `docs/` | Design documents and a Python level simulator used to check every level (in Chinese) |
| `tools/` | Automated checks (see below) |
| `美术/` | Art: the itch.io cover and a color reference image (neither is used inside the game) |
| `音效/` | Original music download, rendered realistic SFX masters, and audio notes |
| `发布准备/` | Release notes: itch.io page text, screenshots and the submission checklist (in Chinese) |
| `美术资产清单.md` | Asset list: where every image or sound file came from and its license (in Chinese) |

Some folder names and the team notes (`AGENTS.md`, `进度.md`) are in Chinese, because that's the language we worked in.

### Checks

```bash
node tools/check_rules.js
```

Compares the JavaScript rules with the Python simulator in `docs/` turn by turn, for every level's reference solution and 300 random replays per level. Needs Node.js and Python 3.

```bash
node tools/browser_check.js
```

Opens a headless Google Chrome, plays every level with real key presses and checks that the page reports no errors. Needs Node.js 22+ and Google Chrome (macOS path by default; set the `CHROME` environment variable elsewhere). Screenshots go to `测试记录/` and are not committed.

## How AI was used

Game Off allows AI tools and asks entrants to say how they used them. Here is ours:

- **Claude (Anthropic)**, through Claude Code, wrote the game code, designed the levels and checked each one with the simulator in `docs/`, and wrote the in-game text. jerrykimo picked the idea, approved the design and made the calls.
- **OpenAI GPT Image**, through Codex, made a mood/color reference image (not in the game) and the itch.io cover art.
- There are no AI-generated images or audio in the game: everything you see is drawn in code, the sound effects are rendered offline with Lumina SFX from CC0 Freesound recordings (with code-synthesized fallback), and the music is a public-domain track by pmiller.

## Credits

Made by jerrykimo for GitHub Game Off 2026.

SFX: rendered with Lumina SFX (Lumina Open Game Audio License 1.0, CC0 Freesound sources; full source list in `美术资产清单.md`).

Music: ["Calm Track" by pmiller](https://opengameart.org/content/calm-track) (CC0).

## License

[MIT](LICENSE) © 2026 jerrykimo.

The background music, "Calm Track" by pmiller, is in the public domain (CC0). The realistic sound effects in `game/audio/sfx/` and `音效/写实音效/` are licensed under the Lumina Open Game Audio License 1.0 (built from CC0-1.0 Freesound recordings) and may be used and distributed as part of the game.
