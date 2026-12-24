// Tiny made-up sounds, so there are no audio files to manage yet.
{
  let ctx, wind, windGain;
  const tone = (from, to, time, type = 'sine', vol = .12, delay = 0) => {
    if (!ctx || TD.save.mute) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + time);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + time);
  };
  let streak = 0, lastCoin = 0;
  TD.sound = {
    unlock() {
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
          const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          wind = ctx.createBufferSource(); wind.buffer = b; wind.loop = true;
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600;
          windGain = ctx.createGain(); windGain.gain.value = 0;
          wind.connect(f).connect(windGain).connect(ctx.destination); wind.start();
        }
        ctx.resume().catch(() => {});
      } catch { ctx = null; }
    },
    wind(v) { if (ctx) windGain.gain.value = TD.save.mute ? 0 : Math.min(.16, v * v * .00008); },
    coin() {
      const now = performance.now(); streak = now - lastCoin < 500 ? Math.min(12, streak + 1) : 0; lastCoin = now;
      const f = 660 * 2 ** (streak / 12); tone(f, f * 1.5, .12, 'triangle', .1);
    },
    launch() { tone(120, 520, .35, 'sawtooth', .08); },
    crash() { tone(160, 40, .3, 'square', .12); },
    pop(perfect) { tone(perfect ? 330 : 240, perfect ? 990 : 420, .22, 'triangle', .13); },
    smooth(n) { const f = 392 * 2 ** (Math.min(n, 8) / 6); tone(f, f * 1.5, .25, 'triangle', .13); tone(f * 1.5, f * 2, .25, 'sine', .08, .06); },
    boost() { tone(200, 900, .6, 'sawtooth', .07); },
    good() { [523, 659, 784].forEach((f, i) => tone(f, f, .2, 'triangle', .12, i * .09)); },
    buy() { tone(440, 880, .15, 'triangle', .12); }
  };
}
