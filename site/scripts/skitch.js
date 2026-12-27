// A sample first ride. Only the entry and exit count as visits, even on the full line.
(() => {
  const sample = document.querySelector('.transit-demo');
  if (!sample) return;
  const exits = [
    ['FIRST RIDE', 'One stop, four stamps.', 'One for the ride, one for the area and one for each station.'],
    ['NEW STATION', 'Two stops, four stamps.', 'The train passes Market. Only Harbor and Park count as visits.'],
    ['LINE COMPLETE', 'Three stops, five stamps.', 'The ride to Hilltop earns a green Line Complete stamp.']
  ];
  const picker = sample.querySelector('.stop-picker');
  const stops = [...picker.querySelectorAll('button')];
  const route = [picker.querySelector('span'), ...stops].map(stop => stop.textContent.trim());
  let nextStop = Number(sample.dataset.exit);
  const summary = sample.querySelector('.trip-summary');
  const seal = sample.querySelector('.ink-stamp');

  function selectExit(index) {
    const count = index + 1;
    nextStop = count;
    if (Number(sample.dataset.exit) === count) return;
    window.playSiteSound?.('next-stop');
    const [name, headline, description] = exits[index];
    const destination = stops[index].textContent;
    const coverage = Math.round(100 * count / stops.length) + '%';
    sample.dataset.exit = count;
    stops.forEach((stop, i) => stop.setAttribute('aria-pressed', String(i === index)));
    sample.querySelector('[data-station]').textContent = destination;
    sample.querySelector('[data-stops]').textContent = count === 1 ? '1 stop' : count + ' stops';
    sample.querySelector('[data-coverage]').textContent = coverage + ' of line';
    sample.querySelector('[data-total]').textContent = count === stops.length ? '5 stamps' : '4 stamps';
    sample.querySelector('[data-seal]').textContent = name;
    const title = document.createElement('strong');
    title.textContent = headline;
    const details = document.createElement('span');
    details.className = 'sr-only';
    details.textContent = ' Harbor to ' + destination + '. ' + coverage + ' of the line covered.';
    summary.replaceChildren(title, ' ' + description, details);
    if (!seal.animate || reducedMotionQuery.matches) return;
    seal.getAnimations().forEach(animation => animation.cancel());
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
  picker.hidden = false;
  sample.querySelector('.ride-prompt').textContent = 'Board at Harbor on the sample Sunset Line. Pick an exit to see the ticket change.';
  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches) seal.getAnimations?.().forEach(animation => animation.cancel());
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
  light.addEventListener('click', () => {
    const night = scene.classList.toggle('night-ride');
    window.playSiteSound?.stop(night ? 'daytime' : 'nightfall');
    window.playSiteSound?.(night ? 'nightfall' : 'daytime');
    const hint = light.querySelector('.play-hint');
    hint.getAnimations().forEach(motion => motion.cancel());
    hint.textContent = night ? 'Sunset ride' : 'Night ride';
    light.setAttribute('aria-label', hint.textContent);
  });
})();
