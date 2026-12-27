// Kiki’s Lab Dash lives inside the Projects robot's visor.
(() => {
  const stage = document.querySelector('.robot-stage');
  if (!stage) return;
  const scene = stage.querySelector('.lab-scene');
  const arcade = scene.querySelector('.visor-arcade');
  const hop = arcade.querySelector('.hop');
  const close = arcade.querySelector('.leave-arcade');
  const status = arcade.querySelector('#hop-status');
  const ctx = hop.querySelector('canvas').getContext('2d', { alpha: false });
  if (!ctx || !Element.prototype.animate) return;

  const antenna = illustrationTarget(scene, 'robot', 'Pull antenna');
  antenna.setAttribute('aria-label', 'Pull the red antenna');
  const switches = scene.querySelectorAll('.play-target');
  const ground = 107;
  const runner = 32;
  const jumpTime = .78;
  const trailColors = ['#ff5079', '#40ffc2', '#41aaff'];
  let phase = 'closed';
  let face;
  let distance, jump, score, speed, hurdles;
  let best = 0;
  let frame, lastTime;

  // Five-bit rows keep the lettering crisp on this 240 by 132 display.
  const letters = {
    '’': [4,4,8,0,0,0,0],
    A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [15,16,16,16,16,16,15],
    D: [30,17,17,17,17,17,30], E: [31,16,16,30,16,16,31], G: [15,16,16,23,17,17,15],
    H: [17,17,17,31,17,17,17], I: [31,4,4,4,4,4,31], J: [7,2,2,2,2,18,12],
    K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
    M: [17,27,21,21,17,17,17], N: [17,25,25,21,19,19,17], O: [14,17,17,17,17,17,14],
    P: [30,17,17,30,16,16,16], R: [30,17,17,30,20,18,17],
    S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4], U: [17,17,17,17,17,17,14],
    V: [17,17,17,17,17,10,4], X: [17,17,10,4,10,17,17], Y: [17,17,10,4,4,4,4],
    0: [14,17,19,21,25,17,14], 1: [4,12,4,4,4,4,14], 2: [14,17,1,2,4,8,31],
    3: [30,1,1,14,1,1,30], 4: [2,6,10,18,31,2,2], 5: [31,16,16,30,1,1,30],
    6: [14,16,16,30,17,17,14], 7: [31,1,2,4,8,8,8], 8: [14,17,17,14,17,17,14],
    9: [14,17,17,15,1,1,14]
  };
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function label(word, x, y, size, color, height = size) {
    for (const letter of word) {
      letters[letter]?.forEach((bits, row) => {
        for (let i = 0; i < 5; i++) {
          if (bits & (16 >> i)) rect(x + i * size, y + row * height, size, height, color);
        }
      });
      x += (letter === ' ' ? 4 : 6) * size;
    }
  }

  const kitten = [
    '     o        o ', '     oo      oo ', '     opoososoop ', '     oooososooo ',
    '    ooooooooooo ', '    soobbbobbbob', '    ooobwbobwbob', '    sooobbbbbbo ',
    ' w  oowwwwbwwww ', ' o   owwwwwwww  ', ' s   cccccc     ', ' ooowwwwwww o   ',
    '   swccwwwwwo   ', '    wccwwww     ', '     s  o       '
  ];
  const fur = { o: '#ff9832', s: '#d55324', p: '#ffbdb4', b: '#181337', w: '#fffadb', c: '#49dffc' };
  function tabby(height) {
    const stride = !height && Math.floor(distance / 12) % 2;
    const baseline = ground - height;
    const top = baseline - 32 - stride;
    if (height) {
      trailColors.forEach((color, i) => {
        const trail = 3 + i * 3;
        rect(runner - 1 - trail, top + 18 + i * 4, trail, 2, color);
      });
    }
    kitten.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (fur[row[x]]) rect(runner + x * 2, top + y * 2, 2, 2, fur[row[x]]);
      }
    });
    rect(runner + (stride ? 11 : 7), baseline - 3, 6, 3, fur.w);
    rect(runner + (height || stride ? 18 : 21), baseline - 4, 6, 4, fur.w);
  }

  const equipmentColors = {
    w: '#edfcff', g: '#94dfff', b: '#388aff', d: '#141344', a: '#37417c',
    t: '#38ffbf', h: '#bdffdd', s: '#0a977d', c: '#4afbff',
    y: '#ffbd38', l: '#fff29c', o: '#db6418',
    p: '#efbaff', v: '#b577ff', k: '#663bd2',
    f: '#ffb5b9', r: '#ff4768', u: '#be174c'
  };
  const flask = [
    '   wwww   ',
    '   wdag   ',
    '   wdag   ',
    '   wdag   ',
    '  wdddag  ',
    '  wdddag  ',
    ' whhhhhhg ',
    ' wwtttttg ',
    'whtttttttg',
    'gssssssssg',
    ' gggggggg '
  ];
  const bot = [
    '  wwwwww  ',
    ' wggggggg ',
    ' wddddddg ',
    'bgdcddcdgb',
    'bgdcddcdgb',
    ' gddddddg ',
    '  bbbbbb  '
  ];
  function sprite(rows, x, y) {
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j++) {
        const color = equipmentColors[row[j]];
        if (color) rect(x + j * 2, y + i * 2, 2, 2, color);
      }
    });
  }

  function drawFlask(x, y, beat) {
    sprite(flask, x, y);
    rect(x + 6, ground - 5 - beat % 5, 2, 2, '#fff');
    rect(x + 12, ground - 5 - (beat + 2) % 4, 2, 2, '#bdffdd');
    rect(x + 7, y - 4 - beat % 7, 2, 2, '#38ffbf');
    rect(x + 11, y - 4 - (beat + 3) % 7, 2, 2, '#bdffdd');
  }

  function drawSpring(x, y, beat) {
    // Compress the upper coil without lifting the base off the workbench.
    const flex = [0, 1, 2, 1, 0, -1][beat % 6];
    for (let i = 0; i < 2; i++) {
      const top = y + 4 + i * 6 + (i ? 0 : flex);
      rect(x + 4, top, 12, 2, '#677ad7');
      rect(x + 11, top + 1, 5, 2, '#a0ceff');
      rect(x + 7, top + 2, 6, 2, '#edfcff');
      rect(x + 3, top + 4, 6, 2, '#edfcff');
    }
    for (const cap of [y + flex, ground - 4]) {
      rect(x, cap, 20, 2, '#ff6c93');
      rect(x + 2, cap + 2, 16, 2, '#cd285f');
      rect(x + 3, cap, 5, 2, '#ffdbd9');
    }
  }

  function drawBot(x, y, beat) {
    // The key turns edge-on and the wheels alternate as the bot rolls.
    const spread = [4, 2, 0, 2][beat % 4];
    rect(x + 9, y + 2, 2, 5, '#ff9e29');
    rect(x + 10 - spread, y + 2, spread * 2, 2, '#ffbe39');
    for (const offset of [-spread, spread]) {
      rect(x + 8 + offset, y, 4, 4, '#ffbe39');
      rect(x + 9 + offset, y + 1, 2, 2, '#542e49');
    }
    sprite(bot, x, y + 6);
    rect(x + 4, ground - 2, 5, 2, beat % 2 ? '#ffb444' : '#fff4b3');
    rect(x + 11, ground - 2, 5, 2, beat % 2 ? '#fff4b3' : '#ffb444');
  }

  const gear = [
    '  yyyy  ',
    ' yyllly ',
    'yyooooly',
    'ylo  oly',
    'ylo  oly',
    'ylooooyy',
    ' yyylly ',
    '  oooo  '
  ];
  const crystals = [
    '    w     ',
    '   wpv    ',
    '   wpv    ',
    '   wpvk  p',
    'p  wpvk pv',
    'wp pvvkpvk',
    'wpvpvvkpvk',
    ' pvppvkvk ',
    ' pvvpvvvk ',
    '  kkvvkk  '
  ];
  const magnet = [
    'www    www',
    'ggg    ggg',
    'frr    frr',
    'fru    fru',
    'fru    fru',
    'fru    fru',
    ' fru  fru ',
    ' frrrrrru ',
    '  ruuuuu  '
  ];
  function drawGear(x, y) {
    // Round each tooth to a screen pixel to keep the turning cog crisp.
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 - distance / 24;
      rect(x + 8 + Math.cos(angle) * 8, y + 8 + Math.sin(angle) * 8, 4, 4, '#ffb835');
    }
    sprite(gear, x + 2, y + 2);
  }

  function drawCrystals(x, y, beat) {
    sprite(crystals, x, y);
    const glint = beat % 10;
    if (glint < 4) {
      rect(x + 7, y + 2 + glint, 5, 1, '#fff');
      rect(x + 9, y + glint, 1, 5, '#fff');
    }
  }

  function drawMagnet(x, y, beat) {
    sprite(magnet, x, y);
    if (beat % 6 < 4) {
      const lift = beat % 3;
      rect(x + 4, y - 2, 4, 2, '#4afbff');
      rect(x + 7, y - 4 - lift, 2, 4 + lift, '#4afbff');
      rect(x + 9, y - 4 - lift, 3, 2, '#edfcff');
      rect(x + 11, y - 2 - lift, 2, 2 + lift, '#4afbff');
      rect(x + 12, y - 2, 4, 2, '#4afbff');
    }
  }

  // Decorative fizz and arcs don't count as collisions.
  const obstacles = [
    { draw: drawFlask, height: 22 },
    { draw: drawGear, height: 20 },
    { draw: drawSpring, height: 20 },
    { draw: drawCrystals, height: 20 },
    { draw: drawBot, height: 22 },
    { draw: drawMagnet, height: 18 }
  ];

  const sky = ctx.createLinearGradient(0, 0, 0, 132);
  sky.addColorStop(0, '#11112a');
  sky.addColorStop(.5, '#161748');
  sky.addColorStop(.82, '#32307b');
  sky.addColorStop(1, '#0f112c');
  function drawTrack() {
    rect(0, 0, 240, 132, sky);
    for (let i = 0; i < 22; i++) {
      const x = (i * 47 + 240 - (distance * .08 % 240)) % 240;
      const y = 13 + i * 31 % 79;
      if (y < 27 || (phase === 'ready' && x > 35 && x < 207 && y < 73)) continue;
      rect(x, y, 2, 2, '#6f75bf');
      if (i % 5 === 0) {
        rect(x - 2, y, 6, 2, '#afd4ff');
        rect(x, y - 2, 2, 6, '#afd4ff');
      }
    }
    // A slower second layer gives the track depth.
    for (let i = 0; i < 13; i++) {
      const x = (i * 20 + 260 - (distance * .27 % 260)) % 260 - 20;
      const y = ground - 8 - (i * 17 % 26);
      rect(x, y, 18, ground - y, '#191c52');
      rect(x + 3, y + 3, 12, 2, '#393880');
      rect(x + 3, y + 7, 4, 2, '#393880');
    }
    rect(0, ground, 240, 3, '#86faff');
    rect(0, ground + 3, 240, 4, '#257eda');
    rect(0, ground + 7, 240, 18, '#111333');
    for (let x = -(distance % 24); x < 240; x += 24) {
      rect(x, ground + 3, 4, 4, '#154986');
      rect(x + 4, ground + 11, 11, 3, '#263467');
    }
    const items = phase === 'ready' ? obstacles.map((_, i) => hurdle(76 + i * 27, i)) : hurdles;
    const beat = Math.floor(distance / 13);
    for (const item of items) item.draw(Math.round(item.x) - 2, ground - item.height, beat);
  }
  function jumpHeight() {
    const t = jump / jumpTime;
    return 45 * 4 * t * (1 - t);
  }
  function draw() {
    drawTrack();
    tabby(Math.round(jumpHeight()));
    if (phase !== 'ready') {
      rect(22, 11, 4, 14, '#ffbe49');
      rect(17, 16, 14, 4, '#ffbe49');
      rect(20, 14, 8, 8, '#fff88e');
      label(String(score).padStart(2, '0'), 36, 11, 2, '#fff5ce');
      label('BEST ' + best, 92, 11, 2, '#7cecff');
    }
    if (phase === 'running') return;
    if (phase === 'ready') {
      const touch = noHover.matches;
      label('KIKI’S LAB DASH', 35, 28, 2, '#4b2852', 3);
      label('KIKI’S LAB', 35, 25, 2, '#ffbd49', 3);
      label('DASH', 159, 25, 2, '#68f7ef', 3);
      const action = touch ? 'TAP' : hop.matches(':focus-visible') ? 'SPACE' : 'CLICK';
      label(action + ' TO JUMP', touch ? 59 : 47, 55, 2, '#fffadb');
    } else {
      rect(0, 30, 240, 48, '#10102bee');
      const paused = phase === 'paused';
      label(paused ? 'PAUSED' : 'GAME OVER', paused ? 68 : 44, 33, 3, paused ? '#8afbf7' : '#ffbf59');
      label(paused ? 'RESUME' : 'TRY AGAIN', paused ? 85 : 69, 61, 2, '#fffadb');
    }
  }

  function hurdle(x, index) {
    return { x, ...obstacles[index % obstacles.length] };
  }
  function reset() {
    score = distance = jump = 0;
    speed = 128;
    // The opening jump always clears the first hurdle.
    hurdles = [hurdle(96, 0), hurdle(294, 1)];
  }
  function point() {
    score++;
    window.playSiteSound?.('dash-point', score % 5 === 0 ? 1.25 : 1, reducedMotionQuery.matches ? .2 : 0);
    best = Math.max(score, best);
    speed = Math.min(180, 128 + score * 4);
    if (!reducedMotionQuery.matches) status.textContent = 'Score ' + score + '.';
  }
  function setPhase(next, description) {
    cancelAnimationFrame(frame);
    phase = next;
    status.textContent = description;
    hop.setAttribute('aria-label', {
      ready: 'Start and jump', running: 'Jump',
      paused: 'Resume game', over: 'Play again'
    }[phase]);
    draw();
    if (phase === 'running' && !reducedMotionQuery.matches) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    // Cap a late frame so a slow device cannot skip a collision or a landing.
    const dt = Math.min(.04, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const step = speed * dt;
    distance += step;
    jump = Math.max(0, jump - dt);
    const height = jumpHeight();
    for (const item of hurdles) {
      item.x -= step;
      // Leave a little room around the tail, ears and feet.
      if (item.x < runner + 27 && item.x + 15 > runner + 9 && height < item.height - 3) {
        window.playSiteSound?.('dash-over');
        setPhase('over', 'Game over. Score ' + score + '. Best ' + best + '. Tap to play again.');
        return;
      }
      if (!item.cleared && item.x + 15 <= runner + 9) {
        item.cleared = true;
        point();
      }
    }
    if (hurdles[0].x < -20) {
      hurdles.shift();
      const gap = 184 + Math.floor(Math.random() * 52);
      hurdles.push(hurdle(hurdles[0].x + gap, score + 1));
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    if (phase === 'running') setPhase('paused', 'Paused. Tap to resume.');
  }
  function play() {
    if (phase === 'closed') return;
    if (phase === 'over') {
      window.playSiteSound?.stop('dash-over');
      reset();
    }
    if (!reducedMotionQuery.matches && phase === 'paused') {
      setPhase('running', 'Resumed.');
      return;
    }
    if (jump > 0) return;
    if (phase === 'ready' || phase === 'over') {
      window.playSiteSound?.stop('dash-tune');
      window.playSiteSound?.('dash-start', 1, .11);
    }
    window.playSiteSound?.('dash-jump');
    if (reducedMotionQuery.matches) {
      // Untimed mode advances one hurdle at a time with no scrolling.
      jump = 0;
      hurdles = [hurdle(108, score + 1), hurdle(306, score + 2)];
      point();
      setPhase('running', 'Score ' + score + '. Tap to clear the next hurdle.');
      return;
    }
    jump = jumpTime;
    if (phase !== 'running') setPhase('running', 'Tap or press Space to jump.');
  }

  function openGame() {
    window.playSiteSound?.stop('servo');
    window.playSiteSound?.('dash-tune');
    face = scene.dataset.face;
    for (const button of switches) button.disabled = true;
    for (const hint of scene.querySelectorAll('.play-hint')) {
      hint.getAnimations().forEach(animation => animation.cancel());
    }
    scene.dataset.face = 'arcade';
    stage.classList.add('is-open');
    arcade.hidden = false;
    reset();
    stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    hop.focus({ preventScroll: true });
    setPhase('ready', 'Tap or press Space to jump over the lab equipment. Escape closes the game.');
  }
  // Touch browsers can retarget a nearby tap to the antenna. Check the
  // original press before the browser adjusts the click coordinates.
  let pressedAntenna = true;
  scene.addEventListener('pointerdown', event => {
    pressedAntenna = document.elementFromPoint(event.clientX, event.clientY) === antenna;
  });
  antenna.addEventListener('click', event => {
    if (!event.detail || pressedAntenna) openGame();
    pressedAntenna = true;
  });

  function finish() {
    for (const cue of ['dash-tune', 'dash-start', 'dash-jump', 'dash-point', 'dash-over']) window.playSiteSound?.stop(cue);
    cancelAnimationFrame(frame);
    phase = 'closed';
    arcade.hidden = true;
    stage.classList.remove('is-open');
    if (face) scene.dataset.face = face;
    else delete scene.dataset.face;
    for (const button of switches) button.disabled = false;
    antenna.focus({ preventScroll: true });
  }
  hop.addEventListener('click', play);
  hop.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) play();
    }
  });
  close.addEventListener('click', finish);
  arcade.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      finish();
    }
  });
  hop.addEventListener('blur', pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .7) pause();
    }, { threshold: .7 }).observe(hop);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  reducedMotionQuery.addEventListener('change', () => {
    if (phase === 'running' || phase === 'paused') {
      reset();
      setPhase('ready', 'Motion preference changed. Tap or press Space to start.');
    }
  });
})();
