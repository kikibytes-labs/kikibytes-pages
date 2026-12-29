// The Home monitor shares one secret from the lab at a time.
(() => {
  const assistant = document.querySelector('.assistant');
  if (!assistant) return;
  const monitor = assistant.querySelector('.monitor');
  const line = assistant.querySelector('.assistant-line');
  const actions = assistant.querySelector('.assistant-actions');
  const link = actions.querySelector('a');
  const display = document.createElement('canvas');
  display.width = 64;
  display.height = 34;
  const ctx = display.getContext('2d');
  if (!ctx) return;

  const colors = {
    o: '#ff933e', y: '#ffd366', b: '#4baeff',
    w: '#fff7d7', p: '#ff87a1', c: '#69fff3', v: '#b4a2ff', r: '#ff4165',
    n: '#3a6dde', t: '#182f77', h: '#89c9ff', g: '#48ff9c'
  };
  const eyes = {
    love: [' pp  pp ', 'pwwppppp', 'pwpprrrp', 'prrrrrrp', ' rrrrrr ', '  rrrr  ', '   rr   '],
    stars: ['    y    ', '   ywy   ', '   ywy   ', 'yyywwwyyy', ' yywwwyy ', '  yyyyy  ', '  yy yy  ', ' yy   yy '],
    shock: ['    yyy', '   ywy ', '  ywy  ', ' ywwyyy', 'yyywwy ', '  ywy  ', ' ywy   ', 'yy     '],
    dizzy: [' vvvvvv ', 'vv    vv', 'v vvv  v', 'v v  v v', 'v  vvv v', 'vv     v', ' vvvvvv '],
    bliss: ['c      c', 'cc    cc', ' cccccc ', '  cccc  '],
    shades: ['ccccccccccc', 'cb  ww  w c', 'cb ww  w  c', 'cbww  w   c', ' b   w   b ', '  bbbbbbb  ']
  };
  const bashfulEye = ['  cccc  ', ' cwwccc ', 'cwwwwccc', 'ccwwcccc', 'cccccccc', 'ccccccwc', ' bccwwb ', '  bbbb  '];
  const lens = ['  ccccc  ', ' cc   cc ', 'cw      c', 'c       c', 'c       c', 'b       b', ' bb   bb ', '  bbbbb  '];
  function sprite(target, rows, x, y, scale = 1) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const ink = colors[row[dx]];
        if (ink) {
          target.fillStyle = ink;
          target.fillRect(x + dx * scale, y + dy * scale, scale, scale);
        }
      }
    });
  }

  function button(label, className, onClick) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    el.addEventListener('click', onClick);
    return el;
  }
  const tap = button('', 'switch', tapScreen);
  display.className = 'tabby-screen';
  display.setAttribute('aria-hidden', 'true');
  monitor.querySelector('.screen-face').replaceWith(display);
  tap.setAttribute('aria-label', 'Ask Lolo for a lab secret');
  monitor.append(tap);
  const next = button('Lab secrets', 'button button-primary', tapScreen);
  actions.prepend(next);

  const welcome = 'A face full of pixels and a handful of lab secrets. Tap the screen for a clue.';
  let tips = [];
  let tip = -1;
  let gaze = 0;
  let frame = 0;

  const bingoBalls = [
    ['#1c83e9', 3, ['wwww ', 'w   w', 'w   w', 'wwww ', 'w   w', 'w   w', 'wwww ']],
    ['#db3862', 1, ['wwwww', '  w  ', '  w  ', '  w  ', '  w  ', '  w  ', 'wwwww']],
    ['#8e50ec', 0, ['w   w', 'ww  w', 'ww  w', 'w w w', 'w  ww', 'w  ww', 'w   w']],
    ['#08ae72', 1, [' www ', 'w   w', 'w    ', 'w www', 'w   w', 'w   w', ' www ']],
    ['#ef7c1a', 3, [' www ', 'w   w', 'w   w', 'w   w', 'w   w', 'w   w', ' www ']]
  ];

  function luckyFace() {
    bingoBalls.forEach(([color, y, letter], index) => {
      const x = 2 + index * 12;
      ctx.fillStyle = color;
      ctx.fillRect(x + 2, y, 7, 11);
      ctx.fillRect(x + 1, y + 1, 9, 9);
      ctx.fillRect(x, y + 2, 11, 7);
      sprite(ctx, letter, x + 3, y + 2);
    });
    for (const x of [16, 48]) {
      sprite(ctx, ['  ccc  ', ' cwwcc ', 'cc   cc', 'c     c'], x - 7, 15, 2);
      sprite(ctx, [' pp pp ', 'pp pp  '], x - 6, 26, 2);
    }
    sprite(ctx, [' ppp ', '  p  '], 27, 19, 2);
    sprite(ctx, ['c   c   c', 'cc ccc cc', ' ccc ccc '], 23, 25, 2);
    for (const x of [1, 58]) sprite(ctx, ['  y  ', '  w  ', 'ywwwy', '  w  ', '  y  '], x, 17);
  }

  function conductorFace() {
    sprite(ctx, [
      '    bbbbbbbbbbbbbbbbbbb    ',
      '  bhhhhhhhhhhhhhhhhhhhhhh  ',
      ' bnnnnnnnnnnywynnnnnnnnnnb ',
      'bnnnnnnnnnnywwwynnnnnnnnnnb',
      ' bnnnnnnnnnnyyynnnnnnnnnnb ',
      '  yyyyyyyyyyyyyyyyyyyyyyy  ',
      '    ttttttttttttttttttt    ',
      '       bbbbbbbbbbbbb       '
    ], 18, 0);
    for (const x of [16, 48]) {
      sprite(ctx, [' cccc ', 'cwwccc', 'cwwccc', 'cccccc', 'bccwcb', ' bbbb '], x - 6, 9, 2);
    }
    sprite(ctx, ['c   c   c', 'cc ccc cc', ' ccc ccc '], 23, 22, 2);
    sprite(ctx, ['    yy      yy   ', '   ywwy    ywwy  ', 'oooywwyooooywwyoo', '   oooo    oooo  '], 3, 23);
    sprite(ctx, ['   cc      cc    ', '  cwwc    cwwc   ', 'bbcwwcbbbbcwwcbbb', '  bbbb    bbbb   '], 44, 23);
    for (const x of [3, 54]) sprite(ctx, ['ppppppp', '       ', ' ppppp '], x, 29);
  }

  // Miniature of the seven-column projector, with a one-pixel bevel on each cube.
  const heartRows = [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   '];
  const blueGlass = ['#184ba7', '#2589ff', '#51caff', '#b5faff'];
  const greenGlass = ['#046d51', '#0bc976', '#48ff9c', '#bbffdc'];
  function heartEye(cx, [side, shade, face, edge]) {
    heartRows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ' ') continue;
        const left = cx - 10 + x * 3;
        const top = 9 + y * 3;
        ctx.fillStyle = side;
        if (row[x - 1] !== '#') ctx.fillRect(left - 1, top - 1, 1, 3);
        ctx.fillStyle = edge;
        if (heartRows[y - 1]?.[x] !== '#') ctx.fillRect(left - 1, top - 1, 3, 1);
        ctx.fillStyle = shade;
        ctx.fillRect(left, top, 3, 3);
        ctx.fillStyle = face;
        ctx.fillRect(left, top, 2, 2);
        ctx.fillStyle = edge;
        ctx.fillRect(left, top, 2, 1);
      }
    });
    sprite(ctx, [' w ', 'www', ' w '], cx - 7, 10);
  }

  function sparkFace() {
    const x = 29 + Math.round(22 * Math.sin(frame * Math.PI / 20));
    const aligned = Math.abs(x - 29) <= 5;
    sprite(ctx, ['yyy       yyy', 'y           y', 'y           y',
      'y           y', 'yyy       yyy'], 25, 1);
    sprite(ctx, aligned ? ['  g  ', ' gwg ', 'gwwwg', ' gwg ', '  g  '] :
      ['  b  ', ' bcb ', 'bcwcb', ' bcb ', '  b  '], x, 1);
    for (const cx of [16, 48]) {
      heartEye(cx, aligned ? greenGlass : blueGlass);
      sprite(ctx, ['pp pp', 'pp pp'], cx - 2, 29);
      sprite(ctx, [' w ', 'www', ' w '], cx === 16 ? 3 : 58, 8);
    }
    sprite(ctx, [' ccc ', 'c   c', 'c   c', ' ccc '], 27, 20, 2);
  }

  function postageFace() {
    // Track the letter, then smile when the seal lands inside the brackets.
    const step = reducedMotionQuery.matches ? 10 : frame % 28;
    const offset = 3 * (Math.min(step, 8) + Math.max(0, step - 16) - 8);
    const caught = step >= 8 && step <= 16;
    ctx.fillStyle = caught ? colors.g : colors.y;
    for (const x of [21, 41]) {
      ctx.fillRect(x, 1, 2, 11);
      for (const y of [1, 10]) ctx.fillRect(x === 21 ? x : x - 3, y, 5, 2);
    }
    sprite(ctx, [
      ' yyyyyyyyyyy ', 'yowwwwwwwwwoy', 'ywoowwwwwoowy',
      'ywwworwrowwwy', 'ywwwrrrrrwwwy', 'ywwowrrrwowwy',
      'ywowwwrwwwowy', ' ooooooooooo '
    ], 26 + offset, 3);
    for (const x of [15, 49]) {
      if (caught) sprite(ctx, ['  ccc  ', ' cwwcc ', 'cc   cc', 'c     c'], x - 7, 15, 2);
      else sprite(ctx, [' ccc ', 'cwccc', 'ccccc', 'ccccc', ' bbb '], x - 5 + Math.round(offset / 8), 14, 2);
      sprite(ctx, [' pp pp ', 'pp pp  '], x - 6, 26, 2);
    }
    sprite(ctx, [' ppp ', '  p  '], 27, 17, 2);
    sprite(ctx, caught ? ['c   c   c', 'cc ccc cc', ' ccc ccc '] : ['c   c', ' ccc '], caught ? 23 : 27, 22, 2);
  }

  function face() {
    const mood = tip < 0 ? 'happy' : tips[tip].mood;
    const blink = frame % 31 === 25;
    const lift = frame % 18 < 10 ? 0 : 1;
    if (mood === 'lucky') return luckyFace();
    if (mood === 'skyline') return conductorFace();
    if (mood === 'spark') return sparkFace();
    if (mood === 'postage') return postageFace();
    ctx.save();
    ctx.translate(0, lift);
    const eye = eyes[mood];
    if (mood === 'shades' || mood === 'goggles') {
      ctx.fillStyle = colors.c;
      ctx.fillRect(25, 10, 14, 2);
    }
    for (const x of [16, 48]) {
      const center = x + gaze;
      if (mood === 'scanner') {
        sprite(ctx, ['ccc   ccc','c       c','   www   ','   www   ','   www   ','c       c','ccc   ccc'], x - 9, 4, 2);
        ctx.fillStyle = colors.y;
        ctx.fillRect(x - 10, 5 + Math.abs(6 - frame % 12) * 2, 20, 2);
      } else if (eye) {
        sprite(ctx, eye, x - eye[0].length, 12 - eye.length, 2);
      } else if (mood === 'goggles') {
        sprite(ctx, lens, x - 9, 4, 2);
        ctx.fillStyle = colors.w;
        ctx.fillRect(center - 2, blink ? 13 : 10, 4, blink ? 1 : 6);
      } else if (mood === 'nap') {
        sprite(ctx, ['vv    vv', 'vvvvvvvv', ' vvvvvv '], x - 8, 13, 2);
      } else if (blink) {
        ctx.fillStyle = colors.c;
        ctx.fillRect(x - 5, 14, 10, 2);
      } else if (mood === 'bashful') {
        sprite(ctx, bashfulEye, center - 8, 4, 2);
      } else if (mood === 'excited' || (mood === 'wink' && x === 48)) {
        sprite(ctx, ['  yyy  ', ' yy yy ', 'yy   yy', 'y     y'], x - 7, 9, 2);
      } else {
        ctx.fillStyle = colors.c;
        ctx.fillRect(center - 4, 8, 8, 10);
        ctx.fillRect(center - 3, 7, 6, 12);
        ctx.fillStyle = '#dbffff';
        ctx.fillRect(center - 2, 8, 3, 2);
      }
      const cheek = x === 16 ? 10 : 46;
      if (mood === 'bashful') {
        sprite(ctx, ['  pp pp pp', ' pp pp pp ', 'pp pp pp  '], cheek - 1, 22);
      } else {
        ctx.fillStyle = colors.p;
        ctx.fillRect(cheek, 21, 8, 3);
      }
      ctx.fillStyle = '#87e3ff';
      ctx.fillRect(x === 16 ? 2 : 57, 22, 5, 1);
      ctx.fillRect(x === 16 ? 4 : 56, 25, 4, 1);
    }
    if (mood === 'nap') {
      sprite(ctx, [' vv ', 'v  v', ' vv '], 28, 22, 2);
      sprite(ctx, ['vvvvv', '   v ', '  v  ', ' v   ', 'vvvvv'], 54, 3 - lift * 2);
    } else if (mood === 'shock') {
      sprite(ctx, [' ccc ', 'c   c', 'c   c', ' ccc '], 27, 22, 2);
    } else if (mood === 'dizzy') {
      sprite(ctx, [' vv   vv ', 'v  v v  v', '    v    '], 23, 23, 2);
    } else {
      if (mood === 'bashful') sprite(ctx, ['ppp', ' p '], 29, 17, 2);
      sprite(ctx, ['c   c   c', 'cc ccc cc', ' ccc ccc '], 23, 21, 2);
      if (mood === 'excited' || mood === 'wink') sprite(ctx, ['ppp', ' p '], 29, 27, 2);
    }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, display.width, display.height);
    face();
  }

  let visible = true;
  let timer;
  function animate() {
    clearInterval(timer);
    const moving = !['lucky', 'skyline'].includes(tips[tip]?.mood) && visible && !document.hidden && !reducedMotionQuery.matches;
    if (!moving) frame = gaze = 0;
    draw();
    if (moving) {
      timer = setInterval(() => { frame++; draw(); }, 130);
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      animate();
    }).observe(monitor);
  }
  reducedMotionQuery.addEventListener('change', animate);
  document.addEventListener('visibilitychange', animate);
  monitor.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotionQuery.matches) return;
    const bounds = monitor.getBoundingClientRect();
    gaze = Math.round((event.clientX - bounds.left) / bounds.width * 2 - 1);
  });
  monitor.addEventListener('pointerleave', () => { gaze = 0; });

  function tapScreen() {
    window.playSiteSound?.('servo');
    if (tip < 0) tips = labClues.homeRound(tips.at(-1));
    tip = tip === tips.length - 1 ? -1 : tip + 1;
    const { message, label, url } = tips[tip] || { message: welcome, label: 'Inside the lab', url: '/about/' };
    link.href = url;
    link.firstChild.textContent = label + ' ';
    line.textContent = message;
    next.textContent = tip < 0 ? 'Lab secrets' : tip === tips.length - 1 ? 'Start over' : 'Next secret';
    frame = 0;
    animate();
    display.getAnimations?.().forEach(motion => motion.cancel());
    if (tips[tip]?.mood !== 'lucky' && !reducedMotionQuery.matches && display.animate) {
      display.animate([
        { transform: 'scaleY(.52)', opacity: .55 },
        { transform: 'scaleY(1.04)', opacity: 1 },
        { transform: 'scaleY(1)' }
      ], { duration: 190, easing: 'ease-out' });
    }
  }

  line.textContent = welcome;
  animate();
})();

