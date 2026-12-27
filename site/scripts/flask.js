// Redraw just the strip containing the flask and its burner.
(() => {
  const scene = document.querySelector('.about-page .lab-scene');
  if (!scene || !Element.prototype.animate || !window.Path2D) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = 480;
  canvas.height = 977;
  canvas.className = 'reaction';
  canvas.setAttribute('aria-hidden', 'true');
  scene.append(canvas);
  const trigger = illustrationTarget(scene, 'flask', 'Heat the flask');

  // Coordinates follow the inside of the glass, measured from the neck's centerline.
  ctx.translate(240, 0);
  const vessel = new Path2D('M-40 448 H40 V498 Q40 508 49 526 L147 710 Q174 777 105 784 Q0 798 -105 784 Q-174 777 -147 710 L-49 526 Q-40 508 -40 498Z');
  const reflection = new Path2D('M-34 448 H-19 V492 Q-18 510 -26 528 L-99 730 Q-109 753 -123 738 Q-132 729 -123 706 L-38 522 Q-34 514 -34 499Z');
  const heat = ctx.createRadialGradient(0, 655, 42, 0, 655, 222);
  heat.addColorStop(0, '#ffe77bba');
  heat.addColorStop(.62, '#ff942166');
  heat.addColorStop(1, '#ff8a0000');
  const glass = ctx.createLinearGradient(0, 445, 0, 750);
  glass.addColorStop(0, '#fff7da83');
  glass.addColorStop(.5, '#fffceaee');
  glass.addColorStop(1, '#ffebbf33');

  function bubble(x, y, radius, vapor = false) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = vapor ? '#ffb0314d' : '#ffac00a8';
    ctx.fill();
    ctx.strokeStyle = vapor ? '#ffdb81' : '#fff49f';
    ctx.lineWidth = Math.max(1.4, radius * .13);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, radius * .65, 3.6, 4.54);
    ctx.strokeStyle = '#fffceb';
    ctx.lineWidth = radius * .21;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, radius * .79, .6, 1.9);
    ctx.strokeStyle = '#ffd543';
    ctx.stroke();
  }

  const smooth = value => {
    const n = Math.min(1, Math.max(0, value));
    return n * n * (3 - 2 * n);
  };

  // A few slow trails start at the base, with an occasional bubble above the rim.
  function simmer(t, strength) {
    for (let i = 0; i < 10; i++) {
      const p = (i * .39 + t * (.35 + i * .026)) % 1;
      const x = Math.sin(i * 3.91) * 85 + Math.sin(t * 4 + i) * 7;
      ctx.globalAlpha = strength * smooth(p * 5) * smooth((1 - p) * 6) * .88;
      bubble(x, 767 - p * 132, (7 + i % 3 * 3.5) * (.48 + p));
    }
    for (let i = 0; i < 4; i++) {
      const p = (t * (.32 + .028 * i) + i * .245) % 1;
      ctx.globalAlpha = strength * smooth(p * 9) * smooth((1 - p) * 3) * .74;
      bubble((i % 2 ? -1 : 1) * (8 + p * (23 + i * 10)) + 9 * Math.sin(3 * t), 410 - (114 + i * 19) * p, 6 + p * (i % 2 ? 11 : 18), true);
    }
    ctx.globalAlpha = 1;
  }

  // Align the hot ring, the indicator and its reflected glow with the painted burner.
  function burner(power) {
    ctx.save();
    ctx.globalAlpha = power;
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

  function draw(t, left) {
    const fizz = smooth(t / .36) * smooth(left / .85);
    const surge = smooth((t - .22) / 1.22) * smooth((left - .32) / 1.48);
    simmer(performance.now() / 1000, 1 - fizz);
    const level = 635 - surge * (146 + 17 * Math.sin(t * 7));
    const wave = x => level + 8 * Math.sin(x / 29 + t * 11) + 4 * Math.sin(x / 16 - t * 6);
    ctx.save();
    ctx.globalAlpha = fizz;
    ctx.fillStyle = heat;
    ctx.fillRect(-224, 430, 448, 423);
    ctx.clip(vessel);

    const liquid = ctx.createLinearGradient(0, level, 0, 791);
    liquid.addColorStop(0, '#ffed42');
    liquid.addColorStop(.09, '#ffae00');
    liquid.addColorStop(.47, '#ff5a03');
    liquid.addColorStop(.8, '#ff9403');
    liquid.addColorStop(1, '#fff563');
    ctx.beginPath();
    ctx.moveTo(-166, 801);
    for (let x = -166; x <= 166; x += 4) ctx.lineTo(x, wave(x));
    ctx.lineTo(166, 801);
    ctx.fillStyle = liquid;
    ctx.fill();
    ctx.strokeStyle = '#fff593';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Small gas bubbles grow as they rise, converging as the glass narrows.
    for (let i = 0; i < 30; i++) {
      const p = (i * .618 + t * (.65 + i % 6 * .09)) % 1;
      const y = 774 - (779 - level) * p;
      const r = (4 + i * 7 % 16) * (.42 + .8 * p);
      const spread = Math.max(32, Math.min(136, 36 + (y - 512) * .5)) - r;
      const x = spread * Math.sin(i * 43.4) + 5 * Math.sin(11 * t + i);
      bubble(x, y, r);
    }
    for (let i = -11; i <= 11; i++) {
      const x = 10 * i;
      bubble(x, wave(x) - 2, 6 + 9 * Math.abs(Math.sin(i * 4 + t * 6)));
    }
    ctx.fillStyle = glass;
    ctx.fill(reflection);
    ctx.restore();

    // A handful of bubbles break free at the lip and drift apart.
    for (let i = 0; i < 12; i++) {
      const p = (t * .84 + i * .583) % 1;
      const x = Math.sin(3.7 * i) * (36 + 100 * p) + 14 * Math.sin(t * 5 + i);
      const y = 421 - (175 + i * 41 % 146) * p;
      const size = (8 + i * 7 % 23) * (.56 + p);
      ctx.globalAlpha = smooth((t - .56 - p) * 5) * smooth(left + p - .48) * smooth((1 - p) * 5) * smooth(left / .45);
      bubble(x, y, size, true);
    }
    ctx.globalAlpha = 1;
    burner(smooth(t / .46) * smooth(left / .86));
  }

  let frame, timer, start, end = 0;
  let visible = true;

  function pause() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  }
  function tick(now) {
    ctx.clearRect(-240, 0, 480, canvas.height);
    if (now < end) {
      draw((now - start) / 1000, (end - now) / 1000);
      frame = requestAnimationFrame(tick);
    } else {
      trigger.classList.remove('reacting');
      simmer(now / 1000, 1);
      timer = setTimeout(() => { frame = requestAnimationFrame(tick); }, 40);
    }
  }
  function sync() {
    pause();
    if (reducedMotionQuery.matches) {
      end = 0;
      trigger.classList.remove('reacting');
      ctx.clearRect(-240, 0, 480, canvas.height);
    } else if (visible && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }
  trigger.addEventListener('click', () => {
    pause();
    window.playSiteSound?.('bubbles', trigger.classList.contains('reacting') ? 1.08 : 1);
    trigger.querySelector('.play-hint').getAnimations().forEach(animation => animation.cancel());
    const now = performance.now();
    if (now >= end) start = now;
    trigger.classList.add('reacting');
    if (reducedMotionQuery.matches) {
      ctx.clearRect(-240, 0, 480, canvas.height);
      draw(1.86, 2);
      timer = setTimeout(sync, 1900);
    } else {
      end = now + 4600;
      tick(now);
    }
  });

  if ('IntersectionObserver' in window) {
    const headerHeight = document.querySelector('.site-header')?.offsetHeight || 0;
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { rootMargin: '-' + headerHeight + 'px 0px 0px' }).observe(trigger);
  }
  reducedMotionQuery.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', sync);
  sync();
})();
