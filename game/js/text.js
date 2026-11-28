// Shift Change — every piece of text the player sees (English only). Change wording here.
(function (root) {
  'use strict';
  var TEXT = {
    title: 'SHIFT CHANGE',
    tagline: 'The night shift at the parcel depot is run by robots. Each robot works one short shift — then the next one clocks in, while the earlier robots repeat their shift exactly as they did it.',
    play: 'Play',
    soundOn: 'Sound: on',
    soundOff: 'Sound: off',
    pressKey: 'Enter / Space to start',

    selectTitle: 'Tonight’s shifts',
    back: 'Back',
    locked: 'Locked',
    robots: function (n) { return n === 1 ? '1 robot' : n + ' robots'; },
    steps: function (n) { return n + ' steps / shift'; },

    shiftLabel: 'SHIFT',
    stepLabel: 'STEP',
    shiftFlash: function (k) { return 'SHIFT ' + k; },
    clockedOut: 'Clocked out',
    undo: 'Undo (Z)',
    restartShift: 'Restart shift (R)',
    clockOut: 'Clock out (Shift)',
    menu: 'Menu (Esc)',
    outOfShifts: 'Out of shifts.',
    outHelp: 'Undo a step, restart this shift, or start the level over.',
    restartLevel: 'Restart level',
    levelSelect: 'Level select',
    resume: 'Resume',
    youTag: 'YOU',
    levelLabel: function (n) { return 'LEVEL ' + n; },
    timeCard: 'TIME CARD',
    onFloor: function (k) { return (k === 1 ? '1 robot' : k + ' robots') + ' on the floor'; },
    paused: 'Paused',
    selectHelp: 'Arrow keys + Enter, or click',
    footer: 'GitHub Game Off 2026  ·  theme: SHIFT',
    clearInfo: function (n, name, robots, step) { return 'Level ' + n + ' · ' + name + '  —  ' + (robots === 1 ? '1 robot' : robots + ' robots') + ', loaded on step ' + step; },

    delivered: 'Delivered!',
    next: 'Next',
    thanks: 'Thanks for playing!',
    backToTitle: 'Back to title',
    // keep in step with the Credits on the itch.io page (发布准备/itch页面.md)
    credits: [
      'Made by jerrykimo for GitHub Game Off 2026 — theme: SHIFT',
      'Code, level design and text written with Claude (Anthropic)',
      'All graphics are drawn in code. All sound effects are synthesized in code.',
      'Music: "Calm Track" by pmiller (CC0, OpenGameArt)'
    ],

    levels: [
      { name: 'First Day', hint: 'Arrow keys to move. Push the crate onto the truck.' },
      { name: 'Hold the Door', hint: 'Doors stay open while someone stands on the button. Done early? Press SHIFT to clock out.' },
      { name: 'Clock Out', hint: 'Your past self sticks to its schedule. Every step counts.' },
      { name: 'Night Crew', hint: 'Three robots tonight.' },
      { name: 'Short Staffed', hint: 'Only two robots tonight. Crates are heavy enough for buttons.' },
      { name: 'Last Truck', hint: 'Two crates, two trucks. Maybe one door is enough.' },
      { name: 'Jammed', hint: 'A crate stuck in a doorway keeps the door open.' },
      { name: 'Graveyard Shift', hint: 'The back door only has to open once.' }
    ],

    keysHelp: 'Arrows/WASD move · Space wait · Shift clock out · Z undo · R restart shift · Esc menu'
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = TEXT;
  else root.TEXT = TEXT;
})(this);
