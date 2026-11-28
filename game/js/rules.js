// Shift Change — rules engine (pure logic, no drawing).
// Must give exactly the same results as docs/关卡验证/sim.py (checked by tools/check_rules.js).
// Positions are cell numbers: p = row * width + col.
(function (root) {
  'use strict';

  var DIRS = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1], W: [0, 0] };

  // def: { rows: [...strings], steps, shifts }
  function parseLevel(def) {
    var rows = def.rows, h = rows.length, w = 0, r, c;
    for (r = 0; r < h; r++) w = Math.max(w, rows[r].length);
    var lv = {
      w: w, h: h, steps: def.steps, shifts: def.shifts,
      wall: [], goals: [], plates: {}, doors: {}, docks: {}, boxes: [], tiles: []
    };
    for (r = 0; r < h; r++) {
      for (c = 0; c < w; c++) {
        var ch = rows[r][c] || '#', p = r * w + c;
        lv.tiles[p] = ch;
        lv.wall[p] = ch === '#';
        if ('123'.indexOf(ch) >= 0) lv.docks[+ch] = p;
        else if (ch === 'o') lv.boxes.push(p);
        else if (ch === 'x') lv.goals.push(p);
        else if (ch === '*') { lv.goals.push(p); lv.boxes.push(p); }
        else if ('abc'.indexOf(ch) >= 0) lv.plates[p] = ch.toUpperCase();
        else if ('ABC'.indexOf(ch) >= 0) lv.doors[p] = ch;
      }
    }
    for (var k = 1; k <= def.shifts; k++) {
      if (lv.docks[k] == null) throw new Error('level is missing charging pad ' + k);
    }
    return lv;
  }

  function rc(lv, p) { return [Math.floor(p / lv.w), p % lv.w]; }

  // Doors that are open, worked out from where robots and crates are now and which doors were open before.
  function doorOpenSet(lv, robots, boxes, prevOpen) {
    var occ = {}, pressed = {}, res = [], p;
    robots.forEach(function (q) { occ[q] = true; });
    boxes.forEach(function (q) { occ[q] = true; });
    for (p in lv.plates) if (occ[p]) pressed[lv.plates[p]] = true;
    for (p in lv.doors) {
      var n = +p;
      if (pressed[lv.doors[p]] || (prevOpen.indexOf(n) >= 0 && occ[p])) res.push(n);
    }
    return res.sort(function (a, b) { return a - b; });
  }

  // Start of a shift with k robots on their charging pads.
  function initial(lv, k) {
    var robots = [];
    for (var i = 1; i <= k; i++) robots.push(lv.docks[i]);
    var boxes = lv.boxes.slice();
    return { robots: robots, boxes: boxes, opened: doorOpenSet(lv, robots, boxes, []), blocked: [], pushes: [] };
  }

  // One turn. moves[i] is robot i's move (oldest robot first, the player last).
  // Returns the new state; blocked[i] = robot i could not move; pushes = [{box, from, to}].
  function step(lv, st, moves) {
    var robots = st.robots.slice(), boxes = st.boxes.slice(), opened = st.opened;
    var blocked = [], pushes = [];
    function cell(r, c) { return (r < 0 || c < 0 || r >= lv.h || c >= lv.w) ? -1 : r * lv.w + c; }
    function free(p) { return p >= 0 && !lv.wall[p] && (lv.doors[p] == null || opened.indexOf(p) >= 0); }
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      if (m === 'W') { blocked.push(false); continue; }
      var d = DIRS[m], cur = robots[i], r = Math.floor(cur / lv.w), c = cur % lv.w;
      var nxt = cell(r + d[0], c + d[1]), ok = false;
      if (free(nxt) && robots.indexOf(nxt) < 0) {
        var bi = boxes.indexOf(nxt);
        if (bi >= 0) {
          var beyond = cell(r + 2 * d[0], c + 2 * d[1]);
          if (free(beyond) && robots.indexOf(beyond) < 0 && boxes.indexOf(beyond) < 0) {
            boxes[bi] = beyond;
            pushes.push({ box: bi, from: nxt, to: beyond, by: i });
            ok = true;
          }
        } else {
          ok = true;
        }
      }
      if (ok) robots[i] = nxt;
      blocked.push(!ok);
    }
    return { robots: robots, boxes: boxes, opened: doorOpenSet(lv, robots, boxes, opened), blocked: blocked, pushes: pushes };
  }

  function won(lv, boxes) {
    for (var i = 0; i < lv.goals.length; i++) if (boxes.indexOf(lv.goals[i]) < 0) return false;
    return lv.goals.length > 0;
  }

  function pad(rec, n) { var s = rec.split ? rec.split('') : rec.slice(); while (s.length < n) s.push('W'); return s; }

  // Same as sim.run: play the last shift with every recording. Returns the turn it was won on, or null.
  function run(lv, recs) {
    var k = recs.length, rs = recs.map(function (x) { return pad(x, lv.steps); });
    var st = initial(lv, k);
    for (var t = 0; t < lv.steps; t++) {
      st = step(lv, st, rs.map(function (x) { return x[t]; }));
      if (won(lv, st.boxes)) return t + 1;
    }
    return null;
  }

  var Rules = { DIRS: DIRS, parseLevel: parseLevel, rc: rc, doorOpenSet: doorOpenSet, initial: initial, step: step, won: won, pad: pad, run: run };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
  else root.Rules = Rules;
})(this);
