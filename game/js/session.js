// Shift Change — one play-through of a level: shifts, recordings, undo, restart, clock out.
// No drawing here, so tools/check_rules.js can drive it from node.
(function (root) {
  'use strict';
  var R = (typeof module !== 'undefined' && module.exports) ? require('./rules.js') : root.Rules;

  // state: 'play'  your robot is on shift
  //        'end'   this shift is over, next shift starts after the change-over (call nextShift)
  //        'won'   all trucks loaded
  //        'out'   the last shift is over and the trucks are not loaded
  function Session(lv) {
    this.lv = lv;
    this.restartLevel();
  }

  Session.prototype.restartLevel = function () {
    this.recs = [];
    this.shift = 1;
    this._startShift();
  };

  Session.prototype._startShift = function () {
    this.cur = [];
    this.hist = [R.initial(this.lv, this.shift)];
    this.state = 'play';
    this.wonTurn = null;
  };

  Session.prototype.turn = function () { return this.cur.length; };
  Session.prototype.now = function () { return this.hist[this.hist.length - 1]; };

  // What robot i (0-based, older robot) will do on the next turn.
  Session.prototype.nextMove = function (i) {
    var t = this.cur.length;
    return (this.recs[i] && t < this.lv.steps) ? this.recs[i][t] : null;
  };

  Session.prototype._advance = function (m) {
    var t = this.cur.length, prev = this.hist[t];
    var moves = this.recs.map(function (r) { return r[t]; });
    moves.push(m);
    var nx = R.step(this.lv, prev, moves);
    this.cur.push(m);
    this.hist.push(nx);
    var ev = { t: t + 1, prev: prev, state: nx, move: m };
    if (R.won(this.lv, nx.boxes)) {
      this.state = 'won';
      this.wonTurn = t + 1;
      ev.won = true;
    } else if (this.cur.length >= this.lv.steps) {
      this.state = this.shift < this.lv.shifts ? 'end' : 'out';
      ev.shiftEnd = true;
    }
    return ev;
  };

  // One turn: m is U D L R or W. Returns an event, or null if not allowed now.
  Session.prototype.move = function (m) {
    if (this.state !== 'play') return null;
    return this._advance(m);
  };

  // Clock out: your robot waits for the rest of the shift. Returns the list of turn events.
  Session.prototype.clockOut = function () {
    if (this.state !== 'play') return null;
    var evs = [];
    while (this.state === 'play') evs.push(this._advance('W'));
    return evs;
  };

  // Start the next shift (after 'end').
  Session.prototype.nextShift = function () {
    if (this.state !== 'end') return false;
    this.recs.push(this.cur.slice());
    this.shift += 1;
    this._startShift();
    return true;
  };

  // Undo one step. With no step taken yet this shift, go back to re-record the previous shift.
  // Returns 'step', 'shift' or false.
  Session.prototype.undo = function () {
    if (this.state === 'won') return false;
    if (this.cur.length > 0) {
      this.cur.pop();
      this.hist.pop();
      this.state = 'play';
      this.wonTurn = null;
      return 'step';
    }
    if (this.shift > 1) {
      this.recs.pop();
      this.shift -= 1;
      this._startShift();
      return 'shift';
    }
    return false;
  };

  Session.prototype.restartShift = function () {
    if (this.state === 'won') return false;
    this._startShift();
    return true;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Session;
  else root.Session = Session;
})(this);
