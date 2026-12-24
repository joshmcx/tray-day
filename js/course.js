// Builds one hill. The same hill number always gives the same hill,
// so players can learn it and get better.
{
  const LANES = [-7, -3.5, 0, 3.5, 7];

  const random = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  // Every third hill is on the moon.
  TD.isMoon = hillNumber => hillNumber % 3 === 0;
  TD.hillName = hillNumber => {
    if (!TD.isMoon(hillNumber)) return 'Hill ' + hillNumber;
    return hillNumber === 3 ? 'Hill 3: the moon' : `Hill ${hillNumber}: moon ${hillNumber / 3}`;
  };

  TD.makeCourse = hillNumber => {
    const T = TD.T, W = T.trackHalfWidth, rnd = random(hillNumber * 977 + 5), phase = rnd() * 6;
    const moon = TD.isMoon(hillNumber), gravity = moon ? T.moonGravity : 1;
    const ease = T.easyHills ? Math.max(0, 1 - (hillNumber - 1) / T.easyHills) : 0;
    const length = T.hillLength + T.hillLengthGrowth * (hillNumber - 1);
    const items = [], ramps = [], scenery = [], patches = [], forks = [];

    // Ridges split the hill into stages. Getting over one for the first time
    // is the breakthrough moment, and the drop behind it is the reward.
    const ridges = [], stages = 5 + hillNumber;
    for (let i = 1; i < stages; i++) {
      const height = (T.ridgeFirst + T.ridgeStep * (i - 1) + T.ridgePerHill * (hillNumber - 1)) * T.ridges * (1 - T.easyRidge * ease * (1 - (i - 1) / (stages - 1))); // the first ones get the most help
      ridges.push({ s: length * (i / stages) ** 1.12, height, width: Math.max(90, Math.min(height * 3.6, length / stages * 0.36)) });
    }
    const ridgeAt = s => {
      let h = 0;
      for (const r of ridges) {
        const d = Math.abs(s - r.s) / r.width;
        if (d < 1) h += r.height * smooth(1 - d);
      }
      return h;
    };

    // Height of the snow down the middle, before ramps.
    const hill = s => {
      const start = smooth((s - 40) / 120);
      return -T.slope * s + start * T.bumps * (0.55 + 0.6 * smooth(s / T.hillLength)) * (3 * Math.sin(s / 21 + phase) + 0.5 * Math.sin(s / 11))
        + smooth((s - 250) / 500) * T.swell * Math.sin(s / T.swellLength * 2 * Math.PI) + ridgeAt(s);
    };
    // The track bends from side to side. This only moves the scenery:
    // the simulation works in track coordinates (s along, x across).
    const bend = s => {
      const a = smooth((s - 60) / 260);
      return a * (34 * Math.sin(s / 260 + phase) + 9 * Math.sin(s / 105));
    };
    const rampsNear = new Map(); // ramps by 60 m block, so looking one up stays fast on long hills
    const ramp = (s, x) => {
      let h = 0;
      for (const r of rampsNear.get(Math.floor(s / 60)) || []) {
        const d = s - r.s;
        if (d >= 0 && d <= r.len) {
          const side = smooth((r.half + 0.6 - Math.abs(x - r.x)) / 0.6);
          h = Math.max(h, r.height * d / r.len * side);
        }
      }
      return h;
    };
    const ground = (s, x) => hill(s) + ramp(s, x);

    const add = (type, s, x, extra) => items.push(Object.assign({ type, s, x, y: 0 }, extra));
    const coinLine = (s, x0, x1, n) => {
      for (let i = 0; i < n; i++) add('coin', s + i * 4.4, x0 + (x1 - x0) * smooth(i / (n - 1)));
    };
    const pick = list => list[Math.floor(rnd() * list.length)];

    const patch = (type, s0, s1, x0, x1) => {
      patches.push({ type, s0, s1, x0, x1 });
      if (type === 'powder') for (let d = s0 + 1; d < s1; d += 2.4) {
        scenery.push({ type: 'mound', s: d, x: x0 + 0.6 + rnd() * (x1 - x0 - 1.2), size: 0.6 + rnd() * 0.6 });
      }
    };
    const surface = (s, x) => {
      for (const p of patches) if (s >= p.s0 && s <= p.s1 && x >= p.x0 && x <= p.x1) return p.type;
      return 'snow';
    };
    const jump = (s, x, size = 0) => {
      const r = { s, x, len: [14, 22, T.hugeJumpLength][size], height: [3, T.bigJumpHeight, T.hugeJumpHeight][size], half: [2.6, 3.2, 5.5][size], big: size > 0, huge: size > 1 };
      ramps.push(r);
      for (let b = Math.floor(s / 60); b <= Math.floor((s + r.len) / 60); b++) rampsNear.set(b, [...(rampsNear.get(b) || []), r]);
      // Coins follow the path of a clean jump, so they show where a good one goes.
      const speed = [36, 42, 48][size], rise = r.height / r.len - (r.huge ? T.slope : 0), fall = T.gravity * T.upWeight * gravity / 2 / speed ** 2, top = hill(s + r.len) + r.height;
      for (let d = 6; d < 600; d += [6, 8, 13][size]) {
        const y = r.huge ? top + rise * d - fall * d * d - hill(s + r.len + d) : r.height + rise * d - fall * d * d;
        if (y < 0.3) break;
        add('coin', s + r.len + d, x, { y });
      }
      return s + r.len;
    };

    // A fork: obstacles down the middle, and a different deal on each side.
    const FORK = 125;
    const fork = s => {
      const kinds = ['ice', 'coins', 'jump'];
      kinds.splice(Math.floor(rnd() * 3), 1);
      if (rnd() < 0.5) kinds.reverse();
      for (let d = 0; d <= FORK; d += 6) add(d === 0 || moon ? 'rock' : 'tree', s + d, 0, { r: 0.7, size: 0.85, turn: d, median: true });
      kinds.forEach((kind, i) => {
        const e = i ? 1 : -1, x0 = e < 0 ? -W : 1.2, x1 = e < 0 ? -1.2 : W;
        if (kind === 'ice') {
          patch('ice', s - 6, s + FORK, x0, x1);
          [35, 70, 105].forEach((d, k) => add('rock', s + d, e * (k % 2 ? 3 : 7.2), { r: 1.05, size: 1.1, turn: k }));
        } else if (kind === 'coins') {
          patch('powder', s + 6, s + FORK - 10, x0, x1);
          coinLine(s + 4, e * 3.8, e * 3.8, 26); coinLine(s + 6, e * 6.6, e * 6.6, 26);
        } else {
          jump(s + 26, e * 5, 1);
        }
      });
      forks.push({ s: s - 10, kinds });
    };

    // Lay the hill out in sections. Every row of obstacles leaves an open lane.
    let s = 34, open = 2;
    coinLine(s, 0, 0, 8);
    // Every hill opens with ice, an arrow pad and a huge jump, so every run starts with big air.
    let huge = 0;
    const monsters = T.hugeJumpHeight > 0; // Wild ride keeps its own layout, without them
    if (!monsters) { patch('ice', 86, 122, -5, 5); jump(138, 0); s = 235; }
    else {
      patch('ice', 60, 100, -5, 5);
      add('pad', 118, 0, { r: 1.8 });
      huge = jump(140, 0, 2);
      s = huge + 60;
    }
    while (s < length - 80) {
      const ridge = ridges.find(r => s > r.s - r.width - 50 && s < r.s + 20);
      if (ridge) { // keep the climb and the lip clear of obstacles
        coinLine(ridge.s - ridge.width * 0.8, LANES[open], 0, 8);
        coinLine(ridge.s - 34, 0, 0, 7);
        // The far side is the reward: a huge jump off the top, then a fork further down.
        const even = ridges.indexOf(ridge) % 2 === 0;
        if (monsters) {
          s = huge = jump(ridge.s + ridge.width * 0.3, 0, 2);
          s += 320;
          if (even) { fork(s); s += FORK + 20; }
        } else if (even) { s = ridge.s + ridge.width * 0.75; fork(s); s += FORK + 20; }
        else { s = ridge.s + ridge.width * 0.85; jump(s, 0, 1); s += 150; }
        open = 2;
        continue;
      }
      if (monsters && s - huge > T.hugeJumpEvery) { s = huge = jump(s + 30, 0, 2); s += 60; open = 2; continue; }
      const hard = Math.min(1, s / length * 0.6 + (hillNumber - 1) * 0.15);
      const next = Math.max(0, Math.min(4, open + pick([-2, -1, 1, 2])));
      const roll = rnd();
      if (roll < 0.48) {
        const blocked = LANES.map((_, i) => i).filter(i => i !== next);
        const count = Math.round((1 + rnd() * 1.3 + hard * 1.4) * T.obstacles * (1 - T.easyRocks * ease));
        for (let i = 0; i < count && blocked.length; i++) {
          const lane = blocked.splice(Math.floor(rnd() * blocked.length), 1)[0];
          add(pick(moon ? ['rock', 'rock', 'snowman'] : ['rock', 'tree', 'snowman']), s + 16 + (rnd() - 0.5) * 5, LANES[lane] + (rnd() - 0.5) * 0.8,
            { r: 1.05, size: 1 + rnd() * 0.3, turn: rnd() * 6 });
        }
        coinLine(s, LANES[open], LANES[next], 7);
        s += 46;
      } else if (roll < 0.72) {
        jump(s + 10, LANES[next] * 0.75, monsters && rnd() < 0.45 ? 1 : 0);
        s += 100;
      } else if (roll < 0.86) {
        add('pad', s + 8, LANES[next], { r: 1.8 });
        coinLine(s + 18, LANES[next], LANES[next], 6);
        s += 52;
      } else {
        const w = LANES[next] * 0.7;
        patch(rnd() < 0.6 ? 'ice' : 'powder', s, s + 42, w - 3.4, w + 3.4);
        coinLine(s, LANES[open], LANES[next], 9);
        s += 54;
      }
      open = next;
    }
    items.sort((a, b) => a.s - b.s);

    for (let d = -20; d < length + 440; d += 5) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.75) scenery.push({
          type: !moon && rnd() < 0.86 ? 'tree' : 'rock', s: d + rnd() * 4,
          x: side * (W + 4.5 + rnd() ** 1.6 * 46), size: 1.2 + rnd() * 1.6, turn: rnd() * 6
        });
      }
    }
    // How much higher the snow is at the sides. The valley walls hold the world in.
    const side = (d, x) => {
      const out = Math.max(0, Math.abs(x) - W - 1), near = Math.min(out, 75);
      return out * 0.16 + 0.009 * near * near + (out - near) * 0.75 + Math.sin(d / 25 + x / 11) * Math.min(2, out * 0.12);
    };
    const terrain = (d, x) => hill(d) + side(d, x);
    scenery.sort((a, b) => a.s - b.s);
    return { ease, patches, forks, surface, hillNumber, length, moon, gravity, items, ramps, ridges: T.ridges ? ridges : [], scenery, hill, bend, ground, side, terrain };
  };
}
