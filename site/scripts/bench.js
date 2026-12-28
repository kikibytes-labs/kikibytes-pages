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
  const simmer = liquidBubbles(glassware, '0 0 2172 724', [
    [190, 572, 505, 62, 43, 11, 9, '#ffd031'],
    [316, 581, 500, 6, 5, 5, 5, '#22dbff'],
    [360, 581, 500, 6, 5, 4, 6, '#be8aff'],
    [403, 581, 500, 6, 5, 5, 5, '#4cf8ff']
  ]);
  idle.push(...simmer);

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

  const finishMix = mixColors(glassware, sources);
  let visible = !('IntersectionObserver' in window);
  function syncBench() {
    const rest = reducedMotionQuery.matches || !visible || document.hidden;
    for (const motion of idle) {
      if (rest) motion.pause();
      else motion.play();
    }
    if (rest) finishMix();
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
  const highlight = new Path2D('M170 425L177 428L132 552L118 553Z');
  const vessel = new Path2D('M170 385H208V427L271 549Q284 589 189 589Q94 589 107 549L170 427Z');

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

  // A moving surface gathers in the middle and fires through the neck.
  // The two halves of the wave settle out of phase after the release.
  function pressure(t) {
    const power = wave(t, 0, .35) * (1 - wave(t, .65, .84));
    const launch = wave(t, .43, .68) * (1 - wave(t, .69, .82));
    const recoil = Math.max(0, t - .72);
    const ripple = Math.sin(recoil * 29) * Math.exp(-7 * recoil);
    const lift = 21 * power + 28 * Math.abs(ripple);
    const tilt = 20 * Math.sin(18 * t) * power + 24 * ripple;
    const top = 504 - lift;
    const tip = top - 102 * launch;
    const center = 189 + 22 * Math.cos(t * 17) * power * (1 - launch);
    const strength = wave(t, 0, .18) * (1 - wave(t, .83, 1.22));
    if (!strength) return;
    ctx.save();
    ctx.clip(vessel);
    ctx.globalAlpha = strength * .88;
    const foam = new Path2D();
    foam.moveTo(105, top - tilt);
    foam.bezierCurveTo(135, top - tilt * 1.6, center - 21, tip + 21 + tilt, center, tip);
    foam.bezierCurveTo(center + 19, tip - 21 - tilt, 213, top + tilt * 1.7, 265, top + tilt);
    const fluid = new Path2D(foam);
    fluid.lineTo(270, 562);
    fluid.lineTo(106, 562);
    fluid.closePath();
    const wash = ctx.createLinearGradient(0, tip, 0, 554);
    wash.addColorStop(0, light);
    wash.addColorStop(.26, shade(-7, 65, .83));
    wash.addColorStop(1, shade(10, 50, 0));
    ctx.fillStyle = wash;
    ctx.fill(fluid);
    ctx.strokeStyle = white;
    ctx.lineWidth = 3.6;
    ctx.stroke(foam);
    ctx.clip(fluid);
    for (let i = 0; i < 3; i++) {
      const turn = (t * 1.8 + i / 3) % 1;
      const y = 571 - turn * (96 + launch * 80);
      const r = 91 - (24 + 48 * launch) * turn;
      const angle = t * 18 + i * 2.2;
      ctx.beginPath();
      ctx.ellipse(189, y, r, 14, -.15, angle, angle + 2.7);
      ctx.globalAlpha = strength * Math.sin(turn * Math.PI) * .8;
      ctx.lineWidth = 9 - 5 * turn;
      ctx.strokeStyle = light;
      ctx.stroke();
      ctx.strokeStyle = white;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }
    ctx.globalAlpha = strength * .67;
    ctx.fillStyle = white;
    ctx.fill(highlight);
    ctx.restore();
    glow(center, Math.max(384, tip), 67, 40, hot, power * .54);
    glow(189, 575, 105, 34, light, power * .48);
  }

  // Each layer opens at a different rate around the flash.
  const rays = new Path2D('M-183 -61 Q-110 -42 -88 -53 L-121 -126 Q-62 -83 -36 -84 L-13 -158 L19 -91 Q51 -92 106 -146 L87 -70 L183 -104 L129 -36 L203 3 L116 22 L154 86 L62 65 L32 146 L-17 86 L-97 115 L-73 57 L-174 71 L-124 12 Z');
  const flame = new Path2D('M-157 -12 L-84 -37 L-91 -83 L-41 -61 L-31 -122 L15 -63 L74 -110 L55 -54 L146 -57 L100 -13 L170 26 L72 36 L85 78 L26 56 L20 108 L-24 52 L-94 79 L-74 32 L-141 49 L-92 5 Z');
  const core = new Path2D('M-99 -6 Q-131 -57 -58 -49 Q-21 -93 12 -49 Q68 -93 88 -39 Q143 -57 128 -11 Q155 27 101 29 Q90 61 45 40 Q15 79 -22 48 Q-70 71 -81 39 Q-141 53 -99 -6Z');

  const rim = shade(hue === 37 ? -21 : 15, 54);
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
    pressure(t);
    if (t >= burstAt) detonate(t - burstAt);
  };
}

