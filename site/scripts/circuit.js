// Hamster’s Great Escape lives on the last channel of the lab oscilloscope.
(() => {
  const stage = document.querySelector('.circuit-stage');
  const tune = stage?.querySelector('.tune');
  if (!tune)
    return;
  const display = stage.querySelector('.circuit-console');
  const glass = display.querySelector('.circuit-board');
  const ctx = glass.querySelector('canvas').getContext('2d', { alpha: false });
  if (!ctx)
    return;
  const hint = document.querySelector('.circuit-hint');
  const detail = document.querySelector('.circuit-detail');
  // About can end less than a third of a screen below the game. Use the
  // shared hold and fade as soon as the monitor is out of view.
  const music = window.playSiteSound?.gameMusic?.(stage,
    document.getElementById('circuit-music'), display.querySelector('.circuit-mute'), 0);
  const status = display.querySelector('[role="status"]');
  const showInfo = monitorPanel(stage);
  const still = reducedMotionQuery;
  let openingLevel;
  let state, phase = 'closed', age = 0, frame, last = 0, hover = -1, keyboard = false;
  const { sin, cos, PI, round, abs, random, floor, min, max } = Math;
  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  const pick = a => a[floor(random() * a.length)];
  const cyan = '#60f5ff', gold = '#ffbf4e', lime = '#65ffb4', violet = '#c398ff', white = '#fff8df', navy = '#040e26';
  const current = '#44ffb1';
  const colors = [cyan, gold, lime, violet];
  const paw = ['..y.y..','..y.y..','y.....y','y..y..y','..yyy..','.yyyyy.','.yyyyy.','..y.y..'];
  const fur = { o: '#ffac40', s: '#dc622d', p: '#ffa499', b: '#261639', w: '#fff8dc', l: '#ffdb79' };
  const hamster = [
    '  oo     oo  ',
    ' oppo   oppo ',
    ' opoollloopo ',
    '  ooooloooo  ',
    ' ooooowooooo ',
    ' ooobwwwbooo ',
    ' oowbwwwbwoo ',
    'oopwwwbwwwpoo',
    'swwwwwwwwwwws',
    ' sswwwwwwwss ',
    '   sswwwss   '
  ];
  const rect = (x, y, w, h, col, pen = ctx) => { pen.fillStyle = col; pen.fillRect(round(x), round(y), round(w), round(h)); };

  function pix(rows, x, y, size, palette) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      const col = palette[ch];
      if (col) rect(x + i * size, y + j * size, size, size, col);
    }));
  }
  const write = pixelWriter(rect);

  function text(str, x, y, size = 1, color = white) {
    const w = ([...str].reduce((n, ch) => n + (ch === ' ' ? 4 : 6), 0) - 1) * size;
    write(str, round(x - w / 2), y, size, color);
  }

  function line(x1, y1, x2, y2, color, size = 1, pen = ctx) {
    const count = max(1, Math.ceil(max(abs(x2 - x1), abs(y2 - y1))));
    for (let i = 0; i <= count; i++)
      rect(x1 + (x2 - x1) * i / count - (size >> 1), y1 + (y2 - y1) * i / count - (size >> 1), size, size, color, pen);
  }

  function box(x, y, w, h, col, stroke) {
    rect(x + 2, y, w - 4, h, col);
    rect(x, y + 2, w, h - 4, col);
    if (stroke) {
      rect(x + 2, y, w - 4, 1, stroke);
      rect(x + 2, y + h - 1, w - 4, 1, stroke);
      rect(x, y + 2, 1, h - 4, stroke);
      rect(x + w - 1, y + 2, 1, h - 4, stroke);
    }
  }

  function stars(t) {
    for (let i = 0; i < 29; i++) {
      const x = (11 + i * 71) % 187, y = (7 + i * 19) % 103;
      if ((i + floor(t * 2)) % 9 === 0) {
        rect(x - 1, y, 3, 1, '#4183ad');
        rect(x, y - 1, 1, 3, '#4183ad');
      } else
        rect(x, y, 1, 1, '#324f78');
    }
  }

  function tone(freq, duration = .14, delay = 0, vol = .19, type = 'sine', end = freq) {
    if (document.hidden)
      return;
    const audioContext = window.playSiteSound?.unlock?.();
    if (!audioContext)
      return;
    vol *= .4;
    const a = audioContext, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + duration);
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + duration + .02);
    return o;
  }
  // Direction bits run clockwise from north. Two ports per tile keep the signal unambiguous.
  const turn = mask => ((mask << 1) & 15) | (mask >> 3);
  const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];

  function neighbor(i, d, w, h) {
    const x = i % w + dx[d], y = floor(i / w) + dy[d];
    return x < 0 || x >= w || y < 0 || y >= h ? -1 : y * w + x;
  }

  // Generate one walk, rather than caching every possible path through a grid.
  // Share the search with the hint solver. On a real board, each tile allows
  // only straight ahead or a left/right turn, regardless of its rotation.
  function routes({ w, h, tiles, source, end }, length = 0, budget = Infinity) {
    const path = [], ports = [], result = [];
    const directions = [0, 1, 2, 3];
    const orders = tiles ? null : Array.from({ length }, () => shuffledRound(directions));
    function walk(i, entry) {
      if (length && (--budget < 0 || w - i % w + path.length > length)) return;
      path.push(i);
      const fits = exit => !tiles || isLine(tiles[i]) === isLine(entry | exit);
      const goal = tiles ? i === end : path.length === length;
      if (goal && fits(2)) {
        result.push({ path: path.slice(), ports: [...ports, entry | 2], id: path.join('.') });
      }
      if (!goal) {
        for (const d of orders ? orders[path.length - 1] : directions) {
          const k = neighbor(i, d, w, h);
          if (k < 0 || path.includes(k) || (tiles && !tiles[k]) || !fits(1 << d)) continue;
          ports.push(entry | (1 << d));
          walk(k, 1 << ((d + 2) % 4));
          ports.pop();
          if (length && result.length) break;
        }
      }
      path.pop();
    }
    if (tiles) {
      if (tiles[source] && tiles[end]) walk(source, 8);
    } else {
      for (const row of shuffledRound(Array.from({ length: h }, (_, i) => i))) {
        walk(row * w, 8);
        if (result.length) break;
      }
    }
    return result;
  }

  function isLine(m) { return m === 5 || m === 10; }

  function bestRoute(s) {
    let best = { cost: Infinity };
    for (const r of s.paths) {
      let cost = 0, next = -1, count = 0;
      for (let j = 0; j < r.path.length; j++) {
        const k = r.path[j];
        let mask = s.tiles[k], spins = 0;
        while (mask !== r.ports[j]) {
          spins++;
          mask = turn(mask);
        }
        if (spins && next < 0) {
          next = k;
          count = spins;
        }
        cost += spins;
      }
      if (cost < best.cost)
        best = { cost, next, count };
    }
    return best;
  }

  function flow(s) {
    const path = [];
    let entry = 3, k = s.source;
    while (k >= 0 && (s.tiles[k] & (1 << entry)) && path.length < s.tiles.length) {
      const exit = Math.log2(s.tiles[k] ^ (1 << entry));
      path.push({ k, entry, exit });
      if (k === s.end && exit === 1)
        return { path, complete: true };
      k = neighbor(k, exit, s.w, s.h);
      entry = (exit + 2) % 4;
    }
    return { path, complete: false };
  }
  const storeKey = 'kiki-circuit-v1';
  let campaign = { score: 0, level: 1, recent: [], current: null };
  function restoreCampaign() {
    try {
      const data = JSON.parse(localStorage.getItem(storeKey));
      if (data && Number.isSafeInteger(data.level) && data.level > 0 && Number.isSafeInteger(data.score) && data.score >= 0 && Array.isArray(data.recent))
        campaign = data;
    } catch { /* Keep the in-memory campaign. */ }
  }

  function save(s) {
    campaign.current = s ? { w: s.w, h: s.h, tiles: s.tiles, source: s.source, end: s.end, moves: s.moves, par: s.par } : null;
    try {
      localStorage.setItem(storeKey, JSON.stringify(campaign));
      window.dispatchEvent(new Event('lab-progress'));
    }
    catch { /* Continue in memory. */ }
  }

  function generate(level) {
    const expert = level >= 10;
    const w = level < 6 ? 4 : level < 10 ? 5 : level < 19 ? 6 : 7;
    const h = level < 3 ? 2 : level < 13 ? 3 : 4;
    const count = expert ? min(28, level + 6) : w * h;
    // Grow by one playable tile per Expert level. Once the TV is full,
    // trade a few route tiles for convincing dead ends and tighter bends.
    const len = expert ? count - (level <= 22 ? 2 : pick([2, 3, 4, 5]))
      : [6, 7, 8, 9, 11, 10, 11, 12, 13][level - 1];
    const target = min(len, level + 2 + floor(level / 3));
    const bendGoal = expert ? floor(len * (level > 22 ? .62 : .5)) : 0;
    let best, bestId, bestRank = -Infinity;
    for (let attempt = 0; attempt < 16; attempt++) {
      // Retry a new walk instead of exhaustively searching a bad start.
      // Leave the last attempt unrestricted if no board has been found.
      const [r] = routes({ w, h }, len, attempt === 15 && !best ? Infinity : 1800);
      if (!r) continue;
      const s = { w, h, source: r.path[0], end: r.path.at(-1), moves: 0 };
      s.tiles = Array(w * h).fill(0);
      r.path.forEach((k, j) => s.tiles[k] = r.ports[j]);
      const spare = shuffledRound(s.tiles.map((_, k) => k).filter(k => !s.tiles[k]));
      for (const k of spare.slice(0, count - len))
        s.tiles[k] = pick([3, 6, 9, 12, 5, 10]);
      const available = shuffledRound(r.path.slice(level <= 2 ? 1 : 0));
      for (const k of available.slice(0, target)) {
        const spins = isLine(s.tiles[k]) || level === 1 ? 1 : pick(level <= 3 ? [1, 1, 2] : [1, 2, 3]);
        for (let n = spins; n < 4; n++)
          s.tiles[k] = turn(s.tiles[k]);
      }
      s.paths = routes(s);
      s.par = bestRoute(s).cost;
      const shortest = min(...s.paths.map(option => option.path.length));
      const bends = r.ports.filter(mask => !isLine(mask)).length;
      const rank = min(0, s.par - target) + min(0, shortest - len) * 2 +
        min(0, bends - bendGoal) - (campaign.recent.includes(r.id) ? 20 : 0);
      if (rank > bestRank) {
        bestRank = rank;
        best = s;
        bestId = r.id;
      }
      if (rank === 0) break;
    }
    campaign.recent = [bestId, ...campaign.recent].slice(0, 16);
    return best;
  }

  function board() {
    let s = campaign.current;
    // Upgrade untouched Expert boards, but let players finish a started puzzle.
    if (campaign.level >= 10 && s?.w === 5 && s.moves === 0) s = null;
    if (s) {
      const validSize = (s.w === 4 && s.h === 2) || ([4, 5, 6].includes(s.w) && s.h === 3) ||
        ([6, 7].includes(s.w) && s.h === 4);
      if (!validSize || !Array.isArray(s.tiles) || s.tiles.length !== s.w * s.h ||
          !s.tiles.every(v => [0, 3, 6, 9, 12, 5, 10].includes(v)) ||
          !Number.isInteger(s.source) || s.source % s.w !== 0 ||
          !Number.isInteger(s.end) || s.end % s.w !== s.w - 1 ||
          !Number.isSafeInteger(s.moves) || !Number.isSafeInteger(s.par))
        s = null;
      if (s) {
        s.paths = routes(s);
        if (!s.paths.length || s.moves < 0 || s.par < 1 || s.par > s.tiles.length * 3 || flow(s).complete)
          s = null;
      }
    }
    if (!s)
      s = generate(campaign.level);
    save(s);
    const size = s.h === 2 ? 38 : s.h === 4 ? 22 : s.w === 6 ? 26 : 30;
    const a = flow(s);
    // Count turns from entry. Keep lifetime moves on this board for scoring.
    return { ...s, turns: 0, size, tubeWidth: 2 * round(size * .27), x: (192 - s.w * size) / 2, y: 15 + floor((92 - s.h * size) / 2), flow: a, focus: bestRoute(s).next,
      spin: s.tiles.map(() => 0), power: 0, hint: -1, hintUntil: 0, reach: a.path.length, level: campaign.level };
  }

  function slot(s, k) { return [s.x + (k % s.w + .5) * s.size, s.y + (floor(k / s.w) + .5) * s.size]; }

  function tile(x, y) {
    if (phase !== 'play')
      return -1;
    const s = state, a = floor((x - s.x) / s.size), b = floor((y - s.y) / s.size);
    return a >= 0 && a < s.w && b >= 0 && b < s.h ? a + b * s.w : -1;
  }

  function rotate(s, k) {
    if (!s.tiles[k] || s.power)
      return;
    const prev = s.flow.path;
    s.tiles[k] = turn(s.tiles[k]);
    s.turns++;
    s.moves++;
    s.hint = -1;
    s.focus = k;
    s.spin[k] = still.matches ? 0 : min(s.spin[k] + 1, 1.65);
    s.flow = flow(s);
    const path = s.flow.path;
    let common = 0;
    while (common < prev.length && common < path.length && prev[common].k === path[common].k && prev[common].exit === path[common].exit)
      common++;
    s.reach = min(s.reach, common);
    tone(380, .075, 0, .18, 'triangle', 205);
    if (path.length > prev.length && !s.flow.complete) {
      const pitch = 392 * 2 ** (min(12, path.length) / 12);
      tone(pitch, .23, .075, .155, 'sine', pitch * 1.015);
    }
    if (s.flow.complete) {
      s.power = age || .001;
      s.reach = path.length;
      s.earned = 100 + max(0, 50 - 10 * (s.moves - s.par));
      campaign.score += s.earned;
      globalThis.reportLabEvent?.('escape:score', campaign.score);
      globalThis.reportLabEvent?.('escape:level', s.level);
      globalThis.reportLabEvent?.('escape:perfect', Number(s.moves === s.par));
      campaign.level++;
      save(null);
      tone(235, .57, .06, .115, 'sine', 990);
    } else
      save(s);
    update();
  }

  // The console fades in at the end of the zoom. Mirror the first frames
  // on the small screen so the painted blue wave never flashes through.
  const tuner = ctx.canvas.cloneNode(false);
  tuner.className = 'scope-screen';
  const preview = tuner.getContext('2d', { alpha: false });

  function channelSeven() {
    if (!still.matches) {
      // Short horizontal streaks like the interference on an analog TV.
      for (let i = 0; i < 400; i++)
        rect(random() * 192, random() * 108, 2 + random() * 24, 1, '#8dcee944');
    }
    text('CHANNEL 7', 96, 48, 2, white);
    if (tuner.isConnected) preview.drawImage(ctx.canvas, 0, 0);
  }

  function runner(x, y, t, size = 1, facing = 1) {
    const stride = floor(t * 10) % 2;
    ctx.save();
    ctx.translate(round(x), round(y));
    ctx.scale(facing * size, size);
    pix(hamster, -6, -6 - stride, 1, fur);
    rect(-4 + stride * 2, 4 - stride, 2, 2, fur.p);
    rect(2 + stride, 4, 2, 2, fur.p);
    ctx.restore();
  }

  // Layer glass, a darker interior and a narrow reflection along one curve.
  function tube(x, y, a, b, width, lit) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.quadraticCurveTo(x, y, ...b);
    const stroke = (w, color) => {
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    stroke(width + 2, '#05152f');
    stroke(width, lit ? '#81faff' : '#689deb');
    stroke(width - 3, lit ? '#149ef5' : '#255fb1');
    stroke(width - 6, lit ? '#104ab6' : '#122f68');
    // Follow the inside wall of the bend, keeping the center transparent.
    const highlight = (point, other) => {
      const ax = point[0] - x, ay = point[1] - y;
      const side = Math.sign(ax * (other[1] - y) - ay * (other[0] - x)) || Math.sign(ay - ax);
      const offset = side * (width / 2 - 3) / Math.hypot(ax, ay);
      return [-ay * offset, ax * offset];
    };
    const [ax, ay] = highlight(a, b), [bx, by] = highlight(b, a);
    const scale = ax * bx + ay * by > 0 ? .5 : 1;
    ctx.beginPath();
    ctx.moveTo(a[0] + ax, a[1] + ay);
    ctx.quadraticCurveTo(x + (ax + bx) * scale, y + (ay + by) * scale, b[0] + bx, b[1] + by);
    stroke(width > 20 ? 2 : 1, lit ? '#e1feffda' : '#9bcbffaa');
    // Brass mailroom collars at the open ends show which way each tube runs.
    for (const [u, v] of [a, b]) {
      const angle = Math.atan2(y - v, x - u);
      ctx.save();
      ctx.translate(u, v);
      ctx.rotate(angle);
      rect(0, -width / 2 - 1, 3, width + 2, lit ? '#ee9532' : '#ac6027');
      rect(1, -width / 2, 1, width, lit ? '#ffec98' : '#ffb745');
      ctx.restore();
    }
  }

  function titleRun(t) {
    const y = 25;
    tube(96, y, [40, y], [152, y], 39, true);
    for (let i = 0; i < 3; i++) {
      const x = 60 - (t * 56 + i * 17) % 49;
      rect(x, 19 + 6 * i, 10, 2, i === 1 ? lime : cyan);
    }
    runner(96 + sin(t * 3) * 6, y + 1, t, 3);
    for (let i = 0; i < 3; i++) {
      const x = 159 + i * 9;
      const col = floor(t * 5) % 3 === i ? white : gold;
      line(x, y - 4, x + 4, y, col, 2);
      line(x + 4, y, x, y + 4, col, 2);
    }
  }

  function terminals(s, open) {
    const x = s.x / 2, start = slot(s, s.source)[1], end = slot(s, s.end)[1];
    const door = 192 - x;
    tube(x, start, [1, start], [s.x, start], s.tubeWidth, true);
    tube(door, end, [192 - s.x, end], [191, end], s.tubeWidth, open);
    box(door - 8, end - 11, 16, 22, open ? '#0b458b' : '#602e28', open ? cyan : gold);
    box(door - 6, end - 9, 12, 18, navy);
    if (!open) {
      rect(door - 4, end - 1, 7, 3, gold);
      line(door, end - 4, door + 4, end, gold, 2);
      line(door + 4, end, door, end + 4, gold, 2);
    }
  }

  // Follow the same quadratic bends as the glass, including both short
  // stretches between the board edges and the two doorways.
  function escape(s, elapsed, t) {
    const steps = s.flow.path, n = steps.length;
    const edge = s.x / (2 * s.size);
    const speed = 215 / s.size;
    const progress = max(0, elapsed - .22) * speed - edge;
    if (progress < 0) {
      runner(s.x + progress * s.size, slot(s, s.source)[1], t);
    } else if (progress >= n) {
      runner(192 - s.x + min(edge, progress - n) * s.size, slot(s, s.end)[1], t);
    } else {
      const i = floor(progress), u = progress - i, v = 1 - u;
      const { k, entry, exit } = steps[i];
      const [x, y] = slot(s, k);
      const offset = axis => (v * v * axis[entry] + u * u * axis[exit]) * s.size / 2;
      const facing = dx[exit] || -dx[entry] || 1;
      runner(x + offset(dx), y + offset(dy), t, 1, facing);
    }
    return progress >= n + edge + .18 * speed;
  }

  const ranks = [
    { name: 'Easy', accent: lime },
    { name: 'Medium', accent: cyan },
    { name: 'Hard', accent: '#ff8370' },
    { name: 'Expert', accent: '#df9aff' }
  ];

  function difficulty(level) { return ranks[level < 3 ? 0 : level < 6 ? 1 : level < 10 ? 2 : 3]; }

  function roundTitle(s, t) {
    const { name, accent } = difficulty(s.level);
    stars(t);
    const n = ranks.indexOf(difficulty(s.level)) + 1;
    const word = 'LEVEL ' + s.level;
    for (const side of [-1, 1]) {
      const edge = 96 + side * 82;
      for (let i = 0; i < 3; i++) {
        const y = 17 + i * 7;
        line(edge, y, edge - 27 * side, y, '#32577d');
        line(edge - 27 * side, y, edge - 33 * side, 23 + i * 7, '#32577d');
        line(edge - 33 * side, 23 + i * 7, edge - 49 * side, 23 + i * 7, '#32577d');
        rect(edge - 50 * side - 1, 22 + i * 7, 3, 3, i === 1 ? accent : '#5397c1');
      }
    }
    for (let i = 0; i < 4; i++) {
      const on = i < n;
      pix(paw, 62 + 18 * i, 13, 2, { y: on ? accent : '#35517a' });
    }
    const z = word.length > 10 ? 2 : 3;
    text(word, 96, 42, z, '#85431a');
    text(word, 96, 40, z, gold);
    const h = name.length * 6 + 9;
    box(96 - h, 71, h * 2, 24, accent);
    text(name.toUpperCase(), 96, 76, 2, navy);
  }

  function turnCount(s) {
    return s.turns + (s.turns === 1 ? ' turn' : ' turns');
  }

  function roundHud(s) {
    const { name, accent } = difficulty(s.level);
    const fields = ['LEVEL ' + s.level, name.toUpperCase(), turnCount(s).toUpperCase(), campaign.score + ' PTS'];
    const inks = [gold, accent, '#93caff', current];
    const width = word => word.length * 6 - 1 - (word.includes(' ') ? 2 : 0);
    // Reserve the corners of the glass for music and exit.
    const inset = 21;
    const available = () => 192 - 2 * inset - fields.reduce((sum, word) => sum + width(word), 0);
    if (available() < 12)
      fields[3] = String(campaign.score);
    if (available() < 12)
      fields[2] = s.turns + 'T';
    if (available() < 12)
      fields[0] = 'LV ' + s.level;
    const gap = available() / 3;
    let x = inset;
    fields.forEach((word, i) => {
      write(word, round(x), 4, 1, inks[i]);
      x += width(word) + gap;
    });
  }

  function clearTitle() {
    if (phase !== 'play' || !state.titleUntil)
      return false;
    state.titleUntil = 0;
    update();
    return true;
  }

  function circuit(s, dt, t) {
    if (s.titleUntil) {
      if (age < s.titleUntil && !s.power) {
        roundTitle(s, t);
        return;
      }
      clearTitle();
    }
    const hit = s.power ? age - s.power : 0;
    const n = s.flow.path.length;
    s.reach = still.matches ? n : min(n, s.reach + dt * 15);
    rect(0, 0, 192, 15, '#070f29');
    if (s.power) {
      text('GO HAMSTER GO!', 96, 4, 1, gold);
    } else {
      roundHud(s);
    }
    const r = s.size / 2;
    terminals(s, s.power);
    const steps = s.flow.path;
    for (let k = 0; k < s.tiles.length; k++) {
      const [x, y] = slot(s, k);
      if (!s.tiles[k]) {
        // Recessed rivets fill unused sockets without looking tappable.
        box(x - 4, y - 4, 8, 8, '#11274a', '#20365b');
        rect(x - 2, y - 1, 4, 2, '#040e26');
        continue;
      }
      const step = steps.findIndex(it => it.k === k);
      const lit = step >= 0 && s.reach > step;
      const cue = s.hint === k && age < s.hintUntil;
      const selected = cue || (!s.power && (keyboard ? s.focus : hover) === k);
      const border = selected ? gold : lit ? '#20cbff' : '#39598b';
      const face = lit ? '#0a386f' : '#152b51';
      box(x - r + 1, y - r + 1, s.size - 2, s.size - 2, face, border);
      rect(x - r + 3, y - r + 2, s.size - 6, 1, lit ? '#185da2' : '#233d6a');
      rect(x - r + 3, y + r - 3, s.size - 6, 1, lit ? '#0b2450' : '#0e1d40');
      if (selected) {
        for (let u of [-1, 1])
          for (let v of [-1, 1]) {
            const a = x + u * (r - 3), b = y + v * (r - 3);
            line(a, b, a - u * 5, b, gold, 2);
            line(a, b, a, b - v * 5, gold, 2);
          }
      }
      if (still.matches)
        s.spin[k] = 0;
      s.spin[k] = max(0, s.spin[k] - dt * 6.8);
      const angle = -PI / 2 * (s.spin[k] <= 1 ? s.spin[k] * s.spin[k] * (3 - 2 * s.spin[k]) : s.spin[k]);
      const legs = [];
      for (let d = 0; d < 4; d++)
        if (s.tiles[k] & (1 << d)) {
          const a = angle + d * PI / 2, reach = r - (angle ? 3 * abs(sin(2 * a)) : 0);
          legs.push([x + round(reach * sin(a)), y - round(reach * cos(a))]);
        }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - r, y - r, s.size, s.size);
      ctx.clip();
      tube(x, y, legs[0], legs[1], s.tubeWidth, lit);
      ctx.restore();
      if (cue) {
        const a = still.matches ? 0 : t * 4;
        rect(x - 2 + cos(a) * (r - 6), y - 2 + sin(a) * (r - 6), 4, 4, gold);
      }
    }
    if (!s.power) {
      runner(s.x / 2, slot(s, s.source)[1], 0);
    } else if (still.matches) {
      runner(192 - s.x / 2, slot(s, s.end)[1], 0);
      if (hit > .24) finish();
    } else if (escape(s, hit, t)) {
      finish();
    }
    if (s.hint >= 0 && age >= s.hintUntil) {
      s.hint = -1;
      update();
    }
  }

  function circuitWin(t) {
    stars(t);
    for (let j = 0; j < 16; j++) {
      const x = 8 + (j * 41) % 176, y = (j * 17 + t * 19) % 105;
      if (x > 32 && x < 160)
        continue;
      rect(x, y, 2, 3, colors[j % 4]);
    }
    runner(96, 24 - 4 * abs(sin(t * 6)), 0, 3);
    text('HE’S FREE!', 96, 46, 2, white);
    text('+' + state.earned + ' PTS', 96, 65, 2, current);
    text(state.moves === state.par ? 'PERFECT ESCAPE!' : 'ESCAPE COMPLETE', 96, 90, 1, lime);
  }

  function update() {
    const s = state;
    const level = 'Level ' + s.level + ' · ' + difficulty(s.level).name;
    let guide = 'Turn the mail tubes to guide Hamster to the gold exit.';
    let progress = campaign.score + ' points';
    let secondary = turnCount(s);
    let label = phase === 'tuning' ? 'Channel 7. Start Hamster’s Great Escape' : 'Start Hamster’s Great Escape';
    hint.disabled = !!s.power;
    if (phase === 'play') {
      const ports = ['up', 'right', 'down', 'left'].filter((_, i) => s.tiles[s.focus] & (1 << i));
      label = 'Arrow keys select a tile. Space turns it. Row ' + (floor(s.focus / s.w) + 1) + ', column ' + (s.focus % s.w + 1) + '. Tube opens ' + ports.join(' and ') + '.';
      if (s.hint >= 0)
        guide = 'Turn the gold tile ' + ['', 'once', 'twice', 'three times'][bestRoute(s).count] + '. Follow the glowing blue tubes.';
      if (s.power)
        guide = 'Route complete! Run, Hamster, run!';
    } else if (phase === 'won') {
      guide = s.moves === s.par ? 'Perfect escape! Every turn counted.' : 'He made it! Get ready for level ' + campaign.level + '.';
      progress = '+' + s.earned + ' points';
      secondary = campaign.score + ' total';
      label = 'Continue to level ' + campaign.level;
    } else
      guide = s.introHint
        ? 'Start with Hamster. Connected tubes light up blue.'
        : 'Hamster’s back in the mail tubes! Turn them to help him escape.';
    showInfo(guide, progress);
    detail.textContent = secondary;
    detail.classList.toggle('total', phase === 'won');
    glass.setAttribute('aria-label', label);
    const summary = level + '. ' + guide + ' ' + progress + (secondary ? ', ' + secondary : '');
    if (status.textContent !== summary) status.textContent = summary;
    if (!frame) sync();
  }

  function nextBoard() {
    phase = 'play';
    hover = -1;
    if (state.power)
      state = board();
    state.titleUntil = still.matches ? 0 : age + 1.1;
    update();
  }

  function finish() {
    phase = 'won';
    state.wonAt = age;
    [523, 659, 784, 1047].forEach((hz, i) => tone(hz, .3, .09 * i, .14));
    update();
  }

  function tick(now) {
    const dt = last ? min(.075, (now - last) / 1000) : 0;
    last = now;
    age += dt;
    // Leave the channel readable for the original .57s after the .45s zoom.
    if (phase === 'tuning' && age >= (still.matches ? .65 : 1.02)) {
      startIntro();
      update();
    }
    const t = still.matches ? 0 : age;
    rect(0, 0, 192, 108, navy);
    if (phase === 'tuning') {
      channelSeven();
    } else if (phase === 'intro') {
      stars(t);
      titleRun(t);
      text('HAMSTER’S', 96, 48, 2);
      text('GREAT ESCAPE', 96, 65, 2, lime);
      box(55, 86, 82, 15, lime);
      text('▶ START', 96, 90, 1, navy);
    } else if (phase === 'won') {
      circuitWin(t);
      if (age - state.wonAt > 1.8) {
        nextBoard();
        frame = requestAnimationFrame(tick);
        return;
      }
    } else
      circuit(state, dt, t);
    // Static boards can sleep between moves. Keep the clock for hints and wins.
    const timed = phase === 'tuning' || phase === 'won' || state.power || state.titleUntil || state.hint >= 0;
    frame = !still.matches || timed ? requestAnimationFrame(tick) : 0;
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (phase !== 'closed' && !document.hidden && !stage.closest('.at-rest'))
      frame = requestAnimationFrame(tick);
  }
  function startIntro() {
    tuner.remove();
    window.playSiteSound?.stop('signal');
    phase = 'intro';
    age = 0;
    tone(165, .2, 0, .16, 'triangle', 495);
    tone(494, .16, .135, .14);
    tone(740, .22, .207, .15);
    const lastNote = tone(988, .34, .286, .15, 'triangle');
    music?.setVolume(.15, lastNote);
  }

  window.openCircuit = () => {
    globalThis.reportLabEvent?.('open:escape');
    restoreCampaign();
    openingLevel = campaign.level;
    state = board();
    phase = 'tuning';
    age = 0;
    display.hidden = false;
    if (!still.matches && preview) tune.parentElement.append(tuner);
    stage.classList.add('playing');
    window.playSiteSound?.('signal', 1.22);
    update();
    glass.focus({ preventScroll: true });
  };

  window.addEventListener('lab-restored', event => {
    if (phase === 'closed' || !event.detail.includes(storeKey)) return;
    restoreCampaign();
    openingLevel = campaign.level;
    state = board();
    if (phase === 'won') phase = 'play';
    update();
  });

  function close() {
    if (phase === 'closed')
      return;
    if (phase === 'tuning') window.playSiteSound?.stop('signal');
    tuner.remove();
    phase = 'closed';
    music?.stop();
    sync();
    display.hidden = true;
    stage.classList.remove('playing');
    showInfo();
    tune.focus({ preventScroll: true });
    // A single reaction on the way back to the lab, even after several wins.
    if (campaign.level > openingLevel) {
      stage.dispatchEvent(new CustomEvent('circuit-powered', { detail: { level: campaign.level } }));
    }
  }

  function target(event) {
    const r = glass.getBoundingClientRect();
    return tile((event.clientX - r.left) * 192 / r.width, (event.clientY - r.top) * 108 / r.height);
  }
  glass.addEventListener('click', event => {
    keyboard = !event.detail;
    if (phase === 'tuning') startIntro();
    if (phase === 'intro' || phase === 'won') {
      nextBoard();
      return;
    }
    if (clearTitle())
      return;
    rotate(state, keyboard ? state.focus : target(event));
  });
  glass.addEventListener('pointermove', event => {
    keyboard = false;
    hover = target(event);
    if (!frame) sync();
  });
  glass.addEventListener('pointerleave', () => {
    hover = -1;
    if (!frame) sync();
  });
  glass.addEventListener('keydown', event => {
    if (phase !== 'play' || state.power)
      return;
    const dir = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
    if (dir < 0)
      return;
    event.preventDefault();
    clearTitle();
    keyboard = true;
    let k = neighbor(state.focus, dir, state.w, state.h);
    while (k >= 0 && !state.tiles[k]) k = neighbor(k, dir, state.w, state.h);
    if (k >= 0)
      state.focus = k;
    update();
  });
  hint.addEventListener('click', () => {
    if (phase === 'tuning' || phase === 'intro') {
      state.introHint = !state.introHint;
      update();
      glass.focus({ preventScroll: true });
      return;
    }
    if (phase !== 'play' || state.power)
      return;
    clearTitle();
    state.focus = state.hint = bestRoute(state).next;
    state.hintUntil = age + 5;
    keyboard = true;
    tone(698, .18, 0, .14);
    tone(880, .24, .07, .12);
    update();
    glass.focus({ preventScroll: true });
  });
  display.querySelector('.leave-circuit').addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape')
    close(); });
  document.addEventListener('visibilitychange', sync);
  still.addEventListener('change', sync);
  new MutationObserver(sync).observe(stage.closest('.studio-hero'), { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('pagehide', () => cancelAnimationFrame(frame));
  window.addEventListener('pageshow', sync);
})();
