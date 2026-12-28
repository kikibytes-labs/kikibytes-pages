// Replace the static first frame only after the interactive heart is ready.
(() => {
  const projection = document.querySelector('.home-page .projection');
  if (!projection || !Element.prototype.animate) return;
  const scene = projection.parentElement;
  const palettes = [
    // Name, hue at the crown and base, highlight color for the projector.
    ['Aqua', 201, 170, '#46fff5'],
    ['Strawberry', 332, 357, '#ff639d'],
    ['Lime', 142, 79, '#baff4b'],
    ['Nebula', 225, 316, '#c892ff'],
    ['Peach', 5, 46, '#ffac68'],
    ['Sapphire', 246, 200, '#6fbbff'],
    ['Mint', 173, 137, '#5affc7'],
    ['Bubblegum', 287, 343, '#ff83ed'],
    ['Sunset', 325, 402, '#ff9657'],
    ['Glacier', 187, 221, '#a3faff'],
    ['Ruby', 355, 369, '#ff5957'],
    ['Aurora', 153, 262, '#73f5ff'],
    ['Rainbow', 0, 300, '#fff4d5'],
    ['Amber', 14, 46, '#ffc33a']
  ];

  const heart = document.createElement('canvas');
  heart.className = 'crystal-heart';
  heart.width = 896;
  heart.height = 928;
  heart.setAttribute('aria-hidden', 'true');
  const ctx = heart.getContext('2d');
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.translate(-384, -288);

  let current = palettes[palettes.length - 1];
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

  const color = (hue, light) => 'hsl(' + hue + ' 100% ' + light + '%)';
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

  // The silhouette never changes. Cache its blurred edges between palette changes.
  const halo = document.createElement('canvas');
  halo.width = heart.width;
  halo.height = heart.height;
  const glow = halo.getContext('2d');
  let haloPalette;
  function paint(elapsed = Infinity) {
    ctx.clearRect(384, 288, 448, 464);
    for (const pixel of pixels) {
      const { row, col = 3, shape, warmth, start = 0 } = pixel;
      const age = elapsed - start;
      if (age >= 0) pixel.palette = current;
      const [name, crown, base] = pixel.palette;
      const mix = row == null ? 1 : name === 'Rainbow' ? (col + row * .65) / 8 : row / 5;
      const hue = crown + (base - crown) * mix + (col - 3) * 2;
      const glint = age < 0 ? 0 : Math.max(0, 1 - age / 112) ** 2;
      cube(...shape, hue, warmth, glint);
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
      glow.drawImage(heart, 0, 0);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(halo, 384, 288, 448, 464);
    ctx.restore();
  }
  paint();
  scene.querySelector('img.crystal-heart').replaceWith(heart);
  let frame;
  function lightPixels(contact) {
    // The three sparks lead a staggered ripple from the point to both lobes.
    const order = blocks.map(pixel => ({
      pixel, distance: 5 - pixel.row + Math.abs(pixel.col - 3) * .32 + Math.random() * 1.45
    })).sort((a, b) => a.distance - b.distance);
    sparks.forEach((pixel, i) => { pixel.start = i * 40; });
    order.forEach(({pixel}, i) => { pixel.start = 125 + i * 17; });
    const begin = performance.now() + contact + 285;
    const end = order.at(-1).pixel.start + 112;
    function tick(now) {
      const elapsed = now - begin;
      if (elapsed >= 0) paint(elapsed);
      if (elapsed < end) frame = requestAnimationFrame(tick);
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
    for (const effect of projection.getAnimations({ subtree: true })) effect.cancel();
  }
  reducedMotionQuery.addEventListener('change', () => {
    stopPulse();
    paint();
  });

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

  const label = 'Press the button';
  addIllustrationButton(scene, 'experiment', label, button => {
    // A second tap picks up from the current height, even mid-release.
    const transform = getComputedStyle(paw).transform;
    const start = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).f;
    stopPulse();
    if (!remaining.length) remaining = shuffledRound(palettes, current);
    current = remaining.shift();
    const [name, , , highlight] = current;
    // One cue keeps the switch, cable current and color sweep in sync.
    const contact = reducedMotionQuery.matches ? 0 : Math.round(148 - 3.5 * start);
    window.playSiteSound?.('heart', reducedMotionQuery.matches ? 1.2 : 1, contact / 1000, 'heart', remixHeart);
    scene.dataset.tone = name.toLowerCase();
    projection.setAttribute('color', highlight);
    button.setAttribute('aria-label', label + '. Now glowing ' + name);
    if (reducedMotionQuery.matches) {
      paint();
    } else {
      pressButton(start, contact);
      lightPixels(contact);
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
    return name + '!';
  });
})();
