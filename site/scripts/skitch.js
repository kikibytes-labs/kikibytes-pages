// A sample first ride. Only the entry and exit count as visits, even on the full line.
(() => {
  const sample = document.querySelector('.transit-demo');
  if (!sample) return;
  const explanations = [
    'Your first trip earns four stamps. Ride to Hilltop for a fifth.',
    'You earn First Ride and New Area, plus a stamp each for Harbor and Market.',
    'Market counts toward your route. Only Harbor and Park earn station stamps.',
    'You rode the Sunset Line from end to end! That earns you the Line Complete stamp.'
  ];
  const picker = sample.querySelector('.stop-picker');
  const stops = [...picker.querySelectorAll('button')];
  const route = stops.map(stop => stop.textContent.trim());
  const lastStop = stops.length - 1;
  let nextStop = 1;
  const summary = sample.querySelector('.trip-summary');
  const seal = sample.querySelector('.ink-stamp');
  const collection = sample.querySelector('.earned-stamps');
  const stamps = [...collection.children];
  const book = sample.querySelector('.passport-pages');
  const map = book.querySelector('.coverage-map');
  const toggle = sample.querySelector('.passport-map-toggle');
  const cover = sample.querySelector('.passport-cover');
  let glow, shake;
  function stopHint() {
    glow?.cancel();
    shake?.cancel();
  }
  const mapStops = stops.map((stop, index) => {
    const marker = stop.cloneNode(true);
    marker.addEventListener('click', () => selectExit(index));
    map.querySelector('.map-chart').append(marker);
    return marker;
  });

  // Print the same milestones as the ride summary, with a slot for every station.
  const milestones = [stamps[0], stamps[1], stamps.at(-1)].map(stamp => {
    const print = stamp.cloneNode(true);
    print.removeAttribute('aria-hidden');
    book.querySelector('.passport-stamps').append(print);
    return print;
  });
  const visits = route.map((name, index) => {
    const slot = document.createElement('li');
    const icon = stamps[index ? 3 : 2].querySelector('svg').cloneNode(true);
    for (const path of icon.querySelectorAll('[data-stop-icon]')) {
      if (Number(path.dataset.stopIcon) === index) path.removeAttribute('data-stop-icon');
      else path.remove();
    }
    slot.append(icon, name);
    book.querySelector('.station-stamps').append(slot);
    return slot;
  });

  const stampNotes = book.querySelectorAll('.stamp-note');
  const clues = [
    ['Your first trip is in the log!', 'Finish your first ride.'],
    ['Your first ride in this area.', 'Ride in a new area.'],
    ['You rode the whole line!', 'Ride Harbor to Hilltop.'],
    ['You boarded at Harbor.', 'Finish a ride from Harbor.'],
    ...route.slice(1).map(name => ['You got off at ' + name + '.', 'Get off at ' + name + '.'])
  ];
  const prints = [...milestones, ...visits];
  function stampCount(side) {
    const group = side ? visits : milestones;
    const count = group.filter(item => item.classList.contains('collected')).length;
    return count + ' of ' + group.length + (side ? ' stations' : ' milestones');
  }
  prints.forEach((slot, index) => {
    const side = index < milestones.length ? 0 : 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...slot.childNodes);
    slot.append(button);
    button.addEventListener('click', () => {
      const collected = slot.classList.contains('collected');
      const active = button.getAttribute('aria-pressed') === 'true';
      slot.parentElement.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', String(!active));
      stampNotes[side].textContent = active ? stampCount(side) : clues[index][collected ? 0 : 1];
    });
  });

  // Illustrative timetable for this one sample journey, never saved to a real Log.
  const minutes = [0, 4, 9, 16];
  const notes = [
    'Pick an exit on the map to finish this ride.',
    'Caught the last few minutes of the flower market.',
    'Best view of the lake is on the left, just before Park.',
    'Made it to the overlook in time for sunset!'
  ];
  const entries = route.map((name, i) => {
    const entry = document.createElement('li');
    const time = document.createElement('span');
    time.textContent = '6:' + (12 + minutes[i]);
    entry.append(time, name);
    book.querySelector('.ride-log ol').append(entry);
    return entry;
  });

  function updateBook(index) {
    milestones.forEach((print, i) => print.classList.toggle('collected', i === 2 ? index === lastStop : index > 0));
    visits.forEach((print, i) => print.classList.toggle('collected', index > 0 && (i === 0 || i === index)));
    for (const print of prints) {
      const button = print.querySelector('button');
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', print.textContent.trim() + (print.classList.contains('collected') ? ', earned' : ', how to earn'));
    }
    stampNotes.forEach((note, side) => { note.textContent = stampCount(side); });
    entries.forEach((entry, i) => {
      entry.hidden = i > index;
      entry.classList.toggle('passed', i > 0 && i < index);
    });
    book.querySelector('[data-duration]').textContent = index ? minutes[index] + ' min' : 'On board';
    book.querySelector('[data-ride-note]').textContent = notes[index];
    mapStops.forEach((marker, i) => marker.setAttribute('aria-pressed', String(i === index)));
    map.querySelector('.ridden').setAttribute('stroke-dasharray', (100 * index / lastStop) + ' 101');
    map.querySelector('[data-remaining]').textContent = index === lastStop
      ? 'Line complete!' : route[index] + ' → ' + route[lastStop];
    const missing = route.filter((_, i) => i !== 0 && i !== index);
    map.querySelector('[data-unvisited]').textContent = index ? missing.join(' & ') : 'All four stations';
  }

  // Wider layouts reserve the tallest summary. On phones the ticket follows the copy.
  const trips = route.map((destination, index) => {
    const coverage = Math.round(100 * index / lastStop) + '%';
    const count = index === lastStop ? stamps.length : stamps.length - 1;
    const total = (index ? count : 0) + ' stamps';
    const message = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = index ? total + ' for your ride to ' + destination : 'All aboard at Harbor';
    const details = document.createElement('span');
    details.className = 'sr-only';
    details.textContent = ' ' + coverage + ' of the line covered.';
    message.append(title, ' ' + explanations[index], details);
    return { coverage, total, message };
  });
  summary.replaceChildren(...trips.map(trip => trip.message));

  function selectExit(index, initial = false) {
    const origin = index === 0;
    if (Number(sample.dataset.exit) === index) return;
    if (!initial) window.playSiteSound?.('next-stop');
    const departing = sample.dataset.exit === '0';
    const previousHeight = summary.offsetHeight;
    nextStop = index || 1;
    const destination = route[index];
    const { coverage, total } = trips[index];
    sample.dataset.exit = index;
    stops.forEach((stop, i) => stop.setAttribute('aria-pressed', String(i === index)));
    sample.querySelector('[data-station]').textContent = origin ? '?' : destination;
    sample.querySelector('[data-stops]').textContent = index === 1 ? '1 stop' : index + ' stops';
    sample.querySelector('[data-coverage]').textContent = coverage + ' of line';
    collection.setAttribute('aria-hidden', String(origin));
    stamps.at(-1).setAttribute('aria-hidden', String(index !== lastStop));
    trips.forEach((trip, i) => trip.message.setAttribute('aria-hidden', String(i !== index)));
    if (!initial && !reducedMotionQuery.matches && summary.animate) {
      summary.getAnimations().forEach(animation => animation.cancel());
      const height = summary.offsetHeight;
      if (height !== previousHeight) {
        summary.animate({ height: [previousHeight + 'px', height + 'px'] },
          { duration: 400, easing: 'cubic-bezier(.25,.65,.32,1)' });
      }
    }
    sample.querySelector('[data-total]').textContent = total;
    sample.querySelector('[data-exit-stamp]').textContent = origin ? '' : destination;
    sample.querySelector('[data-seal]').textContent = destination.toUpperCase();
    updateBook(index);
    stopHint();
    if (!initial && !origin && !toggle.hidden && !sample.classList.contains('reading-passport') && cover.animate) {
      const delay = 265;
      glow = cover.animate({
        filter: ['none', 'drop-shadow(0 0 14px #77eaffbf)', 'none']
      }, { delay, duration: 885, easing: 'ease-in-out' });
      if (!reducedMotionQuery.matches) {
        shake = cover.animate({
          transform: ['rotate(0)', 'rotate(3.6deg)', 'rotate(-2.7deg)', 'rotate(1.1deg)', 'rotate(0)']
        }, { delay, duration: 560, easing: 'cubic-bezier(.28, .34, .52, 1)' });
      }
    }
    if (!seal.animate || reducedMotionQuery.matches) return;
    for (const item of [seal, ...stamps]) item.getAnimations().forEach(animation => animation.cancel());
    if (origin) return;
    stamps.forEach((stamp, i) => {
      if (stamp.getAttribute('aria-hidden') === 'true' || (!departing && i < 3)) return;
      stamp.animate([
        { transform: 'translateY(-4px) scale(.84) rotate(-7deg)', opacity: 0 },
        { transform: 'scale(1.05)', opacity: 1, offset: .7 },
        { transform: 'none' }
      ], { delay: departing ? 145 + i * 65 : i === 3 ? 165 : 290, duration: 310, fill: 'backwards' });
    });
    seal.animate([
      { transform: 'rotate(6deg) scale(1.6)', opacity: 0 },
      { transform: 'rotate(-4deg) scale(.9)', opacity: 1, offset: .52 },
      { transform: 'rotate(1deg) scale(1.05)', offset: .76 },
      { transform: 'none', opacity: 1 }
    ], { delay: 220, duration: 340, fill: 'backwards' });
  }
  stops.forEach((stop, index) => stop.addEventListener('click', () => selectExit(index)));
  const sampleLink = document.querySelector('.skitch-hero a[href="#sample-ride"]');
  if (sampleLink) sampleLink.firstChild.textContent = 'Try a sample ride ';
  selectExit(0, true);
  picker.hidden = false;
  sample.querySelector('.ride-prompt').textContent = 'Travel from Harbor to any stop on the Sunset Line. Open your passport to see your stamps and track your progress.';

  const pages = [...book.querySelectorAll('.passport-sheet')];
  const tabs = [...book.querySelectorAll('.page-picker button')];
  const viewer = sample.querySelector('.passport-view');
  const singleLeaf = matchMedia('(max-width: 700px)');
  const front = cover.cloneNode(true);
  viewer.append(front);
  let page = 0;
  let clearTurn;
  // Copies are decorative only. Keep one set of SVG definitions and controls.
  function pagePrint(sheet, parent = book) {
    const print = sheet.cloneNode(true);
    print.inert = true;
    print.hidden = false;
    print.removeAttribute('id');
    print.setAttribute('aria-hidden', 'true');
    print.classList.add('page-print');
    parent.append(print);
    return print;
  }

  // A spread is printed across both halves. Crop each copy at the spine
  // so the map and train keep their full width while a single leaf turns.
  function halfPrint(sheet, layer, left) {
    const half = document.createElement('div');
    half.className = left ? 'folio-half left' : 'folio-half';
    pagePrint(sheet, half);
    layer.append(half);
    return half;
  }
  window.addEventListener('resize', () => clearTurn?.());
  function turnPage(index) {
    if (index === page || !pages[index] || viewer.classList.contains('closing')) return;
    clearTurn?.();
    const forward = index > page;
    const old = pages[page];
    const next = pages[index];
    old.hidden = true;
    next.hidden = false;
    tabs[page].setAttribute('aria-pressed', 'false');
    tabs[index].setAttribute('aria-pressed', 'true');
    page = index;
    const single = singleLeaf.matches;
    const layer = document.createElement('div');
    layer.className = 'passport-turn';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    book.append(layer);
    let front, reverse;
    if (single) {
      if (!forward) pagePrint(old, layer);
      front = pagePrint(forward ? old : next, layer);
    } else {
      halfPrint(old, layer, forward);
      front = halfPrint(old, layer, !forward);
      reverse = halfPrint(next, layer, forward);
    }
    const cancel = window.turnPaper?.({
      pages: layer, front, reverse, single, forward, channel: 'passport', finish: () => clearTurn?.()
    });
    if (!cancel) return layer.remove();
    clearTurn = () => {
      cancel();
      layer.remove();
      clearTurn = null;
    };
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => turnPage(i)));
  let start;
  book.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  book.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > 36 && Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY)) {
      turnPage(page - Math.sign(dx));
    }
    start = null;
  });
  // Lift the closed book from its actual location, then open along the spine.
  function animateCover(closing) {
    const animate = !reducedMotionQuery.matches && viewer.animate;
    const delay = closing ? .16 : .22;
    window.playSiteSound?.('passport-cover', 1, animate ? delay : 0, 'passport');
    if (!animate) return;
    const origin = cover.getBoundingClientRect();
    const angle = getComputedStyle(cover).rotate;
    const dx = origin.left + origin.width / 2 - innerWidth / 2;
    const dy = origin.top + origin.height / 2 - innerHeight / 2;
    // The cover in the stack is shorter in proportion than the open book.
    const scaleX = cover.offsetWidth / front.offsetWidth;
    const scaleY = cover.offsetHeight / front.offsetHeight;
    const timing = { duration: closing ? 620 : 960, easing: 'cubic-bezier(.33,.04,.27,1)', direction: closing ? 'reverse' : 'normal' };
    const hinge = .37;
    front.animate([
      { transform: 'rotateY(0)' },
      { transform: 'rotateY(0)', offset: hinge },
      { transform: 'rotateY(-180deg)' }
    ], timing);
    if (singleLeaf.matches) {
      book.animate([{ opacity: 0 }, { opacity: 0, offset: .29 }, { opacity: 1, offset: hinge }, { opacity: 1 }], timing);
      return viewer.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + ') scale(' + scaleX + ',' + scaleY + ')' },
        { transform: 'rotate(-2deg) scale(.98)', offset: hinge },
        { transform: 'none' }
      ], timing);
    }
    // The first left-hand page is printed on the back of the rotating cover.
    const lining = book.cloneNode(false);
    lining.classList.add('passport-lining');
    lining.inert = true;
    pagePrint(pages[page], lining);
    viewer.insertBefore(lining, front);
    lining.animate([
      { transform: 'rotateY(180deg)' },
      { transform: 'rotateY(180deg)', offset: hinge },
      { transform: 'rotateY(0)' }
    ], timing);
    const half = 'inset(-22% -22% -26% 50%)';
    book.animate([
      { clipPath: half, opacity: 0 },
      { clipPath: half, opacity: 0, offset: .29 },
      { clipPath: half, opacity: 1, offset: hinge },
      { clipPath: half, opacity: 1 }
    ], timing);
    const flight = viewer.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + ') scale(' + scaleX + ',' + scaleY + ') translateX(-23.75%)', easing: 'ease-in-out' },
      { transform: 'translateX(-19%) rotate(-2deg) scale(.98)', offset: hinge },
      { transform: 'none' }
    ], timing);
    flight.addEventListener('finish', () => lining.remove());
    flight.addEventListener('cancel', () => lining.remove());
    return flight;
  }

  function finishClose() {
    // The dialog's close event can arrive a frame after the flying cover disappears.
    sample.classList.remove('reading-passport');
    viewer.classList.remove('closing');
    viewer.close();
    toggle.focus({ preventScroll: true });
  }
  function closeBook() {
    if (viewer.classList.contains('closing')) return;
    clearTurn?.();
    viewer.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    viewer.classList.add('closing');
    const flight = animateCover(true);
    if (flight) flight.onfinish = finishClose;
    else finishClose();
  }
  toggle.hidden = !viewer.showModal;
  toggle.addEventListener('click', () => {
    stopHint();
    viewer.showModal();
    sample.classList.add('reading-passport');
    animateCover(false);
  });
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    closeBook();
  });
  viewer.querySelector('.close-passport').addEventListener('click', closeBook);
  viewer.addEventListener('click', event => {
    if (event.target === viewer) closeBook();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      turnPage(page + (event.key === 'ArrowRight' ? 1 : -1));
      tabs[page].focus({ preventScroll: true });
    }
  });
  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches) {
      stopHint();
      clearTurn?.();
      for (const item of [seal, ...stamps]) item.getAnimations?.().forEach(animation => animation.cancel());
    }
  });

  const bus = document.querySelector('.bus-window');
  if (bus) setupBus(bus);

  function setupBus(windowFrame) {
    const city = windowFrame.querySelector('.city-lights');
    // A direct copy keeps every moving part animated as it enters from the
    // right. Share the gradient and rooftop mask with the opening scene.
    const valley = city.querySelector('.valley');
    if (valley) {
      const returning = valley.cloneNode(true);
      returning.querySelector('defs').remove();
      returning.classList.add('return-pass');
      city.append(returning);
    }
    // Aim once as the flyer opens its mouth. Both the shot and the damage
    // travel in the panorama's coordinates, even if someone pulls the cord.
    const source = windowFrame.querySelector('.fire-source');
    const impact = city.querySelector('.impact-site');
    function breatheFire() {
      if (!impact?.animate || reducedMotionQuery.matches) return;
      const matrix = impact.ownerSVGElement.getScreenCTM();
      if (!matrix) return;
      const mouth = source.getBoundingClientRect();
      const start = new DOMPoint(mouth.x + mouth.width/2, mouth.y + mouth.height/2).matrixTransform(matrix.inverse());
      const roofs = [[76,444], [182,550], [328,428], [533,497], [669,392], [752,503],
        [881,454], [1052,604], [1206,536], [1293,497], [1394,541], [1572,441],
        [1753,489], [1890,402], [1985,474], [2090,424]];
      let best = Infinity, x, y;
      for (const [roofX, roofY] of roofs) {
        const left = roofX + Math.round((start.x - 172 - roofX) / 2172) * 2172;
        const top = roofY - 362;
        const distance = Math.hypot(start.x - 172 - left, start.y + 128 - top);
        if (distance < best && top > start.y + 28 && left < start.x - 65) {
          best = distance;
          x = left;
          y = top;
        }
      }
      if (!Number.isFinite(best)) return;
      impact.setAttribute('transform', `translate(${x} ${y})`);
      const dx = start.x - x, dy = start.y - y;
      const shot = impact.querySelector('.fireball');
      shot.animate([
        { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 1 },
        { transform: `translate(${dx*.48}px,${dy*.63}px)`, opacity: 1, offset: .5 },
        { transform: 'none', opacity: 1 }
      ], { duration: 390 });
      const burst = (selector, duration, frames) => impact.querySelector(selector).animate(frames, {duration, delay: 385});
      burst('.impact-bits', 540, [
        { transform: 'scale(.25)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 1 },
        { transform: 'translateY(42px) scale(1.7)', opacity: 0 }
      ]);
      burst('.impact-flames', 1720, [
        { transform: 'scale(.4)', opacity: .8 }, { transform: 'scale(1.35)', opacity: 1, offset: .12 },
        { transform: 'scale(.9,.72)', opacity: 1 }, { transform: 'scale(1,.9)', opacity: .85 },
        { transform: 'scale(.7,.1)', opacity: 0 }
      ]);
      burst('.impact-smoke', 2110, [
        { transform: 'scale(.3)', opacity: 0 }, { transform: 'translateY(-24px)', opacity: .68 },
        { transform: 'translate(35px,-96px) scale(1.6)', opacity: 0 }
      ]);
    }
    source?.addEventListener('animationstart', breatheFire);
    source?.addEventListener('animationiteration', breatheFire);
    const display = windowFrame.querySelector('.bus-sign');
    const strip = windowFrame.querySelector('.bus-route');
    const markers = route.map(station => {
      const marker = document.createElement('span');
      marker.textContent = station;
      strip.append(marker);
      return marker;
    });
    markers[0].classList.add('current-stop');
    const cord = windowFrame.querySelector('.stop-cord');
    const grip = cord.querySelector('.cord-grip');
    const rope = cord.querySelector('path');
    let drag, travel, releaseFrame;
    let dragged = false;
    // Leave the invitation readable even with the cord fully extended.
    const hasOverlay = matchMedia('(min-width: 960px)');
    const maxPull = () => Math.min(hasOverlay.matches ? 36 : 58, windowFrame.clientHeight * .17);

    function pull(distance) {
      rope.setAttribute('d', 'M0 12Q250 22 500 ' + (24 + distance) + 'Q750 22 1000 12');
      if (!distance) {
        travel?.cancel();
        travel = null;
        return;
      }
      // Scrub the grip along with the midpoint of the cord, including a small rebound.
      if (!travel) {
        travel = grip.animate(
          [{ transform: 'translateY(-60px)' }, { transform: 'translateY(60px)' }],
          { duration: 120, fill: 'both' }
        );
        travel.pause();
      }
      travel.currentTime = 60 + distance;
    }

    function release() {
      cancelAnimationFrame(releaseFrame);
      if (reducedMotionQuery.matches) return pull(0);
      const start = performance.now();
      const distance = maxPull();
      function settle(now) {
        const progress = Math.min(1, Math.max(0, now - start) / 520);
        pull(distance * (1 - progress) ** 3 * Math.cos(8 * progress));
        if (progress < 1) releaseFrame = requestAnimationFrame(settle);
      }
      releaseFrame = requestAnimationFrame(settle);
    }

    if ('IntersectionObserver' in window) {
      const approach = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        windowFrame.classList.add('approaching');
        approach.disconnect();
      }, { rootMargin: '850px 0px' });
      approach.observe(windowFrame);

      const observer = new IntersectionObserver(([entry]) => {
        windowFrame.classList.toggle('at-rest', !entry.isIntersecting);
      }, { rootMargin: '80px 0px' });
      observer.observe(windowFrame);

      // Start each encounter just outside the window. The city itself
      // keeps travelling while its distant districts rest.
      const districts = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.classList.toggle('offstage', !entry.isIntersecting);
      }, { root: windowFrame.querySelector('.bus-glass'), rootMargin: '0px 100px' });
      for (const region of city.querySelectorAll('.valley, .tower-creature, .roof-serpent')) {
        districts.observe(region);
      }

      // Trigger on either side of the heading. The zones overlap so the
      // first buildings stay down until the whole scene leaves the window.
      const serpent = city.querySelector('.roof-serpent');
      if (serpent) {
        function strikeAt(stage, inset) {
          const crossing = new IntersectionObserver(([entry]) => {
            serpent.classList.toggle(stage, entry.isIntersecting);
          }, { root: windowFrame, rootMargin: `0px -${inset}% 0px 0px` });
          crossing.observe(serpent);
        }
        strikeAt('sweeping', hasOverlay.matches ? 28 : 36);
        strikeAt('crushing', hasOverlay.matches ? 78 : 68);
      }
    } else windowFrame.classList.add('approaching');

    if (!grip.animate) return;
    cord.hidden = false;
    cord.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      cancelAnimationFrame(releaseFrame);
      dragged = false;
      drag = { id: event.pointerId, y: event.clientY };
      cord.setPointerCapture(event.pointerId);
    });
    cord.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      pull(Math.min(maxPull(), Math.max(0, event.clientY - drag.y)));
    });
    // Touch browsers can suppress the click after a downward swipe.
    cord.addEventListener('pointerup', event => {
      if (event.pointerId !== drag?.id || event.clientY - drag.y < 8) return;
      dragged = true;
      requestStop();
    });
    cord.addEventListener('lostpointercapture', () => {
      drag = null;
      pull(0);
    });
    cord.addEventListener('click', event => {
      if (!dragged || event.detail === 0) requestStop();
    });

    function requestStop() {
      release();
      // Extra pulls during the approach belong to the same stop.
      if (cord.hasAttribute('aria-disabled')) return;
      cord.setAttribute('aria-disabled', 'true');
      const motion = city.getAnimations?.().find(animation => animation.animationName === 'city-ride');
      const moving = motion?.updatePlaybackRate && !reducedMotionQuery.matches;
      const start = performance.now();
      const arrival = nextStop;
      nextStop = (nextStop + 1) % route.length;
      display.classList.add('requested');
      display.textContent = 'Stop requested';
      window.playSiteSound?.('bus-ding');

      // Coast for a second, brake gently and let the bus settle before
      // changing the sign. Ease both ends of each speed change.
      const coast = 1000;
      const braking = 3200;
      const announce = moving ? coast + braking + 250 : 1500;
      const depart = announce + 2000;
      const acceleration = moving ? 2600 : 0;
      const ease = t => (1 - Math.cos(Math.PI * t)) / 2;

      function ride(now) {
        const elapsed = now - start;
        if (moving && !reducedMotionQuery.matches && elapsed >= coast) {
          const rate = elapsed < depart
            ? 1 - ease(Math.min(1, (elapsed - coast) / braking))
            : ease(Math.min(1, (elapsed - depart) / acceleration));
          if (motion.playbackRate !== rate) motion.updatePlaybackRate(rate);
        }
        if (elapsed >= announce && display.classList.contains('requested')) {
          display.classList.remove('requested');
          display.textContent = route[arrival];
          markers.forEach((marker, i) => marker.classList.toggle('current-stop', i === arrival));
        }
        if (elapsed < depart + acceleration) {
          requestAnimationFrame(ride);
        } else {
          display.textContent = 'Sunset Line';
          cord.removeAttribute('aria-disabled');
        }
      }
      requestAnimationFrame(ride);
    }
  }

  const scene = document.querySelector('.metro-scene');
  if (!scene || !Element.prototype.animate) return;
  const light = illustrationTarget(scene, 'ride-light', 'Night ride');
  const towerHint = 'Who’s up there?';
  const trigger = illustrationTarget(scene, 'skyline-trigger', towerHint);
  const climber = scene.querySelector('.silverback');
  const flock = scene.querySelector('.moon-bats');
  const bat = scene.querySelector('#night-bat');
  let visitTimer;

  function endVisit() {
    clearTimeout(visitTimer);
    window.playSiteSound?.stop('skyline');
    scene.classList.remove('visiting');
    flock.replaceChildren();
  }

  function flyBats() {
    // Paths share the painting's 1296 × 432 coordinates. Start small on the
    // moon, then bank either side of the train as the flock approaches.
    const reduced = reducedMotionQuery.matches;
    for (let i = 0; i < (reduced ? 5 : 13); i++) {
      const flyer = bat.cloneNode(true);
      flyer.removeAttribute('id');
      flock.append(flyer);
      const side = i % 2 ? 1 : -1;
      const x = 975 + side * (10 + (i * 13) % 37);
      const y = 39 + (i * 23) % 62;
      if (reduced) {
        flyer.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(.53)');
        continue;
      }
      const delay = i * 83;
      const duration = 1550 + Math.random() * 610;
      const reach = side * (245 + Math.random() * 170);
      const height = 60 + Math.random() * 145;
      function pose(cx, cy, angle, scale) {
        return 'translate(' + cx + 'px,' + cy + 'px) rotate(' + angle + 'deg) scale(' + scale + ')';
      }
      flyer.animate([
        { transform: pose(967 + side * 9, 112, side * 16, .12), opacity: 0 },
        { transform: pose(x, y, side * 12, .72), opacity: 1, offset: .24 },
        { transform: pose(x + reach * .34, y + height * .2, side * 24, 1.22), opacity: 1, offset: .54 },
        { transform: pose(x + reach * .75, height, side * 6, 1.7), opacity: 1, offset: .84 },
        { transform: pose(x + reach, height - 38, -side * 16, 2), opacity: 0 }
      ], { delay, duration, fill: 'both' });
      flyer.querySelector('.bat-wings').animate([
        { transform: 'scale(1, 1.25)' }, { transform: 'scale(.8, -.85)' }
      ], { delay, duration: 105 + Math.random() * 45, iterations: 22, direction: 'alternate', easing: 'ease-in-out' });
    }
  }

  trigger.addEventListener('click', () => {
    endVisit();
    trigger.querySelector('.play-hint').getAnimations().forEach(motion => motion.cancel());
    // Flush the hidden state so a repeat tap starts a fresh CSS climb.
    getComputedStyle(climber).display;
    scene.classList.add('visiting');
    const night = scene.classList.contains('night-ride');
    if (night) flyBats();
    window.playSiteSound?.(night ? 'bats' : 'gorilla', 1, night || reducedMotionQuery.matches ? 0 : .86, 'skyline');
    visitTimer = setTimeout(endVisit, night ? 3600 : 5600);
  });
  reducedMotionQuery.addEventListener('change', endVisit);
  window.addEventListener('pagehide', endVisit);

  function labelTarget(button, label) {
    const hint = button.querySelector('.play-hint');
    hint.getAnimations().forEach(motion => motion.cancel());
    hint.textContent = label;
    button.setAttribute('aria-label', label);
  }

  light.addEventListener('click', () => {
    endVisit();
    const night = scene.classList.toggle('night-ride');
    window.playSiteSound?.stop(night ? 'daytime' : 'nightfall');
    window.playSiteSound?.(night ? 'nightfall' : 'daytime');
    labelTarget(light, night ? 'Sunset ride' : 'Night ride');
    labelTarget(trigger, night ? 'Wake the bats' : towerHint);
    introduce(trigger);
  });
})();
