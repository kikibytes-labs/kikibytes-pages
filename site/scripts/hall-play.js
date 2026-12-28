// The painting and sample card still work as a static introduction without scripting.
(() => {
  const root = document.querySelector('.game-site')?.shadowRoot ?? document;
  const guide = root.querySelector('.hall-guide');
  if (!guide) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const painting = guide.querySelector('.welcome-painting');
  const holder = painting?.querySelector('.lucky-seven');
  if (holder) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) enableRainbow(ctx);
  }

  function glint(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size * .8, size);
    ctx.fillStyle = '#fffdeb';
    ctx.beginPath();
    ctx.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(.07, -.07, 1, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // One visibility-aware clock for both the window and the idle 7.
  function glimmerRainbow(drawSeven) {
    const sky = document.createElement('canvas');
    sky.width = 320;
    sky.height = 180;
    const ctx = sky.getContext('2d');
    if (!ctx) return;
    sky.className = 'window-sky';
    sky.setAttribute('aria-hidden', 'true');
    painting.querySelector('.lucky-bottle').before(sky);
    ctx.translate(-980, 0);
    const panes = new Path2D('M1019 82 L1099 75 V158 H1019 Z M1115 73 L1192 67 V162 H1115 Z M1209 65 L1234 62 Q1264 92 1279 142 L1209 157 Z');

    function draw(t) {
      ctx.clearRect(980, 0, 320, 180);
      ctx.save();
      ctx.clip(panes);
      const sweep = t % 6.5 / 4.5;
      if (sweep < 1) {
        const x = 988 + 264 * sweep;
        const y = 101 + .00275 * (x - 1086) ** 2;
        const light = ctx.createRadialGradient(x, y, 0, x, y, 31);
        light.addColorStop(0, '#fffddce6');
        light.addColorStop(.4, '#fff6bd75');
        light.addColorStop(1, '#fff0ad00');
        ctx.fillStyle = light;
        ctx.fillRect(x - 31, y - 31, 62, 62);
        for (const [px, py] of [[1038, 108], [1081, 96], [1133, 105], [1179, 123], [1218, 148]]) {
          const size = 12 * Math.max(0, 1 - Math.abs(x - px) / 24) ** 2;
          if (size) glint(ctx, px, py, size);
        }
      }
      ctx.restore();
    }

    let visible = true;
    let frame;
    let last = 0;
    let elapsed = 0;
    function tick(now) {
      if (now - last >= 40) {
        draw(now / 1000);
        elapsed += Math.min(100, now - last) / 1000;
        drawSeven?.(elapsed);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      sky.hidden = reduced.matches;
      if (visible && !sky.hidden && !document.hidden) frame = requestAnimationFrame(tick);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      }).observe(painting);
    }
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
  }
  if (!holder && painting?.querySelector('.lucky-bottle')) glimmerRainbow();

  function enableRainbow(ctx) {
    const { canvas } = ctx;
    canvas.width = 1360;
    canvas.height = 544;
    canvas.className = 'rainbow-trail';
    canvas.setAttribute('aria-hidden', 'true');
    painting.insertBefore(canvas, holder);
    const button = document.createElement('button');
    button.type = 'button';
    holder.append(button);

    const picture = painting.querySelector('img');
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'lucky-dauber';
    const hint = document.createElement('span');
    hint.className = 'play-hint';
    hint.setAttribute('aria-hidden', 'true');
    marker.append(hint);
    const status = document.createElement('span');
    status.className = 'hall-reader';
    status.setAttribute('role', 'status');
    painting.append(marker, status);

    // All positions are in the original painting's 1360 by 544 coordinates.
    const colors = ['#ff466c', '#ff9427', '#ffef45', '#61fa74', '#27efff', '#5085ff', '#bf69ff'];
    const turn = 2 * Math.PI;
    const clamp = t => Math.max(0, Math.min(1, t));
    const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
    const steps = 180;
    const bottleX = 1360 * parseFloat(getComputedStyle(painting).getPropertyValue('--bottle-x') || '92.2') / 100;
    const outbound = samplePath(`M469 253 C475 93 620 22 765 71 S923 166 1015 121 C1096 80 1146 122 ${bottleX} 246`);
    const returning = samplePath(`M${bottleX} 246 C1148 40 966 -28 849 136`);
    function samplePath(d) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      const length = path.getTotalLength();
      return Array.from({ length: steps + 1 }, (_, i) => {
        const distance = i * length / steps;
        const { x, y } = path.getPointAtLength(distance);
        const a = path.getPointAtLength(distance - 1);
        const b = path.getPointAtLength(distance + 1);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        return { x, y, nx: -Math.sin(angle), ny: Math.cos(angle) };
      });
    }

    function glow(x, y, radius, color) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, color);
      light.addColorStop(1, color + '00');
      ctx.fillStyle = light;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Stagger a few gold flecks around the exposed rim, above Lucky’s fingers.
    // The rainbow takes over this same canvas the instant the ball is pressed.
    const flecks = [
      [460, 266, 19, 0], [437, 286, 10, .38], [560, 269, 16, .9],
      [581, 291, 9, 1.22], [426, 318, 16, 1.82], [438, 302, 8, 2.08],
      [506, 244, 13, 2.6], [585, 363, 18, 3.17], [591, 339, 9, 3.5]
    ];
    let nextSwirl = 2.5;
    function sparkleSeven(time) {
      if (painting.classList.contains('rainbow-active') || pouring) {
        nextSwirl = time + 9;
        return;
      }
      ctx.clearRect(355, 170, 310, 250);
      if (time >= nextSwirl) {
        const progress = (time - nextSwirl) / 3.6;
        if (progress < 1) swirl(progress);
        else nextSwirl = time + 10 + Math.random() * 5;
      }
      for (const [x, y, size, delay] of flecks) {
        const progress = ((time + 4.85 - delay) % 4.4) / 1.5;
        if (progress >= 1) continue;
        const pulse = Math.sin(progress * Math.PI);
        ctx.save();
        ctx.translate(x + (x - 510) * .17 * progress, y + 6 - 24 * progress);
        ctx.globalAlpha = pulse * .84;
        glow(0, 0, size * 1.85, '#ffba31');
        ctx.rotate((progress - .5) * .8);
        ctx.globalAlpha = pulse;
        glint(ctx, 0, 0, size * pulse);
        ctx.restore();
      }
    }

    function clipBall() {
      // Follow the rim and the three curled fingers. Leave the printed 7 clear.
      ctx.beginPath();
      ctx.arc(510, 331, 90, 2.73, turn + 1.09);
      ctx.bezierCurveTo(542, 395, 523, 396, 511, 412);
      ctx.bezierCurveTo(508, 377, 479, 372, 465, 391);
      ctx.bezierCurveTo(462, 368, 445, 357, 428, 367);
      ctx.closePath();
      ctx.moveTo(578, 325);
      ctx.ellipse(520, 325, 58, 57, 0, 0, turn);
      ctx.clip('evenodd');
    }

    // Bend the spectrum more sharply near the edge of the sphere. Build this
    // small translucent wash once, then turn it under the painted reflections.
    let marble;
    function makeMarble() {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 180;
      const paint = tile.getContext('2d');
      const pixels = paint.createImageData(180, 180);
      const spectrum = colors.map(color => color.slice(1).match(/../g).map(pair => parseInt(pair, 16)));
      for (let y = 0; y < 180; y++) {
        for (let x = 0; x < 180; x++) {
          const dx = x - 89.5, dy = y - 89.5;
          const radius = Math.hypot(dx, dy) / 90;
          if (radius >= 1 || radius < .48) continue;
          const depth = Math.sqrt(1 - radius * radius);
          const phase = Math.atan2(dy, dx) / turn + .32 * depth;
          const hue = ((1 + phase) % 1) * spectrum.length;
          const band = Math.floor(hue);
          const low = spectrum[band], high = spectrum[(band + 1) % spectrum.length];
          const offset = (y * 180 + x) * 4;
          for (let c = 0; c < 3; c++) {
            pixels.data[offset + c] = low[c] + (high[c] - low[c]) * (hue - band);
          }
          const curl = Math.cos(turn * (2 * phase + .6 * depth));
          const edge = ease((1 - radius) * 12) * ease((radius - .48) * 7);
          pixels.data[offset + 3] = 255 * edge * (.81 + .19 * curl);
        }
      }
      paint.putImageData(pixels, 0, 0);
      return tile;
    }

    function swirl(progress) {
      if (!picture.naturalWidth) return;
      marble ??= makeMarble();
      const power = ease(progress / .33) * ease((1 - progress) / .38);
      ctx.save();
      clipBall();
      ctx.drawImage(picture, 420, 241, 180, 180, 420, 241, 180, 180);
      ctx.translate(510, 331);
      ctx.rotate(turn * (.65 * progress + .35 * ease(progress)));
      ctx.globalCompositeOperation = 'color';
      ctx.globalAlpha = power;
      ctx.drawImage(marble, -90, -90);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = .30 * power;
      ctx.drawImage(marble, -90, -90);
      ctx.restore();
    }

    function charge(power, angle) {
      if (power <= 0) return;
      ctx.save();
      ctx.globalAlpha = power;
      clipBall();
      const spectrum = ctx.createConicGradient
        ? ctx.createConicGradient(angle, 518, 325)
        : ctx.createLinearGradient(421, 300, 594, 360);
      [...colors, colors[0]].forEach((color, i) => spectrum.addColorStop(i / colors.length, color));
      ctx.fillStyle = spectrum;
      ctx.fillRect(417, 238, 186, 181);
      const shade = ctx.createRadialGradient(486, 282, 20, 510, 331, 92);
      shade.addColorStop(0, '#fffdddbb');
      shade.addColorStop(.35, '#fffddd00');
      shade.addColorStop(.47, '#2c075500');
      shade.addColorStop(.84, '#1c093f7a');
      shade.addColorStop(.95, '#260b5a33');
      shade.addColorStop(1, '#fff6ae99');
      ctx.fillStyle = shade;
      ctx.fillRect(417, 238, 186, 181);
      ctx.fillStyle = '#fffeeeb3';
      ctx.beginPath();
      ctx.ellipse(463, 270, 12, 5, -.75, 0, turn);
      ctx.moveTo(455, 284);
      ctx.ellipse(451, 284, 4, 3, -.75, 0, turn);
      ctx.fill();
      ctx.restore();

      ctx.globalAlpha = power;
      glow(469, 253, 64, '#fff38a');
      glint(ctx, 469, 253, 23 + 11 * power);
      glint(ctx, 485, 271, 9);
      ctx.globalAlpha = 1;
    }

    // A moving ribbon with tapered ends. The light passes behind the window bars.
    function ribbon(head, tail, time, curve = outbound) {
      const first = Math.round(steps * tail);
      const last = Math.round(steps * head);
      if (last <= first) return;
      ctx.save();
      if (curve === outbound) {
        ctx.beginPath();
        ctx.rect(0, 0, 1360, 544);
        ctx.rect(1100, 66, 12, 115);
        ctx.rect(1194, 62, 10, 116);
        ctx.rect(1112, 175, 82, 11);
        ctx.clip('evenodd');
      }
      ctx.lineJoin = 'round';
      function stripe(offset, width, color) {
        ctx.beginPath();
        for (let i = first; i <= last; i++) {
          const { x, y, nx, ny } = curve[i];
          const span = ease(Math.min(last - i, i - first) / 14);
          const shift = offset * span * (1 + .17 * Math.sin(i * .09 - time * 4));
          ctx.lineTo(x + shift * nx, y + shift * ny);
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.lineCap = 'round';
      for (let width = 42; width <= 72; width += 5) stripe(0, width, '#fff5aa0a');
      ctx.lineCap = 'butt';
      colors.forEach((color, i) => stripe((i - 3) * 5.3, 6.5, color));
      stripe(-3, 2, '#ffffffaa');
      for (let i = 3; i < steps; i += 6) {
        if (i < first || i > last) continue;
        const { x, y, nx, ny } = curve[i];
        const offset = Math.sin(i * 2.3) * (32 + 11 * Math.cos(time * 3 + i));
        glint(ctx, x + offset * nx, y + offset * ny, 6 + 6 * Math.sin(i + time * 8));
      }
      ctx.restore();
      const tip = curve[last];
      glow(tip.x, tip.y, 68, '#fff6b5');
      glint(ctx, tip.x, tip.y, 32);
    }

    // The sprites have transparent padding. Confine the drop and moving
    // highlights to the glass so nothing lands on the table below it.
    const glass = new Path2D('M-32 286 C-58 206 58 206 32 286 V290 Q50 298 49 326 Q37 392 49 465 V482 Q0 501 -49 482 V465 Q-37 392 -49 326 Q-50 298 -32 290 Z');
    function liquidEdge(rise, t, drop = false) {
      ctx.save();
      ctx.translate(bottleX, 0);
      ctx.clip(glass);
      if (drop) {
        const y = 246 + 231 * ease(t / .16);
        glow(0, y, 39, '#fff7ba');
        glint(ctx, 0, y, 16);
      } else {
        const y = 511 - 302 * rise;
        const width = y < 290 ? 28 : 42;
        ctx.globalAlpha = Math.sqrt(Math.sin(Math.PI * rise));
        ctx.save();
        ctx.translate(0, y);
        ctx.scale(1, .28);
        glow(0, 0, width * 1.35, '#fffbc4');
        ctx.restore();
        for (let i = -2; i <= 2; i++) {
          const phase = t * 13 + i * 2;
          glint(ctx, i * width * .36, y + 4 * Math.sin(phase), 6 + 5 * Math.cos(phase));
        }
      }
      ctx.restore();
    }

    function dauber(t) {
      if (t < 0) return;
      // Send a drop through the cap, then follow the rising edge of the
      // rainbow layer. The star only switches on once the cap is full.
      if (!filled && t < .8) {
        painting.classList.add('is-filling');
        liquidEdge(ease((t - .16) / .64), t, t < .16);
        return;
      }
      setFilled(true);
      const burst = t - .8;
      ctx.globalAlpha = ease(burst / .12) * (1 - ease((burst - .25) / .65));
      glow(bottleX, 358, 96, '#ffda26');
      glow(bottleX, 358, 43, '#fff9aa');
      ctx.fillStyle = '#fffde3';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        const r = i % 2 ? 10 : 20;
        ctx.lineTo(bottleX + Math.sin(a) * r, 358 - Math.cos(a) * r);
      }
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = i * turn / 12;
        const phase = clamp((burst - i % 3 * .055) / .72);
        const radius = 19 + (60 + i % 3 * 13) * (1 - (1 - phase) ** 3);
        glint(ctx, bottleX + radius * Math.cos(a), 358 + radius * Math.sin(a), 15 * Math.sin(Math.PI * phase));
      }
      ctx.globalAlpha = 1;
    }

    let filled;
    function setFilled(value) {
      if (filled === value) return;
      clearHint();
      filled = value;
      marker.classList.toggle('is-filled', filled);
      if (filled) document.dispatchEvent(new Event('lucky-filled'));
      marker.setAttribute('aria-label', filled ? 'Paint Lucky with the rainbow dauber' : 'Empty dauber. Use Lucky’s 7 to fill it');
      hint.textContent = filled ? 'Paint Lucky' : 'Fill with the 7';
      status.textContent = filled ? 'The star is glowing. Tap the dauber to paint Lucky.' : '';
    }

    // Shadow, midtone and highlight stops sampled from the game's troll charms.
    // Green uses the untouched painting, including its original reflections.
    const shades = {
      green:  [0x011500, 0x147801, 0x6cc50c, 0xddf93e, 0xfffee4],
      blue:   [0x020931, 0x0039af, 0x167ee9, 0x82d2ff, 0xe6faff],
      purple: [0x1a002e, 0x521979, 0xa657cb, 0xe9a2f6, 0xffedff],
      red:    [0x320001, 0x830201, 0xc00f0f, 0xec4e47, 0xffcdc0],
      pink:   [0x450325, 0xb11c5c, 0xf97eaf, 0xfcc1d9, 0xffeff7],
      orange: [0x481400, 0xc33e01, 0xf68209, 0xfbb622, 0xffefbc],
      yellow: [0x523100, 0xc48703, 0xfde21c, 0xfdf44d, 0xfffee0],
      brown:  [0x100200, 0x280b00, 0x5c2b09, 0xb0662a, 0xffbf77],
      grey:   [0x1f1c1a, 0x5c5a54, 0xa49f99, 0xe7e2da, 0xfffaf2],
      black:  [0x020102, 0x070706, 0x1d1d1c, 0x4f4d4c, 0xbfb8b4],
      white:  [0x554944, 0xa99d99, 0xe9e5e0, 0xfcfaf7, 0xffffff],
    };
    const rainbow = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];
    const palette = [...Object.keys(shades), 'rainbow'];
    let lastColor = 'green';
    let surface;
    let pouring;

    // Use the original brushwork as the value map. Limit the mask to Lucky's
    // greens so the glass, ball, gold trim and skin keep their original colors.
    function tint(name) {
      if (name === 'green') return null;
      const paint = canvas.cloneNode().getContext('2d');
      paint.clip(new Path2D('M650 0 H954 L970 82 Q1018 121 1019 199 L1030 192 L1025 218 L1033 213 L1034 257 L1041 249 L1030 298 L941 426 L961 458 L921 544 H549 L584 500 L537 493 L596 369 Q617 320 586 273 L557 145 L643 58 Z'));
      paint.drawImage(picture, 0, 0);
      const area = paint.getImageData(530, 0, 520, 544);
      const pixels = area.data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const x = i / 4 % 520, y = Math.floor(i / 4 / 520);
        // Include the sunlit tips, bow and shoulders in the wash. Keep the
        // narrower green range around the brass clovers and pendant.
        const hair = y < 192 || (x > 350 && y < 291) ||
          (x < 140 && y > 307 && y < 366) || (x > 300 && y > 390 && y < 422);
        const fabric = (y > 366 && y < 439 && x > 66 && x < 301) ||
          (y > 423 && y < 470 && x > 335 && x < 403) || (x < 90 && y > 497);
        const warmth = (g - r) / Math.max(1, g - b);
        const coverage = hair || fabric ? ease((warmth + .41) * 5) : ease((warmth + .12) * 7);
        pixels[i + 3] *= coverage * clamp((g - b) / 12);
        if (!pixels[i + 3]) continue;
        const value = (g + .55 * r + .4 * b) / (1.8 * 255) * 3.5;
        const stop = Math.floor(value);
        const mix = value - stop;
        let left = shades[name], right = left, blend = 0;
        if (name === 'rainbow') {
          const band = 6 * clamp((x + 35 * Math.sin(y / 50) - 54) / 402);
          left = shades[rainbow[Math.floor(band)]];
          right = shades[rainbow[Math.ceil(band)]];
          blend = ease(band % 1);
        }
        for (let c = 0; c < 3; c++) {
          const shift = 16 - 8 * c;
          const from = (left[stop] >> shift & 255) * (1 - mix) + (left[stop + 1] >> shift & 255) * mix;
          const to = (right[stop] >> shift & 255) * (1 - mix) + (right[stop + 1] >> shift & 255) * mix;
          pixels[i + c] = from + (to - from) * blend;
        }
      }
      paint.putImageData(area, 530, 0);
      return paint.canvas;
    }

    function reveal(radius) {
      surface.save();
      if (radius < 550) {
        surface.beginPath();
        for (let i = 0; i < 96; i++) {
          const angle = turn * i / 96;
          const d = radius + Math.min(14, radius / 6) * Math.sin(angle * 7 + radius / 60);
          surface.lineTo(849 + Math.cos(angle) * d, 136 + Math.sin(angle) * d);
        }
        surface.clip();
      }
      surface.clearRect(530, 0, 520, 544);
      if (pouring.tint) surface.drawImage(pouring.tint, 0, 0);
      surface.restore();
    }

    // The star feeds the tip, then the returning stream breaks into drops
    // at the crown. Start the color wash only when it reaches Lucky.
    function pour(now) {
      const t = (now - pouring.start) / 1000;
      if (t >= 1.62 || reduced.matches) return reset();
      clear();
      // Draw the last of the stored color up through the tip just as the
      // tail of the returning ribbon leaves the bottle.
      if (t >= .08 && t < .66) liquidEdge(ease((t - .08) / .58), t);
      if (t < .28) {
        const y = 358 - 110 * ease(t / .18);
        glow(bottleX, y, 52, '#fffac0');
        glint(ctx, bottleX, y, 20);
      }
      ribbon(clamp((t - .14) / .54), ease((t - .66) / .52), t, returning);
      const landed = t - .68;
      if (landed >= 0) {
        const radius = 550 * ease(landed / .88);
        reveal(radius);
        ctx.save();
        ctx.globalAlpha = 1 - ease(landed / .36);
        glow(849, 136, 82, '#ffffff');
        ctx.globalAlpha = 1 - ease(landed / .8);
        for (let i = 0; i < 21; i++) {
          const p = clamp((landed - i % 3 * .065) / .59);
          const x = 849 + Math.sin(2.4 * i) * (85 + i * 6) * p;
          const y = 136 - (400 + 65 * (i % 4)) * p + 590 * p * p;
          const size = Math.sin(Math.PI * p) * (6 + i % 5);
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.arc(x, y, size, 0, turn);
          ctx.fill();
          glint(ctx, x - size * .32, y - size * .32, size * .58);
        }
        ctx.restore();
      }
      frame = requestAnimationFrame(pour);
    }

    function paintLucky() {
      const choices = palette.filter(color => color !== lastColor);
      lastColor = choices[Math.floor(Math.random() * choices.length)];
      if (!surface) {
        const layer = canvas.cloneNode();
        layer.className = 'lucky-paint';
        painting.insertBefore(layer, canvas);
        surface = layer.getContext('2d');
      }
      pouring = { tint: tint(lastColor), start: performance.now() };
      painting.classList.add('is-draining');
      window.playSiteSound?.('rainbow', 1.55, reduced.matches ? 0 : .14);
      if (reduced.matches) reset();
      else frame = requestAnimationFrame(pour);
    }

    let hintTimer;
    function showHowToFill() {
      status.textContent = 'Use Lucky’s 7 to fill the dauber first.';
      if (painting.classList.contains('needs-fill')) return;
      painting.classList.add('needs-fill');
      hintTimer = setTimeout(clearHint, 1950);
    }
    function clearHint() {
      clearTimeout(hintTimer);
      painting.classList.remove('needs-fill');
    }

    marker.addEventListener('click', () => {
      if (!picture?.naturalWidth) return;
      if (pouring || (!filled && painting.classList.contains('rainbow-active'))) return;
      if (!filled) return showHowToFill();
      reset();
      setFilled(false);
      paintLucky();
      document.dispatchEvent(new Event('lucky-painted'));
    });

    let source = null;
    let start = 0;
    let launch = 0;
    let frame = 0;
    function clear() {
      ctx.clearRect(0, 0, 1360, 544);
    }
    function reset() {
      cancelAnimationFrame(frame);
      source = null;
      painting.classList.remove('rainbow-active', 'is-filling', 'is-draining');
      if (reduced.matches) button.setAttribute('aria-pressed', 'false');
      else button.removeAttribute('aria-pressed');
      if (pouring) {
        reveal(550);
        pouring = null;
        status.textContent = 'Lucky is now ' + lastColor + '.';
      }
      clear();
    }
    function prepare() {
      clearHint();
      window.playSiteSound?.stop('rainbow');
      reset();
      painting.classList.add('rainbow-active');
    }
    function draw(now) {
      const time = (now - launch) / 1000;
      if (launch && time >= 2.7) {
        setFilled(true);
        return reset();
      }
      clear();
      const held = clamp((now - start) / 800);
      // Even a quick tap gets a short, complete wind-up.
      const power = launch ? Math.max(held, ease(1 + time / .26)) : held;
      charge(power * (launch ? 1 - ease(time / .68) : 1), 1.4 + 4 * power);
      if (launch && time > 0) {
        ribbon(clamp(time), ease((time - .8) / 1.08), time);
        dauber(time - 1);
      }
      if (held < 1 || launch) frame = requestAnimationFrame(draw);
    }
    function begin(input) {
      if (reduced.matches || source !== null) return;
      prepare();
      source = input;
      start = performance.now();
      launch = 0;
      frame = requestAnimationFrame(draw);
    }
    function release(input) {
      if (source !== input) return;
      source = null;
      const now = performance.now();
      launch = now + 260 * (1 - clamp((now - start) / 800));
      window.playSiteSound?.('rainbow', 1, (launch - now) / 1000);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    function configure() {
      reset();
      setFilled(false);
      button.setAttribute('aria-label', reduced.matches
        ? 'Light up Lucky’s rainbow and dauber'
        : 'Hold Lucky’s 7 and release to send a rainbow to the dauber');
    }

    button.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || reduced.matches) return;
      button.setPointerCapture(event.pointerId);
      begin(event.pointerId);
    });
    button.addEventListener('pointerup', event => release(event.pointerId));
    button.addEventListener('lostpointercapture', event => {
      if (source === event.pointerId) reset();
    });
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('keydown', event => {
      if (reduced.matches || ![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) begin(event.key);
    });
    button.addEventListener('keyup', event => release(event.key));
    button.addEventListener('blur', () => {
      if (typeof source === 'string') reset();
    });
    button.addEventListener('click', event => {
      if (reduced.matches) {
        if (painting.classList.contains('rainbow-active')) return configure();
        prepare();
        window.playSiteSound?.('rainbow');
        charge(1, 5.4);
        ribbon(1, 0, 1);
        dauber(1.1);
        button.setAttribute('aria-pressed', 'true');
      } else if (!event.detail && source === null) {
        // Activation from assistive technology without a preceding press.
        begin('activate');
        release('activate');
      }
    });
    window.addEventListener('blur', () => {
      if (source !== null) reset();
    });
    window.addEventListener('pagehide', configure);
    reduced.addEventListener('change', configure);
    configure();
    if (painting.querySelector('.lucky-bottle')) glimmerRainbow(sparkleSeven);
  }

  const picker = guide.querySelector('.hall-picker');
  if (picker?.querySelector('details')) {
    const halls = [...picker.querySelectorAll('details')];
    const tracks = new Map(Array.from(document.querySelectorAll('audio[data-hall-music]'),
      track => [track.dataset.hallMusic, track]));
    let currentTrack;
    const controls = document.createElement('div');
    controls.className = 'hall-controls';
    function control(label, className) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.setAttribute('aria-label', label);
      return button;
    }
    function addIcon(button) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const path = document.createElementNS(icon.namespaceURI, 'path');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(path);
      const hint = document.createElement('span');
      hint.className = 'play-hint';
      hint.setAttribute('aria-hidden', 'true');
      button.append(icon, hint);
      return (shape, label) => {
        path.setAttribute('d', shape);
        hint.textContent = label;
      };
    }
    const music = control('Hall music', 'hall-music');
    const setMusicIcon = addIcon(music);
    const previous = control('Previous hall', 'hall-prev');
    const next = control('Next hall', 'hall-next');
    const announcement = document.createElement('span');
    announcement.className = 'hall-reader';
    announcement.setAttribute('role', 'status');
    const tour = picker.closest('.room-tour');
    tour.querySelector('.room-copy h2').after(music);
    controls.append(previous, next, announcement);
    picker.prepend(controls);

    const selectedHall = () => halls.find(hall => hall.open) || halls[0];

    function updateMusicButton() {
      music.setAttribute('aria-pressed', String(Boolean(currentTrack)));
      const label = currentTrack ? 'Mute hall music' : 'Play hall music';
      setMusicIcon('M9 18V5l11-2v12M9 18a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0M20 15a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0' +
        (currentTrack ? '' : 'M3 3l18 18'), label);
    }
    // Keep the selected room and playback position while the tour is offscreen.
    let hallVolume = 1;
    const gains = new Map();
    function playTrack(track) {
      if (!hallVolume || document.hidden) return;
      const context = window.playSiteSound?.unlock?.();
      if (context && !gains.has(track)) {
        const gain = context.createGain();
        context.createMediaElementSource(track).connect(gain).connect(context.destination);
        gains.set(track, gain.gain);
      }
      if (gains.has(track)) gains.get(track).value = hallVolume;
      else track.volume = hallVolume;
      // A quick switch can interrupt the previous room before playback starts.
      track.play().catch(error => {
        if (error.name === 'AbortError' || currentTrack !== track) return;
        setMusic(null);
        announcement.textContent = 'Hall music is unavailable right now.';
      });
    }
    function setMusic(track) {
      if (track === currentTrack) return;
      currentTrack?.pause();
      currentTrack = track;
      updateMusicButton();
      if (track) playTrack(track);
    }
    updateMusicButton();
    music.addEventListener('click', () => {
      setMusic(currentTrack ? null : tracks.get(selectedHall().dataset.hall));
    });

    // Change only the art. The called numbers, stamps and replay state stay intact.
    const sample = guide.querySelector('.game-sample');
    function applyBingoSet(hall) {
      const frame = sample?.querySelector('.card-frame');
      const { cardSrc, ballSrc } = hall.dataset;
      if (!frame || !cardSrc || !ballSrc) return;
      sample.dataset.set = hall.dataset.hall;
      frame.alt = hall.querySelector('.hall-caption b').textContent + ' bingo card';
      frame.src = cardSrc;
      for (const image of sample.querySelectorAll('.call img')) image.src = ballSrc;
    }
    applyBingoSet(selectedHall());

    function select(hall) {
      // Keep the chosen thumbnail behind the full painting while it loads.
      const image = hall.querySelector('.hall-view > img:not(.hall-placeholder)');
      const thumb = hall.querySelector('summary img');
      if (image && thumb && !image.complete && !hall.querySelector('.hall-placeholder')) {
        const preview = thumb.cloneNode();
        preview.className = 'hall-placeholder';
        image.before(preview);
        image.addEventListener('load', () => preview.remove(), { once: true });
        image.loading = 'eager';
      }
      for (const item of halls) item.open = item === hall;
      applyBingoSet(hall);
      if (currentTrack) setMusic(tracks.get(hall.dataset.hall));
      announcement.textContent = hall.querySelector('.hall-caption b').textContent;
      window.playSiteSound?.('hall-select');
    }
    function step(direction) {
      const index = halls.indexOf(selectedHall());
      const hall = halls[(index + direction + halls.length) % halls.length];
      select(hall);
      return hall;
    }
    for (const hall of halls) {
      hall.querySelector('summary').addEventListener('click', event => {
        event.preventDefault();
        select(hall);
      });
    }
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    tour.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      const selected = step(event.key === 'ArrowRight' ? 1 : -1);
      if (event.target.closest('summary')) selected.querySelector('summary').focus({ preventScroll: true });
    });

    // Leave vertical scrolling and pinch zoom to the browser.
    let swipe;
    picker.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('button') || !event.target.closest('.hall-view')) return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      picker.setPointerCapture(event.pointerId);
    });
    picker.addEventListener('pointerup', event => {
      if (event.pointerId !== swipe?.id) return;
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      if (Math.abs(dx) > Math.max(35, Math.abs(dy) * 1.4)) step(dx < 0 ? 1 : -1);
      swipe = null;
    });
    picker.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== swipe?.id) return;
      swipe = null;
    });
    window.playSiteSound?.followMusic(tour, level => {
      hallVolume = level;
      if (!currentTrack) return;
      if (!level) currentTrack.pause();
      else if (currentTrack.paused) playTrack(currentTrack);
      else if (gains.has(currentTrack)) gains.get(currentTrack).value = level;
      else currentTrack.volume = level;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setMusic(null);
    });
    window.addEventListener('pagehide', () => setMusic(null));
  }

  const cage = guide.querySelector('.bingo-cage');
  if (!cage) return;
  const balls = Array.from(cage.querySelectorAll('.tray b'));
  const calls = cage.querySelector('[role="status"]');
  if (!balls.length || !calls) return;
  // The handle and hopper share one turn. Only an intentional draw opens
  // the tray, changes its numbers or makes a screen reader announcement.
  const grip = cage.querySelector('.crank-target');
  const tray = cage.querySelector('.draw');
  if (!grip || !tray) return;
  cage.classList.add('interactive');
  function turn() {
    if (cage.classList.contains('turning')) return;
    if (navigator.userActivation?.hasBeenActive !== false) window.playSiteSound?.('cage');
    if (!reduced.matches) cage.classList.add('turning');
  }
  cage.addEventListener('animationend', event => {
    if (event.animationName === 'gold-tumble') cage.classList.remove('turning');
  });

  let idleTimer;
  let inView = false;
  function scheduleTurn(first = false) {
    clearTimeout(idleTimer);
    if (!inView || document.hidden || reduced.matches) return;
    const delay = first ? 3000 + Math.random() * 3000 : 7000 + Math.random() * 7000;
    idleTimer = setTimeout(() => {
      turn();
      scheduleTurn();
    }, delay);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .8;
      scheduleTurn(true);
    }, { threshold: .8 });
    observer.observe(grip);
    document.addEventListener('visibilitychange', () => scheduleTurn(true));
    window.addEventListener('pagehide', () => clearTimeout(idleTimer));
    window.addEventListener('pageshow', () => scheduleTurn(true));
  }
  reduced.addEventListener('change', () => {
    cage.classList.remove('turning');
    scheduleTurn(true);
  });

  let pool = [];
  // Staggered drops overlap. Give each ball its own sound at first impact.
  tray.addEventListener('animationstart', event => {
    if (event.animationName === 'ball-drop') window.playSiteSound?.('ball', 1, .298, event.target);
  });
  tray.addEventListener('animationcancel', event => {
    if (event.animationName === 'ball-drop') window.playSiteSound?.stop(event.target);
  });
  cage.querySelector('summary').addEventListener('click', event => {
    event.preventDefault();
    // Draw without replacement. Even at a refill, avoid the previous three.
    if (pool.length < balls.length) {
      const last = balls.map(ball => Number(ball.textContent));
      pool = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !last.includes(n));
    }
    const drawn = balls.map(ball => {
      const [n] = pool.splice(Math.floor(Math.random() * pool.length), 1);
      ball.textContent = String(n);
      return n;
    });
    turn();
    if (reduced.matches) window.playSiteSound?.('ball', 1, .3);
    scheduleTurn();
    cage.open = true;
    calls.textContent = 'Numbers drawn: ' + drawn.join(', ') + '.';
    if (!reduced.matches) {
      // A repeat draw can restart the drop without interrupting the crank.
      for (const effect of tray.getAnimations({ subtree: true })) {
        effect.cancel();
        effect.play();
      }
    }
  });
})();
