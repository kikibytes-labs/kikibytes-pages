// The idle heart and the game share a projector, drawing coordinates and Kiki’s paw.
function setupSparkShot({
  scene, hero, heart, ctx, blocks, cube, gradient, color, projection, pressButton,
  stopPulse, rememberFrame, collection, rareDrawing, playReveal, brush
}) {
  const panel = hero.querySelector('.spark-panel');
  if (!panel) return;
  const launch = illustrationTarget(scene, 'spark-shot', 'Follow your heart');
  launch.setAttribute('aria-label', 'Follow your heart. Play From Lolo, With Love');
  const exit = hero.querySelector('.spark-exit');
  const music = window.playSiteSound?.gameMusic?.(scene,
    document.getElementById('spark-music'), hero.querySelector('.spark-mute'));
  const retry = scene.querySelector('.spark-retry');
  const reaction = scene.querySelector('.spark-reaction');
  const title = panel.querySelector('h2');
  const label = panel.querySelector('.spark-level');
  const shade = panel.querySelector('.spark-color');
  const hint = panel.querySelector('#spark-instructions');
  const count = panel.querySelector('.spark-count');
  const feedback = panel.querySelector('.spark-feedback');
  const pips = panel.querySelector('.spark-pips');
  const fire = document.createElement('button');
  fire.type = 'button';
  fire.className = 'spark-fire';
  fire.setAttribute('aria-label', 'Press Kiki’s red button');
  fire.setAttribute('aria-describedby', hint.id);
  scene.append(fire);
  const lolo = new Image();
  lolo.src = document.querySelector('.assistant .monitor img').src;
  const shelf = hero.querySelector('.spark-collection');
  const view = panel.querySelector('.spark-view');
  const originalBlocks = blocks;
  let prize;
  const layouts = [
    [[2,2],[4,1],[1,3],[5,2],[3,4]],
    [[3,3],[1,2],[5,1],[2,1],[4,3]],
    [[4,2],[1,1],[5,3],[2,3],[3,1]],
    [[2,4],[5,1],[3,2],[1,2],[4,3]],
    [[4,1],[2,3],[5,2],[1,1],[3,4]]
  ];
  const left = 457, right = 761, rail = 704;
  const loloScale = 1.30;
  const boardScaleY = .90;
  let entrance;
  const buildTime = 430;
  const flightTime = 360;
  const drainTime = 1250;
  const capacity = 4;
  const power = panel.querySelector('.spark-power');
  const charge = power.querySelector('.spark-charge');
  const battery = power.querySelector('.spark-battery');
  const cells = Array.from({ length: capacity }, () => battery.appendChild(document.createElement('i')));
  let energy;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => 1 - (1 - clamp(x)) ** 3;
  const cx = block => block.shape[0] + 25;
  const cy = block => block.shape[1] + block.shape[3] / 2;
  const board = document.createElement('canvas');
  board.width = heart.width;
  board.height = heart.height;
  const saved = board.getContext('2d');
  // Leave a gap between the lowest cube and the floating spark.
  blocks = blocks.map(b => {
    const [x, y, w, h, d, lift] = b.shape;
    return { ...b, shape: [x, 311 + (y - 322) * boardScaleY, w, h * boardScaleY, d, lift] };
  });
  const still = reducedMotionQuery;
  const tones = new Set();
  let stage, layout, round, hits, shots, streak, frame;
  let x, direction, gate, aligned, lastReady, flight, impact, lastTime, elapsed, wonAt;
  let running = false;
  let advanceTimer;
  let hover = 0;
  let bombs, danger;

  function syncMusic(lastNote) {
    if (running) music?.setVolume(shelf.open ? 0 : impact?.lost ? .04 : .16, lastNote);
  }

  function note(hz, duration = .2, delay = 0, end = hz) {
    const audio = window.playSiteSound?.unlock?.();
    if (!audio || document.hidden) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + delay;
    oscillator.frequency.setValueAtTime(hz, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.042, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    tones.add(oscillator);
    oscillator.onended = () => tones.delete(oscillator);
    oscillator.start(start);
    oscillator.stop(start + duration);
    return oscillator;
  }

  function stopNotes() {
    window.playSiteSound?.stop('spark-blast');
    window.playSiteSound?.stop('heart');
    for (const oscillator of tones) oscillator.stop();
    tones.clear();
  }

  function instructions() {
    if (still.matches) return 'Tap the red button to move Lolo. Tap on green to fire.';
    return 'Press the red button when Lolo’s spark turns green.';
  }

  function placeBombs() {
    danger = null;
    bombs = [];
    if (!round) return;
    // Start beside the target. At the edges, both lanes fit on the inside.
    const col = layout[hits].col;
    const side = col === 3 ? (Math.random() < .5 ? -1 : 1) : Math.sign(3 - col);
    const lanes = [side];
    if (round >= 3) lanes.push(col === 3 ? -side : 2 * side);
    for (const lane of lanes) {
      const row = 1 + Math.floor(Math.random() * 3);
      const block = blocks.find(b => b.col === col + lane && b.row === row);
      bombs.push({ block, lane, span: stage.bombWidth });
    }
  }

  function progress(message) {
    count.textContent = hits + '/' + layout.length;
    count.setAttribute('aria-label', hits + ' of ' + layout.length + ' sections built');
    Array.from(pips.children).forEach((pip, i) => pip.classList.toggle('lit', i < hits));
    power.hidden = still.matches;
    power.dataset.bars = energy;
    cells.forEach((cell, i) => cell.classList.toggle('charged', i < energy));
    charge.textContent = energy + '/' + capacity;
    feedback.textContent = message;
  }

  function startLevel(index, focusButton = true) {
    cancelAnimationFrame(frame);
    stopNotes();
    stopPulse();
    prize = null;
    round = index;
    stage = collection.stageFor(index + 1);
    blocks.forEach((b, i) => { b.warmth = collection.warmth(stage.palette, originalBlocks[i]); });
    const options = layouts.filter(pattern => pattern[0][0] !== layout?.[0].col);
    const pattern = options[Math.floor(Math.random() * options.length)];
    // Beyond the tutorial, vary both the route and the height of each shot.
    const route = index < layouts.length ? pattern : shuffledRound(pattern).map(([col]) => {
      const rows = col === 3 ? [1, 2, 3, 4] : [0, 1, 2, 3];
      return [col, rows[Math.floor(Math.random() * rows.length)]];
    });
    layout = route.map(([col, row]) => blocks.find(b => b.col === col && b.row === row));
    // Keep each shot distinct. Split larger clusters as the number of stars
    // grows, keeping at least one cube between consecutive aiming positions.
    while (layout.length < stage.sections) {
      const choices = blocks.filter(b => b.col >= 1 && b.col <= 5 && !layout.includes(b));
      const separation = b => Math.abs(b.col - layout.at(-1).col);
      const spaced = choices.filter(b => separation(b) >= 2);
      const pool = spaced.length ? spaced : choices.filter(separation);
      const nearest = b => Math.min(...layout.map(other => Math.hypot(b.col - other.col, b.row - other.row)));
      layout.push(shuffledRound(pool).sort((a, b) => nearest(b) - nearest(a))[0]);
    }
    pips.replaceChildren(...layout.map(() => document.createElement('i')));
    // Assign each star its own cube first, then grow nearby groups evenly.
    const groups = layout.map((target, section) => ({ target, section, size: 1 }));
    for (const b of blocks) {
      b.section = layout.indexOf(b);
      b.distance = 0;
    }
    for (const b of blocks) {
      if (b.section >= 0) continue;
      const distance = g => Math.hypot(b.row - g.target.row, b.col - g.target.col);
      const cost = g => distance(g) + (g.size - 1) * .6;
      const best = groups.reduce((a, g) => cost(g) < cost(a) ? g : a);
      best.size++;
      b.section = best.section;
      b.distance = distance(best);
    }
    hits = shots = elapsed = 0;
    energy = capacity;
    placeBombs();
    x = left;
    direction = 1;
    aligned = false;
    lastReady = -Infinity;
    flight = impact = wonAt = null;
    lastTime = performance.now();
    panel.hidden = exit.hidden = fire.hidden = false;
    reaction.hidden = retry.hidden = true;
    label.textContent = 'Level ' + (index + 1);
    shade.textContent = stage.palette[0] + (stage.palette[4] ? ' · Rare' : '');
    hint.textContent = instructions();
    fire.classList.remove('aligned', 'danger');
    progress(still.matches ? 'Light up every heart section.' : '');
    drawBoard();
    if (focusButton && (hero.contains(document.activeElement) || document.activeElement === document.body)) {
      fire.focus({ preventScroll: true });
    }
    note(392);
    syncMusic(note(588, .21, .1));
    animate(lastTime);
  }

  function open(event) {
    globalThis.reportLabEvent?.('open:heart');
    heart.getAnimations().forEach(animation => animation.cancel());
    board.getAnimations().forEach(animation => animation.cancel());
    board.remove();
    running = true;
    collection.restore();
    streak = 0;
    if (!still.matches) entrance = { image: rememberFrame(), start: performance.now() };
    hero.classList.add('spark-open');
    hero.setAttribute('aria-labelledby', title.id);
    startLevel(collection.cleared, !event?.detail);
    if (hero.getBoundingClientRect().top < (document.querySelector('.site-header')?.offsetHeight ?? 0)) {
      hero.scrollIntoView({ block: 'start', behavior: still.matches ? 'instant' : 'smooth' });
    }
  }

  function close(restoreFocus = true) {
    if (!running) return;
    running = false;
    music?.stop();
    entrance = null;
    clearTimeout(advanceTimer);
    cancelAnimationFrame(frame);
    stopPulse();
    stopNotes();
    // Reuse the board as a short dissolve over the restored idle projection.
    if (restoreFocus && !still.matches) {
      saved.clearRect(0, 0, board.width, board.height);
      saved.drawImage(heart, 0, 0);
      board.className = 'spark-outgoing';
      board.setAttribute('aria-hidden', 'true');
      heart.after(board);
      const fade = { duration: 320, easing: 'ease-in-out' };
      heart.animate([{ opacity: 0 }, { opacity: .93 }], fade);
      board.animate([{ opacity: 1 }, { opacity: 0 }], fade).onfinish = () => board.remove();
    }
    panel.hidden = exit.hidden = reaction.hidden = retry.hidden = true;
    hero.classList.remove('spark-open');
    hero.setAttribute('aria-labelledby', 'hero-title');
    shelf.close();
    if (restoreFocus) launch.focus({ preventScroll: true });
  }

  function finish(t) {
    wonAt = t;
    const [name, , , , milestone] = stage.palette;
    collection.record(stage.palette, round + 1);
    globalThis.reportLabEvent?.('heart:level', round + 1);
    fire.hidden = true;
    label.textContent = 'Level ' + (round + 1) + ' ✓';
    hint.textContent = milestone ? 'Rare heart unlocked! ' + name + ' is in your collection.'
      : (shots === layout.length ? 'Every shot landed! A perfect ' + name + ' heart.' : name + ' built in ' + shots + ' shots.');
    progress('');
    if (milestone) {
      prize = rareDrawing(stage.palette);
      playReveal(stage.palette);
    } else {
      [523, 659, 784, 1047].forEach((hz, i) => note(hz, .32, i * .115));
    }
    advanceTimer = setTimeout(advanceLevel, celebrationTime());
  }

  // Allow the full reveal to play, including when reduced motion renders a
  // single still frame. Resume a pending level only after the gallery closes.
  function celebrationTime() {
    if (!prize) return 2100;
    return stage.palette[0] === 'Supernova' ? 5500 : 3400;
  }

  function advanceLevel() {
    if (!running || wonAt == null || shelf.open || document.hidden || hero.classList.contains('at-rest')) return;
    startLevel(round + 1);
  }

  // The gallery borrows the game's frame loop while the board is paused.
  // Stagger thumbnail updates and share a single small rare-effects layer.
  const previews = new Map();
  let visiblePreviews, previewStart, lastBatch, batch;
  function animateCollection(now) {
    if (!shelf.open || document.hidden || !previews.size) return;
    if (still.matches) {
      for (const preview of previews.values()) preview.draw(0, true);
      return;
    }
    // Keep expensive effects on different frames even after a long frame.
    if (now - lastBatch >= 15) {
      for (const preview of previews.values()) {
        if (preview.visible && preview.batch === batch) preview.draw(now - previewStart);
      }
      batch = (batch + 1) % 3;
      lastBatch = now;
    }
    frame = requestAnimationFrame(animateCollection);
  }

  function previewHeart(canvas, palette, scratch) {
    const [name, , , , milestone] = palette;
    const found = collection.found.has(name);
    const pen = canvas.getContext('2d');
    pen.setTransform(.4, 0, 0, .4, -152, -113);
    const { cube, drift } = brush(pen);
    if (!found) {
      for (const b of originalBlocks) cube(...b.shape, 214, -.8, 0);
      return;
    }
    const index = previews.size;
    const rare = milestone && rareHeartRenderer(scratch, palette, originalBlocks, brush, { thumbnail: true });
    let resting = false;
    function draw(elapsed, quiet) {
      // Start with the heart already assembled, including its orbit or aura.
      if (rare) {
        pen.clearRect(380, 282, 451, 381);
        pen.drawImage(rare(1.51 + elapsed / 1000, quiet), 347, 219, 515, 533);
        return;
      }
      const time = quiet ? 0 : (elapsed + 740 + index * 1110) % 7400;
      const idle = time < 425 || time > 4010;
      if (idle && resting) return;
      resting = idle;
      pen.clearRect(380, 282, 451, 381);
      for (const b of originalBlocks) {
        const hue = collection.hue(palette, b);
        const warmth = collection.warmth(palette, b);
        if (idle) cube(...b.shape, hue, warmth, 0);
        else drift(b, time, hue, .85, warmth);
      }
    }
    draw(0, still.matches);
    previews.set(canvas, { draw, batch: index % 3, visible: !visiblePreviews });
    visiblePreviews?.observe(canvas);
  }

  function openCollection() {
    collection.restore();
    shelf.querySelector('.collection-tally strong').textContent = collection.found.size + '/' + collection.all.length;
    const grid = shelf.querySelector('ul');
    if ('IntersectionObserver' in window) {
      visiblePreviews = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const preview = previews.get(entry.target);
          if (preview) preview.visible = entry.isIntersecting;
        }
      }, { root: shelf });
    }
    const scratch = document.createElement('canvas');
    scratch.width = 258;
    scratch.height = 267;
    for (const [index, palette] of collection.all.entries()) {
      const [name, , , , milestone] = palette;
      const found = collection.found.has(name);
      const entry = document.createElement('li');
      const canvas = document.createElement('canvas');
      canvas.width = 180;
      canvas.height = 152;
      canvas.setAttribute('aria-hidden', 'true');
      previewHeart(canvas, palette, scratch);
      entry.classList.toggle('unfound', !found);
      entry.classList.toggle('rare', !!milestone);
      entry.append(canvas, found ? name : 'Level ' + (milestone || index + 1));
      grid.append(entry);
    }
    shelf.showModal();
    batch = 0;
    previewStart = lastBatch = performance.now();
    resume();
  }

  view.addEventListener('click', openCollection);
  shelf.addEventListener('close', () => {
    visiblePreviews?.disconnect();
    previews.clear();
    shelf.querySelector('ul').replaceChildren();
    resume();
  });
  shelf.addEventListener('click', event => {
    if (event.target === shelf) {
      const box = shelf.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) shelf.close();
    }
  });

  function focusRetry() {
    if (hero.contains(document.activeElement) || document.activeElement === document.body) {
      retry.focus({ preventScroll: true });
    }
  }

  function launchSpark() {
    if (!running || wonAt != null || flight || impact?.building || impact?.lost) return;
    const t = performance.now();
    entrance = null;
    fire.classList.remove('inviting');
    stopPulse();
    if (!still.matches) pressButton(0, 85);
    note(240, .12, 0, 135);
    if (still.matches && !aligned) {
      const distance = gate - x;
      direction = Math.sign(distance);
      x += direction * Math.min(55, Math.abs(distance));
      render(t);
      progress(aligned ? 'Ready! Tap to fire.' : 'One step closer');
      return;
    }
    const target = danger?.block || layout[hits];
    const success = !danger && (aligned || t - lastReady <= 60);
    lastReady = -Infinity;
    flight = { t, success, bomb: !!danger, x: success || danger ? cx(target) : x,
      y: success || danger ? cy(target) : Math.max(cy(target), 458) };
    shots++;
    note(420, .22, .05, 1020);
    if (still.matches) {
      land(t);
      render(t);
    } else {
      projection.querySelector('.cable').animate([
        { strokeDashoffset: 28, opacity: 0 },
        { strokeDashoffset: -25, opacity: .93, offset: .35 },
        { strokeDashoffset: -103, opacity: 0 }
      ], { duration: 255, delay: 45 });
    }
  }

  function land(t) {
    const { success, x: fx, y, bomb } = flight;
    impact = { t, success, x: fx, y, building: success, bomb };
    flight = null;
    if (!success) energy = Math.max(0, energy - (bomb ? 2 : 1));
    if (bomb) window.playSiteSound?.('boom', energy ? .64 : 1.12, 0, 'spark-blast');
    if (bomb || !energy) {
      reaction.textContent = bomb ? 'Ouch!' : 'Out of power!';
      reaction.classList.toggle('ouch', bomb);
      reaction.hidden = false;
    }
    if (!energy) {
      impact.lost = true;
      syncMusic();
      streak = 0;
      danger = null;
      fire.classList.remove('danger', 'aligned');
      fire.hidden = true;
      progress(bomb ? 'Ouch! Bomb hit. Out of power!' : 'Out of power!');
      note(294, .28, .21, 147);
      note(165, .4, .44, 82);
      return;
    }
    if (success) {
      hits++;
      streak++;
      aligned = false;
      fire.classList.remove('aligned');
      if (!still.matches || hits < layout.length) {
        note(523 + hits * 455 / layout.length, .25);
        note(784 + hits * 455 / layout.length, .24, .07);
      }
      progress(streak > 1 ? streak + ' in a row!' : 'Direct hit!');
    } else {
      streak = 0;
      direction = gate > x ? 1 : -1;
      note(320, .22, 0, 196);
      progress((bomb ? 'Ouch! Two bars lost. ' : '') + (energy === 1 ? 'One bar left! Wait for green.' : ''));
    }
  }

  function settle(t) {
    if (!impact?.building || (!still.matches && t - impact.t < buildTime)) return;
    impact.building = false;
    if (hits === layout.length) return finish(t);
    placeBombs();
    drawBoard();
    direction = cx(layout[hits]) > x ? 1 : -1;
  }

  function aim() {
    const offset = still.matches ? 0 : stage.drift * Math.sin(elapsed * .0024 + hits * 1.5);
    gate = Math.min(right - 24, Math.max(left + 24, cx(layout[hits]) + offset));
    aligned = Math.abs(x - gate) <= stage.width;
    for (const bomb of bombs) {
      const gap = stage.width + bomb.span + 9;
      bomb.center = gate + bomb.lane * gap;
    }
    danger = still.matches ? null : bombs.find(b => Math.abs(x - b.center) <= b.span);
    fire.classList.toggle('inviting', !danger && !flight);
    fire.classList.toggle('danger', !!danger);
    fire.classList.toggle('aligned', aligned);
  }

  function animate(t) {
    const dt = Math.max(0, Math.min(45, t - lastTime));
    lastTime = t;
    if (flight && (still.matches || t - flight.t >= flightTime)) land(t);
    if (!still.matches && !wonAt && !flight && !impact?.building && !impact?.lost) {
      elapsed += dt;
      aim();
      if (elapsed > 440 && (!impact || t - impact.t > 220)) {
        const slow = 1 - stage.assist * ease((74 - Math.abs(gate - x)) / 42);
        const turn = .48 + .52 * clamp(Math.min(x - left, right - x) / 35);
        x += direction * dt * (stage.speed + hits * .048 / (layout.length - 1)) * slow * turn;
        if (x >= right || x <= left) {
          x = Math.max(left, Math.min(right, x));
          direction *= -1;
        }
      }
    }
    render(t);
    const finished = impact?.lost ? t - impact.t >= drainTime : wonAt != null && t - wonAt >= celebrationTime();
    if (!still.matches && !finished) frame = requestAnimationFrame(animate);
  }

  function drawTargets(t) {
    ctx.drawImage(board, 384, 288 + hover, 448, 464);
    if (!still.matches) for (const b of bombs) drawTile(b.block, true, danger === b, t);
    drawTile(layout[hits], false, flight ? flight.success : aligned, t);
  }

  // Morph the live projection onto the shorter game grid in place.
  function enterLab(t) {
    const age = t - entrance.start;
    if (still.matches || age >= 520) {
      entrance = null;
      return false;
    }
    const reveal = .5 - .5 * Math.cos(Math.PI * clamp(age / 420));
    ctx.save();
    ctx.globalAlpha = 1 - reveal;
    const squeeze = (1 - boardScaleY) * reveal;
    ctx.drawImage(entrance.image, 384, 288 + (hover - 11) * reveal + 34 * squeeze, 448, 464 * (1 - squeeze));
    ctx.globalAlpha = reveal;
    drawTargets(t);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = ease((age - 180) / 340);
    drawLolo(x, t, aligned);
    ctx.restore();
    return true;
  }

  function render(t) {
    if (!reaction.hidden && !impact?.lost && (!impact?.bomb || t - impact.t >= 680)) {
      reaction.hidden = true;
    }
    settle(t);
    ctx.clearRect(384, 288, 448, 464);
    const ending = impact?.lost ? impact.t : wonAt;
    const motion = ending == null ? 1 : 1 - ease((t - ending) / 500);
    hover = still.matches ? 0 : 4.5 * Math.sin(t * .00165) * motion;
    if (entrance && enterLab(t)) return;
    if (wonAt != null) return victory(t);
    if (impact?.lost) return powerDown(t);
    if (impact?.building) {
      ctx.save();
      ctx.translate(0, hover);
      drawBoard(t - impact.t);
      ctx.restore();
      drawLolo(x, t, true);
      burstAt(t);
      return;
    }
    aim();
    if (aligned && !flight) lastReady = t;
    drawTargets(t);
    drawLolo(x, t, flight ? flight.success : aligned);
    if (flight) twinkleShot(t);
    if (impact?.bomb && t - impact.t < 600) bombBlast((t - impact.t) * 1.6);
    else burstAt(t);
  }

  function pathLine(x, y, tx, ty, stroke, width) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function aura(x, y, r, c) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, c);
    light.addColorStop(1, 'transparent');
    ctx.fillStyle = light;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function star(x, y, size, fill, edge, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, -1.13);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(.19, -.22, 1.13, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = .14;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function socket(b) {
    const [x, y, w, h, d, l] = b.shape;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - d, y - l);
    ctx.lineTo(x + w - d, y - l);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x - d, y + h - l);
    ctx.lineTo(x - d, y - l);
    const tint = hue(b);
    ctx.strokeStyle = color(tint, 77);
    ctx.lineWidth = 1.6;
    ctx.fillStyle = color(tint, 33);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gradient(x, y, w, h, ['#0a1e46', '#123364', color(tint, 34)]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color(tint, 76);
    ctx.strokeRect(x, y, w, h);
    pathLine(x, y + h - l, x + w - d, y + h - l, '#2a659c', 1.6);
    pathLine(x + w - d, y + h - l, x + w - d, y, '#2a659c', 1.6);
    pathLine(x + w - d, y + h - l, x + w, y + h, '#2a659c', 1.6);
    ctx.restore();
  }

  // Use the actual socket height. The lower rows of the heart are shallower.
  function drawTile(block, bomb, lit, t) {
    const [, , width, height] = block.shape;
    const w = width - 3, h = height - 3;
    const pulse = still.matches ? .5 : .5 + .5 * Math.sin(t * .006);
    ctx.save();
    ctx.translate(cx(block), cy(block) + hover);
    ctx.lineJoin = ctx.lineCap = 'round';
    const rim = bomb ? '#ff5265' : '#55ffac';
    if (lit) {
      aura(0, 0, 54, rim + 'cf');
      ctx.scale(1.06, 1.06);
    }
    // A polished lip around the inset glass keeps neighboring tiles separate.
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 7);
    else ctx.rect(-w / 2, -h / 2, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#081634';
    ctx.stroke();
    ctx.fillStyle = gradient(0, -h / 2, 0, h, bomb
      ? ['#ffad99', '#ff4456', '#9a123a'] : ['#edfff6', '#43ffad', '#087957']);
    ctx.fill();
    ctx.scale((w - 6) / w, (h - 7) / h);
    ctx.translate(0, -1);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 5);
    else ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = gradient(-12, -h / 2, 17, h, bomb
      ? [lit ? '#ff9068' : '#ff6573', '#dc1739', '#970e37']
      : lit ? ['#aaffdc', '#16fca4', '#06a66a'] : ['#20cf84', '#008960', '#024a41']);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = lit ? '#fff7cb' : rim;
    ctx.stroke();
    ctx.scale(Math.min(1, h / 46), Math.min(1, h / 46));
    if (bomb) {
      ctx.scale(1.09, 1.09);
      bombIcon(lit, pulse);
    } else {
      // A faceted green socket with a bright star at its center.
      ctx.fillStyle = '#ccfffa65';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, -h / 2 + 2);
      ctx.lineTo(w / 2 - 3, -h / 2 + 2);
      ctx.lineTo(w / 2 - 10, -h / 2 + 9);
      ctx.lineTo(-w / 2 + 9, -h / 2 + 9);
      ctx.fill();
      const size = lit ? 18 : 13 + pulse * 1.5;
      star(0, 2, size + 1, '#022f2b', '#044a3e');
      star(0, 0, size, lit ? '#ffffff' : '#caffdb', '#effffc');
      star(0, 0, size * .57, '#ffffff', '#fffbe9');
    }
    ctx.restore();
  }

  function bombIcon(lit, pulse) {
    ctx.beginPath();
    ctx.moveTo(1, -9);
    ctx.quadraticCurveTo(2, -21, 12, -15);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff2b1';
    ctx.stroke();
    ctx.fillStyle = '#300c34';
    ctx.fillRect(-5, -14, 12, 7);
    ctx.beginPath();
    ctx.arc(-1, 4, 15.5, 0, Math.PI * 2);
    const shell = ctx.createRadialGradient(-7, -4, 1, -1, 4, 16);
    shell.addColorStop(0, '#59517d');
    shell.addColorStop(.6, '#201a3b');
    shell.addColorStop(1, '#100d25');
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = lit ? '#ffdaac' : '#fd7467';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-1, 4, 12, 3.6, 4.3);
    ctx.strokeStyle = '#c4c5ea';
    ctx.stroke();
    for (const sign of [-1, 1]) pathLine(-6, 4 + sign * 5, 4, 4 - sign * 5, '#fff9ed', 3.6);
    pathLine(-9, -5, -5, -8, '#f0deff', 2);
    aura(13, -15, lit ? 17 : 10, '#ffad24');
    star(13, -15, (lit ? 7 : 4) + pulse * 2, '#fffacf', '#ffae41', pulse);
    ctx.beginPath();
    ctx.arc(13, -15, (lit ? 4 : 2.6) + pulse, 0, Math.PI * 2);
    ctx.fillStyle = '#fff4bb';
    ctx.fill();
  }

  function bombBlast(age) {
    const { x, y } = impact;
    const u = age / 960;
    // The blast starts at the fuse, then follows the heart's glass edges.
    ctx.save();
    ctx.translate(x, y);
    const flash = clamp(age / 480);
    ctx.globalAlpha = (1 - flash) ** 1.4;
    aura(0, 0, 175, '#ff5924');
    star(0, 0, 72 * (1 - flash), '#fff5ae', '#ff842d', .18 + flash);
    for (let i = 0; i < 32; i++) {
      const angle = i * 2.4;
      const travel = 88 + (i * 31 % 127);
      const dx = Math.cos(angle) * travel;
      const dy = Math.sin(angle) * travel * .83;
      const v = clamp(u * (1 + (i % 5) * .1));
      const px = dx * ease(v), py = dy * ease(v) + 116 * v * v;
      const edge = Math.min(x + px - 384, 832 - x - px, y + py - 288, 752 - y - py);
      ctx.globalAlpha = clamp(edge / 25) * (1 - v * v);
      if (!ctx.globalAlpha) continue;
      const tint = ['#ff9540', '#ff4968', '#ffcf4e'][i % 3];
      const tail = ease(Math.max(0, v - .13));
      pathLine(dx * tail, dy * tail + 116 * v * v, px, py, tint, 3 * (1 - v));
      star(px, py, (1 - v) * (i % 3 ? 7 : 13), '#fff5bd', tint, angle + v * 4);
    }
    ctx.restore();
  }

  function powerDown(t) {
    const age = still.matches ? drainTime : t - impact.t;
    if (age >= drainTime && retry.hidden) {
      hint.textContent = 'Wait for Lolo’s spark to turn green before firing.';
      retry.hidden = false;
      focusRetry();
    }
    ctx.save();
    ctx.translate(0, hover);
    const wave = clamp(age / 520);
    const glow = impact.bomb ? '#ff802f' : '#93faff';
    for (const b of blocks) {
      const px = cx(b), py = cy(b);
      const distance = Math.hypot(px - impact.x, py - impact.y);
      const u = clamp((age - distance * .85) / 355);
      ctx.save();
      if (impact.bomb && u < 1 && u > 0) {
        const kick = Math.sin(Math.PI * u) * 19 / Math.max(45, distance);
        ctx.translate((px - impact.x) * kick, (py - impact.y) * kick);
      }
      ctx.globalAlpha = 1 - .62 * u;
      if (b.section < hits && u < 1) cube(...b.shape, hue(b), b.warmth, 0);
      else socket(b);
      ctx.restore();
      if (u > 0 && u < 1) {
        ctx.save();
        ctx.globalAlpha = Math.sin(Math.PI * u);
        aura(px, py, 44, glow);
        ctx.restore();
      }
    }
    // Collect the last flecks of light in the projector.
    for (let i = 0; i < blocks.length; i += 2) {
      const b = blocks[i];
      const u = clamp((age - 95 - i * 13) / 790);
      if (!u || u === 1) continue;
      const px = cx(b) + (598 - cx(b)) * u * u + 15 * Math.sin(u * 6 + i);
      const py = cy(b) + (731 - cy(b)) * u * u;
      star(px, py, Math.sin(Math.PI * u) * 6, '#fffde5', glow, u * 2);
    }
    if (impact.bomb && age < 960) bombBlast(age);
    else if (wave < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - wave;
      aura(impact.x, impact.y, 103, glow);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, 122 * ease(wave), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    drawLolo(x, t, false);
  }

  function spark(x, y, on, size = 17) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    aura(x, y, size * 2.35, on ? '#00ff9bd9' : '#32ddff88');
    ctx.restore();
    star(x, y, on ? size * 1.14 : size, on ? '#42ffa5' : '#a9ffff', on ? '#049c63' : '#268afa');
    star(x, y, size * .62, '#fffcec', on ? '#d7ffeb' : '#ffffff');
  }

  function burstAt(t) {
    if (!impact || still.matches) return;
    const u = clamp((t - impact.t) / 480);
    if (u >= 1) return;
    const { x, y, success } = impact;
    ctx.save();
    ctx.translate(0, hover);
    ctx.globalAlpha = (1 - u) ** 1.3;
    if (success) {
      ctx.globalCompositeOperation = 'lighter';
      aura(x, y, 92, '#39ff9ee0');
    }
    for (let i = 0; i < (success ? 10 : 5); i++) {
      const theta = i * 2.4;
      const d = (success ? 62 : 30) * (1 + (i % 3) * .26) * ease(u);
      star(x + d * Math.cos(theta), y + d * Math.sin(theta) + 24 * u * u,
        4 + 3 * (i % 2), success ? '#d4ffe9' : '#9bfffc', success ? '#39ffa6' : '#459bfa', theta);
    }
    ctx.restore();
  }

  function hue(b) {
    return collection.hue(stage.palette, b);
  }

  // Cache the assembled glass between shots. Each new section grows
  // outwards from its star, in the same painting order as the main heart.
  function drawBoard(age = null) {
    if (age == null) ctx.clearRect(384, 288, 448, 464);
    for (const b of blocks) {
      const forming = age != null && b.section === hits - 1;
      const u = forming ? clamp((age - b.distance * 68) / 245) : 1;
      if (b.section >= hits || u < 1) socket(b);
      if (b.section >= hits || !u) continue;
      const flash = Math.sin(Math.PI * u);
      const scale = ease(u) + flash * .1;
      ctx.save();
      ctx.translate(cx(b), cy(b));
      ctx.scale(scale, scale);
      ctx.translate(-cx(b), -cy(b));
      cube(...b.shape, hue(b), b.warmth, flash * .85);
      ctx.restore();
    }
    if (age != null) return;
    saved.clearRect(0, 0, board.width, board.height);
    saved.drawImage(heart, 0, 0);
  }

  // The same curve drives Lolo, her rail and the spark. Timing
  // stays horizontal so a change in height never costs the player a hit.
  function pathRise(px) {
    if (round < 2 || still.matches) return 0;
    const phase = (px - left) / (right - left) * Math.PI;
    const route = (round - 2) % 4;
    if (!route) return 14 * Math.sin(phase) ** 2;
    if (route === 1) return 8 * (1 + Math.sin(phase * 2));
    if (route === 3) return 8 * (1 - Math.sin(phase * 3));
    return 16 * Math.sin(phase * 2) ** 2;
  }

  const sparkHeight = rise => 626 - rise * .45;

  function drawRail() {
    ctx.save();
    ctx.strokeStyle = gradient(left, rail, right - left, 0, ['#53e5ff45', '#95ffffab', '#53e5ff45']);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let px = 410; px <= 800; px += 5) ctx.lineTo(px, rail - pathRise(px));
    ctx.stroke();
    ctx.fillStyle = '#abffff';
    for (const end of [410, 800]) ctx.fillRect(end - 3, rail - pathRise(end) - 3, 6, 6);
    ctx.restore();
  }

  // Light only the monitor casing. Cache the two finishes at game resolution
  // so the glints and the cable follow Lolo without a per-frame filter.
  const shells = [];
  function casing(lit) {
    const key = Number(lit);
    if (shells[key]) return shells[key];
    const shell = document.createElement('canvas');
    shell.width = 240;
    shell.height = 192;
    const brush = shell.getContext('2d');
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(lolo, 0, 0, shell.width, shell.height);
    brush.globalCompositeOperation = 'source-atop';
    const bounce = brush.createLinearGradient(0, 0, 0, shell.height);
    bounce.addColorStop(0, lit ? '#36ffad7a' : '#82e2ff26');
    bounce.addColorStop(.37, '#1326501e');
    bounce.addColorStop(.72, '#09173940');
    bounce.addColorStop(1, '#48eaff80');
    brush.fillStyle = bounce;
    brush.fillRect(0, 0, shell.width, shell.height);
    const rim = brush.createLinearGradient(20, 0, 221, 0);
    rim.addColorStop(0, '#67c7ff44');
    rim.addColorStop(.23, '#19245500');
    rim.addColorStop(.76, '#32204600');
    rim.addColorStop(1, '#ff963e62');
    brush.fillStyle = rim;
    brush.fillRect(0, 0, shell.width, shell.height);
    shells[key] = shell;
    return shell;
  }

  function drawLolo(x, t, on) {
    const age = impact ? t - impact.t : Infinity;
    const reacting = !still.matches && age < 510;
    const happy = wonAt != null || (reacting && impact.success);
    const bounce = reacting ? Math.sin(Math.PI * age / 510) : 0;
    const bob = still.matches ? 0 : Math.sin(t * .006) * 1.4;
    const recoil = flight ? Math.sin(Math.PI * clamp((t - flight.t) / flightTime)) * 2.5 : 0;
    drawRail();
    const rise = pathRise(x);
    const y = 641 - rise + bob + recoil - bounce * (happy ? 5 : -2);
    ctx.save();
    ctx.translate(x, y);
    const beam = clamp(1 - Math.abs(x - 598) / 154);
    ctx.save();
    ctx.translate(0, 102);
    ctx.scale(1, .12);
    aura(0, 0, 68, '#020921ed');
    ctx.restore();
    // The ears, eyes and cable stay registered to the original monitor.
    ctx.scale(loloScale, loloScale);
    aura(0, 40, 62, '#051233cf');
    if (lolo.naturalWidth) ctx.drawImage(casing(on), -52, 0, 104, 83.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= .2 + .55 * beam;
    aura((598 - x) * .2, 76, 47, '#25cfff9a');
    aura(0, 18, 36, on ? '#54ffab66' : '#61cfff35');
    ctx.restore();
    if (on) aura(0, 3, 34, '#3affab99');
    expression(t, on, happy, impact?.lost || (reacting && !impact.success));
    ctx.restore();

    if (!flight && !impact?.lost) {
      const track = sparkHeight(rise);
      const pulse = still.matches ? 0 : Math.sin(t * .009);
      if (danger) {
        aura(x, track, 26, '#ff183ec9');
        for (const side of [-1, 1]) {
          pathLine(x - 8, track + side * 8, x + 8, track - side * 8, '#73102a', 8);
          pathLine(x - 8, track + side * 8, x + 8, track - side * 8, '#ff6373', 5);
        }
      } else {
        spark(x, track, on, (on ? 13 : 9) + pulse * 1.25);
      }
    }
  }

  // A loose chain of smaller stars follows the lead spark along its arc.
  function twinkleShot(t) {
    const u = clamp((t - flight.t) / flightTime);
    const tint = flight.bomb ? '#ff6f61' : flight.success ? '#47ffaf' : '#52deff';
    const track = sparkHeight(pathRise(x));
    const curve = Math.min(12, (track - flight.y) * .08) * direction;
    for (let i = 8; i >= 0; i--) {
      const f = u - i * .056;
      if (f < 0) continue;
      const along = f * (1.5 - .5 * f);
      const px = x + (flight.x - x) * along + curve * Math.sin(Math.PI * along);
      const py = track + (flight.y + hover - track) * along;
      if (!i) {
        if (flight.bomb) star(px, py, 14, '#ff5142', '#ffdb70', Math.PI / 4);
        else spark(px, py, flight.success, 14);
        break;
      }
      const fade = (1 - i / 10) * clamp((1 - u) * 7);
      const offset = (i % 2 ? -1 : 1) * (3 + i);
      ctx.save();
      ctx.globalAlpha = fade;
      aura(px, py, 17, tint);
      star(px + offset, py, 3 + fade * 5, '#fffef4', tint, f * 2);
      ctx.restore();
    }
  }

  function expression(t, on, happy, surprised) {
    const blink = !still.matches && t % 4100 < 100;
    const ouch = impact?.bomb && (impact.lost || t - impact.t < 510);
    const drained = impact?.lost && !ouch;
    const ink = ouch ? '#ffab73' : drained ? '#97c6ef' : on || happy ? '#88ffc2' : '#6cfcff';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.shadowColor = on ? '#45ffa052' : '#76ffff52';
    ctx.shadowBlur = 5;
    for (const side of [-1, 1]) {
      const eye = side * 17 + (still.matches || happy ? 0 : direction * 1.8);
      ctx.fillStyle = ctx.strokeStyle = ink;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      if (wonAt != null) {
        const shades = [0, 1, 2, 3, 4, 5].map(row =>
          color(hue({ col: 3 + 2 * side, row }), 66));
        ctx.save();
        ctx.shadowColor = shades[2];
        ctx.fillStyle = gradient(eye, 31, 0, 14, shades);
        ctx.fillRect(eye - 5, 31, 10, 14);
        ctx.fillStyle = '#ffffffde';
        ctx.fillRect(eye - 4, 32, 3, 3);
        ctx.restore();
      } else if (happy && streak > 1) {
        star(eye, 39, 7.5, '#ffdf59', '#fff8cb');
      } else if (happy) {
        ctx.moveTo(eye - 5, 42);
        ctx.lineTo(eye, 36);
        ctx.lineTo(eye + 5, 42);
        ctx.stroke();
      } else if (drained) {
        ctx.fillRect(eye - 6, 41, 12, 3);
      } else if (flight || ouch) {
        ctx.moveTo(eye + side * 5, 36);
        ctx.lineTo(eye - side * 4, 40);
        ctx.lineTo(eye + side * 5, 43);
        ctx.stroke();
      } else if (surprised) {
        ctx.arc(eye, 39, 5, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.rect(eye - 4, blink ? 41 : 33, 8, blink ? 3 : 12);
        ctx.fill();
      }
      ctx.fillStyle = '#ff94b5';
      ctx.fillRect(eye - 4, 47, 8, 3);
    }
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    if (ouch) {
      ctx.moveTo(-8, 47);
      ctx.lineTo(-4, 43);
      ctx.lineTo(0, 47);
      ctx.lineTo(4, 43);
      ctx.lineTo(8, 47);
    } else if (drained) {
      ctx.moveTo(-5, 49);
      ctx.quadraticCurveTo(0, 44, 5, 49);
    } else if (surprised) ctx.arc(0, 47, 3.6, 0, Math.PI * 2);
    else {
      ctx.moveTo(-7, 43);
      ctx.quadraticCurveTo(-4, 51, 0, 44);
      ctx.quadraticCurveTo(4, 51, 7, 43);
    }
    ctx.stroke();
  }

  function victory(t) {
    const dt = still.matches ? 2200 : t - wonAt;
    const beat = Math.sin(Math.PI * clamp((dt - 450) / 670));
    const seconds = Math.max(0, (dt - 120) / 1000);
    const fade = prize ? clamp((seconds - .05) / .48) : 0;
    ctx.save();
    ctx.globalAlpha = 1 - fade;
    if (fade < 1) for (const b of blocks) {
      const distance = Math.hypot(cx(b) - impact.x, cy(b) - impact.y);
      const progress = clamp((dt - distance * 1.45) / 410);
      ctx.save();
      ctx.translate((b.col - 3) * 5 * beat, hover + (b.row - 1) * 5 * beat);
      cube(...b.shape, hue(b), b.warmth, .72 * Math.sin(progress * Math.PI));
      ctx.restore();
    }
    ctx.restore();
    if (prize) {
      ctx.save();
      ctx.translate(0, 311);
      ctx.scale(1, boardScaleY);
      ctx.translate(0, -322);
      ctx.drawImage(prize(seconds, still.matches), 347, 219, 515, 533);
      ctx.restore();
    }
    drawLolo(x + (614 - x) * ease(dt / 570), t, true);
    burstAt(t);
    if (prize || dt >= 2100) return;
    for (let i = 0; i < 15; i++) {
      const u = clamp((dt - i * 19) / 1450);
      const dx = Math.sin(i * 2.4) * (90 + 119 * ease(u));
      const dy = Math.cos(i * 2.4) * (78 + 90 * ease(u)) + 30 * u;
      const size = Math.sin(Math.PI * u) * (6 + i % 4 * 2);
      if (size > .2) star(603 + dx, 456 + dy, size, '#fff9ca', color(30 * i, 74), i);
    }
  }

  launch.addEventListener('click', open);
  openNotebookGame('from-lolo-with-love', open);
  openNotebookGame('heart-attack', open); // Keep links saved before the rename working.
  exit.addEventListener('click', () => close());
  retry.addEventListener('click', event => startLevel(round, !event.detail));
  fire.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) launchSpark();
  });
  fire.addEventListener('click', event => {
    if (!event.detail) launchSpark();
  });
  document.addEventListener('keydown', event => {
    if (!running || shelf.open) return;
    if (event.key === 'Escape') close();
    else if (event.code === 'Space' && (event.target === fire || event.target === document.body)) {
      event.preventDefault();
      if (!event.repeat) launchSpark();
    }
  });
  function resume() {
    cancelAnimationFrame(frame);
    syncMusic();
    if (!running || document.hidden) return;
    if (shelf.open) return animateCollection(performance.now());
    if (hero.classList.contains('at-rest')) return;
    if (wonAt != null && performance.now() - wonAt >= celebrationTime()) {
      clearTimeout(advanceTimer);
      advanceLevel();
      return;
    }
    if (!wonAt && !impact?.lost) hint.textContent = instructions();
    power.hidden = still.matches;
    lastTime = performance.now();
    animate(lastTime);
  }
  new MutationObserver(resume).observe(hero, { attributes: true, attributeFilter: ['class'] });
  still.addEventListener('change', resume);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopNotes();
    resume();
  });
  window.addEventListener('pagehide', () => close(false));
  window.addEventListener('hashchange', () => close(false));
  lolo.addEventListener('load', () => { if (running) render(performance.now()); });
}
