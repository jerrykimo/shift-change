// Shift Change — the 6 levels (copied from docs/关卡验证/levels.py; tools/check_rules.js checks they match).
// Legend: # wall  . floor  1 2 3 charging pads  o crate  x truck  a b c buttons  A B C doors
// sol = reference answer, one string per shift (U D L R W); shorter than `steps` = clock out early.
// Level names and hints live in text.js.
(function (root) {
  'use strict';
  var LEVELS = [
    { steps: 6, shifts: 1, sol: ['RRR'], rows: [
      '#######',
      '#.....#',
      '#1.o.x#',
      '#.....#',
      '#######'] },
    { steps: 6, shifts: 2, sol: ['RR', 'RRRRR'], rows: [
      '#########',
      '#1.a#...#',
      '#2..A.ox#',
      '#########'] },
    { steps: 11, shifts: 2, sol: ['RRRRRRRR', 'RRRRWWWRRRR'], rows: [
      '############',
      '#1a......b.#',
      '############',
      '#2.A...B.ox#',
      '############'] },
    { steps: 7, shifts: 3, sol: ['LLLL', 'URRRR', 'WWWWDDD'], rows: [
      '###########',
      '#a...1...b#',
      '#####2#####',
      '#####3#####',
      '#####A#####',
      '#####B#####',
      '#####o#####',
      '#####x#####',
      '###########'] },
    { steps: 11, shifts: 2, sol: ['LLLRRRDDDDD', 'URRRR'], rows: [
      '###########',
      '#a.o.1...b#',
      '#####2#####',
      '#####.#####',
      '#####A#####',
      '#####B#####',
      '#####o#####',
      '#####x#####',
      '###########'] },
    { steps: 10, shifts: 3, sol: ['WWRRDDDRR', 'RRR', 'WRDDDLLLL'], rows: [
      '###########',
      '#a..132..b#',
      '####.#.####',
      '####A#B####',
      '#x.o...o.x#',
      '###########'] },
    // 11-28: levels 7 and 8 (docs/玩法方案-v0.3)
    { steps: 12, shifts: 2, sol: ['ULLLRRRRRR', 'DWWWDWWWWWDD'], rows: [
      '#########',
      '#a.....b#',
      '####1####',
      '####2####',
      '####.####',
      '####o####',
      '####A####',
      '####B####',
      '####x####',
      '#########'] },
    { steps: 13, shifts: 3, sol: ['RRRRLLLLDDD', 'ULLLL', 'WWWWRWWWRRRRR'], rows: [
      '###########',
      '#a...1...b#',
      '#####2#####',
      '#####o#####',
      '#####A#####',
      '#3B.....x##',
      '###########'] }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  else root.LEVELS = LEVELS;
})(this);
