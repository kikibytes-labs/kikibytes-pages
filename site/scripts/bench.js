// The screen and case move together. The original coil stays visible throughout the hop.
function benchScope(glassware) {
  const meter = document.createElement('div');
  meter.className = 'meter';
  meter.setAttribute('aria-hidden', 'true');
  const device = document.createElement('div');
  device.className = 'scope-case';
  meter.append(device);
  glassware.append(meter);
  const trace = oscilloscope(device);

  const ns = 'http://www.w3.org/2000/svg';
  const arc = document.createElementNS(ns, 'svg');
  arc.classList.add('coil-arc');
  arc.setAttribute('viewBox', '0 0 200 180');
  arc.setAttribute('preserveAspectRatio', 'none');
  for (const line of [
    'M123 134L108 138 94 157 89 153 79 168 60 166 43 159 44 148 34 143 36 128 32 121 44 106 50 107 60 96 75 99 79 93 99 97',
    'M99 97L82 73 96 75 68 36 70 56 52 47',
    'M98 97L76 96 57 82 64 94 34 92 20 80'
  ]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', line);
    path.setAttribute('pathLength', '100');
    arc.append(path);
  }
  meter.append(arc);

  const socket = document.createElement('div');
  socket.className = 'socket';
  meter.append(socket);
  const sparks = Array.from({ length: 8 }, () => {
    const spark = document.createElement('i');
    socket.append(spark);
    return spark;
  });
  const settle = () => meter.classList.remove('surge');
  device.addEventListener('animationend', event => {
    if (event.target === device) settle();
  });
  device.addEventListener('animationcancel', event => {
    if (event.target === device) settle();
  });
  reducedMotionQuery.addEventListener('change', () => {
    settle();
    for (const spark of sparks) spark.getAnimations().forEach(animation => animation.cancel());
  });
  addIllustrationButton(glassware, 'zap', 'Power surge', () => {
    if (meter.classList.contains('surge')) return 'Zap!';
    window.playSiteSound?.('shock');
    if (reducedMotionQuery.matches) return 'Zap!';
    meter.classList.add('surge');
    // Sparks leave the plug in a fan, then fall under gravity.
    sparks.forEach((spark, i) => {
      const angle = (-135 + 23 * i) * Math.PI / 180;
      const reach = 52 + (i * 29) % 70;
      const dx = Math.sin(angle) * reach;
      const dy = -Math.cos(angle) * reach;
      const frames = Array.from({ length: 9 }, (_, j) => {
        const t = j / 8;
        const turn = Math.atan2(dx, -(dy + 115 * t));
        return {
          transform: 'translate(' + (dx * t) + '%, ' + ((dy + 57 * t) * t) + '%) rotate(' + turn + 'rad) scale(' + (1.15 - .9 * t) + ')',
          opacity: Math.min(1, t * 8, (1 - t) * 3)
        };
      });
      spark.animate(frames, { delay: 136 + i % 3 * 53, duration: 360 + i % 4 * 52 });
    });
    return 'Zap!';
  });
  return trace;
}

