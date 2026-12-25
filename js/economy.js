// Coins, upgrades and the save file.
{
  const KEY = 'tray-day-save-1';
  const fresh = () => ({ world: 3, coins: 0, hill: 1, at: 1, best: {}, levels: { sling: 0, sled: 0, boost: 0, income: 0 }, runs: 0, dry: 0, mute: false, tenX: false, tips: {}, wild: false, wildTuning: {}, tuning: {} });

  TD.upgrades = [
    { id: 'sling', name: 'Slingshot', note: () => `${Math.round(TD.stats().launch * 2.237)} mph` },
    { id: 'sled', name: 'Sled', note: () => `${Math.round(100 - 100 * TD.stats().friction / TD.T.friction)}% slicker` },
    { id: 'boost', name: 'Boost', note: () => `x${TD.stats().boostPower.toFixed(2).replace(/0$/, '')} power` },
    { id: 'income', name: 'Income', note: () => `x${TD.stats().income.toFixed(1)} coins` }
  ];

  TD.save = fresh();
  TD.load = data => {
    try { data = data || JSON.parse(localStorage.getItem(KEY)); } catch { data = null; }
    const base = fresh();
    if (data && data.world !== 3) { // saves from the smaller worlds: distances and sliders no longer compare
      const old = data.tuning && Object.keys(data.tuning).length ? data.tuning : undefined;
      data = Object.assign({}, data, { world: 3, at: data.hill || 1, best: {}, bestBoost: 0, bestJump: 0, dry: 0, tuning: {}, oldTuning: old });
    }
    TD.fromUndone = !!(data && (data.secret || data.equip)); // last used with the versions we took back out
    if (TD.fromUndone) try { localStorage.setItem(KEY + '-undone', JSON.stringify(data)); } catch { /* no copy, the choice below still works */ }
    TD.save = Object.assign(base, data, { levels: Object.assign(base.levels, data && data.levels) });
    delete TD.save.feel;
    TD.applyTuning();
  };
  // Sliders are kept apart for the normal game and for Wild ride.
  TD.changes = () => TD.save.wild ? TD.save.wildTuning : TD.save.tuning;
  TD.base = () => Object.assign({}, TD.defaults, TD.save.wild ? TD.wild : {});
  TD.applyTuning = () => { Object.assign(TD.T, TD.base(), TD.changes()); };
  // Best distances. Wild ride records last until the page closes and never touch your progress.
  const wildBest = {};
  TD.records = () => TD.save.wild ? wildBest : TD.save.best;
  TD.topHill = () => TD.save.wild ? Math.max(3, TD.save.hill) : TD.save.hill;
  TD.store = () => { try { localStorage.setItem(KEY, JSON.stringify(TD.save)); } catch { /* play on without saving */ } };
  // Carry on with a save from the undone versions: keep the progress, drop the parts that no longer exist.
  TD.keepUndone = () => {
    delete TD.save.secret; delete TD.save.equip;
    for (const id in TD.save.levels) if (!(id in fresh().levels)) delete TD.save.levels[id];
    TD.fromUndone = false; TD.store();
  };
  TD.resetSave = () => { TD.save = Object.assign(fresh(), { tuning: TD.save.tuning, mute: TD.save.mute, oldTuning: TD.save.oldTuning }); TD.store(); };

  // Types: tier 0 is the first type, then one more every levelsPerType levels.
  // After the last one they start again in a new finish, and it never runs out.
  TD.tier = id => Math.floor(TD.save.levels[id] / TD.T.levelsPerType);
  TD.typeOf = (id, tier = TD.tier(id)) => {
    const list = TD.types[id], round = Math.floor(tier / list.length), t = list[tier % list.length];
    if (!round) return { name: t.name, icon: t.icon, filter: '' };
    const f = TD.finishes[Math.min(round, TD.finishes.length) - 1], again = round - TD.finishes.length + 1;
    return { name: `${f.name} ${t.short || t.name.toLowerCase().split(' ').pop()}${again > 1 ? ' ' + again : ''}`, icon: t.icon, filter: f.icon };
  };
  TD.wind = () => {
    const T = TD.T;
    if (TD.save.wild) return 0;
    return Math.min(T.windMax, Math.max(0, TD.save.dry - T.windAfter + 1) * T.windStep);
  };
  TD.stats = () => {
    const T = TD.T, L = TD.save.levels;
    return {
      launch: T.launchSpeed + T.launchPerLevel * L.sling + T.launchPerType * TD.tier('sling'),
      friction: T.friction / (1 + T.slickPerLevel * L.sled + T.slickPerType * TD.tier('sled')),
      boostPower: 1 + T.boostPowerPerLevel * L.boost + T.boostPowerPerType * TD.tier('boost'),
      boostRefill: 1 + T.boostRefillPerLevel * L.boost + T.boostRefillPerType * TD.tier('boost'),
      income: (1 + T.incomePerLevel * L.income) * T.incomePerType ** TD.tier('income')
    };
  };
  // What a run really uses: upgrades plus any tailwind.
  TD.windStats = () => {
    const s = TD.stats(), w = TD.wind();
    return Object.assign(s, { launch: s.launch * (1 + w), friction: s.friction * (1 - w) });
  };
  TD.price = id => {
    const T = TD.T, level = TD.save.levels[id], early = Math.min(level, T.priceEase);
    return Math.round(T.priceStart * T.priceGrowth ** early * T.priceGrowthLate ** (level - early));
  };
  TD.buy = id => {
    const cost = TD.price(id);
    if (TD.save.coins < cost) return false;
    const before = TD.tier(id);
    TD.save.coins -= cost; TD.save.levels[id]++; TD.store();
    return TD.tier(id) > before ? 'type' : 'level';
  };

  // Pays out a finished run and returns the lines for the results screen.
  TD.payout = (run, course) => {
    const T = TD.T, k = TD.stats().income, metres = Math.min(course.length, Math.floor(run.s));
    const lines = [
      ['Distance', metres / T.metresPerCoin * k],
      ['Coins picked up', run.coins * T.coinValue * k],
      ['Air time', run.totalAir * T.airCoinsPerSecond * k]
    ];
    // A ridge pays its bonus the first time you clear it.
    const old = TD.records()[course.hillNumber] || 0;
    const fresh = course.ridges.filter(r => r.s < metres && r.s >= old).length;
    if (fresh) lines.push([fresh > 1 ? `${fresh} new ridges cleared` : 'New ridge cleared', fresh * T.ridgeBonus * course.hillNumber]);
    if (run.finished) lines.push(['Reached the bottom', T.finishBonus * course.hillNumber]);
    const further = TD.save.wild ? 0 : run.bestJump - (TD.save.bestJump || 0);
    if (further >= 10) lines.push(['New longest jump', further * T.jumpBonus * k]);
    for (const l of lines) l[1] = Math.round(l[1]);
    if (TD.save.tenX) lines.push(['10x test switch', lines.reduce((a, l) => a + l[1], 0) * 9]);
    const total = lines.reduce((a, l) => a + l[1], 0);
    TD.records()[course.hillNumber] = Math.max(old, metres);
    if (TD.save.wild) return { metres, lines: lines.slice(0, 0), total: 0, record: metres > old && old > 0, fresh, finished: run.finished, wild: true };
    // The tailwind eases off when you get somewhere, holds while you creep forward and builds when you don't.
    const gain = metres - old, S = TD.save;
    S.dry = run.finished ? 0 : fresh || gain >= course.length * T.windGain ? Math.floor(S.dry / 2) : gain > 0 ? S.dry : S.dry + 1;
    const boostRecord = run.bestBoost > (S.bestBoost || 0), jumpRecord = run.bestJump > (S.bestJump || 0);
    S.bestBoost = Math.max(S.bestBoost || 0, run.bestBoost); S.bestJump = Math.max(S.bestJump || 0, run.bestJump);
    TD.save.coins += total; TD.save.runs++;
    if (run.finished) {
      TD.save.hill = Math.max(TD.save.hill, course.hillNumber + 1);
      TD.save.at = course.hillNumber + 1;
    }
    TD.store();
    return { metres, lines, total, record: metres > old && old > 0, fresh, boostRecord, jumpRecord, finished: run.finished };
  };
}