// Move both lids along the smile. The original eyes stay visible in the gap.
const face = document.querySelector('.home-page .pet-reaction');
if (face && Element.prototype.animate) {
  const pet = illustrationTarget(face.parentElement, 'pet', 'Pet Kiki');
  const lids = face.querySelector('.lid-mask');
  const lashes = face.querySelector('.lashes');
  let startX, reset, frame, amount = 0;

  const cheeks = face.querySelector('.cheeks');
  function drawEyes(closed) {
    amount = closed;
    cheeks.setAttribute('opacity', closed * closed);
    // Two independent curves cover the iris. The lower cheek lifts last.
    let mask = closed ? 'M860 270H1210V440H860Z' : '';
    let edges = '';
    for (const [x, width] of [[941, 37], [1120, 41]]) {
      const upper = 307 + 45 * closed;
      const lower = 414 - 62 * closed ** 2;
      const bend = 14 * closed;
      const y = upper + bend;
      if (closed > 0 && closed < 1) {
        mask += 'M' + (x - 64) + ' ' + y + 'h' + (64 - width) +
          'q' + width + ' ' + -2 * bend + ' ' + 2 * width + ' 0h' + (64 - width) +
          'V' + (lower + bend) + 'h-' + (64 - width) +
          'q-' + width + ' ' + -2 * bend + ' ' + -2 * width + ' 0h-' + (64 - width) + 'Z';
      }
      // Taper the two ends of the dark lid into the fur.
      if (closed) {
        const weight = Math.min(1, closed * 3) * (6 + 6 * closed);
        const cx = width * .54;
        const lift = -4 / 3 * (bend + weight / 2);
        const back = -4 / 3 * (bend - weight / 2);
        edges += 'M' + (x - width) + ' ' + y +
          'c' + cx + ' ' + lift + ' ' + (2 * width - cx) + ' ' + lift + ' ' + 2 * width + ' 0' +
          'c-' + cx + ' ' + back + ' ' + (cx - 2 * width) + ' ' + back + ' ' + -2 * width + ' 0Z';
      }
    }
    lids.setAttribute('d', mask);
    lashes.setAttribute('d', edges);
  }

  function blink(target) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const from = amount;
    const duration = (target ? 128 : 102) * Math.abs(target - from);
    if (!duration || reducedMotionQuery.matches) return drawEyes(target);
    function move(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const travel = target ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2;
      drawEyes(from + (target - from) * travel);
      if (t < 1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  }
  let nextPurr = 0;
  function purr(event) {
    const now = performance.now();
    // A long stroke can fire dozens of pointer events. Let each purr finish.
    if (now >= nextPurr && (event.type === 'click' || navigator.userActivation?.hasBeenActive)) {
      window.playSiteSound?.('purr');
      nextPurr = now + 1300;
    }
    clearTimeout(reset);
    labClues.found('pet');
    face.classList.add('happy');
    pet.classList.add('is-playing');
    blink(1);
    reset = setTimeout(() => {
      blink(0);
      pet.classList.remove('is-playing');
      face.classList.remove('happy');
    }, 1120);
  }
  pet.addEventListener('click', purr);
  pet.addEventListener('pointerenter', e => { startX = e.clientX; });
  pet.addEventListener('pointermove', e => {
    if (Math.abs(e.clientX - startX) < pet.clientWidth * .18) return;
    startX = e.clientX;
    purr(e);
  });
  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches) blink(face.classList.contains('happy') ? 1 : 0);
  });
}
