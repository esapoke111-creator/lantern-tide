// Lantern Tide — procedural WebAudio: every sound is synthesised, no files.
// Cast whoosh, bobber plop, nibble ticks, the bite splash, reel clicks under
// tension, and a small chime arpeggio when a catch lands in the bucket.
(function () {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, delay, sweepTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 900, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    filter.Q.value = 0.9;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  }

  const sfx = {
    cast() { noise(0.35, 0.10, 500, 0, 2400); },
    plop() { tone(420, 0.16, 'sine', 0.16, 120); noise(0.12, 0.08, 700); },
    nibble() { tone(880, 0.05, 'triangle', 0.05); },
    bite() { noise(0.3, 0.22, 1100, 0, 500); tone(660, 0.18, 'triangle', 0.14, 990); },
    hook() { noise(0.2, 0.16, 1600, 0, 700); tone(520, 0.12, 'square', 0.05, 780); },
    miss() { tone(300, 0.25, 'sine', 0.10, 160); },
    reelClick(tension) { tone(1200 + tension * 9, 0.03, 'square', 0.028); },
    surge() { noise(0.45, 0.14, 600, 0, 1600); },
    snap() { tone(1400, 0.08, 'square', 0.12, 300); noise(0.25, 0.12, 2200); },
    splash(big) { noise(big ? 0.55 : 0.3, big ? 0.24 : 0.14, 800, 0, 350); },
    coin() { tone(1320, 0.09, 'triangle', 0.10); tone(1760, 0.16, 'triangle', 0.10, null, 0.07); },
    catchChime(rarity) {
      const notes = [523, 659, 784, 1047, 1319];
      for (let i = 0; i < 3 + Math.min(2, rarity - 1); i++) {
        tone(notes[i], 0.34, 'triangle', 0.13, null, i * 0.09);
      }
    },
    buy() { sfx.coin(); tone(880, 0.2, 'sine', 0.08, null, 0.12); },
    deny() { tone(220, 0.16, 'square', 0.05, 180); },
    ui() { tone(740, 0.05, 'triangle', 0.05); },
    dusk() { tone(392, 0.7, 'sine', 0.07); tone(587, 0.9, 'sine', 0.05, null, 0.25); },
  };

  window.LT = window.LT || {};
  window.LT.sfx = sfx;
  window.LT.audioUnlock = ensure;
  window.LT.toggleMute = function () { muted = !muted; return muted; };
  window.LT.isMuted = function () { return muted; };
})();
