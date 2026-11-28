// Shift Change — pages, drawing, input. Everything is drawn in code on one canvas.
(function () {
  'use strict';
  var T = window.TEXT, R = window.Rules, LEVELS = window.LEVELS, SFX = window.SFX, Session = window.Session;
  var cv = document.getElementById('game'), cx = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1, UI = 1, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- look
  // palette: 美术/定调图/配色说明-v1-2026-11-27.md (chosen 11-28)
  var C = {
    bg: '#2e314c', floor: '#364266', floorLine: '#12192f', wall: '#303666', wallTop: '#454c85', wallFace: '#121836',
    ink: '#0a0e1e', text: '#e9eaeb', dim: '#a4a9c2', warm: '#fccc42', red: '#b43c3c', doorWhite: '#e8dde0',
    green: '#8af654', yellow: '#fcd636', crate: '#c08a5c', crateDark: '#93603c', tape: '#ebc49d',
    truck: '#9c96c0', truckDark: '#6f6a99', tail: '#fc8c29', hazard: '#f6b42a', lamp: '#fce466', eye: '#fffdf0',
    route: '#727896', bar: '#0c122a', cellOn: '#fccc42', cellOff: '#363c60',
    pad: '#262c4f', panel: 'rgba(12,18,42,0.95)', btn: '#363c60', btnHot: '#474f7c'
  };
  var ROBOT = ['#f08a42', '#56bab6', '#9c6eb4'];
  var FONT = '"Avenir Next", "Segoe UI", "Trebuchet MS", system-ui, sans-serif';
  var MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  var DIRV = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], W: [0, 0] };

  function font(px, weight, mono) { return (weight || 600) + ' ' + Math.max(8, Math.round(px)) + 'px ' + (mono ? MONO : FONT); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    var p = hex(a), q = hex(b);
    return '#' + p.map(function (v, i) { return ('0' + Math.round(lerp(v, q[i], t)).toString(16)).slice(-2); }).join('');
  }
  function rgba(h, a) { var p = hex(h); return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')'; }
  // older robots are drawn at about 70% brightness, only the one you control is bright
  function dimmed(h) { return mix(h, C.ink, 0.32); }
  // players who ask their system for less motion get no screen shake
  var REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function easeOutBack(t) { var k = 1.9; return 1 + (k + 1) * Math.pow(t - 1, 3) + k * Math.pow(t - 1, 2); }
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    cx.beginPath();
    cx.moveTo(x + r, y); cx.lineTo(x + w - r, y); cx.quadraticCurveTo(x + w, y, x + w, y + r);
    cx.lineTo(x + w, y + h - r); cx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    cx.lineTo(x + r, y + h); cx.quadraticCurveTo(x, y + h, x, y + h - r);
    cx.lineTo(x, y + r); cx.quadraticCurveTo(x, y, x + r, y); cx.closePath();
  }
  function text(s, x, y, px, color, align, weight, mono) {
    cx.font = font(px, weight, mono); cx.fillStyle = color; cx.textAlign = align || 'left'; cx.textBaseline = 'middle';
    cx.fillText(s, x, y);
  }
  function wrap(s, maxW) {
    var words = s.split(' '), lines = [], line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (cx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }

  // ---------------------------------------------------------------- save
  var SAVE_KEY = 'shift-change-progress-v1';
  var progress = (function () {
    try { var p = JSON.parse(localStorage.getItem(SAVE_KEY)); if (p && p.done) return p; } catch (e) { /* none */ }
    return { done: [] };
  })();
  function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (e) { /* none */ } }
  function unlocked(i) { return i === 0 || !!progress.done[i - 1]; }

  // ---------------------------------------------------------------- app state
  var app = { page: 'title', t: 0, pageT: 0, focus: null, overlay: null, sel: 0 };
  var game = null;
  var buttons = [], lastButtons = [], mouse = { x: -1, y: -1 };

  function goPage(p, focus) { app.page = p; app.pageT = 0; app.overlay = null; app.focus = focus || null; }

  // ---------------------------------------------------------------- buttons (drawn every frame)
  function hit(b) { return mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h; }
  function button(b) {
    buttons.push(b);
    var hot = hit(b) || (b.nav && app.focus === b.id);
    var r = Math.min(10 * UI, b.h / 2);
    cx.save();
    if (b.disabled) cx.globalAlpha = 0.4;
    rr(b.x, b.y + 3 * UI, b.w, b.h, r); cx.fillStyle = C.ink; cx.fill();
    rr(b.x, b.y + (hot && !b.disabled ? 1 : 0) * UI, b.w, b.h, r);
    cx.fillStyle = b.primary ? (hot ? '#ffdf7a' : C.warm) : (hot ? C.btnHot : C.btn);
    cx.fill();
    cx.lineWidth = 2 * UI; cx.strokeStyle = hot ? C.warm : C.ink; cx.stroke();
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + (hot ? 1 : 0) * UI, b.px || 16 * UI, b.primary ? C.ink : C.text, 'center', 700);
    cx.restore();
  }
  function bw(label, px, padX) { cx.font = font(px, 700); return cx.measureText(label).width + padX * 2; }

  function navIds() { return lastButtons.filter(function (b) { return b.nav && !b.disabled; }).map(function (b) { return b.id; }); }
  function navMove(d) {
    var ids = navIds(); if (!ids.length) return;
    var i = ids.indexOf(app.focus);
    app.focus = ids[i < 0 ? 0 : (i + d + ids.length) % ids.length];
    SFX.play('ui');
  }
  function activate(id) {
    for (var i = 0; i < lastButtons.length; i++) {
      var b = lastButtons[i];
      if (b.id === id && !b.disabled) { SFX.play('ui'); b.onClick(); return true; }
    }
    return false;
  }

  // ---------------------------------------------------------------- level setup
  function startLevel(i) {
    var def = LEVELS[i], lv = R.parseLevel(def);
    game = {
      i: i, def: def, lv: lv, s: new Session(lv), shown: 0, anim: null,
      phase: 'trans', phaseT: 0, transTo: 1, transSwitched: true,
      ff: false, facing: [], bang: [], doorO: {}, press: {}, shake: [], parts: [], youT: 0, outShown: false,
      pred: null, predKey: '', quake: 0, popT: -1
    };
    game.trucks = findTrucks(lv);
    game.trucks.forEach(function () { game.shake.push(0); });
    var st = game.s.now();
    for (var p in lv.doors) game.doorO[p] = st.opened.indexOf(+p) >= 0 ? 1 : 0;
    for (var q in lv.plates) game.press[q] = 0;
    resetFacing();
    goPage('level');
    SFX.play('whistle');
  }

  function resetFacing() {
    game.facing = []; game.bang = [];
    for (var i = 0; i < 3; i++) { game.facing.push('D'); game.bang.push(0); }
    game.youT = 0;
  }

  // truck sits on the outer wall next to each truck spot, pointing out of the map
  function findTrucks(lv) {
    var out = [];
    lv.goals.forEach(function (g) {
      var r = Math.floor(g / lv.w), c = g % lv.w;
      var dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (var k = 0; k < dirs.length; k++) {
        var nr = r + dirs[k][0], nc = c + dirs[k][1];
        var edge = nr === 0 || nc === 0 || nr === lv.h - 1 || nc === lv.w - 1;
        if (edge && lv.wall[nr * lv.w + nc]) { out.push({ goal: g, r: r, c: c, dr: dirs[k][0], dc: dirs[k][1] }); return; }
      }
      out.push({ goal: g, r: r, c: c, dr: 0, dc: 1 });
    });
    return out;
  }

  function layout(g) {
    // the truck starts at the inner edge of the outer wall and sticks out about 1.5 tiles past the map
    var lv = g.lv, EXT = 1.55;
    var minX = 0, minY = 0, maxX = lv.w, maxY = lv.h;
    g.trucks.forEach(function (t) {
      if (t.dc === 1) maxX = lv.w + EXT;
      if (t.dc === -1) minX = -EXT;
      if (t.dr === 1) maxY = lv.h + EXT;
      if (t.dr === -1) minY = -EXT;
    });
    var top = 104 * UI, bottom = 112 * UI, side = 30 * UI;
    var aw = W - side * 2, ah = H - top - bottom;
    var S = Math.floor(Math.min(aw / (maxX - minX), ah / (maxY - minY), 84 * Math.max(1, UI)));
    S = Math.max(S, 20);
    var ox = side + (aw - (maxX - minX) * S) / 2 - minX * S;
    var oy = top + (ah - (maxY - minY) * S) / 2 - minY * S;
    g.L = { S: S, ox: Math.round(ox), oy: Math.round(oy), mapTop: oy, mapBottom: oy + lv.h * S, maxY: oy + maxY * S };
  }
  function cxOf(g, p) { return g.L.ox + (p % g.lv.w + 0.5) * g.L.S; }
  function cyOf(g, p) { return g.L.oy + (Math.floor(p / g.lv.w) + 0.5) * g.L.S; }

  // ---------------------------------------------------------------- level logic glue
  var TRANS = 0.8, TRANS_SWITCH = 0.32;

  function canAct() {
    var g = game;
    return g && app.page === 'level' && !app.overlay && g.phase === 'play' && !g.ff;
  }

  function doMove(m) {
    var g = game;
    if (!canAct() || g.s.state !== 'play') return;
    g.s.move(m);
    g.youT = 99;
  }
  function doClockOut() {
    var g = game;
    if (!canAct() || g.s.state !== 'play') return;
    g.s.clockOut();
    g.ff = true;
    g.youT = 99;
    SFX.play('clock');
  }
  function doUndo() {
    var g = game;
    if (!g || app.page !== 'level' || g.phase !== 'play' || g.ff || app.overlay === 'menu') return;
    var before = displayState(g).state;
    var r = g.s.undo();
    if (!r) { SFX.play('bump'); return; }
    SFX.play('undo');
    app.overlay = null; g.outShown = false;
    if (r === 'shift') {
      g.shown = 0; g.anim = null; resetFacing();
      g.phase = 'trans'; g.phaseT = TRANS_SWITCH; g.transTo = g.s.shift; g.transSwitched = true;
      syncDoors(g, true);
    } else {
      g.shown = Math.min(g.shown, g.s.hist.length - 1);
      g.anim = { from: before, to: g.s.hist[g.shown], p: 0, dur: 0.09, advance: false };
    }
  }
  function doRestartShift() {
    var g = game;
    if (!g || app.page !== 'level' || g.phase !== 'play' || g.ff || app.overlay === 'menu') return;
    if (!g.s.restartShift()) return;
    SFX.play('undo');
    app.overlay = null; g.outShown = false;
    g.shown = 0; g.anim = null; resetFacing(); syncDoors(g, true);
    g.popT = 0;
  }
  function doRestartLevel() {
    var i = game.i;
    startLevel(i);
  }

  function syncDoors(g, snap) {
    var st = g.s.hist[g.shown];
    for (var p in g.lv.doors) if (snap) g.doorO[p] = st.opened.indexOf(+p) >= 0 ? 1 : 0;
  }

  function movesAt(g, t) {
    var ms = g.s.recs.map(function (r) { return r[t]; });
    ms.push(g.s.cur[t]);
    return ms;
  }

  // what is on screen right now: positions between two turns
  function displayState(g) {
    var a = g.anim;
    if (!a) { var st = g.s.hist[g.shown]; return { state: st, from: st, to: st, p: 1, moves: null }; }
    var p = clamp(a.p, 0, 1);
    return { state: p < 0.5 ? a.from : a.to, from: a.from, to: a.to, p: p, moves: a.moves, advance: a.advance };
  }

  function startStep(g) {
    var s = g.s, from = s.hist[g.shown], to = s.hist[g.shown + 1];
    var queue = s.hist.length - 1 - g.shown;
    var moves = movesAt(g, g.shown);
    g.anim = { from: from, to: to, p: 0, dur: g.ff ? 0.085 : (queue > 1 ? 0.07 : 0.12), advance: true, moves: moves };
    // sounds and little effects for this turn
    var pi = to.robots.length - 1;
    moves.forEach(function (m, i) {
      if (m !== 'W') g.facing[i] = m;
      if (i < pi) {
        if (to.blocked[i]) { g.bang[i] = 0.9; SFX.play('blocked'); }
        else if (m !== 'W') SFX.play('step2');
      }
    });
    if (!g.ff) {
      if (moves[pi] !== 'W') SFX.play(to.blocked[pi] ? 'bump' : 'step');
    }
    if (to.pushes.length) {
      SFX.play('push');
      to.pushes.forEach(function (ps) { dust(g, ps.to, moves[ps.by]); });
    }
    var occ = function (st, p) { return st.robots.indexOf(p) >= 0 || st.boxes.indexOf(p) >= 0; };
    for (var q in g.lv.plates) if (occ(from, +q) !== occ(to, +q)) { SFX.play('button'); break; }
    var opened = to.opened.some(function (d) { return from.opened.indexOf(d) < 0; });
    var closed = from.opened.some(function (d) { return to.opened.indexOf(d) < 0; });
    if (opened) SFX.play('doorOpen'); else if (closed) SFX.play('doorClose');
    g.trucks.forEach(function (tk, k) {
      if (to.boxes.indexOf(tk.goal) >= 0 && from.boxes.indexOf(tk.goal) < 0) { g.shake[k] = 1; g.quake = Math.max(g.quake, 0.5); }
    });
  }

  function dust(g, cell, m) {
    var d = DIRV[m] || [0, 0], S = g.L ? g.L.S : 60;
    for (var i = 0; i < 5; i++) {
      g.parts.push({ cell: cell, ox: -d[0] * 0.4 + (Math.random() - 0.5) * 0.4, oy: -d[1] * 0.4 + 0.25 + (Math.random() - 0.5) * 0.2,
        vx: (Math.random() - 0.5) * 0.6 - d[0] * 0.5, vy: -Math.random() * 0.3, life: 0.35 + Math.random() * 0.2, max: 0.5, kind: 'dust', size: 0.06 + Math.random() * 0.05 });
    }
    void S;
  }
  function confetti(g) {
    var cols = [C.warm, ROBOT[0], ROBOT[1], ROBOT[2], C.green, '#ffffff'];
    g.trucks.forEach(function (tk) {
      for (var i = 0; i < 26; i++) {
        g.parts.push({ cell: tk.goal, ox: tk.dc * 0.5, oy: tk.dr * 0.5, vx: (Math.random() - 0.5) * 5 - tk.dc * 2, vy: -2.5 - Math.random() * 3 - tk.dr * 2,
          life: 1.4 + Math.random() * 0.6, max: 2, kind: 'conf', color: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, size: 0.09 });
      }
    });
  }

  function updateLevel(dt) {
    var g = game, s = g.s;
    g.youT += dt;
    // doors and buttons ease toward what the shown state says
    var ds = displayState(g), target = ds.to;
    for (var p in g.lv.doors) {
      var want = target.opened.indexOf(+p) >= 0 ? 1 : 0;
      g.doorO[p] += (want - g.doorO[p]) * Math.min(1, dt * 14);
    }
    for (var q in g.lv.plates) {
      var on = target.robots.indexOf(+q) >= 0 || target.boxes.indexOf(+q) >= 0 ? 1 : 0;
      g.press[q] += (on - g.press[q]) * Math.min(1, dt * 18);
    }
    g.shake = g.shake.map(function (v) { return Math.max(0, v - dt * 2.2); });
    g.quake = Math.max(0, g.quake - dt * 1.8);
    if (g.popT >= 0 && g.phase !== 'trans') g.popT += dt;
    g.bang = g.bang.map(function (v) { return Math.max(0, v - dt); });
    g.parts = g.parts.filter(function (pt) {
      pt.life -= dt;
      if (pt.kind === 'conf') { pt.vy += 7 * dt; pt.rot += pt.vr * dt; }
      pt.ox += pt.vx * dt; pt.oy += pt.vy * dt;
      return pt.life > 0;
    });

    if (g.phase === 'trans') {
      g.phaseT += dt;
      if (!g.transSwitched && g.phaseT >= TRANS_SWITCH) {
        s.nextShift();
        g.shown = 0; g.anim = null; resetFacing(); syncDoors(g, true);
        g.transSwitched = true;
        SFX.play('whistle');
      }
      if (g.phaseT >= TRANS) { g.phase = 'play'; g.popT = 0; }
      return;
    }
    if (g.phase === 'won') {
      g.phaseT += dt;
      if (g.phaseT >= 2.0) goClear();
      return;
    }

    if (g.anim) {
      g.anim.p += dt / g.anim.dur;
      if (g.anim.p >= 1) { if (g.anim.advance) g.shown++; g.anim = null; }
    }
    if (!g.anim && g.shown < s.hist.length - 1) startStep(g);
    if (!g.anim && g.shown === s.hist.length - 1) {
      if (s.state !== 'play') g.ff = false;
      if (s.state === 'end') {
        g.phase = 'trans'; g.phaseT = 0; g.transTo = s.shift + 1; g.transSwitched = false;
        SFX.play('clock');
      } else if (s.state === 'won') {
        g.phase = 'won'; g.phaseT = 0;
        g.trucks.forEach(function (tk, k) { g.shake[k] = 1.4; });
        g.quake = 0.85;
        confetti(g);
        SFX.play('delivered');
        progress.done[g.i] = true; saveProgress();
      } else if (s.state === 'out' && !g.outShown) {
        g.outShown = true; app.overlay = 'out'; app.focus = 'o-undo';
        SFX.play('out');
      }
    }
  }

  function goClear() {
    var last = game.i === LEVELS.length - 1;
    goPage('clear', last ? 'c-select' : 'c-next');
    app.truckSound = false;
  }

  // future of each older robot this shift, if you stand still (for the dotted route)
  function predict(g) {
    var s = g.s, key = s.shift + ':' + s.hist.length + ':' + g.shown;
    if (g.predKey === key) return g.pred;
    var st = s.hist[g.shown], list = [], t = g.shown;
    while (t < g.lv.steps) {
      var ms = s.recs.map(function (r) { return r[t]; });
      ms.push(t < s.cur.length ? s.cur[t] : 'W');
      st = R.step(g.lv, st, ms);
      list.push(st);
      t++;
    }
    g.pred = list; g.predKey = key;
    return list;
  }

  // ---------------------------------------------------------------- drawing: pieces
  function backdrop() {
    cx.fillStyle = C.bg; cx.fillRect(0, 0, W, H);
    var gs = 48 * UI;
    cx.strokeStyle = 'rgba(255,255,255,0.025)'; cx.lineWidth = 1;
    cx.beginPath();
    for (var x = (W / 2) % gs; x < W; x += gs) { cx.moveTo(x, 0); cx.lineTo(x, H); }
    for (var y = (H / 2) % gs; y < H; y += gs) { cx.moveTo(0, y); cx.lineTo(W, y); }
    cx.stroke();
    var v = cx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    cx.fillStyle = v; cx.fillRect(0, 0, W, H);
  }

  function glow(x, y, r, a) {
    var gr = cx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(C.lamp, a)); gr.addColorStop(1, rgba(C.lamp, 0));
    cx.fillStyle = gr; cx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function stripes(x, y, w, h, c1, c2, sw) {
    cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip();
    cx.fillStyle = c1; cx.fillRect(x, y, w, h);
    cx.fillStyle = c2;
    for (var k = -h; k < w + h; k += sw * 2) {
      cx.beginPath(); cx.moveTo(x + k, y + h); cx.lineTo(x + k + sw, y + h); cx.lineTo(x + k + sw + h, y); cx.lineTo(x + k + h, y); cx.closePath(); cx.fill();
    }
    cx.restore();
  }

  function glyph(m, x, y, sz, color) {
    cx.fillStyle = color; cx.strokeStyle = color;
    if (m === 'W' || !DIRV[m]) {
      cx.beginPath(); cx.arc(x, y, sz * 0.2, 0, TAU); cx.fill();
      return;
    }
    var d = DIRV[m], ang = Math.atan2(d[1], d[0]);
    cx.save(); cx.translate(x, y); cx.rotate(ang);
    cx.beginPath();
    cx.moveTo(sz * 0.5, 0); cx.lineTo(-sz * 0.05, -sz * 0.45); cx.lineTo(-sz * 0.05, -sz * 0.17); cx.lineTo(-sz * 0.48, -sz * 0.17);
    cx.lineTo(-sz * 0.48, sz * 0.17); cx.lineTo(-sz * 0.05, sz * 0.17); cx.lineTo(-sz * 0.05, sz * 0.45); cx.closePath();
    cx.fill();
    cx.restore();
  }

  function drawRobot(x, y, S, idx, o) {
    o = o || {};
    var col = ROBOT[idx % 3], body = o.dim ? dimmed(col) : col, head = mix(body, '#ffffff', 0.16);
    var lw = Math.max(2, S * 0.045), f = DIRV[o.facing || 'D'] || [0, 1];
    var bob = o.bob || 0;
    cx.save();
    if (o.alpha != null) cx.globalAlpha = o.alpha;
    // shadow
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    cx.beginPath(); cx.ellipse(x, y + S * 0.36, S * 0.32, S * 0.09, 0, 0, TAU); cx.fill();
    if (o.player) {
      cx.strokeStyle = rgba(col, 0.45 + 0.25 * Math.sin(app.t * 5)); cx.lineWidth = Math.max(2, S * 0.04);
      cx.beginPath(); cx.ellipse(x, y + S * 0.3, S * 0.44, S * 0.17, 0, 0, TAU); cx.stroke();
    }
    y += bob;
    // wheels
    cx.fillStyle = C.ink;
    rr(x - S * 0.33, y + S * 0.18, S * 0.14, S * 0.2, S * 0.04); cx.fill();
    rr(x + S * 0.19, y + S * 0.18, S * 0.14, S * 0.2, S * 0.04); cx.fill();
    // body
    rr(x - S * 0.29, y - S * 0.12, S * 0.58, S * 0.46, S * 0.1);
    cx.fillStyle = body; cx.fill(); cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    cx.fillStyle = 'rgba(0,0,0,0.16)';
    rr(x - S * 0.29, y + S * 0.2, S * 0.58, S * 0.14, S * 0.08); cx.fill();
    text(String(idx + 1), x, y + S * 0.08, S * 0.24, 'rgba(10,13,25,0.6)', 'center', 800);
    // antenna
    cx.strokeStyle = C.ink; cx.lineWidth = lw * 0.8;
    cx.beginPath(); cx.moveTo(x, y - S * 0.36); cx.lineTo(x, y - S * 0.47); cx.stroke();
    cx.fillStyle = o.dim ? dimmed(C.lamp) : (Math.sin(app.t * 6 + idx) > 0 ? C.eye : C.lamp);
    cx.beginPath(); cx.arc(x, y - S * 0.48, S * 0.045, 0, TAU); cx.fill();
    // ears (small round bolts on both sides of the head)
    cx.fillStyle = mix(body, C.ink, 0.25); cx.lineWidth = lw * 0.8; cx.strokeStyle = C.ink;
    [-1, 1].forEach(function (sd) { cx.beginPath(); cx.arc(x + sd * S * 0.2, y - S * 0.17, S * 0.065, 0, TAU); cx.fill(); cx.stroke(); });
    // head
    cx.beginPath(); cx.arc(x, y - S * 0.18, S * 0.2, 0, TAU);
    cx.fillStyle = head; cx.fill(); cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    // one glowing eye, looking where it last moved
    var ex = x + f[0] * S * 0.08, ey = y - S * 0.18 + f[1] * S * 0.06 - (f[1] < 0 ? S * 0.02 : 0);
    cx.fillStyle = C.ink;
    cx.beginPath(); cx.arc(ex, ey, S * 0.095, 0, TAU); cx.fill();
    if (!o.dim) { cx.shadowColor = col; cx.shadowBlur = S * 0.3; }
    cx.fillStyle = o.dim ? mix(C.eye, C.ink, 0.3) : C.eye;
    cx.beginPath(); cx.arc(ex, ey, S * 0.06, 0, TAU); cx.fill();
    cx.restore();
  }

  function drawCrate(x, y, S, onGoal) {
    var s = S * 0.74, lw = Math.max(2, S * 0.045);
    cx.fillStyle = 'rgba(0,0,0,0.3)';
    rr(x - s / 2 + S * 0.03, y - s / 2 + S * 0.07, s, s, S * 0.06); cx.fill();
    rr(x - s / 2, y - s / 2, s, s, S * 0.06);
    cx.fillStyle = C.crate; cx.fill();
    cx.save(); cx.clip();
    cx.fillStyle = C.crateDark; cx.fillRect(x - s / 2, y + s * 0.3, s, s * 0.2);
    cx.fillStyle = C.tape; cx.fillRect(x - s * 0.09, y - s / 2, s * 0.18, s);
    cx.fillStyle = 'rgba(255,255,255,0.18)'; cx.fillRect(x - s / 2, y - s / 2, s, s * 0.08);
    cx.restore();
    rr(x - s / 2, y - s / 2, s, s, S * 0.06);
    cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    // label
    cx.fillStyle = '#f6ead2'; cx.fillRect(x + s * 0.16, y - s * 0.32, s * 0.24, s * 0.16);
    if (onGoal) {
      cx.strokeStyle = C.green; cx.lineWidth = lw * 1.2;
      rr(x - s / 2 - S * 0.04, y - s / 2 - S * 0.04, s + S * 0.08, s + S * 0.08, S * 0.09); cx.stroke();
    }
  }

  function drawTruckTop(g, tk, k) {
    var S = g.L.S, x = g.L.ox + (tk.c + 0.5 + tk.dc * 0.5) * S, y = g.L.oy + (tk.r + 0.5 + tk.dr * 0.5) * S;
    var sh = g.shake[k] || 0, lw = Math.max(2, S * 0.045);
    cx.save();
    cx.translate(x, y);
    cx.rotate(Math.atan2(tk.dr, tk.dc));
    cx.translate(0, Math.sin(app.t * 55) * sh * S * 0.05);
    // shadow
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(S * 0.08, -S * 0.5, S * 2.45, S * 1.12, S * 0.1); cx.fill();
    // cargo box
    rr(0, -S * 0.56, S * 1.78, S * 1.12, S * 0.08);
    cx.fillStyle = C.truck; cx.fill(); cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    cx.strokeStyle = 'rgba(10,13,25,0.18)'; cx.lineWidth = Math.max(1, S * 0.025);
    for (var i = 1; i < 5; i++) { cx.beginPath(); cx.moveTo(S * 0.36 * i, -S * 0.5); cx.lineTo(S * 0.36 * i, S * 0.5); cx.stroke(); }
    // open back with the dark inside
    cx.fillStyle = '#1a1d36'; rr(S * 0.04, -S * 0.42, S * 0.3, S * 0.84, S * 0.04); cx.fill();
    // rear lights
    cx.fillStyle = C.tail;
    cx.fillRect(-S * 0.02, -S * 0.56, S * 0.08, S * 0.14); cx.fillRect(-S * 0.02, S * 0.42, S * 0.08, S * 0.14);
    // blue stripe + parcel logo on the roof
    cx.fillStyle = C.truckDark; cx.fillRect(S * 0.42, -S * 0.08, S * 1.3, S * 0.16);
    cx.fillStyle = C.crate; rr(S * 0.95, -S * 0.2, S * 0.4, S * 0.4, S * 0.05); cx.fill();
    cx.fillStyle = C.tape; cx.fillRect(S * 1.1, -S * 0.2, S * 0.1, S * 0.4);
    // cab
    rr(S * 1.82, -S * 0.48, S * 0.66, S * 0.96, S * 0.14);
    cx.fillStyle = C.truckDark; cx.fill(); cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    cx.fillStyle = '#23264a'; rr(S * 2.18, -S * 0.4, S * 0.2, S * 0.8, S * 0.06); cx.fill();
    cx.fillStyle = 'rgba(170,210,255,0.5)'; cx.fillRect(S * 2.22, -S * 0.34, S * 0.05, S * 0.3);
    cx.fillStyle = C.ink;
    cx.fillRect(S * 2.0, -S * 0.6, S * 0.1, S * 0.12); cx.fillRect(S * 2.0, S * 0.48, S * 0.1, S * 0.12);
    // headlight beams
    var hb = cx.createLinearGradient(S * 2.48, 0, S * 3.3, 0);
    hb.addColorStop(0, 'rgba(255,240,190,0.28)'); hb.addColorStop(1, 'rgba(255,240,190,0)');
    cx.fillStyle = hb;
    cx.beginPath(); cx.moveTo(S * 2.48, -S * 0.42); cx.lineTo(S * 3.3, -S * 0.62); cx.lineTo(S * 3.3, S * 0.62); cx.lineTo(S * 2.48, S * 0.42); cx.closePath(); cx.fill();
    cx.restore();
  }

  function drawMap(g, ds) {
    var lv = g.lv, L = g.L, S = L.S, r, c, p, lw = Math.max(2, S * 0.045);
    var x0 = L.ox, y0 = L.oy;
    // outline + walls
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(x0 + S * 0.08, y0 + S * 0.14, lv.w * S, lv.h * S, S * 0.2); cx.fill();
    rr(x0 - lw, y0 - lw, lv.w * S + lw * 2, lv.h * S + lw * 2, S * 0.2); cx.fillStyle = C.ink; cx.fill();
    var fl = function (r1, c1) { return r1 >= 0 && c1 >= 0 && r1 < lv.h && c1 < lv.w && !lv.wall[r1 * lv.w + c1]; };
    // a wall cell that touches the floor (also corner-wise) is a raised wall; the rest is dark filler, like outside the room
    var border = [];
    for (r = 0; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
      var nb = false;
      for (var dr = -1; dr <= 1 && !nb; dr++) for (var dc = -1; dc <= 1; dc++) if (fl(r + dr, c + dc)) { nb = true; break; }
      border.push(lv.wall[r * lv.w + c] && nb);
    }
    var filler = mix(C.bg, C.ink, 0.3);
    for (r = 0; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
      p = r * lv.w + c;
      var x = x0 + c * S, y = y0 + r * S;
      if (lv.wall[p]) {
        cx.fillStyle = border[p] ? C.wall : filler; cx.fillRect(x, y, S + 0.5, S + 0.5);
        if (border[p]) {
          cx.fillStyle = 'rgba(10,14,30,0.16)';
          cx.fillRect(x, y, S, Math.max(1, S * 0.02)); cx.fillRect(x, y, Math.max(1, S * 0.02), S);
        }
      } else {
        cx.fillStyle = C.floor; cx.fillRect(x, y, S + 0.5, S + 0.5);
        cx.fillStyle = 'rgba(255,255,255,0.045)'; cx.fillRect(x, y, S, S * 0.06);
      }
    }
    // thin dark grid lines between floor tiles
    cx.strokeStyle = C.floorLine; cx.lineWidth = Math.max(1, S * 0.022);
    for (r = 0; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
      if (!lv.wall[r * lv.w + c]) cx.strokeRect(x0 + c * S + 0.5, y0 + r * S + 0.5, S, S);
    }
    // wall edges: a lit rim where the wall meets the floor, and the wall's front face (seen from slightly above)
    var rim = Math.max(2, S * 0.05);
    for (r = 0; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
      p = r * lv.w + c;
      if (!lv.wall[p]) continue;
      var wx = x0 + c * S, wy = y0 + r * S;
      cx.fillStyle = C.wallTop;
      if (fl(r - 1, c)) cx.fillRect(wx, wy, S, rim);
      if (fl(r, c - 1)) cx.fillRect(wx, wy, rim, S);
      if (fl(r, c + 1)) cx.fillRect(wx + S - rim, wy, rim, S);
      if (fl(r + 1, c)) {
        cx.fillStyle = C.wallFace; cx.fillRect(wx, wy + S * 0.72, S + 0.5, S * 0.28 + 0.5);
        cx.fillStyle = 'rgba(140,160,210,0.22)'; cx.fillRect(wx, wy + S * 0.72, S + 0.5, Math.max(1, S * 0.025));
      }
    }
    for (r = 1; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
      p = r * lv.w + c;
      if (!lv.wall[p] && lv.wall[p - lv.w]) { cx.fillStyle = 'rgba(0,0,0,0.25)'; cx.fillRect(x0 + c * S, y0 + r * S, S, S * 0.16); }
    }
    // bold outlines: where floor meets wall, and (thinner) around the raised walls
    cx.lineCap = 'square';
    function edges(test, width) {
      cx.lineWidth = width; cx.strokeStyle = C.ink; cx.beginPath();
      for (r = 0; r < lv.h; r++) for (c = 0; c < lv.w; c++) {
        var ex = x0 + c * S, ey = y0 + r * S;
        if (r + 1 < lv.h && test(r * lv.w + c, (r + 1) * lv.w + c)) { cx.moveTo(ex, ey + S); cx.lineTo(ex + S, ey + S); }
        if (c + 1 < lv.w && test(r * lv.w + c, r * lv.w + c + 1)) { cx.moveTo(ex + S, ey); cx.lineTo(ex + S, ey + S); }
      }
      cx.stroke();
    }
    edges(function (a, b) { return !!lv.wall[a] !== !!lv.wall[b]; }, lw);
    edges(function (a, b) { return lv.wall[a] && lv.wall[b] && border[a] !== border[b]; }, lw * 0.7);
    cx.lineCap = 'butt';
    cx.strokeStyle = 'rgba(160,180,230,0.12)'; cx.lineWidth = 2;
    cx.strokeRect(x0 - lw - 1, y0 - lw - 1, lv.w * S + lw * 2 + 2, lv.h * S + lw * 2 + 2);
    drawLamps(g);

    // charging pads
    for (var k = 1; k <= lv.shifts; k++) {
      p = lv.docks[k];
      var px = x0 + (p % lv.w) * S, py = y0 + Math.floor(p / lv.w) * S;
      rr(px + S * 0.12, py + S * 0.12, S * 0.76, S * 0.76, S * 0.12);
      cx.fillStyle = C.pad; cx.fill();
      cx.lineWidth = Math.max(2, S * 0.04); cx.strokeStyle = rgba(ROBOT[k - 1], k <= g.s.shift ? 0.8 : 0.35); cx.stroke();
      text(String(k), px + S / 2, py + S / 2, S * 0.36, rgba(ROBOT[k - 1], k <= g.s.shift ? 0.55 : 0.3), 'center', 800);
    }
    // truck spots: hazard border + arrow toward the truck
    g.trucks.forEach(function (tk) {
      var gx = x0 + tk.c * S, gy = y0 + tk.r * S, b = S * 0.12;
      stripes(gx + S * 0.06, gy + S * 0.06, S * 0.88, S * 0.88, C.hazard, C.ink, S * 0.1);
      cx.fillStyle = C.floor; cx.fillRect(gx + S * 0.06 + b, gy + S * 0.06 + b, S * 0.88 - b * 2, S * 0.88 - b * 2);
      cx.save(); cx.globalAlpha = 0.35 + 0.15 * Math.sin(app.t * 3);
      glyph(tk.dc > 0 ? 'R' : tk.dc < 0 ? 'L' : tk.dr > 0 ? 'D' : 'U', gx + S / 2, gy + S / 2, S * 0.4, C.hazard);
      cx.restore();
    });
    // buttons
    for (p in lv.plates) {
      var n = +p, bx = cxOf(g, n), by = cyOf(g, n), pr = g.press[p] || 0;
      cx.beginPath(); cx.arc(bx, by, S * 0.32, 0, TAU); cx.fillStyle = C.wallFace; cx.fill();
      cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
      if (pr > 0.05) { cx.fillStyle = rgba(C.yellow, 0.22 * pr); cx.beginPath(); cx.arc(bx, by, S * 0.46, 0, TAU); cx.fill(); }
      cx.beginPath(); cx.ellipse(bx, by + lerp(-S * 0.03, S * 0.02, pr), S * 0.22, lerp(S * 0.2, S * 0.12, pr), 0, 0, TAU);
      cx.fillStyle = pr > 0.5 ? mix(C.yellow, C.ink, 0.18) : C.yellow; cx.fill(); cx.lineWidth = lw * 0.8; cx.strokeStyle = C.ink; cx.stroke();
      text(lv.plates[p], bx, by + lerp(-S * 0.03, S * 0.02, pr), S * 0.22, C.ink, 'center', 800);
    }
    // doors
    for (p in lv.doors) drawDoor(g, +p, g.doorO[p] || 0);
  }

  // overhead lamps hang on the top wall; each throws a soft round pool of warm light on the floor below
  function lampCols(lv) {
    var inner = lv.w - 2, n = clamp(Math.round(inner / 4), 1, 3), out = [];
    for (var j = 0; j < n; j++) out.push(1 + Math.floor(inner * (j + 0.5) / n));
    return out;
  }
  function drawLamps(g) {
    var lv = g.lv, S = g.L.S, x0 = g.L.ox, y0 = g.L.oy, cols = lampCols(lv);
    var flick = 1 + Math.sin(app.t * 1.7) * 0.03;
    cx.save();
    cx.beginPath();
    for (var p = 0; p < lv.w * lv.h; p++) if (!lv.wall[p]) cx.rect(x0 + (p % lv.w) * S, y0 + Math.floor(p / lv.w) * S, S + 0.5, S + 0.5);
    cx.clip();
    cols.forEach(function (c) {
      var lx = x0 + (c + 0.5) * S, ly = y0 + S * 1.55, rad = S * 2.3 * flick;
      cx.save(); cx.translate(lx, ly); cx.scale(1, 1.15);
      // added light (not paint), so the blue floor gets brighter and warmer instead of going grey
      cx.globalCompositeOperation = 'lighter';
      var gr = cx.createRadialGradient(0, 0, 0, 0, 0, rad);
      gr.addColorStop(0, rgba(C.lamp, 0.2)); gr.addColorStop(0.55, rgba(C.lamp, 0.08)); gr.addColorStop(1, rgba(C.lamp, 0));
      cx.fillStyle = gr; cx.fillRect(-rad, -rad, rad * 2, rad * 2);
      cx.restore();
    });
    cx.restore();
    // the lamp fixtures on the wall
    var lw = Math.max(1.5, S * 0.035);
    cols.forEach(function (c) {
      var lx = x0 + (c + 0.5) * S, ly = y0 + S * 0.62;
      cx.fillStyle = C.ink; cx.fillRect(lx - S * 0.03, y0 + S * 0.1, S * 0.06, S * 0.3);
      cx.beginPath(); cx.ellipse(lx, ly + S * 0.06, S * 0.16, S * 0.07, 0, 0, TAU);
      cx.fillStyle = rgba(C.lamp, 0.9); cx.shadowColor = C.lamp; cx.shadowBlur = S * 0.35; cx.fill(); cx.shadowBlur = 0;
      cx.beginPath(); cx.moveTo(lx - S * 0.2, ly + S * 0.06); cx.quadraticCurveTo(lx - S * 0.18, ly - S * 0.2, lx, ly - S * 0.22);
      cx.quadraticCurveTo(lx + S * 0.18, ly - S * 0.2, lx + S * 0.2, ly + S * 0.06); cx.closePath();
      cx.fillStyle = '#4a5080'; cx.fill(); cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.stroke();
    });
  }

  function drawDoor(g, p, o) {
    var lv = g.lv, S = g.L.S, r = Math.floor(p / lv.w), c = p % lv.w;
    var x = g.L.ox + c * S, y = g.L.oy + r * S, lw = Math.max(2, S * 0.045);
    var wallsLR = lv.wall[p - 1] && lv.wall[p + 1];
    var th = lerp(S * 0.84, S * 0.1, o), rx, ry, rw, rh;
    if (wallsLR) { rw = S; rh = th; rx = x; ry = y + (S - th) / 2; } else { rw = th; rh = S; rx = x + (S - th) / 2; ry = y; }
    if (o < 0.75) {
      stripes(rx, ry, rw, rh, C.doorWhite, C.red, S * 0.11);
    } else {
      cx.fillStyle = C.green; cx.fillRect(rx, ry, rw, rh);
    }
    cx.lineWidth = lw; cx.strokeStyle = C.ink; cx.strokeRect(rx, ry, rw, rh);
    // posts at both ends
    cx.fillStyle = C.wallTop;
    if (wallsLR) { cx.fillRect(x - S * 0.02, y + S * 0.3, S * 0.1, S * 0.4); cx.fillRect(x + S * 0.92, y + S * 0.3, S * 0.1, S * 0.4); }
    else { cx.fillRect(x + S * 0.3, y - S * 0.02, S * 0.4, S * 0.1); cx.fillRect(x + S * 0.3, y + S * 0.92, S * 0.4, S * 0.1); }
    // letter tag
    var tx = x + S / 2, ty = y + S / 2;
    cx.save(); cx.globalAlpha = lerp(1, 0.55, o);
    cx.beginPath(); cx.arc(tx, ty, S * 0.17, 0, TAU); cx.fillStyle = C.ink; cx.fill();
    text(lv.doors[p], tx, ty + S * 0.01, S * 0.22, o > 0.5 ? C.green : '#ffffff', 'center', 800);
    cx.restore();
  }

  function drawPaths(g) {
    var s = g.s, S = g.L.S, k = s.shift - 1;
    if (!k || g.phase === 'trans') return;
    var pred = predict(g);
    for (var i = 0; i < k; i++) {
      var pts = [];
      for (var t = 0; t <= g.shown; t++) pts.push(s.hist[t].robots[i]);
      var past = pts.length;
      pred.forEach(function (st) { pts.push(st.robots[i]); });
      var col = mix(C.route, ROBOT[i], 0.35);
      cx.save();
      cx.lineCap = 'round'; cx.lineJoin = 'round';
      // where it has been this shift
      cx.strokeStyle = rgba(col, 0.22); cx.lineWidth = Math.max(2, S * 0.06);
      line(g, pts.slice(0, past), i);
      // where it is going (dashed)
      cx.setLineDash([S * 0.12, S * 0.12]); cx.lineDashOffset = -app.t * S * 0.4;
      cx.strokeStyle = rgba(col, 0.85); cx.lineWidth = Math.max(2, S * 0.05);
      line(g, pts.slice(past - 1), i);
      cx.setLineDash([]);
      var end = pts[pts.length - 1];
      if (pred.length && end !== pts[past - 1]) {
        cx.strokeStyle = rgba(col, 0.85); cx.lineWidth = Math.max(2, S * 0.04);
        cx.beginPath(); cx.arc(cxOf(g, end) + off(i, S), cyOf(g, end) + off(i, S), S * 0.16, 0, TAU); cx.stroke();
      }
      cx.restore();
    }
  }
  function off(i, S) { return (i - 1) * S * 0.07; }
  function line(g, pts, i) {
    if (pts.length < 2) return;
    var S = g.L.S;
    cx.beginPath();
    cx.moveTo(cxOf(g, pts[0]) + off(i, S), cyOf(g, pts[0]) + off(i, S));
    for (var j = 1; j < pts.length; j++) cx.lineTo(cxOf(g, pts[j]) + off(i, S), cyOf(g, pts[j]) + off(i, S));
    cx.stroke();
  }

  // small speech bubble; the tail points down (tag above the robot) or left (tag beside it)
  function bubble(x, y, S, fill, stroke, side) {
    var w = S * 0.36;
    rr(x - w / 2, y - w / 2, w, w, S * 0.08);
    cx.fillStyle = fill; cx.fill(); cx.lineWidth = Math.max(1.5, S * 0.03); cx.strokeStyle = stroke; cx.stroke();
    cx.beginPath();
    if (side) { cx.moveTo(x - w / 2 + 1, y - S * 0.05); cx.lineTo(x - w / 2 + 1, y + S * 0.05); cx.lineTo(x - w / 2 - S * 0.07, y); }
    else { cx.moveTo(x - S * 0.05, y + w / 2 - 1); cx.lineTo(x + S * 0.05, y + w / 2 - 1); cx.lineTo(x, y + w / 2 + S * 0.07); }
    cx.closePath();
    cx.fillStyle = fill; cx.fill();
  }

  // the robot on shift is hidden under the shift card, then pops up from its pad with a little overshoot
  function popScale(g) {
    if (g.phase === 'trans' && g.transSwitched) return 0;
    if (g.popT < 0) return 1;
    var t = clamp(g.popT / 0.38, 0, 1);
    return t >= 1 ? 1 : easeOutBack(t);
  }

  function drawPieces(g, ds) {
    var s = g.s, S = g.L.S, items = [], e = easeOut(ds.p);
    var from = ds.from, to = ds.to;
    function pos(a, b, m, blocked) {
      var x = lerp(cxOf(g, a), cxOf(g, b), e), y = lerp(cyOf(g, a), cyOf(g, b), e);
      if (blocked && m && m !== 'W' && ds.advance) {
        var d = DIRV[m], k = Math.sin(Math.PI * ds.p) * S * 0.14;
        x += d[0] * k; y += d[1] * k;
      }
      return [x, y];
    }
    to.boxes.forEach(function (b, j) {
      var p = pos(from.boxes[j], b), a = from.boxes[j];
      // a pushed crate stretches along the push and squashes across it, then settles
      var k = ds.advance && a !== b ? Math.sin(Math.PI * clamp(ds.p, 0, 1)) : 0;
      var horiz = Math.floor(a / g.lv.w) === Math.floor(b / g.lv.w);
      var sx = 1 + (horiz ? 0.14 : -0.09) * k, sy = 1 + (horiz ? -0.09 : 0.14) * k;
      items.push({ y: p[1], draw: function () {
        cx.save(); cx.translate(p[0], p[1]); cx.scale(sx, sy);
        drawCrate(0, 0, S, g.lv.goals.indexOf(b) >= 0 && ds.p >= 1);
        cx.restore();
      } });
    });
    var pi = to.robots.length - 1, tags = [];
    to.robots.forEach(function (rp, i) {
      var m = ds.moves ? ds.moves[i] : null, p = pos(from.robots[i], rp, m, to.blocked[i]);
      var player = i === pi;
      var bob = (player && !ds.moves) ? Math.sin(app.t * 4) * S * 0.015 : 0;
      if (ds.moves && m !== 'W' && !to.blocked[i]) bob = -Math.sin(Math.PI * ds.p) * S * 0.06;
      // tag goes beside the robot when another robot stands right above it
      var side = to.robots.some(function (q, j) { return j !== i && q === rp - g.lv.w; });
      var sc = player ? popScale(g) : 1;
      items.push({ y: p[1] + 0.01, draw: function () {
        if (sc <= 0.01) return;
        cx.save();
        if (sc !== 1) { cx.translate(p[0], p[1] + S * 0.36); cx.scale(sc, sc); cx.translate(-p[0], -(p[1] + S * 0.36)); }
        drawRobot(p[0], p[1], S, i, { dim: !player, facing: g.facing[i], player: player, bob: bob });
        cx.restore();
      } });
      if (player && g.popT >= 0 && g.popT < 0.6) {
        var rk = g.popT / 0.6;
        cx.save(); cx.globalAlpha = 1 - rk; cx.strokeStyle = ROBOT[i]; cx.lineWidth = Math.max(2, S * 0.06 * (1 - rk));
        cx.beginPath(); cx.ellipse(p[0], p[1] + S * 0.3, S * (0.25 + 0.4 * easeOut(rk)), S * (0.1 + 0.16 * easeOut(rk)), 0, 0, TAU); cx.stroke();
        cx.restore();
      }
      tags.push(function () { robotTags(g, i, p[0], p[1], player, side); });
    });
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (it) { it.draw(); });
    tags.forEach(function (f) { f(); });
  }

  function robotTags(g, i, x, y, player, side) {
    var s = g.s, S = g.L.S, bx0 = side ? x + S * 0.62 : x, by = side ? y - S * 0.12 : y - S * 0.78;
    if (g.phase === 'trans') return;
    if (!player) {
      var nm = g.shown < g.lv.steps ? s.recs[i][g.shown] : null;
      if (nm && s.state !== 'won') {
        bubble(bx0, by, S, 'rgba(10,13,25,0.9)', ROBOT[i], side);
        glyph(nm, bx0, by, S * 0.24, ROBOT[i]);
      }
      if (g.bang[i] > 0) {
        var k = g.bang[i], bx = side ? x + S * 0.62 : x + S * 0.36, yy = (side ? y - S * 0.55 : y - S * 0.5) - (1 - k) * S * 0.1;
        cx.save(); cx.globalAlpha = Math.min(1, k * 2);
        bubble(bx, yy, S, C.red, C.ink);
        text('!', bx, yy + 1, S * 0.3, '#ffffff', 'center', 900);
        cx.restore();
      }
    } else {
      if (g.ff || (s.state !== 'play' && s.state !== 'won')) {
        cx.save(); cx.globalAlpha = 0.9;
        text('z', x + S * 0.26, by + S * 0.12 + Math.sin(app.t * 3) * S * 0.03, S * 0.22, C.dim, 'center', 800);
        text('z', x + S * 0.4, by - S * 0.02 + Math.sin(app.t * 3 + 1) * S * 0.03, S * 0.28, C.text, 'center', 800);
        cx.restore();
      } else if (g.youT < 3 && s.cur.length === 0 && g.phase === 'play') {
        var w = S * 0.72, a = Math.min(1, (3 - g.youT) * 2), wob = Math.sin(app.t * 5) * S * 0.03;
        var tx = side ? x + S * 0.4 + w / 2 + wob : x, ty = side ? y - S * 0.12 : by + wob;
        cx.save(); cx.globalAlpha = a;
        rr(tx - w / 2, ty - S * 0.16, w, S * 0.32, S * 0.08);
        cx.fillStyle = ROBOT[i]; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = C.ink; cx.stroke();
        cx.beginPath();
        if (side) { cx.moveTo(tx - w / 2 + 1, ty - S * 0.06); cx.lineTo(tx - w / 2 + 1, ty + S * 0.06); cx.lineTo(tx - w / 2 - S * 0.08, ty); }
        else { cx.moveTo(tx - S * 0.06, ty + S * 0.16 - 1); cx.lineTo(tx + S * 0.06, ty + S * 0.16 - 1); cx.lineTo(tx, ty + S * 0.25); }
        cx.closePath(); cx.fill();
        text(T.youTag, tx, ty, S * 0.2, C.ink, 'center', 900);
        cx.restore();
      }
    }
  }

  function drawParts(g) {
    var S = g.L.S;
    g.parts.forEach(function (pt) {
      var x = cxOf(g, pt.cell) + pt.ox * S, y = cyOf(g, pt.cell) + pt.oy * S;
      cx.save(); cx.globalAlpha = clamp(pt.life / (pt.max * 0.5), 0, 1);
      if (pt.kind === 'dust') {
        cx.fillStyle = 'rgba(200,190,170,0.6)'; cx.beginPath(); cx.arc(x, y, pt.size * S, 0, TAU); cx.fill();
      } else {
        cx.translate(x, y); cx.rotate(pt.rot); cx.fillStyle = pt.color;
        cx.fillRect(-pt.size * S * 0.5, -pt.size * S * 0.3, pt.size * S, pt.size * S * 0.6);
      }
      cx.restore();
    });
  }

  // ---------------------------------------------------------------- level page
  function drawTimeline(g, xR, y, maxW) {
    var s = g.s, lv = g.lv, n = lv.shifts, steps = lv.steps;
    var cs = Math.floor(Math.min(24 * UI, (maxW - 30 * UI) / steps, (74 * UI) / n));
    var gap = Math.max(2, cs * 0.14), labW = cs + 6 * UI;
    var w = labW + steps * cs, x = xR - w, h = n * cs + (n - 1) * gap;
    var y0 = y - h / 2, cur = g.shown, k = s.shift - 1;
    for (var i = 0; i < n; i++) {
      var ry = y0 + i * (cs + gap);
      var col = ROBOT[i], active = i === k, past = i < k;
      // little head icon
      cx.beginPath(); cx.arc(x + cs * 0.45, ry + cs / 2, cs * 0.36, 0, TAU);
      cx.fillStyle = i > k ? rgba(col, 0.25) : (past ? dimmed(col) : col); cx.fill();
      cx.lineWidth = 1.5; cx.strokeStyle = C.ink; cx.stroke();
      text(String(i + 1), x + cs * 0.45, ry + cs / 2 + 1, cs * 0.46, C.ink, 'center', 800);
      for (var t = 0; t < steps; t++) {
        var cxp = x + labW + t * cs;
        var walked = t < cur && i <= k;
        rr(cxp + 1, ry + 1, cs - 2, cs - 2, cs * 0.2);
        cx.fillStyle = walked ? (active ? C.cellOn : mix(C.cellOn, C.cellOff, 0.45)) : (i <= k ? C.cellOff : rgba(C.cellOff, 0.45));
        cx.fill();
        var m = past ? s.recs[i][t] : (active && t < cur ? s.cur[t] : null);
        if (m) glyph(m, cxp + cs / 2, ry + cs / 2, cs * 0.55, walked ? rgba(C.ink, active ? 0.9 : 0.7) : mix(col, '#ffffff', 0.1));
      }
    }
    if (cur < steps && g.phase !== 'trans' && s.state !== 'won') {
      cx.strokeStyle = C.warm; cx.lineWidth = 2;
      rr(x + labW + cur * cs - 1, y0 - 3, cs + 2, h + 6, cs * 0.25); cx.stroke();
    }
  }

  function drawLevel() {
    var g = game, s = g.s, lv = g.lv;
    layout(g);
    var L = g.L, S = L.S, ds = displayState(g);
    backdrop();
    var qa = REDUCED_MOTION ? 0 : g.quake * g.quake * S * 0.11;
    cx.save();
    if (qa > 0.2) cx.translate(Math.sin(app.t * 83) * qa, Math.cos(app.t * 61) * qa * 0.8);
    drawMap(g, ds);
    g.trucks.forEach(function (tk, k) { drawTruckTop(g, tk, k); });
    drawPaths(g);
    drawPieces(g, ds);
    drawParts(g);
    cx.restore();

    // top bar
    var pad = 24 * UI, barH = 92 * UI;
    cx.fillStyle = rgba(C.bar, 0.94); cx.fillRect(0, 0, W, barH);
    cx.fillStyle = rgba(C.warm, 0.25); cx.fillRect(0, barH, W, 2);
    text(T.levelLabel(g.i + 1), pad, 22 * UI, 13 * UI, C.dim, 'left', 700);
    text(T.levels[g.i].name, pad, 48 * UI, 26 * UI, C.text, 'left', 800);
    var stepNo = (s.state === 'play' || g.anim) ? Math.min(g.shown + 1, lv.steps) : Math.max(1, g.shown);
    var label = T.shiftLabel + ' ' + s.shift + '/' + lv.shifts + '  ·  ' + T.stepLabel + ' ' + stepNo + '/' + lv.steps;
    text(label, pad, 76 * UI, 15 * UI, C.warm, 'left', 700, true);
    if (g.ff) { cx.font = font(15 * UI, 700, true); text(T.clockedOut.toUpperCase(), pad + cx.measureText(label).width + 16 * UI, 76 * UI, 13 * UI, C.dim, 'left', 700, true); }
    var mW = bw(T.menu, 13 * UI, 12 * UI);
    button({ id: 'menu', x: W - pad - mW, y: barH / 2 - 16 * UI, w: mW, h: 32 * UI, label: T.menu, px: 13 * UI, onClick: openMenu });
    cx.font = font(26 * UI, 800);
    var nameW = Math.max(cx.measureText(T.levels[g.i].name).width, 330 * UI);
    drawTimeline(g, W - pad - mW - 22 * UI, barH / 2, W - pad * 2 - mW - 22 * UI - nameW - 30 * UI);

    // hint + buttons
    var by = H - 50 * UI, bh = 36 * UI, px = 14 * UI, gapB = 10 * UI;
    var labels = [[T.clockOut, 'b-clock', doClockOut, true], [T.restartShift, 'b-restart', doRestartShift], [T.undo, 'b-undo', doUndo]];
    var xr = W - pad, left = xr;
    labels.forEach(function (lb) {
      var w = bw(lb[0], px, 14 * UI);
      left -= w;
      button({ id: lb[1], x: left, y: by, w: w, h: bh, label: lb[0], px: px, onClick: lb[2], primary: lb[3], disabled: !(g.phase === 'play' && !g.ff && !app.overlay && (s.state === 'play' || lb[1] !== 'b-clock')) });
      left -= gapB;
    });
    cx.font = font(12 * UI, 600);
    var help = T.keysHelp;
    if (cx.measureText(help).width < left - pad - 20 * UI) text(help, pad, by + bh / 2, 12 * UI, C.dim, 'left', 600);
    var hintY = Math.min(L.maxY + 30 * UI, by - 26 * UI);
    hintY = Math.max(hintY, L.mapBottom + 22 * UI);
    text(T.levels[g.i].hint, W / 2, Math.min(hintY, by - 22 * UI), 17 * UI, C.text, 'center', 600);

    // overlays
    if (g.phase === 'trans') drawShiftCard(g);
    if (g.phase === 'won') drawWon(g);
    if (app.overlay === 'out') drawOut();
    if (app.overlay === 'menu') drawMenu();
  }

  function drawShiftCard(g) {
    var p = g.phaseT / TRANS, a = p < 0.4 ? p / 0.4 : p > 0.75 ? (1 - p) / 0.25 : 1;
    cx.save();
    cx.globalAlpha = clamp(a, 0, 1) * 0.65; cx.fillStyle = '#070a18'; cx.fillRect(0, 0, W, H);
    cx.globalAlpha = clamp(a * 1.4, 0, 1);
    var cw = 320 * UI, ch = 150 * UI, x = W / 2 - cw / 2, y = H / 2 - ch / 2, sc = 0.85 + 0.15 * easeOut(clamp(p * 2.5, 0, 1));
    cx.translate(W / 2, H / 2); cx.scale(sc, sc); cx.rotate(-0.03); cx.translate(-W / 2, -H / 2);
    rr(x, y + 6 * UI, cw, ch, 10 * UI); cx.fillStyle = C.ink; cx.fill();
    rr(x, y, cw, ch, 10 * UI); cx.fillStyle = '#f3e7cc'; cx.fill(); cx.lineWidth = 3 * UI; cx.strokeStyle = C.ink; cx.stroke();
    for (var i = 0; i < 9; i++) { cx.fillStyle = 'rgba(10,13,25,0.25)'; rr(x + 24 * UI + i * 31 * UI, y + 16 * UI, 14 * UI, 8 * UI, 3 * UI); cx.fill(); }
    var k = g.transTo;
    text(T.timeCard, x + cw / 2, y + 44 * UI, 13 * UI, '#7a6a4a', 'center', 800, true);
    text(T.shiftFlash(k), x + cw / 2, y + 88 * UI, 46 * UI, k ? ROBOT[(k - 1) % 3] : C.red, 'center', 900, true);
    cx.lineWidth = 2 * UI; cx.strokeStyle = C.ink;
    cx.font = font(46 * UI, 900, true);
    cx.strokeText(T.shiftFlash(k), x + cw / 2, y + 88 * UI);
    text(T.onFloor(k), x + cw / 2, y + 126 * UI, 13 * UI, '#7a6a4a', 'center', 700);
    cx.restore();
  }

  function drawWon(g) {
    var p = clamp(g.phaseT / 0.5, 0, 1), sc = 0.6 + 0.4 * easeOut(p) + Math.sin(g.phaseT * 8) * 0.02 * (1 - p);
    cx.save();
    cx.translate(W / 2, g.L.oy + g.lv.h * g.L.S / 2);
    cx.scale(sc, sc); cx.rotate(-0.04);
    cx.font = font(64 * UI, 900);
    cx.lineWidth = 10 * UI; cx.strokeStyle = C.ink; cx.lineJoin = 'round';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.strokeText(T.delivered, 0, 0);
    cx.fillStyle = C.warm; cx.fillText(T.delivered, 0, 0);
    cx.restore();
  }

  function panel(w, h) {
    cx.fillStyle = 'rgba(4,6,14,0.6)'; cx.fillRect(0, 0, W, H);
    var x = W / 2 - w / 2, y = H / 2 - h / 2;
    rr(x, y + 6 * UI, w, h, 14 * UI); cx.fillStyle = C.ink; cx.fill();
    rr(x, y, w, h, 14 * UI); cx.fillStyle = C.panel; cx.fill(); cx.lineWidth = 2 * UI; cx.strokeStyle = 'rgba(255,200,97,0.5)'; cx.stroke();
    return { x: x, y: y };
  }

  function drawOut() {
    var w = 460 * UI, h = 210 * UI, o = panel(w, h);
    text(T.outOfShifts, W / 2, o.y + 50 * UI, 30 * UI, C.warm, 'center', 800);
    cx.font = font(15 * UI, 600);
    wrap(T.outHelp, w - 60 * UI).forEach(function (ln, i) { text(ln, W / 2, o.y + 92 * UI + i * 22 * UI, 15 * UI, C.dim, 'center', 600); });
    var bh = 40 * UI, by = o.y + h - 66 * UI, px = 14 * UI;
    var items = [[T.undo, 'o-undo', doUndo], [T.restartShift, 'o-restart', doRestartShift], [T.restartLevel, 'o-level', doRestartLevel]];
    var ws = items.map(function (it) { return bw(it[0], px, 12 * UI); }), total = ws.reduce(function (a, b) { return a + b; }, 0) + 10 * UI * 2;
    var x = W / 2 - total / 2;
    items.forEach(function (it, i) {
      button({ id: it[1], x: x, y: by, w: ws[i], h: bh, label: it[0], px: px, onClick: it[2], nav: true, primary: i === 0 });
      x += ws[i] + 10 * UI;
    });
  }

  function openMenu() {
    if (app.page !== 'level' || !game || game.phase === 'won') return;
    app.overlay = 'menu'; app.focus = 'm-resume';
    SFX.play('ui');
  }
  function closeMenu() {
    app.overlay = (game && game.s.state === 'out' && game.outShown) ? 'out' : null;
    app.focus = app.overlay === 'out' ? 'o-undo' : null;
  }

  function drawMenu() {
    var w = 340 * UI, h = 330 * UI, o = panel(w, h);
    text(T.paused, W / 2, o.y + 44 * UI, 26 * UI, C.warm, 'center', 800);
    var items = [
      [T.resume, 'm-resume', closeMenu],
      [T.restartLevel, 'm-level', doRestartLevel],
      [T.levelSelect, 'm-select', function () { goSelect(game.i); }],
      [SFX.isMuted() ? T.soundOff : T.soundOn, 'm-sound', function () { SFX.toggle(); }]
    ];
    items.forEach(function (it, i) {
      button({ id: it[1], x: W / 2 - 120 * UI, y: o.y + 80 * UI + i * 56 * UI, w: 240 * UI, h: 42 * UI, label: it[0], px: 16 * UI, onClick: it[2], nav: true, primary: i === 0 });
    });
  }

  // ---------------------------------------------------------------- title page
  function drawTitle() {
    backdrop();
    glow(W / 2, H * 0.28, Math.max(W, H) * 0.45, 0.12);
    var t = app.pageT;
    // little scene: a robot pushes a crate to a truck while two earlier shifts replay as ghosts
    var S = clamp(Math.min(W, H) * 0.085, 36, 76), laneY = H * 0.8, cols = Math.floor(Math.min(W * 0.7, 11 * S) / S);
    var x0 = Math.round(W / 2 - (cols + 2.5) * S / 2);
    cx.fillStyle = C.ink; rr(x0 - 4, laneY - S / 2 - 4, cols * S + 8, S + 8, S * 0.2); cx.fill();
    for (var c = 0; c < cols; c++) {
      cx.fillStyle = C.floor; cx.fillRect(x0 + c * S, laneY - S / 2, S + 0.5, S);
      cx.strokeStyle = C.floorLine; cx.lineWidth = 1; cx.strokeRect(x0 + c * S + 1.5, laneY - S / 2 + 1.5, S - 3, S - 3);
    }
    var fake = { L: { S: S, ox: x0, oy: laneY - S / 2 }, shake: [0] };
    // the robot steps one tile at a time, like in the game
    var loop = 8, u = (t % loop) / loop, span = cols - 1, v = -1 + u * (span + 3);
    var robotPos = Math.min(span - 1, Math.floor(v) + easeOut(v - Math.floor(v))), cratePos = Math.max(0, robotPos + 1);
    drawTruckTop(fake, { r: 0, c: cols - 1, dr: 0, dc: 1 }, 0);
    for (var gI = 2; gI >= 1; gI--) {
      var gp = robotPos - gI * 1.6;
      if (gp > -0.5) drawRobot(x0 + (gp + 0.5) * S, laneY, S, gI, { dim: true, facing: 'R', alpha: 0.5 });
    }
    drawCrate(x0 + (cratePos + 0.5) * S, laneY, S, cratePos >= span);
    if (robotPos > -0.5) drawRobot(x0 + (robotPos + 0.5) * S, laneY, S, 0, { facing: 'R', bob: Math.sin(t * 10) * S * 0.02 });

    // title
    var ty = H * 0.25, px = clamp(W * 0.085, 44, 110);
    cx.save();
    cx.translate(W / 2, ty); cx.rotate(-0.025);
    cx.font = font(px, 900); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    cx.lineWidth = px * 0.16; cx.strokeStyle = C.ink;
    cx.strokeText('SHIFT', 0, -px * 0.5); cx.fillStyle = C.warm; cx.fillText('SHIFT', 0, -px * 0.5);
    cx.strokeText('CHANGE', 0, px * 0.5); cx.fillStyle = C.text; cx.fillText('CHANGE', 0, px * 0.5);
    cx.restore();

    cx.font = font(16 * UI, 600);
    var lines = wrap(T.tagline, Math.min(720 * UI, W - 80));
    var ly = ty + px * 1.35;
    lines.forEach(function (ln, i) { text(ln, W / 2, ly + i * 24 * UI, 16 * UI, C.dim, 'center', 600); });
    var by = ly + lines.length * 24 * UI + 24 * UI;
    button({ id: 'play', x: W / 2 - 110 * UI, y: by, w: 220 * UI, h: 52 * UI, label: T.play, px: 22 * UI, primary: true, nav: true, onClick: function () { goSelect(firstOpen()); } });
    button({ id: 'sound', x: W / 2 - 80 * UI, y: by + 66 * UI, w: 160 * UI, h: 36 * UI, label: SFX.isMuted() ? T.soundOff : T.soundOn, px: 14 * UI, nav: true, onClick: function () { SFX.toggle(); } });
    text(T.footer, W / 2, H - 22 * UI, 12 * UI, 'rgba(151,160,184,0.7)', 'center', 600);
  }

  function firstOpen() {
    for (var i = 0; i < LEVELS.length; i++) if (!progress.done[i]) return unlocked(i) ? i : 0;
    return 0;
  }
  function goSelect(i) { app.sel = i || 0; goPage('select', 'card' + app.sel); game = null; }

  // ---------------------------------------------------------------- level select page
  function drawSelect() {
    backdrop();
    glow(W / 2, H * 0.2, Math.max(W, H) * 0.4, 0.08);
    text(T.selectTitle, W / 2, 70 * UI, 34 * UI, C.text, 'center', 800);
    button({ id: 'back', x: 24 * UI, y: 24 * UI, w: bw(T.back + ' (Esc)', 14 * UI, 14 * UI), h: 36 * UI, label: T.back + ' (Esc)', px: 14 * UI, onClick: function () { goPage('title', 'play'); } });
    var cols = Math.ceil(LEVELS.length / 2), gap = 20 * UI;
    var cw = Math.min(300 * UI, (W - 60 * UI - gap * (cols - 1)) / cols), ch = Math.min(200 * UI, (H - 210 * UI - gap) / 2);
    var x0 = W / 2 - (cw * cols + gap * (cols - 1)) / 2, y0 = 124 * UI;
    LEVELS.forEach(function (def, i) {
      var x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap);
      var open = unlocked(i), done = !!progress.done[i];
      var b = { id: 'card' + i, x: x, y: y, w: cw, h: ch, nav: true, disabled: !open, onClick: function () { startLevel(i); } };
      buttons.push(b);
      var hot = open && (hit(b) || app.focus === b.id);
      cx.save();
      if (!open) cx.globalAlpha = 0.45;
      rr(x, y + 5 * UI, cw, ch, 14 * UI); cx.fillStyle = C.ink; cx.fill();
      rr(x, y - (hot ? 2 : 0) * UI, cw, ch, 14 * UI); cx.fillStyle = hot ? '#3a4170' : '#262b4a'; cx.fill();
      cx.lineWidth = 2 * UI; cx.strokeStyle = hot ? C.warm : 'rgba(255,255,255,0.08)'; cx.stroke();
      var yy = y - (hot ? 2 : 0) * UI, pad = 18 * UI;
      // top row: big number + status on the left, the little map on the right
      text(String(i + 1), x + pad, yy + 34 * UI, 34 * UI, done ? C.green : C.warm, 'left', 900, true);
      if (done || !open) {
        cx.font = font(34 * UI, 900, true);
        var nw = cx.measureText(String(i + 1)).width;
        text(done ? '✓' : T.locked, x + pad + nw + 8 * UI, yy + 36 * UI, (done ? 20 : 13) * UI, done ? C.green : C.dim, 'left', 800);
      }
      miniMap(def, x + cw - 16 * UI, yy + 14 * UI, cw * 0.56, ch * 0.44);
      // below: name, crew, steps
      var ny = yy + ch * 0.6;
      cx.font = font(19 * UI, 800);
      var npx = cx.measureText(T.levels[i].name).width > cw - pad * 2 ? 16 * UI : 19 * UI;
      text(T.levels[i].name, x + pad, ny, npx, C.text, 'left', 800);
      for (var k = 0; k < def.shifts; k++) {
        cx.beginPath(); cx.arc(x + pad + 8 * UI + k * 20 * UI, ny + 30 * UI, 7.5 * UI, 0, TAU); cx.fillStyle = ROBOT[k]; cx.fill();
        cx.lineWidth = 1.5; cx.strokeStyle = C.ink; cx.stroke();
      }
      text(T.robots(def.shifts), x + pad + 4 * UI + def.shifts * 20 * UI, ny + 30 * UI, 13 * UI, C.dim, 'left', 600);
      text(T.steps(def.steps), x + pad, ny + 54 * UI, 13 * UI, C.dim, 'left', 600);
      cx.restore();
    });
    text(T.selectHelp, W / 2, H - 24 * UI, 12 * UI, C.dim, 'center', 600);
  }

  function miniMap(def, xr, y, mw, mh) {
    var rows = def.rows, h = rows.length, w = rows[0].length, s = Math.floor(Math.min(mw / w, mh / h));
    var x = xr - w * s, yy = y + (mh - h * s) / 2;
    for (var r = 0; r < h; r++) for (var c = 0; c < w; c++) {
      var ch = rows[r][c] || '#', col = ch === '#' ? C.wallFace : C.floor;
      if ('123'.indexOf(ch) >= 0) col = ROBOT[+ch - 1];
      else if (ch === 'o') col = C.crate;
      else if (ch === 'x') col = C.hazard;
      else if ('ab'.indexOf(ch) >= 0) col = C.yellow;
      else if ('AB'.indexOf(ch) >= 0) col = C.red;
      cx.fillStyle = col; cx.fillRect(x + c * s, yy + r * s, s - 1, s - 1);
    }
  }

  // ---------------------------------------------------------------- clear page
  function drawSideTruck(x, y, u, t) {
    // x = back of the truck, y = road line, u = size unit
    cx.save();
    cx.lineWidth = Math.max(2, u * 0.06); cx.strokeStyle = C.ink; cx.lineJoin = 'round';
    rr(x, y - 1.75 * u, 2.7 * u, 1.4 * u, 0.1 * u); cx.fillStyle = C.truck; cx.fill(); cx.stroke();
    cx.fillStyle = C.truckDark; cx.fillRect(x + 0.1 * u, y - 0.95 * u, 2.5 * u, 0.22 * u);
    cx.fillStyle = C.crate; rr(x + 1.05 * u, y - 1.55 * u, 0.55 * u, 0.5 * u, 0.06 * u); cx.fill();
    cx.fillStyle = C.tape; cx.fillRect(x + 1.27 * u, y - 1.55 * u, 0.12 * u, 0.5 * u);
    cx.beginPath();
    cx.moveTo(x + 2.75 * u, y - 0.35 * u); cx.lineTo(x + 2.75 * u, y - 1.25 * u); cx.lineTo(x + 3.35 * u, y - 1.25 * u);
    cx.lineTo(x + 3.75 * u, y - 0.8 * u); cx.lineTo(x + 3.75 * u, y - 0.35 * u); cx.closePath();
    cx.fillStyle = C.truckDark; cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(x + 3.05 * u, y - 1.13 * u); cx.lineTo(x + 3.33 * u, y - 1.13 * u); cx.lineTo(x + 3.62 * u, y - 0.82 * u); cx.lineTo(x + 3.05 * u, y - 0.82 * u); cx.closePath();
    cx.fillStyle = '#c9d2f2'; cx.fill(); cx.stroke();
    cx.fillStyle = C.tail; cx.fillRect(x - 0.06 * u, y - 0.75 * u, 0.1 * u, 0.25 * u);
    var hb = cx.createLinearGradient(x + 3.75 * u, 0, x + 5.6 * u, 0);
    hb.addColorStop(0, 'rgba(255,240,190,0.35)'); hb.addColorStop(1, 'rgba(255,240,190,0)');
    cx.fillStyle = hb; cx.beginPath(); cx.moveTo(x + 3.75 * u, y - 0.7 * u); cx.lineTo(x + 5.6 * u, y - 1.0 * u); cx.lineTo(x + 5.6 * u, y - 0.1 * u); cx.lineTo(x + 3.75 * u, y - 0.45 * u); cx.closePath(); cx.fill();
    [0.55, 2.1, 3.25].forEach(function (wx) {
      cx.beginPath(); cx.arc(x + wx * u, y - 0.3 * u, 0.3 * u, 0, TAU); cx.fillStyle = '#1c2030'; cx.fill(); cx.stroke();
      cx.beginPath(); cx.arc(x + wx * u, y - 0.3 * u, 0.12 * u, 0, TAU); cx.fillStyle = '#8b93a8'; cx.fill();
      cx.save(); cx.translate(x + wx * u, y - 0.3 * u); cx.rotate(t * 8);
      cx.strokeStyle = '#8b93a8'; cx.lineWidth = Math.max(1.5, u * 0.04);
      cx.beginPath(); cx.moveTo(-0.22 * u, 0); cx.lineTo(0.22 * u, 0); cx.stroke();
      cx.restore();
    });
    cx.restore();
  }

  function drawClear() {
    backdrop();
    var t = app.pageT, i = game ? game.i : 0, last = i === LEVELS.length - 1;
    var roadY = last ? H * 0.86 : H * 0.76, u = clamp(Math.min(W, H) * 0.075, 34, 70);
    glow(W / 2, roadY - u, Math.max(W, H) * 0.4, 0.08);
    // the depot the crew works in
    var bx = W * 0.04, bwid = Math.max(W * 0.26, 4.2 * u), bh = 3.6 * u;
    cx.fillStyle = C.wall; cx.fillRect(bx, roadY - bh, bwid, bh);
    cx.lineWidth = 3; cx.strokeStyle = C.ink; cx.strokeRect(bx, roadY - bh, bwid, bh);
    cx.fillStyle = C.wallTop; cx.fillRect(bx - 0.15 * u, roadY - bh - 0.3 * u, bwid + 0.3 * u, 0.3 * u);
    var dw = bwid * 0.62, dx2 = bx + bwid * 0.19, dh = bh * 0.62;
    var dg = cx.createLinearGradient(0, roadY - dh, 0, roadY);
    dg.addColorStop(0, '#ffcf7a'); dg.addColorStop(1, '#c98a3a');
    cx.fillStyle = dg; cx.fillRect(dx2, roadY - dh, dw, dh);
    cx.fillStyle = 'rgba(10,13,25,0.25)';
    for (var sl = 0; sl < 4; sl++) cx.fillRect(dx2, roadY - dh + sl * dh * 0.12, dw, 2);
    cx.strokeStyle = C.ink; cx.strokeRect(dx2, roadY - dh, dw, dh);
    text('DEPOT', bx + bwid / 2, roadY - bh + 0.42 * u, 0.36 * u, C.warm, 'center', 900, true);
    cx.fillStyle = '#20243d'; cx.fillRect(0, roadY, W, H - roadY);
    cx.fillStyle = '#191c33'; cx.fillRect(0, roadY + 46 * UI, W, H - roadY - 46 * UI);
    cx.fillStyle = rgba(C.hazard, 0.6);
    for (var dx = 20 * UI; dx < W; dx += 80 * UI) cx.fillRect(dx, roadY + 18 * UI, 40 * UI, 5 * UI);
    var go = clamp((t - 0.5) / 1.6, 0, 1);
    if (t > 0.45 && !app.truckSound) { app.truckSound = true; SFX.play('truck'); }
    var tx = W / 2 - 1.9 * u + Math.pow(go, 2.2) * (W * 0.75);
    drawSideTruck(tx, roadY, u, t * (go > 0 ? 1 : 0));
    if (go > 0 && go < 1) {
      for (var k = 0; k < 4; k++) {
        var a = (t * 3 + k * 0.25) % 1;
        cx.fillStyle = 'rgba(200,200,215,' + (0.35 * (1 - a)) + ')';
        cx.beginPath(); cx.arc(tx - a * u * 1.2, roadY - 0.3 * u - a * u * 0.5, u * (0.12 + a * 0.25), 0, TAU); cx.fill();
      }
    }
    // tonight's crew waves the truck off
    var crew = game ? game.lv.shifts : 1, rs = u * 1.25;
    for (var c = 0; c < crew; c++) {
      var hop = Math.max(0, Math.sin(t * 7 + c * 1.3)) * rs * 0.12;
      drawRobot(W * 0.04 + bwid * 0.5 + (c - (crew - 1) / 2) * rs * 1.05, roadY - rs * 0.42 - hop, rs, c, { facing: 'D' });
    }
    var p = clamp(t / 0.5, 0, 1);
    cx.save();
    cx.translate(W / 2, last ? H * 0.16 : H * 0.24); cx.scale(0.7 + 0.3 * easeOut(p), 0.7 + 0.3 * easeOut(p)); cx.rotate(-0.03);
    cx.font = font(70 * UI, 900); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    cx.lineWidth = 10 * UI; cx.strokeStyle = C.ink; cx.strokeText(T.delivered, 0, 0);
    cx.fillStyle = C.warm; cx.fillText(T.delivered, 0, 0);
    cx.restore();
    if (game) {
      var info = T.clearInfo(i + 1, T.levels[i].name, game.lv.shifts, game.s.wonTurn);
      text(info, W / 2, (last ? H * 0.16 : H * 0.24) + 58 * UI, 15 * UI, C.dim, 'center', 600);
    }
    if (!last) {
      var nb = { id: 'c-next', x: W / 2 - 100 * UI, y: H * 0.24 + 100 * UI, w: 200 * UI, h: 50 * UI, label: T.next + '  →', px: 20 * UI, primary: true, nav: true, onClick: function () { startLevel(i + 1); } };
      button(nb);
      button({ id: 'c-select', x: W / 2 - 80 * UI, y: H * 0.24 + 164 * UI, w: 160 * UI, h: 34 * UI, label: T.levelSelect, px: 13 * UI, nav: true, onClick: function () { goSelect(i); } });
    } else {
      var y = H * 0.16 + 110 * UI;
      text(T.thanks, W / 2, y, 34 * UI, C.text, 'center', 800);
      T.credits.forEach(function (ln, j) { text(ln, W / 2, y + 48 * UI + j * 24 * UI, 14 * UI, C.dim, 'center', 600); });
      var by = y + 48 * UI + T.credits.length * 24 * UI + 20 * UI;
      button({ id: 'c-select', x: W / 2 - 170 * UI, y: by, w: 160 * UI, h: 42 * UI, label: T.levelSelect, px: 15 * UI, nav: true, primary: true, onClick: function () { goSelect(i); } });
      button({ id: 'c-title', x: W / 2 + 10 * UI, y: by, w: 160 * UI, h: 42 * UI, label: T.backToTitle, px: 15 * UI, nav: true, onClick: function () { goPage('title', 'play'); game = null; } });
    }
  }

  // ---------------------------------------------------------------- input
  function keyName(e) {
    var k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') return 'up';
    if (k === 'ArrowDown' || k === 's' || k === 'S') return 'down';
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') return 'left';
    if (k === 'ArrowRight' || k === 'd' || k === 'D') return 'right';
    if (k === ' ' || k === 'Spacebar') return 'space';
    if (k === 'Shift') return 'shift';
    if (k === 'z' || k === 'Z' || k === 'Backspace') return 'undo';
    if (k === 'r' || k === 'R') return 'restart';
    if (k === 'Escape' || k === 'Esc' || k === 'p' || k === 'P') return 'esc';
    if (k === 'Enter') return 'enter';
    if (k === 'm' || k === 'M') return 'mute';
    return null;
  }
  var MOVE = { up: 'U', down: 'D', left: 'L', right: 'R', space: 'W' };

  function press(name, repeat) {
    SFX.unlock();
    if (name === 'mute') { SFX.toggle(); return; }
    var dir = { up: -1, left: -1, down: 1, right: 1 };
    if (app.page === 'level' && game) {
      if (app.overlay === 'menu') {
        if (name === 'esc') closeMenu();
        else if (dir[name]) navMove(dir[name]);
        else if (name === 'enter' || name === 'space') activate(app.focus);
        return;
      }
      if (name === 'esc') { openMenu(); return; }
      if (name === 'undo') { doUndo(); return; }
      if (name === 'restart' && !repeat) { doRestartShift(); return; }
      if (app.overlay === 'out') {
        if (dir[name] && !repeat) navMove(dir[name]);
        else if (name === 'enter' || name === 'space') activate(app.focus);
        return;
      }
      if (game.phase === 'won' && (name === 'enter' || name === 'space') && game.phaseT > 0.5) { goClear(); return; }
      if (repeat) return;
      if (MOVE[name]) doMove(MOVE[name]);
      else if (name === 'shift') doClockOut();
      return;
    }
    if (repeat) return;
    if (app.page === 'select') {
      if (name === 'esc') { goPage('title', 'play'); SFX.play('ui'); return; }
      var i = app.focus && app.focus.indexOf('card') === 0 ? +app.focus.slice(4) : 0;
      var nc = Math.ceil(LEVELS.length / 2), d = { left: -1, right: 1, up: -nc, down: nc }[name];
      if (d) {
        var j = i + d;
        if (j >= 0 && j < LEVELS.length) { app.focus = 'card' + j; SFX.play('ui'); }
        return;
      }
      if (name === 'enter' || name === 'space') {
        if (unlocked(i)) activate('card' + i); else SFX.play('bump');
      }
      return;
    }
    if (app.page === 'title' || app.page === 'clear') {
      if (dir[name]) navMove(dir[name]);
      else if (name === 'enter' || name === 'space') activate(app.focus || navIds()[0]);
      else if (name === 'esc' && app.page === 'clear') goSelect(game ? game.i : 0);
    }
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var name = keyName(e);
    if (!name) return;
    e.preventDefault();
    press(name, e.repeat);
  });
  cv.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener('pointerleave', function () { mouse.x = mouse.y = -1; });
  cv.addEventListener('pointerdown', function (e) {
    SFX.unlock();
    mouse.x = e.clientX; mouse.y = e.clientY;
    for (var i = lastButtons.length - 1; i >= 0; i--) {
      var b = lastButtons[i];
      if (hit(b) && !b.disabled) {
        // when a panel is open, only its own buttons work
        if (app.overlay && app.page === 'level' && !/^[om]-/.test(b.id)) continue;
        SFX.play('ui'); app.focus = b.nav ? b.id : app.focus; b.onClick(); return;
      }
    }
  });
  window.addEventListener('blur', function () { mouse.x = mouse.y = -1; });

  // ---------------------------------------------------------------- main loop
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    UI = clamp(Math.min(W / 1180, H / 700), 0.62, 1.35);
  }
  window.addEventListener('resize', resize);
  resize();

  var lastT = 0, frozen = false;
  function frame(ms) {
    var dt = Math.min(0.05, Math.max(0, (ms - lastT) / 1000));
    lastT = ms;
    tick(frozen ? 0 : dt);
    requestAnimationFrame(frame);
  }
  function tick(dt) {
    app.t += dt; app.pageT += dt;
    if (app.page === 'level' && game && app.overlay !== 'menu') updateLevel(dt);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buttons = [];
    if (app.page === 'title') drawTitle();
    else if (app.page === 'select') drawSelect();
    else if (app.page === 'level') drawLevel();
    else if (app.page === 'clear') drawClear();
    lastButtons = buttons;
    var hover = buttons.some(function (b) { return hit(b) && !b.disabled; });
    cv.style.cursor = hover ? 'pointer' : 'default';
  }
  app.focus = 'play';
  requestAnimationFrame(frame);

  // hooks for the automatic tests (tools/browser_check.js) — not used by the game itself
  window.SC = {
    app: app, progress: progress, press: press, startLevel: startLevel, goSelect: goSelect,
    get game() { return game; },
    tick: tick,
    freeze: function (on) { frozen = !!on; return frozen; },   // self-test only: stop the clock, then step it with tick(dt)
    resetProgress: function () { progress.done = []; saveProgress(); }
  };
})();
