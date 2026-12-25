// One run down the hill. No drawing and no page code in here,
// so it can be tested by itself or moved to another engine.
{
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // How far would this run slide from here with nobody steering? Playing it
  // out with and without a boost tells the player what their timing was worth.
  TD.coast = (course, run, boosted) => {
    const empty = Object.assign({}, course, { items: [] });
    const ghost = TD.startRun(empty, run.stats, 0, 0);
    for (const k of ['s', 'x', 'y', 'v', 'vy', 'inAir', 'air', 'boosting', 'power']) ghost[k] = run[k];
    ghost.ghost = true; ghost.targetX = run.x;
    if (boosted) ghost.boosting = TD.T.boostTime;
    while (!ghost.over && ghost.time < 120) {
      ghost.tuck = course.hill(ghost.s + 1) < course.hill(ghost.s);
      ghost.step(1 / 60);
    }
    return Math.min(course.length, ghost.s);
  };

  TD.startRun = (course, stats, pull, aim) => {
    const T = TD.T;
    const run = {
      s: 0, x: 0, y: course.ground(0, 0), v: stats.launch * pull, vy: 0, vx: 0,
      stats, targetX: aim, tuck: false, inAir: false, air: 0, totalAir: 0, boost: T.boostAtStart, boosting: 0, power: 1, bestBoost: 0, bestAir: 0, bestJump: 0, leftAt: 0, surface: 'snow', dazed: 0, held: 0, sinceRelease: 9, popped: true, pops: 0, high: 0,
      coins: 0, ridges: 0, crashes: 0, nearMisses: 0, boosts: 0, perfectBoosts: 0, perfectPops: 0, jumps: 0, tuckAir: 0, tuckSnow: 0, boostFull: 0, topSpeed: 0, time: 0, slow: 0,
      over: false, finished: false, events: [], first: 0
    };
    const taken = new Set(), ease = course.ease;
    const sticky = (1 + T.hillFriction * (course.hillNumber - 1)) * (1 - T.easySlide * ease), crashKeep = T.crashKeep + (1 - T.crashKeep) * T.easyCrash * ease;
    run.taken = taken;
    run.passed = new Set(); // obstacles dodged: used up, but still drawn
    const emit = (type, data) => run.events.push(Object.assign({ type }, data));
    const charge = n => {
      const before = run.boost;
      run.boost = Math.min(1, before + n * stats.boostRefill);
      if (before < 1 && run.boost === 1) emit('boostReady');
    };

    // `lead` is how long ago a double tap began, so its second tap isn't judged late.
    run.useBoost = (lead = 0) => {
      if (run.boost < 1 || run.over) return;
      // Best moment: right at a takeoff. Ice helps, powder wastes it.
      const lip = course.ramps.some(r => {
        const togo = r.s + r.len - run.s;
        return Math.abs(run.x - r.x) < r.half + 0.5 && togo >= 0 && togo <= run.v * T.boostWindow + 1;
      });
      const perfect = lip || (run.inAir && run.air - lead < T.boostWindow);
      run.power = stats.boostPower * (perfect ? T.boostPerfect : run.surface === 'ice' ? T.boostOnIce : run.surface === 'powder' ? T.boostInPowder : 1);
      const gain = Math.round(TD.coast(course, run, true) - TD.coast(course, run, false));
      run.boost = 0; run.boosting = T.boostTime;
      run.bestBoost = Math.max(run.bestBoost, gain); run.boosts++; if (perfect) run.perfectBoosts++;
      emit('boost', { gain, perfect, surface: run.surface });
    };

    run.step = dt => {
      if (run.over) return;
      run.time += dt;
      run.dazed = Math.max(0, run.dazed - dt);
      run.sinceRelease += dt;
      if (run.boost >= 1) run.boostFull += dt;
      if (run.tuck) run[run.inAir ? 'tuckAir' : 'tuckSnow'] += dt;
      if (run.tuck) run.held += dt;
      else if (run.held > 0) { if (run.held >= T.popTuck) run.sinceRelease = 0; run.held = 0; } // a quick tap doesn't spoil a pop
      run.surface = run.inAir ? 'air' : course.surface(run.s, run.x);
      let gravity = T.gravity * (run.tuck ? T.tuckWeight : T.upWeight) * course.gravity;
      if (run.inAir && run.boosting > 0) gravity *= T.boostLift;
      const rub = run.surface === 'ice' ? T.iceFriction : run.surface === 'powder' ? T.powderFriction : 1;

      if (run.boosting <= 0) charge(T.boostPerSecond * dt);

      // Sideways. The sled has weight: grip limits how fast it can start or stop moving across.
      const limit = (T.steerSpeed + T.steerSpeedGain * run.v) * (run.inAir ? T.airSteer : 1) * clamp(run.v / 5, 0, 1);
      const edge = T.trackHalfWidth + 2.2;
      run.targetX = clamp(run.targetX, -edge, edge);
      const hold = (run.surface === 'ice' ? Math.min(45, T.sideGrip) * T.iceGrip : T.sideGrip) * (run.inAir ? T.airGrip : 1);
      const togo = run.targetX - run.x;
      // Ease off in time to stop on the line. On ice the rider misjudges it and slides wide.
      const speed = Math.min(Math.abs(togo) * T.steerResponse, Math.sqrt(1.6 * T.sideGrip * Math.abs(togo)), limit);
      run.vx += clamp(Math.sign(togo) * speed - run.vx, -hold * dt, hold * dt);
      run.x += run.vx * dt;

      // Forwards
      const slope = clamp((course.ground(run.s, run.x) - course.ground(run.s - 0.5, run.x)) / 0.5, -0.6, 0.6);
      let push = -T.airDrag * stats.friction / T.friction * run.v * run.v;
      if (!run.inAir) {
        // Huge jumps carry you up, so you leave the lip as fast as you arrived
        const lifted = course.ramps.some(q => q.huge && run.s >= q.s && run.s <= q.s + q.len && Math.abs(run.x - q.x) < q.half);
        const climb = run.tuck && slope > 0 ? T.tuckClimb / T.tuckWeight : 1; // tucking uphill hurts, but less than it helps going down
        if (!lifted) push -= gravity * climb * slope + stats.friction * sticky * rub + T.carveDrag * Math.abs(run.vx);
        if (Math.abs(run.x) > T.trackHalfWidth) push -= T.softSnow;
      }
      if (run.boosting > 0) { run.boosting -= dt; push += T.boostPush * run.power; }
      run.v = Math.max(0, run.v + push * dt);
      const from = run.s;
      run.s += run.v * dt;
      run.topSpeed = Math.max(run.topSpeed, run.v);

      // Pop: full strength when you let go right at the takeoff, weaker if early.
      const pop = () => {
        run.popped = true;
        const quality = 1 - 0.65 * Math.min(1, run.sinceRelease / T.popWindow);
        run.vy += T.popPower * quality; run.pops++;
        if (quality > 0.72) run.perfectPops++;
        emit('pop', { perfect: quality > 0.72 });
      };
      if (run.inAir && !run.popped && run.air <= T.popLate && run.sinceRelease <= dt) pop();

      // Up and down. On snow the sled follows the surface. It leaves the
      // surface when the snow drops away faster than gravity pulls it.
      const floor = course.ground(run.s, run.x);
      if (!run.inAir) run.vy = slope * run.v;
      run.vy -= gravity * dt;
      run.y += run.vy * dt;
      const gap = run.y - floor;
      if (gap <= 0 || (!run.inAir && gap < 0.12)) {
        if (run.inAir) {
          const jump = Math.round(run.s - run.leftAt);
          run.bestAir = Math.max(run.bestAir, run.air); run.bestJump = Math.max(run.bestJump, jump);
          if (run.air > 0.35) {
            run.jumps++;
            emit('land', { air: run.air, jump });
            charge(run.air * T.boostPerAirSecond);
          }
          run.air = 0; run.inAir = false;
        }
        run.y = floor;
      } else {
        if (!run.inAir) {
          run.leftAt = run.s;
          run.popped = !!run.ghost;
          if (course.ramps.some(q => q.huge && Math.abs(q.x - run.x) < q.half + .5 && run.s >= q.s + q.len && from <= q.s + q.len + 1)) { run.vy += T.hugeKick; emit('huge'); }
          if (!run.popped && run.sinceRelease <= T.popWindow) pop();
        }
        run.high = Math.max(run.high, gap);
        run.inAir = true; run.air += dt; run.totalAir += dt;
      }

      // Coins, pads and obstacles
      while (run.first < course.items.length && course.items[run.first].s < from - 3) run.first++;
      for (let i = run.first; i < course.items.length; i++) {
        const it = course.items[i];
        if (it.s > run.s + 2) break;
        if (taken.has(it)) continue;
        const side = Math.abs(it.x - run.x);
        const reached = it.s <= run.s + 0.9 && it.s >= from - 0.9;
        const height = run.y - (course.hill(it.s) + it.y);
        if (it.type === 'coin') {
          if (reached && side < 1.35 && Math.abs(height) < 3) {
            taken.add(it); run.coins++; charge(T.boostPerCoin); emit('coin', { item: it });
          }
        } else if (it.type === 'pad') {
          if (reached && side < it.r + 0.4 && height < 0.6) {
            taken.add(it); run.v += T.padSpeed; emit('pad');
          }
        } else if (reached && !run.dazed && side < it.r + 0.45 && height < 1.7) {
          run.dazed = 0.5; // a short grace period, so one mistake is one crash
          taken.add(it); run.crashes++; run.v *= crashKeep; run.boosting = 0; emit('crash', { item: it });
        } else if (it.s < run.s - 0.9) {
          if (!it.median && !run.dazed && side < it.r + 0.45 + T.nearMiss && height < 1.7) {
            run.nearMisses++; charge(T.boostPerNearMiss); emit('nearMiss');
          }
          taken.add(it); run.passed.add(it);
        }
      }

      while (run.ridges < course.ridges.length && run.s > course.ridges[run.ridges].s) {
        run.ridges++; emit('ridge', { number: run.ridges });
      }
      if (run.s >= course.length) { run.finished = run.over = true; emit('finish'); }
      run.slow = run.v < 1.2 && !run.inAir ? run.slow + dt : 0;
      if (run.slow > 0.35) { run.over = true; emit('stop'); }
    };
    return run;
  };
}
