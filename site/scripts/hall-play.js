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

    // All positions are in the original painting's 1360 by 544 coordinates.
    const colors = ['#ff466c', '#ff9427', '#ffef45', '#61fa74', '#27efff', '#5085ff', '#bf69ff'];
    const turn = 2 * Math.PI;
    const clamp = t => Math.max(0, Math.min(1, t));
    const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M469 253 C475 93 620 22 765 71 S923 166 1015 121 C1090 84 1192 105 1255 246');
    const length = path.getTotalLength();
    const steps = 180;
    const curve = Array.from({ length: steps + 1 }, (_, i) => {
      const d = i * length / steps;
      const { x, y } = path.getPointAtLength(d);
      const a = path.getPointAtLength(d - 1);
      const b = path.getPointAtLength(d + 1);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      return { x, y, nx: -Math.sin(angle), ny: Math.cos(angle) };
    });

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
    function ribbon(head, tail, time) {
      const first = Math.round(steps * tail);
      const last = Math.round(steps * head);
      if (last <= first) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 1360, 544);
      ctx.rect(1100, 66, 12, 115);
      ctx.rect(1194, 62, 10, 116);
      ctx.rect(1202, 173, 82, 11);
      ctx.clip('evenodd');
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
      button.removeAttribute('aria-pressed');
      clear();
    }
    function prepare() {
      reset();
      if (canvas.width !== 1360) {
        canvas.width = 1360;
        canvas.height = 544;
      }
      painting.classList.add('rainbow-active');
    }
    function draw(now) {
      const time = (now - launch) / 1000;
      if (launch && time >= 2.48) return reset();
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
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    function configure() {
      reset();
      button.setAttribute('aria-label', reduced.matches
        ? 'Light up Lucky’s rainbow and dauber'
        : 'Hold Lucky’s 7 and release to send a rainbow to the dauber');
      if (reduced.matches) button.setAttribute('aria-pressed', 'false');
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
