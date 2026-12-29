// Replace the static first frame only after the interactive heart is ready.
(() => {
  const projection = document.querySelector('.home-page .projection');
  if (!projection || !Element.prototype.animate) return;
  const scene = projection.parentElement;
  const collection = createHeartCollection();
  const { colors: palettes, rare } = collection;

  const heart = document.createElement('canvas');
  heart.className = 'crystal-heart';
  heart.width = 896;
  heart.height = 928;
  heart.setAttribute('aria-hidden', 'true');
  const ctx = heart.getContext('2d');
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.translate(-384, -288);

  let current = palettes.find(([name]) => name === 'Amber');
  let remaining = [];
  const blocks = [];
  const rows = [
    ' ## ## ',
    '#######',
    '#######',
    ' ##### ',
    '  ###  ',
    '   #   '
  ];
  // Keep the painting order independent of the order in which pixels light up.
  for (let row = rows.length - 1; row >= 0; row--) {
    const y = 322 + Math.min(row, 3) * 58 + Math.max(row - 3, 0) * 48;
    for (let col = rows[row].length - 1; col >= 0; col--) {
      if (rows[row][col] === ' ') continue;
      const x = 618 + (col - 3.5) * 50;
      blocks.push({ row, col, shape: [x, y, 50.5, row < 3 ? 58.3 : 48.3, 28, row < 3 ? 15 : 11],
        warmth: Math.max(0, 1 - Math.hypot(col - 3, row - 2.72) / 3.6) });
    }
  }
  const sparks = [
    { shape: [590, 694, 22, 24, 10, 6], warmth: .7 },
    { shape: [632, 665, 16, 18, 8, 5], warmth: .45 },
    { shape: [548, 651, 21, 23, 9, 6], warmth: .65 }
  ];
  const pixels = [...blocks, ...sparks];
  // Separate neighboring gradients, including across shuffled rounds.
  const families = [
    ['Aqua', 'Glacier', 'Mint'], ['Ruby', 'Bubblegum'], ['Lime', 'Lemon'],
    ['Amber', 'Sunset'], ['Amethyst', 'Sapphire', 'Nebula', 'Aurora']
  ];
  const family = ([name]) => families.find(group => group.includes(name)) || name;
  const center = blocks.find(b => b.row === 2 && b.col === 3);
  function nextPalette() {
    if (!remaining.length) remaining = shuffledRound(palettes, current);
    const choices = remaining.filter(p => family(p) !== family(current) && p !== center.palette);
    // During a rapid double tap the last color waiting can still be on screen.
    if (!choices.length) return shuffledRound(palettes, current).find(p =>
      family(p) !== family(current) && family(p) !== family(center.palette));
    // Use a majority color family now to avoid a run of it at the end.
    const pick = choices.find(p =>
      remaining.filter(other => family(other) === family(p)).length > remaining.length / 2)
      || choices.find(p => family(p) !== family(center.palette)) || choices[0];
    remaining.splice(remaining.indexOf(pick), 1);
    return pick;
  }

  const color = (hue, light) => 'hsl(' + hue + ' 100% ' + light + '%)';
  function brush(ctx) {
    function gradient(x, y, width, height, stops) {
      const fill = ctx.createLinearGradient(x, y, x + width, y + height);
      stops.forEach((stop, i) => fill.addColorStop(i / (stops.length - 1), stop));
      return fill;
    }
    // Draw the projected top, left and front planes in back-to-front order.
    function cube(x, y, w, h, depth, lift, hue, warmth, glint) {
      const shade = color(hue + 9, 25);
      const rim = color(hue - 6, 77);
      const bright = color(hue, 94);
      const light = 42 + warmth * 22 + glint * 26;
      ctx.save();
      ctx.translate(x, y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      function plane(points, fill, edge) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = edge;
        ctx.stroke();
      }
      plane([[0,0],[-depth,-lift],[-depth,h-lift],[0,h]],
        gradient(-depth, 0, depth, h, [color(hue, 46), shade, color(hue, 45)]), rim);
      plane([[0,0],[-depth,-lift],[w-depth,-lift],[w,0]],
        gradient(-depth, -lift, w, lift, [bright, color(hue, 66), rim]), bright);
      plane([[0,0],[w,0],[w,h],[0,h]],
        gradient(0, 0, w * .35, h, [color(hue, light + 10), color(hue, light - 3), color(hue - 8, light + 5)]), rim);
      // The inset face leaves a rounded bevel along each seam.
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(2.2, 2.2, w - 4.4, h - 4.4, 5);
      else ctx.rect(2.2, 2.2, w - 4.4, h - 4.4);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = gradient(0, 0, w * .35, h, ['#ffffff84', '#ffffff0d', '#22054546']);
      ctx.stroke();
      // Thin polished edges catch light from the lamp and the projector.
      ctx.strokeStyle = bright;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(1, h * .78);
      ctx.lineTo(1, 5);
      ctx.quadraticCurveTo(1, 1, 6, 1);
      ctx.lineTo(w * .91, 1);
      ctx.stroke();
      ctx.fillStyle = gradient(0, 0, w * .8, h * .52, ['#ffffff5c', '#ffffff00']);
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(w * .69, 2);
      ctx.quadraticCurveTo(w * .46, h * .32, 2, h * .75);
      ctx.fill();
      ctx.restore();
    }
    return { cube, gradient, hue: collection.hue, drift: drawDrift.bind(null, ctx, cube) };
  }
  const { cube, gradient, drift } = brush(ctx);

  // A single wave from the projector lifts the cubes, reveals their inside
  // edges and lights them as they settle. Keep the crown and point in frame.
  const smooth = value => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(1, value)));
  function drawDrift(ctx, cube, pixel, time, hue, amount, warmth) {
    const { row, col = 3, shape: [x, y, w, h, depth, lift] } = pixel;
    const spark = row == null;
    const delay = spark ? sparks.indexOf(pixel) * 145 : 425 + (5 - row) * 160 + col * 64;
    const age = time - delay;
    const rise = amount * smooth(age / 970) * smooth((2400 - age) / 1140);
    const shine = amount * smooth(1 - Math.abs(age - 1550) / 550);
    const glass = amount * smooth(1 - Math.abs(age - 920) / 820);
    const size = 1 - rise * (spark ? .06 : .145);
    ctx.save();
    ctx.translate(x + w / 2 + (col - 3) * 6 * rise,
      y + h / 2 + (spark ? -13 : (row - 2.5) * 6 - 3) * rise);
    ctx.scale(size, size);
    ctx.translate(-w / 2, -h / 2);
    ctx.globalAlpha = 1 - glass * .24;
    cube(0, 0, w, h, depth, lift, hue, warmth, shine * .81);
    if (!spark && glass > 0) {
      ctx.globalAlpha = glass * .72;
      ctx.fillStyle = '#172b595c';
      ctx.fillRect(1, 1, w - 2, h - 2);
      ctx.strokeStyle = '#e2fbff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, h - lift);
      ctx.lineTo(w - depth, h - lift);
      ctx.lineTo(w - depth, 0);
      ctx.moveTo(w - depth, h - lift);
      ctx.lineTo(w, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cache just the soft light so no solid copy shows through the moving cubes.
  const halo = document.createElement('canvas');
  halo.width = heart.width;
  halo.height = heart.height;
  const glow = halo.getContext('2d');
  let haloPalette;
  function paint(elapsed = Infinity, driftTime = 0, amount = 1) {
    ctx.clearRect(384, 288, 448, 464);
    for (const pixel of pixels) {
      const { shape, start = 0 } = pixel;
      const age = elapsed - start;
      if (age >= 0) pixel.palette = current;
      const hue = collection.hue(pixel.palette, pixel);
      const warmth = collection.warmth(pixel.palette, pixel);
      const glint = age < 0 ? 0 : Math.max(0, 1 - age / 112) ** 2;
      if (driftTime) drift(pixel, driftTime, hue, amount, warmth);
      else cube(...shape, hue, warmth, glint);
    }
    const core = ctx.createRadialGradient(604, 508, 4, 604, 508, 124);
    core.addColorStop(0, '#ffffffbe');
    core.addColorStop(.43, '#ffffff37');
    core.addColorStop(1, '#ffffff00');
    ctx.fillStyle = core;
    ctx.fillRect(480, 384, 248, 248);
    if (!glow) return;
    if (haloPalette !== blocks[0].palette) {
      haloPalette = blocks[0].palette;
      const [, crown, base] = haloPalette;
      glow.clearRect(0, 0, halo.width, halo.height);
      glow.shadowColor = color((crown + base) * .5, 60);
      glow.shadowBlur = 38;
      glow.shadowOffsetX = halo.width;
      glow.drawImage(heart, -halo.width, 0);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.globalAlpha = .68;
    ctx.drawImage(halo, 384, 288, 448, 464);
    ctx.restore();
  }
  paint();
  scene.querySelector('img.crystal-heart').replaceWith(heart);

  let frame, rest, idleFrame, idleTime = 0;
  const hero = scene.closest('.studio-hero');
  const notice = hero.querySelector('.rare-find');
  const rareName = notice.querySelector('strong');
  const rareCount = notice.querySelector('.rare-count');
  const rareHearts = notice.querySelector('.rare-hearts');
  const slots = rare.map(() => rareHearts.appendChild(document.createElement('i')));
  let noticeTimer, noticeVersion = 0;

  function hideRareProgress() {
    noticeVersion++;
    clearTimeout(noticeTimer);
    notice.classList.remove('revealed');
  }

  // Keep one slot per rare palette, in the same order as the collection.
  async function showRareProgress() {
    collection.restore();
    let count = 0;
    rare.forEach(([name], index) => {
      const slot = slots[index];
      if (collection.found.has(name)) {
        slot.dataset.heart = name;
        count++;
      }
      slot.classList.toggle('current', name === current[0]);
    });
    const progress = count + ' of ' + rare.length + ' rare hearts';
    if (rareName.textContent !== current[0]) rareName.textContent = current[0];
    if (rareCount.textContent !== progress) rareCount.textContent = progress;
    notice.classList.add('revealed');
    // Count reading time only after the entrance, unless another tap interrupted it.
    const version = noticeVersion;
    await Promise.allSettled(notice.getAnimations().map(animation => animation.finished));
    if (version === noticeVersion) noticeTimer = setTimeout(hideRareProgress, 3100);
  }

  function restBeforeDrift(delay = 2700) {
    clearTimeout(rest);
    cancelAnimationFrame(idleFrame);
    idleTime = 0;
    if (reducedMotionQuery.matches || hero.matches('.at-rest, .spark-open')) return;
    rest = setTimeout(() => {
      const start = performance.now();
      function tick(now) {
        const time = now - start;
        if (time >= 4100) {
          paint();
          restBeforeDrift();
          return;
        }
        if (time - idleTime >= 32) {
          idleTime = time;
          paint(Infinity, time);
        }
        idleFrame = requestAnimationFrame(tick);
      }
      idleFrame = requestAnimationFrame(tick);
    }, delay);
  }
  restBeforeDrift(520);
  // Suspend both kinds of idle animation while the game owns the projector.
  function resumeProjection() {
    if (hero.matches('.spark-open, .at-rest') || document.hidden) hideRareProgress();
    if (hero.classList.contains('spark-open')) return;
    stopPulse();
    idleTime = 0;
    if (hero.classList.contains('at-rest') || document.hidden) return;
    if (special) showSpecial(performance.now(), true);
    else {
      paint();
      restBeforeDrift(520);
    }
  }
  new MutationObserver(resumeProjection).observe(hero, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', resumeProjection);

  const sweeps = [
    (x, y) => 5 - y + Math.abs(x - 3) * .32,
    (x, y) => x + y * .55,
    (x, y) => Math.hypot(x - 3, y - 2),
    (x, y) => 6 - x + y * .55,
    (x, y) => y - Math.abs(x - 3) * .4
  ];
  let sweep, remainingSweeps = [];
  function lightPixels(contact, leavingRare) {
    const remainingDrift = idleTime;
    idleTime = 0;
    // The projector sparks lead each sweep, regardless of its direction.
    if (!remainingSweeps.length) remainingSweeps = shuffledRound(sweeps, sweep);
    sweep = remainingSweeps.shift();
    const order = blocks.map(pixel => ({
      pixel, distance: sweep(pixel.col, pixel.row) + Math.random() * .85
    })).sort((a, b) => a.distance - b.distance);
    sparks.forEach((pixel, i) => { pixel.start = i * 40; });
    order.forEach(({pixel}, i) => { pixel.start = 125 + i * 17; });
    const begin = performance.now() + contact + 285;
    const end = order.at(-1).pixel.start + 112;
    function tick(now) {
      const elapsed = now - begin;
      if (leavingRare && elapsed >= 0) {
        // Reveal the new color directly, without flashing the palette
        // that was on the projector before the rare heart appeared.
        for (const pixel of pixels) pixel.palette = current;
        paint(elapsed);
        if (elapsed < 360) {
          ctx.save();
          ctx.globalAlpha = 1 - smooth(elapsed / 360);
          ctx.drawImage(snapshot, 384, 288, 448, 464);
          ctx.restore();
        }
      } else if (elapsed >= 0) paint(elapsed);
      else if (remainingDrift) paint(-Infinity, remainingDrift, smooth(-elapsed / (contact + 285)));
      if (elapsed < end) frame = requestAnimationFrame(tick);
      else restBeforeDrift();
    }
    frame = requestAnimationFrame(tick);
  }
  const press = projection.querySelector('.button-press');
  const paw = press.querySelector('.pressing-paw');
  function pressButton(start, contact) {
    // Flex only the sleeve below the lapel. Paw and cap travel together behind the rim.
    const duration = contact + 330;
    const travel = [
      { offset: 0, y: start, easing: 'cubic-bezier(.35,0,.55,.93)' },
      { offset: contact / duration, y: 24, easing: 'ease-out' },
      { offset: (contact + 52) / duration, y: 26, easing: 'cubic-bezier(.3,0,.18,1)' },
      { offset: 1, y: 0 }
    ];
    press.animate([
      { opacity: start ? 1 : 0 }, { offset: .05, opacity: 1 },
      { offset: .9, opacity: 1 }, { opacity: 0 }
    ], duration);
    press.querySelector('.sleeve').animate(travel.map(({ y, ...frame }) => ({
      ...frame, transform: 'translateY(604px) scaleY(' + (1 + y / 56) + ') translateY(-604px)'
    })), duration);
    paw.animate(travel.map(({ y, ...frame }) => ({
      ...frame, transform: 'translateY(' + y + 'px)'
    })), duration);
    projection.querySelector('.switch-light').animate([
      { opacity: 0 }, { opacity: .8, offset: .19 }, { opacity: 0 }
    ], { delay: contact - 25, duration: 310, easing: 'ease-out' });
  }

  function stopPulse() {
    cancelAnimationFrame(frame);
    clearTimeout(rest);
    cancelAnimationFrame(idleFrame);
    for (const effect of projection.getAnimations({ subtree: true })) effect.cancel();
  }
  reducedMotionQuery.addEventListener('change', resumeProjection);

  // Deal all 24 orders of the original F# major arpeggio before repeating one.
  function orders(notes) {
    if (notes.length === 1) return [notes];
    return notes.flatMap(note => orders(notes.filter(other => other !== note))
      .map(rest => [note, ...rest]));
  }
  const melodies = orders([370, 466.16, 554.37, 740]);
  let tunes = [];
  let lastTune;
  function remixHeart(context, original) {
    if (!tunes.length) tunes = shuffledRound(melodies, lastTune);
    lastTune = tunes.shift();
    const rate = original.sampleRate;
    const cue = context.createBuffer(1, original.length, rate);
    const samples = cue.getChannelData(0);
    // Preserve the switch and current. Fade just before the recorded melody.
    const intro = Math.floor(.28 * rate);
    samples.set(original.getChannelData(0).subarray(0, intro));
    for (let i = 1; i < .01 * rate; i++) samples[intro - i] *= i / (.01 * rate);

    // Match the four attacks to the sweep. One buffer lets a new tap stop the entire cue.
    const beats = [.285, .41, .605, .77];
    lastTune.forEach((hz, index) => {
      const start = Math.round(beats[index] * rate);
      const duration = index === 3 ? .41 : .31;
      for (let i = 0; i < duration * rate; i++) {
        const t = i / rate;
        const phase = 2 * Math.PI * hz * t;
        const envelope = Math.min(1, t / .016) * (1 - t / duration) ** 2;
        samples[start + i] += .078 * envelope * (Math.sin(phase) + .13 * Math.sin(3 * phase));
      }
    });
    return cue;
  }

  // Allocate the extra canvas only for a rare find. Home and From Lolo, With Love
  // take turns using it, and the closing game always restores the Home heart.
  let layer, snapshot, special, entered, lastDraw;
  function rareDrawing(palette) {
    if (!layer) {
      layer = document.createElement('canvas');
      layer.width = 1030;
      layer.height = 1066;
    }
    return rareHeartRenderer(layer, palette, blocks, brush);
  }

  function rememberFrame() {
    if (!snapshot) {
      snapshot = document.createElement('canvas');
      snapshot.width = heart.width;
      snapshot.height = heart.height;
    }
    const copy = snapshot.getContext('2d');
    copy.clearRect(0, 0, snapshot.width, snapshot.height);
    copy.drawImage(heart, 0, 0);
    return snapshot;
  }

  function showSpecial(now, resume = false) {
    if (hero.matches('.at-rest, .spark-open') || document.hidden) return;
    const still = reducedMotionQuery.matches;
    if (resume) entered = Math.min(entered, now - 1500);
    const time = (now - entered) / 1000;
    if (time >= 0 && (resume || still || time < 1.5 || now - lastDraw >= 32)) {
      lastDraw = now;
      ctx.clearRect(384, 288, 448, 464);
      if (!still && time < .5) {
        const fold = smooth(time / .5);
        ctx.save();
        ctx.translate(604, 462 + fold * 232);
        ctx.scale(1 - .87 * fold, 1 - .98 * fold);
        ctx.globalAlpha = 1 - fold;
        ctx.drawImage(snapshot, -220, -174, 448, 464);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = .52 * Math.sin(fold * Math.PI);
        ctx.fillStyle = current[3];
        ctx.fillRect(-220, -174, 448, 464);
        ctx.restore();
      }
      ctx.save();
      ctx.shadowColor = current[3] + 'aa';
      ctx.shadowBlur = 24;
      ctx.drawImage(special(time, still), 347, 219, 515, 533);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = still ? 1 : smooth((time - .85) / .44);
      for (const p of sparks) cube(...p.shape, current[2], .85, .28);
      ctx.restore();
    }
    if (!still) frame = requestAnimationFrame(showSpecial);
  }

  function playReveal(palette, delay = 0) {
    const id = rare.indexOf(palette);
    window.playSiteSound?.('heart', reducedMotionQuery.matches ? 1.2 : 1, delay, 'heart',
      id < 0 ? remixHeart : (audio, original) => rareHeartCue(audio, original, id));
  }

  let rareDeck = [], previousRare;
  function pickHeart() {
    if (special || Math.random() >= .08) return nextPalette();
    if (!rareDeck.length) rareDeck = shuffledRound(rare, previousRare);
    previousRare = rareDeck.shift();
    return previousRare;
  }

  const label = 'Press the button';
  addIllustrationButton(scene, 'experiment', label, button => {
    // A second tap picks up from the current height, even mid-release.
    const transform = getComputedStyle(paw).transform;
    const start = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).f;
    stopPulse();
    hideRareProgress();
    const leavingRare = !!special;
    current = pickHeart();
    special = current[4] ? rareDrawing(current) : null;
    const [name, , , highlight] = current;
    collection.record(current);
    // One cue keeps the switch, cable current and color sweep in sync.
    const contact = reducedMotionQuery.matches ? 0 : Math.round(148 - 3.5 * start);
    playReveal(current, contact / 1000);
    scene.dataset.tone = name.toLowerCase();
    projection.setAttribute('color', highlight);
    button.setAttribute('aria-label', label + '. Now glowing ' + name + (special ? ', a rare heart' : ''));
    if (special) {
      scene.querySelector('.spark-shot .play-hint')?.getAnimations().forEach(animation => animation.cancel());
      idleTime = lastDraw = 0;
      entered = performance.now() + contact + 120;
      if (!reducedMotionQuery.matches) rememberFrame();
      showSpecial(performance.now(), reducedMotionQuery.matches);
      showRareProgress();
    } else if (reducedMotionQuery.matches) paint();
    else {
      if (leavingRare) rememberFrame();
      lightPixels(contact, leavingRare);
    }
    if (!reducedMotionQuery.matches) {
      pressButton(start, contact);
      projection.querySelector('.cable').animate([
        { strokeDashoffset: 28, opacity: 0 },
        { strokeDashoffset: 0, opacity: 1, offset: .18 },
        { strokeDashoffset: -94, opacity: 1, offset: .87 },
        { strokeDashoffset: -105, opacity: 0 }
      ], { delay: contact, duration: 310 });
      projection.querySelector('.beam').animate([
        { opacity: 0 }, { opacity: .85, offset: .22 }, { opacity: .33, offset: .61 }, { opacity: 0 }
      ], { delay: contact + 200, duration: 950 });
    }
    return special ? label : name + '!';
  });

  window.setupSparkShot?.({
    scene, hero, heart, ctx, blocks, cube, gradient, color, projection, pressButton,
    stopPulse, rememberFrame, collection, rareDrawing, playReveal, brush
  });
})();