// Keep the small plumes attached to the four painted rims, even on narrow screens.
for (const bench of document.querySelectorAll('.lab-bench')) {
  if (!Element.prototype.animate) continue;
  const glassware = document.createElement('div');
  glassware.className = 'glassware';
  bench.append(glassware);
  const fizz = document.createElement('div');
  fizz.className = 'fizz';
  fizz.setAttribute('aria-hidden', 'true');
  glassware.append(fizz);

  const idle = [benchScope(glassware)];

  function bubble(source, index, delay) {
    const bead = document.createElement('i');
    source.append(bead);
    const flask = source === fizz.firstElementChild;
    const size = (.68 + (index * 7 % 5) * .13) * (flask ? 1 : .77);
    const reach = (flask ? 1 : .78) * (.7 + (index * 3 % 7) * .055);
    const drift = (index % 2 ? 1 : -1) * (.6 + index * 7 % 4 * .37);
    const frames = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const x = drift * t * (1 + .52 * Math.sin(t * 6 + index));
      const y = -reach * t * (1.22 - .22 * t);
      const scale = size * (.34 + .7 * Math.sin(t * 1.65));
      return {
        transform: 'translate(' + x + 'vw, calc(clamp(30px, 9vw, 160px) * ' + y + ')) scale(' + scale + ')',
        opacity: Math.min(1, t * 7, (1 - t) * 3.5) * .72
      };
    });
    const duration = 3450 + index % 5 * 360;
    const flight = bead.animate(frames, {
      duration, delay: -duration * delay,
      iterations: Infinity
    });
    idle.push(flight);
  }

  const sources = [4, 2, 2, 2].map((count, n) => {
    const source = document.createElement('span');
    fizz.append(source);
    for (let i = 0; i < count; i++) {
      bubble(source, i + n * 3, (i + .3 + n * .34) / count);
    }
    return source;
  });

  const syncMix = mixColors(glassware, sources);
  let visible = !('IntersectionObserver' in window);
  function syncBench() {
    const rest = reducedMotionQuery.matches || !visible || document.hidden;
    for (const motion of idle) {
      if (rest) motion.pause();
      else motion.play();
    }
    syncMix(rest);
  }
  if ('IntersectionObserver' in window) {
    // The upper half of the artwork is transparent. Start the bubbles
    // just before their highest point scrolls into the viewport.
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncBench();
    }, { rootMargin: '0px 0px 24px' }).observe(glassware.querySelector('.mix') || glassware);
  }
  reducedMotionQuery.addEventListener('change', syncBench);
  document.addEventListener('visibilitychange', syncBench);
  syncBench();
}

