// Shift Change — sound. Sound effects use the audio files in audio/sfx/*.ogg / .mp3 (played with <audio> pools
// so they work from file:// and overlap cleanly), falling back to the code-made synth sounds if any file fails to load.
// Background music is the CC0 track "Calm Track" by pmiller (audio/calm_track-loop.ogg / .mp3); if it fails, renderMusic plays.
// SFX.unlock() must be called from a click / key press (browsers only allow sound after the player does something).
(function (root) {
  'use strict';
  var RATE = 22050, TAU = Math.PI * 2;
  var ctx = null, out = null, musicGain = null, musicSrc = null, bufs = {}, last = {};
  // music volume for the file: the track is about -14 LUFS, 0.22 puts it near -27, just under the sound effects
  var MUSIC_VOL = 0.22, bgm = null, bgmFailed = false, started = false;
  var sfxPools = {}, sfxExt = '.mp3', sfxFailed = false, poolsWarmed = false;
  function nowSec() { return (root.performance && root.performance.now ? root.performance.now() : Date.now()) / 1000; }
  function makeBgm() {
    if (!root.Audio) { bgmFailed = true; return; }
    try {
      bgm = new root.Audio();
      var ogg = bgm.canPlayType && bgm.canPlayType('audio/ogg; codecs="vorbis"');
      bgm.src = ogg ? 'audio/calm_track-loop.ogg' : 'audio/calm_track-loop.mp3';
      bgm.loop = true; bgm.preload = 'auto'; bgm.volume = MUSIC_VOL;
      bgm.addEventListener('error', function () { bgmFailed = true; if (started) synthMusic(); });
    } catch (e) { bgm = null; bgmFailed = true; }
  }
  function playBgm() {
    if (!bgm || bgmFailed || muted) return;
    var pr = bgm.play();
    if (pr && pr.catch) pr.catch(function () { /* blocked until the next click; unlock() tries again */ });
  }
  function synthMusic() {
    if (!ctx || musicSrc) return;
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.32;
    musicGain.connect(out);
    musicSrc = ctx.createBufferSource();
    musicSrc.buffer = buffer(renderMusic());
    musicSrc.loop = true;
    musicSrc.connect(musicGain);
    musicSrc.start(ctx.currentTime + 0.1);
  }
  var muted = false;
  try { muted = root.localStorage && localStorage.getItem('shift-change-sound') === 'off'; } catch (e) { /* no storage */ }

  function sin(f, t) { return Math.sin(TAU * f * t); }
  function dec(t, k) { return Math.exp(-t * k); }
  function att(t, a) { return t < a ? t / a : 1; }
  function slide(f0, f1, len, t) {
    var u = Math.min(t, len);
    return Math.sin(TAU * (f0 * u + (f1 - f0) * u * u / (2 * len) + f1 * Math.max(0, t - len)));
  }
  function noise() { return Math.random() * 2 - 1; }
  // soft electric-piano note; u = time since the note started
  function keys(f, u, k) {
    if (u < 0) return 0;
    return (sin(f, u) + 0.25 * sin(2 * f, u) * dec(u, 6) + 0.08 * sin(3 * f, u) * dec(u, 14)) * att(u, 0.006) * dec(u, k);
  }
  function pluck(f, u, k) {
    if (u < 0) return 0;
    return (sin(f, u) + 0.16 * sin(2 * f, u) * dec(u, 20) + 0.05 * sin(3 * f, u) * dec(u, 35)) * att(u, 0.003) * dec(u, k);
  }
  function bell(f, u, k) {
    if (u < 0) return 0;
    return (sin(f, u) + 0.5 * sin(f * 2.76, u) * dec(u, 25) + 0.25 * sin(f * 5.4, u) * dec(u, 50)) * att(u, 0.001) * dec(u, k);
  }
  function at(t, t0) { return t - t0; }

  // Each sound: dur (s), vol (0-1, synth fallback), fvol (0-1, file audio), pool (max overlap),
  // gap (s, shortest time between two plays), lp (cut highs above, Hz),
  // gen(t, s) gives one sample at time t; s is a scratch object (for noise filters).
  var DEFS = {
    ui: { dur: 0.06, vol: 0.32, fvol: 0.65, pool: 4, gap: 0.03, gen: function (t) { return slide(900, 620, 0.04, t) * att(t, 0.002) * dec(t, 70); } },
    // your robot takes a step: light "bip"
    step: { dur: 0.08, vol: 0.22, fvol: 0.72, pool: 4, gap: 0.03, gen: function (t) {
      return (sin(880, t) * 0.8 + sin(1320, t) * 0.2) * att(t, 0.003) * dec(t, 55);
    } },
    // older robot takes a step: quieter, lower "tik"
    step2: { dur: 0.05, vol: 0.09, fvol: 0.68, pool: 4, gap: 0.03, gen: function (t) { return sin(520, t) * att(t, 0.002) * dec(t, 80); } },
    // your robot walks into something
    bump: { dur: 0.12, vol: 0.4, fvol: 0.78, pool: 4, gap: 0.05, lp: 900, gen: function (t) { return slide(170, 80, 0.1, t) * att(t, 0.003) * dec(t, 30); } },
    // crate scraping along the floor
    push: { dur: 0.2, vol: 0.38, fvol: 0.78, pool: 4, gap: 0.05, lp: 1400, gen: function (t, s) {
      var grain = 0.55 + 0.45 * Math.sin(TAU * 34 * t);
      return (noise() * grain * 0.9 + sin(70, t) * 0.3) * att(t, 0.012) * (1 - t / 0.2);
    } },
    // button pressed / released: "ka"
    button: { dur: 0.09, vol: 0.4, fvol: 0.8, pool: 4, gap: 0.04, gen: function (t) {
      return noise() * dec(t, 380) * 0.6 + sin(1500, t) * dec(t, 90) * 0.35 + sin(620, t) * dec(t, 45) * 0.45;
    } },
    // door slides open / shut: "whoosh"
    doorOpen: { dur: 0.3, vol: 0.32, fvol: 0.8, pool: 2, gap: 0.08, gen: function (t, s) {
      var fc = 300 + 2600 * (t / 0.3), a = 1 - Math.exp(-TAU * fc / RATE);
      s.y = (s.y || 0) + a * (noise() - (s.y || 0));
      return s.y * Math.sin(Math.PI * t / 0.3) * 1.6;
    } },
    doorClose: { dur: 0.3, vol: 0.32, fvol: 0.8, pool: 2, gap: 0.08, gen: function (t, s) {
      var fc = 2900 - 2600 * (t / 0.3), a = 1 - Math.exp(-TAU * fc / RATE);
      s.y = (s.y || 0) + a * (noise() - (s.y || 0));
      return s.y * Math.sin(Math.PI * t / 0.3) * 1.6 + (t > 0.24 ? sin(110, t) * dec(t - 0.24, 40) * 0.6 : 0);
    } },
    // older robot is blocked: low "bzzt"
    blocked: { dur: 0.24, vol: 0.26, fvol: 0.75, pool: 4, gap: 0.12, lp: 1300, gen: function (t) {
      var sq = (sin(118, t) > 0 ? 1 : -1) * 0.5 + (sin(125, t) > 0 ? 1 : -1) * 0.5;
      return sq * att(t, 0.006) * dec(t, 9) * 0.6;
    } },
    // punch clock: "ka-chunk ... ding"
    clock: { dur: 0.55, vol: 0.5, fvol: 0.82, pool: 2, gap: 0.2, lp: 6000, gen: function (t) {
      var ka = noise() * dec(t, 320) * 0.7;
      var u = at(t, 0.075), chunk = u >= 0 ? (slide(190, 60, 0.08, u) * dec(u, 28) + noise() * dec(u, 120) * 0.5) : 0;
      return ka + chunk + bell(1568, at(t, 0.17), 9) * 0.3;
    } },
    // shift change whistle
    whistle: { dur: 0.42, vol: 0.2, fvol: 0.48, pool: 2, gap: 0.2, lp: 4000, gen: function (t) {
      var f = t < 0.16 ? 1760 : 2200, u = t < 0.16 ? t : t - 0.18;
      if (t >= 0.16 && t < 0.18) return 0;
      var len = t < 0.16 ? 0.16 : 0.24;
      return Math.sin(TAU * (f * u + 3 * Math.sin(TAU * 26 * u))) * att(u, 0.01) * Math.min(1, (len - u) / 0.04);
    } },
    // truck loaded: horn x2 + happy little tune
    delivered: { dur: 1.4, vol: 0.4, fvol: 0.85, pool: 2, gap: 0.5, lp: 5000, gen: function (t) {
      var v = 0, i;
      [0, 0.2].forEach(function (h) {
        var u = at(t, h);
        if (u >= 0 && u < 0.15) {
          var env = att(u, 0.01) * Math.min(1, (0.15 - u) / 0.02);
          for (i = 1; i <= 5; i++) v += (sin(233 * i, u) + sin(294 * i, u)) / i * 0.22 * env;
        }
      });
      v += pluck(523, at(t, 0.5), 7) * 0.5 + pluck(659, at(t, 0.62), 7) * 0.5 + pluck(784, at(t, 0.74), 7) * 0.5 + pluck(1047, at(t, 0.86), 4) * 0.55;
      return v;
    } },
    // undo: little rewind sweep
    undo: { dur: 0.15, vol: 0.22, fvol: 0.68, pool: 4, gap: 0.03, gen: function (t) {
      return slide(1100, 380, 0.15, t) * (0.6 + 0.4 * Math.sin(TAU * 45 * t)) * att(t, 0.004) * (1 - t / 0.15);
    } },
    // out of shifts: "wah-wah"
    out: { dur: 0.75, vol: 0.32, fvol: 0.72, pool: 2, gap: 0.3, lp: 2500, gen: function (t) {
      return keys(392, t, 5) * 0.5 + keys(370, at(t, 0.22), 5) * 0.5 + keys(330, at(t, 0.44), 3.5) * 0.6;
    } },
    // truck drives away
    truck: { dur: 1.6, vol: 0.3, fvol: 0.78, pool: 2, gap: 0.5, lp: 900, gen: function (t, s) {
      var f = 48 + 40 * Math.min(1, t / 1.2), ph = (s.ph = (s.ph || 0) + f / RATE) % 1;
      return ((ph * 2 - 1) * 0.6 + noise() * 0.25) * att(t, 0.08) * Math.min(1, (1.6 - t) / 0.5);
    } }
  };

  function lowpass(data, fc) {
    var a = 1 - Math.exp(-TAU * fc / RATE), y = 0;
    for (var i = 0; i < data.length; i++) { y += a * (data[i] - y); data[i] = y; }
  }

  function render(def) {
    var n = Math.ceil(def.dur * RATE), data = new Float32Array(n), s = {}, peak = 0, i;
    for (i = 0; i < n; i++) data[i] = def.gen(i / RATE, s);
    if (def.lp) lowpass(data, def.lp);
    for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
    var g = peak > 0 ? def.vol / peak : 0, fade = Math.min(n, 64);
    for (i = 0; i < n; i++) data[i] *= g;
    for (i = 0; i < fade; i++) data[n - 1 - i] *= i / fade;
    return data;
  }

  // Music: a slow, quiet 4-bar loop (electric piano chords, soft bass, light ticks). ~13 s, loops forever.
  function renderMusic() {
    var bpm = 72, beat = 60 / bpm, bar = beat * 4, len = bar * 4, n = Math.ceil(len * RATE);
    var data = new Float32Array(n), tail = Math.ceil(3 * RATE), tmp = new Float32Array(n + tail);
    var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
    // Fmaj7, Em7, Dm7, Gsus
    var chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 60, 62, 65]];
    var roots = [41, 40, 38, 43];
    var mel = [[0, 72], [1.5, 69], [3, 67], [4.5, 67], [6, 64], [8, 65], [9.5, 64], [11, 62], [12.5, 60], [14, 62]];
    var notes = [];
    chords.forEach(function (ch, b) {
      ch.forEach(function (m, j) {
        notes.push({ t: b * bar + j * 0.02, f: hz(m), k: 1.1, v: 0.16, fn: keys });
        notes.push({ t: b * bar + beat * 2.5 + j * 0.02, f: hz(m), k: 1.6, v: 0.09, fn: keys });
      });
      notes.push({ t: b * bar, f: hz(roots[b] - 12), k: 1.2, v: 0.3, fn: function (f, u, k) { return u < 0 ? 0 : sin(f, u) * att(u, 0.02) * dec(u, k); } });
      notes.push({ t: b * bar + beat * 2, f: hz(roots[b] - 12), k: 1.6, v: 0.22, fn: function (f, u, k) { return u < 0 ? 0 : sin(f, u) * att(u, 0.02) * dec(u, k); } });
    });
    mel.forEach(function (m) { notes.push({ t: m[0] * beat, f: hz(m[1]), k: 2.2, v: 0.07, fn: bell }); });
    notes.forEach(function (nt) {
      var i0 = Math.floor(nt.t * RATE), i1 = Math.min(n + tail, i0 + Math.ceil(2.8 * RATE));
      for (var i = i0; i < i1; i++) tmp[i] += nt.fn(nt.f, (i - i0) / RATE, nt.k) * nt.v;
    });
    // ticks on the off-beats
    for (var b = 0; b < 16; b++) {
      var i0 = Math.floor((b + 0.5) * beat * RATE);
      for (var i = 0; i < 0.03 * RATE; i++) tmp[i0 + i] += noise() * dec(i / RATE, 160) * 0.025;
    }
    lowpass(tmp, 2600);
    for (var j = 0; j < n + tail; j++) data[j % n] += tmp[j];   // wrap the tails so the loop is seamless
    return data;
  }

  function buffer(data) {
    var b = ctx.createBuffer(1, data.length, RATE);
    b.getChannelData(0).set(data);
    return b;
  }

  function spawnSfxEl(entry) {
    var a = new root.Audio();
    var def = DEFS[entry.name];
    a.preload = 'auto';
    a.volume = def.fvol != null ? def.fvol : 0.8;
    a.muted = muted;
    a.src = 'audio/sfx/' + entry.name + entry.ext;
    a.addEventListener('canplay', function () { entry.ready = true; });
    a.addEventListener('error', function () {
      if (!a.src || a.src.slice(-entry.ext.length) !== entry.ext) return;
      if (entry.ext === '.ogg' && !entry.triedFallback) {
        entry.triedFallback = true;
        entry.ext = '.mp3';
        entry.ready = false;
        entry.list.forEach(function (el) {
          el.src = 'audio/sfx/' + entry.name + '.mp3';
          try { el.load(); } catch (e) { /* ignore */ }
        });
        return;
      }
      entry.failed = true;
    });
    return a;
  }
  function makeSfx() {
    if (!root.Audio) { sfxFailed = true; return; }
    try {
      var probe = new root.Audio();
      sfxExt = (probe.canPlayType && probe.canPlayType('audio/ogg; codecs="opus"')) ? '.ogg' : '.mp3';
      for (var k in DEFS) {
        var entry = { name: k, ext: sfxExt, triedFallback: false, failed: false, ready: false, list: [], cursor: 0, plays: 0 };
        entry.list.push(spawnSfxEl(entry));
        sfxPools[k] = entry;
      }
    } catch (e) { sfxFailed = true; }
  }
  function warmPools() {
    if (poolsWarmed || sfxFailed) return;
    poolsWarmed = true;
    for (var k in sfxPools) {
      var entry = sfxPools[k], want = (DEFS[k] && DEFS[k].pool) || 2;
      if (entry.failed) continue;
      while (entry.list.length < want) {
        try { entry.list.push(spawnSfxEl(entry)); } catch (e) { entry.failed = true; break; }
      }
    }
  }
  function playSynth(name, rate) {
    if (!ctx || muted || !bufs[name]) return;
    var src = ctx.createBufferSource();
    src.buffer = bufs[name];
    if (rate) src.playbackRate.value = rate;
    src.connect(out);
    src.start();
  }
  function playFile(name, rate) {
    var entry = sfxPools[name], def = DEFS[name];
    if (!entry || entry.failed) return false;
    var list = entry.list, a = null, i;
    for (i = 0; i < list.length; i++) {
      if ((list[i].paused || list[i].ended) && !list[i].error) { a = list[i]; break; }
    }
    if (!a) {
      var maxPool = def.pool || 2;
      if (list.length < maxPool) {
        a = spawnSfxEl(entry);
        list.push(a);
      } else {
        a = list[entry.cursor];
        entry.cursor = (entry.cursor + 1) % list.length;
      }
    }
    if (a.error) { entry.failed = true; return false; }
    try {
      if (!a.paused) a.pause();
      if (a.readyState > 0) a.currentTime = 0;
      a.volume = def.fvol != null ? def.fvol : 0.8;
      a.muted = muted;
      a.playbackRate = rate || 1;
      var pr = a.play();
      entry.plays++;
      if (pr && pr.catch) {
        pr.catch(function (err) {
          if (muted) return;
          if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) return;
          entry.failed = true;
          playSynth(name, rate);
        });
      }
      return true;
    } catch (e) {
      entry.failed = true;
      return false;
    }
  }

  var SFX = {
    unlock: function () {
      started = true;
      if (bgm && bgm.paused && !muted) playBgm();
      warmPools();
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch (e) { ctx = null; return; }
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 1;
      out.connect(ctx.destination);
      for (var k in DEFS) bufs[k] = buffer(render(DEFS[k]));
      if (bgmFailed) synthMusic();
    },
    play: function (name, rate) {
      var d = DEFS[name];
      if (muted || !d) return;
      var now = nowSec();
      if (last[name] != null && now - last[name] < d.gap) return;
      last[name] = now;
      if (!sfxFailed && playFile(name, rate)) return;
      playSynth(name, rate);
    },
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem('shift-change-sound', muted ? 'off' : 'on'); } catch (e) { /* no storage */ }
      if (out && ctx) out.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03);
      if (bgm) { if (muted) bgm.pause(); else if (started) playBgm(); }
      for (var k in sfxPools) {
        sfxPools[k].list.forEach(function (a) {
          a.muted = muted;
          if (muted && !a.paused) {
            try { a.pause(); if (a.readyState > 0) a.currentTime = 0; } catch (e) { /* ignore */ }
          }
        });
      }
    },
    // for the browser self-test: which music is on and whether it is playing
    music: function () {
      if (bgm && !bgmFailed) return { kind: 'file', src: bgm.currentSrc || bgm.src, paused: bgm.paused, time: bgm.currentTime, ready: bgm.readyState, volume: bgm.volume };
      return { kind: musicSrc ? 'synth' : 'none' };
    },
    // for the browser self-test: status of each sound effect
    sounds: function () {
      var res = {};
      for (var k in DEFS) {
        var e = sfxPools[k];
        if (!e || sfxFailed || e.failed) res[k] = { kind: 'synth' };
        else {
          var active = 0;
          e.list.forEach(function (a) { if (!a.paused && !a.ended) active++; });
          res[k] = { kind: 'file', ext: e.ext, ready: e.ready, pool: e.list.length, plays: e.plays, active: active, vol: DEFS[k].fvol };
        }
      }
      return res;
    },
    toggle: function () { SFX.setMuted(!muted); return muted; },
    DEFS: DEFS,
    _render: render,
    _renderMusic: renderMusic
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SFX;
  else { root.SFX = SFX; makeBgm(); makeSfx(); }
})(this);