// Recolor the painted liquid while leaving the highlights and the rack intact.
function mixColors(glassware, sources) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mixture';
  canvas.width = 380;
  canvas.height = 256;
  canvas.setAttribute('aria-hidden', 'true');
  const ink = canvas.getContext('2d');
  if (!ink || !window.Path2D) return () => {};
  ink.translate(-64, -357);
  glassware.prepend(canvas);
  // Trace the meniscus, including the larger painted bubbles above the surface.
  const glasses = [
    new Path2D('M127 496Q141 491 161 493Q167 483 179 492L198 490Q202 477 216 477Q231 478 234 490Q241 489 248 494L276 551Q294 595 189 593Q84 595 102 551Z'),
    ...[316, 359, 403].map(x => new Path2D('M' + (x - 13) + ' 494q13 -5 26 0v81a13 13 0 0 1 -26 0Z'))
  ];
  // A separate, softer reflection fades out before the neck. Leave the clear rims alone.
  const reflection = new Path2D('M158 426H219L283 547Q291 568 275 587Q292 591 292 598Q256 607 189 607Q120 607 86 598Q86 591 103 587Q86 567 95 545Z');
  reflection.addPath(glasses[0]);
  for (const [x, y, r] of [[199, 450, 4], [192, 467, 7], [179, 480, 4]]) {
    glasses[0].moveTo(x + r, y);
    glasses[0].arc(x, y, r, 0, 2 * Math.PI);
  }
  const rack = new Path2D('M64 357h380v256H64ZM289 533h145v14H289Z');
  ink.clip(rack, 'evenodd');
  const orders = [
    ['gold', 'blue', 'violet', 'mint'],
    ['violet', 'gold', 'mint', 'blue'],
    ['mint', 'violet', 'blue', 'gold'],
    ['blue', 'mint', 'gold', 'violet']
  ];
  const colors = { gold: '#ff9614', blue: '#009dff', violet: '#a84aff', mint: '#00f3c4' };
  const bubbles = [...glassware.querySelectorAll('.liquid circle')];
  let current = 0;
  let frame;

  // The canvas only supplies hue. The original art supplies the shading, glass and reflections.
  const hues = { gold: 37, blue: 204, violet: 270, mint: 165 };
  const original = [39, 190, 256, 190];
  function draw(from, to, t) {
    ink.clearRect(64, 357, 380, 256);
    if (!to && t === 1) return;
    glasses.forEach((shape, i) => {
      const u = Math.max(0, Math.min(1, (t - i * .07) / .79));
      const p = u * u * (3 - 2 * u);
      const strength = Math.sin(p * Math.PI);
      const x = [189, 316, 359, 403][i];
      const r = i ? 15 : 90;
      const start = from ? hues[orders[from][i]] : original[i];
      const end = to ? hues[orders[to][i]] : original[i];
      const travel = (end - start + 540) % 360 - 180;
      const hue = start + p * travel;
      const phase = 9 * p;
      const tint = offset => 'hsl(' + (hue + offset * strength) + ' 96% 55%)';
      // Turn the gradient as the liquids mix, easing into one even color.
      const dx = r * Math.cos(phase);
      const dy = 52 * Math.sin(phase);
      const color = ink.createLinearGradient(x - dx, 539 - dy, x + dx, 539 + dy);
      color.addColorStop(0, tint(-21));
      color.addColorStop(.5, tint(0));
      color.addColorStop(1, tint(21));
      const opacity = from === 0 ? Math.min(1, u * 4) : to === 0 ? Math.min(1, (1 - u) * 4) : 1;
      if (i === 0) {
        const glow = ink.createLinearGradient(0, 426, 0, 608);
        glow.addColorStop(0, 'hsla(' + hue + ', 18%, 55%, 0)');
        glow.addColorStop(.26, 'hsla(' + hue + ', 32%, 55%, .87)');
        glow.addColorStop(.4, 'hsl(' + hue + ' 49% 55%)');
        glow.addColorStop(.93, 'hsl(' + hue + ' 58% 55%)');
        glow.addColorStop(1, 'hsl(' + hue + ' 32% 55%)');
        ink.save();
        ink.fillStyle = glow;
        ink.globalAlpha = opacity;
        ink.fill(reflection, 'evenodd');
        ink.restore();
      }
      ink.save();
      ink.clip(shape);
      ink.globalAlpha = opacity;
      ink.fillStyle = color;
      ink.fillRect(64, 357, 380, 256);
      ink.restore();
    });
  }

  function tint() {
    const next = orders[current];
    sources.forEach((source, i) => { source.className = next[i]; });
    for (const bubble of bubbles) bubble.setAttribute('fill', colors[next[bubble.dataset.vessel]]);
  }

  function settle() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    glassware.classList.remove('mixing');
    window.playSiteSound?.stop('boom');
    glassware.querySelector('.boom')?.remove();
    tint();
    draw(0, current, 1);
  }

  addIllustrationButton(glassware, 'mix', 'Mix colors', button => {
    if (frame) return 'Mixing';
    const burstAt = .65;
    window.playSiteSound?.('fizz');
    window.playSiteSound?.('boom', 1, burstAt);
    const from = current;
    current = (current + 1) % orders.length;
    const next = orders[current];
    button.setAttribute('aria-label', 'Mix colors. The flask is now ' + next[0]);
    if (reducedMotionQuery.matches) {
      tint();
      draw(0, current, 1);
      return 'Mixed!';
    }
    glassware.classList.add('mixing');
    const paint = flaskBurst(glassware, hues[next[0]], burstAt);
    const start = performance.now();
    let blended = false;
    function swirl(now) {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= 1.68) return settle();
      if (!blended) {
        draw(from, current, Math.min(t / .82, 1));
        if (t >= .82) {
          blended = true;
          tint();
        }
      }
      paint(t);
      frame = requestAnimationFrame(swirl);
    }
    frame = requestAnimationFrame(swirl);
    return 'Mixing';
  });
  return settle;
}