// Paint only the left side of the bench, in the same coordinates as the glassware.
function flaskBurst(glassware, hue, burstAt) {
  const layer = document.createElement('canvas');
  layer.className = 'boom';
  layer.setAttribute('aria-hidden', 'true');
  const { width, height } = glassware.getBoundingClientRect();
  const scale = Math.min(2, Math.max(1, Math.ceil(width * window.devicePixelRatio / 2172)));
  // The bench is shallower on wide displays. Keep the type proportional.
  const letterHeight = Math.max(1, Math.min(1.48, width / (3 * height)));
  layer.width = 520 * scale;
  layer.height = 640 * scale;
  const ctx = layer.getContext('2d');
  if (!ctx) return () => {};
  ctx.scale(scale, scale);
  ctx.translate(0, 16);
  ctx.lineCap = ctx.lineJoin = 'round';
  glassware.append(layer);

  const clamp = n => Math.max(0, Math.min(1, n));
  const rise = n => 1 - (1 - clamp(n)) ** 3;
  const wave = (t, start, end) => {
    const p = clamp((t - start) / (end - start));
    return p * p * (3 - 2 * p);
  };
  const shade = (offset, light, alpha = 1) => 'hsl(' + (hue + offset) + ' 100% ' + light + '% / ' + alpha + ')';
  const hot = shade(0, 72);
  const light = shade(-12, 88);
  const white = '#fffde7';
  const gold = '#ffd650';
  const tau = 2 * Math.PI;
  function glow(x, y, w, h, color, opacity) {
    if (opacity <= 0 || w <= 0 || h <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    ctx.globalAlpha *= opacity;
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, white);
    halo.addColorStop(.28, color);
    halo.addColorStop(1, shade(0, 65, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Each layer opens at a different rate around the flash.
  const rays = new Path2D('M-183 -61 Q-110 -42 -88 -53 L-121 -126 Q-62 -83 -36 -84 L-13 -158 L19 -91 Q51 -92 106 -146 L87 -70 L183 -104 L129 -36 L203 3 L116 22 L154 86 L62 65 L32 146 L-17 86 L-97 115 L-73 57 L-174 71 L-124 12 Z');
  const flame = new Path2D('M-157 -12 L-84 -37 L-91 -83 L-41 -61 L-31 -122 L15 -63 L74 -110 L55 -54 L146 -57 L100 -13 L170 26 L72 36 L85 78 L26 56 L20 108 L-24 52 L-94 79 L-74 32 L-141 49 L-92 5 Z');
  const core = new Path2D('M-99 -6 Q-131 -57 -58 -49 Q-21 -93 12 -49 Q68 -93 88 -39 Q143 -57 128 -11 Q155 27 101 29 Q90 61 45 40 Q15 79 -22 48 Q-70 71 -81 39 Q-141 53 -99 -6Z');

  const rim = shade(hue > 20 && hue < 60 ? -21 : 15, 54);
  const layers = [[rays, rim, light], [flame, hot, white], [core, white, white]];
  const letters = [-119, -52, 18, 94, 153];

  // The leading points travel faster than the core, then separate into embers.
  function detonate(age) {
    const expand = rise(age / .25);
    const cool = wave(age, .29, .81);
    const x = 189 + expand * 27;
    const y = 382 - 115 * expand - 76 * age;
    const flash = 1 - wave(age, .04, .24);
    const jet = 1 - wave(age, .09, .31);
    if (jet > 0) {
      glow(189, 384, 109, 64, hot, jet);
      glow(189, 382, 142, 9, light, jet);
      ctx.save();
      ctx.globalAlpha = jet;
      ctx.beginPath();
      ctx.moveTo(178, 385);
      ctx.quadraticCurveTo(180, 342, x - 61 * expand, y);
      ctx.lineTo(x + 49 * expand, y);
      ctx.quadraticCurveTo(199, 340, 198, 385);
      ctx.fillStyle = white;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    glow(0, 0, 116 + 96 * expand, 82 + 93 * expand, shade(0, 58), .9 * (1 - cool));
    ctx.scale(1, .85);
    if (age < .32) {
      const shock = rise(age / .32);
      ctx.globalAlpha = 1 - shock;
      ctx.beginPath();
      ctx.arc(0, 0, 202 * shock, 0, tau);
      ctx.strokeStyle = white;
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    layers.forEach(([path, fill, edge], i) => {
      const size = rise(age / (.21 + i * .052)) * (1 - cool * (.12 + i * .18));
      ctx.save();
      ctx.scale(size, size);
      ctx.rotate((.12 - .14 * i) * Math.sin(age * 8));
      ctx.globalAlpha = 1 - cool;
      ctx.fillStyle = fill;
      ctx.fill(path);
      ctx.lineWidth = i ? 3 : 5;
      ctx.strokeStyle = edge;
      ctx.stroke(path);
      ctx.restore();
    });
    glow(0, 0, 77 + 61 * expand, 52 + 66 * expand, white, flash);
    ctx.restore();

    // Each streak has its own launch speed and follows a short ballistic arc.
    for (let i = 0; i < 22; i++) {
      const t = clamp((age - .085 - (i % 4) * .036) / (.62 + i % 5 * .07));
      if (!t || t === 1) continue;
      const angle = i * tau / 22 + .17 * Math.sin(i * 9);
      const travel = (204 + i * 19 % 61) * (1 - (1 - t) ** 5);
      const dx = Math.cos(angle) * travel;
      const dy = Math.sin(angle) * travel;
      const tail = (1 - wave(t, .08, .54)) * .36;
      ctx.save();
      ctx.translate(x + dx * (dx < 0 ? .77 : 1), y + dy * (dy < 0 ? .74 : .5) + 157 * t * t);
      ctx.globalAlpha = wave(t, .05, .19) * (1 - wave(t, .55, 1));
      ctx.rotate(angle + t * t * 2.2);
      ctx.fillStyle = i % 3 === 0 ? gold : i % 3 === 1 ? light : hot;
      const width = (i % 3 + 2) * 1.45;
      ctx.beginPath();
      ctx.moveTo(-width - tail * travel, 0);
      ctx.lineTo(0, -width);
      ctx.lineTo(width * 1.65, 0);
      ctx.lineTo(0, width);
      ctx.fill();
      ctx.restore();
    }

    // Stagger the five landings so the word flexes with the shock wave.
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, letterHeight);
    ctx.rotate(-.13);
    ctx.font = '700 94px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = white;
    ctx.strokeStyle = '#23143d';
    for (let i = 0; i < letters.length; i++) {
      const t = age - .05 - i * .015;
      if (t <= 0 || t >= .77) continue;
      const pop = rise(t / .17);
      const bounce = Math.sin(30 * t) * Math.exp(-7 * t);
      const out = wave(t, .48, .77);
      ctx.save();
      ctx.globalAlpha = 1 - out;
      ctx.translate(letters[i] * (.78 + .22 * pop), 28 + 28 * (1 - pop) - 22 * bounce - 38 * out);
      const s = pop * (1 - .36 * out);
      ctx.scale(s * (1 - .10 * bounce), s * (1 + .32 * bounce));
      const letter = 'BOOM!'[i];
      ctx.lineWidth = 13;
      ctx.strokeText(letter, 0, 6);
      ctx.lineWidth = 10;
      ctx.strokeText(letter, 0, 0);
      ctx.fillText(letter, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  return t => {
    ctx.clearRect(0, -16, 520, 640);
    if (t >= burstAt) detonate(t - burstAt);
  };
}

// Paint all four vessels together. The front rail hides both the liquid and
// the bubbles between y=533 and y=547 in the 2172 × 724 illustration.
function benchLiquids(ctx) {
  const { halo, potion, bead } = labLiquid;
  const { sin, cos, PI, max, min, exp } = Math;
  const inside = new Path2D('M165 390H213V426L272 550Q288 593 189 593Q90 593 106 550L165 426Z');
  const reflection = new Path2D('M-20 429L-12 429L-56 564Q-63 571 -69 561Z M16 429L22 429L71 552Q76 565 61 574Q68 563 61 551Z');
  const ease = x => .5 - .5 * cos(PI * min(1, max(0, x)));
  function color(hue, lightness) {
    ctx.fillStyle = 'hsl(' + hue + ' 98% ' + lightness + '%)';
    return ctx.fillStyle;
  }

  const tubes = [316, 359.5, 403].map(x => ({
    x,
    mask: new Path2D('M' + (x - 12) + ' 478h24v98a12 12 0 0 1 -24 0Z')
  }));
  ctx.clip(new Path2D('M64 357h380v256H64ZM289 533h145v14H289Z'), 'evenodd');

  function shades(hue) {
    return [color(hue, 57), color(hue - 16, 43), color(hue + 9, 87)];
  }

  function tube({ x, mask }, index, hue, time, age) {
    const palette = shades(hue);
    const clock = time * (2.7 + index * .35) + index * 2.3;
    const mix = max(0, age - .065 * index);
    const lift = ease(mix / .43) * ease((.8 - mix) / .37);
    const top = 497 + 2.2 * sin(clock) - 11 * lift;
    const wave = u => 1.2 * sin(u * .13 + clock) + u * .32 * lift * sin(mix * 18);
    halo(ctx, x, 541, 21, 65, palette[0], .27);
    potion(ctx, mask, x, top, 588, 12, 12, wave, palette, .36, crest => {
      for (let i = 0; i < 6; i++) {
        const f = (i * .618 + index * .27 + time * (.43 + i % 3 * .086)) % 1;
        const r = (2.4 + (i + index) % 3) * ease(f * 9) * ease((1 - f) * 7);
        const lane = 4.8 * sin(i * 4.3 + index) + 1.9 * sin(clock + i + mix * 7);
        bead(ctx, lane, 582 - f * (582 - crest(lane)), r, ...palette);
      }
      ctx.fillStyle = '#ffffff57';
      ctx.fillRect(-9, top - 3, 2.2, 578 - top);
    });
  }

  return (hues, time, age = 0) => {
    ctx.clearRect(64, 357, 380, 256);
    tubes.forEach((vessel, i) => tube(vessel, i, hues[i + 1], time, age));
    const palette = shades(hues[0]);
    const [main, , light] = palette;
    const power = ease(age / .39) * ease((.9 - age) / .25);
    const surge = ease((age - .42) / .24) * ease((.86 - age) / .19);
    const recoil = max(0, age - .72);
    const bounce = sin(recoil * 25) * exp(-6 * recoil);
    const top = 500 - 21 * power - 87 * surge - 19 * bounce;
    const width = max(23, 24 + (top - 427) * .48);
    const wave = x => 4.2 * sin(x * .055 + time * 2.1) + 1.6 * cos(x * .08 - time * 3)
      + (12 * power + 23 * bounce) * sin(age * 16 + x * .034);
    halo(ctx, 189, 537, 112, 101, main, .39);
    halo(ctx, 189, 588, 96, 22, main, .48);
    if (surge) halo(ctx, 189, 390, 60, 32, light, surge * .78);
    potion(ctx, inside, 189, top, 593, 86, width, wave, palette, .74, crest => {
      for (let i = 0; i < 13; i++) {
        const f = (i * .618 + time * (.34 + i % 4 * .073)) % 1;
        const y = 583 - (583 - top) * f;
        const r = (3 + i * 7 % 10) * ease(f * 7) * ease((1 - f) * 6);
        const span = min(71, max(19, 21 + (y - 427) * .48)) - r;
        const x = span * (.88 * sin(i * 23) + .08 * sin(time * 4 + i));
        bead(ctx, x, y, r, ...palette);
      }
      for (let i = 0; i < 5; i++) {
        const x = width * ((i - 2) * .34 + .06 * sin(time * 2 + i));
        const r = (5 + i * 3 % 8) * sin(PI * ((time * .34 + i * .61) % 1)) ** 2;
        bead(ctx, x, crest(x) - r * .18, r, ...palette);
      }
      if (power) {
        ctx.strokeStyle = light;
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const f = (age * 1.8 + i / 3) % 1;
          const angle = age * 18 + i * 2.2;
          ctx.globalAlpha = power * sin(f * PI);
          ctx.beginPath();
          ctx.ellipse(0, 578 - (563 - top) * f, 72 - (72 - width) * f, 10, -.15, angle, angle + 2.7);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ffffff68';
      ctx.fill(reflection);
    });
  };
}

function mixColors(glassware, sources) {
  const canvas = document.createElement('canvas');
  canvas.className = 'bench-flask';
  canvas.width = 380;
  canvas.height = 256;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.Path2D) return () => {};
  ctx.translate(-64, -357);
  glassware.prepend(canvas);
  const pour = benchLiquids(ctx);
  let hues = [37, 204, 270, 165];
  let frame, driftTimer, last = 0, time = 0;
  let resting = true;

  function render() {
    pour(hues, time);
    sources.forEach((source, i) => {
      const hue = hues[i];
      const rim = hue < 8 || hue >= 305 ? 'pink' : hue < 72 ? 'gold' : hue < 138 ? 'lime'
        : hue < 185 ? 'mint' : hue < 236 ? 'blue' : 'violet';
      if (source.className !== rim) source.className = rim;
    });
  }

  // Keep the colors spaced apart as they move around the color wheel.
  function drift() {
    if (resting || frame) return;
    const now = performance.now();
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    hues = hues.map(hue => (hue + 360 - dt * 16.67) % 360);
    render();
    driftTimer = setTimeout(drift, 50);
  }

  function settle() {
    if (frame) window.playSiteSound?.stop('boom');
    cancelAnimationFrame(frame);
    frame = 0;
    glassware.classList.remove('mixing');
    glassware.querySelector('.boom')?.remove();
    last = 0;
    if (resting) render();
    else drift();
  }

  render();
  addIllustrationButton(glassware, 'mix', 'Mix colors', () => {
    if (frame) return 'Mixing';
    clearTimeout(driftTimer);
    // Pass each liquid to the next vessel, starting from its exact visible hue.
    const from = hues;
    hues = [from[3], from[0], from[1], from[2]];
    const burstAt = .65;
    window.playSiteSound?.('fizz');
    window.playSiteSound?.('boom', 1, burstAt);
    if (reducedMotionQuery.matches) {
      settle();
      return 'Mixed!';
    }
    glassware.classList.add('mixing');
    const paint = flaskBurst(glassware, hues[0], burstAt);
    const travel = hues.map((hue, i) => (hue - from[i] + 540) % 360 - 180);
    const start = performance.now();
    const before = time;
    function swirl(now) {
      const t = Math.max(0, (now - start) / 1000);
      time = before + t;
      if (t >= 1.68) return settle();
      const mixed = from.map((hue, i) => {
        const p = Math.max(0, Math.min(1, (t - i * .065) / burstAt));
        return hue + travel[i] * p * p * (3 - 2 * p);
      });
      pour(mixed, time, t);
      paint(t);
      frame = requestAnimationFrame(swirl);
    }
    frame = requestAnimationFrame(swirl);
    return 'Mixing';
  });
  return rest => {
    resting = rest;
    last = 0;
    clearTimeout(driftTimer);
    if (rest && frame) settle();
    else if (!rest) drift();
  };
}
