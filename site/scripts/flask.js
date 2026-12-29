// Keep the glass in the painting and draw the liquid independently.
(() => {
  const stage = document.querySelector('.about-page .circuit-stage');
  const scene = stage?.querySelector('.lab-scene');
  if (!scene || !window.Path2D) return;
  const ctx = scene.querySelector('.reaction').getContext('2d');
  const rear = scene.querySelector('.distillate').getContext('2d');
  if (!ctx || !rear) return;
  const trigger = illustrationTarget(scene, 'flask', 'Heat the flask');
  const still = reducedMotionQuery;
  const { sin, cos, PI, round, abs, min, max } = Math;
  const TAU = PI * 2;
  const { halo, bead, potion } = labLiquid;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
  ctx.translate(-1273, -220);
  rear.translate(-100, -280);

  const mixtures = [
    ['#ffac16', '#eb3507', '#fffa97'],
    ['#ff619c', '#c91e57', '#ffe6c1'],
    ['#c783ff', '#763de8', '#ffe2ff'],
    ['#58dcff', '#255ae0', '#d2fbff'],
    ['#21efda', '#0081ae', '#cafff9'],
    ['#9eff56', '#17ac79', '#f8ffad']
  ];

  function ease(x) {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  }

  function blend(a, b, f) {
    const channels = [1, 3, 5].map(i => round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f));
    return '#' + channels.map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const glassInside = new Path2D('M-39 406 H39 V449 Q39 463 47 480 L139 650 Q164 708 98 716 Q0 729 -98 716 Q-164 708 -139 650 L-47 480 Q-39 463 -39 449Z');
  const gleams = new Path2D('M-29 406 L-16 406 V455 Q-16 473 -26 492 L-89 674 Q-92 690 -84 703 Q-121 699 -117 667 L-31 481 Q-29 468 -29 457Z M19 407 L30 407 V448 Q30 463 40 486 L121 652 Q132 678 111 696 Q102 703 84 707 Q100 688 90 657 L24 477 Q19 468 19 457Z');

  const upperBulb = new Path2D('M161 352 C164 315 198 294 231 294 C276 294 299 326 300 357 C302 387 283 410 261 419 Q230 422 200 419 C180 413 158 385 161 352Z');
  const lowerBulb = new Path2D('M337 533 C337 490 428 490 429 534 Q429 550 419 556 Q382 559 347 556 Q337 551 337 533Z');
  const aqua = ['#19f3e2', '#008899', '#b9fff6'];
  const mint = ['#26ffcb', '#009fa9', '#cefff2'];

  function distill(p, t) {
    const phase = still.matches ? 1.35 : (t + .64) % 2.64;
    const release = 1.6, fall = phase - release;
    const splash = fall - .33;
    const ripple = splash < 0 ? 0 : Math.exp(-4.1 * splash);
    halo(p, 231, 385, 113, 81, '#31fddb', .26);
    halo(p, 383, 541, 71, 39, '#20ffe4', .32);
    const bigWave = x => 2.1 * sin(x * .039 + t * 2.1) + .79 * cos(x * .075 - t * 2.74);
    potion(p, upperBulb, 230, 353, 421, 70, 70, bigWave, aqua, .78, top => {
      for (let i = 0; i < 11; i++) {
        const progress = (i * .618 + t * .40 + .048 * sin(i * 14 + t * 1.83)) % 1;
        const r = [5, 8, 4, 6, 11, 4, 7, 3, 6, 4, 8][i] * (.56 + .53 * progress) * ease(progress * 6) * ease((1 - progress) * 8);
        const x = (.63 + .36 * progress) * [.7, 3.8, -2.4, -.8, -4.6, 2.4, 4.8, -3.4, 1.6, -1.9, 3][i] * 9.5 + 3 * cos(t * 3 + i);
        bead(p, x, 412 - (412 - top(x)) * progress, r, ...aqua);
      }
      const reflect = p.createLinearGradient(0, 349, 0, 418);
      reflect.addColorStop(0, '#e3ffff79');
      reflect.addColorStop(1, '#cbfffa10');
      p.fillStyle = reflect;
      p.fill(new Path2D('M-59 354 Q-65 392 -31 410 Q-53 384 -53 353 Q-57 343 -59 354Z M53 335 Q66 373 43 397 Q60 383 59 353 Q58 333 53 335Z'));
    });
    const wave = x => 1.1 * sin(x * .08 + t * 2.53) + ripple * 3.6 * cos(abs(x) * .21 - splash * 25) * Math.exp(-((abs(x) - 78 * splash) ** 2) / 690);
    potion(p, lowerBulb, 383, 531, 557, 47, 47, wave, mint, .54, top => {
      for (let i = 0; i < 5; i++) {
        const q = (i * .698 + t * (.43 + (i % 2) * .26)) % 1;
        bead(p, sin(i * 7.75) * 31 + 1.5 * cos(t * 4 + i), 555 - q * 22, (2 + i % 3) * ease(q * 6) * ease((1 - q) * 5), ...mint);
      }
      if (splash >= 0 && splash < .41) {
        p.beginPath();
        p.ellipse(0, 531, 3 + 89 * splash, 1.8 + 10 * splash, 0, 0, TAU);
        p.strokeStyle = 'rgba(228,255,255,' + ease(1 - splash / .41) + ')';
        p.lineWidth = 1.9;
        p.stroke();
      }
      p.fillStyle = '#dcffff5c';
      p.fill(new Path2D('M-39 530 Q-41 548 -29 554 Q-35 545 -32 529 Q-35 524 -39 530Z'));
    });
    // The brass lip occludes the drop. It reappears inside the bottle before impact.
    if (fall < .33) {
      const growing = fall < 0;
      const amount = ease((phase - .08) / 1.52);
      const y = growing ? 405 + 22 * amount : 427 + 104 * (fall / .33) ** 2;
      const r = growing ? 2.2 + 8.4 * amount : 10.6 - 3 * ease(fall / .33);
      const tip = growing ? 401 : y - (26 - 14 * ease(fall / .12));
      p.save();
      p.clip(new Path2D('M355 401 H410 V462 H355Z M367 484 H400 V533 H367Z'));
      halo(p, 382, y, 32, 29, '#2dffdf', .35);
      const g = p.createRadialGradient(378, y - 5, 1, 382, y, r * 1.23);
      g.addColorStop(0, '#a6ffff');
      g.addColorStop(.51, '#22f6de');
      g.addColorStop(.83, '#009fad');
      g.addColorStop(1, '#12d9d2');
      p.fillStyle = g;
      p.strokeStyle = '#bbfff9';
      p.lineWidth = 1.55;
      p.beginPath();
      p.moveTo(382, tip);
      p.bezierCurveTo(382, tip + (y - tip) * .46, 382 + r, y - r * .6, 382 + r, y);
      p.arc(382, y, r, 0, PI);
      p.bezierCurveTo(382 - r, y - r * .6, 382, tip + (y - tip) * .46, 382, tip);
      p.fill();
      p.stroke();
      p.beginPath();
      p.ellipse(382 - r * .4, y - r * .13, r * .17, r * .37, .28, 0, TAU);
      p.fillStyle = 'white';
      p.fill();
      p.restore();
    }
  }

  // Smaller bubbles nestle between the large ones along the front of the lip.
  const froth = [
    [-33, 370, 14], [23, 368, 19], [2, 359, 20], [-17, 366, 16],
    [-44, 377, 11], [42, 377, 13], [-28, 382, 13], [11, 378, 16],
    [-8, 383, 11], [31, 384, 9], [-19, 389, 6], [2, 390, 7], [20, 388, 5]
  ];
  // Delay, radius, lateral offset and distance down the neck.
  const spill = [
    [0, 13, 0, 71], [.08, 6, 9, 44], [.16, 9, -8, 49],
    [.31, 12, 3, 39], [.36, 5, -9, 27], [.49, 7, 6, 23]
  ];

  function fizz(p, age, head, palette) {
    const [color, deep, light] = palette;
    p.save();
    p.globalAlpha = head;
    // One surge travels across the foam, lifting one side before it spills.
    const surge = sin(age * 4.4);
    halo(p, 0, 387, 83, 47, color, .51);
    halo(p, -18 * surge, 379, 57, 24, light, .69);
    for (const [i, [x, y, r]] of froth.entries()) {
      const phase = age * (3 + i % 3) + i * 4.2;
      const lift = (1 + sin(age * 4.4 - x * .048)) * (390 - y) * .23;
      const size = r * (.93 + .14 * sin(phase)) * (.62 + .38 * head);
      bead(p, x * (.72 + .28 * head) + 2 * cos(phase), 387 + (y - 387 - lift) * head,
        size, color, deep, light);
    }

    // The front edge wraps around the glass, then breaks into smaller suds.
    for (const side of [-1, 1]) {
      const delay = side < 0 ? .57 : 1.16;
      const cycle = side < 0 ? 1.68 : 1.95;
      for (const [lag, radius, offset, distance] of spill) {
        const u = ((age - delay - lag) % cycle) / (.78 + distance * .005);
        if (u <= 0 || u >= 1) continue;
        const x = 34 + 21 * sin(min(1, u * 2) * PI / 2) - 8 * ease((u - .48) * 2);
        const y = 374 + distance * (side < 0 ? 1 : .83) * u * u;
        const r = radius * ease(u * 4) * ease((1 - u) * 4);
        bead(p, side * (x + offset + 2 * sin(age * 6)), y, r, color, deep, light);
      }
    }
    p.restore();
  }

  // Let airborne bubbles finish popping even after the foam has settled.
  function effervescence(p, age, palette) {
    const light = palette[2];
    const lastLift = (until - started) / 1000 - 1.08;
    for (let i = 0; i < 8; i++) {
      const period = 1.42 + .17 * sin(i * 7);
      const elapsed = age - .55 - i * .16;
      if (elapsed < 0) continue;
      const cycle = Math.floor(elapsed / period);
      const life = .86 + .21 * cos(i * 3 + cycle);
      const airborne = elapsed % period;
      if (airborne >= life || age - airborne > lastLift) continue;
      const u = airborne / life;
      const seed = i * 4.7 + cycle * 2.4;
      const x = sin(seed) * (25 + 48 * u) + 8 * sin(7 * u + seed);
      const y = 362 - (1.25 * u - .25 * u * u) * (62 + 45 * cos(seed * 2) ** 2);
      const r = (6 + 10 * sin(seed * 1.3) ** 2) * ease(u * 4);
      if (u < .81) {
        bead(p, x, y, r * (1 + .14 * ease((u - .68) / .13)), ...palette);
      } else {
        const pop = (u - .81) / .19;
        p.save();
        p.globalAlpha = 1 - ease(pop);
        p.strokeStyle = light;
        p.lineWidth = 2 * (1 - pop);
        p.beginPath();
        p.arc(x, y, r * (1.1 + .52 * pop), 0, TAU);
        p.stroke();
        p.fillStyle = light;
        for (let j = 0; j < 5; j++) {
          const angle = seed + j * TAU / 5;
          const d = r * (1 + pop * (1.4 + .6 * sin(j * 3)));
          p.beginPath();
          p.arc(x + d * cos(angle), y + d * sin(angle), 2.8 * (1 - pop), 0, TAU);
          p.fill();
        }
        p.restore();
      }
    }
  }

  function overflow(p, t, age, swell, palette) {
    const [color, , light] = palette;
    const head = ease((swell - .84) / .16);
    const top = 572 - 177 * swell;
    const clock = t * 1.97 + agitation * PI;
    const swash = x => (1 - .75 * swell) * (7.6 * sin(x / 38 + clock) + 2 * cos(x / 21 - clock * .72));
    const width = clamp(39 + (top - 461) * .54, 39, 104);
    p.save();
    p.translate(1513, 0);
    halo(p, 0, 643, 198, 179, color, .32 + .19 * swell);
    halo(p, 0, 728, 174, 34, color, .26 + .31 * swell);
    halo(p, 0, 789, 133, 45, color, .42 * swell);
    potion(p, glassInside, 0, top, 723, 145, width, swash, palette, 1.1, crest => {
      // Fine streams rise from the hot base and converge toward the neck.
      if (swell > 0) {
        p.save();
        p.globalAlpha = .83 * swell;
        p.fillStyle = light;
        p.beginPath();
        for (let i = 0; i < 32; i++) {
          const u = (i * .618 + agitation * (.85 + .27 * sin(i * 2))) % 1;
          const y = 708 - u * (702 - top);
          const x = (12 + 76 * (1 - u) ** 2) * sin(i * 13) + 6 * sin(clock + u * 15 + i);
          const r = (1.3 + i % 3) * sin(u * PI);
          p.moveTo(x + r, y);
          p.arc(x, y, r, 0, TAU);
        }
        p.fill();
        p.restore();
      }
      const float = t * .285 + agitation * .5;
      for (let i = 0; i < 20; i++) {
        const f = (i * .618 + float + .064 * sin(i * 3.9 + float * 4)) % 1;
        const y = 705 - (705 - top) * f;
        const r = [7, 11, 5, 15, 8, 20, 6, 5, 13, 6, 8, 5, 18, 4, 14, 9, 7, 21, 6, 8][i] * (.48 + .82 * f) * ease(f * 9) * ease((1 - f) * 6);
        const x = ([.24, -.87, .52, -.14, .64, -.49, .87, -.33, .12, -.68, .81, -.1, .46, -.8, .6, -.15, .86, .24, -.44, -.58][i]) * (clamp(31 + (y - 451) * .47, 31, 120) - r) + 5 * sin(clock + i);
        bead(p, x, y, r, ...palette);
      }
      for (let j = 0; j < 7 && head < 1; j++) {
        const x = width * ((j - 3) * .235 + .044 * sin(.93 * clock + j));
        const f = (j * .616 + .16 * t + .5 * agitation) % 1;
        const r = (9 + (j * 7) % 14) * sin(f * PI) ** 1.4 * (1 - head);
        bead(p, x, crest(x) + 3 - r * .33, r, ...palette);
      }
      const sheen = p.createLinearGradient(0, 409, 0, 705);
      sheen.addColorStop(0, '#ffffff8e');
      sheen.addColorStop(.25, '#ffffff58');
      sheen.addColorStop(.5, '#fffbe8cb');
      sheen.addColorStop(.98, '#ffffed00');
      p.fillStyle = sheen;
      p.fill(gleams);
      p.beginPath();
      p.moveTo(-132, 653);
      p.bezierCurveTo(-142, 711, -79, 709, 3, 713);
      const reflection = p.createLinearGradient(-136, 0, 3, 0);
      reflection.addColorStop(0, light + '00');
      reflection.addColorStop(.24, light + 'ad');
      reflection.addColorStop(1, light + '00');
      p.strokeStyle = reflection;
      p.lineWidth = 4;
      p.stroke();
    });
    if (head > 0) fizz(p, age, head, palette);
    if (age > .55) effervescence(p, age, palette);
    p.restore();
  }

  // Align the hot ring, the indicator and its reflected glow with the painted burner.
  function burner(power) {
    ctx.save();
    ctx.globalAlpha = power;
    ctx.translate(1513, 0);
    ctx.scale(887 / 977, 887 / 977);
    ctx.translate(3, 0);
    const red = ctx.createRadialGradient(0, 0, 5, 0, 0, 100);
    red.addColorStop(0, '#ff501cd4');
    red.addColorStop(.54, '#ff142a8c');
    red.addColorStop(1, '#ff003000');
    function glow(y, width, height) {
      ctx.save();
      ctx.translate(0, y);
      ctx.scale(width / 100, height / 100);
      ctx.fillStyle = red;
      ctx.fillRect(-100, -100, 200, 200);
      ctx.restore();
    }
    glow(809, 215, 62);
    ctx.beginPath();
    ctx.ellipse(0, 801, 174, 18, 0, 0, Math.PI);
    ctx.strokeStyle = '#ff2530';
    ctx.lineWidth = 12;
    ctx.shadowColor = '#ff1127';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.strokeStyle = '#ffe396';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.shadowBlur = 0;
    glow(856, 115, 40);
    ctx.beginPath();
    ctx.moveTo(-45, 856);
    ctx.lineTo(45, 856);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ff1533';
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.strokeStyle = '#ff7950';
    ctx.lineWidth = 15;
    ctx.stroke();
    ctx.strokeStyle = '#ffe7a8';
    ctx.lineWidth = 6;
    ctx.stroke();
    glow(906, 108, 27);
    ctx.restore();
  }

  const hero = stage.closest('.studio-hero');
  const spark = scene.querySelector('.circuit-spark');
  // The 4.58s bubbling clip fades from 3.4s. Use one heat envelope for the
  // burner, rise, foam and cooldown, even when a tap extends an active boil.
  const boilTime = 4580;
  let frame, timer, started = 0, until = 0, previous = 0;
  let changed = 0, heat = 0, residual = 0, agitation = 0;
  let phase = 0, colors = mixtures[0], from = colors, target = colors;
  let pending = false;

  // Wait for the monitor to zoom out, then carry its charge to the flask.
  function discharge(now) {
    const u = clamp(1 + (now - started) / 820);
    const point = k => [647 + 866 * k, 310 + 100 * k - 292 * sin(PI * k)];
    const [x, y] = point(u);
    const tail = point(max(0, u - .09));
    const middle = point(max(0, u - .045));
    spark.setAttribute('opacity', ease(u * 8) * ease((1 - u) * 8));
    spark.firstElementChild.setAttribute('d', 'M' + tail + ' Q' + middle + ' ' + x + ',' + y);
    spark.lastElementChild.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    if (now >= started) {
      pending = false;
      window.playSiteSound?.('bubbles');
    }
  }

  function interpolate(a, b, progress) {
    const f = ease(progress);
    return b.map((ink, i) => blend(a[i], ink, f));
  }

  function pause() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  }

  function tick(now) {
    const hot = until > now;
    const t = still.matches ? 0 : now / 1000;
    const age = hot ? max(0, now - started) / 1000 : 0;
    const dt = previous ? clamp(now - previous, 0, 100) : 0;
    if (pending) discharge(now);
    if (hot) {
      const rise = residual + (1 - residual) * ease((now - changed) / 570);
      heat = still.matches ? 1 : rise * ease((until - now) / 1180);
      agitation += dt * heat / 1000;
      colors = still.matches || now - changed >= 420 ? target : interpolate(from, target, (now - changed) / 420);
    } else if (!still.matches) {
      // Drift through neighboring colors only while the experiment is visible.
      phase = (phase + dt / 3600) % mixtures.length;
      const i = Math.floor(phase);
      colors = interpolate(mixtures[i], mixtures[(i + 1) % mixtures.length], phase - i);
    }
    previous = now;

    rear.clearRect(100, 280, 380, 320);
    ctx.clearRect(1273, 220, 480, 667);
    distill(rear, t);
    if (hot) burner(heat);
    else {
      heat = 0;
      trigger.classList.remove('reacting');
    }
    overflow(ctx, t, still.matches ? .88 : age, heat, colors);

    if (still.matches) {
      if (hot) timer = setTimeout(sync, until - now + 1);
    } else if (hot) {
      frame = requestAnimationFrame(tick);
    } else {
      timer = setTimeout(() => { frame = requestAnimationFrame(tick); }, 32);
    }
  }

  function sync() {
    pause();
    const hidden = document.hidden || hero.classList.contains('at-rest') || stage.classList.contains('playing');
    if (pending && (hidden || still.matches)) {
      spark.setAttribute('opacity', 0);
      pending = false;
      started = changed = performance.now();
      until = started + boilTime;
    }
    if (hidden) {
      previous = 0;
      return;
    }
    tick(performance.now());
  }

  function heatFlask(level) {
    const now = performance.now();
    pending = Boolean(level && !still.matches && spark);
    if (!pending) window.playSiteSound?.('bubbles');
    trigger.querySelector('.play-hint').getAnimations().forEach(animation => animation.cancel());
    from = colors;
    // Compare against the visible liquid as well as the last destination.
    // A second tap can arrive before the first transition has finished.
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const current = rgb(colors[0]);
    const options = mixtures.filter(palette => palette !== target &&
      Math.hypot(...rgb(palette[0]).map((v, i) => v - current[i])) > 100);
    const earned = level && mixtures[(level - 1) % mixtures.length];
    target = options.includes(earned) ? earned : options[Math.floor(Math.random() * options.length)];
    phase = mixtures.indexOf(target);
    if (spark) {
      spark.setAttribute('opacity', 0);
      spark.setAttribute('color', target[0]);
    }
    changed = now + (pending ? 1250 : 0);
    residual = pending || now >= until ? 0 : heat;
    if (!residual) started = changed;
    until = changed + boilTime;
    trigger.classList.add('reacting');
    sync();
  }

  trigger.addEventListener('click', () => heatFlask());
  stage.addEventListener('circuit-powered', event => heatFlask(event.detail?.level));
  const visibility = new MutationObserver(sync);
  for (const element of [hero, stage]) {
    visibility.observe(element, { attributes: true, attributeFilter: ['class'] });
  }
  still.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', sync);
  sync();
})();
