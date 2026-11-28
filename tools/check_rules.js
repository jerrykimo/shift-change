// 规则自测：游戏里的规则（game/js/rules.js、session.js）和策划部的 docs/关卡验证/sim.py 结果一样不一样。
// 查五样：1) 每关地图、步数、班数和 levels.py 一字不差；2) 参考答案每一回合的机器人、箱子、门、谁被挡住都一样；
// 3) 每关 300 组随机录像每一回合都一样；4) 照游戏里的玩法（一班一班录、步数没用完按 Shift 下班）跑参考答案，
// 在同一回合过关；5) 撤销、重来、回上一班这些按钮不出错。
// 用法：node tools/check_rules.js        （要装了 python3）
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const R = require('../game/js/rules.js');
const LEVELS = require('../game/js/levels.js');
const Session = require('../game/js/session.js');

const py = execFileSync('python3', [path.join(__dirname, 'sim_trace.py'), '300'], { maxBuffer: 1 << 28 }).toString();
const SIM = JSON.parse(py);

let fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; if (fails <= 30) console.log('  ✗ ' + msg); } }
const sorted = (a) => a.slice().sort((x, y) => x - y);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function traceJS(lv, recs) {
  const rs = recs.map((r) => R.pad(r, lv.steps));
  let st = R.initial(lv, rs.length), wonAt = null;
  const turns = [];
  for (let t = 0; t < lv.steps; t++) {
    st = R.step(lv, st, rs.map((r) => r[t]));
    turns.push({ robots: st.robots, boxes: sorted(st.boxes), opened: sorted(st.opened), blocked: st.blocked });
    if (wonAt === null && R.won(lv, st.boxes)) wonAt = t + 1;
  }
  return { turns, wonAt };
}

function compare(lv, simCase, label) {
  const js = traceJS(lv, simCase.recs);
  ok(js.wonAt === simCase.wonAt, `${label}: 过关回合 游戏=${js.wonAt} sim=${simCase.wonAt}  录像 ${simCase.recs}`);
  ok(R.run(lv, simCase.recs) === simCase.runResult, `${label}: run() 结果不一样`);
  for (let t = 0; t < lv.steps; t++) {
    const a = js.turns[t], b = simCase.turns[t];
    if (!same(a, b)) {
      ok(false, `${label}: 第 ${t + 1} 回合不一样  录像 ${simCase.recs}\n     游戏 ${JSON.stringify(a)}\n     sim  ${JSON.stringify(b)}`);
      return;
    }
  }
  ok(true, '');
}

// 照游戏里的玩法跑一组录像：每班按键，短于步数就按 Shift 下班；返回 session
function playLikeAPlayer(lv, sol) {
  const s = new Session(lv);
  for (let k = 0; k < sol.length; k++) {
    for (const m of sol[k]) { if (s.state !== 'play') break; s.move(m); }
    if (s.state === 'play') s.clockOut();
    if (k < sol.length - 1) {
      ok(s.state === 'end', `第 ${k + 1} 班结束时状态应该是换班，实际 ${s.state}`);
      s.nextShift();
    }
  }
  return s;
}

const table = [];
SIM.forEach((L, i) => {
  const def = LEVELS[i];
  const name = L.name;
  ok(def && same(def.rows, L.rows), `${name}: 地图和 levels.py 不一样\n     游戏 ${JSON.stringify(def && def.rows)}\n     sim  ${JSON.stringify(L.rows)}`);
  ok(def && def.steps === L.steps && def.shifts === L.shifts, `${name}: 步数/班数不一样`);
  ok(def && same(def.sol, L.sol), `${name}: 参考答案不一样`);
  const lv = R.parseLevel(def);

  compare(lv, L.ref, `${name} 参考答案`);
  L.cases.forEach((c, j) => compare(lv, c, `${name} 随机第 ${j + 1} 组`));

  // 照玩家的玩法跑参考答案
  const s = playLikeAPlayer(lv, def.sol);
  ok(s.state === 'won', `${name}: 照玩法跑参考答案没过关（状态 ${s.state}）`);
  ok(s.shift === def.shifts, `${name}: 过关时应该在第 ${def.shifts} 班，实际第 ${s.shift} 班`);
  ok(s.wonTurn === L.ref.wonAt, `${name}: 照玩法过关回合 ${s.wonTurn}，sim 是 ${L.ref.wonAt}`);
  const last = traceJS(lv, def.sol);
  for (let t = 1; t < s.hist.length; t++) {
    const h = s.hist[t];
    ok(same({ robots: h.robots, boxes: sorted(h.boxes), opened: sorted(h.opened), blocked: h.blocked }, last.turns[t - 1]),
      `${name}: 照玩法跑的第 ${t} 回合和直接算的不一样`);
  }

  // 少一个机器人（最后一班不上）应该过不去
  if (def.shifts > 1) {
    ok(R.run(lv, def.sol.slice(0, -1)) === null, `${name}: 少一个机器人居然也过了`);
  }

  // 撤销 / 重来 / 回上一班
  const u = new Session(lv);
  ok(u.undo() === false, `${name}: 第 1 班一步没走时撤销应该什么都不做`);
  u.move('R'); u.move('D');
  ok(u.undo() === 'step' && u.turn() === 1, `${name}: 撤销一步后应该在第 1 步`);
  ok(same(u.now().robots, R.step(lv, R.initial(lv, 1), ['R']).robots), `${name}: 撤销后机器人位置不对`);
  u.restartShift();
  ok(u.turn() === 0 && same(u.now(), R.initial(lv, 1)), `${name}: 重来这一班后应该回到开局`);
  if (def.shifts > 1) {
    for (const m of def.sol[0]) u.move(m);
    if (u.state === 'play') u.clockOut();
    u.nextShift();
    ok(u.shift === 2 && u.recs.length === 1, `${name}: 换到第 2 班`);
    u.move('U');
    u.undo();
    ok(u.shift === 2 && u.turn() === 0, `${name}: 第 2 班撤销到第 0 步`);
    ok(u.undo() === 'shift' && u.shift === 1 && u.recs.length === 0 && u.turn() === 0, `${name}: 第 2 班一步没走时撤销，应该回到第 1 班从头录`);
  }
  // 最后一班走完没过关：Out of shifts，撤销一步能回来
  const o = new Session(lv);
  for (let k = 0; k < def.shifts; k++) { o.clockOut(); if (o.state === 'end') o.nextShift(); }
  ok(o.state === 'out', `${name}: 全部原地等应该 Out of shifts，实际 ${o.state}`);
  ok(o.undo() === 'step' && o.state === 'play', `${name}: Out of shifts 后撤销一步应该能接着走`);

  table.push({ 关: name, 班数: def.shifts, 每班步数: def.steps, 参考答案: def.sol.join(' / '), 'sim 过关回合': L.ref.wonAt, '游戏过关回合': s.wonTurn });
});

console.table(table);
console.log(fails ? `✗ 没通过：${fails} 处不对（共查 ${checks} 处）` : `✓ 全部通过：共查 ${checks} 处，${LEVELS.length} 关 × (参考答案 + 300 组随机录像) 每回合都和 sim.py 一样`);
process.exit(fails ? 1 : 0);
