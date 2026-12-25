// The play log: one short record per run, kept only in this browser.
// Nothing is sent anywhere. "Copy play log" in the Tune panel puts it on the clipboard.
{
  const KEY = 'tray-day-log-1', KEEP = 300, COPY = 150;
  const COLS = ['when', 'gapSec', 'hill', 'mode', 'end', 'metres', 'toRidge', 'secs', 'pull', 'topMph', 'boosts', 'perfectBoosts', 'boostIdlePct', 'tuckSnowPct', 'tuckAirPct', 'airPct', 'jumps', 'perfectPops', 'bestJump', 'high', 'crashes', 'coins', 'paid', 'levels', 'wind', 'fps', 'slowPct', 'tip'];
  let log = { v: 1, total: 0, secs: 0, rows: [] };
  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && old.v === 1 && Array.isArray(old.rows)) log = old; } catch { /* start a new one */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* full or blocked: play on without it */ } };
  const pct = (a, b) => b > 0 ? Math.round(100 * a / b) : 0;
  const round = v => Math.round(v * 100) / 100;
  let endedAt = 0;

  // `end` is how the run stopped: stop, finish, quit (the End button) or left (the page was closed).
  TD.logRun = (run, course, o) => {
    const now = Date.now(), snow = run.time - run.totalAir, next = course.ridges.find(r => r.s > run.s), S = TD.save, L = o.levels;
    const row = [Math.round(now / 1000), endedAt ? Math.max(0, Math.round(now / 1000 - endedAt - run.time)) : '', course.hillNumber,
      (S.wild ? 'wild' : 'normal') + (S.tenX ? '+10x' : '') + (Object.keys(TD.changes()).length ? '+sliders' : ''), o.end,
      Math.min(course.length, Math.floor(run.s)), next ? Math.ceil(next.s - run.s) : '', Math.round(run.time), round(o.pull), Math.round(run.topSpeed * 2.237),
      run.boosts, run.perfectBoosts, pct(run.boostFull, run.time), pct(run.tuckSnow, snow), pct(run.tuckAir, run.totalAir), pct(run.totalAir, run.time),
      run.jumps, run.perfectPops, run.bestJump, Math.round(run.high), run.crashes, run.coins, o.paid, [L.sling, L.sled, L.boost, L.income].join('/'), round(o.wind), o.fps, o.slow, o.tip || ''];
    endedAt = now / 1000;
    log.rows.push(row); log.rows = log.rows.slice(-KEEP); log.total++; log.secs += Math.round(run.time);
    store();
  };

  TD.logSummary = () => {
    if (!log.total) return 'No runs logged on this device yet.';
    const m = Math.round(log.secs / 60);
    return `${log.total} run${log.total > 1 ? 's' : ''} logged on this device, ${m < 1 ? 'under a minute' : m < 60 ? m + ' min' : (m / 60).toFixed(1) + ' hours'} of sledding. It stays here until you copy it.`;
  };
  TD.logText = () => {
    const rows = log.rows.slice(-COPY), touch = matchMedia('(pointer: coarse)').matches;
    return [`Tray Day play log. ${log.total} runs in all, last ${rows.length} below.`,
      `Screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}x, ${touch ? 'touch' : 'mouse'}. Now on hill ${TD.save.hill}, ${Math.round(TD.save.coins)} coins.`,
      `Sliders: ${JSON.stringify(TD.save.tuning)} Wild: ${JSON.stringify(TD.save.wildTuning)}`,
      COLS.join(','), ...rows.map(r => r.join(','))].join('\n');
  };
  TD.clearLog = () => { log = { v: 1, total: 0, secs: 0, rows: [] }; store(); };

  // One piece of advice after a run, picked from how that run was ridden. '' means it went fine.
  const TIPS = [
    ['float', r => r.totalAir > 3 && r.tuckAir > r.totalAir * 0.5, 'Let go of Tuck in the air to fly further'],
    ['dive', r => r.time - r.totalAir > 8 && r.tuckSnow < (r.time - r.totalAir) * 0.12, 'Hold Tuck going downhill to pick up speed'],
    ['boost', r => r.time > 15 && r.boostFull > r.time * 0.4, 'Your boost sat full. Use it more often'],
    ['crash', r => r.crashes >= 4, 'Follow the coins to miss the rocks and trees'],
    ['pop', r => r.jumps >= 4 && !r.perfectPops, 'Hold Tuck up a jump, let go at the lip']
  ];
  let lastTip = '';
  TD.coach = run => {
    const t = TIPS.filter(t => t[1](run)), pick = t.find(t => t[0] !== lastTip) || t[0];
    lastTip = pick ? pick[0] : '';
    return pick ? { id: pick[0], text: pick[2] } : null;
  };
}
