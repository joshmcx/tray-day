// Input, screens and the main loop.
{
  const $ = id => document.getElementById(id), T = TD.T;
  const DT = 1 / 120;
  const state = { mode: 'ready', pull: 0, aim: 0, run: null, time: 0, shake: 0, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
  let course, spare = 0, last = 0, drag = null, fingers = new Map(), doneAt = 0, wasBest = 0, passedBest = false, flown = 0;
  const pace = { ms: 0, n: 0, slow: 0, run: 0, late: 0, q: 1 }; // how smoothly this device draws
  const keys = {};
  const far = n => n >= 10000 ? (n / 1000).toFixed(1) + ' km' : Math.floor(n) + ' m';
  const money = n => n >= 1e12 ? (n / 1e12).toFixed(1) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n));

  // ---------- screens ----------
  $('shop').innerHTML = TD.upgrades.map(u => `<button id="buy-${u.id}"><svg viewBox="0 0 54 44" aria-hidden="true"></svg><span class="name">${u.name}</span><span class="type"></span><span class="pips"></span><span class="note"></span><span class="buy"><span class="have"></span><b><span class="new"></span><span class="coin"></span><span class="cost"></span></b></span></button>`).join('');
  const show = mode => { state.mode = mode; document.body.dataset.mode = mode; };

  const drawShop = () => {
    $('coins').textContent = money(TD.save.coins);
    for (const u of TD.upgrades) {
      const b = $('buy-' + u.id), cost = TD.price(u.id), can = TD.save.coins >= cost;
      b.classList.toggle('can', can); b.setAttribute('aria-disabled', !can);
      const per = T.levelsPerType, full = TD.save.levels[u.id] % per, next = full === per - 1, type = TD.typeOf(u.id);
      b.classList.toggle('next', next);
      const shown = next && can ? TD.typeOf(u.id, TD.tier(u.id) + 1) : type; // iPhones only take a filter on the whole picture
      b.querySelector('svg').innerHTML = shown.icon; b.querySelector('svg').style.filter = shown.filter;
      b.querySelector('.type').textContent = next ? TD.typeOf(u.id, TD.tier(u.id) + 1).name : type.name;
      b.querySelector('.pips').innerHTML = Array.from({ length: per }, (_, i) => `<i class="${i < full ? 'on' : ''}"></i>`).join('');
      b.querySelector('.note').textContent = u.note();
      b.querySelector('.cost').textContent = money(cost);
      b.querySelector('.new').textContent = next ? 'New ' : '';
      b.querySelector('.have').style.width = Math.min(100, TD.save.coins / cost * 100) + '%';
    }
    const best = TD.records()[course.hillNumber] || 0, wind = TD.wind();
    $('hill').textContent = TD.hillName(course.hillNumber);
    $('prev').disabled = course.hillNumber <= 1; $('next').disabled = course.hillNumber >= TD.topHill();
    $('tenx').setAttribute('aria-pressed', !!TD.save.tenX); $('tenx').textContent = `10x coins: ${TD.save.tenX ? 'on' : 'off'}`;
    $('wild').setAttribute('aria-pressed', !!TD.save.wild);
    const ridge = course.ridges.findIndex(r => r.s > best);
    $('goal').textContent = !best ? `${far(course.length)} to the bottom`
      : best >= course.length ? 'Finished. Play it as often as you like'
      : ridge < 0 ? `Best ${far(best)}. ${far(course.length - best)} to the finish`
      : `Best ${far(best)}. ${far(Math.ceil(course.ridges[ridge].s - best))} to ridge ${ridge + 1}`;
    $('wind').hidden = !wind && !TD.save.wild;
    $('wind').textContent = TD.save.wild ? 'Just for fun. Runs here pay no coins' : `Tailwind: +${Math.round(wind * 100)}% speed while this hill is tough`;
    $('hint').textContent = TD.save.runs < 1 ? 'Pull down anywhere, then let go' : 'Pull down to launch';
  };

  const ready = rebuild => {
    if (!rebuild && course && course.hillNumber === TD.save.at) TD.view.reset(TD.records()[TD.save.at]);
    else {
      course = TD.makeCourse(TD.save.at);
      TD.view.setCourse(course, TD.records()[TD.save.at]);
      $('marks').innerHTML = course.ridges.map(r => `<i style="bottom:${r.s / course.length * 100}%"></i>`).join('');
    }
    Object.assign(state, { run: null, pull: 0, aim: 0, shake: 0 });
    drag = null; fingers.clear(); taps = []; show('ready'); drawShop();
  };

  const launch = () => {
    TD.sound.launch();
    state.from = { pull: state.pull, wind: TD.wind(), levels: Object.assign({}, TD.save.levels) }; pace.run = pace.late = 0;
    wasBest = TD.records()[course.hillNumber] || 0;
    state.run = TD.startRun(course, TD.windStats(), state.pull, -state.aim);
    $('bestmark').style.bottom = wasBest / course.length * 100 + '%';
    $('bestmark').hidden = !wasBest;
    longest = TD.save.wild ? 0 : TD.save.bestJump || 0;
    passedBest = false; spare = 0; show('run');
    const tips = ['Hold Tuck up a jump, let go at the lip', 'Let go in the air to float further', 'Boost refills fast, so use it often', 'Blue ice is fast but slippery', 'Try boosting off a jump'];
    const learn = TD.save.tips, thumbs = matchMedia('(pointer: coarse)').matches;
    if (!thumbs && !learn.keys) { learn.keys = 1; say('Arrows steer, hold ↓ to tuck, Space boosts', 'tip'); }
    else if (thumbs && !learn.pads) { learn.pads = 1; say('Hold Tuck, drag to steer', 'tip'); }
    else if (thumbs && !learn.twice) { learn.twice = 1; say('Double tap anywhere to boost', 'tip'); }
    else if (tips[TD.save.runs]) say(tips[TD.save.runs], 'tip');
    else if (!TD.save.tips.pop) { TD.save.tips.pop = 1; say('Hold on a jump, let go at the lip', 'tip'); }
  };

  const record = (end, paid, tip) => TD.logRun(state.run, course, Object.assign({ end, paid, tip,
    fps: pace.run ? Math.round(pace.run / state.run.time) : 0, slow: pace.run ? Math.round(100 * pace.late / pace.run) : 0 }, state.from));
  const finish = quit => {
    const p = TD.payout(state.run, course), tip = p.finished || quit || TD.save.wild ? null : TD.coach(state.run);
    record(quit ? 'quit' : p.finished ? 'finish' : 'stop', p.total, tip && tip.id);
    $('r-tip').hidden = !tip; $('r-tip').textContent = tip ? tip.text : '';
    $('fly').hidden = true;
    $('r-title').textContent = p.wild ? (p.finished ? 'All the way down' : p.record ? 'New best' : 'Wild ride') : p.finished ? `Hill ${course.hillNumber} done` : p.fresh ? 'Over the ridge' : p.record ? 'New best' : 'Nice run';
    $('r-dist').textContent = far(p.metres);
    if (p.metres > wasBest && !p.finished) TD.view.plantFlag(p.metres, state.run.x);
    const next = course.ridges.findIndex(r => r.s > p.metres), gain = p.metres - wasBest;
    $('r-note').textContent = p.wild && p.finished ? `In ${state.run.time.toFixed(1)} seconds` : p.finished ? `${TD.hillName(TD.save.at)} is open. Your upgrades come with you.`
      : gain > 0 && wasBest ? `${far(gain)} past your old best`
      : next >= 0 ? `${far(Math.ceil(course.ridges[next].s - p.metres))} short of ridge ${next + 1}`
      : `${far(course.length - p.metres)} short of the finish`;
    $('r-lines').innerHTML = p.lines.map(l => `<div><dt>${l[0]}</dt><dd>${money(l[1])}</dd></div>`).join('');
    $('r-total').textContent = p.wild ? 'Just for fun' : '+' + money(p.total);
    const r = state.run, stat = (name, v, rec) => `<span>${name} <b>${v}</b>${rec ? ' <em>record</em>' : ''}</span>`;
    $('r-stats').innerHTML = (r.bestBoost ? stat('Best boost', '+' + far(r.bestBoost), p.boostRecord) : '') + (r.bestJump > 15 ? stat('Longest jump', far(r.bestJump), p.jumpRecord) : '') + (r.high > 40 ? stat('Highest', far(r.high)) : '');
    doneAt = state.time; show('done');
    if (p.finished || p.fresh || p.record) TD.sound.good();
  };

  let sayTimer, longest = 0;
  const say = (text, kind = '') => {
    const e = $('say'); e.textContent = text; e.className = ''; void e.offsetWidth; e.className = 'on ' + kind;
    clearTimeout(sayTimer); sayTimer = setTimeout(() => { e.className = ''; }, kind === 'tip' ? 3200 : 1100);
  };

  // ---------- events coming out of a run ----------
  const react = {
    coin() { TD.sound.coin(); },
    crash(e, r) { TD.sound.crash(); state.shake = .7; TD.view.burst(r.s + 1, r.x, r.y, 26, 1.6); say('Bonk'); },
    pop(e, r) { if (r.s < 20) return; TD.sound.pop(e.perfect); TD.view.burst(r.s, r.x, r.y, e.perfect ? 16 : 6); say(e.perfect ? 'Perfect pop' : 'Early pop', e.perfect ? 'big' : ''); },
    huge(e, r) { TD.sound.boost(); state.shake = Math.max(state.shake, .4); TD.view.burst(r.s, r.x, r.y, 24, 1.8, true);
      const learn = TD.save.tips; if (r.tuck && (learn.fly || 0) < 4) { learn.fly = (learn.fly || 0) + 1; say('Let go to fly further', 'tip'); } },
    pad() { TD.sound.boost(); say('Zoom'); },
    boost(e) { TD.sound.boost(); say(`${e.perfect ? 'Perfect boost' : e.surface === 'powder' ? 'Boggy boost' : 'Boost'}${e.gain ? ` +${far(e.gain)}` : ''}`, e.perfect ? 'big' : ''); },
    boostReady() { TD.sound.good(); },
    nearMiss() { say('Close one'); },
    land(e, r) {
      const big = Math.min(1, e.jump / 400);
      TD.view.burst(r.s, r.x, r.y, 12 + 30 * big, 1 + big, e.jump > 250); state.shake = Math.max(state.shake, .2 + .5 * big);
      if (e.jump > 250) TD.sound.smooth(e.jump / 200);
      flown = 0;
      if (!TD.save.wild && e.jump > longest && longest > 0 && e.jump > 60) say(`Longest jump! ${far(e.jump)}`, 'big');
      else if (e.air > 1) say(`${far(e.jump)} jump`, e.jump > 200 ? 'big' : '');
      longest = Math.max(longest, e.jump);
    },
    ridge(e) { if (course.ridges[e.number - 1].s >= wasBest) { say(`Ridge ${e.number} cleared!`, 'big'); TD.sound.good(); } }
  };

  // ---------- touch, mouse and keys ----------
  const canvas = $('view');
  // Each thumb has its own Tuck pad. Dragging sideways steers: from open snow it only steers, from a
  // pad it steers while you tuck. With both thumbs on pads, the one that moves steers and the still
  // one holds the tuck, whichever landed first. A mouse holds anywhere to tuck and drags to steer.
  // A double tap anywhere boosts. Roles: 'steer' only steers, 'tuck' is on a pad, 'hold' is the
  // mouse, 'boost' is the second tap, which goes back to its usual job if you keep holding.
  const has = role => [...fingers.values()].some(f => f.role === role);
  const pads = $('pads'), sides = [...document.querySelectorAll('.side')];
  // Is this point on a pad? The areas run out to the screen edge, bigger than the pads look.
  const onPad = (x, y) => {
    const l = sides[0].getBoundingClientRect(), r = sides[1].getBoundingClientRect();
    return y > l.top - 40 && (x < l.right + 6 || x > r.left - 6);
  };
  // Quick taps that could be the first half of a double tap. Each thumb is told apart by where it lands.
  let taps = [];
  const near = (a, x, y) => Math.hypot(a.x0 - x, a.y0 - y) < 80;
  const steer = (f, dx) => {
    if (f.role === 'boost') return;
    if (f.role === 'tuck' && !has('steer')) {
      f.travel += Math.abs(dx);
      const others = [...fingers.values()].filter(o => o !== f && o.role === 'tuck');
      const across = Math.abs(f.x - f.x0) > Math.abs(f.y - f.y0) * 1.5;
      if (others.length && across && f.travel > 12 && others.every(o => o.travel < f.travel)) f.role = 'steer';
      // A lone tuck thumb steers too, but only after a clear sideways drag
      else if (!f.dragging && !(f.dragging = across && Math.abs(f.x - f.x0) > 14)) return;
    }
    if (f.role !== 'steer' && has('steer')) return; // a wobble in the holding thumb doesn't steer
    // Add each bit of movement to the line the sled is following. Lifting off or pressing again
    // keeps that line, and at the edge the sled turns back as soon as the finger does.
    const r = state.run, edge = T.trackHalfWidth + 2.2;
    r.targetX = Math.max(-edge, Math.min(edge, r.targetX + dx / Math.min(innerWidth, 520) * T.thumbScale));
  };
  addEventListener('pointerdown', e => {
    TD.sound.unlock();
    const x = e.clientX, y = e.clientY;
    const at = e.timeStamp;
    let role = 'hold', job = 'hold';
    if (state.mode === 'run') {
      if (e.target.closest('#quit')) return;
      job = onPad(x, y) ? 'tuck' : 'steer';
      if (e.pointerType === 'mouse') job = 'hold';
      role = job;
      taps = taps.filter(a => at - a.up < T.doubleTap * 1000);
      const first = taps.find(a => near(a, x, y));
      if (first) {
        taps = taps.filter(a => a !== first);
        if (state.run.boost >= 1) { state.run.useBoost((at - first.down) / 1000); role = 'boost'; }
      }
    } else if (state.mode !== 'ready' || e.target !== canvas) return;
    else if (!drag) drag = { id: e.pointerId, x, y };
    for (const f of fingers.values()) f.travel = 0;
    fingers.set(e.pointerId, { x, y, x0: x, y0: y, down: at, held: 0, travel: 0, role, job });
  });
  addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x;
    f.x = e.clientX; f.y = e.clientY;
    if (state.mode === 'run') steer(f, dx);
    else if (state.mode === 'ready' && drag && drag.id === e.pointerId) {
      state.pull = Math.max(0, Math.min(1, (e.clientY - drag.y) / Math.min(230, innerHeight * .26)));
      state.aim = Math.max(-5, Math.min(5, (e.clientX - drag.x) / 28));
    }
  });
  const up = e => {
    const f = fingers.get(e.pointerId);
    if (f && state.mode === 'run' && e.type === 'pointerup' && f.role !== 'boost' && e.timeStamp - f.down < T.doubleTap * 1000 && Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < 16) taps.push({ x0: f.x0, y0: f.y0, down: f.down, up: e.timeStamp });
    fingers.delete(e.pointerId);
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    if (state.mode === 'ready') {
      if (e.type === 'pointerup' && state.pull >= T.minPull) launch(); else state.pull = state.aim = 0;
    }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // If the phone swallows a lift (a call, a system swipe), don't leave the sled stuck in a tuck.
  const none = e => { if (state.mode === 'run' && !(e.touches && e.touches.length)) fingers.clear(); };
  addEventListener('touchend', none); addEventListener('touchcancel', none); addEventListener('blur', none);
  // Stops an iPhone from zooming or selecting on a double tap
  document.addEventListener('touchstart', e => { if (state.mode === 'run' && !e.target.closest('#quit')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault()); // no pinch zoom on iPhone
  document.addEventListener('touchmove', e => { if (!e.target.closest('dialog')) e.preventDefault(); }, { passive: false });
  addEventListener('contextmenu', e => e.preventDefault());

  addEventListener('keydown', e => {
    if ($('panel').open || $('undone').open || e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    if (/^Arrow| /.test(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true;
    if (state.mode === 'run' && /^(ArrowUp|w)$/i.test(e.key)) state.run.useBoost();
    if (e.key === ' ' || e.key === 'Enter') {
      if (state.mode === 'ready') { state.pull = 1; launch(); }
      else if (state.mode === 'run') state.run.useBoost();
      else if (state.time - doneAt > .5) ready();
    }
  });
  addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('resize', () => TD.view.size());

  for (const u of TD.upgrades) $('buy-' + u.id).addEventListener('click', () => {
    const b = $('buy-' + u.id);
    const got = TD.buy(u.id);
    if (!got) return;
    drawShop();
    if (got === 'type') {
      TD.sound.good(); TD.view.burst(1, 0, course.ground(1, 0) + .4, 40, 1.5);
      const e = $('unlock'); e.innerHTML = `<svg viewBox="0 0 54 44" aria-hidden="true" style="filter:${TD.typeOf(u.id).filter}">${TD.typeOf(u.id).icon}</svg><span>New ${u.name.toLowerCase()}<b>${TD.typeOf(u.id).name}</b></span>`;
      e.className = ''; void e.offsetWidth; e.className = 'on';
    } else TD.sound.buy();
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  });
  for (const [id, by] of [['prev', -1], ['next', 1]]) $(id).addEventListener('click', () => {
    TD.save.at = Math.max(1, Math.min(TD.topHill(), TD.save.at + by)); TD.save.dry = 0; TD.store(); ready(true);
  });
  $('wild').addEventListener('click', () => {
    TD.save.wild = !TD.save.wild;
    TD.save.at = Math.min(TD.save.at, TD.topHill());
    TD.applyTuning(); TD.store(); ready(true);
  });
  $('tenx').addEventListener('click', () => { TD.save.tenX = !TD.save.tenX; TD.store(); drawShop(); });
  $('again').addEventListener('click', () => { if (state.time - doneAt > .5) ready(); }); // ignore a thumb still pumping
  pads.addEventListener('mousedown', e => e.preventDefault()); // keep the keyboard on the game
  $('quit').addEventListener('click', () => { if (state.mode === 'run') { state.run.over = true; finish(true); } });
  const muteLabel = () => { $('mute').textContent = TD.save.mute ? 'Sound off' : 'Sound on'; };
  $('mute').addEventListener('click', () => { TD.save.mute = !TD.save.mute; TD.store(); muteLabel(); });

  // ---------- tuning panel ----------
  const drawPanel = () => {
    $('sliders').innerHTML = TD.sliders.map(([k, name, lo, hi, step]) =>
      `<label for="t-${k}">${name}<output id="o-${k}">${T[k]}</output></label><input type="range" id="t-${k}" min="${lo}" max="${hi}" step="${step}" value="${T[k]}">`).join('');
  };
  $('tune').addEventListener('click', () => { drawPanel(); $('copied').textContent = $('logdone').textContent = ''; $('logtext').hidden = true; $('logged').textContent = TD.logSummary(); $('panel').showModal(); });
  $('sliders').addEventListener('input', e => {
    const k = e.target.id.slice(2), v = +e.target.value;
    T[k] = v; $('o-' + k).textContent = v;
    if (v === TD.base()[k]) delete TD.changes()[k]; else TD.changes()[k] = v;
    TD.store();
  });
  $('panel').addEventListener('close', () => ready(true));
  $('close').addEventListener('click', () => $('panel').close());
  $('defaults').addEventListener('click', () => { for (const k in TD.changes()) delete TD.changes()[k];
    TD.applyTuning(); TD.store(); drawPanel(); });
  $('copy').addEventListener('click', async () => {
    let text = Object.entries(TD.changes()).map(([k, v]) => `${k}: ${v}`).join('\n') || 'No changes from the defaults';
    if (TD.save.oldTuning) text += '\n\nYour settings from before this update:\n' + Object.entries(TD.save.oldTuning).map(([k, v]) => `${k}: ${v}`).join('\n');
    try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copied. Paste it into the project chat.'; }
    catch { $('copied').textContent = text; }
  });
  $('copylog').addEventListener('click', async () => {
    const text = TD.logText();
    try { await navigator.clipboard.writeText(text); $('logdone').textContent = 'Copied. Paste it into the project chat.'; }
    catch { const t = $('logtext'); t.hidden = false; t.value = text; t.focus(); t.select(); $('logdone').textContent = 'Select the text below and copy it.'; }
  });
  let sureLog = 0;
  $('clearlog').addEventListener('click', () => {
    if (Date.now() - sureLog > 3000) { sureLog = Date.now(); $('clearlog').textContent = 'Tap again to clear'; setTimeout(() => { $('clearlog').textContent = 'Clear log'; }, 3000); return; }
    sureLog = 0; TD.clearLog(); $('logged').textContent = TD.logSummary();
  });
  // Closing the page in the middle of a run still leaves a record of it
  addEventListener('pagehide', () => { if (state.mode === 'run' && state.run && !state.run.over && !state.left) { state.left = true; record('left', 0); } });
  addEventListener('pageshow', () => { state.left = false; });
  let sure = 0;
  $('wipe').addEventListener('click', () => {
    if (Date.now() - sure > 3000) { sure = Date.now(); $('wipe').textContent = 'Tap again to erase'; setTimeout(() => { $('wipe').textContent = 'Start over'; }, 3000); return; }
    sure = 0; TD.resetSave(); $('panel').close();
  });

  // Shown once, for saves from the versions we took back out
  $('u-keep').addEventListener('click', () => $('undone').close());
  $('u-fresh').addEventListener('click', () => { TD.resetSave(); TD.fromUndone = false; $('undone').close(); ready(true); });
  $('undone').addEventListener('close', () => { if (TD.fromUndone) TD.keepUndone(); });

  // ---------- loop ----------
  const advance = dt => {
    state.time += dt; state.shake = Math.max(0, state.shake - dt * 2.5);
    const r = state.run;
    if (state.mode === 'run') {
      const left = keys.ArrowLeft || keys.a, right = keys.ArrowRight || keys.d, down = keys.ArrowDown || keys.s;
      if (left || right) r.targetX = r.x + (right ? 3 : 0) - (left ? 3 : 0);
      else if (keys.used) r.targetX = r.x;
      keys.used = left || right;
      for (const f of fingers.values()) if (f.role === 'boost' && (f.held += dt) > T.popTuck) Object.assign(f, { role: f.job, x0: f.x, y0: f.y, travel: 0 });
      r.tuck = has('hold') || has('tuck') || !!down;
      spare += dt;
      while (spare >= DT && !r.over) { r.step(DT); spare -= DT; }
      for (const e of r.events.splice(0)) if (react[e.type]) react[e.type](e, r);
      if (state.mode === 'run') {
        $('dist').textContent = far(r.s);
        $('mph').textContent = Math.round(r.v * 2.237).toLocaleString('en-US');
        $('got').textContent = r.coins;
        $('fill').style.height = Math.min(100, r.s / course.length * 100) + '%';
        pads.style.setProperty('--b', r.boosting > 0 ? r.boosting / T.boostTime : r.boost);
        pads.classList.toggle('full', r.boost >= 1);
        $('b-text').textContent = r.boost >= 1 ? 'Double tap' : 'Boost';
        // Count the metres while you're up there. It turns gold when the jump beats your longest.
        flown = r.inAir ? r.s - r.leftAt : 0;
        $('fly').hidden = flown < 80;
        if (flown >= 80) { $('fly').firstChild.textContent = far(flown); $('fly').lastChild.textContent = longest && flown > longest ? 'longest jump yet' : `${far(r.y - course.hill(r.s))} up`; $('fly').className = 'num' + (longest && flown > longest ? ' gold' : ''); }
        for (const s of sides) s.querySelector('.tuck').classList.toggle('on', r.tuck);
      }
      if (wasBest && !passedBest && r.s > wasBest && !r.over) { passedBest = true; say('New best!', 'big'); TD.sound.good(); }
      if (r.over) finish();
    }
    document.body.classList.toggle('pulling', state.mode === 'ready' && state.pull > .02);
    if (state.mode === 'ready') $('power').textContent = state.pull < T.minPull ? 'Pull' : Math.round(state.pull * 100) + '%';
    TD.sound.wind(state.mode === 'run' ? r.v : 0);
    TD.view.draw(state, dt);
  };
  let before = 0;
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    const ms = now - before; before = now;
    if (!TD.paused && state.mode === 'run' && ms > 0 && ms < 500) {
      pace.run++; if (ms > 34) pace.late++;
      // Too slow for two seconds on average: draw a little less sharply
      pace.ms += ms; pace.n++;
      if (pace.ms > 2000) { if (pace.ms / pace.n > 24 && pace.q > .5) TD.view.quality(pace.q *= .8); pace.ms = pace.n = 0; }
    }
    if (!TD.paused) advance(dt);
    requestAnimationFrame(loop);
  };
  TD.game = { state, advance, launch, ready };

  const start = data => {
    if (!window.THREE) { $('loading').textContent = 'The 3D library did not load. Check your connection and reload.'; return; }
    TD.load(data && data.levels ? data : null);
    try { TD.view.init(canvas); } catch { $('loading').textContent = 'This browser could not start 3D graphics.'; return; }
    muteLabel(); ready(); $('loading').remove();
    if (TD.fromUndone) $('undone').showModal();
    if (document.fonts) document.fonts.load('74px "League Gothic"').then(() => { if (state.mode === 'ready' && !drag) ready(true); }).catch(() => {});
    requestAnimationFrame(loop);
  };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => TD.save);
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
