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

  // Stack the summaries in one grid cell so the tallest one sets the height.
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
    sample.querySelector('[data-total]').textContent = total;
    sample.querySelector('[data-exit-stamp]').textContent = origin ? '' : destination;
    sample.querySelector('[data-seal]').textContent = destination.toUpperCase();
    if (!seal.animate || reducedMotionQuery.matches) return;
    for (const item of [seal, ...stamps]) item.getAnimations().forEach(animation => animation.cancel());
    if (origin) return;
    stamps.forEach((stamp, i) => {
      if (stamp.getAttribute('aria-hidden') === 'true' || (!departing && i < 3)) return;
      stamp.animate([
        { transform: 'scale(1.3) rotate(-9deg)', opacity: 0 },
        { transform: 'scale(.94)', opacity: 1, offset: .72 },
        { transform: 'none' }
      ], { delay: departing ? 100 + i * 95 : i === 3 ? 220 : 390, duration: 275, fill: 'backwards' });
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
  sample.querySelector('.ride-prompt').textContent = 'Pick a stop on the Sunset Line to see which stamps you’d earn on your first ride.';
  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches) {
      for (const item of [seal, ...stamps]) item.getAnimations?.().forEach(animation => animation.cancel());
    }
  });

  const bus = document.querySelector('.bus-window');
  if (bus) setupBus(bus);

  function setupBus(windowFrame) {
    const city = windowFrame.querySelector('.city-lights');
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
    let drag, travel, releaseFrame, rideFrame;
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
      const observer = new IntersectionObserver(([entry]) => {
        windowFrame.classList.toggle('at-rest', !entry.isIntersecting);
      }, { rootMargin: '80px 0px' });
      observer.observe(windowFrame);
    }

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
      cancelAnimationFrame(rideFrame);
      const motion = city.getAnimations?.()[0];
      const speed = motion?.playbackRate ?? 1;
      const start = performance.now();
      const arrival = nextStop;
      nextStop = (nextStop + 1) % route.length;
      display.classList.add('requested');
      display.textContent = 'Stop requested';
      window.playSiteSound?.('bus-ding');

      // Coast to a halt, show the next stop, then accelerate again.
      function ride(now) {
        const elapsed = Math.max(0, now - start);
        if (elapsed >= 1500 && display.classList.contains('requested')) {
          display.classList.remove('requested');
          display.textContent = route[arrival];
          markers.forEach((marker, i) => marker.classList.toggle('current-stop', i === arrival));
        }
        if (motion?.updatePlaybackRate && !reducedMotionQuery.matches) {
          const rate = elapsed < 1500 ? speed * (1 - elapsed / 1500) ** 2
            : Math.min(1, Math.max(0, elapsed - 3500) / 1500) ** 2;
          if (motion.playbackRate !== rate) motion.updatePlaybackRate(rate);
        }
        if (elapsed < 5000) rideFrame = requestAnimationFrame(ride);
        else display.textContent = 'Sunset Line';
      }
      rideFrame = requestAnimationFrame(ride);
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
