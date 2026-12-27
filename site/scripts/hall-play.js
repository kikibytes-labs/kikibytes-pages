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

  function enableRainbow(ctx) {
    const { canvas } = ctx;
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
    const outbound = samplePath('M469 253 C475 93 620 22 765 71 S923 166 1015 121 C1090 84 1192 105 1255 246');
    const returning = samplePath('M1255 246 C1226 31 974 -28 849 136');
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

    function glint(x, y, size) {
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

    function charge(power, angle) {
      if (power <= 0) return;
      ctx.save();
      ctx.globalAlpha = power;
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
      glint(469, 253, 23 + 11 * power);
      glint(485, 271, 9);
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
        ctx.rect(1202, 173, 82, 11);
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
        glint(x + offset * nx, y + offset * ny, 6 + 6 * Math.sin(i + time * 8));
      }
      ctx.restore();
      const tip = curve[last];
      glow(tip.x, tip.y, 68, '#fff6b5');
      glint(tip.x, tip.y, 32);
    }

    function dauber(t) {
      if (t < 0) return;
      if (t >= .2) setFilled(true);
      const fade = 1 - ease((t - .84) / .64);
      ctx.globalAlpha = fade;
      glow(1255, 249, 70, '#fffcb6');
      glint(1255, 249, 22);
      glow(1255, 250 + 109 * ease(t / .23), 55, '#ffffdc');
      const light = ease((t - .08) / .2) * fade;
      ctx.globalAlpha = light;
      glow(1254, 358, 96, '#ffda26');
      glow(1254, 358, 43, '#fff9aa');
      ctx.fillStyle = '#fffde3';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        const r = i % 2 ? 10 : 20;
        ctx.lineTo(1254 + Math.sin(a) * r, 358 - Math.cos(a) * r);
      }
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = i * turn / 12;
        const phase = clamp((t - .15 - i % 3 * .08) / .88);
        const radius = 19 + (60 + i % 3 * 13) * (1 - (1 - phase) ** 3);
        glint(1254 + radius * Math.cos(a), 358 + radius * Math.sin(a), 15 * Math.sin(Math.PI * phase));
      }
      ctx.globalAlpha = 1;
    }

    let filled;
    function setFilled(value) {
      if (filled === value) return;
      clearHint();
      filled = value;
      marker.classList.toggle('is-filled', filled);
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
        // Hair has warm yellow highlights. Keep that light, but exclude
        // the gold fasteners around the collar and the edge of the coat.
        const hair = y < 192 || (x > 350 && y < 282);
        const warmth = (g - r) / Math.max(1, g - b);
        const coverage = hair ? ease((warmth + .36) * 3.3) : ease((warmth + .08) * 5);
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
      if (t < .28) {
        const y = 358 - 110 * ease(t / .18);
        glow(1254, y, 52, '#fffac0');
        glint(1254, y, 20);
      }
      ribbon(clamp((t - .14) / .54), ease((t - .66) / .52), t, returning);
      const landed = t - .68;
      if (landed >= 0) {
        const radius = 550 * ease(landed / .88);
        reveal(radius);
        ctx.save();
        ctx.globalAlpha = 1 - ease(landed / .8);
        glow(849, 136, 105, '#fff5a1');
        for (let i = 0; i < 21; i++) {
          const p = clamp((landed - i % 3 * .065) / .59);
          const x = 849 + Math.sin(2.4 * i) * (85 + i * 6) * p;
          const y = 136 - (400 + 65 * (i % 4)) * p + 590 * p * p;
          const size = Math.sin(Math.PI * p) * (6 + i % 5);
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.arc(x, y, size, 0, turn);
          ctx.fill();
          glint(x - size * .32, y - size * .32, size * .58);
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
      window.playSiteSound?.('rainbow', 1.55, reduced.matches ? 0 : .14);
      if (reduced.matches) reset();
      else frame = requestAnimationFrame(pour);
    }

    let hintTimer;
    function showHowToFill() {
      status.textContent = 'Use Lucky’s 7 to fill the dauber first.';
      if (painting.classList.contains('needs-fill')) return;
      painting.classList.add('needs-fill');
      hintTimer = setTimeout(clearHint, 1550);
    }
    function clearHint() {
      clearTimeout(hintTimer);
      painting.classList.remove('needs-fill');
    }

    marker.addEventListener('click', () => {
      if (!picture?.naturalWidth) return;
      if (!filled) return showHowToFill();
      reset();
      setFilled(false);
      paintLucky();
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
      painting.classList.remove('rainbow-active');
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
      if (canvas.width !== 1360) {
        canvas.width = 1360;
        canvas.height = 544;
      }
      painting.classList.add('rainbow-active');
    }
    function draw(now) {
      const time = (now - launch) / 1000;
      if (launch && time >= 2.48) {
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
        dauber(.6);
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
  }

  const picker = guide.querySelector('.hall-picker');
  if (picker?.querySelector('details')) {
    const halls = [...picker.querySelectorAll('details')];
    let playing = !reduced.matches;
    let visible = true;
    let timer;
    const controls = document.createElement('div');
    controls.className = 'hall-controls';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    controls.append(toggle);
    picker.prepend(controls);

    function select(hall) {
      for (const item of halls) item.open = item === hall;
    }
    function schedule() {
      clearTimeout(timer);
      if (!playing || !visible || document.hidden) return;
      timer = setTimeout(() => {
        const current = halls.findIndex(item => item.open);
        select(halls[(current + 1) % halls.length]);
        schedule();
      }, 3500);
    }
    function setPlaying(value) {
      playing = value;
      toggle.classList.toggle('paused', !playing);
      toggle.setAttribute('aria-label', playing ? 'Pause hall tour' : 'Play hall tour');
      schedule();
    }
    for (const hall of halls) {
      const thumbnail = hall.querySelector('summary');
      thumbnail.addEventListener('focus', () => setPlaying(false));
      thumbnail.addEventListener('click', event => {
        event.preventDefault();
        setPlaying(false);
        select(hall);
        window.playSiteSound?.('hall-select');
      });
    }
    toggle.addEventListener('click', () => setPlaying(!playing));
    if ('IntersectionObserver' in window) {
      visible = false;
      new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= .4;
        schedule();
      }, { threshold: .4 }).observe(picker);
    }
    reduced.addEventListener('change', () => setPlaying(!reduced.matches));
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pagehide', () => clearTimeout(timer));
    window.addEventListener('pageshow', schedule);
    setPlaying(playing);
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
