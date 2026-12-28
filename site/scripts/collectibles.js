(() => {
  // Local previews only. Nothing here can change a player's account.
  const root = document.querySelector('.game-site')?.shadowRoot ?? document;
  const guide = root.querySelector('.hall-guide');
  if (!guide) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.min(1, Math.max(0, n));
  const random = limit => Math.floor(Math.random() * limit);

  function element(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    parent.append(node);
    return node;
  }

  // Like Kiki's illustration hints, show once on touch and on demand for
  // mouse and keyboard. Keep the label out of the control's accessible name.
  const touchHints = matchMedia('(hover: none)').matches && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio < .8) continue;
        touchHints.unobserve(entry.target);
        entry.target.classList.add('introduce');
      }
    }, { threshold: .8 }) : null;

  function hint(target, label, introduce = true) {
    if (!target) return;
    const word = element(target, 'span', 'play-hint', label);
    word.setAttribute('aria-hidden', 'true');
    if (introduce) touchHints?.observe(target);
    target.addEventListener('pointerdown', () => target.classList.remove('introduce'));
    return word;
  }
  const sevenHint = hint(guide.querySelector('.lucky-seven button'), 'Hold for a rainbow');
  if (sevenHint) {
    const label = () => { sevenHint.textContent = reduced.matches ? 'Light the rainbow' : 'Hold for a rainbow'; };
    label();
    reduced.addEventListener('change', label);
  }
  hint(guide.querySelector('.crank-target'), 'Spin the cage');
  guide.querySelectorAll('.dauber-rack summary').forEach((button, i) => {
    hint(button, ['Heart stamp', 'Star stamp', 'Trophy stamp'][i], false);
  });

  // Two fans of tumbling paper, shared by the card win and ticket jackpot.
  function celebrate(target) {
    if (reduced.matches) return;
    const canvas = element(target, 'canvas', 'confetti');
    canvas.width = canvas.height = 820;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const colors = ['#ffcc35', '#fff5aa', '#47f7be', '#ff7da3', '#76bcff', '#ff893c'];
    const bits = Array.from({ length: 96 }, (_, i) => ({
      side: i % 2 ? 1 : -1, speed: 110 + random(540), rise: 730 + random(540),
      delay: random(230), color: colors[random(colors.length)], size: 6 + random(8),
    }));
    const start = performance.now();
    function draw(now) {
      if (reduced.matches || now - start > 2040 || !target.isConnected) {
        canvas.remove();
        return;
      }
      ctx.clearRect(0, 0, 820, 820);
      for (const bit of bits) {
        const t = (now - start - bit.delay) / 1000;
        if (t < 0) continue;
        ctx.save();
        ctx.translate(410 + bit.side * (190 - t * bit.speed) + Math.sin(10 * t) * 14,
          490 - bit.rise * t + 735 * t * t);
        ctx.rotate(t * bit.size + bit.delay);
        ctx.globalAlpha = clamp((1.8 - t) * 2);
        ctx.fillStyle = bit.color;
        ctx.fillRect(-4, -8, 9 * Math.cos(t * 15 + bit.size), bit.size * 1.45);
        ctx.restore();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // Same 2.4 s field, spectrum, density and stagger as DaubMarkRainbowGlitter.
  function rainbowGlitter(sample) {
    const field = [
      [.02, .40], [.09, .20], [.16, .44], [.24, .11], [.31, .34], [.38, .46], [.46, .25],
      [.53, .42], [.61, .15], [.68, .37], [.75, .46], [.83, .23], [.90, .35], [.97, .08],
    ];
    const colors = ['#ff7a7a', '#ffb86b', '#ffe66b', '#8ce99a', '#6bc5ff', '#b88cff'];
    const star = new Path2D();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, r = i % 2 ? .19 : .5;
      star.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    star.closePath();
    const faces = [...sample.querySelectorAll('.sample-card .ink-light, .rainbow .ink-light')].map(target => {
      const canvas = element(target, 'canvas', 'glitter');
      canvas.width = canvas.height = 128;
      return canvas.getContext('2d');
    }).filter(Boolean);
    let visible = true, frame, last = 0;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now - last < 40) return;
      last = now;
      for (const ctx of faces) {
        const size = ctx.canvas.offsetWidth;
        if (!size) continue;
        const step = size < 24 ? 3 : size < 44 ? 2 : 1;
        ctx.clearRect(0, 0, 128, 128);
        for (let i = 0; i < field.length; i += step) {
          const [angle, distance] = field[i];
          const phase = (now / 2400 + i * .618) % 1;
          const light = Math.sin(Math.PI * phase) ** 3;
          if (light <= .02) continue;
          const a = angle * Math.PI * 2, radius = 128 * distance;
          const grain = 128 * (.07 + .035 * (i % 3)) * (.55 + .45 * light);
          ctx.save();
          ctx.translate(64 + Math.cos(a) * radius, 64 + Math.sin(a) * radius);
          ctx.scale(grain, grain);
          const color = colors[i % colors.length];
          const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.5);
          halo.addColorStop(0, color);
          halo.addColorStop(1, color + '00');
          ctx.globalAlpha = .55 * light;
          ctx.fillStyle = halo;
          ctx.fillRect(-1.5, -1.5, 3, 3);
          ctx.globalAlpha = light;
          ctx.fillStyle = color;
          ctx.fill(star);
          ctx.restore();
        }
      }
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      }).observe(sample);
    }
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    sync();
  }

  function playCard(sample) {
    const calls = [...sample.querySelectorAll('.calls .call')];
    const cells = [...sample.querySelectorAll('.sample-card details')];
    if (!cells.length || cells.length !== calls.length) return;
    const table = sample.querySelector('.bingo-table');
    const rack = sample.querySelector('.dauber-rack');
    let pressing = false;
    for (const choice of rack.querySelectorAll('details')) {
      choice.querySelector('summary').addEventListener('click', event => {
        if (choice.open || pressing) event.preventDefault();
        else window.playSiteSound?.('dauber-swap', 1.15);
      });
    }
    for (const target of sample.querySelectorAll('.dauber-rack summary, .sample-card summary, .marked, .free-space')) {
      element(target, 'span', 'ink-light').setAttribute('aria-hidden', 'true');
    }
    rainbowGlitter(sample);
    const notice = element(sample.querySelector('.card-copy'), 'span', 'hall-reader');
    notice.setAttribute('role', 'status');
    const replay = element(table, 'button', 'play-again', 'Play again');
    const labels = cells.map(cell => cell.querySelector('summary').getAttribute('aria-label'));
    let next;
    sample.classList.add('guided');
    const rail = sample.querySelector('.calls');
    rail.setAttribute('aria-hidden', 'true');
    // The first bounce lands at 68% of the roll or 60% of the mobile drop.
    rail.addEventListener('animationstart', event => {
      if (!event.target.classList.contains('current') || navigator.userActivation?.hasBeenActive === false) return;
      if (event.animationName === 'roll-call') window.playSiteSound?.('ball', 1, .5);
      if (event.animationName === 'fall-call') window.playSiteSound?.('ball', 1, .44);
    });
    rail.addEventListener('animationcancel', () => window.playSiteSound?.stop('ball'));

    function call(index, keyboard = false) {
      if (index === 0) window.playSiteSound?.stopPreview();
      if (reduced.matches && next !== undefined && index < calls.length) window.playSiteSound?.('ball', 1, .18);
      next = index;
      const won = next === cells.length;
      table.classList.toggle('winner', won);
      cells.forEach((cell, i) => {
        cell.open = i < next;
        calls[i].classList.toggle('called', i <= next);
        calls[i].classList.toggle('current', i === next);
        const button = cell.querySelector('summary');
        button.tabIndex = i === next ? 0 : -1;
        button.setAttribute('aria-disabled', String(i !== next));
        button.setAttribute('aria-label', i < next ? labels[i].slice(5) + ' marked' : labels[i]);
      });
      notice.textContent = won ? 'Bingo! The top row is complete.' : labels[next] + ' on the top row.';
      if (won) celebrate(table);
      else table.querySelector('.confetti')?.remove();
      if (keyboard) (won ? replay : cells[next].querySelector('summary')).focus({ preventScroll: true });
    }
    let hop;
    function hopBottle() {
      hop?.cancel();
      const bottle = rack.querySelector('[open] img') || rack.querySelector('.rainbow img');
      if (reduced.matches || !bottle?.animate) return 0;

      // Stamp at the peak. Leave the selection lift and stamp icon in place.
      const peak = 135;
      const duration = 310;
      hop = bottle.animate([
        { translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(.25,.55,.55,1)' },
        { translate: '-8% -22%', rotate: '-17deg', offset: peak / duration, easing: 'cubic-bezier(.45,0,.7,.42)' },
        { translate: '0 0', rotate: '0deg' },
      ], duration);
      return peak;
    }

    cells.forEach((cell, i) => {
      const button = cell.querySelector('summary');
      hint(button, labels[i], false);
      button.addEventListener('click', event => {
        event.preventDefault();
        if (i !== next || pressing) return;
        const delay = hopBottle();
        window.playSiteSound?.('stamp', 1, delay / 1000);
        if (i === cells.length - 1) window.playSiteSound?.('win', 1, delay / 1000 + (reduced.matches ? .12 : .4));
        const keyboard = event.detail === 0;
        if (!delay) return call(i + 1, keyboard);
        pressing = true;
        setTimeout(() => {
          pressing = false;
          call(i + 1, keyboard && root.activeElement === button);
        }, delay);
      });
    });
    replay.addEventListener('click', event => call(0, event.detail === 0));
    call(0);
    // Observe the stationary rack. Re-arm the current call only after the
    // rack leaves the viewport, so moving around the card never restarts it.
    if ('IntersectionObserver' in window) {
      sample.classList.add('waiting');
      const watch = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) sample.classList.add('waiting');
          else if (entry.intersectionRatio >= .5) sample.classList.remove('waiting');
        }
      }, { threshold: [0, .5] });
      watch.observe(rail);
    }
  }

  const sample = guide.querySelector('.game-sample');
  if (sample) playCard(sample);

  function interactive(group, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = group.className;
    button.setAttribute('aria-label', label);
    button.append(...group.children);
    group.replaceWith(button);
    return button;
  }

  // Native dialogs keep the layout and scroll position of the page underneath.
  function preview(trigger, label) {
    const dialog = element(guide, 'dialog', 'hall-preview');
    dialog.setAttribute('aria-label', label);
    // A separate hit target keeps a drag that starts on the ticket from
    // dismissing it when the pointer leaves the paper.
    const dismiss = element(dialog, 'button', 'preview-dismiss');
    dismiss.setAttribute('aria-label', 'Close preview');
    dismiss.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      window.playSiteSound?.stopPreview();
      dialog.remove();
      trigger.focus({ preventScroll: true });
    }, { once: true });
    return { dialog, dismiss };
  }

  function tickets(fan, art) {
    const base = art.querySelector('img');
    const symbols = art.querySelectorAll('.tile');
    const strips = [...art.querySelectorAll('.strip')];
    // A repeatable practice ticket, like the three-call sample card.
    // Every strip reveals a chest down the middle. The game awards nothing.
    const cells = [4, 0, 6, 2, 0, 3, 1, 0, 5, 8, 0, 7];
    const line = [1, 4, 7, 10];
    // PullTabsConfig.revealToPrizeDelayFor(4), in milliseconds after the final peel.
    const beat = 160, stagger = 110, riseTime = 480, hold = 1500;
    const litAt = beat + (line.length - 1) * stagger + riseTime;
    const resultAt = litAt + hold;
    const trigger = interactive(fan, 'Open a Lucky’s Loot pull tab');
    trigger.setAttribute('aria-haspopup', 'dialog');
    hint(trigger, 'Try a pull tab');
    trigger.addEventListener('click', open);

    async function open() {
      if (trigger.disabled || guide.querySelector('.hall-preview')) return;
      window.playSiteSound?.unlock?.();
      trigger.disabled = true;
      try {
        await Promise.all([...art.children].map(image => {
          image.loading = 'eager';
          return image.decode();
        }));
      } catch {
        trigger.querySelector('.play-hint').textContent = 'Try loading again';
        return;
      } finally {
        trigger.disabled = false;
      }
      const { dialog, dismiss } = preview(trigger, 'Lucky’s Loot pull tab');
      const play = element(dialog, 'div', 'ticket-play');
      const instruction = element(play, 'div', 'hall-reader', 'Tap a strip or peel it to the left. Preview only. No in-game rewards.');
      instruction.id = 'ticket-help';
      dialog.setAttribute('aria-describedby', instruction.id);
      const board = element(play, 'div', 'ticket-board');
      const canvas = element(board, 'canvas', 'ticket-picture');
      // Keep the ticket and its peel animation in the same design coordinates.
      // The full-size game art supports a double-resolution backing store.
      const scale = window.devicePixelRatio > 1 ? 2 : 1;
      canvas.width = 650 * scale;
      canvas.height = 853 * scale;
      canvas.setAttribute('aria-hidden', 'true');
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.translate(150, 0);
      ctx.imageSmoothingQuality = 'high';
      // Clip just inside the painted edge. The board supplies the soft outer shadow.
      const outline = new Path2D('M60 3H390C419 3 444 26 444 55V783C444 813 420 837 390 837H60C30 837 7 813 7 783V55C7 26 31 3 60 3Z');
      const edge = ctx.createLinearGradient(0, 3, 0, 837);
      edge.addColorStop(0, '#fff1b7');
      edge.addColorStop(.5, '#e9b758');
      edge.addColorStop(1, '#92551f');
      const notice = element(board, 'strong', 'bingo-banner ticket-notice');
      notice.setAttribute('role', 'status');
      const guideArrow = element(board, 'span', 'peel-arrow');
      const actions = element(play, 'div', 'ticket-actions');
      const again = element(actions, 'button', 'ticket-action', 'Play again');

      // PullTabTicketGeometry, scaled to the 450 × 853 ticket painting.
      // Explicit row IDs align the artwork, buttons and arrow regardless of DOM order.
      const columns = [104, 220, 336];
      const rows = [257, 383, 508, 637];
      const sizes = [121, 117, 120, 124];
      const centers = rows.map((y, i) => y + .03 * sizes[i]);
      const gameScale = 450 / 290;
      const widths = [.78, .677, .583, .643, .556, .74, .53, .639, .554];
      const labels = ['coins', 'XP', 'Lucky Dust', 'dauber', 'clover', 'dice', 'key', 'penny', 'ladybug'];
      const stripsUI = strips.map((strip, i) => {
        const button = element(board, 'button', 'peel-strip');
        button.dataset.row = i;
        button.setAttribute('aria-label', 'Peel strip ' + (i + 1));
        if (!i) button.autofocus = true;
        button.addEventListener('pointerdown', event => startDrag(event, i));
        button.addEventListener('pointermove', drag);
        button.addEventListener('pointerup', release);
        button.addEventListener('pointercancel', release);
        button.addEventListener('click', event => {
          if (!event.detail || !dragged) glide(i, true, false);
        });
        return button;
      });
      const live = element(play, 'span', 'hall-reader');
      live.setAttribute('role', 'status');
      let state, pops, pointer, dragged, frame, finish, shown, sparkTrack;
      const back = document.createElement('canvas');
      back.width = 74 * scale;
      back.height = 136 * scale;
      const fold = back.getContext('2d');
      fold.scale(scale, scale);
      fold.imageSmoothingQuality = 'high';

      function stopTicket() {
        cancelAnimationFrame(frame);
        frame = null;
        window.playSiteSound?.stop('ticket-match');
        for (const button of stripsUI) window.playSiteSound?.stop(button);
      }

      function newTicket() {
        window.playSiteSound?.stopPreview();
        stopTicket();
        window.playSiteSound?.('ticket-lift');
        live.textContent = '';
        pops = [];
        state = strips.map(() => ({ peel: 0 }));
        finish = pointer = sparkTrack = null;
        shown = dragged = false;
        board.classList.remove('ticket-bump');
        notice.replaceChildren();
        board.querySelector('.confetti')?.remove();
        again.hidden = true;
        stripsUI.forEach(button => { button.disabled = false; });
        point();
        paint(performance.now());
        stripsUI[0].focus({ preventScroll: true });
        if (!reduced.matches) board.getAnimations().forEach(animation => { animation.currentTime = 0; });
      }

      function point() {
        const next = stripsUI.findIndex(button => !button.disabled);
        guideArrow.dataset.row = next;
        return stripsUI[next];
      }

      function startDrag(event, index) {
        if (event.button !== 0 || pointer || state[index].motion || event.currentTarget.disabled) return;
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer = { index, id: event.pointerId, x: event.clientX, time: event.timeStamp,
          distance: Math.max(event.clientX - rect.left, .45 * rect.width) };
        dragged = false;
      }

      function drag(event) {
        if (pointer?.id !== event.pointerId) return;
        const dx = pointer.x - event.clientX;
        if (!dragged && Math.abs(dx) < 5) return;
        dragged = true;
        state[pointer.index].peel = clamp(.05 + dx / pointer.distance);
        schedule();
      }

      function release(event) {
        if (pointer?.id !== event.pointerId) return;
        const { index, x, time } = pointer;
        pointer = null;
        if (!dragged) return;
        const speed = (x - event.clientX) / Math.max(1, event.timeStamp - time);
        glide(index, event.type === 'pointerup' && (state[index].peel >= .34 || speed > .45), true);
      }

      function glide(index, peel, manual) {
        const row = state[index];
        const button = stripsUI[index];
        if (row.motion || button.disabled) return;
        if (peel) {
          // The game plays slotReveal once per accepted strip, even on quick pulls.
          window.playSiteSound?.('peel', 1, 0, button);
          const focused = root.activeElement === button;
          button.disabled = true;
          const next = point();
          if (focused) (next || dialog).focus({ preventScroll: true });
        }
        row.motion = { start: performance.now(), from: row.peel, peel, manual,
          duration: peel ? 110 + 390 * (1 - row.peel) : 200 };
        schedule();
      }

      // Mirror the peeled part of the real strip into a narrow roll. Tint
      // just the paper so the notched edge survives both the fold and fall.
      function cover(strip, i, peel, drop) {
        if (drop >= 1) return;
        const height = 397 * strip.naturalHeight / strip.naturalWidth;
        const flat = (1 - peel) * 397;
        const sx = (1 - peel) * strip.naturalWidth;
        if (flat > 0) {
          ctx.save();
          ctx.translate(28, rows[i] - height / 2);
          // Keep the rounded paper and thumb notch clean as the strip peels away.
          ctx.beginPath();
          ctx.moveTo(29, 1);
          ctx.arcTo(396, 1, 396, height / 2, 28);
          ctx.arc(396, height / 2, 24, -Math.PI / 2, Math.PI / 2, true);
          ctx.arcTo(396, height - 1, 29, height - 1, 28);
          ctx.arcTo(1, height - 1, 1, 1, 28);
          ctx.arcTo(1, 1, 29, 1, 28);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(strip, 0, 0, sx, strip.naturalHeight, 0, 0, flat, height);
          ctx.restore();
        }
        if (!peel) return;
        const width = 397 * Math.min(.8 * peel, .17);
        fold.clearRect(0, 0, 74, 136);
        fold.save();
        fold.translate(width, 0);
        fold.scale(-1, 1);
        fold.drawImage(strip, sx, 0, strip.naturalWidth - sx, strip.naturalHeight, 0, 0, width, height * 1.07);
        fold.globalCompositeOperation = 'source-in';
        const shade = fold.createLinearGradient(0, 0, width, 0);
        shade.addColorStop(0, '#806e42');
        shade.addColorStop(.26, '#fff9e5');
        shade.addColorStop(.6, '#d6c9a2');
        shade.addColorStop(1, '#857346');
        fold.fillStyle = shade;
        fold.fillRect(0, 0, width, 136);
        fold.restore();
        const fall = drop * drop;
        ctx.save();
        ctx.translate(28 + flat - 119 * fall, rows[i] + 1.2 * height * fall);
        ctx.rotate(-.49 * fall);
        ctx.globalAlpha = 1 - clamp((drop - .25) / .75) ** 2;
        ctx.shadowColor = '#281000ad';
        ctx.shadowBlur = 9 * scale;
        ctx.shadowOffsetX = -6 * scale;
        ctx.shadowOffsetY = 4 * scale;
        ctx.drawImage(back, -width, -height * .535, 74, 136);
        ctx.restore();
      }


      const easeOut = t => 1 - (1 - clamp(t)) ** 3;
      const easeBoth = t => t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;

      // Flutter's light-up curves all have y control points 0 and 1.
      function cubic(t, x1, x2) {
        if (t <= 0 || t >= 1) return clamp(t);
        let low = 0, high = 1;
        for (let i = 0; i < 12; i++) {
          const u = (low + high) / 2;
          const x = 3 * u * (1 - u) * ((1 - u) * x1 + u * x2) + u ** 3;
          if (x < t) low = u;
          else high = u;
        }
        const u = (low + high) / 2;
        return u * u * (3 - 2 * u);
      }
      const rise = t => cubic(t, 0, .58);
      const lightAt = (elapsed, order) => clamp((elapsed - beat - stagger * order) / riseTime);
      const firstY = centers[0], lastY = centers.at(-1);
      const winX = columns[1];

      // PullTabTicket's light pools and four gold strokes run underneath the chests.
      function drawWinLine(elapsed) {
        const cell = sizes[0];
        ctx.save();
        centers.forEach((y, i) => {
          const light = rise(lightAt(elapsed, i));
          if (!light) return;
          const radius = cell * .56 * (.6 + .45 * light);
          const pool = ctx.createRadialGradient(winX, y, 0, winX, y, radius);
          pool.addColorStop(0, '#fff8d0d9');
          pool.addColorStop(.45, '#ffe27a99');
          pool.addColorStop(.78, '#ffc94033');
          pool.addColorStop(1, '#ffc94000');
          ctx.globalAlpha = light;
          ctx.fillStyle = pool;
          ctx.fillRect(winX - radius, y - radius, radius * 2, radius * 2);
        });
        const drawn = cubic((elapsed - beat) / (stagger * (line.length - 1) + 360), .4, .3);
        const side = cell * .78, reach = side * .36;
        const path = new Path2D();
        path.moveTo(winX, firstY - reach);
        path.lineTo(winX, firstY - reach + drawn * (lastY - firstY + 2 * reach));
        ctx.lineCap = 'round';
        ctx.globalAlpha = clamp(drawn / .12);
        // Only the diffused outer stroke shows beneath the three sharp strokes.
        ctx.save();
        ctx.translate(-650, 0);
        ctx.shadowOffsetX = 650 * scale;
        ctx.shadowColor = '#ff9a009e';
        ctx.shadowBlur = 6 * scale * gameScale;
        ctx.strokeStyle = '#ff9a00';
        ctx.lineWidth = side * .3;
        ctx.stroke(path);
        ctx.restore();
        for (const [color, width] of [['#d68c0a', .15], ['#ffd648', .115], ['#fffad6', .045]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = side * width;
          ctx.stroke(path);
        }
        ctx.restore();
      }

      function star(x, y, r, color, glow) {
        ctx.fillStyle = ctx.shadowColor = color;
        ctx.shadowBlur = glow * 2 * scale * gameScale;
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      }

      // The last 800 ms trace the line again, then land in the result band.
      function jackpotSpark(t) {
        const progress = clamp((t - .65) / .35);
        const x = winX + (225 - winX) * progress;
        const bandY = (lastY + .47 * sizes.at(-1) + 853) / 2;
        const y = firstY + (lastY - firstY) * clamp(t / .65) + (bandY - lastY) * progress;
        const r = 18 * gameScale;
        ctx.save();
        for (let i = 1; i <= 6; i++) {
          star(x + Math.sin(i * 4 + t * 22) * .42 * r, y - i * .39 * r, r * (7 - i) * .055, '#ffc107', 3);
        }
        star(x, y, r, '#ffc107', 8);
        star(x, y, r * .78, '#fff', 3);
        ctx.restore();
      }

      function schedule() {
        if (!frame) frame = requestAnimationFrame(paint);
      }

      function paint(now) {
        frame = null;
        if (sparkTrack) return paintResult(reduced.matches ? Infinity : now - finish);
        ctx.clearRect(-150, 0, 650, 853);
        ctx.save();
        ctx.clip(outline);
        ctx.drawImage(base, 0, 0, 450, 853);
        ctx.restore();
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.8;
        ctx.stroke(outline);
        const instant = reduced.matches;
        state.forEach((row, i) => {
          if (!row.motion) return;
          const { start, duration, peel, from, manual } = row.motion;
          const t = instant ? 1 : clamp((now - start) / duration);
          row.peel = from + ((peel ? 1 : 0) - from) * (manual ? easeOut(t) : easeBoth(t));
          if (t < 1) return schedule();
          row.motion = null;
          if (peel) {
            row.off = now;
            const icons = cells.slice(i * 3, i * 3 + 3).map(id => labels[id]);
            live.textContent = 'Strip ' + (i + 1) + '. ' + icons.join(', ') + '.';
          }
        });
        if (finish === null && state.every(row => row.off != null)) {
          finish = now;
          // One recording keeps all four coin attacks aligned to the chest lights.
          window.playSiteSound?.('ticket-match', 110 / stagger, instant ? 0 : beat / 1000);
        }
        const elapsed = finish === null ? -1 : instant ? Infinity : now - finish;
        if (elapsed > beat) drawWinLine(elapsed);
        cells.forEach((symbol, i) => {
          const col = i % 3, row = Math.floor(i / 3);
          if (!state[row].peel) return;
          const order = line.indexOf(i);
          const lit = order < 0 ? 0 : lightAt(elapsed, order);
          if (state[row].peel >= [.91, .62, .33][col]) pops[i] ??= now;
          const pop = instant || pops[i] == null ? 1 : clamp((now - pops[i]) / 260);
          if (pop < 1) schedule();
          const swell = rise(lit / .45);
          const settle = cubic((lit - .45) / .55, .42, .58);
          const bounce = pop < .45 ? rise(pop / .45) : 1 - rise((pop - .45) / .55);
          const zoom = (1 + .27 * swell - .11 * settle) * (1 + .13 * bounce);
          const icon = symbols[symbol];
          const w = sizes[row] * widths[symbol] * zoom;
          const h = w * icon.naturalHeight / icon.naturalWidth;
          ctx.save();
          ctx.translate(columns[col], centers[row] - (symbol === 2 ? sizes[row] * .013 : 0));
          if (lit) {
            // Match the game's three glow layers to the prize silhouette.
            const strength = swell * (1.35 - .35 * settle);
            ctx.globalAlpha = clamp(strength);
            for (const [color, sigma] of [['#ff9a00', 5.5], ['#ffcf24', 2.5], ['#fffbe0', .75]]) {
              ctx.shadowColor = color;
              ctx.shadowBlur = 2 * sigma * scale * gameScale * zoom * strength;
              ctx.drawImage(icon, -w / 2, -h / 2, w, h);
            }
            ctx.globalAlpha = 1;
            ctx.shadowColor = 'transparent';
          } else {
            ctx.shadowColor = '#5a2c0b50';
            ctx.shadowBlur = 3 * scale;
            ctx.shadowOffsetY = 2 * scale;
          }
          ctx.drawImage(icon, -w / 2, -h / 2, w, h);
          ctx.restore();
        });
        strips.forEach((strip, i) => {
          const row = state[i];
          const drop = row.off == null ? 0 : instant ? 1 : clamp((now - row.off) / 320);
          cover(strip, i, row.peel, drop);
          if (row.off != null && drop < 1) schedule();
        });
        if (elapsed < 0 || shown) return;
        if (elapsed < litAt) return schedule();
        if (elapsed < litAt + 420) board.classList.add('ticket-bump');
        paintResult(elapsed);
      }

      function paintResult(elapsed) {
        // Once the prizes settle only the spark moves. Save the center strip
        // instead of re-drawing the whole ticket and its glows on every frame.
        const left = winX - 90;
        const sparkTime = 1 - (resultAt - elapsed) / 800;
        if (!sparkTrack && elapsed < resultAt) {
          sparkTrack = document.createElement('canvas');
          sparkTrack.width = 180 * scale;
          sparkTrack.height = canvas.height;
          sparkTrack.getContext('2d').drawImage(canvas, -(150 + left) * scale, 0);
        }
        if (sparkTrack && sparkTime > 0) {
          ctx.drawImage(sparkTrack, left, 0, 180, 853);
          if (sparkTime < 1) jackpotSpark(sparkTime);
        }
        if (elapsed < resultAt) return schedule();
        sparkTrack = null;
        shown = true;
        reward();
      }

      function reward() {
        // Reduced motion reveals the result immediately. Let the coin run finish first.
        window.playSiteSound?.('jackpot', 1, reduced.matches ? .66 : 0);
        notice.textContent = 'JACKPOT';
        celebrate(board);
        again.hidden = false;
        if (root.activeElement !== dismiss) again.focus({ preventScroll: true });
      }

      again.addEventListener('click', newTicket);
      dialog.addEventListener('close', () => {
        window.playSiteSound?.stop('ticket-lift');
        stopTicket();
      }, { once: true });
      dialog.showModal();
      newTicket();
    }
  }
  const art = guide.querySelector('.ticket-art');
  const fan = guide.querySelector('.tickets');
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  if (art && fan) tickets(fan, art);

  function luckyCat(group, dust) {
    const trigger = interactive(group, 'View the Lucky Cat charm');
    trigger.setAttribute('aria-haspopup', 'dialog');
    hint(trigger, 'Level up');
    trigger.addEventListener('click', () => {
      let level = 1;
      window.playSiteSound?.unlock?.();
      const { dialog, dismiss } = preview(trigger, 'Lucky Cat');
      const panel = element(dialog, 'div', 'charm-play');
      const stage = element(panel, 'div', 'charm-stage');
      const stand = element(stage, 'span', 'charm-stand');
      const result = element(stage, 'div', 'charm-result');
      const badge = element(result, 'div', 'charm-stats');
      badge.setAttribute('role', 'status');
      const rank = element(badge, 'div', 'charm-level', 'Charm Level ');
      const number = element(rank, 'span', 'level-number', String(level));
      // Lucky Cat is uncommon. These are its fixed coin ranges from
      // charm_mastery_config.json, including the VIP-only sixth level.
      const bands = [[6, 8], [8, 11], [11, 15], [15, 19], [18, 24], [23, 32]];
      const maxLevel = bands.length;
      const levelAt = 815;
      const resultAt = 2086;
      const bonus = element(badge, 'div', 'charm-bonus');
      const amount = element(bonus, 'div', 'bonus-amount');
      amount.setAttribute('aria-hidden', 'true');
      const low = element(amount, 'span', 'bonus-reel');
      amount.append('–');
      const high = element(amount, 'span', 'bonus-reel');
      const range = element(bonus, 'span', 'hall-reader');
      const caption = element(bonus, 'span', 'bonus-caption');
      const action = element(panel, 'button', 'sprinkle');
      action.setAttribute('aria-label', 'Add Lucky Dust');
      const jar = element(action, 'span', 'dust-bottle');
      const glass = dust.cloneNode();
      glass.loading = 'eager';
      jar.append(glass);
      const lid = element(action, 'span', 'dust-lid');
      const notice = element(panel, 'strong', 'bingo-banner');
      notice.setAttribute('role', 'status');
      const retry = element(result, 'button', 'ticket-action', 'Retry');
      const picture = trigger.children[1].cloneNode();
      picture.loading = 'eager';
      const coin = element(stand, 'span', 'charm-coin');
      const face = element(coin, 'span', 'charm-face');
      face.addEventListener('animationend', event => {
        if (event.animationName === 'charm-glint') face.classList.remove('landing');
      });
      face.append(picture);
      const tints = ['#ffcb6a', '#34e58a', '#a9c8ff', '#3d8bff', '#ffd54f', '#b026ff'];
      const greens = ['#73c019', '#abec27', '#c7f555', '#85d01e'];
      const particles = Array.from({ length: 100 }, () => ({
        x: Math.random(), y: Math.random(), size: 3 + Math.random() * 6,
      }));

      // Separate near and far effects so an orbit can pass behind the charm.
      function layer(name) {
        const sheet = element(stand, 'canvas', name);
        sheet.width = sheet.height = 440;
        sheet.setAttribute('aria-hidden', 'true');
        const brush = sheet.getContext('2d');
        brush.scale(440 / 600, 440 / 600);
        return brush;
      }
      const far = layer('far');
      const near = layer('near');
      const circle = Math.PI * 2;
      function spark(ctx, x, y, r, color, star = false) {
        ctx.fillStyle = ctx.shadowColor = color;
        ctx.shadowBlur = 7;
        ctx.beginPath();
        if (star) {
          ctx.moveTo(x, y - 2 * r);
          for (let i = 0; i < 4; i++) {
            ctx.quadraticCurveTo(x, y, x + 2 * r * Math.cos(i * Math.PI / 2), y + 2 * r * Math.sin(i * Math.PI / 2));
          }
        } else ctx.arc(x, y, r, 0, circle);
        ctx.fill();
      }

      let frame, last, pending = false;
      let started = performance.now() - 1850;
      // Roll both ends of the range, announcing only their final values.
      function roll(reel, from, to) {
        reel.textContent = String(to);
        if (!pending || reduced.matches) return;
        const steps = to - from;
        const values = Array.from({ length: steps + 1 }, (_, i) => from + i);
        const strip = document.createElement('span');
        strip.textContent = values.join('\n');
        reel.replaceChildren(strip);
        const scroll = strip.animate([
          { transform: 'translateY(' + (1.15 * steps) + 'em)' },
          { transform: 'translateY(0)' },
        ], { duration: 460, easing: 'cubic-bezier(.25,.55,.35,1)' });
        scroll.onfinish = () => strip.replaceWith(String(to));
      }

      function setLevel(value) {
        const previous = bands[level - 1];
        level = value;
        stage.dataset.level = level;
        number.textContent = String(level);
        const [min, max] = bands[level - 1];
        roll(low, previous[0], min);
        roll(high, previous[1], max);
        range.textContent = min + ' to ' + max + ' ';
        caption.textContent = level === maxLevel ? 'VIP Coin Bonus' : 'Coin Bonus';
        if (!pending) showResult(level === maxLevel);
        else if (!reduced.matches) {
          amount.animate([
            { transform: 'none' },
            { transform: 'translateY(-8%) scale(1.11)', offset: .52 },
            { transform: 'none' },
          ], { duration: 550, easing: 'ease-in-out' });
        }
      }

      function showResult(mastered) {
        panel.classList.toggle('mastered', mastered);
        action.hidden = mastered;
        retry.hidden = !mastered;
        notice.textContent = mastered ? 'Fully Mastered' : '';
        if (mastered && dialog.open && root.activeElement !== dismiss) retry.focus({ preventScroll: true });
      }

      // Tip the jar over the left ear before releasing the first grains.
      function pour() {
        const tilt = 'translate(65%, -32%) rotate(130deg)';
        const upright = 'rotate(7deg)';
        const duration = 1250;
        lid.animate([
          { transform: upright, easing: 'ease-out' },
          { transform: 'translate(-9%, -25%) rotate(-3deg)', offset: .08 },
          { transform: 'translate(-36%, -13%) rotate(-18deg)', offset: .19 },
          { transform: 'translate(-36%, -7%) rotate(-25deg)', offset: .69 },
          { transform: 'translate(-4%, -24%) rotate(2deg)', offset: .87, easing: 'ease-in' },
          { transform: upright, offset: .96 },
          { transform: 'translateY(-3%) rotate(7deg)', offset: .98 },
          { transform: upright },
        ], { duration });
        jar.animate([
          { transform: upright },
          { transform: 'translate(8%, 0) rotate(11deg)', offset: .08, easing: 'ease-in-out' },
          { transform: tilt, offset: .22 },
          { transform: tilt, offset: .54, easing: 'ease-in-out' },
          { transform: upright, offset: .86 },
          { transform: upright },
        ], { duration });
      }

      // Match CharmMasteryCoinTurn's timing. The asymmetric paw needs just
      // one face, switching the viewing angle at the narrowest point.
      function turn() {
        const perspective = stand.offsetHeight / .6;
        const pose = yaw => 'perspective(' + perspective + 'px) rotateY(' + yaw + 'deg)';
        const timing = { duration: 930, delay: 350 };
        const spin = coin.animate([
          { transform: pose(0) },
          { transform: pose(87.5), offset: .5 },
          { transform: pose(-87.5), offset: .5 },
          { transform: pose(0) },
        ], { ...timing, easing: 'cubic-bezier(.68,-.55,.265,1.55)' });
        coin.animate([
          { translate: '0 0', scale: 1 },
          { translate: '0 -5%', scale: 1.07, offset: .5 },
          { translate: '0 -2%', scale: 1.025, offset: .86 },
          { translate: '0 0', scale: 1.04, offset: .98 },
          { translate: '0 0', scale: 1 },
        ], { ...timing, easing: 'ease-in-out' });
        picture.animate([
          { filter: 'brightness(1)' }, { filter: 'brightness(1)', offset: .39 },
          { filter: 'brightness(.55)' }, { filter: 'brightness(1)', offset: .61 },
          { filter: 'brightness(1)' },
        ], { ...timing, easing: 'ease-in-out' });
        // The digit changes at the midpoint of the turn, along with the bonus.
        number.animate([
          { transform: 'perspective(83px) rotateX(0)', easing: 'cubic-bezier(.55,.055,.675,.19)' },
          { transform: 'perspective(83px) rotateX(90deg) scale(1.16)', offset: .42 },
          { transform: 'perspective(83px) rotateX(-90deg) scale(1.16)', offset: .42,
            easing: 'cubic-bezier(.175,.885,.32,1.275)' },
          { transform: 'perspective(83px) rotateX(0)' },
        ], { duration: 500, delay: 605 });
        spin.onfinish = () => {
          stage.classList.remove('leveling');
          if (level < maxLevel) action.removeAttribute('aria-disabled');
          face.classList.add('landing');
        };
      }

      // Canvas coordinates use a 600-unit square with a 416-unit charm.
      function promote(ms) {
        if (ms < 1000) {
          particles.forEach(({ x, y, size }, i) => {
            const t = (ms - 275 - i * 3.5) / 370;
            if (t <= 0 || t >= 1) return;
            const dx = 242 + t * (22 + x * 103) + (y - .5) * 14;
            const dy = 44 + t * t * (126 + y * 107);
            const r = size * Math.sin(t * Math.PI);
            const glint = Math.max(0, Math.sin(t * circle * 1.6 + i)) ** 5;
            const green = greens[i % greens.length];
            spark(near, dx, dy, r * .55, green);
            if (glint > .08) {
              spark(near, dx, dy, r * glint * 1.45, '#b1fc27', true);
              spark(near, dx, dy, r * glint * .85, '#ffffb8', true);
            }
          });
        }
        const tint = tints[pending ? level : level - 1];
        const bloom = clamp(ms < 815 ? (ms - 660) / 155 : 1 - (ms - 815) / 930);
        if (bloom) {
          const glow = far.createRadialGradient(300, 300, 0, 300, 300, 260);
          glow.addColorStop(0, tint + '99');
          glow.addColorStop(.5, tint + '40');
          glow.addColorStop(1, tint + '00');
          far.save();
          far.globalAlpha = bloom;
          far.fillStyle = glow;
          far.fillRect(0, 0, 600, 600);
          far.restore();
        }
        const ring = clamp((ms - 815) / 992);
        for (const lag of [0, .16]) {
          const p = (ring - lag) / (1 - lag);
          if (p <= 0 || p >= 1) continue;
          const radius = 104 * (.7 + 1.7 * (1 - (1 - p) ** 3));
          far.save();
          far.globalAlpha = (1 - p) * (lag ? .6 : 1);
          far.strokeStyle = far.shadowColor = tint;
          far.shadowBlur = 8;
          far.lineWidth = 7 * (1 - .6 * p);
          far.beginPath();
          far.ellipse(300, 475, radius, radius * .26, 0, 0, circle);
          far.stroke();
          far.restore();
        }
        const p = clamp((ms - 1113) / 682);
        if (p > 0 && p < 1) {
          near.save();
          near.globalAlpha = Math.sin(Math.PI * p);
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI / 2 + (i - 3) * .52;
            const r = 208 * (1.15 - .6 * (1 - p) ** 3) * (i % 2 ? .85 : 1);
            spark(near, 300 + Math.cos(a) * r, 300 + Math.sin(a) * r * .9,
              (i % 2 ? 5 : 7.25) * (1 - .4 * p), '#fffce9', true);
          }
          near.restore();
        }
      }

      // The mastery effects use the same counts, periods and depth order
      // as CharmMasterySpec. The near pass draws over the art, the far one behind it.
      const hash = n => {
        const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const pulse = t => .5 - .5 * Math.cos(t * circle);
      function fireflies(t) {
        for (let i = 0; i < 8; i++) {
          const life = (t / (i % 3 ? 4 : 8) + hash(i * 13 + 4)) % 1;
          const a = circle * (hash(i * 3 + 9) + (i % 2 ? -t : t) / 8);
          const depth = Math.sin(a);
          const ctx = depth < 0 ? far : near;
          const r = 208 * (.68 + .12 * Math.sin(life * circle + i));
          const x = 300 + Math.cos(a) * r + 8.32 * Math.sin(t * circle / 4 + i * 2.3);
          const y = 414 - 260 * pulse(life / 2) + depth * 20.8;
          const blink = .4 + .6 * pulse(t * (4 + i % 3) / 8 + hash(i * 5 + 1));
          const size = 8.74 * (.975 + .225 * depth);
          ctx.save();
          ctx.globalAlpha *= clamp(Math.min(life / .18, (1 - life) / .3)) * blink * (.775 + .225 * depth);
          spark(ctx, x, y, size, i % 3 === 1 ? '#ffd352' : '#2fe39a');
          spark(ctx, x, y, size * .52, '#fffbd7');
          ctx.restore();
        }
      }

      function lightning(t) {
        const angles = [.1, .28, .47, .66, .84];
        const cycles = angles.map((_, i) => (t * .95 / 4 + hash(i * 19 + 5)) % 1);
        const first = Math.min(...cycles);
        const life = first / .2;
        if (life >= 1) return;
        const i = cycles.indexOf(first);
        const flash = life < .05 ? life / .05 : life < .11 ? 1 - .7 * (life - .05) / .06
          : life < .17 ? .3 + .7 * (life - .11) / .06 : ((1 - life) / .83) ** 1.6;
        near.save();
        near.globalAlpha *= flash;
        near.translate(300, 300);
        near.rotate(circle * angles[i]);
        near.shadowColor = '#8ccbff';
        near.shadowBlur = 12;
        near.lineCap = 'round';
        let y = 0;
        for (let j = 0; j < 6; j++) {
          const next = j === 5 ? 0 : (hash(i * 31 + 7 + (j + 1) * 13) - .5) * 44;
          const x = 204 - j * 19.4;
          near.beginPath();
          near.moveTo(x, y);
          near.lineTo(x - 19.4, next);
          if (j === 2) {
            near.moveTo(x, y);
            near.lineTo(x - 6, y + 22);
            near.lineTo(x - 26, y + 34);
          }
          near.lineWidth = (6 - j) * 2;
          near.strokeStyle = '#8ccbff';
          near.stroke();
          near.lineWidth *= .45;
          near.strokeStyle = '#f4fbff';
          near.stroke();
          y = next;
        }
        near.restore();
      }

      function sapphire(t) {
        // The wake stays at the height where the scan left it.
        const latest = Math.floor(t / .32);
        for (let k = 2; k >= -1; k--) {
          const age = k === -1 ? 0 : t - (latest - k) * .32;
          const life = age / .7;
          if (life >= 1) continue;
          const y = -.82 + 1.47 * (1 - pulse((t - age) / 4));
          const rx = 208 * (.6 + .38 * Math.sqrt(1 - (y / .9) ** 2)) * (1.4 - .4 * (1 - life) ** 3);
          for (const ctx of [far, near]) {
            ctx.save();
            ctx.globalAlpha *= k === -1 ? 1 : .55 * (1 - life) ** 1.5;
            ctx.strokeStyle = ctx.shadowColor = '#3d8bff';
            ctx.shadowBlur = 7;
            ctx.lineWidth = 8 * (1 - life * .8);
            ctx.beginPath();
            ctx.ellipse(300, 300 + y * 208, rx, rx * .28, 0, 0, Math.PI, ctx === far);
            ctx.stroke();
            ctx.lineWidth *= .3;
            ctx.strokeStyle = '#b0d2ff';
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      function glitter(t) {
        for (let i = 0; i < 12; i++) {
          const a = circle * (hash(i * 7 + 3) + (i % 2 ? -t : t) / 8);
          const depth = Math.sin(a);
          const ctx = depth < 0 ? far : near;
          const r = 208 * (.74 + .36 * hash(i * 11 + 5));
          const y = (hash(i * 23 + 9) * 2 - 1) * .85 + .06 * Math.sin(t * circle / 8 + i);
          const spin = Math.cos(circle * (t * (1 + i % 3) / 8 + hash(i * 31)));
          const glint = Math.max(0, spin) ** 14;
          const size = (6.24 + 4.16 * hash(i * 3 + 1)) * (.95 + .2 * depth);
          ctx.save();
          ctx.translate(300 + Math.cos(a) * r * Math.sqrt(1 - y * y * .6), 300 + 198 * y + depth * 12.5);
          ctx.globalAlpha *= clamp(.475 + .125 * depth + .6 * glint);
          ctx.scale(.35 + .65 * Math.abs(spin), 1);
          spark(ctx, 0, 0, size * (.6 + glint * .6), glint > .25 ? '#fff6d8' : '#ffd54f', true);
          ctx.restore();
        }
      }

      function eternal(t) {
        for (const ctx of [far, near]) {
          ctx.save();
          ctx.translate(300, 300);
          ctx.rotate(-.2);
          ctx.strokeStyle = ctx === far ? '#ffd54f24' : '#ffd54f48';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 175, 56, 0, 0, Math.PI, ctx === far);
          ctx.stroke();
          ctx.restore();
        }
        for (let i = 0; i < 6; i++) {
          const a = (t / 12 + i / 6) * circle;
          const z = (Math.sin(a) + 1) / 2;
          const ctx = z < .5 ? far : near;
          const r = 23 * (.62 + .5 * z) * (.94 + .12 * pulse(t / 4 + hash(i * 5 + 1)));
          ctx.save();
          ctx.globalAlpha *= .45 + .55 * z;
          ctx.translate(300, 300);
          ctx.rotate(-.2);
          ctx.translate(Math.cos(a) * 175, Math.sin(a) * 56);
          ctx.shadowColor = '#ffc23e';
          ctx.shadowBlur = 12;
          const gold = ctx.createLinearGradient(-r, -r, r * .65, r);
          gold.addColorStop(0, '#ffe68a');
          gold.addColorStop(.28, '#fff8cd');
          gold.addColorStop(.5, '#ffd34b');
          gold.addColorStop(.86, '#f29014');
          gold.addColorStop(1, '#fff2a7');
          ctx.fillStyle = gold;
          ctx.beginPath();
          if (i % 2) {
            ctx.arc(0, 0, r, .35 * Math.PI, 1.65 * Math.PI);
            ctx.quadraticCurveTo(-r * 1.18, 0, .45 * r, .89 * r);
          } else {
            ctx.rotate(t * circle / 4);
            for (let j = 0; j < 16; j++) {
              const d = r * (j % 2 ? .58 : 1.12);
              ctx.lineTo(Math.cos(j * circle / 16) * d, Math.sin(j * circle / 16) * d);
            }
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f5c24d';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          if (!(i % 2)) {
            ctx.beginPath();
            ctx.arc(0, 0, r * .58, 0, circle);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      const effects = [fireflies, lightning, sapphire, glitter, eternal];
      let rest, showStart = performance.now();
      function lights(ms) {
        const t = (ms - showStart) / 1000;
        if (level < 6 && t >= 4) {
          // Non-Eternal tiers pause for two to six seconds between shows.
          rest = setTimeout(() => {
            rest = null;
            showStart = performance.now();
            frame = requestAnimationFrame(tick);
          }, 2000 + random(4001));
          return;
        }
        for (const ctx of [near, far]) {
          ctx.save();
          if (level < 6) ctx.globalAlpha = clamp(Math.min(t, 4 - t) * 2);
        }
        effects[level - 2](Math.max(0, t));
        near.restore();
        far.restore();
      }

      function tick(now) {
        frame = null;
        const ms = Math.max(0, now - started);
        if (ms >= levelAt && pending) {
          setLevel(level + 1);
          pending = false;
        }
        if (ms >= resultAt && level === maxLevel && retry.hidden) {
          showResult(true);
          celebrate(panel);
        }
        if (now - last >= 32 || !last || reduced.matches) {
          last = now;
          for (const ctx of [near, far]) ctx.clearRect(0, 0, 600, 600);
          if (reduced.matches) return;
          if (ms < 1810) promote(ms);
          if (ms > 1280) lights(now);
        }
        if (dialog.open && !rest) frame = requestAnimationFrame(tick);
      }
      function stop() {
        window.playSiteSound?.stop('dust-twinkle');
        clearTimeout(rest);
        rest = null;
        for (const animation of number.getAnimations()) animation.cancel();
        for (const animation of amount.getAnimations({ subtree: true })) animation.cancel();
        cancelAnimationFrame(frame);
        frame = null;
        pending = false;
        face.classList.remove('landing');
        stage.classList.remove('leveling');
        action.removeAttribute('aria-disabled');
        for (const animation of action.getAnimations({ subtree: true })) animation.cancel();
        for (const animation of coin.getAnimations({ subtree: true })) animation.cancel();
        panel.querySelector('.confetti')?.remove();
        for (const ctx of [near, far]) ctx.clearRect(0, 0, 600, 600);
      }

      function sprinkle() {
        if (level === maxLevel || stage.classList.contains('leveling')) return;
        stop();
        const finalLevel = level + 1 === maxLevel;
        // The last chord lands on the confetti. Earlier chimes follow the level digit.
        const cueAt = finalLevel ? resultAt - 450 : levelAt;
        window.playSiteSound?.(finalLevel ? 'mastery' : 'level-up', 1, reduced.matches ? 0 : cueAt / 1000);
        if (reduced.matches) {
          setLevel(level + 1);
          return;
        }
        pending = true;
        started = performance.now();
        showStart = started + 1280;
        stage.classList.add('leveling');
        action.setAttribute('aria-disabled', 'true');
        pour();
        turn();
        frame = requestAnimationFrame(tick);
      }

      function motionChanged() {
        const next = pending ? level + 1 : level;
        stop();
        setLevel(next);
        showStart = performance.now();
        started = showStart - 1850;
        if (!reduced.matches && level > 1) frame = requestAnimationFrame(tick);
      }
      reduced.addEventListener('change', motionChanged);
      dialog.addEventListener('close', () => {
        stop();
        reduced.removeEventListener('change', motionChanged);
      }, { once: true });
      action.addEventListener('click', sprinkle);
      retry.addEventListener('click', () => {
        window.playSiteSound?.stopPreview();
        stop();
        setLevel(1);
        action.focus({ preventScroll: true });
      });
      setLevel(level);
      action.autofocus = true;
      dialog.showModal();
      // Start one continuous shimmer when the jar-hint animation begins.
      window.playSiteSound?.('dust-twinkle', 1, reduced.matches ? 0 : .94);
    });
  }
  const group = guide.querySelector('.charms');
  const dust = guide.querySelector('.dust-jar');
  if (group && dust) luckyCat(group, dust);
})();
