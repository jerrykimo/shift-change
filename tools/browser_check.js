// 浏览器里的自测：开一个看不见窗口的 Chrome（无头），打开 game/index.html，
// 1) 用真的按键把每关参考答案一班一班按进去（步数没用完按 Shift 下班），看是不是在 sim.py 算的那一回合过关、过关页出没出来；
// 2) 撤销、重来、提前下班、Out of shifts、菜单这些都按一遍；
// 3) 一路截图存到 测试记录/截图-<日期>/；4) 页面报错一条都不许有。
// 用法：node tools/browser_check.js [宽 高]      （默认 1280 720；要装 Google Chrome；Node 22 以上）
// 跑完（出错也一样）会把自己开的 Chrome 关掉、临时文件夹删掉。
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../game/js/rules.js');
const LEVELS = require('../game/js/levels.js');

const ROOT = path.join(__dirname, '..');
const W = +(process.argv[2] || 1280), H = +(process.argv[3] || 720);
const now = new Date(), day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
const OUT = path.join(ROOT, '测试记录', '截图-' + day);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let chrome = null, profile = null;
function cleanup() {
  if (chrome && chrome.exitCode === null) { try { chrome.kill('SIGKILL'); } catch (e) { /* gone */ } }
  if (profile) { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* gone */ } }
}
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });

async function launch() {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shift-change-chrome-'));
  chrome = spawn(CHROME, ['--headless=new', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
    '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--window-size=' + W + ',' + H, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const t = setTimeout(() => reject(new Error('Chrome 没起来')), 15000);
    chrome.stderr.on('data', (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
    chrome.on('exit', () => reject(new Error('Chrome 退出了：' + buf.slice(-400))));
  });
  const port = new URL(wsUrl).port;
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((x) => x.type === 'page');
  return page.webSocketDebuggerUrl;
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const waiting = new Map(), listeners = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && waiting.has(msg.id)) {
        const { res, rej } = waiting.get(msg.id); waiting.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      } else if (msg.method) listeners.forEach((f) => f(msg));
    };
    ws.onerror = reject;
    ws.onopen = () => resolve({
      send(method, params) { return new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params: params || {} })); }); },
      on(f) { listeners.push(f); },
      close() { ws.close(); }
    });
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // 同一天同一尺寸重跑：先清掉上一次这个尺寸的截图，免得编号对不上
  fs.readdirSync(OUT).filter((f) => f.endsWith(`-${W}x${H}.png`)).forEach((f) => fs.unlinkSync(path.join(OUT, f)));
  const cdp = await connect(await launch());
  const errors = [];
  cdp.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value || a.description).join(' '));
  });
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const url = 'file://' + path.join(ROOT, 'game', 'index.html');
  await cdp.send('Page.navigate', { url });
  async function js(expr) {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面里出错：' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
    return r.result.value;
  }
  for (let i = 0; i < 50 && !(await js('!!window.SC')); i++) await sleep(100);
  let shotNo = 0;
  async function shot(name) {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const f = path.join(OUT, String(++shotNo).padStart(2, '0') + '-' + name + '-' + W + 'x' + H + '.png');
    fs.writeFileSync(f, Buffer.from(r.data, 'base64'));
    return f;
  }
  const KEY = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight', W: ' ' };
  async function key(k) { await js(`window.dispatchEvent(new KeyboardEvent('keydown', {key: ${JSON.stringify(k)}, bubbles: true})); true`); await sleep(40); }
  async function waitFor(expr, ms) {
    const end = Date.now() + (ms || 5000);
    while (Date.now() < end) { if (await js(expr)) return true; await sleep(30); }
    return false;
  }
  const playing = `SC.app.page === 'level' && SC.game.phase === 'play' && !SC.game.ff && !SC.game.anim && SC.game.shown === SC.game.s.hist.length - 1`;

  let fails = 0;
  const check = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

  // 标题页、选关页
  await js('SC.resetProgress(); true');
  await sleep(600);
  await shot('标题页');
  await key('Enter');
  check(await waitFor(`SC.app.page === 'select'`), '标题页按 Enter 进选关页');
  // 背景音乐与写实音效：按过键以后，音乐和 15 个音效文件都读得到、能放（Chrome 开了 --mute-audio，不会真的出声）；按 M 静音全停，再按 M 恢复
  check(await waitFor(`SFX.music().kind === 'file' && !SFX.music().paused && SFX.music().time > 0.3`, 4000),
    '背景音乐 Calm Track 读到了、在放：' + JSON.stringify(await js('SFX.music()')).replace(/"src":"[^"]*\//, '"src":".../'));
  check(await waitFor(`Object.values(SFX.sounds()).every(s => s.kind === 'file' && s.ready)`, 4000),
    '15 个写实音效文件都读到了（' + (await js('SFX.sounds().step.ext')) + '）');
  await key('m');
  check(await waitFor(`SFX.isMuted() && SFX.music().paused`, 1000), '按 M 静音，音乐停了');
  await key('m');
  check(await waitFor(`!SFX.isMuted() && !SFX.music().paused`, 2000), '再按 M，音乐接着放');
  await sleep(300);
  await shot('选关页-刚开始');

  // 每关照参考答案按键
  const LAST = LEVELS.length - 1;
  for (let i = 0; i < LEVELS.length; i++) {
    const def = LEVELS[i], lv = R.parseLevel(def), want = R.run(lv, def.sol);
    console.log(`第 ${i + 1} 关（${def.shifts} 班 × ${def.steps} 步，答案 ${def.sol.join(' / ')}）`);
    await js(`SC.startLevel(${i}); true`);
    check(await waitFor(playing, 3000), '进关卡、换班转场结束');
    if (i === 0) await shot('第1关-开局');
    for (let k = 0; k < def.sol.length; k++) {
      const rec = def.sol[k];
      for (let j = 0; j < rec.length; j++) {
        // 第 1 关第 2 步推箱子：停住时钟，动画走到一半截图，看箱子顺着推的方向拉长
        if (i === 0 && j === 1) {
          await js('SC.freeze(true)'); await key(KEY[rec[j]]); await js('SC.tick(0.06); true');
          check(await js('SC.game.anim && SC.game.anim.p > 0.3 && SC.game.anim.p < 0.7'), '推箱子的动画走到一半');
          await shot('第1关-推箱子动画'); await js('SC.freeze(false)');
          continue;
        }
        await key(KEY[rec[j]]);
        await waitFor(`!SC.game.anim || SC.game.phase !== 'play'`, 1000);
        // 中途截几张有代表性的
        if (i === 2 && k === 1 && j === 3) { await waitFor(playing, 1000); await shot('第3关-第2班走到一半'); }
        if (i === 5 && k === 2 && j === 4) { await waitFor(playing, 1000); await shot('第6关-第3班走到一半'); }
        if (i === 3 && k === 2 && j === 4) { await waitFor(playing, 1000); await shot('第4关-第3班穿门'); }
        if (i === 6 && k === 1 && j === 6) { await waitFor(playing, 1000); await shot('第7关-箱子卡在门A里'); }
        if (i === 7 && k === 2 && j === 6) { await waitFor(playing, 1000); await shot('第8关-3号站在门B里'); }
      }
      const st = await js('SC.game.s.state');
      if (st === 'play') {
        await key('Shift');
        if (i === 1 && k === 0) { await sleep(120); await shot('第2关-按Shift提前下班'); }
      }
      if (k < def.sol.length - 1) {
        // 第 5 关换到第 2 班：转场卡片快完时停住时钟，手动走到新机器人从充电桩冒出来一半
        if (i === 4 && k === 0) {
          await waitFor(`SC.game.phase === 'trans' && SC.game.transSwitched && SC.game.phaseT > 0.5`, 3000);
          await js('SC.freeze(true); SC.tick(0.8 - SC.game.phaseT + 0.001); SC.tick(0.1); true');
          check(await js(`SC.game.phase === 'play' && SC.game.popT > 0.05 && SC.game.popT < 0.3`), '换班后新机器人正在冒出来');
          await shot('第5关-新机器人冒出来'); await js('SC.freeze(false)');
        }
        if (i === 1 && k === 0) { await waitFor(`SC.game.phase === 'trans' && SC.game.phaseT > 0.3`, 3000); await shot('第2关-换班转场'); }
        check(await waitFor(playing + ` && SC.game.s.shift === ${k + 2}`, 4000), `换到第 ${k + 2} 班`);
        if (i === 4 && k === 0) await shot('第5关-第2班开始');
        if (i === 3 && k === 1) await shot('第4关-第3班开始');
      }
    }
    check(await waitFor(`SC.game.s.state === 'won'`, 3000), '过关');
    if (i === 0) check(await waitFor(`SC.game.phase === 'won' && SC.game.quake > 0.2`, 1500), '送上车时画面震一下');
    const got = await js('SC.game.s.wonTurn');
    check(got === want, `过关回合 游戏=${got}，sim.py=${want}`);
    if (i === 0 || i === LAST) { await waitFor(`SC.game.phase === 'won' && SC.game.phaseT > 0.5`, 3000); await shot(`第${i + 1}关-Delivered`); }
    check(await waitFor(`SC.app.page === 'clear'`, 4000), '过关页出来了');
    await sleep(i === LAST ? 2400 : 1200);
    if (i === 0 || i === LAST) await shot(i === LAST ? '通关-谢谢游玩' : '过关页');
  }
  check(await js('SC.progress.done.filter(Boolean).length') === LEVELS.length, `${LEVELS.length} 关都记成过了（存在浏览器里）`);

  // 撤销、重来、Out of shifts、菜单
  console.log('按钮和失败情况');
  await js('SC.startLevel(1); true');
  check(await waitFor(playing, 6000), '进第 2 关准备就绪');
  await key('ArrowRight'); await key('ArrowRight'); await waitFor(playing, 5000);
  check(await js('SC.game.s.turn()') === 2, '走了 2 步');
  await key('z'); await waitFor(playing + ' && SC.game.s.turn() === 1', 5000);
  check(await js('SC.game.s.turn()') === 1, '按 Z 撤销一步');
  await key('r'); await waitFor(playing + ' && SC.game.s.turn() === 0', 5000);
  check(await js('SC.game.s.turn() === 0 && SC.game.s.shift === 1'), '按 R 重来这一班');
  await key('Shift');
  check(await waitFor(playing + ' && SC.game.s.shift === 2', 6000), '一步不走按 Shift，换到第 2 班');
  await key('z');
  check(await waitFor(playing + ' && SC.game.s.shift === 1 && SC.game.s.turn() === 0', 6000), '第 2 班一步没走按 Z，回到第 1 班从头录');
  await key('Shift');
  check(await waitFor(playing + ' && SC.game.s.shift === 2', 6000), '再按 Shift 换到第 2 班');
  await key('Shift');
  check(await waitFor(`SC.app.overlay === 'out'`, 6000), '最后一班也用完：出 Out of shifts');
  await sleep(300);
  await shot('Out-of-shifts');
  await key('z');
  check(await waitFor(`SC.app.overlay === null && SC.game.s.state === 'play'`, 4000), 'Out of shifts 时按 Z 撤销一步能接着玩');
  await key('Escape');
  check(await waitFor(`SC.app.overlay === 'menu'`), '按 Esc 出菜单');
  await sleep(200);
  await shot('菜单');
  await key('Escape');
  check(await waitFor(`SC.app.overlay === null`), '再按 Esc 关菜单');
  // 菜单里回选关
  await key('Escape');
  await waitFor(`SC.app.overlay === 'menu'`, 2000);
  await key('ArrowDown'); await key('ArrowDown'); await key('Enter');
  check(await waitFor(`SC.app.page === 'select'`), '菜单里选 Level select 回到选关页');
  await sleep(300);
  await shot('选关页-全过');

  // 旧机器人被挡住：第 6 关第 1 班照答案走，第 2 班你原地不动，1 号第 4 步往右撞上你，头上冒「!」
  console.log('旧机器人被挡住');
  await js('SC.startLevel(5); true');
  await waitFor(playing, 6000);
  for (const m of 'WWRRDDDRR') { await key(KEY[m]); await waitFor(`!SC.game.anim || SC.game.phase !== 'play'`, 1000); }
  await key('Shift');
  await waitFor(playing + ' && SC.game.s.shift === 2', 6000);
  for (let j = 0; j < 4; j++) { await key(' '); await waitFor(playing, 1000); }
  check(await js('SC.game.s.now().blocked[0] === true && SC.game.s.now().robots[0] === SC.game.lv.docks[3]'), '1 号被你挡住、停在 3 号充电桩上');
  await sleep(60);
  await shot('第6关-旧机器人被挡住');

  // 换个存档：只过了第 1 关时，第 3 关是锁着的
  await js(`SC.progress.done = [true]; true`);
  await js(`SC.goSelect(1); true`);
  await key('ArrowRight');
  await key('Enter');
  await sleep(100);
  check(await js(`SC.app.page === 'select'`), '锁着的第 3 关进不去');

  const sfxStats = await js('SFX.sounds()');
  const sfxKeys = Object.keys(sfxStats);
  const notFile = sfxKeys.filter((k) => sfxStats[k].kind !== 'file');
  const unplayed = sfxKeys.filter((k) => !sfxStats[k].plays);
  check(notFile.length === 0, '15 个音效全程未退回合成' + (notFile.length ? '：' + notFile.join(', ') : ''));
  check(unplayed.length === 0, '15 个音效全在自测里触发过' + (unplayed.length ? '（未触发：' + unplayed.join(', ') + '）' : ''));
  await js(`SFX.play('truck'); true`);
  await sleep(80);
  check(await js(`SFX.sounds().truck.active > 0`), '写实音效正在播放');
  await key('m');
  check(await waitFor(`SFX.isMuted() && SFX.sounds().truck.active === 0`, 1000), '按 M 静音，正在放的音效也停了');
  await key('m');

  check(errors.length === 0, '页面没有报错' + (errors.length ? '：' + errors.slice(0, 5).join(' | ') : ''));
  cdp.close();
  cleanup();
  console.log(fails ? `✗ 没通过 ${fails} 项` : '✓ 浏览器自测全部通过');
  console.log('截图在：' + path.relative(ROOT, OUT));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('✗ 跑不下去：' + e.message); cleanup(); process.exit(2); });
